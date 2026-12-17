import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { money } from '../../lib/action.js';
import { listDocuments, thisMonth } from '../../lib/invoices.js';
import { sum } from '../../lib/gst.js';

export default async function Invoices({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'finance:read')) return <h1>No permission</h1>;
  const asked = String((await searchParams).month ?? '');
  const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonth();
  const rows = await listDocuments(db(), staff.id, month);
  const net = key => rows.reduce((n, d) => n + (d.kind === 'invoice' ? 1 : -1) * sum(d.data.lines, key), 0);
  return <>
    <h1>GST bills</h1>
    <form><input type="month" name="month" defaultValue={month} aria-label="Month" /><button>Show</button><a href={`/invoices/export?month=${month}`}>Download for accountant (CSV)</a></form>
    <div className="cards">{[['Taxable sales', 'taxable'], ['CGST', 'cgst'], ['SGST/UTGST', 'sgst'], ['IGST', 'igst']].map(([label, key]) => <div key={key}><span>{label}</span><strong>{money(net(key))}</strong></div>)}</div>
    <p>Credit notes are already taken off these totals.</p>
    <div className="scroll"><table>
      <thead><tr><th>Number</th><th>Type</th><th>Date</th><th>Customer</th><th>Total</th></tr></thead>
      <tbody>{rows.map(d => <tr key={d.id}><td><Link href={`/invoices/${d.id}`}>{d.number}</Link></td><td>{d.kind.replace('_', ' ')}</td><td>{d.issued_on}</td><td>{d.data.buyer.name}</td><td>{money(sum(d.data.lines, 'total'))}</td></tr>)}</tbody>
    </table></div>
    {!rows.length && <p>No GST bills this month. Open a paid order to make one.</p>}
  </>;
}
