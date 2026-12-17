import { notFound } from 'next/navigation';
import { enter } from '../../../lib/page.js';
import { db } from '../../../lib/db.js';
import { can } from '../../../lib/access.js';
import { money } from '../../../lib/action.js';
import { UUID } from '../../../lib/core.js';
import { getPurchase } from '../../../lib/purchase.js';
import { cancel, receive } from '../actions.js';

export default async function Purchase({ params, searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!can(staff, 'inventory:read')) return <h1>No permission</h1>;
  const [po, { error }] = await Promise.all([getPurchase(db(), staff.id, id), searchParams]);
  const open = po.status === 'ordered' && can(staff, 'inventory:write');
  return <>
    <h1>{po.po_number}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <p>{po.supplier} {po.phone} · <strong>{po.status}</strong>{po.expected_on && ` · expected ${po.expected_on}`}</p>
    <div className="scroll"><table>
      <thead><tr><th>Item</th><th>Cost</th><th>Ordered</th><th>Received</th>{open && <th>Receive</th>}</tr></thead>
      <tbody>{po.items.map(i => <tr key={i.id}><td>{i.name} · {i.sku}</td><td>{money(i.cost_paise)}</td><td>{i.quantity}</td><td>{i.received}</td>
        {open && <td>{i.received < i.quantity && <form action={receive.bind(null, po.id, i.id)}><input type="number" name="quantity" min="1" max={i.quantity - i.received} defaultValue={i.quantity - i.received} aria-label="Quantity received" /><button>Add to stock</button></form>}</td>}</tr>)}</tbody>
    </table></div>
    <p><strong>Total {money(po.total_paise)}</strong></p>
    {open && <form action={cancel.bind(null, po.id)}><button>Cancel what has not arrived</button></form>}
  </>;
}
