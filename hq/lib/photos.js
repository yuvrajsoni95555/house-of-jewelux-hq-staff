/* Product photos. The uploaded original is kept untouched; the website gets a smaller copy without camera or location data. */
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { allow, deny, record, uuid } from './core.js';
import * as storage from './storage.js';

export const MAX_MB = 20;
export const ORIGINAL = /^originals\/[A-Za-z0-9_.-]{1,250}\.(jpeg|png|webp)$/;
const TYPES = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const open = bytes => sharp(bytes, { limitInputPixels: 100_000_000 });

/* key: an original that is already in storage */
export async function attachPhoto(db, actorId, productId, key, store = storage) {
  await allow(db, actorId, 'media:write');
  if (!ORIGINAL.test(key)) deny('Choose a photo');
  return addPhoto(db, actorId, productId, await store.read(key), store, key);
}

export async function addPhoto(db, actorId, productId, bytes, store = storage, key = '') {
  await allow(db, actorId, 'media:write');
  const product = (await db.query('SELECT id, slug FROM products WHERE id = $1', [uuid(productId)])).rows[0] ?? deny('Product not found');
  if (!bytes.length) deny('Choose a photo');
  if (bytes.length > MAX_MB * 1024 * 1024) deny(`The photo is larger than ${MAX_MB} MB`);
  let format, web;
  try {
    ({ format } = await open(bytes).metadata());
    if (TYPES[format]) web = await open(bytes).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch { /* unreadable file: reported below */ }
  if (!web) deny('Use a JPG, PNG or WebP photo');
  const checksum = createHash('sha256').update(bytes).digest('hex');
  const known = (await db.query('UPDATE photos SET hidden_at = NULL WHERE product_id = $1 AND checksum = $2 RETURNING id', [product.id, checksum])).rows[0];
  if (known) return known.id;
  const original = key || await store.save(`originals/${product.slug}.${format}`, bytes, TYPES[format]);
  const small = await store.save(`web/${product.slug}.webp`, web.data, 'image/webp');
  return db.tx(async t => {
    const path = `media/${product.slug.slice(0, 60)}-${checksum.slice(0, 12)}.webp`;
    const { id } = (await t.query('INSERT INTO photos (product_id, site_path, original_key, web_key, checksum, width, height, original_bytes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
      [product.id, path, original, small, checksum, web.info.width, web.info.height, bytes.length, actorId])).rows[0];
    // a product without any photo starts with this one
    await t.query('UPDATE products SET image = $2, image_thumb = $2 WHERE id = $1 AND image IS NULL', [product.id, path]);
    await record(t, actorId, 'photo.added', 'product', product.id, { photo: id, checksum });
    return id;
  });
}

const find = async (t, id) => (await t.query('SELECT * FROM photos WHERE id = $1 AND hidden_at IS NULL', [uuid(id)])).rows[0] ?? deny('Photo not found');

/* place: main or background. An empty photoId clears the background. */
export const placePhoto = (db, actorId, productId, place, photoId) => db.tx(async t => {
  await allow(t, actorId, 'products:write');
  const photo = photoId ? await find(t, photoId) : null;
  if (photo && photo.product_id !== productId) deny('Photo not found');
  const path = photo?.site_path ?? null;
  if (place === 'main' && path) await t.query('UPDATE products SET image = $2, image_thumb = $2 WHERE id = $1', [uuid(productId), path]);
  else if (place === 'background') await t.query('UPDATE products SET image_scene = $2 WHERE id = $1', [uuid(productId), path]);
  else deny('Invalid choice');
  await record(t, actorId, 'photo.placed', 'product', productId, { place, path });
});

/* Takes the photo out of the gallery. The stored original stays. */
export const hidePhoto = (db, actorId, photoId) => db.tx(async t => {
  await allow(t, actorId, 'media:write');
  const photo = await find(t, photoId);
  if ((await t.query('SELECT 1 FROM products WHERE $1 IN (image, image_thumb, image_scene)', [photo.site_path])).rows.length) deny('This photo is in use. Choose another one first');
  await t.query('UPDATE photos SET hidden_at = now() WHERE id = $1', [photo.id]);
  await record(t, actorId, 'photo.hidden', 'product', photo.product_id, { photo: photo.id });
});

/* Returns { path } for pictures that already live on the website, otherwise { bytes, type }. */
export async function readPhoto(db, actorId, id, original = false, store = storage) {
  await allow(db, actorId, original ? 'media:read' : 'products:read');
  const photo = (await db.query('SELECT * FROM photos WHERE id = $1', [uuid(id)])).rows[0] ?? deny('Photo not found');
  if (!photo.web_key) return { path: photo.site_path };
  const key = original ? photo.original_key : photo.web_key;
  return { bytes: await store.read(key), type: original ? TYPES[key.split('.').pop()] : 'image/webp', name: key.split('/').pop() };
}
