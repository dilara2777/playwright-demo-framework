import { test, expect } from '../src/fixtures/test-fixtures';

/**
 * Basic accessibility checks without extra dependencies.
 *
 * These cover the failures that hurt real users most often: images without
 * alt text, buttons a screen reader cannot name, inputs without labels, and
 * a page that cannot be used with a keyboard. A full audit would add
 * axe-core (@axe-core/playwright) on top of these checks.
 */

test.describe('Accessibility basics: login page', { tag: '@a11y' }, () => {
  // The login page must be tested logged out, like tests/login.spec.ts.
  // This override lives only in this describe group: the inventory test
  // below needs the saved session from the setup project.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login page: inputs are labelled and the button has an accessible name', async ({
    loginPage,
    page,
  }) => {
    await loginPage.goto();

    await expect(page.locator('html')).toHaveAttribute('lang', /.+/);
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();

    // Every visible input should be reachable by an accessible name,
    // a label, or at minimum a placeholder a screen reader can announce.
    const inputs = page.locator('input:visible');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const input = inputs.nth(i);
      const name =
        (await input.getAttribute('aria-label')) ??
        (await input.getAttribute('placeholder')) ??
        (await input.getAttribute('name'));
      expect(name, `input ${i} has no accessible name`).toBeTruthy();
    }
  });

  test('login page: keyboard can reach and submit the form', async ({ loginPage, page }) => {
    await loginPage.goto();
    await loginPage.usernameInput.focus();
    await expect(loginPage.usernameInput).toBeFocused();

    await page.keyboard.type('standard_user');
    await page.keyboard.press('Tab');
    await expect(loginPage.passwordInput).toBeFocused();

    await page.keyboard.type('secret_sauce');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/inventory\.html/);
  });
});

test.describe('Accessibility basics: inventory', { tag: '@a11y' }, () => {
  test('inventory: product images have alt text and buttons are named', async ({
    loggedIn,
    page,
  }) => {
    const images = page.locator('.inventory_item img');
    // count() does not auto-wait: let the inventory render first.
    await expect(images.first()).toBeVisible();
    const imageCount = await images.count();
    expect(imageCount).toBeGreaterThan(0);
    for (let i = 0; i < imageCount; i += 1) {
      const alt = await images.nth(i).getAttribute('alt');
      expect(alt, `product image ${i} is missing alt text`).toBeTruthy();
    }

    const addButtons = page.getByRole('button', { name: /add to cart/i });
    await expect(addButtons.first()).toBeVisible();
    expect(await loggedIn.productNames()).not.toHaveLength(0);
  });
});
