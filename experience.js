/* Secondary pages: shop, product, bag, checkout and confirmation. Data and storage come from catalog.js. */
const page=document.body.dataset.page,params=new URLSearchParams(location.search);
const heart=p=>{const on=wishlist.includes(p.id);return `<button type="button" class="round-tool card-wish ${on?'active':''}" data-wish="${p.id}" aria-pressed="${on}" aria-label="${on?'Remove':'Save'} ${p.name} ${on?'from':'to'} wishlist">${on?'♥':'♡'}</button>`;};
const card=p=>`<article class="product-card"><a href="product.html?id=${p.id}" class="page-product-link"><div class="product-image photo-product"><img src="${p.image}" alt="Model wearing ${p.name}" loading="lazy" decoding="async"><img class="alternate" src="${p.flat}" alt="" loading="lazy" decoding="async"></div><div class="product-meta"><div><div class="product-name">${p.name}</div><div class="product-sub">${p.color} · ${productKind(p)}</div></div><div class="product-price">${money(p.price)}<small>Price to be confirmed</small></div></div></a>${heart(p)}</article>`;
let rerender=()=>{};
document.addEventListener('click',e=>{
 const w=e.target.closest('[data-wish]');if(!w)return;
 const saved=toggleWishlist(w.dataset.wish);toast(saved?'Saved to your wishlist':'Removed from wishlist');rerender();
});

