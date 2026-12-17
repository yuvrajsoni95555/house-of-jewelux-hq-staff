import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { act } from '../../lib/action.js';
import { FIELDS, readSettings, saveSettings } from '../../lib/settings.js';

async function store(form) {
  'use server';
  await act('/settings', async actor => { await saveSettings(db(), actor, Object.fromEntries(form)); });
}

export default async function Settings({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'settings:read')) return <h1>No permission</h1>;
  const [data, { error }] = await Promise.all([readSettings(db(), staff.id), searchParams]);
  const write = can(staff, 'settings:write');
  return <>
    <h1>Settings</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <form action={store} className="stack">
      {FIELDS.map(([key, label]) => <label key={key}>{label}<input name={key} defaultValue={data[key] ?? ''} readOnly={!write} /></label>)}
      {write && <button>Save</button>}
    </form>
  </>;
}
