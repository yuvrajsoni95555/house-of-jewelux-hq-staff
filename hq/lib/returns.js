/* Returns follow the policy published on the website: asked within 3 days of delivery, unused, 20% deducted, refunded only after the quality check. */
import { allow, deny, record, uuid } from './core.js';
import { receiveStock } from './commerce.js';
import { creditRefund } from './invoices.js';

export const RETURN_DAYS = 3, REFUND_PERCENT = 80;
export const RETURN_NEXT = { requested: ['approved', 'rejected'], approved: ['received', 'rejected'], received: ['refunded'], refunded: [], rejected: [] };
export const needs = to => (to === 'refunded' ? 'finance:write' : 'orders:write');

export const requestReturn = (db, actorId, orderId, itemId, quantity, reason) => db.tx(async t => {
  await allow(t, actorId, 'orders:write');
  const order = (await t.query('SELECT id, status FROM orders WHERE id = $1 FOR UPDATE', [uuid(orderId)])).rows[0] ?? deny('Order not found');
  if (order.status !== 'delivered') deny('Only a delivered order can be returned');
  const { days } = (await t.query(`SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date - (max(created_at) AT TIME ZONE 'Asia/Kolkata')::date AS days FROM order_status_history WHERE order_id = $1 AND status = 'delivered'`, [order.id])).rows[0];
  if (days === null || days > RETURN_DAYS) deny(`The ${RETURN_DAYS}-day return window is over`);
  const item = (await t.query(`SELECT i.id, i.unit_price_paise, i.quantity - COALESCE((SELECT sum(quantity) FROM returns WHERE order_item_id = i.id AND status <> 'rejected'), 0)::int AS left
    FROM order_items i WHERE i.id = $1 AND i.order_id = $2`, [uuid(itemId), order.id])).rows[0] ?? deny('Item not found');
  const n = Number(quantity), why = String(reason || '').trim().slice(0, 500);
  if (!Number.isSafeInteger(n) || n < 1 || n > item.left) deny(`You can return up to ${item.left} of this item`);
  if (!why) deny('Give a reason');
  const refund = Math.round(item.unit_price_paise * n * REFUND_PERCENT / 100);
  const { id } = (await t.query('INSERT INTO returns (order_item_id, quantity, reason, refund_paise) VALUES ($1,$2,$3,$4) RETURNING id', [item.id, n, why, refund])).rows[0];
  await record(t, actorId, 'return.requested', 'return', id, { quantity: n, refund });
  return id;
});

/* "received" means the piece came back and passed the quality check, so it goes back on sale. */
export const moveReturn = (db, actorId, returnId, to, reference = '') => db.tx(async t => {
  await allow(t, actorId, needs(to));
  const row = (await t.query('SELECT r.*, i.variant_id, i.order_id FROM returns r JOIN order_items i ON i.id = r.order_item_id WHERE r.id = $1 FOR UPDATE OF r', [uuid(returnId)])).rows[0] ?? deny('Return not found');
  if (!RETURN_NEXT[row.status].includes(to)) deny('That step is not allowed for this return');
  if (to === 'received') await receiveStock(t, actorId, row.variant_id, row.quantity, 'Returned by customer');
  if (to === 'refunded') {
    const ref = String(reference || '').trim();
    if (!ref || ref.length > 100) deny('Enter the refund reference (UTR or transaction id)');
    if ((await t.query('SELECT 1 FROM returns WHERE refund_reference = $1', [ref])).rows.length) deny('This refund reference is already used');
    await t.query('UPDATE returns SET refund_reference = $2, refunded_at = now() WHERE id = $1', [row.id, ref]);
    await creditRefund(t, actorId, row.order_id, row);
  }
  await t.query('UPDATE returns SET status = $2 WHERE id = $1', [row.id, to]);
  await record(t, actorId, 'return.status_changed', 'return', row.id, { from: row.status, to });
});

export async function listReturns(db, actorId) {
  await allow(db, actorId, 'orders:read');
  return (await db.query(`SELECT r.*, i.product_name, i.sku, o.id AS order_id, o.order_number, c.name AS customer FROM returns r JOIN order_items i ON i.id = r.order_item_id
    JOIN orders o ON o.id = i.order_id LEFT JOIN customers c ON c.id = o.customer_id ORDER BY r.created_at DESC LIMIT 200`)).rows;
}
