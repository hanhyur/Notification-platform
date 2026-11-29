import { expect, test } from '@playwright/test';

test('키보드로 본문으로 이동해도 현재 목록 주소와 검색 조건을 유지한다', async ({ page }) => {
  await page.route('**/api/v1/auth/session', route => route.fulfill({
    json: { operatorId: 'keyboard', displayName: '운영자', roles: ['OPERATOR'] },
  }));
  await page.route('**/api/v1/notifications?**', route => route.fulfill({
    json: { items: [], nextCursor: null, hasNext: false },
  }));
  await page.goto('/#/notifications?status=FAILED');
  await expect(page.getByRole('heading', { name: '알림 목록' })).toBeVisible();
  const route = page.url();
  const skip = page.getByRole('link', { name: /본문.*건너뛰기/ });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveURL(route);
});

test('화면 파일을 받지 못해도 같은 주소에서 다시 열 수 있다', async ({ page }) => {
  await page.route('**/api/v1/auth/session', route => route.fulfill({
    json: { operatorId: 'recovery', displayName: '운영자', roles: ['OPERATOR'] },
  }));
  const moduleUrl = '**/assets/Register-*.js';
  await page.route(moduleUrl, route => route.abort('failed'));
  await page.goto('/#/notifications/new');
  await expect(page.getByRole('heading', { name: '화면을 열 수 없습니다' })).toBeVisible();
  await page.unroute(moduleUrl);
  await page.getByRole('button', { name: '화면 다시 열기' }).click();
  await expect(page.getByRole('heading', { name: '알림 등록', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#\/notifications\/new$/);
});
