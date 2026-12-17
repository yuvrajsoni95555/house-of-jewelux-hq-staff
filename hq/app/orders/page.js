import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { money } from '../../lib/action.js';
import { listOrders, orderChoices } from '../../lib/commerce.js';
import { create } from './actions.js';

export default async function Orders({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'orders:read')) return <h1>No permission</h1>;
  const [orders, choices, { error }] = await Promise.all([listOrders(db(), staff.id), can(staff, 'orders:write') ? orderChoices(db(), staff.id) : null, searchParams]);
  return <>
    <h1>Orders</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {choices && <details open={Boolean(error)}><summary>New order</summary><form action={create} className="stack">
      <label>Customer *<select name="customer" required><option value="">Choose…</option>{choices.customers.map(c => <option key={c.id} value={c.id}>{c.name} {c.phone}</option>)}</select></label>
      <label>Channel<select name="channel"><option value="whatsapp">WhatsApp</option><option value="manual">Manual</option><option value="website">Website</option></select></label>
      {[0, 1, 2, 3, 4].map(n => <label key={n}>Item {n + 1}<span>
        <select name="variant" required={n === 0}><option value="">—</option>{choices.variants.map(v => <option key={v.id} value={v.id}>{v.name} · {v.sku} · {v.price_paise > 0 ? money(v.price_paise) : 'price on discussion'} ({v.available} left)</option>)}</select>
        <input type="number" name="quantity" min="1" defaultValue="1" aria-label="Quantity" />
        <input type="text" name="price" inputMode="decimal" placeholder="Agreed ₹ each" aria-label="Agreed price per piece" />
      </span></label>)}
      <p>Fill the agreed price only for items marked “price on discussion”. Only items in stock are listed.</p>
      <button>Create order</button>
    </form></details>}
    <div className="scroll"><table>
      <thead><tr><th>Order</th><th>Customer</th><th>Channel</th><th>Status</th><th>Total</th></tr></thead>
      <tbody>{orders.map(o => <tr key={o.id}><td><Link href={`/orders/${o.id}`}>{o.order_number}</Link></td><td>{o.customer}</td><td>{o.channel}</td><td>{o.status.replaceAll('_', ' ')}</td><td>{money(o.total_paise)}</td></tr>)}</tbody>
    </table></div>
    {!orders.length && <p>No orders yet.</p>}
  </>;
}
