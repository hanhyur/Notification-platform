import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ApiError, createApi, createCommandKey } from '../src/api.ts';
import type { CreateNotification } from '../src/api.ts';

const operator = { operatorId: 'operator-id', displayName: '운영자', roles: ['OPERATOR'] };
const notification = {
  notificationId: 'notification-id', customerId: 'customer-7', channel: 'SMS', recipientMasked: '***1234',
  status: 'QUEUED', createdAt: '2026-11-24T00:00:00Z', updatedAt: '2026-11-24T00:00:00Z',
  scheduledAt: null, nextAttemptAt: null, acceptedAt: null, completedAt: null, allowedActions: [],
  title: '배송 안내', content: '배송을 시작했습니다.', currentDispatchId: 'dispatch-id', generation: 1,
  retryCount: 0, version: 0, lastErrorCode: null, errorSummary: null,
};
const form: CreateNotification = {
  customerId: 'customer-7', channel: 'SMS', recipient: '+821000001234', title: notification.title, content: notification.content,
};
const csrf = (token: string) => ({ token, headerName: 'X-Test-CSRF' });
const reply = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers });
const empty = { items: [], hasNext: false, nextCursor: null };

function fixture(...responses: (Response | Promise<Response>)[]) {
  const calls: { url: string; headers: Headers; init: RequestInit }[] = [];
  let expirations = 0;
  const client = createApi(async (input, init = {}) => {
    calls.push({ url: String(input), headers: new Headers(init.headers), init });
    const response = responses.shift();
    assert.ok(response, 'unexpected extra request');
    return response;
  }, () => { expirations++; });
  return { client, calls, expirations: () => expirations };
}

test('login rotates the CSRF token; session cookie and fresh token accompany later writes', async () => {
  const { client, calls } = fixture(reply(csrf('before')), reply(operator), reply(csrf('after')), reply(notification, 202), new Response(null, { status: 204 }));
  assert.deepEqual(await client.login('account', 'test-password'), operator);
  assert.deepEqual(await client.create(form, 'same-key'), notification);
  await client.logout();
  assert.deepEqual(calls.map(c => c.url), ['/api/v1/auth/csrf', '/api/v1/auth/login', '/api/v1/auth/csrf', '/api/v1/notifications', '/api/v1/auth/logout']);
  const [, login, , create, logout] = calls;
  assert.equal(login.headers.get('X-Test-CSRF'), 'before');
  assert.equal(create.headers.get('X-Test-CSRF'), 'after');
  assert.equal(logout.headers.get('X-Test-CSRF'), 'after');
  assert.equal(create.headers.get('Idempotency-Key'), 'same-key');
  assert.deepEqual(JSON.parse(String(create.init.body)), form);
  assert.equal(logout.init.body, undefined);
  assert.ok(calls.every(c => c.init.credentials === 'same-origin' && c.init.cache === 'no-store' && !c.headers.has('X-API-Key')));
});

test('login and reads succeed when the new session token is unavailable; a later write fetches a fresh token', async () => {
  let failTokenRequest!: () => void;
  const pendingRefresh = new Promise<Response>((_, reject) => {
    failTokenRequest = () => reject(new TypeError('connection lost'));
  });
  const { client, calls, expirations } = fixture(
    reply(csrf('before')), reply(operator), pendingRefresh, reply(empty), reply(csrf('fresh')), reply(notification, 202),
  );
  const login = client.login('account', 'test-password');
  setImmediate(failTokenRequest);
  assert.deepEqual(await login, operator);
  assert.equal(calls.at(-1)?.url, '/api/v1/auth/csrf');
  assert.deepEqual(await client.notifications(), empty);
  await new Promise<void>(resolve => setImmediate(resolve));

  assert.deepEqual(await client.create(form, 'same-key'), notification);
  assert.deepEqual(calls.map(call => call.url), [
    '/api/v1/auth/csrf', '/api/v1/auth/login', '/api/v1/auth/csrf', '/api/v1/notifications',
    '/api/v1/auth/csrf', '/api/v1/notifications',
  ]);
  const create = calls.at(-1)!;
  assert.equal(create.headers.get('X-Test-CSRF'), 'fresh');
  assert.equal(create.headers.get('Idempotency-Key'), 'same-key');
  assert.equal(expirations(), 0);
});

test('a failed token lookup explains that the write was never sent', async () => {
  const { client, calls } = fixture(reply({detail: '잠시 뒤 다시 시도해 주세요.'}, 503, {'X-Request-ID': 'csrf-request'}));
  await assert.rejects(client.create(form, 'same-key'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 503);
    assert.equal(error.requestId, 'csrf-request');
    assert.match(error.message, /작업 요청을 보내지 않았습니다/);
    return true;
  });
  assert.deepEqual(calls.map(call => call.url), ['/api/v1/auth/csrf']);
});

test('a delayed unauthorized response from before login keeps the new session and its token', async () => {
  let completeOldQuery!: (response: Response) => void;
  const oldQueryResponse = new Promise<Response>(resolve => { completeOldQuery = resolve; });
  const { client, calls, expirations } = fixture(
    oldQueryResponse, reply(csrf('before')), reply(operator), reply(csrf('after')), reply(notification, 202),
  );
  const oldQuery = client.notifications();
  await client.login('account', 'test-password');
  completeOldQuery(reply({}, 401));
  await assert.rejects(oldQuery, (error: unknown) => error instanceof ApiError && error.status === 401);

  await client.create(form, 'same-key');
  assert.equal(expirations(), 0);
  assert.equal(calls.length, 5);
  assert.equal(calls.at(-1)?.headers.get('X-Test-CSRF'), 'after');
});

