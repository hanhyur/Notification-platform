import { ApiError, createHttpClient } from './shared/http/client.ts';
import {
  actionResponse, attemptResponse, dashboardResponse, detailResponse, page,
  sessionResponse, summaryResponse,
} from './contracts/api-response.ts';
import type {
  CreateNotification, NotificationFilters, OperatorSession, PageParams, ResolveNotification, RetryNotification, TimeRange,
} from './contracts/types.ts';

export * from './contracts/types.ts';
export { ApiError, SESSION_EXPIRED_EVENT } from './shared/http/client.ts';
export { createCommandKey } from './features/notifications/commandKey.ts';

function query(params: NotificationFilters): string {
  const values = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    values.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const encoded = values.toString();
  return encoded ? '?' + encoded : '';
}

export function createApi(fetcher?: typeof fetch, onExpired?: () => void) {
  const { request, write, startSession, clearSession } = createHttpClient(fetcher, onExpired);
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
      startSession();
      return operator;
    },
    async logout(): Promise<void> {
      await write('/auth/logout', (body): body is null => body === null);
      clearSession();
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
