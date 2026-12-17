/* RIVANE admin: products, blog, SEO and settings. Talks to server.mjs; every save rewrites the site's public files. */
const view=document.querySelector('#view'),esc=v=>escapeHtml(v??'');
let content=null,images=[],tab='overview',editing=null;

async function request(url,options={}){
 const r=await fetch(url,{...options,headers:{'Content-Type':'application/json',...options.headers}});
 const data=await r.json().catch(()=>({}));
 if(r.status===401&&url!=='/api/login'){showLogin();throw new Error('Please sign in again');}
 if(!r.ok)throw new Error(data.error||'Request failed');return data;
}
function showLogin(){document.querySelector('#app').hidden=true;document.querySelector('#login').hidden=false;}
async function boot(){
 [content,images]=await Promise.all([request('/api/admin/content'),request('/api/admin/images')]);
 document.querySelector('#login').hidden=true;document.querySelector('#app').hidden=false;render();
}
/* Sends the whole document; the server validates it and republishes the site files. */
async function saveContent(next,message='Saved'){
 const button=view.querySelector('[data-save]');if(button)button.disabled=true;
 try{content=await request('/api/admin/content',{method:'PUT',body:JSON.stringify(next)});toast(`${message}. Live on the site within a minute.`);return true;}
 catch(err){showError(err.message);return false;}
 finally{if(button)button.disabled=false;}
}
function showError(msg){const el=view.querySelector('.form-error');if(el){el.textContent=msg;el.scrollIntoView({block:'nearest',behavior:'smooth'});}else toast(msg);}
const clone=()=>structuredClone(content);
const counter=(id,max)=>`<span class="count" data-count-for="${id}" data-max="${max}"></span>`;
const field=(label,name,value,{type='text',max,help='',attrs=''}={})=>`<label>${label}${max?counter(name,max):''}<input type="${type}" name="${name}" value="${esc(value)}" ${max?`maxlength="${max}"`:''} ${attrs}>${help?`<small>${help}</small>`:''}</label>`;
const area=(label,name,value,{max,rows=3,help=''}={})=>`<label>${label}${max?counter(name,max):''}<textarea name="${name}" rows="${rows}" ${max?`maxlength="${max}"`:''}>${esc(value)}</textarea>${help?`<small>${help}</small>`:''}</label>`;
const imagePicker=(label,name,value,{optional=false}={})=>`<div class="picker"><span class="picker-label">${label}${optional?' <em>(optional)</em>':''}</span><div class="picker-row"><img class="picker-preview" src="${esc(value)||'data:,'}" alt=""><div><input name="${name}" value="${esc(value)}" list="image-list" placeholder="assets/..."><label class="upload">Upload image<input type="file" accept="image/webp,image/png,image/jpeg" data-upload="${name}"></label></div></div></div>`;
const check=(label,name,on)=>`<label class="check"><input type="checkbox" name="${name}" ${on?'checked':''}> ${label}</label>`;
const snippet=(title,desc,url)=>`<div class="snippet" aria-label="Google preview"><span class="snippet-url">${esc(url)}</span><span class="snippet-title">${esc(title)||'Page title'}</span><span class="snippet-desc">${esc(desc)||'Add a description so search results show a summary.'}</span></div>`;
const siteBase=()=>content.settings.siteUrl||'your-site.com';

