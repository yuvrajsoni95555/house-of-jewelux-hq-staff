/* Sends HQ products to the storefront's content.json. Anything HQ does not manage (journal, SEO, settings, stock) is left as it is. */
import { createHash } from 'node:crypto';
import { validateContent, siteJs, sitemapXml, Invalid, PROTECTED_IDS } from '../../lib/admin.mjs';
import { allow, deny, record } from './core.js';
import * as github from './github.js';
import * as storage from './storage.js';

const LABEL = { image: 'main photo', flat: 'bag photo', back: 'background photo' };

const PRODUCTS = `SELECT p.*, COALESCE((SELECT json_agg(v ORDER BY v.sku) FROM product_variants v WHERE v.product_id = p.id AND v.is_active), '[]') AS variants FROM products p ORDER BY p.created_at, p.slug`;

function toWebsite(p, old = {}) {
  const prices = [...new Set(p.variants.map(v => v.price_paise))];
  if (prices.length > 1) deny(`${p.name}: the website shows one price, but its variants have different prices`);
  if (prices[0] % 100) deny(`${p.name}: the website needs a price in whole rupees`);
  const v = p.variants[0] ?? {};
  const sizes = [...new Set(p.variants.map(x => x.size_name).filter(Boolean))].join(', ');
  return {
    ...old, id: p.slug, name: p.name, description: p.description ?? '', published: p.status === 'active',
    kind: p.kind ?? '', collection: p.collection ?? '', image: p.image ?? '', flat: p.image_thumb ?? p.image ?? '', back: p.image_scene ?? '',
    price: (prices[0] ?? 0) / 100, color: v.color_name ?? old.color ?? '', sku: v.sku && v.sku !== p.slug ? v.sku : '',
    metalType: v.metal ?? '', metalPurity: v.purity ?? '', gemstone: v.gemstone ?? '', weight: v.weight ?? '', dimensions: v.dimensions ?? '',
    availableSizes: sizes || old.availableSizes || '', careInstructions: p.care ?? '', warranty: p.warranty ?? '', certification: p.certification ?? '',
  };
}

export async function preview(db, actorId, site = github) {
  await allow(db, actorId, 'cms:read');
  const { head, files, content } = await site.readSite();
  const rows = (await db.query(PRODUCTS)).rows;
  const uploaded = new Map((await db.query('SELECT site_path, web_key FROM photos WHERE web_key IS NOT NULL')).rows.map(r => [r.site_path, r.web_key]));
  const old = new Map(content.products.map(p => [p.id, p]));
  const mine = new Map(rows.filter(p => p.status === 'active' || old.has(p.slug)).map(p => [p.slug, toWebsite(p, old.get(p.slug))]));
  const products = [...content.products.map(p => mine.get(p.id) ?? p), ...[...mine.values()].filter(p => !old.has(p.id))];
  let next;
  try {
    next = await validateContent({ imageExists: async path => files.has(path) || uploaded.has(path) }, { ...content, products });
  } catch (error) {
    if (error instanceof Invalid) deny(error.message);
    throw error;
  }
  for (const p of next.products) if (PROTECTED_IDS.includes(p.id) && !p.published && old.get(p.id)?.published) deny(`${p.name} is part of the protected hero, so it must stay active`);
  const changes = next.products.flatMap(p => {
    const was = old.get(p.id);
    if (!was) return [{ name: p.name, field: 'new product', from: '', to: p.published ? 'live' : 'hidden' }];
    return Object.keys(p).filter(k => (p[k] || '') !== (was[k] || '')).map(field => ({ name: p.name, field: LABEL[field] ?? field, from: String(was[field] ?? ''), to: String(p[field] ?? '') }));
  });
  const key = createHash('sha256').update(head + JSON.stringify(next)).digest('hex');
  // photos the website does not have yet
  const photos = [...new Set(next.products.flatMap(p => [p.image, p.flat, p.back]))].filter(path => path && !files.has(path)).map(path => [path, uploaded.get(path)]);
  return { head, next, changes, key, photos };
}

/* `key` ties the click to the exact changes that were on screen. */
export async function publish(db, actorId, key, site = github, store = storage) {
  await allow(db, actorId, 'cms:approve');
  const { head, next, changes, photos, key: now } = await preview(db, actorId, site);
  if (!changes.length) deny('Nothing to publish');
  if (key !== now) deny('Something changed since you opened this page. Check the list again');
  const files = { 'data/content.json': JSON.stringify(next, null, 1) + '\n', 'data/site.js': siteJs(next) };
  if (next.settings.siteUrl) files['sitemap.xml'] = sitemapXml(next, next.settings.siteUrl);
  for (const [path, stored] of photos) files[path] = await store.read(stored);
  let commit;
  try {
    commit = await site.writeSite(head, files, 'Publish products from House of Jewelux HQ Staff');
  } catch (error) {
    if (error.github) deny(error.github === 422 || error.github === 409 ? 'The website was changed by someone else. Try again' : `GitHub refused the change (${error.github}). Check the publish token`);
    throw error;
  }
  await record(db, actorId, 'website.published', 'website', null, { commit, changes: changes.length });
}
