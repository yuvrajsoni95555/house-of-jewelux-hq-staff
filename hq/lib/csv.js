import { deny } from './core.js';
import { entity, save } from './records.js';

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) deny('The file has an unclosed quote');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim()));
}

/* Pages that link to another record need ids, which a spreadsheet does not have. */
export const importable = e => e.fields.every(f => f[2] !== 'ref');

/* Creates records only. All rows are saved, or none. Headings are the ones the CSV download uses. */
export async function importCsv(db, actorId, key, text) {
  const e = entity(key);
  if (!importable(e)) deny('This page cannot be imported');
  const [head, ...rows] = parseCsv(text);
  if (!head || !rows.length) deny('The file has no rows');
  if (rows.length > 1000) deny('Import at most 1000 rows at a time');
  const columns = head.map(h => e.fields.find(f => f[1].replace('*', '').toLowerCase() === h.trim().toLowerCase()) ?? deny(`Unknown column: ${h}`));
  return db.tx(async t => {
    const inside = { ...t, tx: fn => fn(t) };
    for (const [i, row] of rows.entries()) {
      const input = Object.fromEntries(columns.map(([column, , type], n) => {
        const value = (row[n] ?? '').replace(/^'(?=[=+\-@])/, '');
        return [column, type === 'check' ? /^(true|yes|1)$/i.test(value.trim()) : value];
      }));
      try {
        await save(inside, actorId, key, '', input);
      } catch (error) {
        if (error.message) error.message = `Row ${i + 2}: ${error.message}`;
        throw error;
      }
    }
    return rows.length;
  });
}
