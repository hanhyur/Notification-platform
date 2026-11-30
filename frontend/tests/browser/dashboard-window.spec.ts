import { expect, test, type Page } from '@playwright/test';
import type { Dashboard } from '../../src/contracts/types';

const day = 86_400_000;
const initialTime = '2026-11-20T09:00:00.000Z';

function windowEndingAt(to: string, days: number) {
  return { from: new Date(Date.parse(to) - days * day).toISOString(), to };
}

async function mockDashboard(page: Page) {
  const server = { now: initialTime, failDashboard: false, failRecent: false };
  const recent: Record<string, string>[] = [];
  const dashboard: Record<string, string>[] = [];
  await page.clock.setFixedTime(new Date('2026-11-22T09:00:00Z'));
  await page.route('**/api/v1/auth/session', route => route.fulfill({
    json: { operatorId: 'clock-test', displayName: '운영자', roles: ['OPERATOR'] },
  }));
  await page.route(/\/api\/v1\/dashboard(?:\?.*)?$/, route => {
    const params = Object.fromEntries(new URL(route.request().url()).searchParams);
    dashboard.push(params);
    if (server.failDashboard) return route.fulfill({ status: 503, json: { detail: '집계 일시 중단' } });
    const range = params.from || params.to ? { from: params.from, to: params.to } : windowEndingAt(server.now, 7);
    if (!range.from || !range.to || Date.parse(range.to) > Date.parse(server.now)) {
      return route.fulfill({ status: 422, json: { detail: '서버의 현재 시각 이후는 조회할 수 없습니다.' } });
    }
    const result: Dashboard = {
      window: range, generatedAt: server.now, countsByStatus: {
        SCHEDULED: 0, QUEUED: 0, SENDING: 0, ACCEPTED: 0, RETRY_WAIT: 0, FAILED: 0, UNKNOWN: 0,
      }, totalCreated: 0, pendingCount: 0, oldestDueLagSeconds: 0,
    };
    return route.fulfill({ json: result });
  });
  await page.route(/\/api\/v1\/notifications(?:\?.*)?$/, route => {
    recent.push(Object.fromEntries(new URL(route.request().url()).searchParams));
    if (server.failRecent) return route.fulfill({ status: 503, json: { detail: '최근 알림 일시 중단' } });
    return route.fulfill({ json: { items: [], hasNext: false, nextCursor: null } });
  });
  return { server, recent, dashboard };
}

test('브라우저 시계가 앞서도 7일·1일·30일의 지표, 최근 목록, 이력 링크가 서버 기간과 일치한다', async ({ page }) => {
  const { server, recent, dashboard } = await mockDashboard(page);
  async function expectWindow(days: number) {
    const range = windowEndingAt(server.now, days);
    await expect.poll(() => recent.at(-1)).toEqual({ ...range, size: '5' });
    const params = new URLSearchParams(range);
    await expect(page.getByRole('link', { name: '목록 보기' })).toHaveAttribute('href', '#/notifications?' + params);
    params.set('status', 'FAILED');
    await expect(page.getByRole('link', { name: '발송 실패' })).toHaveAttribute('href', '#/notifications?' + params);
  }

  await page.goto('/#/');
  await expectWindow(7);
  expect(dashboard).toEqual([{}]);
  for (const [days, label, serverTime] of [
    [1, '최근 24시간', '2026-11-20T09:45:00.000Z'],
    [30, '최근 30일', '2026-11-20T10:15:00.000Z'],
  ] as const) {
    server.now = serverTime;
    await page.getByRole('combobox', { name: '대시보드 조회 기간' }).click();
    await page.getByRole('option', { name: label }).click();
    await expectWindow(days);
  }
  server.now = '2026-11-20T11:00:00.000Z';
  await page.getByRole('button', { name: '새로고침' }).click();
  await expectWindow(30);
});

test('집계 또는 최근 알림만 실패해도 재시도로 선택 기간의 화면을 복구한다', async ({ page }) => {
  const { server, recent } = await mockDashboard(page);
  server.failDashboard = true;
  await page.goto('/#/');
  await expect(page.getByText('집계를 불러오지 못했습니다')).toBeVisible();
  expect(recent).toHaveLength(0);

  server.failDashboard = false;
  server.failRecent = true;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('최근 알림을 불러오지 못했습니다')).toBeVisible();
  await expect(page.getByRole('heading', { name: '상태별 분포' })).toBeVisible();

  server.failRecent = false;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('조회 기간에 등록된 알림이 없습니다.')).toBeVisible();
  expect(recent.at(-1)).toEqual({ ...windowEndingAt(server.now, 7), size: '5' });
});
