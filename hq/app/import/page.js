import { notFound } from 'next/navigation';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { act } from '../../lib/action.js';
import { ENTITIES } from '../../lib/entities.js';
import { entity } from '../../lib/records.js';
import { importCsv, importable } from '../../lib/csv.js';

async function upload(key, form) {
  'use server';
  const page = entity(key).key;
  await act(`/import?page=${page}`, async actor => {
    const file = form.get('file');
    // server actions accept at most 1 MB, which Next enforces before this runs
    await importCsv(db(), actor, page, await file.text());
    return `/r/${page}`;
  });
}

export default async function Import({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { page: key, error } = await searchParams;
  if (!Object.hasOwn(ENTITIES, key) || !importable(ENTITIES[key])) notFound();
  if (!can(staff, `${ENTITIES[key].module}:write`)) return <h1>No permission</h1>;
  return <>
    <h1>Import {ENTITIES[key].title}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <p>CSV file with these headings: {ENTITIES[key].fields.map(f => f[1].replace('*', '')).join(', ')}. Excel: Save As → CSV UTF-8.</p>
    <form action={upload.bind(null, key)}><input type="file" name="file" accept=".csv,text/csv" required /><button>Import</button></form>
  </>;
}
