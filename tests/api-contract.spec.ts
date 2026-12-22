import { test, expect } from '@playwright/test';

/**
 * Contract / schema validation for API responses.
 *
 * A 200 status is not a contract. The frontend depends on the *shape* of
 * the response: field names, types, and which fields are always present.
 * If the backend renames `userId` to `user_id`, status-code tests stay green
 * while the UI breaks. These tests pin the shape down.
 *
 * In a bigger project this schema would live in a shared contract file
 * (JSON Schema, Zod, Pact). Here it is a small explicit validator so the
 * idea is visible without extra dependencies.
 */

type FieldType = 'number' | 'string' | 'boolean' | 'object' | 'array';

function expectShape(value: unknown, schema: Record<string, FieldType>): void {
  expect(value).toBeTruthy();
  expect(typeof value).toBe('object');
  const record = value as Record<string, unknown>;
  for (const [field, type] of Object.entries(schema)) {
    expect(record, `missing field "${field}"`).toHaveProperty(field);
    const actual = Array.isArray(record[field]) ? 'array' : typeof record[field];
    expect(actual, `field "${field}" should be ${type}`).toBe(type);
  }
}

const POST_SCHEMA = { id: 'number', userId: 'number', title: 'string', body: 'string' } as const;
const USER_SCHEMA = {
  id: 'number',
  name: 'string',
  username: 'string',
  email: 'string',
  address: 'object',
  company: 'object',
} as const;

test.describe('API contract (JSONPlaceholder)', { tag: '@contract' }, () => {
  const baseURL = 'https://jsonplaceholder.typicode.com';

  test('GET /posts/1 matches the post schema', async ({ request }) => {
    const response = await request.get(`${baseURL}/posts/1`);
    expect(response.status()).toBe(200);
    expectShape(await response.json(), POST_SCHEMA);
  });

  test('every item in GET /posts matches the post schema', async ({ request }) => {
    const response = await request.get(`${baseURL}/posts`);
    expect(response.status()).toBe(200);
    const posts = await response.json();
    expect(Array.isArray(posts)).toBe(true);
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      expectShape(post, POST_SCHEMA);
    }
  });

  test('GET /users/1 matches the user schema, including nested objects', async ({ request }) => {
    const response = await request.get(`${baseURL}/users/1`);
    expect(response.status()).toBe(200);
    const user = await response.json();
    expectShape(user, USER_SCHEMA);
    expectShape(user.address, { street: 'string', city: 'string', zipcode: 'string' });
    expect(user.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  });

  test('created resource echoes the contract fields back', async ({ request }) => {
    const response = await request.post(`${baseURL}/posts`, {
      data: { title: 'contract check', body: 'shape matters', userId: 7 },
    });
    expect(response.status()).toBe(201);
    const created = await response.json();
    expectShape(created, POST_SCHEMA);
    expect(created).toMatchObject({ title: 'contract check', userId: 7 });
  });
});
