import Link from 'next/link';
import { notFound } from 'next/navigation';
import { enter } from '../../../lib/page.js';
import { db } from '../../../lib/db.js';
import { can } from '../../../lib/access.js';
import { money } from '../../../lib/action.js';
import { getDocument } from '../../../lib/invoices.js';
import { stateTaxName, sum } from '../../../lib/gst.js';
import { UUID } from '../../../lib/core.js';
import PrintButton from './print-button.js';

const day = iso => iso.split('-').reverse().join('-');

export default async function Invoice({ params }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!can(staff, 'orders:read')) return <h1>No permission</h1>;
  const doc = await getDocument(db(), staff.id, id);
  const { seller, buyer, lines, against, order } = doc.data;
  const local = seller.code === buyer.code, stateTax = stateTaxName(buyer.code);
  return <article className="invoice">
    <p className="noprint"><Link href={`/orders/${doc.order_id}`}>← {order}</Link></p>
    <PrintButton />
    <h1>{seller.business_name}</h1>
    <p>{seller.address}<br />{[seller.phone, seller.email].filter(Boolean).join(' · ')}<br /><strong>GSTIN {seller.gstin}</strong> · State {seller.state} ({seller.code})</p>
    <h2>{doc.kind === 'invoice' ? 'Tax invoice' : 'Credit note'}</h2>
    <p>Number <strong>{doc.number}</strong> · Date {day(doc.issued_on)} · Order {order}<br />Original for recipient{against && <><br />Against tax invoice {against.number} dated {day(against.issued_on)}</>}</p>
    <p><strong>Bill to and deliver to</strong><br />{buyer.name} {buyer.phone}<br />{[buyer.address, buyer.city, buyer.pin_code].filter(Boolean).join(', ')}<br />State {buyer.state} ({buyer.code}){buyer.gstin && <><br />GSTIN {buyer.gstin}</>}</p>
    <p>Place of supply: {buyer.state} ({buyer.code}) · Reverse charge: No</p>
    <div className="scroll"><table>
      <thead><tr><th>Item</th><th>HSN</th><th>Qty</th><th>Taxable</th>{local ? <><th>CGST</th><th>{stateTax}</th></> : <th>IGST</th>}<th>Total</th></tr></thead>
      <tbody>{lines.map(l => <tr key={l.item}><td>{l.name}</td><td>{l.hsn}</td><td>{l.quantity} pcs</td><td>{money(l.taxable)}</td>
        {local ? <><td>{money(l.cgst)}<br /><small>{l.percent / 2}%</small></td><td>{money(l.sgst)}<br /><small>{l.percent / 2}%</small></td></> : <td>{money(l.igst)}<br /><small>{Number(l.percent)}%</small></td>}<td>{money(l.total)}</td></tr>)}</tbody>
      <tfoot><tr><th colSpan={3}>Total</th><th>{money(sum(lines, 'taxable'))}</th>{local ? <><th>{money(sum(lines, 'cgst'))}</th><th>{money(sum(lines, 'sgst'))}</th></> : <th>{money(sum(lines, 'igst'))}</th>}<th>{money(sum(lines, 'total'))}</th></tr></tfoot>
    </table></div>
    <p className="sign">For {seller.business_name}<br /><br /><br />Authorised signatory</p>
  </article>;
}
