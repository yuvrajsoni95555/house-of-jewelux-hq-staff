import { ENTITIES } from './entities.js';
import { allow, deny, record, uuid } from './core.js';
import { validGstin } from './gst.js';

export const entity = key => (Object.hasOwn(ENTITIES, key) ? { key, table: key, ...ENTITIES[key] } : deny('Unknown page'));
export const rupees = paise => (paise == null ? '' : (paise / 100).toFixed(2));

export function parseMoney(value, label) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value)) deny(`${label}: enter an amount such as 1250 or 1250.50`);
  return Math.round(Number(value) * 100);
}

function parse([column, label, type, extra], raw) {
  const name = label.replace('*', ''), required = label.endsWith('*');
  if (type === 'check') return raw === 'on' || raw === true;
  const value = String(raw ?? '').trim();
  if (!value) return required ? deny(`${name} is required`) : null;
  if (value.length > (type === 'long' ? 4000 : 200)) deny(`${name} is too long`);
  if (type === 'money') return parseMoney(value, name);
  if (type === 'date' && !(/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)))) deny(`${name}: invalid date`);
  if (type === 'select' && !extra.includes(value)) deny(`${name}: invalid choice`);
  if (type === 'ref') return uuid(value);
  if (column === 'slug' && !/^[a-z0-9-]+$/.test(value)) deny(`${name}: use a-z, 0-9 and hyphens`);
  if (column === 'hsn' && !/^\d{4}(\d{2}){0,2}$/.test(value)) deny(`${name}: use 4, 6 or 8 digits`);
  if (column === 'pin_code' && !/^[1-9]\d{5}$/.test(value)) deny(`${name}: use 6 digits`);
  if (column === 'gstin' && !validGstin(value)) deny('GSTIN looks invalid');
  return value;
}

const columns = e => ['id', ...e.fields.map(([c, , type]) => (type === 'date' ? `${c}::text AS ${c}` : c))].join(', ');
const BAD_DATA = { 23505: 'That value is already used', 23503: 'The linked record does not exist', 23514: 'A value is out of range', 22008: 'Invalid date' };

export async function list(db, actorId, key, search = '', limit = 100) {
  const e = entity(key);
  await allow(db, actorId, `${e.module}:read`);
  const first = e.fields[0][0];
  return (await db.query(`SELECT ${columns(e)} FROM ${e.table} WHERE ${first} ILIKE $1 ORDER BY ${first} LIMIT ${Number(limit)}`, [`%${search}%`])).rows;
}

export async function get(db, actorId, key, id) {
  const e = entity(key);
  await allow(db, actorId, `${e.module}:read`);
  return (await db.query(`SELECT ${columns(e)} FROM ${e.table} WHERE id = $1`, [uuid(id)])).rows[0] ?? deny('Record not found');
}

export async function options(db, actorId, key) {
  const e = entity(key);
  await allow(db, actorId, `${e.module}:read`);
  const result = {};
  for (const [column, , type, extra] of e.fields) {
    if (type === 'ref') result[column] = (await db.query(`SELECT id, ${extra[1]} AS label FROM ${extra[0]} ORDER BY 2 LIMIT 1000`)).rows;
  }
  return result;
}

/* Creates when id is empty, otherwise updates. input maps column name to the raw form value. */
export async function save(db, actorId, key, id, input) {
  const e = entity(key);
  try {
    return await db.tx(async t => {
      await allow(t, actorId, `${e.module}:write`);
      const names = e.fields.map(f => f[0]);
      const values = e.fields.map(f => parse(f, input[f[0]]));
      const sql = id
        ? `UPDATE ${e.table} SET ${names.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${names.length + 1} RETURNING id`
        : `INSERT INTO ${e.table} (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`;
      const row = (await t.query(sql, id ? [...values, uuid(id)] : values)).rows[0] ?? deny('Record not found');
      await record(t, actorId, id ? 'record.updated' : 'record.created', e.table, row.id, Object.fromEntries(names.map((c, i) => [c, values[i]])));
      return row.id;
    });
  } catch (error) {
    if (Object.hasOwn(BAD_DATA, error.code)) deny(BAD_DATA[error.code]);
    throw error;
  }
}

/* CSV that is safe to open in Excel: cells that look like formulas are prefixed. */
export function toCsv(e, rows) {
  const cell = v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const lines = rows.map(row => e.fields.map(([c, , type]) => cell(type === 'money' ? rupees(row[c]) : row[c])).join(','));
  return [e.fields.map(f => cell(f[1].replace('*', ''))).join(','), ...lines].join('\r\n');
}
