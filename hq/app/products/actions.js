'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { deny, UUID } from '../../lib/core.js';
import { attachPhoto, hidePhoto, placePhoto } from '../../lib/photos.js';

const back = id => (UUID.test(id) ? `/products/${id}` : '/products');

/* keys: files the browser has just put into private storage */
export async function attach(id, keys) {
  await act(back(id), async actor => {
    if (!Array.isArray(keys)) deny('Choose a photo');
    for (const key of keys.slice(0, 10)) await attachPhoto(db(), actor, id, String(key));
  });
}
export async function place(id, where, photoId) {
  await act(back(id), async actor => { await placePhoto(db(), actor, id, where, photoId); });
}
export async function hide(id, photoId) {
  await act(back(id), async actor => { await hidePhoto(db(), actor, photoId); });
}
