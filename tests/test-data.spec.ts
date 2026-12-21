import { test, expect } from '@playwright/test';
import { makeCheckoutInfo, makeTestOrder, makeTestUser } from '../src/data/factory';

/**
 * The factory itself is worth a test: if generated data collides or loses
 * its shape, parallel tests start failing for reasons that look like
 * product bugs.
 */
test.describe('Test data factory', { tag: '@data' }, () => {
  test('generated users are unique and well-formed', () => {
    const users = Array.from({ length: 50 }, () => makeTestUser());
    const emails = new Set(users.map((user) => user.email));
    expect(emails.size).toBe(users.length);
    for (const user of users) {
      expect(user.email).toMatch(/^[^@\s]+@example\.com$/);
      expect(user.password.length).toBeGreaterThanOrEqual(12);
    }
  });

  test('overrides win over generated defaults', () => {
    const info = makeCheckoutInfo({ firstName: 'Dilara' });
    expect(info.firstName).toBe('Dilara');
    expect(info.postalCode).toBe('33160');
    expect(info.lastName).toContain('Lovelace-');
  });

  test('generated orders carry unique ids and a currency', () => {
    const first = makeTestOrder();
    const second = makeTestOrder({ total: 99.5 });
    expect(first.id).not.toBe(second.id);
    expect(second.total).toBe(99.5);
    expect(second.currency).toBe('USD');
  });
});
