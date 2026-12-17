'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { UUID } from '../../lib/core.js';
import { moveReturn, requestReturn } from '../../lib/returns.js';

export async function request(orderId, form) {
  await act(UUID.test(orderId) ? `/orders/${orderId}` : '/orders', async actor => {
    await requestReturn(db(), actor, orderId, form.get('item'), form.get('quantity'), form.get('reason'));
    return '/returns';
  });
}
export async function move(id, to, form) {
  await act('/returns', async actor => { await moveReturn(db(), actor, id, to, form.get('reference') ?? ''); });
}
