/* Shared catalogue, bag, wishlist and site settings for every page. */
/* Products, posts and settings come from data/site.js, which the admin panel generates. */
const site=window.RIVANE||{};
const products=Array.isArray(site.products)?site.products:[];
const posts=Array.isArray(site.posts)?site.posts:[];
const settings=site.settings||{};
const sizes=['One size','6','8','10','12','14','16','18','20','22'],MAX_QTY=10;
const findProduct=id=>products.find(p=>p.id===id);
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const productKind=p=>p.demo?'Demo product':p.kind||'Jewellery';
function readList(key){try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}
function writeList(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
const validLine=i=>i&&findProduct(i.id)&&sizes.includes(i.size)&&Number.isSafeInteger(i.quantity)&&i.quantity>0;
let cart=[],wishlist=[];
function loadStore(){cart=readList('rivane-cart').filter(validLine).map(i=>({...i,quantity:Math.min(i.quantity,MAX_QTY)}));wishlist=[...new Set(readList('rivane-wishlist').filter(id=>findProduct(id)))];}
loadStore();
const cartCount=()=>cart.reduce((n,i)=>n+i.quantity,0);
const subtotal=()=>cart.reduce((n,i)=>n+findProduct(i.id).price*i.quantity,0);
function save(){
 writeList('rivane-cart',cart);writeList('rivane-wishlist',wishlist);
 document.querySelectorAll('[data-count],[data-cart-count]').forEach(el=>{const n=cartCount();el.textContent=n;el.hidden=!n;});
 document.querySelectorAll('[data-wishlist-count]').forEach(el=>{el.textContent=wishlist.length;el.hidden=!wishlist.length;});
}
/* Returns false when the line is already at the per-item limit. */
function addItem(id,size,quantity=1){
 const product=findProduct(id);
 if(!product||!Number.isSafeInteger(product.price)||product.price<=0||!sizes.includes(size)||!Number.isSafeInteger(quantity)||quantity<1)return false;
 const line=cart.find(i=>i.id===id&&i.size===size);
 if(line){if(line.quantity>=MAX_QTY)return false;line.quantity=Math.min(MAX_QTY,line.quantity+quantity);}else cart.push({id,size,quantity:Math.min(MAX_QTY,quantity)});
 save();document.dispatchEvent(new CustomEvent('rivane:added',{detail:{id}}));return true;
}
function changeQuantity(id,size,change){
 const line=cart.find(i=>i.id===id&&i.size===size);if(!line)return;
 if(change==='remove')cart=cart.filter(i=>i!==line);else{line.quantity=Math.min(MAX_QTY,line.quantity+Number(change));if(line.quantity<1)cart=cart.filter(i=>i!==line);}
 save();
}
function toggleWishlist(id){if(!findProduct(id))return false;wishlist=wishlist.includes(id)?wishlist.filter(x=>x!==id):[...wishlist,id];save();return wishlist.includes(id);}
function toast(message){
 let el=document.querySelector('[data-toast]');
 if(!el){el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.dataset.toast='';document.body.append(el);}
 el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600);
}
function rememberViewed(id){writeList('rivane-viewed',[id,...readList('rivane-viewed').filter(x=>x!==id&&findProduct(x))].slice(0,6));}
const recentlyViewed=()=>readList('rivane-viewed').filter(id=>findProduct(id)).map(findProduct);
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Keep bag and wishlist in step when another tab changes them. */
window.addEventListener('storage',e=>{if(e.key==='rivane-cart'||e.key==='rivane-wishlist'){loadStore();save();document.dispatchEvent(new Event('rivane:sync'));}});
/* Contact details and announcement from the admin Settings tab. */
const telHref=settings.phone?'tel:'+settings.phone.replace(/[^+\d]/g,''):'';
function applySettings(){
 document.querySelectorAll('[data-site-contact]').forEach(el=>{el.innerHTML=(settings.phone?`<a href="${telHref}">${escapeHtml(settings.phone)}</a><br>`:'')+(settings.email?`<a href="mailto:${escapeHtml(settings.email)}">${escapeHtml(settings.email)}</a>`:'Email coming soon.');});
 document.querySelectorAll('[data-site-phone]').forEach(el=>{if(!settings.phone){el.hidden=true;return;}el.href=telHref;el.textContent=(el.dataset.prefix||'')+settings.phone;});
 document.querySelectorAll('[data-site-announcement]').forEach(el=>{el.textContent=settings.announcement||'';el.hidden=!settings.announcement;});
}
applySettings();
/* Page titles and descriptions from the admin SEO tab, so edits show without a redeploy. */
(()=>{if(typeof location==='undefined')return;const file=location.pathname.split('/').pop()||'index.html',key={'index.html':'home','shop.html':'shop','about.html':'about','blog.html':'blog'}[file],p=key&&site.seo?.[key];if(!p)return;document.title=p.title;document.querySelector('meta[name=description]')?.setAttribute('content',p.description);})();
