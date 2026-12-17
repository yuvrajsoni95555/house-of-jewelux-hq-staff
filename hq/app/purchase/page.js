import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { money } from '../../lib/action.js';
import { listPurchases, purchaseChoices } from '../../lib/purchase.js';
import { create } from './actions.js';

export default async function Purchases({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'inventory:read')) return <h1>No permission</h1>;
  const [rows, choices, { error }] = await Promise.all([listPurchases(db(), staff.id), can(staff, 'inventory:write') ? purchaseChoices(db(), staff.id) : null, searchParams]);
  return <>
    <h1>Purchase orders</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {choices && !choices.suppliers.length && <p>Add a <Link href="/r/suppliers">supplier</Link> first.</p>}
    {choices?.suppliers.length > 0 && <details open={Boolean(error)}><summary>New purchase order</summary><form action={create} className="stack">
      <label>Supplier *<select name="supplier" required><option value="">Choose…</option>{choices.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>Expected on<input type="date" name="expected" /></label>
      {[0, 1, 2, 3, 4].map(n => <label key={n}>Item {n + 1}<span>
        <select name="variant" required={n === 0}><option value="">—</option>{choices.variants.map(v => <option key={v.id} value={v.id}>{v.name} · {v.sku}</option>)}</select>
        <input type="number" name="quantity" min="1" defaultValue="1" aria-label="Quantity" />
        <input type="text" name="cost" inputMode="decimal" placeholder="Cost ₹ each" aria-label="Cost per piece" required={n === 0} />
      </span></label>)}
      <button>Create purchase order</button>
    </form></details>}
    <div className="scroll"><table>
      <thead><tr><th>Number</th><th>Supplier</th><th>Expected</th><th>Status</th><th>Total</th></tr></thead>
      <tbody>{rows.map(p => <tr key={p.id}><td><Link href={`/purchase/${p.id}`}>{p.po_number}</Link></td><td>{p.supplier}</td><td>{p.expected_on}</td><td>{p.status}</td><td>{money(p.total_paise)}</td></tr>)}</tbody>
    </table></div>
    {!rows.length && <p>No purchase orders yet.</p>}
  </>;
}
