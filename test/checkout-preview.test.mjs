import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('checkout preview cannot create an order, persist personal details or clear the bag',()=>{
 const handlers={};
 const form={elements:{state:{innerHTML:''}},addEventListener:(name,fn)=>handlers[name]=fn};
 const summary={},status={},place={disabled:false};
 const nodes={'#checkout-form':form,'#checkout-summary':summary,'#checkout-status':status,'#place-order':place};
 let saves=0,writes=0;
 const cart=[{id:'radiant',size:'One size',quantity:1}];
 const context={document:{body:{dataset:{page:'checkout'}},querySelector:s=>nodes[s]||null,addEventListener(){}},location:{search:'',href:'checkout.html'},URLSearchParams,cart,findProduct:()=>({name:'Earrings',price:100}),money:n=>String(n),subtotal:()=>100,save:()=>saves++,localStorage:{setItem:()=>writes++},wishlist:[],products:[],sizes:[],MAX_QTY:10};
 vm.createContext(context);vm.runInContext(readFileSync('experience.js','utf8'),context);
 assert.equal(place.disabled,true);
 const before=saves;let prevented=false;handlers.submit({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);assert.equal(writes,0);assert.equal(saves,before);assert.equal(cart.length,1);
 assert.match(status.textContent,/No order has been placed/);assert.equal(context.location.href,'checkout.html');
});
