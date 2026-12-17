/* Home, shop and product pages. Needs data/site.js, catalog.js and header.js. */
(()=>{
const where=document.body.dataset.page,params=new URLSearchParams(location.search),e=escapeHtml;
const price=p=>p.price>0?money(p.price):'Price on discussion';
const art=p=>`<span class="art" data-kind="${e(p.kind||'')}"${p.back?` style="--room:url('${e(new URL(p.back,location.href).href)}')"`:''}><img src="${e(p.image)}" alt="${e(p.name)}" loading="lazy" decoding="async"></span>`;
const card=p=>`<article class="piece"><a href="product.html?id=${e(p.id)}">${art(p)}<h3>${e(p.name)}</h3><p>${e(p.kind||'Jewellery')} · ${e(p.color)}</p><p class="piece__price">${price(p)}</p></a></article>`;
const kinds=[...new Set(products.map(p=>p.kind).filter(Boolean))];

if(where==='home'){
 document.querySelector('#home-grid').innerHTML=products.slice(0,4).map(card).join('');
 document.querySelector('#home-cats').innerHTML=kinds.map(k=>{const p=products.find(x=>x.kind===k);return `<a href="jewellery.html?kind=${encodeURIComponent(k)}">${art(p)}<span>${e(k)}</span></a>`;}).join('');
}

if(where==='shop'||where==='jewellery'){
 // Stores group by the visible tone, not by certified metal. Rose tone sits in the gold store.
 const store=['silver','gold'].includes(params.get('store'))?params.get('store'):'';
 const collection=['men','women'].includes(params.get('collection'))?params.get('collection'):'';
 const stock=products.filter(p=>(!collection||p.collection===collection)&&(!store||(p.color==='Silver tone')===(store==='silver')));
 if(collection){const title=collection==='men'?'Men’s collection':'Women’s collection';document.title=title+' | RIVANE';document.querySelector('#store-title').textContent=title;}
 const kinds=[...new Set(stock.map(p=>p.kind).filter(Boolean))];
 if(store){const name=store==='silver'?'Silver store':'Gold store';document.title=name+' | RIVANE';document.querySelector('#store-title').textContent=name;
  document.querySelector(`.stores a[href$="${store}"]`)?.setAttribute('aria-current','page');}
 const search=document.querySelector('#page-search'),sort=document.querySelector('#page-sort'),tone=document.querySelector('#tone'),chips=document.querySelector('#kinds');
 let kind=kinds.includes(params.get('kind'))?params.get('kind'):'';
 tone.innerHTML=['',...new Set(stock.map(p=>p.color))].map(t=>`<option value="${e(t)}">${e(t||'All tones')}</option>`).join('');
 search.value=params.get('q')||'';
 const render=()=>{
  const q=search.value.trim().toLowerCase();
  const list=stock.filter(p=>(!kind||p.kind===kind)&&(!tone.value||p.color===tone.value)&&`${p.name} ${p.kind} ${p.color}`.toLowerCase().includes(q));
  if(sort.value==='name')list.sort((a,b)=>a.name.localeCompare(b.name));
  // unpriced pieces sort last in both price orders
  if(sort.value==='low')list.sort((a,b)=>(a.price||Infinity)-(b.price||Infinity));
  if(sort.value==='high')list.sort((a,b)=>b.price-a.price);
  chips.innerHTML=['',...kinds].map(k=>`<button type="button" data-kind="${e(k)}" aria-pressed="${k===kind}">${e(k||'All')}</button>`).join('');
  document.querySelector('#page-products').innerHTML=list.length?list.map(card).join(''):(collection==='women'&&!stock.length?'<p>No pieces in the women’s collection yet.</p>':'<p>No pieces match. Try another category or search.</p>');
  document.querySelector('#result-count').textContent=`${list.length} ${list.length===1?'piece':'pieces'}`;
 };
 chips.addEventListener('click',ev=>{const b=ev.target.closest('[data-kind]');if(b){kind=b.dataset.kind;render();}});
 [search,sort,tone].forEach(el=>el.addEventListener('input',render));
 render();
 if(where==='jewellery' && (store||collection||params.has('kind')||params.has('q'))) requestAnimationFrame(()=>document.querySelector('#shop-collection').scrollIntoView());
}

if(where==='product'){
 const root=document.querySelector('#product-page'),p=findProduct(params.get('id'));
 if(!p){root.innerHTML='<h1 class="title">Piece not found.</h1><a href="jewellery.html#shop-collection">Back to the collection</a>';return;}
 document.title=`${p.name} | RIVANE`;document.querySelector('meta[name=description]').content=p.description;rememberViewed(p.id);
 const canonicalUrl=new URL('product.html?id='+encodeURIComponent(p.id),location.href).href;
 let canonical=document.querySelector('link[rel=canonical]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=canonicalUrl;
 const schema=document.createElement('script');schema.type='application/ld+json';schema.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Product',name:p.name,description:p.description,image:new URL(p.image,location.href).href,url:canonicalUrl,brand:{'@type':'Brand',name:'RIVANE'}}).replace(/</g,'\\u003c');document.head.append(schema);
 const ring=p.kind==='Rings',sizeList=ring?sizes.slice(1):[sizes[0]];
 const specifications=[['SKU',p.sku],['Classification',p.classification==='fine'?'Fine jewellery':p.classification==='fashion'?'Fashion jewellery':''],['Metal',p.metalType],['Metal purity',p.metalPurity],['Gemstones',p.gemstone],['Weight',p.weight],['Dimensions',p.dimensions],['Sizes',p.availableSizes],['Variants',p.variants],['Certification',p.certification]].filter(([,value])=>value);
 const specs=specifications.length?`<dl>${specifications.map(([label,value])=>`<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>`:'<p>Metal, plating and stone details are confirmed on enquiry.</p>';
 const call=telHref?`<a class="btn btn--dark" href="${telHref}">Call to enquire</a>`:'<a class="btn btn--dark" href="info.html?topic=contact">Enquire</a>';
 const buy=p.price>0?`<label${ring?'':' hidden'}>Ring size <select id="size">${ring?'<option value="">Select</option>':''}${sizeList.map(s=>`<option>${s}</option>`).join('')}</select></label><button class="btn btn--dark" type="button" id="add">Add to bag</button><p id="size-error" role="alert"></p>`:call;
 root.innerHTML=`<p class="crumbs"><a href="jewellery.html#shop-collection">Shop</a> / ${e(p.name)}</p><div class="detail">${art(p)}<div><p class="kicker">${e(p.kind||'Jewellery')} · ${e(p.color)}</p><h1 class="title">${e(p.name)}</h1><p class="detail__price">${price(p)}</p><p>${e(p.description)}</p>${buy}<button type="button" class="btn btn--line" id="wish"></button><details><summary>Materials and sizing</summary>${specs}<p><a href="info.html?topic=size">Size guide</a></p></details><details><summary>Care</summary><p>${p.careInstructions?e(p.careInstructions):'Care information for this piece is available on enquiry.'} <a href="info.html?topic=care">Care guide</a></p></details><details><summary>Returns</summary><p>Unused pieces within 3 days of delivery. <a href="info.html?topic=returns">Full terms</a></p></details></div></div><h2>You may also like</h2><div class="grid">${products.filter(x=>x.id!==p.id).sort((a,b)=>(b.kind===p.kind)-(a.kind===p.kind)).slice(0,4).map(card).join('')}</div>`;
 const wish=root.querySelector('#wish'),label=()=>{const on=wishlist.includes(p.id);wish.textContent=on?'♥ Saved':'♡ Save';wish.setAttribute('aria-pressed',on);};
 wish.addEventListener('click',()=>{toggleWishlist(p.id);label();});label();
 root.querySelector('#add')?.addEventListener('click',()=>{const size=root.querySelector('#size').value,out=root.querySelector('#size-error');
  if(!size){out.textContent='Please select a ring size.';return;}
  out.innerHTML=addItem(p.id,size)?'Added. <a href="cart.html">View bag</a>':'Bag limit reached for this piece.';});
}
})();
