import { test, expect } from '../src/fixtures/test-fixtures';
import type { Page } from '@playwright/test';

/**
 * Empty states and rare backend responses.
 *
 * Happy-path data hides two classes of bugs:
 * 1. Empty states: no orders, no search results, no notifications. Users
 *    must see a clear message and a next action, not a blank screen.
 * 2. Rare or broken data: missing fields, nulls, unknown status values,
 *    duplicate ids. The UI must degrade gracefully instead of crashing.
 *
 * Route interception feeds the page exactly the payload each test wants,
 * including payloads a real backend "should never" send. It will, one day.
 */

const ITEMS_URL = 'https://demo.local/api/items';

async function openItemsPage(page: Page): Promise<void> {
  await page.setContent(`
    <h1>Orders</h1>
    <input id="search" placeholder="Search orders" />
    <ul id="list"></ul>
    <p id="empty" role="status" hidden></p>
    <p id="notifications" role="status"></p>
    <script>
      const list = document.getElementById('list');
      const empty = document.getElementById('empty');
      const notifications = document.getElementById('notifications');
      const search = document.getElementById('search');
      let orders = [];

      function statusLabel(status) {
        const known = { paid: 'Paid', shipped: 'Shipped', refunded: 'Refunded' };
        return known[status] || 'Status unknown';
      }

      function render(items, emptyMessage) {
        list.innerHTML = '';
        empty.hidden = items.length > 0;
        empty.textContent = emptyMessage;
        for (const item of items) {
          const li = document.createElement('li');
          const name = item.name || 'Unnamed order';
          const price = typeof item.price === 'number' ? '$' + item.price.toFixed(2) : 'price unavailable';
          li.textContent = name + ' - ' + price + ' - ' + statusLabel(item.status);
          list.appendChild(li);
        }
      }

      fetch('${ITEMS_URL}')
        .then((response) => response.json())
        .then((data) => {
          // Defensive: dedupe by id, tolerate missing arrays.
          const seen = new Set();
          orders = (data.orders || []).filter((order) => {
            if (seen.has(order.id)) return false;
            seen.add(order.id);
            return true;
          });
          render(orders, 'No orders yet. Place your first order.');
          const notes = data.notifications || [];
          notifications.textContent =
            notes.length === 0 ? 'No new notifications' : notes.length + ' new notifications';
        })
        .catch(() => render([], 'Could not load orders. Please retry.'));

      search.addEventListener('input', () => {
        const query = search.value.toLowerCase();
        const matches = orders.filter((order) =>
          (order.name || '').toLowerCase().includes(query),
        );
        render(matches, 'No results for "' + search.value + '"');
      });
    </script>
  `);
}

async function mockItems(page: Page, body: unknown): Promise<void> {
  await page.route(ITEMS_URL, (route) => route.fulfill({ json: body as object }));
}

test.describe('Empty states', { tag: '@edge' }, () => {
  test('no orders and no notifications show clear empty messages', async ({ page }) => {
    await mockItems(page, { orders: [], notifications: [] });
    await openItemsPage(page);

    await expect(page.getByRole('status').first()).toHaveText(
      'No orders yet. Place your first order.',
    );
    await expect(page.locator('#notifications')).toHaveText('No new notifications');
    await expect(page.locator('#list li')).toHaveCount(0);
  });

  test('search with no matches shows a no-results state, clearing restores the list', async ({
    page,
  }) => {
    await mockItems(page, {
      orders: [{ id: 1, name: 'Backpack', price: 29.99, status: 'paid' }],
      notifications: [{}],
    });
    await openItemsPage(page);
    await expect(page.locator('#list li')).toHaveCount(1);

    await page.getByPlaceholder('Search orders').fill('spaceship');
    await expect(page.locator('#list li')).toHaveCount(0);
    await expect(page.getByRole('status').first()).toHaveText('No results for "spaceship"');

    await page.getByPlaceholder('Search orders').fill('');
    await expect(page.locator('#list li')).toHaveCount(1);
  });

  test('empty cart on the real store shows no items and no badge', async ({ loggedIn }) => {
    expect(await loggedIn.cartItemCount()).toBe(0);
    await loggedIn.openCart();
    await expect(loggedIn.page.getByTestId('checkout')).toBeVisible();
  });
});

test.describe('Rare and broken backend data', { tag: '@edge' }, () => {
  test('missing fields and nulls render fallbacks instead of crashing', async ({ page }) => {
    await mockItems(page, {
      orders: [
        { id: 1, name: null, price: null, status: 'paid' },
        { id: 2, status: 'shipped' },
      ],
      notifications: null,
    });
    await openItemsPage(page);

    await expect(page.locator('#list li')).toHaveText([
      'Unnamed order - price unavailable - Paid',
      'Unnamed order - price unavailable - Shipped',
    ]);
    await expect(page.locator('#notifications')).toHaveText('No new notifications');
  });

  test('unknown status value from a newer backend gets a safe label', async ({ page }) => {
    await mockItems(page, {
      orders: [{ id: 1, name: 'Bike Light', price: 9.99, status: 'pending_review_v2' }],
      notifications: [],
    });
    await openItemsPage(page);

    await expect(page.locator('#list li')).toHaveText(['Bike Light - $9.99 - Status unknown']);
  });

  test('duplicate ids in the payload are shown once', async ({ page }) => {
    await mockItems(page, {
      orders: [
        { id: 1, name: 'Backpack', price: 29.99, status: 'paid' },
        { id: 1, name: 'Backpack', price: 29.99, status: 'paid' },
        { id: 2, name: 'Onesie', price: 7.99, status: 'refunded' },
      ],
      notifications: [],
    });
    await openItemsPage(page);

    await expect(page.locator('#list li')).toHaveCount(2);
  });

  test('payload without the expected arrays does not crash the page', async ({ page }) => {
    await mockItems(page, { unexpected: true });
    await openItemsPage(page);

    await expect(page.getByRole('status').first()).toHaveText(
      'No orders yet. Place your first order.',
    );
  });
});
