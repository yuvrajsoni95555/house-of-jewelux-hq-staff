/* Shared navigation for secondary storefront pages; homepage uses equivalent drawers. Needs catalog.js. */
const header=document.querySelector('.page-header');
if(header){
 const here=location.pathname.split('/').pop()||'index.html',cur=f=>f===here?' aria-current="page"':'';
 const links=`<a href="jewellery.html"${cur('jewellery.html')}>Jewellery</a><a href="about.html"${cur('about.html')}>The RIVANE edit</a><a href="blog.html"${cur('blog.html')}>Journal</a>`;
 header.innerHTML=`<button class="shared-menu-button" type="button" aria-expanded="false" aria-controls="shared-mobile-nav" aria-label="Open menu">☰</button><a href="index.html" class="page-logo"><img src="assets/RIVANE-transparent.webp" alt="RIVANE home"></a><nav class="shared-nav" aria-label="Main navigation">${links}</nav><div class="shared-actions"><button type="button" id="shared-search-open" aria-label="Search products">⌕</button><button type="button" id="shared-wishlist-open" aria-label="View wishlist">♡ <span data-wishlist-count hidden>0</span></button><a href="account.html" class="account-link" aria-label="My account"${cur('account.html')}>Account</a><a href="cart.html" class="bag-link"${cur('cart.html')}>Bag <span data-count hidden>0</span></a></div><nav id="shared-mobile-nav" class="shared-mobile-nav" aria-label="Mobile navigation" hidden>${links}<a href="info.html?topic=contact">Contact</a></nav>`;
 const menu=header.querySelector('.shared-menu-button'),mobile=header.querySelector('#shared-mobile-nav');
 menu.addEventListener('click',()=>{mobile.hidden=!mobile.hidden;menu.setAttribute('aria-expanded',String(!mobile.hidden));});
 const dialog=document.createElement('dialog');dialog.className='shared-dialog';dialog.innerHTML='<button type="button" class="shared-dialog-close" aria-label="Close">×</button><div class="shared-dialog-content"></div>';document.body.append(dialog);
 dialog.querySelector('.shared-dialog-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 const content=dialog.querySelector('.shared-dialog-content');
 header.querySelector('#shared-search-open').addEventListener('click',()=>{
  content.innerHTML='<h2>Search the collection</h2><label for="shared-search">Piece name or metal tone</label><input id="shared-search" type="search" autocomplete="off" placeholder="Try “gold” or “ring”"><div class="shared-results" aria-live="polite"></div>';
  const input=content.querySelector('input'),results=content.querySelector('.shared-results');
  input.addEventListener('input',()=>{const q=input.value.trim().toLowerCase();const hits=products.filter(p=>(p.name+' '+p.color+' '+(p.kind||'')).toLowerCase().includes(q));results.innerHTML=!q?'':hits.length?hits.map(p=>`<a href="product.html?id=${p.id}">${p.name} <span>${p.color} · ${p.price>0?money(p.price):'Price on discussion'}</span></a>`).join('')+`<a href="jewellery.html?q=${encodeURIComponent(q)}">See all results ↗</a>`:'<p>No results found.</p>';});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&input.value.trim())location.href=`jewellery.html?q=${encodeURIComponent(input.value.trim())}`;});
  dialog.showModal();input.focus();
 });
 const renderWish=()=>{content.innerHTML='<h2>Saved pieces</h2><div class="shared-results">'+(wishlist.length?wishlist.map(findProduct).map(p=>`<p class="wish-row"><a href="product.html?id=${p.id}">${p.name}<span>${p.color} · ${p.price>0?money(p.price):'Price on discussion'}</span></a><button type="button" class="remove-button" data-unwish="${p.id}">Remove</button></p>`).join(''):'<p>No pieces saved yet.</p>')+'</div>';};
 content.addEventListener('click',e=>{const b=e.target.closest('[data-unwish]');if(b){toggleWishlist(b.dataset.unwish);renderWish();document.dispatchEvent(new Event('rivane:sync'));}});
 header.querySelector('#shared-wishlist-open').addEventListener('click',()=>{renderWish();dialog.showModal();});
 save();
}
