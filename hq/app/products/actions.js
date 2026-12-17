'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { deny, UUID } from '../../lib/core.js';
import { addPhoto, hidePhoto, MAX_MB, placePhoto } from '../../lib/photos.js';

const back = id => (UUID.test(id) ? `/products/${id}` : '/products');

export async function upload(id, form) {
  await act(back(id), async actor => {
    for (const file of form.getAll('photos').slice(0, 10)) {
      if (typeof file === 'string') deny('Choose a photo');
      if (file.size > MAX_MB * 1024 * 1024) deny(`${file.name} is larger than ${MAX_MB} MB`);
      await addPhoto(db(), actor, id, Buffer.from(await file.arrayBuffer()));
    }
  });
}
export async function place(id, where, photoId) {
  await act(back(id), async actor => { await placePhoto(db(), actor, id, where, photoId); });
}
export async function hide(id, photoId) {
  await act(back(id), async actor => { await hidePhoto(db(), actor, photoId); });
}
