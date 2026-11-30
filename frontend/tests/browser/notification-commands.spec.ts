import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { CreateNotification, NotificationDetail } from '../../src/contracts/types';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: 'America/Los_Angeles' });

function notification(): NotificationDetail {
  const now = new Date().toISOString();
  return {
    notificationId: randomUUID(), currentDispatchId: randomUUID(), customerId: 'browser-test',
    channel: 'SMS', recipientMasked: '***0000', status: 'QUEUED', title: '예약 안내', content: '예약이 접수되었습니다.',
    createdAt: now, updatedAt: now, scheduledAt: null, nextAttemptAt: null, acceptedAt: null, completedAt: null,
    generation: 1, retryCount: 0, version: 0, allowedActions: [], lastErrorCode: null, errorSummary: null,
  };
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/auth/session', route => route.fulfill({
    json: { operatorId: 'browser-test', displayName: '테스트 운영자', roles: ['OPERATOR'] },
  }));
  await page.route('**/api/v1/auth/csrf', route => route.fulfill({
    json: { token: randomUUID(), headerName: 'X-CSRF-Token' },
  }));
  await page.route(/\/attempts(?:\?.*)?$/, route => route.fulfill({ json: { items: [], nextCursor: null, hasNext: false } }));
});

test('등록한 고객 ID의 공백과 유니코드 문자를 그대로 검색한다', async ({ page }) => {
  const customerId = ' ' + '😀'.repeat(97) + '한 ';
  const record: NotificationDetail = { ...notification(), customerId, channel: 'EMAIL' };
  const searches: (string | null)[] = [];
  let registeredId: string | undefined;
  await page.route(/\/api\/v1\/notifications(?:\?.*)?$/, route => {
    if (route.request().method() === 'POST') {
      registeredId = route.request().postDataJSON().customerId;
      return route.fulfill({ status: 202, json: record });
    }
    const filter = new URL(route.request().url()).searchParams.get('customerId');
    searches.push(filter);
    const items = filter === null || filter === registeredId ? [record] : [];
    return route.fulfill({ json: { items, nextCursor: null, hasNext: false } });
  });
  await page.route('**/api/v1/notifications/' + record.notificationId, route => route.fulfill({ json: record }));

  await page.goto('/#/notifications/new');
  const customer = page.getByRole('textbox', { name: '고객 ID' });
  await customer.fill(customerId);
  await page.getByRole('textbox', { name: '수신 이메일' }).fill('demo@example.com');
  await page.getByRole('textbox', { name: '제목' }).fill(record.title);
  await page.getByRole('textbox', { name: '본문' }).fill(record.content);
  await page.getByRole('button', { name: '알림 등록', exact: true }).click();
  await expect(page.getByRole('heading', { name: '알림 상세' })).toBeVisible();
  expect(registeredId).toBe(customerId);

  await page.getByRole('link', { name: '알림 목록', exact: true }).click();
  await expect.poll(() => searches).toEqual([null]);
  const search = page.getByRole('button', { name: '검색', exact: true });
  await customer.fill(customerId + '가');
  await search.click();
  await expect(page.getByText('고객 ID는 100자 이하로 입력해 주세요.')).toBeVisible();
  await customer.fill(customerId);
  await search.click();
  await expect.poll(() => searches).toEqual([null, customerId]);
  await expect(page.getByRole('link').filter({ hasText: '😀' })).toBeVisible();
});

