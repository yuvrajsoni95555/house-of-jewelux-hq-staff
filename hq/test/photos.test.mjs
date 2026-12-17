import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import sharp from 'sharp';
import { migrate } from '../lib/migrate.js';
import * as access from '../lib/access.js';
import { importContent } from '../lib/import.js';
import { addPhoto, attachPhoto, hidePhoto, placePhoto, readPhoto } from '../lib/photos.js';
import { getProduct, listProducts, missing } from '../lib/products.js';
import { preview, publish } from '../lib/publish.js';

const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.exec(sql) });

test('photos: original kept untouched, website copy is clean, published only when approved', async () => {
  const lite = new PGlite({ extensions: { citext } });
  const db = { ...wrap(lite), tx: fn => lite.transaction(t => fn(wrap(t))) };
  await migrate(db);
  await access.createOwner(db, 'o@example.com');
  const owner = await access.signIn(db, { authId: 'o', email: 'o@example.com', secondFactor: true });
  await access.addStaff(db, owner.id, 'v@example.com', ['viewer']);
  const viewer = await access.signIn(db, { authId: 'v', email: 'v@example.com', secondFactor: true });
  const content = JSON.parse(await readFile(new URL('../../data/content.json', import.meta.url), 'utf8'));
  await importContent(db, content);
  const saved = new Map();
  const store = { save: async (path, bytes) => { const key = `${saved.size}-${path}`.replace(/^(\d+)-(\w+)\//, '$2/$1-'); saved.set(key, bytes); return key; }, read: async key => saved.get(key) };
  const product = (await listProducts(db, owner.id, { q: 'radiant' }))[0];
  assert.ok(product.photo_id);
  assert.deepEqual(missing(product), []);

  const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#a80' } }).withExif({ IFD0: { Copyright: 'secret-place' } }).jpeg().toBuffer();
  await assert.rejects(addPhoto(db, viewer.id, product.id, photo, store), /permission/);
  await assert.rejects(addPhoto(db, owner.id, product.id, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), store), /JPG, PNG or WebP/);
  await assert.rejects(addPhoto(db, owner.id, product.id, Buffer.from('not a photo'), store), /JPG, PNG or WebP/);
  const id = await addPhoto(db, owner.id, product.id, photo, store);
  assert.equal(await addPhoto(db, owner.id, product.id, photo, store), id, 'same file is not stored twice');
  assert.equal(saved.size, 2);
  assert.ok((await readPhoto(db, owner.id, id, true, store)).bytes.equals(photo), 'original is byte for byte the same');
  const web = await sharp((await readPhoto(db, viewer.id, id, false, store)).bytes).metadata();
  assert.deepEqual([web.format, web.width, web.exif], ['webp', 1600, undefined]);
  await assert.rejects(readPhoto(db, (await access.addStaff(db, owner.id, 'f@example.com', ['finance_manager']), (await access.signIn(db, { authId: 'f', email: 'f@example.com', secondFactor: true })).id), id, false, store), /permission/);

  saved.set('originals/direct-x1.png', await sharp(photo).png().toBuffer());
  await assert.rejects(attachPhoto(db, viewer.id, product.id, 'originals/direct-x1.png', store), /permission/);
  await assert.rejects(attachPhoto(db, owner.id, product.id, 'web/direct.webp', store), /Choose a photo/);
  const direct = await attachPhoto(db, owner.id, product.id, 'originals/direct-x1.png', store);
  assert.ok((await readPhoto(db, owner.id, direct, true, store)).bytes.equals(saved.get('originals/direct-x1.png')));
  assert.equal(saved.size, 4, 'only the small copy is added');

  const files = new Set(content.products.flatMap(p => [p.image, p.flat, p.back]).concat(content.posts.map(p => p.cover), content.settings.ogImage));
  const written = [];
  const site = { readSite: async () => ({ head: 'abc', files, content }), writeSite: async (...args) => { written.push(args); return 'def'; } };
  assert.deepEqual((await preview(db, owner.id, site)).changes, [], 'uploading alone changes nothing on the website');
  await placePhoto(db, owner.id, product.id, 'main', id);
  await assert.rejects(hidePhoto(db, owner.id, id), /in use/);
  const other = (await listProducts(db, owner.id, { q: 'duet' }))[0];
  await assert.rejects(placePhoto(db, owner.id, other.id, 'main', id), /not found/);
  const plan = await preview(db, owner.id, site);
  assert.deepEqual(plan.changes.map(c => c.field), ['main photo', 'bag photo']);
  await publish(db, owner.id, plan.key, site, store);
  const path = plan.changes[0].to;
  assert.ok(written[0][1][path].equals((await readPhoto(db, owner.id, id, false, store)).bytes));
  assert.equal(Object.keys(written[0][1]).length, 3);

  const before = (await getProduct(db, owner.id, product.id)).photos.find(x => !x.uploaded && x.site_path === content.products.find(x => x.id === 'radiant').image);
  await placePhoto(db, owner.id, product.id, 'main', before.id);
  await placePhoto(db, owner.id, product.id, 'background', '');
  await hidePhoto(db, owner.id, id);
  const after = await getProduct(db, owner.id, product.id);
  assert.deepEqual([after.image, after.image_scene, after.photos.some(x => x.id === id)], [before.site_path, null, false]);
  assert.equal(saved.size, 4, 'removing keeps the stored files');
});
