import { test as base } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { InventoryPage } from '../pages/InventoryPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { users } from '../data/users';

type DemoUserKey = keyof typeof users;

type Fixtures = {
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  /**
   * Which demo user the `loggedIn` fixture signs in as.
   * Override per file with `test.use({ currentUser: 'problem' })`.
   * Only users who can log in work here (not `lockedOut`).
   */
  currentUser: DemoUserKey;
  /**
   * Lands on the inventory page already authenticated.
   * The standard user's session comes from the setup project
   * (.auth/user.json, see src/auth/login.ts); other demo users sign in
   * through the UI here because no saved session exists for them.
   */
  loggedIn: InventoryPage;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  inventoryPage: async ({ page }, use) => {
    await use(new InventoryPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },
  currentUser: ['standard', { option: true }],
  loggedIn: async ({ page, currentUser }, use) => {
    if (currentUser === 'standard') {
      // Session was saved by the setup project and loaded via storageState
      // in playwright.config.ts. No login form, no clicking.
      await page.goto('/inventory.html');
    } else {
      const login = new LoginPage(page);
      await login.goto();
      await login.login(users[currentUser]);
      await page.waitForURL('**/inventory.html');
    }
    await use(new InventoryPage(page));
  },
});

export { expect } from '@playwright/test';
