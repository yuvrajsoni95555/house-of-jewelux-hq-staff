import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('gold collection still renders when the store switch is absent',()=>{
 const products=JSON.parse(readFileSync('data/content.json','utf8')).products;
 const node=()=>({value:'',innerHTML:'',textContent:'',addEventListener(){},scrollIntoView(){}});
 const nodes=Object.fromEntries(['#store-title','#page-search','#page-sort','#tone','#kinds','#page-products','#result-count','#shop-collection'].map(k=>[k,node()]));
 const context={document:{body:{dataset:{page:'jewellery'}},querySelector:s=>nodes[s]||null},location:{search:'?store=gold',href:'http://localhost/jewellery.html?store=gold'},URLSearchParams,URL,products,escapeHtml:x=>String(x),money:n=>String(n),requestAnimationFrame:fn=>fn()};
 vm.createContext(context);vm.runInContext(readFileSync('store.js','utf8'),context);
 assert.equal(nodes['#store-title'].textContent,'Gold store');
 assert.match(nodes['#page-products'].innerHTML,/Rose-Tone Link Ring/);
 assert.doesNotMatch(nodes['#page-products'].innerHTML,/Radiant Stud Earrings/);
 assert.match(nodes['#result-count'].textContent,/pieces?/);
});

test('product SEO uses the product URL and omits invented offers',()=>{
 const product=JSON.parse(readFileSync('data/content.json','utf8')).products[0],appended=[];
 const wish={addEventListener(){},setAttribute(){}};
 const root={innerHTML:'',querySelector:s=>s==='#wish'?wish:null};
 const description={content:''};
 const document={body:{dataset:{page:'product'}},head:{append:x=>appended.push(x)},querySelector:s=>s==='#product-page'?root:s==='meta[name=description]'?description:null,createElement:()=>({})};
 const context={document,location:{search:'?id='+product.id,href:'https://example.test/store/product.html?id='+product.id},URLSearchParams,URL,products:[product],findProduct:id=>id===product.id?product:null,escapeHtml:x=>String(x),money:n=>String(n),rememberViewed(){},sizes:['One size'],telHref:'',wishlist:[],toggleWishlist(){}};
 vm.createContext(context);vm.runInContext(readFileSync('store.js','utf8'),context);
 const canonical=appended.find(x=>x.rel==='canonical'),schema=JSON.parse(appended.find(x=>x.type==='application/ld+json').textContent);
 assert.equal(canonical.href,'https://example.test/store/product.html?id='+product.id);
 assert.equal(schema.name,product.name);assert.equal(schema.offers,undefined);
});
