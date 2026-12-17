import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { enter } from '../../../lib/page.js';
import { db } from '../../../lib/db.js';
import { can } from '../../../lib/access.js';
import { ENTITIES } from '../../../lib/entities.js';
import { entity, list, options, rupees } from '../../../lib/records.js';
import { importable } from '../../../lib/csv.js';
import RecordForm from './form.js';

export default async function Records({ params, searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { entity: key } = await params;
  if (!Object.hasOwn(ENTITIES, key)) notFound();
  if (key === 'products') redirect('/products');
  const page = entity(key);
  if (!can(staff, `${page.module}:read`)) return <h1>No permission</h1>;
  const { q = '', error } = await searchParams;
  const write = can(staff, `${page.module}:write`);
  const [rows, choices] = await Promise.all([list(db(), staff.id, key, String(q)), options(db(), staff.id, key)]);
  const shown = page.fields.filter(f => f[2] !== 'long').slice(0, 5);
  const text = (row, [column, , type]) => type === 'money' ? rupees(row[column]) : type === 'check' ? (row[column] ? 'Yes' : '')
    : type === 'ref' ? choices[column].find(o => o.id === row[column])?.label : row[column]?.replaceAll('_', ' ');
  return <>
    <h1>{page.title}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <form><input type="search" name="q" defaultValue={q} placeholder="Search" aria-label="Search" /><button>Search</button><a href={`/r/${key}/export`}>Download CSV</a>{write && importable(page) && <a href={`/import?page=${key}`}>Import CSV</a>}</form>
    {write && <details open={Boolean(error)}><summary>Add new</summary><RecordForm page={page} choices={choices} /></details>}
    <div className="scroll"><table>
      <thead><tr>{shown.map(f => <th key={f[0]}>{f[1].replace('*', '')}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>{shown.map((f, i) => <td key={f[0]}>{i === 0 && write ? <Link href={`/r/${key}/${row.id}`}>{text(row, f)}</Link> : text(row, f)}</td>)}</tr>)}</tbody>
    </table></div>
    {!rows.length && <p>Nothing here yet.</p>}
    {rows.length === 100 && <p>Showing the first 100. Search to find others.</p>}
  </>;
}
