import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, cp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Runs the admin server against a temporary copy of the site so real content is never touched.
test('admin protects, validates and publishes site content',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'rivane-test-'));
 await cp(process.cwd(),dir,{recursive:true,filter:src=>!/[\\/](\.git|node_modules|test)([\\/]|$)/.test(src.slice(process.cwd().length))});
 const port=18677,base=`http://127.0.0.1:${port}`;
 const child=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),RIVANE_ADMIN_PASSWORD:'test-only-strong-password',RIVANE_SITE_ROOT:dir}});
 t.after(()=>child.kill());
 let ready=false;for(let i=0;i<50;i++){try{await fetch(base);ready=true;break;}catch{await delay(100);}}assert.ok(ready,'server started');
 const post=(url,body,headers={})=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',Origin:base,...headers},body:JSON.stringify(body)});

 assert.equal((await fetch(base+'/api/admin/content')).status,401);
 assert.equal((await post('/api/login',{password:'wrong'})).status,401);
 const login=await post('/api/login',{password:'test-only-strong-password'});assert.equal(login.status,200);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const content=await (await fetch(base+'/api/admin/content',{headers:{Cookie:cookie}})).json();
 const put=(body,origin=base)=>fetch(base+'/api/admin/content',{method:'PUT',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:JSON.stringify(body)});

 assert.equal((await put(content,'http://untrusted.example')).status,403);
 const bad=await put({...content,products:[{...content.products[0],name:'<script>x</script>'}]});
 assert.equal(bad.status,400);assert.match((await bad.json()).error,/cannot contain/);
 assert.equal((await put({...content,posts:[...content.posts,{...content.posts[0]}]})).status,400,'duplicate slug refused');
 assert.equal((await put({...content,products:[{...content.products[0],image:'../server.mjs'}]})).status,400,'image outside assets refused');

 const removeHero=structuredClone(content);removeHero.products=removeHero.products.filter(p=>p.id!=='radiant');
 assert.equal((await put(removeHero)).status,400,'protected hero product cannot be removed');
 const unpublishHero=structuredClone(content);unpublishHero.products.find(p=>p.id==='radiant').published=false;
 assert.equal((await put(unpublishHero)).status,400,'protected hero product cannot be unpublished');
 const invalidStock=structuredClone(content);invalidStock.products[0].stockQuantity=-1;
 assert.equal((await put(invalidStock)).status,400,'negative inventory is rejected');
 const duplicateSku=structuredClone(content);duplicateSku.products[0].sku='Same';duplicateSku.products[1].sku='same';
 assert.equal((await put(duplicateSku)).status,400,'duplicate SKU is rejected');
 const invalidClassification=structuredClone(content);invalidClassification.products[0].classification='precious';
 assert.equal((await put(invalidClassification)).status,400,'unrecognised classification is rejected');
 const next=structuredClone(content);
 next.products[0].sku='TEST-SKU';next.products[0].stockQuantity=0;next.products[0].metalType='Owner verified test value';
 next.settings.siteUrl='https://example.test';next.settings.email='hello@example.test';
 next.seo.pages.home.title='Test home title';
 next.posts.push({slug:'draft-post',title:'Draft',excerpt:'',author:'',date:'2026-12-01',tags:[],cover:'',body:'Hello',seoTitle:'',seoDescription:'',published:false});
 assert.equal((await put(next)).status,200);
 const site=await readFile(path.join(dir,'data','site.js'),'utf8');
 assert.match(site,/TEST-SKU/);assert.match(site,/Owner verified test value/);
 assert.match(site,/hello@example\.test/);assert.doesNotMatch(site,/draft-post/,'drafts stay private');
 assert.match(await readFile(path.join(dir,'index.html'),'utf8'),/<title>Test home title<\/title>/);
 const sitemap=await readFile(path.join(dir,'sitemap.xml'),'utf8');
 assert.match(sitemap,/https:\/\/example\.test\/blog-post\.html\?slug=jewellery-care/);assert.doesNotMatch(sitemap,/draft-post/);
 assert.match(sitemap,/https:\/\/example\.test\/jewellery\.html/);
 assert.doesNotMatch(sitemap,/example\.test\/shop\.html/,'redirect-only page is not indexed');

 const png=Buffer.from('89504e470d0a1a0a0000000d49484452','hex').toString('base64');
 const up=await post('/api/admin/upload',{data:png},{Cookie:cookie});assert.equal(up.status,200);
 assert.match((await up.json()).path,/^assets\/upload-[a-z0-9]+-[a-f0-9]{6}\.png$/);
 assert.equal((await post('/api/admin/upload',{data:Buffer.from('not an image').toString('base64')},{Cookie:cookie})).status,400);

 assert.equal((await fetch(base+'/server.mjs')).status,404);
 assert.equal((await fetch(base+'/data/content.json')).status,404);
 assert.equal((await fetch(base+'/data/site.js')).status,200);
 const out=await post('/api/logout',{},{Cookie:cookie});assert.equal(out.status,200);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await fetch(base+'/api/admin/content',{headers:{Cookie:'rivane_session=1.forged'}})).status,401);
 assert.equal((await fetch(base+'/api/site.js')).status,200);
});