/* ---------- views ---------- */
function overview(){
 const pub=content.products.filter(p=>p.published).length,live=content.posts.filter(p=>p.published).length,s=content.settings;
 const todo=[[!!s.siteUrl,'Add your live site URL in SEO (needed for the sitemap)','seo'],[!!s.email,'Add a support email in Settings','settings'],[!!s.phone,'Add a contact phone in Settings','settings'],[content.posts.length>0,'Write your first blog post','blog'],[Object.values(content.seo.pages).every(p=>p.description),'Write a search description for every page','seo']];
 return `<header class="view-head"><div><p class="kicker">DASHBOARD</p><h1>Overview</h1></div></header>
 <div class="stats"><button type="button" data-tab="products"><strong>${pub}</strong><span>Products live</span><small>${content.products.length-pub} hidden</small></button><button type="button" data-tab="blog"><strong>${live}</strong><span>Posts published</span><small>${content.posts.length-live} drafts</small></button><button type="button" data-tab="seo"><strong>${Object.keys(content.seo.pages).length}</strong><span>Pages with SEO</span><small>${s.siteUrl?'Sitemap on':'Sitemap off'}</small></button></div>
 <section class="card"><h2>Setup checklist</h2><ul class="todo">${todo.map(([ok,text,t])=>`<li class="${ok?'done':''}"><span>${ok?'✓':'○'}</span>${ok?text:`<button type="button" class="link" data-tab="${t}">${text}</button>`}</li>`).join('')}</ul></section>
 <section class="card"><h2>How publishing works</h2><p>Press <strong>Save</strong> and your change is live on <a href="/" target="_blank">the website</a> within about a minute. Drafts and hidden products stay private.</p></section>`;
}
function list(items,cols,emptyText){
 if(!items.length)return `<p class="empty">${emptyText}</p>`;
 return `<div class="rows">${items.map(cols).join('')}</div>`;
}
function productsView(){
 if(editing!==null)return productForm(editing==='new'?{id:'',name:'',kind:'',color:'',price:0,description:'',image:'',flat:'',back:'',demo:false,published:false}:content.products.find(p=>p.id===editing));
 return `<header class="view-head"><div><p class="kicker">CATALOGUE</p><h1>Products</h1></div><button type="button" data-new="product">+ New product</button></header>
 ${list(content.products,p=>`<button type="button" class="row" data-edit="${p.id}"><img src="${esc(p.image)}" alt=""><span><strong>${esc(p.name)}</strong><small>${esc(p.color)} · ${esc(p.id)}</small></span><span>${p.price>0?money(p.price):'Price on discussion'}</span><span class="badge ${p.published?'on':''}">${p.published?'Live':'Hidden'}</span></button>`,'No products yet.')}`;
}
function productForm(p){
 const isNew=editing==='new',protectedHero=['radiant','duet','serpent','facet','weave','lion','canary'].includes(p.id);
 return `<header class="view-head"><div><p class="kicker"><button type="button" class="link" data-back>← Products</button></p><h1>${isNew?'New product':esc(p.name)}</h1></div>${isNew||protectedHero?'':`<button type="button" class="danger" data-delete="product">Delete</button>`}</header>
 <form class="editor" data-form="product"><p class="form-error" role="alert"></p>
 <div class="grid2">${field('Product name','name',p.name,{max:80,attrs:'required'})}${field('Product ID (used in the link)','id',p.id,{max:40,attrs:`required pattern="[a-z0-9-]+" ${isNew?'':'readonly'}`,help:isNew?'Lowercase letters, numbers and hyphens, e.g. rvn-006. Cannot be changed later.':'Fixed so existing links and bags keep working.'})}
 ${field('Category','kind',p.kind,{max:30})}${field('Metal tone','color',p.color,{max:30,attrs:'required'})}${field('Price (₹, 0 = on discussion)','price',p.price,{type:'number',attrs:'required min="0" step="1"'})}</div>
 ${area('Description','description',p.description,{max:600,rows:3})}
 <h2>Product details</h2><p>Leave unknown details blank. Stock is informational until a secure order system is connected.</p>
 <div class="grid2"><label>Collection<select name="collection"><option value="" ${!p.collection?'selected':''}>Unassigned</option><option value="men" ${p.collection==='men'?'selected':''}>Men’s</option><option value="women" ${p.collection==='women'?'selected':''}>Women’s</option></select></label>${field('SKU','sku',p.sku,{max:80})}<label>Jewellery classification<select name="classification"><option value="" ${!p.classification?'selected':''}>Not confirmed</option><option value="fine" ${p.classification==='fine'?'selected':''}>Fine jewellery</option><option value="fashion" ${p.classification==='fashion'?'selected':''}>Fashion jewellery</option></select></label>${field('Metal type (verified)','metalType',p.metalType,{max:100})}${field('Metal purity (verified)','metalPurity',p.metalPurity,{max:100})}${field('Gemstones (verified)','gemstone',p.gemstone,{max:200})}${field('Product weight','weight',p.weight,{max:80})}${field('Dimensions','dimensions',p.dimensions,{max:120})}${field('Available sizes','availableSizes',p.availableSizes,{max:200})}${field('Stock quantity (leave blank if unknown)','stockQuantity',p.stockQuantity,{type:'number',attrs:'min="0" max="1000000" step="1"'})}${field('Variants','variants',p.variants,{max:300})}${field('Delivery estimate','deliveryEstimate',p.deliveryEstimate,{max:200})}${field('Certification','certification',p.certification,{max:300})}</div>
 ${area('Care instructions','careInstructions',p.careInstructions,{max:600,rows:3})}${area('Warranty information','warranty',p.warranty,{max:300,rows:2})}
 <div class="grid3">${imagePicker('Main image','image',p.image)}${imagePicker('Bag thumbnail','flat',p.flat)}${imagePicker('Background scene','back',p.back,{optional:true})}</div>
 ${protectedHero?'<p>Linked to the protected hero; this product must remain published.</p>':''}
 <div class="checks">${check('Published (visible in the shop)','published',p.published)}${check('Mark as demo product','demo',p.demo)}</div>
 <div class="actions"><button data-save>Save product</button><button type="button" class="ghost" data-back>Cancel</button></div></form>`;
}
function blogView(){
 if(editing!==null)return postForm(editing==='new'?{slug:'',title:'',excerpt:'',author:'RIVANE Studio',date:new Date().toISOString().slice(0,10),tags:[],cover:'',body:'',seoTitle:'',seoDescription:'',published:false}:content.posts.find(p=>p.slug===editing));
 return `<header class="view-head"><div><p class="kicker">JOURNAL</p><h1>Blog</h1></div><button type="button" data-new="post">+ New post</button></header>
 ${list(content.posts,p=>`<button type="button" class="row" data-edit="${p.slug}"><img src="${esc(p.cover)||'data:,'}" alt=""><span><strong>${esc(p.title)}</strong><small>${formatDate(p.date)} · ${p.tags.map(esc).join(', ')||'No tags'}</small></span><span>${readingTime(p)} min</span><span class="badge ${p.published?'on':''}">${p.published?'Published':'Draft'}</span></button>`,'No posts yet. Write your first story.')}`;
}
function postForm(p){
 const isNew=editing==='new';
 return `<header class="view-head"><div><p class="kicker"><button type="button" class="link" data-back>← Blog</button></p><h1>${isNew?'New post':esc(p.title)}</h1></div><div class="head-actions">${isNew?'':`<a class="ghost-link" href="blog-post.html?slug=${esc(p.slug)}" target="_blank">View ↗</a><button type="button" class="danger" data-delete="post">Delete</button>`}</div></header>
 <form class="editor" data-form="post"><p class="form-error" role="alert"></p>
 ${field('Title','title',p.title,{max:120,attrs:'required'})}
 <div class="grid3">${field('URL slug','slug',p.slug,{max:80,attrs:`required pattern="[a-z0-9-]+" ${isNew?'data-autoslug':''}`,help:'blog-post.html?slug=…'})}${field('Date','date',p.date,{type:'date',attrs:'required'})}${field('Author','author',p.author,{max:60})}</div>
 ${field('Tags','tags',p.tags.join(', '),{help:'Separate with commas, e.g. Styling, Care'})}
 ${imagePicker('Cover image','cover',p.cover,{optional:true})}
 ${area('Excerpt (shown on cards and at the top of the post)','excerpt',p.excerpt,{max:300,rows:2})}
 <div class="writer"><div><label>Story<textarea name="body" rows="18" data-body>${esc(p.body)}</textarea></label><p class="format-help"><code>## Heading</code> <code>### Small heading</code> <code>- list item</code> <code>**bold**</code> <code>[link text](shop.html)</code> · blank line = new paragraph</p></div><div class="preview"><p class="kicker">PREVIEW</p><div class="post-body" data-preview></div></div></div>
 <fieldset><legend>Search engine (SEO)</legend><div class="grid2">${field('SEO title','seoTitle',p.seoTitle,{max:70,help:'Leave empty to use the post title'})}${area('SEO description','seoDescription',p.seoDescription,{max:170,rows:2,help:'Leave empty to use the excerpt'})}</div><div data-snippet></div></fieldset>
 <div class="checks">${check('Published (visible on the site)','published',p.published)}</div>
 <div class="actions"><button data-save>Save post</button><button type="button" class="ghost" data-back>Cancel</button></div></form>`;
}
const PAGE_LABELS={home:['Home page','index.html'],shop:['Shop','shop.html'],about:['Our story','about.html'],blog:['Journal','blog.html']};
function seoView(){
 const s=content.settings;
 return `<header class="view-head"><div><p class="kicker">SEARCH & SHARING</p><h1>SEO</h1></div></header>
 <form class="editor" data-form="seo"><p class="form-error" role="alert"></p>
 <section class="card"><h2>Site</h2>${field('Live site URL','siteUrl',s.siteUrl,{type:'url',max:200,help:'e.g. https://rivane.in or your GitHub Pages address. Turns on sitemap.xml for Google.'})}${imagePicker('Social share image (WhatsApp, Instagram, Facebook previews)','ogImage',s.ogImage,{optional:true})}</section>
 ${Object.entries(PAGE_LABELS).map(([k,[label,file]])=>`<section class="card"><h2>${label} <small>${file}</small></h2><div class="grid2">${field('Title','title_'+k,content.seo.pages[k].title,{max:70,attrs:'required'})}${area('Description','desc_'+k,content.seo.pages[k].description,{max:170,rows:2})}</div><div data-snippet="${k}"></div></section>`).join('')}
 <p class="muted">Product pages use the product name and description. Blog posts have their own SEO fields.</p>
 <div class="actions"><button data-save>Save SEO</button></div></form>`;
}
function settingsView(){
 const s=content.settings;
 return `<header class="view-head"><div><p class="kicker">STORE</p><h1>Settings</h1></div></header>
 <form class="editor" data-form="settings"><p class="form-error" role="alert"></p>
 <section class="card"><h2>Announcement bar</h2>${field('Text at the top of the home page','announcement',s.announcement,{max:120,help:'Leave empty to hide it.'})}</section>
 <section class="card"><h2>Contact</h2><div class="grid2">${field('Phone','phone',s.phone,{type:'tel',max:30,help:'Shown in the footer, contact and policy pages.'})}${field('Support email','email',s.email,{type:'email',max:120,help:'Leave empty to show “Email coming soon”.'})}</div></section>
 <div class="actions"><button data-save>Save settings</button></div></form>`;
}
const VIEWS={overview,products:productsView,blog:blogView,seo:seoView,settings:settingsView};
function render(){
 document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.toggleAttribute('aria-current',b.dataset.tab===tab));
 view.innerHTML=VIEWS[tab]()+`<datalist id="image-list">${images.map(i=>`<option value="${esc(i)}">`).join('')}</datalist>`;
 refreshLive();
}
function go(next,edit=null){tab=next;editing=edit;render();view.focus();scrollTo(0,0);}

