import { notFound } from 'next/navigation';
import { enter } from '../../../lib/page.js';
import { db } from '../../../lib/db.js';
import { can } from '../../../lib/access.js';
import { money } from '../../../lib/action.js';
import { getOrder, NEXT } from '../../../lib/commerce.js';
import { canBill, orderDocuments } from '../../../lib/invoices.js';
import { bill } from '../../invoices/actions.js';
import { UUID } from '../../../lib/core.js';
import { pay, move } from '../actions.js';
import { request } from '../../returns/actions.js';

export default async function Order({ params, searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!can(staff, 'orders:read')) return <h1>No permission</h1>;
  const [order, papers, { error }] = await Promise.all([getOrder(db(), staff.id, id), orderDocuments(db(), staff.id, id), searchParams]);
  const steps = (NEXT[order.status] ?? []).filter(to => can(staff, to === 'refunded' ? 'finance:write' : 'orders:write'));
  return <>
    <h1>{order.order_number}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <p>{order.customer} {order.phone} · {order.channel} · <strong>{order.status.replaceAll('_', ' ')}</strong></p>
    <div className="scroll"><table>
      <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Amount</th></tr></thead>
      <tbody>{order.items.map(i => <tr key={i.sku}><td>{i.product_name} · {i.sku}</td><td>{money(i.unit_price_paise)}</td><td>{i.quantity}</td><td>{money(i.line_total_paise)}</td></tr>)}</tbody>
    </table></div>
    <p><strong>Total {money(order.total_paise)}</strong></p>
    {order.status === 'pending_payment' && can(staff, 'finance:write') && <form action={pay.bind(null, order.id)}>
      <input type="text" name="reference" placeholder="UTR / transaction id" aria-label="Payment reference" required />
      <button>Full payment received</button>
    </form>}
    {steps.map(to => <form key={to} action={move.bind(null, order.id, to)}>{to === 'shipped' && <><input type="text" name="courier" placeholder="Courier" aria-label="Courier" /><input type="text" name="tracking" placeholder="Tracking number" aria-label="Tracking number" /></>}<button>Mark {to.replaceAll('_', ' ')}</button></form>)}
    {order.shipment && <p>Courier: {order.shipment.provider} {order.shipment.tracking_number}</p>}
    {!['pending_payment', 'cancelled'].includes(order.status) && <p><a href={`/orders/${order.id}/receipt`}>Receipt</a></p>}
    {papers.map(d => <p key={d.id}><a href={`/invoices/${d.id}`}>{d.kind === 'invoice' ? 'GST bill' : 'Credit note'} {d.number}</a></p>)}
    {!papers.length && canBill(order.status) && can(staff, 'finance:write') && <form action={bill.bind(null, order.id)}><button>Make GST bill</button><small>Cannot be edited later, so check the customer address first.</small></form>}
    {order.status === 'delivered' && can(staff, 'orders:write') && <details><summary>Customer wants to return</summary><form action={request.bind(null, order.id)} className="stack">
      <label>Item<select name="item">{order.items.map(i => <option key={i.id} value={i.id}>{i.product_name} · {i.sku}</option>)}</select></label>
      <label>Quantity<input type="number" name="quantity" min="1" defaultValue="1" /></label>
      <label>Reason *<input type="text" name="reason" required /></label>
      <p>Website policy: within 3 days of delivery, unused, 80% of the price is refunded.</p>
      <button>Start return</button>
    </form></details>}
    <h2>Timeline</h2>
    <ul>{order.history.map((h, i) => <li key={i}>{new Date(h.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} · {h.status.replaceAll('_', ' ')} {h.note}</li>)}</ul>
  </>;
}
