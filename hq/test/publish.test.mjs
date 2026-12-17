import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { migrate } from '../lib/migrate.js';
import * as access from '../lib/access.js';
import { importContent } from '../lib/import.js';
import { preview, publish } from '../lib/publish.js';

const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.exec(sql) });

test('publishing sends only HQ product changes, for the owner, exactly as previewed', async () => {
  const lite = new PGlite({ extensions: { citext } });
  const db = { ...wrap(lite), tx: fn => lite.transaction(t => fn(wrap(t))) };
  await migrate(db);
  await access.createOwner(db, 'o@example.com');
  const owner = await access.signIn(db, { authId: 'o', email: 'o@example.com', secondFactor: true });
  await access.addStaff(db, owner.id, 'm@example.com', ['marketing_manager']);
  const marketer = await access.signIn(db, { authId: 'm', email: 'm@example.com', secondFactor: true });
  const content = JSON.parse(await readFile(new URL('../../data/content.json', import.meta.url), 'utf8'));
  await importContent(db, content);
  const written = [];
  const files = new Set(content.products.flatMap(p => [p.image, p.flat, p.back]).concat(content.posts.map(p => p.cover), content.settings.ogImage));
  const site = { readSite: async () => ({ head: 'abc', files, content }), writeSite: async (...args) => { written.push(args); return 'def'; } };

  assert.deepEqual((await preview(db, owner.id, site)).changes, []);
  await assert.rejects(publish(db, owner.id, 'x', site), /Nothing to publish/);

  await db.query("UPDATE product_variants SET price_paise = 125000, cost_paise = 777700 WHERE sku = 'radiant'");
  const plan = await preview(db, owner.id, site);
  assert.deepEqual(plan.changes.map(c => [c.field, c.from, c.to]), [['price', '0', '1250']]);
  await assert.rejects(publish(db, marketer.id, plan.key, site), /permission/);
  await assert.rejects(publish(db, owner.id, 'stale', site), /changed since/);
  await publish(db, owner.id, plan.key, site);
  assert.equal(written.length, 1);
  const saved = JSON.parse(written[0][1]['data/content.json']);
  assert.equal(saved.products.length, content.products.length);
  assert.deepEqual(saved.posts.map(p => p.body), content.posts.map(p => p.body));
  assert.ok(!JSON.stringify(written).includes('7777'), 'cost price must never reach the website');

  await db.query("UPDATE products SET status = 'archived' WHERE slug = 'radiant'");
  await assert.rejects(preview(db, owner.id, site), /protected hero/);
  await db.query("UPDATE products SET status = 'active', image = 'jewels/none.webp' WHERE slug = 'radiant'");
  await assert.rejects(preview(db, owner.id, site), /not found/);
});
