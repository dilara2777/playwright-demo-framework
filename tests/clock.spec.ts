import { test, expect, type Page } from '@playwright/test';

/**
 * Clock mocking with page.clock.
 *
 * Payment products are full of time: due dates, grace periods, "pay within
 * 24 hours" countdowns. Waiting real time in a test is slow and flaky, and
 * changing the system clock is worse. Playwright can freeze and fast-forward
 * the page clock instead, so a 24-hour countdown is tested in milliseconds.
 */

async function openPaymentDuePage(page: Page): Promise<void> {
  await page.setContent(`
    <h1>Payment due</h1>
    <p id="status" role="status"></p>
    <script>
      const dueAt = Date.now() + 24 * 60 * 60 * 1000;
      const status = document.getElementById('status');
      function render() {
        const remainingMs = dueAt - Date.now();
        if (remainingMs <= 0) {
          status.textContent = 'Payment overdue';
        } else {
          const hours = Math.ceil(remainingMs / 3600000);
          status.textContent = 'Due in ' + hours + ' hours';
        }
      }
      render();
      setInterval(render, 60000);
    </script>
  `);
}

test.describe('Clock mocking', { tag: '@clock' }, () => {
  test('countdown reaches overdue after fast-forwarding 24 hours', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-21T09:00:00') });
    await openPaymentDuePage(page);
    await expect(page.getByRole('status')).toHaveText('Due in 24 hours');

    // Jump the page clock past the deadline, then let one interval tick
    // run so the UI re-renders. Exact intermediate countdown values are
    // boundary-sensitive and make the test flaky, so they are not asserted.
    await page.clock.setSystemTime(new Date('2026-12-22T10:00:00'));
    await page.clock.runFor('01:00');
    await expect(page.getByRole('status')).toHaveText('Payment overdue');
  });

  test('fixed time makes date-dependent UI deterministic', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-25T12:00:00'));
    await page.setContent(`
      <p id="today"></p>
      <script>
        document.getElementById('today').textContent =
          new Date().toISOString().slice(0, 10);
      </script>
    `);
    await expect(page.locator('#today')).toHaveText('2026-12-25');
  });
});