test('서울 예약 등록 응답이 끊기고 재요청 토큰이 거절돼도 같은 키와 본문으로 결과를 확인한다', async ({ page }) => {
  const day = 24 * 60 * 60 * 1000;
  const date = new Date(Date.now() + 2 * day).toISOString().slice(0, 10);
  const scheduledAt = date + 'T01:30:00.000Z';
  const record = { ...notification(), scheduledAt };
  const writes: { key: string | undefined; body: CreateNotification }[] = [];
  await page.route('**/api/v1/notifications', route => {
    const request = route.request();
    writes.push({ key: request.headers()['idempotency-key'], body: request.postDataJSON() });
    if (writes.length === 1) return route.abort('failed');
    if (writes.length === 2) return route.fulfill({ status: 403, json: { detail: '보안 토큰을 다시 확인해 주세요.' } });
    return route.fulfill({ status: 202, json: record });
  });
  await page.route('**/api/v1/notifications/' + record.notificationId, route => route.fulfill({ json: record }));

  await page.goto('/#/notifications/new');
  await page.getByRole('radio', { name: '문자', exact: true }).click();
  await page.getByRole('textbox', { name: '고객 ID' }).fill(record.customerId);
  await page.getByRole('textbox', { name: '수신 전화번호' }).fill('+821000000000');
  await page.getByRole('textbox', { name: '제목' }).fill(record.title);
  await page.getByRole('textbox', { name: '본문' }).fill(record.content);
  await page.getByRole('radio', { name: '예약 발송' }).click();
  await page.locator('input[type=date]').fill(date);
  await page.locator('input[type=time]').fill('10:30');
  const submit = page.getByRole('button', { name: '알림 등록', exact: true });
  await submit.click();
  await expect(page.getByText('등록 결과를 확인할 수 없습니다.', { exact: false })).toBeVisible();

  await page.clock.setFixedTime(new Date(Date.parse(scheduledAt) + day));
  await submit.click();
  await expect(page.getByText('보안 토큰을 다시 확인해 주세요.', { exact: false })).toBeVisible();

  const title = page.getByRole('textbox', { name: '제목' });
  await title.fill('다른 예약');
  await submit.click();
  await expect(page.getByText('현재보다 늦고 30일 이내인 서울 시각을 선택하세요.')).toBeVisible();
  expect(writes).toHaveLength(2);

  await title.fill(record.title);
  await submit.click();
  await expect(page.getByRole('heading', { name: '알림 상세' })).toBeVisible();
  expect(writes[0].key).toBeTruthy();
  expect(writes[0].body.scheduledAt).toBe(scheduledAt);
  expect(writes).toHaveLength(3);
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[2]).toEqual(writes[0]);
  await expect(page.getByText(record.recipientMasked)).toBeVisible();
  await expect(page.getByText('+821000000000')).toHaveCount(0);
});

test('재시도 중 충돌하면 최신 상태를 조회하고 새 버전에서 허용한 결과 정리만 제출한다', async ({ page }) => {
  let record: NotificationDetail = { ...notification(), status: 'FAILED', version: 3, allowedActions: ['RETRY'] };
  const path = '**/api/v1/notifications/' + record.notificationId;
  let reads = 0;
  await page.route(path, route => {
    reads++;
    return route.fulfill({ json: record });
  });
  await page.route(path + '/retries', route => {
    record = { ...record, status: 'UNKNOWN', version: 4, allowedActions: ['RESOLVE_UNKNOWN'] };
    return route.fulfill({ status: 409, json: { code: 'STATE_OR_VERSION_CONFLICT', detail: '알림 상태가 변경되었습니다.' } });
  });
  await page.route(path + '/resolutions', route => {
    record = { ...record, status: 'FAILED', version: 5, allowedActions: ['RETRY'] };
    return route.fulfill({ json: record });
  });

  await page.goto('/#/notifications/' + record.notificationId);
  await page.getByRole('button', { name: '재시도 요청', exact: true }).click();
  const reason = '공급자의 이전 시도 미접수를 확인했습니다.';
  await page.getByRole('textbox', { name: '재시도 사유' }).fill(reason);
  const retry = page.waitForRequest(request => request.url().endsWith('/retries'));
  await page.getByRole('button', { name: '재시도 요청하기' }).click();
  expect((await retry).postDataJSON()).toEqual({ expectedVersion: 3, reason });

  await expect(page.getByText('조치 시점에 알림 상태가 변경되었습니다.')).toBeVisible();
  await page.getByRole('button', { name: '결과 정리', exact: true }).click();
  expect(reads).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('button', { name: '재시도 요청', exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: '확인 결과' }).click();
  await page.getByRole('option', { name: '미발송 확인' }).click();
  const evidence = '공급자의 보관 기록을 조회하여 이 발송 요청이 접수되지 않았음을 확인했습니다.';
  await page.getByRole('textbox', { name: '확인 근거' }).fill(evidence);
  const resolve = page.waitForRequest(request => request.url().endsWith('/resolutions'));
  await page.getByRole('button', { name: '확인 결과 저장' }).click();
  expect((await resolve).postDataJSON()).toEqual({ expectedVersion: 4, resolution: 'NOT_SENT', evidence });
  await expect(page.getByText('운영 조치가 반영되었습니다.')).toBeVisible();
});
