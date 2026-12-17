/* Stock and orders. Money is paise. Totals are always computed here: from the database price, or the price agreed with the customer when an item has none. */
import { allow, deny, record, uuid } from './core.js';
import { parseMoney } from './records.js';
import { creditRefund } from './invoices.js';

export const NEXT = { pending_payment: ['cancelled'], confirmed: ['processing', 'cancelled'], processing: ['packed', 'cancelled'], packed: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [], refund_pending: ['refunded'], refunded: [] };

const history = (t, orderId, status, actorId, note = null) => t.query('INSERT INTO order_status_history (order_id, status, actor_id, note) VALUES ($1,$2,$3,$4)', [orderId, status, actorId, note]);
const movement = (t, variantId, change, reason, actorId) => t.query('INSERT INTO stock_movements (variant_id, change_quantity, reason, actor_id) VALUES ($1,$2,$3,$4)', [variantId, change, reason, actorId]);

/* Goods coming in (return or purchase). Call inside a transaction, after the permission check. */
export async function receiveStock(t, actorId, variantId, quantity, reason) {
  await t.query('INSERT INTO inventory (variant_id, on_hand) VALUES ($1,$2) ON CONFLICT (variant_id) DO UPDATE SET on_hand = inventory.on_hand + $2', [variantId, quantity]);
  await movement(t, variantId, quantity, reason, actorId);
}

export async function listStock(db, actorId) {
  await allow(db, actorId, 'inventory:read');
  return (await db.query(`SELECT v.id, v.sku, p.name, COALESCE(i.on_hand,0) AS on_hand, COALESCE(i.reserved,0) AS reserved
    FROM product_variants v JOIN products p ON p.id = v.product_id LEFT JOIN inventory i ON i.variant_id = v.id ORDER BY p.name, v.sku`)).rows;
}

export const adjustStock = (db, actorId, variantId, change, reason) => db.tx(async t => {
  await allow(t, actorId, 'inventory:write');
  const id = uuid(variantId), n = Number(change);
  if (!Number.isSafeInteger(n) || !n || Math.abs(n) > 100000) deny('Enter a whole number, for example 5 or -2');
  if (!String(reason || '').trim()) deny('Give a reason');
  await t.query('INSERT INTO inventory (variant_id) SELECT id FROM product_variants WHERE id = $1 ON CONFLICT DO NOTHING', [id]);
  const { rows } = await t.query('UPDATE inventory SET on_hand = on_hand + $2 WHERE variant_id = $1 AND on_hand + $2 >= reserved RETURNING on_hand', [id, n]);
  if (!rows.length) deny('Stock cannot go below what is already reserved');
  await movement(t, id, n, String(reason).trim().slice(0, 200), actorId);
  await record(t, actorId, 'stock.adjusted', 'variant', id, { change: n });
});

