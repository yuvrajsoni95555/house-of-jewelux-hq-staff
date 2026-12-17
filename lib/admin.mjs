import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/* Admin logic shared by the local server (server.mjs, files on disk) and the Vercel function (api/handler.js, Blob storage).
   A store provides: loadContent, saveContent, imageExists, saveImage(name,bytes), listImages, readMedia(name), afterSave(content). */
/* ---------- validation ---------- */
export class Invalid extends Error{}
const fail=msg=>{throw new Invalid(msg);};
const obj=(v,name)=>v&&typeof v==='object'&&!Array.isArray(v)?v:fail(`${name} is missing`);
// Plain-text fields are rendered into the storefront's HTML, so markup characters are refused.
function text(v,name,max,{required=false}={}){
 if(v===undefined||v===null)v='';
 if(typeof v!=='string')fail(`${name} must be text`);
 v=v.trim();if(required&&!v)fail(`${name} is required`);
 if(v.length>max)fail(`${name} must be at most ${max} characters`);
 if(/[<>"]/.test(v))fail(`${name} cannot contain < > or " (use “curly quotes” instead)`);
 return v;
}
const IMAGE=/^(assets|jewels|media)\/[A-Za-z0-9_.-]+\.(webp|png|jpe?g)$/;
async function image(store,v,name,{required=false}={}){
 v=text(v,name,120,{required});if(!v)return '';
 if(!IMAGE.test(v))fail(`${name} must be an uploaded image or one inside assets/`);
 if(!await store.imageExists(v))fail(`${name}: ${v} was not found`);
 return v;
}
const bool=v=>v===true;
export async function validateContent(store,c){
 obj(c,'Content');
 const s=obj(c.settings,'Settings');
 const siteUrl=text(s.siteUrl,'Site URL',200);
 if(siteUrl&&!/^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(siteUrl))fail('Site URL must start with https://');
 const settings={siteUrl:siteUrl.replace(/\/+$/,''),announcement:text(s.announcement,'Announcement',120),phone:text(s.phone,'Phone',30),email:text(s.email,'Email',120),ogImage:await image(store,s.ogImage,'Social share image')};
 if(settings.phone&&!/^\+?[0-9 ()-]{7,20}$/.test(settings.phone))fail('Phone number looks invalid');
 if(settings.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email))fail('Email looks invalid');
 const seoIn=obj(obj(c.seo,'SEO').pages,'SEO pages'),pages={};
 for(const key of Object.keys(PAGE_FILES)){const p=seoIn[key]||{};pages[key]={title:text(p.title,`${key} page title`,70,{required:true}),description:text(p.description,`${key} page description`,170)};}
 if(!Array.isArray(c.products))fail('Products are missing');
 const ids=new Set(),skus=new Set(),products=[];
 for(const p of c.products){
  obj(p,'Product');
  const id=typeof p.id==='string'&&/^[a-z0-9-]{1,40}$/.test(p.id)?p.id:fail('Product ID must use a-z, 0-9 and hyphens');
  if(ids.has(id))fail(`Product ID ${id} is used twice`);ids.add(id);
  if(!Number.isSafeInteger(p.price)||p.price<0||p.price>1000000)fail(`${id}: price must be a whole number of rupees`);
  const stock=p.stockQuantity==null||p.stockQuantity===''?null:p.stockQuantity;
  if(stock!==null&&(!Number.isSafeInteger(stock)||stock<0||stock>1000000))fail(`${id}: stock quantity must be a non-negative whole number`);
  const sku=text(p.sku,`${id} SKU`,80);
  if(sku&&skus.has(sku.toLowerCase()))fail(`${id}: SKU is already used`);if(sku)skus.add(sku.toLowerCase());
  const classification=text(p.classification,`${id} classification`,20);
  if(!['','fine','fashion'].includes(classification))fail(`${id}: classification must be fine or fashion`);
  const collection=text(p.collection,`${id} collection`,20);
  if(!['','men','women'].includes(collection))fail(`${id}: invalid collection`);
  products.push({id,collection,name:text(p.name,`${id} name`,80,{required:true}),kind:text(p.kind,`${id} category`,30),color:text(p.color,`${id} colour`,30,{required:true}),price:p.price,description:text(p.description,`${id} description`,600),image:await image(store,p.image,`${id} main image`,{required:true}),flat:await image(store,p.flat,`${id} front image`,{required:true}),back:await image(store,p.back,`${id} back image`),demo:bool(p.demo),published:bool(p.published),sku,classification,metalType:text(p.metalType,`${id} metal`,100),metalPurity:text(p.metalPurity,`${id} metal purity`,100),gemstone:text(p.gemstone,`${id} gemstones`,200),weight:text(p.weight,`${id} weight`,80),dimensions:text(p.dimensions,`${id} dimensions`,120),availableSizes:text(p.availableSizes,`${id} sizes`,200),stockQuantity:stock,variants:text(p.variants,`${id} variants`,300),careInstructions:text(p.careInstructions,`${id} care`,600),warranty:text(p.warranty,`${id} warranty`,300),deliveryEstimate:text(p.deliveryEstimate,`${id} delivery`,200),certification:text(p.certification,`${id} certification`,300)});
 }
 if(!Array.isArray(c.posts))fail('Blog posts are missing');
 const slugs=new Set(),posts=[];
 for(const p of c.posts){
  obj(p,'Post');
  const slug=typeof p.slug==='string'&&/^[a-z0-9-]{1,80}$/.test(p.slug)?p.slug:fail('Post URL slug must use a-z, 0-9 and hyphens');
  if(slugs.has(slug))fail(`Post slug ${slug} is used twice`);slugs.add(slug);
  if(typeof p.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||Number.isNaN(Date.parse(p.date)))fail(`${slug}: date must be YYYY-MM-DD`);
  if(typeof p.body!=='string'||p.body.length>40000)fail(`${slug}: body must be text up to 40,000 characters`);
  const tags=Array.isArray(p.tags)?p.tags.slice(0,8).map(t=>text(t,`${slug} tag`,24)).filter(Boolean):[];
  posts.push({slug,title:text(p.title,`${slug} title`,120,{required:true}),excerpt:text(p.excerpt,`${slug} excerpt`,300),author:text(p.author,`${slug} author`,60),date:p.date,tags,cover:await image(store,p.cover,`${slug} cover image`),body:p.body.replace(/\r\n/g,'\n'),seoTitle:text(p.seoTitle,`${slug} SEO title`,70),seoDescription:text(p.seoDescription,`${slug} SEO description`,170),published:bool(p.published)});
 }
 posts.sort((a,b)=>b.date.localeCompare(a.date));
 return {settings,seo:{pages},products,posts};
}

// The fixed seven-slide showcase links to these products, so they must stay published.
export const PROTECTED_IDS=['radiant','duet','serpent','facet','weave','lion','canary'];
export const PAGE_FILES={home:'index.html',shop:'shop.html',about:'about.html',blog:'blog.html'};
export const attr=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

/* ---------- public files built from content ---------- */
export const publicData=c=>({settings:{announcement:c.settings.announcement,phone:c.settings.phone,email:c.settings.email},seo:c.seo.pages,products:c.products.filter(p=>p.published),posts:c.posts.filter(p=>p.published)});
// auth: Clerk publishable key (public by design) for customer accounts; absent locally.
export const siteJs=(c,auth)=>`/* Generated by the RIVANE admin. Edit content in /admin, not here. */\nwindow.RIVANE=${JSON.stringify({...publicData(c),...(auth?{auth}:{})}).replace(/</g,'\\u003c')};\n`;
export const robotsTxt=base=>`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin.html\n${base?`Sitemap: ${base}/sitemap.xml\n`:''}`;
export function sitemapXml(c,base){
 const pub=publicData(c),urls=['','jewellery.html','about.html','blog.html',...['shipping','returns','contact'].map(t=>`info.html?topic=${t}`),...pub.products.map(p=>`product.html?id=${p.id}`),...pub.posts.map(p=>`blog-post.html?slug=${p.slug}`)];
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`  <url><loc>${attr(`${base}/${u}`)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

/* ---------- uploads ---------- */
export const MAX_UPLOAD=3*1024*1024; // Vercel functions accept request bodies up to 4.5 MB; base64 adds a third.
const MAGIC=[['png',b=>b[0]===0x89&&b.toString('ascii',1,4)==='PNG'],['jpg',b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff],['webp',b=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP']];
export const MEDIA_TYPES={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
function readImage(body){
 if(typeof body.data!=='string')fail('No image received');
 const bytes=Buffer.from(body.data,'base64');
 if(!bytes.length||bytes.length>MAX_UPLOAD)fail('Image must be under 3 MB');
 const type=MAGIC.find(([,test])=>test(bytes));if(!type)fail('Only WebP, PNG or JPEG images are allowed');
 return {bytes,name:`upload-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}.${type[0]}`};
}

/* ---------- sessions: signed, expiring cookie, so it works across serverless instances ---------- */
const sign=(secret,exp)=>createHmac('sha256',secret).update(String(exp)).digest('hex');
const sessionToken=secret=>{const exp=Date.now()+8*3600000;return `${exp}.${sign(secret,exp)}`;};
function validSession(secret,token){
 const [exp,mac]=String(token||'').split('.');
 if(!mac||!(Number(exp)>Date.now()))return false;
 const good=Buffer.from(sign(secret,exp)),got=Buffer.from(mac);
 return good.length===got.length&&timingSafeEqual(good,got);
}
const digest=value=>createHash('sha256').update(value).digest();

/* ---------- HTTP ---------- */
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
const parseBody=(req,limit=32768)=>new Promise((resolve,reject)=>{let data='';req.on('data',chunk=>{data+=chunk;if(data.length>limit){reject(new Error('Body too large'));req.destroy();}});req.on('end',()=>{try{resolve(JSON.parse(data));}catch{reject(new Error('Invalid JSON'));}});req.on('error',reject);});
const cookie=(req,name)=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);

export function createAdmin({store,password,origin,auth}){
 const ready=typeof password==='string'&&password.length>=16; // public files keep working before the owner sets a password
 const secret=createHash('sha256').update('rivane-session:'+(ready?password:randomBytes(32).toString('hex'))).digest();
 let attempts=[]; // shortcut: per-instance login throttle; on serverless a strong password is the real defence.
 const siteBase=(c,req)=>c.settings.siteUrl||`${req.headers['x-forwarded-proto']||'http'}://${req.headers.host}`;
 return async function handle(req,res,route){try{
  const own=origin||`${req.headers['x-forwarded-proto']||'http'}://${req.headers.host}`,secure=own.startsWith('https:')?'; Secure':'';
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.headers.origin!==own)return json(res,403,{error:'Invalid origin'});
  // Public, generated files
  if(route==='site.js'||route==='robots.txt'||route==='sitemap.xml'){
   const c=await store.loadContent(),base=siteBase(c,req);
   const [type,body]=route==='site.js'?['text/javascript',siteJs(c,auth)]:route==='robots.txt'?['text/plain',robotsTxt(base)]:['application/xml',sitemapXml(c,base)];
   res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=60, stale-while-revalidate=600','X-Content-Type-Options':'nosniff'});return res.end(body);
  }
  if(route.startsWith('media/')){
   const name=route.slice(6),ext=name.split('.').pop();
   if(!/^upload-[a-z0-9]+-[a-f0-9]{6}\.(png|jpg|webp)$/.test(name))return json(res,404,{error:'Not found'});
   const bytes=await store.readMedia(name);if(!bytes)return json(res,404,{error:'Not found'});
   res.writeHead(200,{'Content-Type':MEDIA_TYPES[ext],'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'});return res.end(bytes);
  }
  if(route==='login'&&req.method==='POST'){
   if(!ready)return json(res,503,{error:'The admin password has not been set up yet.'});
   attempts=attempts.filter(t=>Date.now()-t<60000);if(attempts.length>=5)return json(res,429,{error:'Too many attempts. Try again in a minute.'});attempts.push(Date.now());
   const body=await parseBody(req);
   if(typeof body.password!=='string'||!timingSafeEqual(digest(body.password),digest(password)))return json(res,401,{error:'Wrong password'});
   attempts=[];res.setHeader('Set-Cookie',`rivane_session=${sessionToken(secret)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure}`);return json(res,200,{ok:true});
  }
  if(!validSession(secret,cookie(req,'rivane_session')))return json(res,401,{error:'Authentication required'});
  if(route==='logout'&&req.method==='POST'){res.setHeader('Set-Cookie',`rivane_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);return json(res,200,{ok:true});}
  if(route==='admin/content'&&req.method==='GET')return json(res,200,await store.loadContent());
  if(route==='admin/content'&&req.method==='PUT'){
   let content;try{content=await validateContent(store,await parseBody(req,2*1024*1024));}catch(e){if(e instanceof Invalid)return json(res,400,{error:e.message});throw e;}
   const existing=await store.loadContent();
   for(const id of PROTECTED_IDS){const was=existing.products.find(p=>p.id===id&&p.published);const next=content.products.find(p=>p.id===id&&p.published);if(was&&!next)return json(res,400,{error:`${id} is linked from the protected hero and must remain published.`});}
   await store.saveContent(content);await store.afterSave?.(content);return json(res,200,content);
  }
  if(route==='admin/upload'&&req.method==='POST'){
   try{const {name,bytes}=readImage(await parseBody(req,Math.ceil(MAX_UPLOAD*4/3)+1024));return json(res,200,{path:await store.saveImage(name,bytes)});}
   catch(e){if(e instanceof Invalid)return json(res,400,{error:e.message});throw e;}
  }
  if(route==='admin/images'&&req.method==='GET')return json(res,200,await store.listImages());
  return json(res,404,{error:'Not found'});
 }catch(e){if(!res.headersSent)json(res,e.message==='Body too large'?413:e.message==='Invalid JSON'?400:500,{error:e.message==='Body too large'?'Request too large':e.message==='Invalid JSON'?'Invalid request':'Server error'});if(!['Body too large','Invalid JSON'].includes(e.message))console.error(e);}};
}
