import { test, expect, type Page } from '@playwright/test';

/**
 * Network failure-mode tests.
 *
 * Real users pay on slow, flaky networks. The dangerous bugs live there:
 * a double click on a frozen "Pay" button can mean a double charge, and a
 * 500 from the API must become a clear message, not a white screen.
 *
 * Playwright can simulate all of this with route interception:
 * `page.route()` catches requests before they leave the browser, so a test
 * can delay them, fail them, or answer with garbage, deterministically.
 *
 * The page under test is a tiny fake checkout rendered with `setContent`.
 * It POSTs to https://demo.local/api/pay, which does not exist: every
 * request is answered by the route handler in each test. That keeps the
 * suite fast and independent from any real backend.
 */

const PAY_URL = 'https://demo.local/api/pay';

/** Renders a minimal checkout page with one Pay button and a status line. */
async function openCheckout(page: Page): Promise<void> {
  await page.setContent(`
    <h1>Checkout</h1>
    <button id="pay">Pay $40.00</button>
    <p id="status" role="status"></p>
    <script>
      const button = document.getElementById('pay');
      const status = document.getElementById('status');
      button.addEventListener('click', async () => {
        // Guard against double submission while a payment is in flight.
        button.disabled = true;
        status.textContent = 'Processing...';
        try {
          const response = await fetch('${PAY_URL}', { method: 'POST' });
          const body = await response.json();
          if (!response.ok || body.status !== 'paid') {
            throw new Error(body.message || 'Payment failed');
          }
          status.textContent = 'Paid. Order ' + body.orderId;
        } catch (error) {
          status.textContent = 'Error: ' + error.message + '. Please try again.';
          button.disabled = false;
        }
      });
    </script>
  `);
}

test.describe('Network failure modes', { tag: '@network' }, () => {
  test('slow API: button stays disabled and a double click sends one request', async ({ page }) => {
    let requests = 0;
    await page.route(PAY_URL, async (route) => {
      requests += 1;
      // Simulate a slow payment API: the answer takes 1.5 seconds.
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fulfill({ json: { status: 'paid', orderId: 'A-100' } });
    });

    await openCheckout(page);
    const payButton = page.getByRole('button', { name: 'Pay $40.00' });
    await payButton.click();

    // While the request is in flight the user sees progress and cannot
    // submit again. This is the double-charge protection.
    await expect(page.getByRole('status')).toHaveText('Processing...');
    await expect(payButton).toBeDisabled();
    await payButton.click({ force: true });

    await expect(page.getByRole('status')).toHaveText('Paid. Order A-100');
    expect(requests).toBe(1);
  });

  test('API 500: clear error message, then retry succeeds', async ({ page }) => {
    let attempt = 0;
    await page.route(PAY_URL, async (route) => {
      attempt += 1;
      if (attempt === 1) {
        await route.fulfill({
          status: 500,
          json: { message: 'Payment service unavailable' },
        });
      } else {
        await route.fulfill({ json: { status: 'paid', orderId: 'A-101' } });
      }
    });

    await openCheckout(page);
    const payButton = page.getByRole('button', { name: 'Pay $40.00' });

    await payButton.click();
    await expect(page.getByRole('status')).toHaveText(
      'Error: Payment service unavailable. Please try again.',
    );
    // The button must be usable again after a failure.
    await expect(payButton).toBeEnabled();

    await payButton.click();
    await expect(page.getByRole('status')).toHaveText('Paid. Order A-101');
    expect(attempt).toBe(2);
  });

  test('network abort: user gets an error instead of a frozen page', async ({ page }) => {
    await page.route(PAY_URL, (route) => route.abort('connectionreset'));

    await openCheckout(page);
    await page.getByRole('button', { name: 'Pay $40.00' }).click();

    await expect(page.getByRole('status')).toContainText('Error:');
    await expect(page.getByRole('status')).toContainText('Please try again.');
    await expect(page.getByRole('button', { name: 'Pay $40.00' })).toBeEnabled();
  });

  test('malformed API response: unexpected payload is treated as an error', async ({ page }) => {
    // HTTP 200 is not enough: the body must also make sense.
    await page.route(PAY_URL, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: 'not-json' }),
    );

    await openCheckout(page);
    await page.getByRole('button', { name: 'Pay $40.00' }).click();

    await expect(page.getByRole('status')).toContainText('Error:');
    await expect(page.getByRole('button', { name: 'Pay $40.00' })).toBeEnabled();
  });

  test('offline mid-checkout: failure is reported, retry works back online', async ({
    page,
    context,
  }) => {
    await openCheckout(page);
    const payButton = page.getByRole('button', { name: 'Pay $40.00' });

    await context.setOffline(true);
    await payButton.click();
    await expect(page.getByRole('status')).toContainText('Error:');

    await context.setOffline(false);
    await page.route(PAY_URL, (route) =>
      route.fulfill({ json: { status: 'paid', orderId: 'A-102' } }),
    );
    await payButton.click();
    await expect(page.getByRole('status')).toHaveText('Paid. Order A-102');
  });
});
