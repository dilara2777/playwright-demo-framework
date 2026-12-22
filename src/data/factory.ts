/**
 * Test data factory.
 *
 * Hard-coded data collides when tests run in parallel or repeat against a
 * shared backend: two tests creating "Ada Lovelace" can interfere. A factory
 * generates a fresh, unique value per call, with overrides for the fields a
 * specific test cares about.
 *
 * The counter makes values unique within a run; the random suffix makes
 * them unique across runs and workers.
 */

let counter = 0;

function uniqueSuffix(): string {
  counter += 1;
  return `${counter}-${Math.random().toString(36).slice(2, 8)}`;
}

export type CheckoutInfo = {
  firstName: string;
  lastName: string;
  postalCode: string;
};

export function makeCheckoutInfo(overrides: Partial<CheckoutInfo> = {}): CheckoutInfo {
  const suffix = uniqueSuffix();
  return {
    firstName: `Ada-${suffix}`,
    lastName: `Lovelace-${suffix}`,
    postalCode: '33160',
    ...overrides,
  };
}

export type TestUser = {
  username: string;
  email: string;
  password: string;
};

export function makeTestUser(overrides: Partial<TestUser> = {}): TestUser {
  const suffix = uniqueSuffix();
  return {
    username: `qa-user-${suffix}`,
    email: `qa-user-${suffix}@example.com`,
    password: 'Test-password-123!',
    ...overrides,
  };
}

export type TestOrder = {
  id: string;
  itemCount: number;
  total: number;
  currency: 'USD';
};

export function makeTestOrder(overrides: Partial<TestOrder> = {}): TestOrder {
  const suffix = uniqueSuffix();
  return {
    id: `order-${suffix}`,
    itemCount: 1,
    total: 40.0,
    currency: 'USD',
    ...overrides,
  };
}
