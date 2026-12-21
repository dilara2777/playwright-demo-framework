import { test, expect } from '@playwright/test';

test('probe: intentionally failing', async () => {
  expect('actual').toBe('expected');
});

test.skip('probe: intentionally skipped', async () => {});

test('probe: flaky, passes on retry', async ({ browserName }, testInfo) => {
  expect(browserName).toBeTruthy();
  expect(testInfo.retry).toBeGreaterThan(0);
});