if(page==='shop'){
 const colours=['all',...new Set(products.map(p=>p.color.toLowerCase()))];
 const filters=document.querySelector('.filters'),search=document.querySelector('#page-search'),sortSel=document.querySelector('#page-sort'),count=document.querySelector('#result-count');
 let colour=colours.includes(params.get('color'))?params.get('color'):'all';
 search.value=params.get('q')||'';
 filters.setAttribute('aria-label','Filter by colour');
 filters.innerHTML=colours.map(c=>`<button type="button" class="filter" data-fit="${c}">${c==='all'?'All pieces':c}</button>`).join('');
 rerender=()=>{
  const q=search.value.trim().toLowerCase();
  let items=products.filter(p=>(colour==='all'||p.color.toLowerCase()===colour)&&(p.name+' '+p.color).toLowerCase().includes(q));
  if(sortSel.value==='low')items.sort((a,b)=>a.price-b.price);if(sortSel.value==='high')items.sort((a,b)=>b.price-a.price);
  filters.querySelectorAll('button').forEach(b=>{const on=b.dataset.fit===colour;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
  document.querySelector('#page-products').innerHTML=items.length?items.map(card).join(''):'<div class="empty-state"><h3>No pieces found.</h3><p>Try another colour or search.</p></div>';
  count.textContent=`${items.length} ${items.length===1?'piece':'pieces'}`;
  const url=new URL(location.href);q?url.searchParams.set('q',q):url.searchParams.delete('q');colour!=='all'?url.searchParams.set('color',colour):url.searchParams.delete('color');history.replaceState(null,'',url);
 };
 filters.addEventListener('click',e=>{const b=e.target.closest('[data-fit]');if(!b)return;colour=b.dataset.fit;rerender();});
 search.addEventListener('input',rerender);sortSel.addEventListener('change',rerender);rerender();
}

if(page==='product'){
 const p=findProduct(params.get('id')),root=document.querySelector('#product-page');
 if(!p)root.innerHTML='<div class="page-intro"><h1>PIECE NOT FOUND.</h1><a href="shop.html">Return to the collection ↗</a></div>';
 else{
  document.title=p.name+' | RIVANE';rememberViewed(p.id);
  document.querySelector('meta[name=description]')?.setAttribute('content',`${p.name} in ${p.color} from RIVANE.`);
  root.innerHTML=`<p class="eyebrow"><a href="shop.html">SHOP</a> / ${p.name.toUpperCase()}</p><div class="detail-layout"><div class="product-gallery"><div class="gallery-frame"><img id="gallery-image" src="${p.image}" alt="Model wearing ${p.name}" fetchpriority="high" decoding="async"><button type="button" class="gallery-zoom" aria-label="Enlarge product image">⤢</button><span class="gallery-counter" aria-live="polite">1 / ${p.back?3:2}</span></div><div class="gallery-controls" role="group" aria-label="Product image views"><button type="button" data-image="model" aria-label="On model" aria-pressed="true"><img src="${p.image}" alt="" loading="lazy" decoding="async"></button><button type="button" data-image="flat" aria-label="Front view" aria-pressed="false"><img src="${p.flat}" alt="" loading="lazy" decoding="async"></button>${p.back?`<button type="button" data-image="back" aria-label="Back view" aria-pressed="false"><img src="${p.back}" alt="" loading="lazy" decoding="async"></button>`:''}</div><p class="gallery-hint">Swipe, use arrow keys or choose a view</p></div><div class="detail-copy"><p class="eyebrow">RIVANE / ${p.demo?'DEMO PRODUCT':'THE COLLECTION'}</p><h1>${p.name}.</h1><p class="detail-price">${money(p.price)} <small>Price to be confirmed</small></p><p>${p.description||''}</p><p class="eyebrow">COLOUR / ${p.color.toUpperCase()}</p><fieldset><legend>SELECT SIZE</legend><div class="size-row">${sizes.map(s=>`<label class="size-option"><input type="radio" name="size" value="${s}"><span>${s}</span></label>`).join('')}</div></fieldset><button type="button" class="guide-link" id="guide-open">Size guide ↗</button><div class="detail-qty"><span class="eyebrow">QUANTITY</span><div class="qty"><button type="button" data-step="-1" aria-label="Decrease quantity">−</button><output id="detail-qty" aria-live="polite">1</output><button type="button" data-step="1" aria-label="Increase quantity">+</button></div></div><p class="detail-error" id="size-error" role="status" aria-live="polite"></p><div class="detail-actions"><button type="button" id="detail-add" class="button button--dark button--full">ADD TO BAG <span>↗</span></button><span id="detail-wish"></span></div><button type="button" class="guide-link" id="detail-share">Share this piece ↗</button><p class="detail-note">Stock quantities and product details await confirmation. Payment is not yet connected.</p><div class="detail-links"><a href="info.html?topic=shipping">Shipping information ↗</a><a href="info.html?topic=returns">Returns within 3 days of delivery (unused pieces) ↗</a><a href="tel:+917850840931">Questions? Call +91 78508 40931 ↗</a></div></div></div><section class="related" aria-labelledby="related-title"><h2 id="related-title" class="eyebrow">YOU MAY ALSO LIKE</h2><div class="products-grid">${products.filter(x=>x.id!==p.id).slice(0,3).map(card).join('')}</div></section><dialog id="size-guide" class="info-dialog" aria-labelledby="guide-title"><h2 id="guide-title">Size guide</h2><p>Available sizes: L, XL and XXL. Measurements will be added when confirmed.</p><form method="dialog"><button class="button button--dark">Close</button></form></dialog><dialog id="zoom-dialog" class="image-dialog" aria-label="Enlarged product image"><button type="button" id="zoom-close" aria-label="Close enlarged image">×</button><img alt=""></dialog>`;
  const wishSlot=document.querySelector('#detail-wish');rerender=()=>{wishSlot.innerHTML=heart(p);document.querySelectorAll('.related .card-wish').forEach(b=>{const x=findProduct(b.dataset.wish);b.outerHTML=heart(x);});};rerender();
  const gallery=document.querySelector('#gallery-image'),buttons=[...document.querySelectorAll('[data-image]')],views=['model','flat',...(p.back?['back']:[])],frame=document.querySelector('.gallery-frame');
  function showImage(which){gallery.classList.remove('swap');void gallery.offsetWidth;gallery.classList.add('swap');gallery.src=which==='back'?p.back:which==='model'?p.image:p.flat;gallery.alt=which==='model'?`Model wearing ${p.name}`:which==='back'?`Back view of ${p.name}`:`Front view of ${p.name}`;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.image===which)));document.querySelector('.gallery-counter').textContent=`${views.indexOf(which)+1} / ${views.length}`;}
  const step=d=>{const cur=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true');showImage(views[(cur+d+views.length)%views.length]);};
  buttons.forEach(b=>b.addEventListener('click',()=>showImage(b.dataset.image)));
  document.querySelector('.gallery-controls').addEventListener('keydown',e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1);});
  window.RivaneGestures(frame,step);
  const guide=document.querySelector('#size-guide');document.querySelector('#guide-open').addEventListener('click',()=>guide.showModal());
  const zoom=document.querySelector('#zoom-dialog');document.querySelector('.gallery-zoom').addEventListener('click',()=>{const img=zoom.querySelector('img');img.src=gallery.src;img.alt=gallery.alt;zoom.showModal();});document.querySelector('#zoom-close').addEventListener('click',()=>zoom.close());
  let qty=1;const qtyOut=document.querySelector('#detail-qty');
  document.querySelector('.detail-qty').addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b)return;qty=Math.max(1,Math.min(MAX_QTY,qty+Number(b.dataset.step)));qtyOut.textContent=qty;});
  const error=document.querySelector('#size-error');
  document.querySelector('.size-row').addEventListener('change',()=>{error.textContent='';});
  document.querySelector('#detail-add').addEventListener('click',()=>{
   const selected=document.querySelector('input[name=size]:checked');
   if(!selected){error.textContent='Please select a size before adding to your bag.';document.querySelector('fieldset').classList.remove('shake');void error.offsetWidth;document.querySelector('fieldset').classList.add('shake');return;}
   if(!addItem(p.id,selected.value,qty)){error.textContent=`You can add up to ${MAX_QTY} of each size.`;return;}
   error.innerHTML='Added to your bag. <a href="cart.html">View bag ↗</a>';toast(`${p.name} (${selected.value}) added to your bag`);
  });
  document.querySelector('#detail-share').addEventListener('click',async()=>{
   const data={title:p.name+' | RIVANE',url:location.href};
   try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(location.href);toast('Link copied');}}catch(err){if(err.name!=='AbortError')toast('Could not share this link');}
  });
 }
}

