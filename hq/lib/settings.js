import { allow, deny, record } from './core.js';

export const FIELDS = [['business_name', 'Business name'], ['address', 'Address'], ['gstin', 'GSTIN'], ['phone', 'Phone'], ['email', 'Email']];

/* Printed on receipts, so anyone who can see orders may read it. */
export async function readSettings(db, actorId, permission = 'settings:read') {
  await allow(db, actorId, permission);
  return (await db.query('SELECT data FROM settings')).rows[0].data;
}

export const saveSettings = (db, actorId, input) => db.tx(async t => {
  await allow(t, actorId, 'settings:write');
  const data = Object.fromEntries(FIELDS.map(([key, label]) => {
    const value = String(input[key] ?? '').trim();
    if (value.length > 300) deny(`${label} is too long`);
    return [key, value];
  }));
  if (data.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(data.gstin)) deny('GSTIN looks invalid');
  await t.query('UPDATE settings SET data = $1', [JSON.stringify(data)]);
  await record(t, actorId, 'settings.saved', 'settings', null, data);
});
