import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can, listAudit } from '../../lib/access.js';

export default async function Audit({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'audit:read')) return <h1>No permission</h1>;
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const rows = await listAudit(db(), staff.id, page);
  return <>
    <h1>Audit log</h1>
    <div className="scroll"><table>
      <thead><tr><th>Time (IST)</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>
        <td>{new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
        <td>{row.actor ?? 'system'}</td><td>{row.action}</td><td><code>{JSON.stringify(row.metadata)}</code></td>
      </tr>)}</tbody>
    </table></div>
    <p>{page > 1 && <Link href={`/audit?page=${page - 1}`}>Newer</Link>} {rows.length === 50 && <Link href={`/audit?page=${page + 1}`}>Older</Link>}</p>
  </>;
}
