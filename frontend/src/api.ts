import {
  actionResponse, attemptResponse, csrfResponse, dashboardResponse, detailResponse, isRecord, page,
  sessionResponse, summaryResponse,
} from './api-response.ts';
import type {
  CreateNotification, NotificationFilters, OperatorSession, PageParams, ResolveNotification, RetryNotification, TimeRange,
} from './types.ts';

export * from './types.ts';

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

function query(params: NotificationFilters): string {
  const values = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    values.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const encoded = values.toString();
  return encoded ? '?' + encoded : '';
}

type Check<T> = (value: unknown) => value is T;
type Csrf = { token: string; headerName: string };

function expired() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function createApi(fetcher: typeof fetch = (...args) => fetch(...args), onExpired = expired) {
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

  const item = (id: string) => '/notifications/' + encodeURIComponent(id);
  return {
    async session(signal?: AbortSignal): Promise<OperatorSession | null> {
      try {
        return await request('/auth/session', sessionResponse, { signal }, false);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    async login(username: string, password: string): Promise<OperatorSession> {
      const operator = await write('/auth/login', sessionResponse, { username, password }, undefined, false);
      epoch++;
      csrf = undefined;
      void getCsrf();
      return operator;
    },
    async logout(): Promise<void> {
      await write('/auth/logout', (body): body is null => body === null);
      epoch++;
      csrf = undefined;
    },
    dashboard: (range: TimeRange = {}, signal?: AbortSignal) => request('/dashboard' + query(range), dashboardResponse, { signal }),
    notifications: (filters: NotificationFilters = {}, signal?: AbortSignal) =>
      request('/notifications' + query(filters), page(summaryResponse), { signal }),
    detail: (id: string, signal?: AbortSignal) => request(item(id), detailResponse, { signal }),
    attempts: (id: string, params: PageParams = {}, signal?: AbortSignal) =>
      request(item(id) + '/attempts' + query(params), page(attemptResponse), { signal }),
    actions: (id: string, params: PageParams = {}, signal?: AbortSignal) =>
      request(item(id) + '/actions' + query(params), page(actionResponse), { signal }),
    create: (body: CreateNotification, key: string) => write('/notifications', detailResponse, body, key),
    retry: (id: string, body: RetryNotification, key: string) => write(item(id) + '/retries', detailResponse, body, key),
    resolve: (id: string, body: ResolveNotification, key: string) => write(item(id) + '/resolutions', detailResponse, body, key),
  };
}

export const api = createApi();

export function createCommandKey() {
  let previous: { payload: string; key: string } | undefined;
  return {
    for(payload: object): string {
      const encoded = JSON.stringify(payload, (_name, value: unknown) =>
        isRecord(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
      if (previous?.payload !== encoded) previous = { payload: encoded, key: crypto.randomUUID() };
      return previous.key;
    },
    reset() { previous = undefined; },
  };
}
