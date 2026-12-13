import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function setup() {
  const window = new EventTarget();
  const surface = Object.assign(new EventTarget(), {
    style:{}, classList:{add(){},remove(){}}, clientWidth:960,
    setPointerCapture(){}, closest(){return null;}
  });
  runInNewContext(readFileSync(new URL('../gestures.js', import.meta.url),'utf8'), {window});
  const steps = [];
  window.RivaneGestures(surface, dir => steps.push(dir));
  function pointer(type, clientX, clientY=0, pointerType='mouse') {
    surface.dispatchEvent(Object.assign(new Event(type), {
      pointerId:1, isPrimary:true, button:0, clientX, clientY, pointerType
    }));
  }
  function wheel(timeStamp, deltaX, deltaY=0, options={}) {
    const event = Object.assign(new Event('wheel',{cancelable:true}),{deltaX,deltaY,...options});
    Object.defineProperty(event,'timeStamp',{value:timeStamp});
    surface.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return {steps, pointer, wheel, surface};
}

test('one step per short or long drag, including rapid reversal and release-only movement',()=>{
  const {steps,pointer} = setup();
  for (const dx of [-24,-160,80]) {
    pointer('pointerdown',200);
    pointer('pointermove',200+dx);
    pointer('pointerup',200+2*dx);
  }
  pointer('pointerdown',200);
  pointer('pointerup',172);
  assert.deepEqual(steps,[1,1,-1,1]);
});

test('cancelled, vertical and interactive drags do not advance or block the next swipe',()=>{
  const {steps,pointer,surface} = setup();
  pointer('pointerdown',200);
  pointer('pointercancel',200);
  pointer('pointerup',80);
  pointer('pointerdown',200);
  pointer('pointerup',140,200);
  surface.closest=()=>true;
  pointer('pointerdown',200);
  pointer('pointerup',100);
  surface.closest=()=>null;
  pointer('pointerdown',200,0,'touch');
  pointer('pointerup',140,0,'touch');
  assert.deepEqual(steps,[1]);
});

test('momentum counts once and a renewed push or quick reversal still registers',()=>{
  const {steps,wheel} = setup();
  [8,12,18,31,45,40,20,14,10,4,3,2,1,2,8,24,35,30,20,12,6,4,2].forEach((x,i)=>wheel(16*i,x));
  assert.deepEqual(steps,[1,1]);
  wheel(370,-40);
  wheel(530,-45);
  assert.deepEqual(steps,[1,1,-1,-1]);
});

test('vertical scroll and zoom pass through, horizontal and shift-wheel work',()=>{
  const {steps,wheel} = setup();
  assert.equal(wheel(0,8,40),false);
  assert.equal(wheel(20,80,0,{ctrlKey:true}),false);
  assert.equal(wheel(40,0,3,{shiftKey:true,deltaMode:1}),true);
  for(let i=1;i<=35;i++) wheel(200+i*12,i);
  assert.deepEqual(steps,[1,1]);
});
