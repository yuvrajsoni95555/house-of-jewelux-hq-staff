/* Purchase orders to suppliers. Stock goes up only when goods are marked as received. */
import { allow, deny, record, uuid } from './core.js';
import { receiveStock } from './commerce.js';
import { parseMoney } from './records.js';

/* lines: [{ variantId, quantity, cost }] with cost in rupees per piece */
export const createPurchase = (db, actorId, { supplierId, expectedOn, lines }) => db.tx(async t => {
  await allow(t, actorId, 'inventory:write');
  const supplier = (await t.query('SELECT id FROM suppliers WHERE id = $1', [uuid(supplierId)])).rows[0] ?? deny('Choose a supplier');
  const date = String(expectedOn || '').trim() || null;
  if (date && !(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toJSON()?.startsWith(date))) deny('Invalid date');
  if (!lines.length) deny('Add at least one item');
  const items = new Map();
  for (const { variantId, quantity, cost } of lines) {
    const n = Number(quantity), id = uuid(variantId);
    if (!Number.isSafeInteger(n) || n < 1 || n > 10000) deny('Quantity must be 1 or more');
    if (items.has(id)) deny('The same item is added twice');
    if (!(await t.query('SELECT 1 FROM product_variants WHERE id = $1', [id])).rows.length) deny('Item not found');
    items.set(id, { n, cost: parseMoney(String(cost ?? '').trim(), 'Cost') });
  }
  const total = [...items.values()].reduce((sum, i) => sum + i.n * i.cost, 0);
  if (total > 2_000_000_000) deny('Order total is too large');
  const { id } = (await t.query("INSERT INTO purchase_orders (po_number, supplier_id, expected_on, total_paise) VALUES ('PO-' || nextval('purchase_number_seq'), $1, $2, $3) RETURNING id", [supplier.id, date, total])).rows[0];
  for (const [variantId, i] of items) await t.query('INSERT INTO purchase_order_items (purchase_order_id, variant_id, quantity, cost_paise) VALUES ($1,$2,$3,$4)', [id, variantId, i.n, i.cost]);
  await record(t, actorId, 'purchase.created', 'purchase_order', id, { total });
  return id;
});

const lock = async (t, id) => {
  const po = (await t.query('SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE', [uuid(id)])).rows[0] ?? deny('Purchase order not found');
  if (po.status !== 'ordered') deny('This purchase order is already closed');
  return po;
};

export const receivePurchase = (db, actorId, id, itemId, quantity) => db.tx(async t => {
  await allow(t, actorId, 'inventory:write');
  const po = await lock(t, id), n = Number(quantity);
  if (!Number.isSafeInteger(n) || n < 1) deny('Quantity must be 1 or more');
  const item = (await t.query('UPDATE purchase_order_items SET received = received + $3 WHERE id = $1 AND purchase_order_id = $2 AND received + $3 <= quantity RETURNING variant_id', [uuid(itemId), po.id, n])).rows[0] ?? deny('That is more than was ordered');
  await receiveStock(t, actorId, item.variant_id, n, `Purchase ${po.po_number}`);
  await t.query("UPDATE purchase_orders SET status = 'received' WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM purchase_order_items WHERE purchase_order_id = $1 AND received < quantity)", [po.id]);
  await record(t, actorId, 'purchase.received', 'purchase_order', po.id, { item: itemId, quantity: n });
});

export const cancelPurchase = (db, actorId, id) => db.tx(async t => {
  await allow(t, actorId, 'inventory:write');
  const po = await lock(t, id);
  await t.query("UPDATE purchase_orders SET status = 'cancelled' WHERE id = $1", [po.id]);
  await record(t, actorId, 'purchase.cancelled', 'purchase_order', po.id);
});

const SELECT = 'SELECT p.id, p.po_number, p.status, p.expected_on::text AS expected_on, p.total_paise, s.name AS supplier, s.phone FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id';

export async function listPurchases(db, actorId) {
  await allow(db, actorId, 'inventory:read');
  return (await db.query(`${SELECT} ORDER BY p.created_at DESC LIMIT 200`)).rows;
}

export async function getPurchase(db, actorId, id) {
  await allow(db, actorId, 'inventory:read');
  const po = (await db.query(`${SELECT} WHERE p.id = $1`, [uuid(id)])).rows[0] ?? deny('Purchase order not found');
  po.items = (await db.query('SELECT i.id, i.quantity, i.received, i.cost_paise, v.sku, pr.name FROM purchase_order_items i JOIN product_variants v ON v.id = i.variant_id JOIN products pr ON pr.id = v.product_id WHERE i.purchase_order_id = $1 ORDER BY pr.name', [po.id])).rows;
  return po;
}

export async function purchaseChoices(db, actorId) {
  await allow(db, actorId, 'inventory:write');
  return {
    suppliers: (await db.query('SELECT id, name FROM suppliers ORDER BY name LIMIT 1000')).rows,
    variants: (await db.query('SELECT v.id, v.sku, p.name FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.is_active ORDER BY p.name LIMIT 1000')).rows,
  };
}
