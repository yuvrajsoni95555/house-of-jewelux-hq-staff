'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { UUID } from '../../lib/core.js';
import { cancelPurchase, createPurchase, receivePurchase } from '../../lib/purchase.js';

const back = id => (UUID.test(id) ? `/purchase/${id}` : '/purchase');

export async function create(form) {
  const quantities = form.getAll('quantity'), costs = form.getAll('cost');
  const lines = form.getAll('variant').map((variantId, i) => ({ variantId, quantity: quantities[i], cost: costs[i] })).filter(line => line.variantId);
  await act('/purchase', async actor => `/purchase/${await createPurchase(db(), actor, { supplierId: form.get('supplier'), expectedOn: form.get('expected'), lines })}`);
}
export async function receive(id, itemId, form) {
  await act(back(id), async actor => { await receivePurchase(db(), actor, id, itemId, form.get('quantity')); });
}
export async function cancel(id) {
  await act(back(id), async actor => { await cancelPurchase(db(), actor, id); });
}
