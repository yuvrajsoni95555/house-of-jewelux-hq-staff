import { rupees } from '../../../lib/records.js';
import { store } from './actions.js';

export default function RecordForm({ page, row = {}, choices }) {
  const field = ([column, label, type, extra]) => {
      const required = label.endsWith('*'), value = type === 'money' ? rupees(row[column]) : row[column] ?? '';
      const props = { name: column, required, defaultValue: value };
      return <label key={column}>{label.replace('*', required ? ' *' : '')}
        {type === 'long' ? <textarea {...props} rows={3} />
          : type === 'check' ? <input type="checkbox" name={column} defaultChecked={Boolean(row[column])} />
          : type === 'select' ? <select {...props} defaultValue={value || (required ? extra[0] : '')}>{!required && <option value="">—</option>}{extra.map(o => <option key={o} value={o}>{o.replaceAll('_', ' ')}</option>)}</select>
          : type === 'ref' ? <select {...props}><option value="">Choose…</option>{choices[column].map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          : <input {...props} type={type === 'date' ? 'date' : 'text'} inputMode={type === 'money' ? 'decimal' : undefined} />}
      </label>;
  };
  const more = page.more ?? [];
  return <form action={store.bind(null, page.key, row.id ?? '')} className="stack">
    {page.fields.filter(f => !more.includes(f[0])).map(field)}
    {more.length > 0 && <details><summary>Care, warranty and SEO</summary>{page.fields.filter(f => more.includes(f[0])).map(field)}</details>}
    <button>Save</button>
  </form>;
}
