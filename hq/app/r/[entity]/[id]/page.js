import { notFound, redirect } from 'next/navigation';
import { enter } from '../../../../lib/page.js';
import { db } from '../../../../lib/db.js';
import { can } from '../../../../lib/access.js';
import { ENTITIES } from '../../../../lib/entities.js';
import { entity, get, options } from '../../../../lib/records.js';
import { UUID } from '../../../../lib/core.js';
import RecordForm from '../form.js';

export default async function Edit({ params, searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { entity: key, id } = await params;
  if (!Object.hasOwn(ENTITIES, key) || !UUID.test(id)) notFound();
  if (key === 'products') redirect(`/products/${id}`);
  const page = entity(key);
  if (!can(staff, `${page.module}:write`)) return <h1>No permission</h1>;
  const [row, choices, { error }] = await Promise.all([get(db(), staff.id, key, id), options(db(), staff.id, key), searchParams]);
  return <>
    <h1>{page.title}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <RecordForm page={page} row={row} choices={choices} />
  </>;
}
