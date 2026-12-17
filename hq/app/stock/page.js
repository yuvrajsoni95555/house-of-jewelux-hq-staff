import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { act } from '../../lib/action.js';
import { adjustStock, listStock } from '../../lib/commerce.js';

async function adjust(form) {
  'use server';
  await act('/stock', async actor => { await adjustStock(db(), actor, form.get('id'), form.get('change'), form.get('reason')); });
}

export default async function Stock({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'inventory:read')) return <h1>No permission</h1>;
  const [rows, { error }] = await Promise.all([listStock(db(), staff.id), searchParams]);
  const write = can(staff, 'inventory:write');
  return <>
    <h1>Stock</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="scroll"><table>
      <thead><tr><th>Item</th><th>In stock</th><th>Reserved</th><th>Available</th>{write && <th>Change</th>}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <td>{row.name}<br />{row.sku}</td><td>{row.on_hand}</td><td>{row.reserved}</td>
        <td className={row.on_hand - row.reserved <= 1 ? 'error' : undefined}>{row.on_hand - row.reserved}</td>
        {write && <td><form action={adjust}><input type="hidden" name="id" value={row.id} />
          <input type="number" name="change" placeholder="+/-" aria-label="Change" required />
          <input type="text" name="reason" placeholder="Reason" aria-label="Reason" required />
          <button>Apply</button></form></td>}
      </tr>)}</tbody>
    </table></div>
    {!rows.length && <p>Add products and variants first.</p>}
  </>;
}
