import { test as setup } from '@playwright/test';
import { loginAndSaveSession } from '../src/auth/login';
import { users } from '../src/data/users';

/**
 * Setup project: runs once before the browser projects.
 * Signs in as the standard user and saves the session to .auth/user.json.
 * Chromium and Firefox projects load that file via `storageState` in
 * playwright.config.ts, so their tests start already logged in.
 */
setup('authenticate as standard user', async ({ page }) => {
  await loginAndSaveSession(page, users.standard);
});
