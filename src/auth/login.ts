import type { Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import type { DemoUser } from '../data/users';

/**
 * Where the authenticated browser state (cookies + local storage) is saved
 * by the setup project and reused by every other test.
 */
export const STORAGE_STATE_PATH = '.auth/user.json';

/**
 * Reusable login helper.
 *
 * Login through the UI is tested once, in tests/login.spec.ts. Every other
 * test should start already authenticated instead of clicking through the
 * login form again: it is faster and a login-page change breaks one test,
 * not the whole suite.
 *
 * SauceDemo has no login API, so the setup project signs in through the UI
 * once and saves the session with storageState. In a real product this
 * helper would POST to the auth API instead, for example:
 *
 *   const response = await request.post('/api/login', { data: user });
 *   await request.storageState({ path: STORAGE_STATE_PATH });
 *
 * The rest of the framework would not change: tests only consume the saved
 * session, they do not care how it was created.
 */
export async function loginAndSaveSession(page: Page, user: DemoUser): Promise<void> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(user);
  await page.waitForURL('**/inventory.html');
  await page.context().storageState({ path: STORAGE_STATE_PATH });
}