/* lines: [{ variantId, quantity, price }]; price is rupees per piece, only for items sold as "Price on discussion". Reserves stock; fails as a whole if any line is short. */
export const createOrder = (db, actorId, { customerId, channel, lines }) => db.tx(async t => {
  await allow(t, actorId, 'orders:write');
  if (!['website', 'whatsapp', 'manual'].includes(channel)) deny('Invalid channel');
  const customer = (await t.query('SELECT id, email FROM customers WHERE id = $1', [uuid(customerId)])).rows[0] ?? deny('Choose a customer');
  const wanted = new Map(), agreed = new Map();
  for (const { variantId, quantity, price } of lines) {
    const q = Number(quantity);
    if (!Number.isSafeInteger(q) || q < 1 || q > 1000) deny('Quantity must be 1 or more');
    wanted.set(uuid(variantId), (wanted.get(variantId) ?? 0) + q);
    const typed = String(price ?? '').trim();
    if (!typed) continue;
    const paise = parseMoney(typed, 'Agreed price');
    if (agreed.has(variantId) && agreed.get(variantId) !== paise) deny('The same item has two different prices');
    agreed.set(variantId, paise);
  }
  if (!wanted.size) deny('Add at least one item');
  const items = [];
  for (const [variantId, quantity] of [...wanted].sort()) {
    const v = (await t.query('SELECT v.sku, v.price_paise, p.name FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = $1 AND v.is_active', [variantId])).rows[0] ?? deny('Item not found');
    if (v.price_paise > 0 && agreed.has(variantId)) deny(`${v.sku} already has a price, so leave the agreed price empty`);
    if (v.price_paise <= 0) v.price_paise = agreed.get(variantId) || deny(`${v.sku} has no price. Enter the price agreed with the customer`);
    const { rows } = await t.query('UPDATE inventory SET reserved = reserved + $2 WHERE variant_id = $1 AND on_hand - reserved >= $2 RETURNING variant_id', [variantId, quantity]);
    if (!rows.length) deny(`Not enough stock for ${v.sku}`);
    items.push({ variantId, quantity, ...v, total: v.price_paise * quantity });
  }
  const total = items.reduce((sum, i) => sum + i.total, 0);
  if (total > 2_000_000_000) deny('Order total is too large');
  const order = (await t.query(`INSERT INTO orders (order_number, customer_id, email, channel, subtotal_paise, total_paise)
    VALUES ('RVN-' || nextval('order_number_seq'), $1, $2, $3, $4, $4) RETURNING id`, [customer.id, customer.email, channel, total])).rows[0];
  for (const i of items) {
    await t.query('INSERT INTO order_items (order_id, variant_id, sku, product_name, unit_price_paise, quantity, line_total_paise) VALUES ($1,$2,$3,$4,$5,$6,$7)', [order.id, i.variantId, i.sku, i.name, i.price_paise, i.quantity, i.total]);
  }
  await history(t, order.id, 'pending_payment', actorId);
  await record(t, actorId, 'order.created', 'order', order.id, { total });
  return order.id;
});

const lockOrder = async (t, id) => (await t.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [uuid(id)])).rows[0] ?? deny('Order not found');

/* Records money already received outside the website (UPI, bank transfer). Full amount only: no COD, no part payment. */
export const recordPayment = (db, actorId, orderId, reference) => db.tx(async t => {
  await allow(t, actorId, 'finance:write');
  const order = await lockOrder(t, orderId);
  if (order.status !== 'pending_payment') deny('This order is not waiting for payment');
  const ref = String(reference || '').trim();
  if (!ref || ref.length > 100) deny('Enter the payment reference (UTR or transaction id)');
  const added = await t.query(`INSERT INTO payments (order_id, provider, provider_payment_id, status, amount_paise) VALUES ($1,'manual',$2,'paid',$3) ON CONFLICT (provider_payment_id) DO NOTHING RETURNING id`, [order.id, ref, order.total_paise]);
  if (!added.rows.length) deny('This payment reference is already used');
  await t.query("UPDATE orders SET status = 'confirmed' WHERE id = $1", [order.id]);
  await history(t, order.id, 'confirmed', actorId, `Payment ${ref}`);
  await record(t, actorId, 'payment.recorded', 'order', order.id, { reference: ref, amount: order.total_paise });
});

export const moveOrder = (db, actorId, orderId, to, { courier = '', tracking = '' } = {}) => db.tx(async t => {
  // refunds move money, so they belong to finance
  await allow(t, actorId, to === 'refunded' ? 'finance:write' : 'orders:write');
  const order = await lockOrder(t, orderId);
  if (!NEXT[order.status]?.includes(to)) deny('That step is not allowed for this order');
  // a cancelled order that was paid still owes the customer money
  const status = to === 'cancelled' && order.status !== 'pending_payment' ? 'refund_pending' : to;
  const items = (await t.query('SELECT variant_id, quantity FROM order_items WHERE order_id = $1 ORDER BY variant_id', [order.id])).rows;
  for (const i of items) {
    if (to === 'cancelled') await t.query('UPDATE inventory SET reserved = reserved - $2 WHERE variant_id = $1', [i.variant_id, i.quantity]);
    if (to === 'shipped') {
      await t.query('UPDATE inventory SET on_hand = on_hand - $2, reserved = reserved - $2 WHERE variant_id = $1', [i.variant_id, i.quantity]);
      await movement(t, i.variant_id, -i.quantity, 'Shipped', actorId);
    }
  }
  if (to === 'shipped') {
    const by = String(courier).trim().slice(0, 100), number = String(tracking).trim().slice(0, 100) || null;
    if (number && (await t.query('SELECT 1 FROM shipments WHERE tracking_number = $1', [number])).rows.length) deny('This tracking number is already used');
    if (by || number) await t.query("INSERT INTO shipments (order_id, provider, tracking_number, status) VALUES ($1,$2,$3,'shipped')", [order.id, by || 'other', number]);
  }
  if (status === 'refunded') {
    await t.query("UPDATE payments SET status = 'refunded' WHERE order_id = $1", [order.id]);
    await creditRefund(t, actorId, order.id);
  }
  await t.query('UPDATE orders SET status = $2 WHERE id = $1', [order.id, status]);
  await history(t, order.id, status, actorId);
  await record(t, actorId, 'order.status_changed', 'order', order.id, { from: order.status, to: status });
});

