// One horizontal intent per drag or trackpad stroke. Leave vertical scroll and pinch to the browser.
window.RivaneGestures = function bindGestures(surface, step, signal) {
  const on = (node, type, handler, options) =>
    node.addEventListener(type, handler, {...options, signal});
  surface.style.touchAction = 'pan-y pinch-zoom';
  surface.style.userSelect = 'none';
  on(surface, 'dragstart', e => {
    if (!e.target.closest('a,button')) e.preventDefault();
  });

  let down = null;
  function clear(e) {
    if (e && e.pointerId !== down?.id) return;
    down = null;
    surface.classList.remove('is-dragging');
  }
  on(surface, 'pointerdown', e => {
    if (!e.isPrimary) { clear(); return; }
    if (e.button !== 0 || e.target.closest('a,button,input,select,textarea')) return;
    down = {x:e.clientX, y:e.clientY, id:e.pointerId};
    surface.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') {
      surface.classList.add('is-dragging');
      if (surface.tabIndex >= 0) surface.focus({preventScroll:true});
    }
  });
  function drag(e) {
    if (down?.id !== e.pointerId || down.handled) return;
    const x = e.clientX-down.x, y = e.clientY-down.y;
    const threshold = e.pointerType === 'mouse' ? 20 : Math.min(36, surface.clientWidth*.09);
    if (Math.abs(x) < threshold || Math.abs(x) < Math.abs(y)*1.2) return;
    down.handled = true;
    step(x < 0 ? 1 : -1);
  }
  on(surface, 'pointermove', drag);
  on(surface, 'pointerup', e => { drag(e); clear(e); });
  on(surface, 'pointercancel', clear);
  on(surface, 'lostpointercapture', clear);
  on(window, 'blur', () => clear());

  // Ignore a decaying trackpad tail, but accept a fresh push before it stops.
  let last=-Infinity, distance=0, direction=0, fired=-Infinity, peak=0, trough=Infinity;
  on(surface,'wheel',e=>{
    if(e.ctrlKey || e.metaKey) return;
    const dx=e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if(!dx || (!e.shiftKey && Math.abs(dx)<=Math.abs(e.deltaY)*1.2)) return;
    if(e.cancelable) e.preventDefault();
    const pixels=Math.abs(dx)*(e.deltaMode===1?16:e.deltaMode===2?surface.clientWidth:1);
    if(pixels<1) return;
    const now=e.timeStamp, sign=Math.sign(dx), gap=now-last;
    last=now;
    if(direction) {
      const reverse=sign!==direction && pixels>=3;
      const renewed=trough<=peak*.55 && pixels>=Math.max(6,trough*1.8) && now-fired>=100;
      if(gap<115 && !reverse && !renewed) {
        if(pixels>peak) peak=trough=pixels;
        else trough=Math.min(trough,pixels);
        return;
      }
      direction=0;
      distance=0;
    }
    if(gap>=115 || Math.sign(distance)!==sign) distance=0;
    distance+=sign*pixels;
    if(Math.abs(distance)<30) return;
    direction=sign;
    fired=now;
    peak=trough=pixels;
    step(sign);
  },{passive:false});
};

// The clothing stories use page scroll as their source of truth. While a smooth
// scroll is in flight, step from its destination, not the last rendered frame.
window.RivaneStory = function bindStory(story, count, smooth) {
  const controller = new AbortController();
  const {signal} = controller;
  const stage = story.shadowRoot.querySelector('.gallery-stage');
  let pending;
  const reset = () => { pending = undefined; };
  window.addEventListener('scrollend', reset, {signal});
  window.addEventListener('wheel', e => {
    if (!e.defaultPrevented && e.deltaY) reset();
  }, {passive:true, signal});
  window.addEventListener('touchmove', e => {
    if (!e.composedPath().includes(stage)) reset();
  }, {passive:true, signal});
  window.RivaneGestures(stage, direction => {
    const rect = story.track.getBoundingClientRect();
    const stride = Math.max(1, rect.height-innerHeight)/(count-1);
    const current = Math.max(0, Math.min(count-1, Math.round(-rect.top/stride)));
    const from = pending && performance.now()-pending.at < 800 ? pending.index : current;
    const index = (from+direction+count)%count;
    const animate = smooth && !story.motion.matches && Math.abs(index-current) === 1;
    pending = {index, at:performance.now()};
    window.scrollTo({top:scrollY+rect.top+index*stride, behavior:animate?'smooth':'instant'});
  }, signal);
  return controller;
};
