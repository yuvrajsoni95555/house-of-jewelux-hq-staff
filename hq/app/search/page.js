import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { ENTITIES } from '../../lib/entities.js';
import { list } from '../../lib/records.js';

export default async function Search({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const q = String((await searchParams).q ?? '').trim();
  const allowed = Object.entries(ENTITIES).filter(([, e]) => can(staff, `${e.module}:read`));
  const found = q ? await Promise.all(allowed.map(async ([key, e]) => ({ key, e, rows: await list(db(), staff.id, key, q, 10) }))) : [];
  return <>
    <h1>Search</h1>
    <form><input type="search" name="q" defaultValue={q} aria-label="Search" /><button>Search</button></form>
    {found.filter(f => f.rows.length).map(({ key, e, rows }) => <section key={key}>
      <h2>{e.title}</h2>
      <ul>{rows.map(row => <li key={row.id}>{can(staff, `${e.module}:write`) ? <Link href={`/r/${key}/${row.id}`}>{row[e.fields[0][0]]}</Link> : row[e.fields[0][0]]}</li>)}</ul>
    </section>)}
    {q && !found.some(f => f.rows.length) && <p>Nothing found.</p>}
  </>;
}
