import * as returns from '../lib/returns.js';
import * as purchase from '../lib/purchase.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { migrate } from '../lib/migrate.js';
import * as access from '../lib/access.js';
import * as records from '../lib/records.js';
import * as shop from '../lib/commerce.js';
import { importContent } from '../lib/import.js';
import { ENTITIES } from '../lib/entities.js';
import { importCsv } from '../lib/csv.js';
import { readSettings, saveSettings } from '../lib/settings.js';

const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.exec(sql) });

async function setup() {
  const lite = new PGlite({ extensions: { citext } });
  const db = { ...wrap(lite), tx: fn => lite.transaction(t => fn(wrap(t))) };
  await migrate(db);
  await access.createOwner(db, 'o@example.com');
  const owner = await access.signIn(db, { authId: 'o', email: 'o@example.com', secondFactor: true });
  await access.addStaff(db, owner.id, 'v@example.com', ['viewer']);
  const viewer = await access.signIn(db, { authId: 'v', email: 'v@example.com', secondFactor: true });
  const product = await records.save(db, owner.id, 'products', '', { name: 'Ring', slug: 'ring', department: 'jewellery', make_type: 'ready', status: 'active' });
  const variant = await records.save(db, owner.id, 'variants', '', { sku: 'R1', product_id: product, price_paise: '1250.50' });
  const customer = await records.save(db, owner.id, 'customers', '', { name: 'Test' });
  const order = (quantity = 1) => shop.createOrder(db, owner.id, { customerId: customer, channel: 'manual', lines: [{ variantId: variant, quantity }] });
  const stock = async () => (await shop.listStock(db, owner.id))[0];
  return { db, owner, viewer, variant, order, stock };
}

test('every record page can be listed and viewers cannot write or see finance or customers', async () => {
  const { db, owner, viewer } = await setup();
  for (const key of Object.keys(ENTITIES)) {
    await records.list(db, owner.id, key);
    await records.options(db, owner.id, key);
    await assert.rejects(records.save(db, viewer.id, key, '', {}), /permission/, key);
  }
  await assert.rejects(records.list(db, viewer.id, 'expenses'), /permission/);
  await assert.rejects(records.list(db, viewer.id, 'customers'), /permission/);
  await assert.rejects(shop.adjustStock(db, viewer.id, owner.id, 1, 'x'), /permission/);
});

test('input rules and CSV safety', async () => {
  const { db, owner } = await setup();
  await assert.rejects(records.save(db, owner.id, 'products', '', { name: 'B', slug: 'ring', department: 'jewellery', make_type: 'ready', status: 'draft' }), /already used/);
  await assert.rejects(records.save(db, owner.id, 'expenses', '', { category: 'x', spent_on: '2026-02-01', amount_paise: '-5' }), /amount/);
  assert.match(records.toCsv(records.entity('suppliers'), [{ name: '=1+1' }]), /"'=1\+1"/);
});

test('last piece sells once; payment, shipping and totals are correct', async () => {
  const { db, owner, variant, order, stock } = await setup();
  await assert.rejects(order(), /Not enough stock/);
  await shop.adjustStock(db, owner.id, variant, 1, 'Opening');
  const first = await order();
  await assert.rejects(order(), /Not enough stock/);
  await assert.rejects(shop.adjustStock(db, owner.id, variant, -1, 'x'), /reserved/);
  assert.equal((await shop.getOrder(db, owner.id, first)).total_paise, 125050);
  await assert.rejects(shop.moveOrder(db, owner.id, first, 'shipped'), /not allowed/);
  await shop.recordPayment(db, owner.id, first, 'UTR1');
  await assert.rejects(shop.recordPayment(db, owner.id, first, 'UTR2'), /not waiting/);
  for (const step of ['processing', 'packed', 'shipped', 'delivered']) await shop.moveOrder(db, owner.id, first, step);
  assert.deepEqual([(await stock()).on_hand, (await stock()).reserved], [0, 0]);
  assert.equal((await shop.dashboard(db, owner)).find(c => c[0] === 'Revenue this month')[1], 125050);
});

