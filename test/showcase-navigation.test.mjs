import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('the moved showcase sends its collection control to the jewellery collection',()=>{
 let Component;
 const location={href:'https://example.test/about.html'};
 const context={window:{},document:{currentScript:{src:'https://example.test/jewels/showcase.js'}},location,URL,HTMLElement:class{},customElements:{get(){return false},define(name,component){Component=component}}};
 vm.runInNewContext(readFileSync('jewels/showcase.js','utf8'),context);
 Component.prototype.all.call({hasAttribute:name=>name==='story-only'});
 assert.equal(location.href,'jewellery.html#collection');
});
