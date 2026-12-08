import { withTransaction } from '../../src/lib/db.js';

// The only file of the seed script that holds SQL. Orders and payments are
// written through the app's createOrder; only the dev reset below is its own.

/**
 * Removes a store's orders and everything that refers to them, children
 * first, in one transaction. A development reset, not a business operation.
 */
export async function deleteStore(store: string): Promise<void> {
  const owned = 'SELECT id FROM orders WHERE store = $1';
  await withTransaction(async (client) => {
    await client.query(`DELETE FROM sync_events WHERE order_id IN (${owned})`, [
      store,
    ]);
    await client.query(`DELETE FROM actions WHERE order_id IN (${owned})`, [
      store,
    ]);
    await client.query(`DELETE FROM payments WHERE order_id IN (${owned})`, [
      store,
    ]);
    await client.query('DELETE FROM orders WHERE store = $1', [store]);
  });
}