function cartLines(){return cart.map(i=>{const p=findProduct(i.id);return `<article class="cart-line"><a href="product.html?id=${p.id}" class="cart-photo"><img src="${p.flat}" alt="${p.name}" loading="lazy"></a><div><h2>${p.name}</h2><p>${p.color} / ${i.size}</p><div class="qty"><button type="button" data-adjust="${p.id}|${i.size}|-1" aria-label="Decrease ${p.name} quantity">−</button><span>${i.quantity}</span><button type="button" data-adjust="${p.id}|${i.size}|1" aria-label="Increase ${p.name} quantity" ${i.quantity>=MAX_QTY?'disabled':''}>+</button></div></div><div>${money(p.price*i.quantity)}<br><small>Price to be confirmed</small><br><button type="button" class="remove-button" data-adjust="${p.id}|${i.size}|remove">Remove</button></div></article>`;}).join('');}
function renderCart(){
 const root=document.querySelector('#page-cart');if(!root)return;
 if(!cart.length){const seen=recentlyViewed().slice(0,3);root.innerHTML=`<div class="cart-empty"><p>Your bag is waiting.</p><a class="button button--dark" href="shop.html">Explore the collection ↗</a></div>${seen.length?`<section class="related"><h2 class="eyebrow">RECENTLY VIEWED</h2><div class="products-grid">${seen.map(card).join('')}</div></section>`:''}`;return;}
 root.innerHTML=`<div class="cart-layout"><div>${cartLines()}<a class="text-link" href="shop.html">Continue shopping ↗</a></div><aside class="cart-summary"><h2>Bag summary</h2><p><span>Items (${cartCount()})</span><strong>${money(subtotal())}</strong></p><p>Prices are not yet confirmed. Shipping and taxes will be provided when available.</p><a class="button button--dark button--full" href="checkout.html">Checkout <span>↗</span></a><small>Payment is not yet connected. Orders placed now are demo orders.</small><small><a href="info.html?topic=returns">3-day returns on unused pieces ↗</a></small></aside></div>`;
}
if(page==='cart')rerender=renderCart;
document.addEventListener('click',e=>{const b=e.target.closest('[data-adjust]');if(!b)return;const [id,size,change]=b.dataset.adjust.split('|');changeQuantity(id,size,change);renderCart();});

