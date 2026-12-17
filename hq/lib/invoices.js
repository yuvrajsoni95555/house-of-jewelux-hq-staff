/* GST tax invoices and credit notes (CGST Rules 46 and 53). shortcut: no IRN or QR code, needed once yearly turnover passes 5 crore and the buyer has a GSTIN. */
import { allow, deny, record, uuid } from './core.js';
import { splitTax, STATES, stateName, validGstin } from './gst.js';

const BILLABLE = ['confirmed', 'processing', 'packed', 'shipped', 'delivered'];
export const canBill = status => BILLABLE.includes(status);

/* Numbers have no gaps: the counter row stays locked until the paper is saved, and rolls back with it. */
async function issue(t, actorId, kind, orderId, returnId, data) {
  const { start } = (await t.query(`SELECT extract(year FROM (clock_timestamp() AT TIME ZONE 'Asia/Kolkata') - interval '3 months')::int AS start`)).rows[0];
  const series = `${kind === 'invoice' ? 'INV' : 'CN'}/${start % 100}-${(start + 1) % 100}`;
  const { last } = (await t.query('INSERT INTO tax_counters (series, last) VALUES ($1, 1) ON CONFLICT (series) DO UPDATE SET last = tax_counters.last + 1 RETURNING last', [series])).rows[0];
  const number = `${series}/${String(last).padStart(4, '0')}`;
  const { id } = (await t.query(`INSERT INTO tax_documents (kind, number, issued_on, order_id, return_id, data, created_by) VALUES ($1,$2,(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date,$3,$4,$5,$6) RETURNING id`,
    [kind, number, orderId, returnId, JSON.stringify(data), actorId])).rows[0];
  await record(t, actorId, `${kind}.issued`, 'order', orderId, { number });
  return id;
}

export const createInvoice = (db, actorId, orderId) => db.tx(async t => {
  await allow(t, actorId, 'finance:write');
  const order = (await t.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [uuid(orderId)])).rows[0] ?? deny('Order not found');
  if (!canBill(order.status)) deny('A GST bill can be made only for a paid order');
  if ((await t.query("SELECT 1 FROM tax_documents WHERE order_id = $1 AND kind = 'invoice'", [order.id])).rows.length) deny('This order already has a GST bill');
  if ((await t.query("SELECT 1 FROM returns r JOIN order_items i ON i.id = r.order_item_id WHERE i.order_id = $1 AND r.status = 'refunded'", [order.id])).rows.length) deny('Part of this order was already refunded without a GST bill. Ask your accountant');
  const shop = (await t.query('SELECT data FROM settings')).rows[0].data;
  if (!shop.business_name || !shop.address || !shop.gstin) deny('First fill in the business name, address and GSTIN in Settings');
  if (!validGstin(shop.gstin)) deny('The GSTIN in Settings looks invalid');
  const buyer = (await t.query('SELECT name, phone, address, city, state, pin_code, gstin FROM customers WHERE id = $1', [order.customer_id])).rows[0] ?? deny('This order has no customer');
  if (!buyer.address || !buyer.state) deny(`First add the address and state of ${buyer.name} in Customers`);
  const items = (await t.query(`SELECT i.id, i.sku, i.product_name, i.quantity, i.line_total_paise, p.hsn, p.gst_percent FROM order_items i LEFT JOIN product_variants v ON v.id = i.variant_id LEFT JOIN products p ON p.id = v.product_id WHERE i.order_id = $1 ORDER BY i.sku`, [order.id])).rows;
  const from = shop.gstin.slice(0, 2), to = STATES[buyer.state];
  const lines = items.map(i => {
    if (!i.hsn || !i.gst_percent) deny(`First add the HSN code and GST % of ${i.product_name} in Products`);
    return { item: i.id, name: `${i.product_name} · ${i.sku}`, hsn: i.hsn, quantity: i.quantity, percent: String(i.gst_percent), ...splitTax(i.line_total_paise, i.gst_percent, from === to) };
  });
  if (lines.reduce((n, l) => n + l.total, 0) !== order.total_paise) deny('The items do not add up to the order total');
  const { business_name, address, gstin, phone, email } = shop;
  return issue(t, actorId, 'invoice', order.id, null, { order: order.order_number, seller: { business_name, address, gstin, phone, email, state: stateName(from), code: from }, buyer: { ...buyer, code: to }, lines });
});

/* Called while a refund is being recorded, inside its transaction. Does nothing when the order has no GST bill. */
export async function creditRefund(t, actorId, orderId, back = null) {
  const bill = (await t.query("SELECT number, issued_on::text AS issued_on, data FROM tax_documents WHERE order_id = $1 AND kind = 'invoice'", [orderId])).rows[0];
  if (!bill) return;
  const { seller, buyer, order } = bill.data;
  let { lines } = bill.data;
  if (back) {
    const line = lines.find(l => l.item === back.order_item_id);
    lines = [{ ...line, quantity: back.quantity, ...splitTax(back.refund_paise, line.percent, seller.code === buyer.code) }];
  }
  await issue(t, actorId, 'credit_note', orderId, back?.id ?? null, { order, seller, buyer, lines, against: { number: bill.number, issued_on: bill.issued_on } });
}

const COLUMNS = 'id, kind, number, issued_on::text AS issued_on, order_id, data';

export async function getDocument(db, actorId, id) {
  await allow(db, actorId, 'orders:read');
  return (await db.query(`SELECT ${COLUMNS} FROM tax_documents WHERE id = $1`, [uuid(id)])).rows[0] ?? deny('Bill not found');
}
export async function orderDocuments(db, actorId, orderId) {
  await allow(db, actorId, 'orders:read');
  return (await db.query(`SELECT ${COLUMNS} FROM tax_documents WHERE order_id = $1 ORDER BY created_at`, [uuid(orderId)])).rows;
}
/* month: YYYY-MM */
export async function listDocuments(db, actorId, month) {
  await allow(db, actorId, 'finance:read');
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) deny('Invalid month');
  return (await db.query(`SELECT ${COLUMNS} FROM tax_documents WHERE issued_on >= $1::date AND issued_on < $1::date + interval '1 month' ORDER BY kind DESC, issued_on, number`, [`${month}-01`])).rows;
}
export const thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);

/* One row per item, for the accountant. */
export const EXPORT = { fields: [['kind', 'Type'], ['number', 'Number'], ['issued_on', 'Date'], ['against', 'Against bill'], ['order', 'Order'], ['customer', 'Customer'], ['gstin', 'Customer GSTIN'], ['state', 'Place of supply'], ['hsn', 'HSN'], ['name', 'Item'], ['quantity', 'Quantity'], ['percent', 'GST %'],
  ['taxable', 'Taxable value', 'money'], ['cgst', 'CGST', 'money'], ['sgst', 'SGST/UTGST', 'money'], ['igst', 'IGST', 'money'], ['total', 'Total', 'money']] };
export const exportRows = documents => documents.flatMap(({ kind, number, issued_on, data }) => data.lines.map(line => ({ ...line, kind: kind.replace('_', ' '), number, issued_on, against: data.against?.number, order: data.order, customer: data.buyer.name, gstin: data.buyer.gstin, state: `${data.buyer.code}-${data.buyer.state}` })));
