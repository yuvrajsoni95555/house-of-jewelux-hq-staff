import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { money } from '../../lib/action.js';
import { listReturns, needs, RETURN_NEXT } from '../../lib/returns.js';
import { move } from './actions.js';

const LABEL = { approved: 'Approve', rejected: 'Reject', received: 'Received, quality check passed', refunded: 'Refund paid' };

export default async function Returns({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'orders:read')) return <h1>No permission</h1>;
  const [rows, { error }] = await Promise.all([listReturns(db(), staff.id), searchParams]);
  return <>
    <h1>Returns</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <p>To start a return, open the delivered order. For an exchange, finish the return and create a new order.</p>
    <div className="scroll"><table>
      <thead><tr><th>Order</th><th>Item</th><th>Reason</th><th>Refund</th><th>Status</th><th>Next step</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>
        <td><Link href={`/orders/${r.order_id}`}>{r.order_number}</Link><br />{r.customer}</td><td>{r.product_name} × {r.quantity}</td><td>{r.reason}</td><td>{money(r.refund_paise)}<br />{r.refund_reference}</td><td>{r.status}</td>
        <td>{RETURN_NEXT[r.status].filter(to => can(staff, needs(to))).map(to => <form key={to} action={move.bind(null, r.id, to)}>
          {to === 'refunded' && <input type="text" name="reference" placeholder="Refund UTR / transaction id" aria-label="Refund reference" required />}
          <button>{LABEL[to]}</button></form>)}</td>
      </tr>)}</tbody>
    </table></div>
    {!rows.length && <p>No returns yet.</p>}
  </>;
}
