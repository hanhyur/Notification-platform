import { isRecord } from '../json.ts';

export const SESSION_EXPIRED_EVENT = 'notify:session-expired';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string[]>;
  readonly requestId: string | null;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string[]> = {}, requestId: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.requestId = requestId;
  }
}

function failure(response: Response, body: unknown): ApiError {
  const problem = isRecord(body) ? body : {};
  const fields = isRecord(problem.fieldErrors) ? problem.fieldErrors : {};
  const fieldErrors = Object.fromEntries(Object.entries(fields).filter(
    (pair): pair is [string, string[]] => Array.isArray(pair[1]) && pair[1].every(item => typeof item === 'string'),
  ));
  const fallback: Record<number, string> = {
    400: '요청 형식을 확인해 주세요.', 401: '로그인 정보 또는 세션을 확인해 주세요.',
    403: '요청 권한을 확인하고 다시 시도해 주세요.', 404: '요청한 항목을 찾을 수 없습니다.',
    409: '현재 상태가 변경되었습니다. 최신 정보를 확인해 주세요.', 422: '입력한 내용을 확인해 주세요.',
    429: '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.',
  };
  return new ApiError(
    response.status,
    typeof problem.code === 'string' ? problem.code : 'HTTP_ERROR',
    typeof problem.detail === 'string' ? problem.detail : fallback[response.status] ?? '서버에서 요청을 처리하지 못했습니다.',
    fieldErrors,
    typeof problem.requestId === 'string' ? problem.requestId : response.headers.get('X-Request-ID'),
  );
}

type Check<T> = (value: unknown) => value is T;
type Csrf = { token: string; headerName: string };

function csrfResponse(value: unknown): value is Csrf {
  return isRecord(value) && typeof value.token === 'string' && value.token.length > 0
    && typeof value.headerName === 'string' && /^X-[A-Za-z0-9-]+$/i.test(value.headerName);
}

function expired() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function createHttpClient(fetcher: typeof fetch = (...args) => fetch(...args), onExpired = expired) {
  let csrf: Promise<Csrf> | undefined;
  let epoch = 0;

  async function request<T>(path: string, check: Check<T>, options: RequestInit = {}, notifyExpired = true): Promise<T> {
    const started = epoch;
    let response: Response;
    try {
      response = await fetcher('/api/v1' + path, {
        ...options, credentials: 'same-origin', cache: 'no-store', headers: {
          Accept: 'application/json, application/problem+json', ...options.headers,
        },
      });
    } catch (cause) {
      if (options.signal?.aborted) throw cause;
      throw new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.');
    }

    let body: unknown = response.status === 204 ? null : undefined;
    if (response.status !== 204) {
      try {
        body = await response.json();
      } catch (cause) {
        if (options.signal?.aborted) throw cause;
      }
    }
    if (!response.ok) {
      if (started === epoch) {
        if (response.status === 401 || response.status === 403) csrf = undefined;
        if (response.status === 401 && notifyExpired) {
          epoch++;
          onExpired();
        }
      }
      throw failure(response, body);
    }
    if (!check(body)) {
      throw new ApiError(response.status, 'UNEXPECTED_RESPONSE', '서버 응답을 확인할 수 없습니다.', {}, response.headers.get('X-Request-ID'));
    }
    return body;
  }

  function getCsrf(): Promise<Csrf> {
    if (!csrf) {
      const pending = request('/auth/csrf', csrfResponse, {}, false);
      csrf = pending;
      pending.catch(() => { if (csrf === pending) csrf = undefined; });
    }
    return csrf;
  }

  async function write<T>(path: string, check: Check<T>, body?: object, key?: string, notifyExpired = true): Promise<T> {
    const token = await getCsrf().catch((error: unknown) => {
      if (!(error instanceof ApiError)) throw error;
      throw new ApiError(error.status, error.code, `보안 토큰을 받지 못해 작업 요청을 보내지 않았습니다. ${error.message}`,
        error.fieldErrors, error.requestId);
    });
    const headers: Record<string, string> = { [token.headerName]: token.token };
    if (body) headers['Content-Type'] = 'application/json';
    if (key) headers['Idempotency-Key'] = key;
    return request(path, check, { method: 'POST', headers, body: body ? JSON.stringify(body) : undefined }, notifyExpired);
  }

  function clearSession() {
    epoch++;
    csrf = undefined;
  }

  function startSession() {
    clearSession();
    void getCsrf();
  }

  return { request, write, startSession, clearSession };
}