test('cancelling a paid order releases stock and needs a refund', async () => {
  const { db, owner, variant, order, stock } = await setup();
  await shop.adjustStock(db, owner.id, variant, 2, 'Opening');
  const id = await order(2);
  await shop.recordPayment(db, owner.id, id, 'UTR9');
  await shop.moveOrder(db, owner.id, id, 'cancelled');
  assert.equal((await shop.getOrder(db, owner.id, id)).status, 'refund_pending');
  assert.equal((await stock()).reserved, 0);
  await shop.moveOrder(db, owner.id, id, 'refunded');
});

test('storefront products import once', async () => {
  const { db } = await setup();
  const content = JSON.parse(await readFile(new URL('../../data/content.json', import.meta.url), 'utf8'));
  assert.equal(await importContent(db, content), content.products.length);
  assert.equal(await importContent(db, content), 0);
});

test('import saves all rows or none, and round-trips the download', async () => {
  const { db, owner, viewer } = await setup();
  const csv = records.toCsv(records.entity('suppliers'), [{ name: '=A, "B"\nC', phone: '1' }]);
  assert.equal(await importCsv(db, owner.id, 'suppliers', csv), 1);
  assert.equal((await records.list(db, owner.id, 'suppliers'))[0].name, '=A, "B"\nC');
  await assert.rejects(importCsv(db, owner.id, 'suppliers', 'Name,Phone\nGood,1\n,2'), /Row 3/);
  assert.equal((await records.list(db, owner.id, 'suppliers')).length, 1);
  await assert.rejects(importCsv(db, viewer.id, 'suppliers', 'Name\nX'), /permission/);
  await assert.rejects(importCsv(db, owner.id, 'tasks', 'Task\nX'), /cannot be imported/);
});

test('shipping is recorded and settings are limited to owner and administrator', async () => {
  const { db, owner, viewer, variant, order } = await setup();
  await shop.adjustStock(db, owner.id, variant, 1, 'Opening');
  const id = await order();
  await shop.recordPayment(db, owner.id, id, 'U1');
  for (const step of ['processing', 'packed']) await shop.moveOrder(db, owner.id, id, step);
  await shop.moveOrder(db, owner.id, id, 'shipped', { courier: 'BlueDart', tracking: 'T1' });
  assert.equal((await shop.getOrder(db, owner.id, id)).shipment.tracking_number, 'T1');
  await assert.rejects(saveSettings(db, viewer.id, {}), /permission/);
  await assert.rejects(saveSettings(db, owner.id, { gstin: 'abc' }), /GSTIN/);
  await saveSettings(db, owner.id, { business_name: 'House of Jewelux' });
  assert.equal((await readSettings(db, viewer.id, 'orders:read')).business_name, 'House of Jewelux');
});

