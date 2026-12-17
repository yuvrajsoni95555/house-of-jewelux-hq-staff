'use server';
import { db } from '../../../lib/db.js';
import { act } from '../../../lib/action.js';
import { entity, save } from '../../../lib/records.js';
import { UUID } from '../../../lib/core.js';

export async function store(key, id, form) {
  const page = entity(key).key;
  const back = id && UUID.test(id) ? `/r/${page}/${id}` : `/r/${page}`;
  await act(back, async actor => {
    await save(db(), actor, page, id, Object.fromEntries(form));
    return `/r/${page}`;
  });
}
