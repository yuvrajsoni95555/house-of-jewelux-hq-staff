'use server';
import { db } from '../../lib/db.js';
import { act } from '../../lib/action.js';
import { createInvoice } from '../../lib/invoices.js';
import { UUID } from '../../lib/core.js';

export async function bill(orderId) {
  await act(UUID.test(orderId) ? `/orders/${orderId}` : '/orders', async actor => `/invoices/${await createInvoice(db(), actor, orderId)}`);
}