/* ---------- live helpers: counters, previews, snippets ---------- */
function refreshLive(){
 view.querySelectorAll('[data-count-for]').forEach(c=>{const el=view.querySelector(`[name="${c.dataset.countFor}"]`);const n=el.value.length,max=+c.dataset.max;c.textContent=`${n}/${max}`;c.classList.toggle('warn',n>max*.9);});
 const body=view.querySelector('[data-body]');if(body)view.querySelector('[data-preview]').innerHTML=renderPostBody(body.value)||'<p class="muted">Start writing to see the preview.</p>';
 const f=view.querySelector('form[data-form="post"]');
 if(f){const v=n=>f.elements[n].value.trim();view.querySelector('[data-snippet]').innerHTML=snippet(v('seoTitle')||`${v('title')} | RIVANE Journal`,v('seoDescription')||v('excerpt'),`${siteBase()} › blog-post.html?slug=${v('slug')}`);}
 view.querySelectorAll('[data-snippet]:not(:empty), [data-snippet]').forEach(el=>{const k=el.dataset.snippet;if(!k)return;const sf=view.querySelector('form[data-form="seo"]');el.innerHTML=snippet(sf.elements['title_'+k].value,sf.elements['desc_'+k].value,`${siteBase()} › ${PAGE_LABELS[k][1]}`);});
 view.querySelectorAll('.picker').forEach(p=>{const v=p.querySelector('input[name]').value.trim();p.querySelector('.picker-preview').src=v||'data:,';});
}
const slugify=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80);
view.addEventListener('input',e=>{
 const f=e.target.form;
 if(f?.dataset.form==='post'&&e.target.name==='title'){const slug=f.elements.slug;if(slug.hasAttribute('data-autoslug'))slug.value=slugify(e.target.value);}
 if(e.target.name==='slug')e.target.removeAttribute('data-autoslug');
 refreshLive();
});
view.addEventListener('change',async e=>{
 const input=e.target.closest('[data-upload]');if(!input||!input.files[0])return;
 const file=input.files[0];if(file.size>3*1024*1024)return showError('Image must be under 3 MB. Export it as WebP or a smaller JPEG.');
 const data=await new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=bad;r.readAsDataURL(file);});
 try{const {path}=await request('/api/admin/upload',{method:'POST',body:JSON.stringify({data})});images=[...images,path];input.closest('form').elements[input.dataset.upload].value=path;view.querySelector('#image-list').insertAdjacentHTML('beforeend',`<option value="${esc(path)}">`);refreshLive();toast('Image uploaded');}
 catch(err){showError(err.message);}
 input.value='';
});

