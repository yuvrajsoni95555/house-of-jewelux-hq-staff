import Link from 'next/link';
import { notFound } from 'next/navigation';
import { enter } from '../../../lib/page.js';
import { db } from '../../../lib/db.js';
import { can } from '../../../lib/access.js';
import { money } from '../../../lib/action.js';
import { UUID } from '../../../lib/core.js';
import { entity, options } from '../../../lib/records.js';
import { getProduct, missing } from '../../../lib/products.js';
import { MAX_MB } from '../../../lib/photos.js';
import { canStore } from '../../../lib/storage.js';
import RecordForm from '../../r/[entity]/form.js';
import { hide, place, upload } from '../actions.js';
import UploadButton from '../upload-button.js';

export default async function Product({ params, searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!can(staff, 'products:read')) return <h1>No permission</h1>;
  const [p, choices, { error }] = await Promise.all([getProduct(db(), staff.id, id), options(db(), staff.id, 'variants'), searchParams]);
  const write = can(staff, 'products:write'), media = can(staff, 'media:write'), needs = missing(p);
  return <>
    <p><Link href="/products">← Products</Link></p>
    <h1>{p.name}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {needs.length > 0 && <p className="error">Not ready for the website. Add {needs.join(', ')}.</p>}
    {can(staff, 'cms:read') && <p>Changes reach the website only after you <Link href="/publish">publish</Link>.</p>}

    <h2>Photos</h2>
    {media && (canStore() ? <form action={upload.bind(null, p.id)}>
      <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple required aria-label="Photos" /><UploadButton />
      <small>JPG, PNG or WebP, up to {MAX_MB} MB each. Originals are kept safe.</small>
    </form> : <p>Photo upload is not configured: <code>BLOB_READ_WRITE_TOKEN</code> is missing.</p>)}
    <ul className="products">{p.photos.map(photo => {
      const main = photo.site_path === p.image, background = photo.site_path === p.image_scene;
      return <li key={photo.id}>
        <img src={`/photos/${photo.id}`} alt={p.name} loading="lazy" />
        <strong>{[main && 'Main photo', background && 'Background'].filter(Boolean).join(', ')}</strong>
        {write && !main && <form action={place.bind(null, p.id, 'main', photo.id)}><button>Use as main</button></form>}
        {write && <form action={place.bind(null, p.id, 'background', background ? '' : photo.id)}><button>{background ? 'Remove background' : 'Use as background'}</button></form>}
        {media && !main && !background && photo.site_path !== p.image_thumb && <form action={hide.bind(null, p.id, photo.id)}><button>Remove</button></form>}
        {photo.uploaded && can(staff, 'media:read') && <a href={`/photos/${photo.id}?original`}>Download original</a>}
      </li>;
    })}</ul>
    {!p.photos.length && <p>No photos yet.</p>}

    <h2>Variants and price</h2>
    <div className="scroll"><table>
      <thead><tr><th>SKU</th><th>Colour</th><th>Size</th><th>Price</th><th>Available</th></tr></thead>
      <tbody>{p.variants.map(v => <tr key={v.id}><td>{write ? <Link href={`/r/variants/${v.id}`}>{v.sku}</Link> : v.sku}</td><td>{v.color}</td><td>{v.size}</td><td>{v.price_paise ? money(v.price_paise) : 'On discussion'}</td><td>{v.available}</td></tr>)}</tbody>
    </table></div>
    {write && <details><summary>Add variant</summary><p>Enter price 0 for “Price on discussion”.</p><RecordForm page={entity('variants')} row={{ product_id: p.id }} choices={choices} /></details>}

    {write && <><h2>Details</h2><RecordForm page={entity('products')} row={p} choices={{}} /></>}
  </>;
}
