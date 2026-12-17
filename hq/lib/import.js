/* Existing slugs are skipped, so running it twice changes nothing. Unknown stock stays unset. */
export const importContent = (db, content) => db.tx(async t => {
  let count = 0;
  for (const p of content.products) {
    const { rows } = await t.query('INSERT INTO products (slug, name, description, status, care, warranty, certification) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (slug) DO NOTHING RETURNING id',
      [p.id, p.name, p.description || null, p.published ? 'active' : 'draft', p.careInstructions || null, p.warranty || null, p.certification || null]);
    // fills website-only fields, also for products imported before these columns existed
    await t.query('UPDATE products SET kind = $2, collection = $3, image = $4, image_thumb = $5, image_scene = $6 WHERE slug = $1 AND image IS NULL',
      [p.id, p.kind || null, p.collection || null, p.image || null, p.flat || null, p.back || null]);
    for (const path of new Set([p.image, p.flat, p.back].filter(Boolean))) {
      await t.query('INSERT INTO photos (product_id, site_path) SELECT id, $2 FROM products WHERE slug = $1 ON CONFLICT DO NOTHING', [p.id, path]);
    }
    if (!rows.length) continue;
    const variant = (await t.query('INSERT INTO product_variants (product_id, sku, color_name, price_paise, metal, purity, gemstone, weight, dimensions) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
      [rows[0].id, p.sku || p.id, p.color || null, Math.round((p.price || 0) * 100), p.metalType || null, p.metalPurity || null, p.gemstone || null, p.weight || null, p.dimensions || null])).rows[0];
    if (Number.isSafeInteger(p.stockQuantity)) await t.query('INSERT INTO inventory (variant_id, on_hand) VALUES ($1,$2)', [variant.id, p.stockQuantity]);
    count++;
  }
  return count;
});