/* ---------- actions ---------- */
document.addEventListener('click',async e=>{
 const t=e.target.closest('[data-tab]');if(t){e.preventDefault();return go(t.dataset.tab);}
 if(e.target.closest('[data-back]'))return go(tab);
 const n=e.target.closest('[data-new]');if(n)return go(tab,'new');
 const ed=e.target.closest('[data-edit]');if(ed)return go(tab,ed.dataset.edit);
 const del=e.target.closest('[data-delete]');
 if(del){
  const label=tab==='products'?content.products.find(p=>p.id===editing).name:content.posts.find(p=>p.slug===editing).title;
  if(!confirm(`Delete “${label}”? This cannot be undone.`))return;
  const next=clone();if(tab==='products')next.products=next.products.filter(p=>p.id!==editing);else next.posts=next.posts.filter(p=>p.slug!==editing);
  if(await saveContent(next,'Deleted'))go(tab);
 }
});
view.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,v=n=>f.elements[n].value.trim(),on=n=>f.elements[n].checked,next=clone();
 const kind=f.dataset.form;let ok=false;
 if(kind==='product'){
  const p={id:v('id'),collection:v('collection'),name:v('name'),kind:v('kind'),color:v('color'),price:Number(v('price')),description:v('description'),image:v('image'),flat:v('flat'),back:v('back'),demo:on('demo'),published:on('published'),sku:v('sku'),classification:v('classification'),metalType:v('metalType'),metalPurity:v('metalPurity'),gemstone:v('gemstone'),weight:v('weight'),dimensions:v('dimensions'),availableSizes:v('availableSizes'),stockQuantity:v('stockQuantity')===''?null:Number(v('stockQuantity')),variants:v('variants'),careInstructions:v('careInstructions'),warranty:v('warranty'),deliveryEstimate:v('deliveryEstimate'),certification:v('certification')};
  if(editing==='new'&&next.products.some(x=>x.id===p.id))return showError('That product ID is already used.');
  const i=next.products.findIndex(x=>x.id===editing);i<0?next.products.push(p):next.products[i]=p;
  ok=await saveContent(next,'Product saved');if(ok)editing=p.id;
 }
 if(kind==='post'){
  const p={slug:v('slug'),title:v('title'),excerpt:v('excerpt'),author:v('author'),date:v('date'),tags:v('tags').split(',').map(s=>s.trim()).filter(Boolean),cover:v('cover'),body:f.elements.body.value,seoTitle:v('seoTitle'),seoDescription:v('seoDescription'),published:on('published')};
  if(p.slug!==editing&&next.posts.some(x=>x.slug===p.slug))return showError('That URL slug is already used by another post.');
  const i=next.posts.findIndex(x=>x.slug===editing);i<0?next.posts.push(p):next.posts[i]=p;
  ok=await saveContent(next,'Post saved');if(ok)editing=p.slug;
 }
 if(kind==='seo'){
  next.settings.siteUrl=v('siteUrl');next.settings.ogImage=v('ogImage');
  for(const k of Object.keys(PAGE_LABELS))next.seo.pages[k]={title:v('title_'+k),description:v('desc_'+k)};
  ok=await saveContent(next,'SEO saved');
 }
 if(kind==='settings'){Object.assign(next.settings,{announcement:v('announcement'),phone:v('phone'),email:v('email')});ok=await saveContent(next,'Settings saved');}
 if(ok)render();
});
document.querySelector('#login-form').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,msg=f.querySelector('.form-error')||f.appendChild(Object.assign(document.createElement('p'),{className:'form-error'}));
 try{await request('/api/login',{method:'POST',body:JSON.stringify({password:f.elements.password.value})});f.reset();msg.textContent='';await boot();}catch(err){msg.textContent=err.message;}
});
document.querySelector('#logout').addEventListener('click',async()=>{try{await request('/api/logout',{method:'POST',body:'{}'});}catch{}showLogin();});
boot().catch(()=>showLogin());
