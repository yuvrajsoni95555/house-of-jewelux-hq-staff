import { notFound } from 'next/navigation';
import { enter } from '../../../../lib/page.js';
import { db } from '../../../../lib/db.js';
import { money } from '../../../../lib/action.js';
import { getOrder } from '../../../../lib/commerce.js';
import { readSettings } from '../../../../lib/settings.js';
import { UUID } from '../../../../lib/core.js';
import { can } from '../../../../lib/access.js';

/* A payment receipt, not a GST tax invoice: tax rates are not configured. Print with Ctrl+P. */
export default async function Receipt({ params }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!can(staff, 'orders:read')) return <h1>No permission</h1>;
  const [order, shop] = await Promise.all([getOrder(db(), staff.id, id), readSettings(db(), staff.id, 'orders:read')]);
  if (['pending_payment', 'cancelled'].includes(order.status)) return <p>A receipt is available after full payment.</p>;
  return <>
    <h1>{shop.business_name || 'RIVANE'}</h1>
    <p>{shop.address}<br />{[shop.phone, shop.email, shop.gstin && `GSTIN ${shop.gstin}`].filter(Boolean).join(' · ')}</p>
    <h2>Receipt · {order.order_number}</h2>
    <p>{order.customer} {order.phone}<br />{new Date(order.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}{['refund_pending', 'refunded'].includes(order.status) && ` · ${order.status.replaceAll('_', ' ')}`}</p>
    <table>
      <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Amount</th></tr></thead>
      <tbody>{order.items.map(i => <tr key={i.sku}><td>{i.product_name} · {i.sku}</td><td>{money(i.unit_price_paise)}</td><td>{i.quantity}</td><td>{money(i.line_total_paise)}</td></tr>)}</tbody>
    </table>
    <p><strong>Paid {money(order.total_paise)}</strong></p>
  </>;
}
