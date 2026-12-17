import { enter } from '../lib/page.js';
import { db } from '../lib/db.js';
import { money } from '../lib/action.js';
import { dashboard } from '../lib/commerce.js';

export default async function Dashboard() {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const cards = await dashboard(db(), staff);
  return <>
    <h1>Dashboard</h1>
    <p>{staff.email} · {staff.roles.join(', ').replaceAll('_', ' ')}</p>
    <div className="cards">{cards.map(([label, value, type]) => <div key={label}><strong>{type === 'money' ? money(value) : value}</strong><span>{label}</span></div>)}</div>
  </>;
}
