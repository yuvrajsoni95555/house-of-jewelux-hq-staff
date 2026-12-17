'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { createOrder, moveOrder, recordPayment } from '../../lib/commerce.js';
import { UUID } from '../../lib/core.js';

const back = id => (UUID.test(id) ? `/orders/${id}` : '/orders');

export async function create(form) {
  const quantities = form.getAll('quantity'), prices = form.getAll('price');
  const lines = form.getAll('variant').map((variantId, i) => ({ variantId, quantity: quantities[i], price: prices[i] })).filter(line => line.variantId);
  await act('/orders', async actor => `/orders/${await createOrder(db(), actor, { customerId: form.get('customer'), channel: form.get('channel'), lines })}`);
}
export async function pay(id, form) {
  await act(back(id), async actor => { await recordPayment(db(), actor, id, form.get('reference')); });
}
export async function move(id, to, form) {
  await act(back(id), async actor => { await moveOrder(db(), actor, id, to, { courier: form.get('courier') ?? '', tracking: form.get('tracking') ?? '' }); });
}
