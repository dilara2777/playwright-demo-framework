import { devices } from '@playwright/test';
import { test, expect } from '../src/fixtures/test-fixtures';

/**
 * Mobile viewport checks.
 *
 * Most shoppers are on a phone. A layout that needs horizontal scrolling,
 * or a button pushed off-screen, is a lost sale. These tests run the key
 * flow at a phone size and assert the page never overflows sideways.
 *
 * Only the viewport/touch fields are taken from the device descriptor:
 * spreading the whole iPhone descriptor would also switch the browser
 * engine to WebKit, which cannot be done inside a describe group and is
 * not what this suite is about. The tests run on Chromium and Firefox at
 * a phone size.
 */
const iphone = devices['iPhone 14'];
test.use({
  viewport: iphone.viewport,
  // isMobile is Chromium-only in Playwright, so it is left out:
  // the Firefox project must be able to run these tests too.
  hasTouch: iphone.hasTouch,
  userAgent: iphone.userAgent,
  deviceScaleFactor: iphone.deviceScaleFactor,
});

test.describe('Mobile viewport', { tag: '@mobile' }, () => {
  test('inventory fits the phone screen without horizontal scrolling', async ({
    loggedIn,
    page,
  }) => {
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    expect(await loggedIn.productNames()).not.toHaveLength(0);
  });

  test('add to cart works at phone size', async ({ loggedIn }) => {
    await loggedIn.addToCartByName('Sauce Labs Backpack');
    expect(await loggedIn.cartItemCount()).toBe(1);
  });
});
