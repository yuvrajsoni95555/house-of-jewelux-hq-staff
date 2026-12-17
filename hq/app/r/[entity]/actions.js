'use server';
import { db } from '../../../lib/db.js';
import { act } from '../../../lib/action.js';
import { entity, save } from '../../../lib/records.js';
import { UUID } from '../../../lib/core.js';

export async function store(key, id, form) {
  const page = entity(key).key;
  const list = page === 'products' ? '/products' : `/r/${page}`;
  await act(UUID.test(id) ? `${list}/${id}` : list, async actor => {
    const saved = await save(db(), actor, page, id, Object.fromEntries(form));
    if (page === 'products') return `/products/${saved}`;
    return page === 'variants' ? `/products/${form.get('product_id')}` : list;
  });
}
