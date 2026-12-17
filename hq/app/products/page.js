import Link from 'next/link';
import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can } from '../../lib/access.js';
import { money } from '../../lib/action.js';
import { entity } from '../../lib/records.js';
import { listProducts, missing } from '../../lib/products.js';
import RecordForm from '../r/[entity]/form.js';

const STATUS = ['active', 'draft', 'archived'];
const price = variants => {
  const all = variants.map(v => v.price_paise).filter(Boolean);
  if (!all.length) return 'On discussion';
  const low = Math.min(...all), high = Math.max(...all);
  return low === high ? money(low) : `${money(low)} to ${money(high)}`;
};

export default async function Products({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'products:read')) return <h1>No permission</h1>;
  const { q = '', status = '', error } = await searchParams;
  const rows = await listProducts(db(), staff.id, { q: String(q), status: STATUS.includes(status) ? status : '' });
  const write = can(staff, 'products:write');
  return <>
    <h1>Products</h1>
    {error && <p className="error" role="alert">{error}</p>}
    <form><input type="search" name="q" defaultValue={q} placeholder="Name or SKU" aria-label="Search" />
      <select name="status" defaultValue={status} aria-label="Status"><option value="">All</option>{STATUS.map(s => <option key={s}>{s}</option>)}</select><button>Search</button>
      <a href="/r/products/export">Download CSV</a>{write && <a href="/import?page=products">Import CSV</a>}</form>
    {write && <details open={Boolean(error)}><summary>Add new product</summary><RecordForm page={entity('products')} choices={{}} /></details>}
    <ul className="products">{rows.map(p => <li key={p.id}><Link href={`/products/${p.id}`}>
      {p.photo_id ? <img src={`/photos/${p.photo_id}`} alt="" loading="lazy" /> : <span className="noimage">No photo</span>}
      <strong>{p.name}</strong><span>{price(p.variants)}</span>
      <small>{p.status} · {p.variants.reduce((n, v) => n + v.available, 0)} in stock</small>
      {missing(p).length > 0 && <small className="error">Needs {missing(p).join(', ')}</small>}
    </Link></li>)}</ul>
    {!rows.length && <p>Nothing here.</p>}
  </>;
}
