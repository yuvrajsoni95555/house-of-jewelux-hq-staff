import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load=(stored,withPrice=false)=>{
 const store=new Map(Object.entries(stored));
 const products=JSON.parse(readFileSync('data/content.json','utf8')).products;if(withPrice)products[0].price=1000;
 const ctx={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},document:{querySelectorAll:()=>[],dispatchEvent(){}},window:{addEventListener(){},RIVANE:{products,settings:{}}},CustomEvent:class{},Event:class{},Intl};
 vm.createContext(ctx);vm.runInContext(readFileSync('catalog.js','utf8')+';this.api={addItem,changeQuantity,toggleWishlist,subtotal,cartCount,get cart(){return cart},get wishlist(){return wishlist}}',ctx);
 return {api:ctx.api,store};
};

test('corrupt or stale storage is dropped instead of crashing',()=>{
 const {api}=load({'rivane-cart':'{not json','rivane-wishlist':'["radiant","gone","radiant"]'});
 assert.equal(api.cart.length,0);assert.deepEqual([...api.wishlist],['radiant']);
 const second=load({'rivane-cart':JSON.stringify([{id:'gone',size:'One size',quantity:1},{id:'duet',size:'S',quantity:1},{id:'duet',size:'8',quantity:99}])});
 assert.equal(second.api.cart.length,1);assert.equal(second.api.cart[0].quantity,10);
});

test('bag adds, caps, adjusts and totals',()=>{
 const {api,store}=load({},true);
 assert.equal(api.addItem('radiant','One size',2),true);
 assert.equal(api.addItem('radiant','XXL'),false);
 assert.equal(api.addItem('radiant','One size',20),true);
 assert.equal(api.cartCount(),10);assert.equal(api.addItem('radiant','One size'),false);
 api.changeQuantity('radiant','One size',-9);assert.equal(api.subtotal(),1000);
 api.changeQuantity('radiant','One size','remove');assert.equal(api.cartCount(),0);
 assert.equal(api.toggleWishlist('facet'),true);assert.equal(api.toggleWishlist('facet'),false);
 assert.equal(store.get('rivane-cart'),'[]');
});

test('unpriced items and invalid quantities cannot be added',()=>{const {api}=load({});assert.equal(api.addItem('radiant','One size'),false);const priced=load({},true).api;assert.equal(priced.addItem('radiant','One size',-1),false);assert.equal(priced.addItem('radiant','One size',1.5),false);assert.equal(priced.cartCount(),0);});