test('filters serialize status as one comma-separated value and pass opaque cursors unchanged', async () => {
  const { client, calls } = fixture(reply(empty), reply(empty), reply(empty));
  await client.notifications({ status: ['QUEUED','SCHEDULED'], size: 10, cursor: 'a/= +', customerId: '주문 & 고객' });
  await client.notifications({ status: [], view: 'OPEN' });
  await client.attempts('id/test', { cursor: 'b?=&+' });
  const url = new URL(calls[0].url, 'https://localhost');
  assert.deepEqual(url.searchParams.getAll('status'), ['QUEUED,SCHEDULED']);
  assert.equal(url.searchParams.get('cursor'), 'a/= +');
  assert.equal(url.searchParams.get('customerId'), '주문 & 고객');
  assert.equal(calls[1].url, '/api/v1/notifications?view=OPEN');
  assert.equal(calls[2].url.split('?')[0], '/api/v1/notifications/id%2Ftest/attempts');
  assert.equal(new URL(calls[2].url, 'https://localhost').searchParams.get('cursor'), 'b?=&+');
});

test('same logical command reuses its key across a retry; edits and explicit new commands get new keys', () => {
  const command = createCommandKey();
  const first = command.for({ id: 'id', body: { ...form } });
  assert.match(first, /^[0-9a-f-]{36}$/);
  assert.equal(command.for({ body: form, id: 'id' }), first);
  const changed = command.for({ id: 'id', body: { ...form, content: '다른 내용' } });
  assert.notEqual(changed, first);
  command.reset();
  assert.notEqual(command.for({ id: 'id', body: { ...form, content: '다른 내용' } }), changed);
});

test('after a forbidden write only an explicit retry fetches new CSRF and reuses the original request', async () => {
  const params = { expectedVersion: 4, reason: '재시도를 요청하는 사유입니다.' };
  const { client, calls } = fixture(reply(csrf('stale')), reply({ detail: '다시 확인해 주세요.' }, 403), reply(csrf('fresh')), reply(notification, 202));
  const command = createCommandKey();
  await assert.rejects(client.retry('test-id', params, command.for(params)), (e: unknown) => e instanceof ApiError && e.status === 403);
  assert.equal(calls.length, 2);
  await client.retry('test-id', params, command.for(params));
  assert.equal(calls[1].init.body, calls[3].init.body);
  assert.equal(calls[1].headers.get('Idempotency-Key'), calls[3].headers.get('Idempotency-Key'));
  assert.equal(calls[3].headers.get('X-Test-CSRF'), 'fresh');
});

test('result resolution and validation problems retain the body, field errors, code and request ID', async () => {
  const problem = { code: 'VALIDATION_FAILED', detail: '근거를 확인해 주세요.', fieldErrors: { evidence: ['길이를 확인해 주세요.'] } };
  const { client, calls } = fixture(reply(csrf('ok')), reply(problem, 422, { 'X-Request-ID': 'request-id' }));
  const payload = { expectedVersion: 7, resolution: 'NOT_SENT', evidence: '테스트' } as const;
  await assert.rejects(client.resolve('notify-id', payload, 'key'), (e: unknown) => {
    assert.ok(e instanceof ApiError);
    assert.equal(e.status, 422);
    assert.equal(e.requestId, 'request-id');
    assert.equal(e.code, problem.code);
    assert.deepEqual(e.fieldErrors, problem.fieldErrors);
    assert.equal(e.message, problem.detail);
    return true;
  });
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), payload);
  assert.equal(calls[1].url, '/api/v1/notifications/notify-id/resolutions');
});

test('anonymous session and rejected credentials stay on the login screen; authenticated queries signal session expiry', async () => {
  const { client, expirations } = fixture(reply({}, 401), reply(csrf('ok')), reply({}, 401), reply({}, 401));
  assert.equal(await client.session(), null);
  await assert.rejects(client.login('wrong','wrong'), ApiError);
  assert.equal(expirations(), 0);
  await assert.rejects(client.notifications(), ApiError);
  assert.equal(expirations(), 1);
});

test('incomplete success payloads and a non-JSON proxy error become displayable API errors', async () => {
  const { client } = fixture(
    reply({ items: [{}], hasNext: null }),
    new Response('temporarily unavailable', { status: 503, headers: { 'X-Request-ID': 'req' } }),
    reply(csrf('ok')), new Response('<html>fallback page</html>'),
  );
  await assert.rejects(client.actions('id'), (e: unknown) => e instanceof ApiError && e.code === 'UNEXPECTED_RESPONSE');
  await assert.rejects(client.dashboard(), (e: unknown) => e instanceof ApiError && e.status === 503 && e.requestId === 'req');
  await assert.rejects(client.logout(), (e: unknown) => e instanceof ApiError && e.code === 'UNEXPECTED_RESPONSE');
});

test('timestamps require a real calendar date, clock time, and timezone before reaching the UI', async () => {
  const valid = '2024-02-29T23:59:59.123456789+09:00';
  const invalid = ['not a date', '2026-02-29T10:00:00Z', '2026-01-01T24:00:00Z', '2026-01-01T09:00:00'];
  const { client } = fixture(
    ...invalid.map(scheduledAt => reply({ ...notification, scheduledAt })),
    reply({ ...notification, createdAt: valid }),
  );
  for (const timestamp of invalid) {
    await assert.rejects(
      client.detail('id'),
      (e: unknown) => e instanceof ApiError && e.code === 'UNEXPECTED_RESPONSE',
      timestamp,
    );
  }
  assert.equal((await client.detail('id')).createdAt, valid);
});
