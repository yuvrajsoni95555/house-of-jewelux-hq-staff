import { allow, deny, uuid } from './core.js';

const SELECT = `SELECT p.*, (SELECT id FROM photos WHERE site_path = p.image) AS photo_id,
  COALESCE((SELECT json_agg(json_build_object('id', v.id, 'sku', v.sku, 'color', v.color_name, 'size', v.size_name, 'price_paise', v.price_paise, 'available', COALESCE(i.on_hand - i.reserved, 0)) ORDER BY v.sku)
    FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.is_active), '[]') AS variants FROM products p`;

/* What the website still needs before this product can be published. */
export const missing = p => [!p.image && 'a main photo', !p.kind && 'a website category', !p.variants.length && 'a variant', p.variants.length > 0 && !p.variants[0].color && 'a colour on the first variant'].filter(Boolean);

export async function listProducts(db, actorId, { q = '', status = '' } = {}) {
  await allow(db, actorId, 'products:read');
  return (await db.query(`${SELECT} WHERE (p.name ILIKE $1 OR EXISTS (SELECT 1 FROM product_variants s WHERE s.product_id = p.id AND s.sku ILIKE $1)) AND ($2 = '' OR p.status = $2) ORDER BY p.name LIMIT 200`, [`%${q}%`, status])).rows;
}

export async function getProduct(db, actorId, id) {
  await allow(db, actorId, 'products:read');
  const product = (await db.query(`${SELECT} WHERE p.id = $1`, [uuid(id)])).rows[0] ?? deny('Product not found');
  product.photos = (await db.query('SELECT id, site_path, width, height, original_key IS NOT NULL AS uploaded FROM photos WHERE product_id = $1 AND hidden_at IS NULL ORDER BY created_at, site_path', [product.id])).rows;
  return product;
}