test('returns follow the website policy: 3 days, 80%, stock back once', async () => {
  const { db, owner, viewer, variant, order, stock } = await setup();
  await shop.adjustStock(db, owner.id, variant, 2, 'Opening');
  const id = await order(2);
  await shop.recordPayment(db, owner.id, id, 'UR1');
  const item = (await shop.getOrder(db, owner.id, id)).items[0];
  await assert.rejects(returns.requestReturn(db, owner.id, id, item.id, 1, 'Size'), /delivered/);
  for (const step of ['processing', 'packed', 'shipped', 'delivered']) await shop.moveOrder(db, owner.id, id, step);
  const before = (await shop.dashboard(db, owner)).find(c => c[0] === 'Revenue this month')[1];
  await assert.rejects(returns.requestReturn(db, viewer.id, id, item.id, 1, 'Size'), /permission/);
  await assert.rejects(returns.requestReturn(db, owner.id, id, item.id, 3, 'Size'), /up to 2/);
  const back = await returns.requestReturn(db, owner.id, id, item.id, 1, 'Size');
  await assert.rejects(returns.requestReturn(db, owner.id, id, item.id, 2, 'Size'), /up to 1/);
  await assert.rejects(returns.moveReturn(db, owner.id, back, 'refunded', 'R1'), /not allowed/);
  await returns.moveReturn(db, owner.id, back, 'approved');
  await returns.moveReturn(db, owner.id, back, 'received');
  assert.equal((await stock()).on_hand, 1);
  await assert.rejects(returns.moveReturn(db, owner.id, back, 'received'), /not allowed/);
  await assert.rejects(returns.moveReturn(db, owner.id, back, 'refunded', ''), /reference/);
  await returns.moveReturn(db, owner.id, back, 'refunded', 'R1');
  const refund = (await returns.listReturns(db, owner.id))[0].refund_paise;
  assert.equal(refund, Math.round(item.unit_price_paise * 0.8));
  assert.equal((await shop.dashboard(db, owner)).find(c => c[0] === 'Revenue this month')[1], before - refund);
  await db.query("UPDATE order_status_history SET created_at = now() - interval '4 days' WHERE status = 'delivered'");
  await assert.rejects(returns.requestReturn(db, owner.id, id, item.id, 1, 'Late'), /window is over/);
});

test('purchase orders add stock only for what arrives', async () => {
  const { db, owner, viewer, variant, stock } = await setup();
  const supplierId = await records.save(db, owner.id, 'suppliers', null, { name: 'Maker' });
  const lines = [{ variantId: variant, quantity: '5', cost: '100.50' }];
  await assert.rejects(purchase.createPurchase(db, viewer.id, { supplierId, lines }), /permission/);
  await assert.rejects(purchase.createPurchase(db, owner.id, { supplierId, lines: [...lines, ...lines] }), /twice/);
  await assert.rejects(purchase.createPurchase(db, owner.id, { supplierId, lines, expectedOn: '2026-02-31' }), /Invalid date/);
  const id = await purchase.createPurchase(db, owner.id, { supplierId, lines, expectedOn: '2026-12-30' });
  const po = await purchase.getPurchase(db, owner.id, id);
  assert.deepEqual([po.total_paise, po.expected_on], [50250, '2026-12-30']);
  await purchase.receivePurchase(db, owner.id, id, po.items[0].id, 2);
  assert.equal((await stock()).on_hand, 2);
  await assert.rejects(purchase.receivePurchase(db, owner.id, id, po.items[0].id, 4), /more than/);
  await purchase.receivePurchase(db, owner.id, id, po.items[0].id, 3);
  assert.equal((await stock()).on_hand, 5);
  assert.equal((await purchase.getPurchase(db, owner.id, id)).status, 'received');
  await assert.rejects(purchase.cancelPurchase(db, owner.id, id), /closed/);
});

test('items without a price need the agreed price, priced items refuse one', async () => {
  const { db, owner, variant } = await setup();
  await shop.adjustStock(db, owner.id, variant, 5, 'Opening');
  const customerId = await records.save(db, owner.id, 'customers', null, { name: 'Buyer' });
  const make = (...lines) => shop.createOrder(db, owner.id, { customerId, channel: 'manual', lines: lines.map(l => ({ variantId: variant, ...l })) });
  await assert.rejects(make({ quantity: 1, price: '1' }), /already has a price/);
  await db.query('UPDATE product_variants SET price_paise = 0 WHERE id = $1', [variant]);
  for (const price of ['', '0']) await assert.rejects(make({ quantity: 1, price }), /agreed with the customer/);
  await assert.rejects(make({ quantity: 1, price: '-5' }), /Agreed price/);
  await assert.rejects(make({ quantity: 1, price: '5' }, { quantity: 1, price: '6' }), /two different/);
  assert.equal((await shop.getOrder(db, owner.id, await make({ quantity: 2, price: '1500.50' }))).total_paise, 300100);
});
