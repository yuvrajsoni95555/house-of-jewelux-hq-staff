import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { migrate } from '../lib/migrate.js';
import * as access from '../lib/access.js';
import * as records from '../lib/records.js';
import * as shop from '../lib/commerce.js';
import * as returns from '../lib/returns.js';
import { saveSettings } from '../lib/settings.js';
import { splitTax, sum } from '../lib/gst.js';
import { createInvoice, EXPORT, exportRows, getDocument, listDocuments, orderDocuments, thisMonth } from '../lib/invoices.js';

const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.exec(sql) });

test('tax split always adds up to what was paid', () => {
  assert.deepEqual(splitTax(103000, '3', false), { taxable: 100000, cgst: 0, sgst: 0, igst: 3000, total: 103000 });
  assert.deepEqual(splitTax(103000, '3', true), { taxable: 100000, cgst: 1500, sgst: 1500, igst: 0, total: 103000 });
  for (const percent of ['0.25', '1.5', '3', '5', '18', '40']) for (let total = 1; total < 3000; total += 7) for (const same of [true, false]) {
    const s = splitTax(total, percent, same);
    assert.equal(s.taxable + s.cgst + s.sgst + s.igst, total);
  }
});

test('GST bill: needs full details, numbered without gaps, never changes, refunds give a credit note', async () => {
  const lite = new PGlite({ extensions: { citext } });
  const db = { ...wrap(lite), tx: fn => lite.transaction(t => fn(wrap(t))) };
  await migrate(db);
  await access.createOwner(db, 'o@example.com');
  const owner = await access.signIn(db, { authId: 'o', email: 'o@example.com', secondFactor: true });
  await access.addStaff(db, owner.id, 'v@example.com', ['viewer']);
  const viewer = await access.signIn(db, { authId: 'v', email: 'v@example.com', secondFactor: true });
  const ring = { name: 'Ring', slug: 'ring', department: 'jewellery', make_type: 'ready', status: 'active' };
  const product = await records.save(db, owner.id, 'products', '', ring);
  const variant = await records.save(db, owner.id, 'variants', '', { sku: 'R1', product_id: product, price_paise: '1030' });
  const buyer = await records.save(db, owner.id, 'customers', '', { name: 'Asha' });
  await shop.adjustStock(db, owner.id, variant, 20, 'Opening');
  let utr = 0;
  const unpaidOrder = quantity => shop.createOrder(db, owner.id, { customerId: buyer, channel: 'manual', lines: [{ variantId: variant, quantity }] });
  const paid = async (quantity = 1) => {
    const id = await unpaidOrder(quantity);
    await shop.recordPayment(db, owner.id, id, `U${++utr}`);
    return id;
  };
  await assert.rejects(createInvoice(db, owner.id, await unpaidOrder(1)), /paid order/);
  const first = await paid(2);
  await assert.rejects(createInvoice(db, viewer.id, first), /permission/);
  await assert.rejects(createInvoice(db, owner.id, first), /Settings/);
  await assert.rejects(saveSettings(db, owner.id, { gstin: '99ABCDE1234F1Z5' }), /GSTIN/);
  await saveSettings(db, owner.id, { business_name: 'House of Jewelux', address: 'Jaipur', gstin: '08ABCDE1234F1Z5' });
  await assert.rejects(createInvoice(db, owner.id, first), /address and state of Asha/);
  await assert.rejects(records.save(db, owner.id, 'customers', buyer, { name: 'Asha', state: 'Nowhere' }), /State/);
  await records.save(db, owner.id, 'customers', buyer, { name: 'Asha', address: '1 MI Road', state: 'Rajasthan', pin_code: '302001' });
  await assert.rejects(createInvoice(db, owner.id, first), /HSN code and GST % of Ring/);
  await assert.rejects(records.save(db, owner.id, 'products', product, { ...ring, hsn: '71' }), /HSN/);
  await records.save(db, owner.id, 'products', product, { ...ring, hsn: '7113', gst_percent: '3' });
  assert.equal((await records.get(db, owner.id, 'products', product)).gst_percent, '3');

  const bill = await getDocument(db, viewer.id, await createInvoice(db, owner.id, first));
  assert.match(bill.number, /^INV\/\d\d-\d\d\/0001$/);
  assert.deepEqual(['taxable', 'cgst', 'sgst', 'igst', 'total'].map(k => sum(bill.data.lines, k)), [200000, 3000, 3000, 0, 206000]);
  await assert.rejects(createInvoice(db, owner.id, first), /already has/);

  // another state: IGST; the earlier bill keeps its own address
  await records.save(db, owner.id, 'customers', buyer, { name: 'Asha', address: '9 Marine Drive', state: 'Maharashtra' });
  const second = await paid();
  const away = await getDocument(db, owner.id, await createInvoice(db, owner.id, second));
  assert.match(away.number, /0002$/);
  assert.equal(away.data.lines[0].igst, 3000);
  assert.equal((await getDocument(db, owner.id, bill.id)).data.buyer.state, 'Rajasthan');
  await assert.rejects(db.query('UPDATE tax_documents SET number = $1', ['X']), /insert-only/);
  await assert.rejects(db.query('DELETE FROM tax_documents'), /insert-only/);

  // cancelled before dispatch: full credit note, once the money went back
  await shop.moveOrder(db, owner.id, second, 'cancelled');
  assert.equal((await orderDocuments(db, owner.id, second)).length, 1);
  await shop.moveOrder(db, owner.id, second, 'refunded');
  const [, note] = await orderDocuments(db, owner.id, second);
  assert.match(note.number, /^CN\/\d\d-\d\d\/0001$/);
  assert.deepEqual([note.data.against.number, sum(note.data.lines, 'total')], [away.number, 103000]);

  // one of two pieces returned: credit note for the 80% that was refunded
  for (const step of ['processing', 'packed', 'shipped', 'delivered']) await shop.moveOrder(db, owner.id, first, step);
  const item = (await shop.getOrder(db, owner.id, first)).items[0];
  const back = await returns.requestReturn(db, owner.id, first, item.id, 1, 'Size');
  for (const step of ['approved', 'received']) await returns.moveReturn(db, owner.id, back, step);
  await returns.moveReturn(db, owner.id, back, 'refunded', 'RF1');
  const partial = (await orderDocuments(db, owner.id, first))[1].data.lines[0];
  assert.deepEqual([partial.quantity, partial.taxable, partial.cgst, partial.sgst, partial.total], [1, 80000, 1200, 1200, 82400]);

  // refund without a bill makes no credit note
  const third = await paid();
  await shop.moveOrder(db, owner.id, third, 'cancelled');
  await shop.moveOrder(db, owner.id, third, 'refunded');
  assert.equal((await orderDocuments(db, owner.id, third)).length, 0);

  await assert.rejects(listDocuments(db, viewer.id, thisMonth()), /permission/);
  await assert.rejects(listDocuments(db, owner.id, '2026-13'), /month/);
  const month = await listDocuments(db, owner.id, thisMonth());
  assert.equal(month.length, 4);
  assert.match(records.toCsv(EXPORT, exportRows(month)), /"27-Maharashtra","7113","Ring · R1","1","3","1000.00","0.00","0.00","30.00","1030.00"/);
});