const STATES=['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];
if(page==='checkout'){
 const summary=document.querySelector('#checkout-summary'),form=document.querySelector('#checkout-form'),status=document.querySelector('#checkout-status'),place=document.querySelector('#place-order');
 form.elements.state.innerHTML='<option value="">Select state</option>'+STATES.map(s=>`<option>${s}</option>`).join('');
 const renderSummary=()=>{summary.innerHTML=cart.length?`<h2>Your bag</h2>${cart.map(i=>{const p=findProduct(i.id);return `<p>${p.name} · ${i.size} × ${i.quantity} <strong>${money(p.price*i.quantity)}</strong></p>`;}).join('')}<p>Items subtotal <strong>${money(subtotal())}</strong></p><p>Prices unconfirmed. Shipping and tax will be added when configured.</p>`:'<h2>Your bag is empty.</h2><a href="shop.html">Explore the collection ↗</a>';place.disabled=!cart.length;};
 renderSummary();document.addEventListener('rivane:sync',renderSummary);
 form.addEventListener('input',()=>{status.textContent='';});
 form.addEventListener('submit',e=>{
  e.preventDefault();if(!cart.length){status.textContent='Your bag is empty.';return;}
  const f=Object.fromEntries(new FormData(form));
  /* Demo order only: stored in this browser, no payment is taken. Replace with a server order + Razorpay before launch. */
  const order={id:'RVN-'+Date.now().toString(36).toUpperCase(),placedAt:new Date().toISOString(),items:cart.map(i=>({...i})),subtotal:subtotal(),name:f.fullName.trim(),city:f.city.trim(),state:f.state,pin:f.pin};
  try{localStorage.setItem('rivane-last-order',JSON.stringify(order));}catch{}
  cart=[];save();location.href='confirmation-preview.html';
 });
}
if(page==='confirmation'){
 let order=null;try{order=JSON.parse(localStorage.getItem('rivane-last-order')||'null');}catch{}
 const root=document.querySelector('#order-details');
 if(root&&order&&Array.isArray(order.items))root.innerHTML=`<div class="order-card"><p class="eyebrow">DEMO ORDER ${escapeHtml(order.id)}</p><p>Thank you, ${escapeHtml(order.name)}. Delivery to ${escapeHtml(order.city)}, ${escapeHtml(order.state)} ${escapeHtml(order.pin)}.</p>${order.items.filter(i=>findProduct(i.id)).map(i=>{const p=findProduct(i.id);return `<p class="order-line"><span>${p.name} · ${escapeHtml(i.size)} × ${Number(i.quantity)}</span><strong>${money(p.price*i.quantity)}</strong></p>`;}).join('')}<p class="order-line"><span>Items subtotal</span><strong>${money(Number(order.subtotal)||0)}</strong></p></div>`;
}
document.addEventListener('rivane:sync',()=>{rerender();renderCart();});
const footerYear=document.querySelector('#year');if(footerYear)footerYear.textContent=new Date().getFullYear();save();renderCart();