export async function listOrders(db, actorId) {
  await allow(db, actorId, 'orders:read');
  return (await db.query('SELECT o.id, o.order_number, o.status, o.channel, o.total_paise, o.created_at, c.name AS customer FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ORDER BY o.created_at DESC LIMIT 200')).rows;
}

export async function getOrder(db, actorId, id) {
  await allow(db, actorId, 'orders:read');
  const order = (await db.query('SELECT o.*, c.name AS customer, c.phone FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = $1', [uuid(id)])).rows[0] ?? deny('Order not found');
  order.items = (await db.query('SELECT id, sku, product_name, unit_price_paise, quantity, line_total_paise FROM order_items WHERE order_id = $1', [order.id])).rows;
  order.shipment = (await db.query('SELECT provider, tracking_number FROM shipments WHERE order_id = $1', [order.id])).rows[0];
  order.history = (await db.query('SELECT status, note, created_at FROM order_status_history WHERE order_id = $1 ORDER BY created_at', [order.id])).rows;
  return order;
}

export async function orderChoices(db, actorId) {
  await allow(db, actorId, 'orders:write');
  return {
    customers: (await db.query('SELECT id, name, phone FROM customers ORDER BY name LIMIT 1000')).rows,
    variants: (await db.query(`SELECT v.id, v.sku, p.name, v.price_paise, i.on_hand - i.reserved AS available FROM product_variants v JOIN products p ON p.id = v.product_id JOIN inventory i ON i.variant_id = v.id
      WHERE v.is_active AND i.on_hand > i.reserved ORDER BY p.name LIMIT 1000`)).rows,
  };
}

/* Only figures the person's role may see; each comes straight from the database. */
export async function dashboard(db, user) {
  const one = async sql => (await db.query(sql)).rows[0].n;
  const cards = [];
  const has = p => user.permissions.includes(p);
  if (has('finance:read')) {
    const month = "date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')";
    const revenue = await one(`SELECT COALESCE(sum(amount_paise),0)::float8 AS n FROM payments WHERE status = 'paid' AND created_at AT TIME ZONE 'Asia/Kolkata' >= ${month}`);
    const spent = await one(`SELECT COALESCE(sum(amount_paise),0)::float8 AS n FROM expenses WHERE spent_on >= ${month}`);
    const returned = await one(`SELECT COALESCE(sum(refund_paise),0)::float8 AS n FROM returns WHERE refunded_at AT TIME ZONE 'Asia/Kolkata' >= ${month}`);
    cards.push(['Revenue this month', revenue - returned, 'money'], ['Expenses this month', spent, 'money']);
  }
  if (has('orders:read')) {
    cards.push(['Waiting for payment', await one("SELECT count(*)::int AS n FROM orders WHERE status = 'pending_payment'")],
      ['To be shipped', await one("SELECT count(*)::int AS n FROM orders WHERE status IN ('confirmed','processing','packed')")],
      ['Refunds pending', await one("SELECT count(*)::int AS n FROM orders WHERE status = 'refund_pending'")],
      ['Returns in progress', await one("SELECT count(*)::int AS n FROM returns WHERE status IN ('requested','approved','received')")]);
  }
  if (has('inventory:read')) cards.push(['Low or out of stock', await one('SELECT count(*)::int AS n FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.is_active AND COALESCE(i.on_hand - i.reserved, 0) <= 1')]);
  if (has('customers:read')) cards.push(['Open custom requests', await one("SELECT count(*)::int AS n FROM enquiries WHERE stage NOT IN ('delivered','closed')")]);
  if (has('projects:read')) cards.push(['Open tasks', await one("SELECT count(*)::int AS n FROM tasks WHERE status <> 'done'")]);
  return cards;
}
