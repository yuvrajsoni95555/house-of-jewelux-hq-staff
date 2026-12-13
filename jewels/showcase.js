(()=>{
'use strict';
const base = new URL('.',document.currentScript.src || location.href);
const preview = window.RIVANE_PREVIEW;
const url = file => preview ? preview.assets[file] : new URL(file,base).href;
const number = i => String(i+1).padStart(2,'0');
// Each scene has independent transparent artwork, background and copy.
const collection = [
 ['08-radiant','RADIANT','Radiant Stud Earrings','Four polished prongs frame each radiant-cut stone. An open V-shaped setting reveals the facets from the side.','Earrings','Graphite'],
 ['11-duet','DUET','Duet Necklaces','Blue and green stones follow one curve. Clear stones trace the other in a silver-toned lattice.','Necklaces','Espresso'],
 ['09-serpent','SERPENT','Serpent Bracelet','Curved rows of clear stones meet a tapered tip on a rose-toned beaded band.','Bracelet','Petrol Blue'],
 ['10-facet','FACET','Facet Signet Ring','A rectangular stone sits across a wide gold-toned band. Seven small round stones frame it on each side.','Ring','Deep Plum'],
 ['02-rose-weave','WEAVE','Rose Weave Bracelet','Rose-toned bars weave through three rows of open, stepped links.','Bracelet','Ivory'],
 ['06-lion','LION','Lion Brooch','Ruby-red eyes, a pavé face and a sweeping gold-toned mane.','Brooch','Garnet'],
 ['07-canary','CANARY','Canary Cufflinks','Clear baguettes trace all eight sides of each canary-yellow centre stone.','Cufflinks','Midnight Blue']
].map(([src,word,name,desc,kind,tone])=>{
 const slug=src.slice(3);
 return {slug,word,name,desc,kind,tone,link:'jewellery.html?piece='+slug,src:url(src+'.webp'),room:url(src+'-room.webp')};
});
const N=collection.length, total=number(N-1);
// One foreground ensures that two cutouts or display words can never overlap.
function mountHero(hero, initial, listen, motion) {
 const get = selector => hero.querySelector(selector);
 const layer = get('.feature-layer'), art = get('.feature-art'), cursor = get('.drag-cursor');
 const label = get('.feature-label'), title = get('h2'), link = get('a');
 const room = get('.feature-room'), nextRoom = get('.feature-next');
 let current = initial, target = initial;
 function render(i) {
   const p = collection[i];
   layer.dataset.piece = p.slug;
   get('.feature-word').textContent = p.word;
   art.alt = p.name;
   art.src = p.src;
   label.textContent = 'The Rivane Edit / ' + number(i);
   title.textContent = p.name;
   get('.feature-body').textContent = p.desc;
   link.href = p.link;
   link.setAttribute('aria-label','Explore piece — ' + p.name);
   get('.feature-count').textContent = number(i) + ' / ' + total;
   get('.announcement').textContent = p.name + ', ' + (i+1) + ' of ' + N;
 }
 function backdrop(node,i) {
   node.style.backgroundImage = 'url("' + collection[i].room + '")';
   node.dataset.piece = collection[i].slug;
 }
 backdrop(room,initial);
 render(initial);
 // Warm the adjacent images while the current piece is on screen.
 const decoded = new Map();
 function prepare(i) {
   if (!decoded.has(i)) {
     const p = collection[i];
     const images = [p.src,p.room].map(src=>{
       const img = new Image();
       img.src = src;
       return img;
     });
     const ready = Promise.all(images.map(img=>img.decode())).then(()=>images,()=>{
       decoded.delete(i);
       return null;
     });
     decoded.set(i,ready);
   }
   return decoded.get(i);
 }
 const wrap = i => (i+N)%N;
 function warm(i) {
   const neighbours=[wrap(i-1),wrap(i+1)];
   for(const key of decoded.keys()){
     if(key!==i && !neighbours.includes(key) && !queue.some(item=>item.i===key)) decoded.delete(key);
   }
   neighbours.forEach(prepare);
 }
 const queue = [];
 warm(initial);
 const fade = (element,frames,duration) => motion.matches ? Promise.resolve() :
   element.animate(frames,{duration,easing:'cubic-bezier(.25,.65,.3,1)',fill:'backwards'}).finished;

 // Keep distinct gestures in order, even if one arrives during the fade.
 let moving = false;
 async function play() {
   if(moving) return;
   moving=true;
   try {
     while(queue.length && hero.isConnected) {
       const {i,dir}=queue.shift();
       if(i===current) continue;
       let timer;
       try {
         const ready=await Promise.race([prepare(i),new Promise(resolve=>{
           timer=setTimeout(()=>resolve(null),3000);
         })]);
         clearTimeout(timer);
         if(!hero.isConnected) return;
         if(!ready) {
           get('.announcement').textContent='Unable to load this piece. Please try again.';
           continue;
         }
         const duration=queue.length ? 230 : 350;
         backdrop(nextRoom,i);
         const background=fade(nextRoom,[{opacity:0},{opacity:1}],duration).then(()=>backdrop(room,i));
         await fade(layer,[{opacity:1,transform:'translateX(0)'},{opacity:0,transform:'translateX('+(-dir*18)+'px)'}],duration*.35);
         render(i);
         current=i;
         warm(i);
         const entry=fade(layer,[{opacity:0,transform:'translateX('+(dir*24)+'px)'},{opacity:1,transform:'translateX(0)'}],duration*.65);
         if(!preview && location.protocol!=='file:') history.replaceState(history.state,'','#'+collection[i].slug);
         await Promise.all([background,entry]);
       } catch(error) {
         clearTimeout(timer);
         get('.announcement').textContent='Unable to show this piece. Please try again.';
       }
     }
   } finally {
     moving=false;
     target=current;
   }
 }
 function show(i,dir) {
   if(i===target) return;
   target=i;
   prepare(i);
   queue.push({i,dir});
   play();
 }
 const step = dir => show(wrap(target+dir),dir);
 let down;
 listen(hero,'pointerdown',e=>{
   if(!e.isPrimary || e.button!==0 || e.target.closest('a,button')) return;
   down={x:e.clientX,y:e.clientY,id:e.pointerId};
   hero.setPointerCapture(e.pointerId);
   if(e.pointerType==='mouse') hero.focus({preventScroll:true});
 });
 function clearDrag(e) {
   if(down?.id===e.pointerId) down=null;
 }
 function drag(e) {
   if(down?.id!==e.pointerId) return;
   const x=e.clientX-down.x, y=e.clientY-down.y;
   const threshold=e.pointerType==='mouse'?24:Math.min(36,hero.clientWidth*.09);
   if(Math.abs(x)<threshold || Math.abs(x)<Math.abs(y)*1.2) return;
   down=null;
   step(x<0?1:-1);
 }
 listen(hero,'pointermove',drag);
 listen(hero,'pointerup',e=>{drag(e);clearDrag(e)});
 listen(hero,'lostpointercapture',clearDrag);
 listen(hero,'pointercancel',clearDrag);
 listen(window,'blur',()=>{down=null});
 listen(hero,'keydown',e=>{
   if(hero.getBoundingClientRect().bottom<=hero.clientHeight*.35 || e.altKey || e.ctrlKey || e.metaKey || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
   e.preventDefault();
   if(!e.repeat) step(e.key==='ArrowRight'?1:-1);
 });
 // Ignore a decaying trackpad tail, but accept a fresh push before it stops.
 let last=-Infinity, distance=0, direction=0, fired=-Infinity, peak=0, trough=Infinity;
 listen(hero,'wheel',e=>{
   if(e.ctrlKey || e.metaKey) return;
   const dx=e.deltaX || (e.shiftKey ? e.deltaY : 0);
   if(!dx || (!e.shiftKey && Math.abs(dx)<=Math.abs(e.deltaY)*1.2)) return;
   if(e.cancelable) e.preventDefault();
   const pixels=Math.abs(dx)*(e.deltaMode===1?16:e.deltaMode===2?hero.clientWidth:1);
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
   if(Math.abs(distance)<32) return;
   direction=sign;
   fired=now;
   peak=trough=pixels;
   step(sign);
 },{passive:false});
 const fine=matchMedia('(hover:hover) and (pointer:fine) and (min-width:701px)');
 const hideCursor=()=>hero.classList.remove('tracking');
 listen(hero,'pointermove',e=>{
   if(!fine.matches || e.pointerType!=='mouse' || e.target.closest('a,button')) return hideCursor();
   const r=hero.getBoundingClientRect();
   cursor.style.transform='translate3d('+(e.clientX-r.left)+'px,'+(e.clientY-r.top)+'px,0) translate(-50%,-50%)';
   hero.classList.add('tracking');
 });
 listen(fine,'change',hideCursor);
 listen(hero,'pointerleave',hideCursor);
 listen(hero,'pointercancel',hideCursor);
 listen(link,'pointerenter',hideCursor);
 return i=>show(i,i>current?1:-1);
}

class RivaneJewels extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'})}
 connectedCallback(){
   const root=this.shadowRoot;
   const style=preview?'<style>'+preview.css+'</style>':'<link rel="stylesheet" href="'+url('showcase.css?v=edit-7a')+'">';
   this.active=-1;this.frame=0;
   this.style.setProperty('--track-size', (100 + 112.5*(N-1))+'svh');
   this.motion=matchMedia('(prefers-reduced-motion: reduce)');
   this.banner=this.hasAttribute('banner');
   this.events=new AbortController();
   const listen=(node,type,fn,options={})=>node.addEventListener(type,fn,{...options,signal:this.events.signal});
   const find=q=>root.querySelector(q);
   this.find=find;
   const requested=new URLSearchParams(location.search).get('piece');
   const piece=collection.find(p=>p.slug===requested);
   const details=`
     <div class="detail-header"><span class="micro">RIVANE &nbsp; / &nbsp; A closer look</span>${piece ? `<a class="return micro" href="jewellery.html#${piece.slug}">← Back to the edit</a>` : '<button type="button" class="close" aria-label="Close details">×</button>'}</div>
     <div class="focus">
      <button class="zoom" type="button" aria-label="Zoom image" aria-pressed="false"><img alt=""></button>
      <div class="detail-copy">
       <p class="kicker"></p><h2 id="product-title"></h2><p class="body"></p>
       <div class="tools"><button type="button" data-surface="light">Ivory</button><button type="button" data-surface="dark">Black</button>${preview?'<button type="button" data-surface="original">Original photo</button>':''}</div>
       <p class="foot">Select the image to zoom in.</p>
       ${preview?'<p class="foot">AI-edited preview. Check the setting and link pattern against the original before listing.</p>':''}
      </div>
     </div>
   `;
   root.innerHTML=style+(piece ? `<section class="product-view" aria-labelledby="product-title">${details}</section>` : `
    <section class="feature" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Featured jewellery" aria-describedby="gestures">
     <p class="sr" id="gestures">Swipe, drag or use the left and right arrow keys to change pieces.</p>
     <div class="feature-room"></div><div class="feature-room feature-next"></div>
     <div class="feature-shade"></div>
     <div class="feature-layer">
      <div class="feature-word" aria-hidden="true"></div>
      <div class="feature-visual">
       <img class="feature-art" alt="" draggable="false" fetchpriority="high">
      </div>
      <div class="feature-copy">
       <p class="feature-label micro"></p>
       <h2></h2>
       <p class="feature-body"></p>
       <a class="explore micro" draggable="false">Explore piece <span class="arrow" aria-hidden="true">↗</span></a>
      </div>
     </div>
     <p class="feature-tag micro">Everyday.<br>Elevated.</p>
     <div class="feature-meta micro"><span class="gesture-tip">Drag to explore</span><span class="feature-count"></span></div>
     <div class="drag-cursor" aria-hidden="true">← DRAG →</div>
     <span class="sr announcement" aria-live="polite" aria-atomic="true"></span>
    </section>
    <section class="list" id="all" aria-labelledby="all-title">
     <p class="kicker">01 — ${total} &nbsp; / &nbsp; The full edit</p>
     <h2 class="list-title" id="all-title">The <i>collection.</i></h2>
     <div class="grid">${collection.map((p,i)=>`<button class="card" type="button" data-detail="${i}"><span class="thumb ${p.slug}"><img alt="" loading="lazy" src="${p.src}"></span><span class="card-name">${p.name}<span class="arrow" aria-hidden="true">↗</span></span><span class="index-label">No. ${number(i)} / ${p.kind}</span></button>`).join('')}</div>
     <button type="button" class="back">Back to top <span aria-hidden="true">↑</span></button>
    </section>
    <div class="track" role="region" aria-label="The RIVANE jewellery edit">
      <div class="stage">
       ${collection.map((p,i)=>`<section class="scene ${p.slug}" aria-label="${p.name}, piece ${i+1} of ${N}" style="opacity:${i?0:1}" ${i?'inert aria-hidden="true"':''}>
          <img class="room" alt="" draggable="false" src="${p.room}" fetchpriority="${i?'low':'high'}">
          <div class="wash"></div><div class="word" aria-hidden="true">${p.word}</div>
          <img class="piece" src="${p.src}" alt="${p.name}" draggable="false" fetchpriority="${i?'low':'high'}">
          <div class="count micro">${number(i)} <span>/ ${total}</span></div>
          <div class="copy">
           <p class="kicker">The Rivane Edit / ${number(i)}</p>
           <h2>${p.name}</h2>
           <p class="desc">${p.desc}</p>
           <button type="button" class="discover" data-detail="${i}" aria-label="Discover ${p.name}">Discover <span class="arrow" aria-hidden="true">↗</span></button>
          </div>
          <p class="side micro">${p.kind}<br>${p.tone} / ${number(i)}</p>
       </section>`).join('')}
       <nav aria-label="Choose a piece">${collection.map((p,i)=>`<button type="button" data-go="${i}" aria-label="Go to ${p.name}"></button>`).join('')}</nav>
       <button class="hint micro" data-step="1">Scroll to explore <span aria-hidden="true">↓</span></button>
      </div>
    </div>
    <dialog aria-labelledby="product-title">${details}</dialog>`);
   this.dialog=find('dialog');
   const zoom=find('.zoom');
   const surface=name=>{
     zoom.classList.remove('big');zoom.setAttribute('aria-pressed','false');
     zoom.classList.toggle('dark',name==='dark');zoom.style.removeProperty('--origin');
     const pic=find('.zoom img');
     pic.src=name==='original'?preview.refs[collection[this.index].slug]:collection[this.index].src;
     pic.alt=collection[this.index].name+(name==='original'?' — original photo':'');
     for(const b of root.querySelectorAll('[data-surface]'))b.setAttribute('aria-pressed',String(b.dataset.surface===name));
   };
   const populate=index=>{
    this.index=index;const p=collection[this.index];
    zoom.classList.toggle('duet',p.slug==='duet');
    find('.detail-copy .kicker').textContent=p.kind+' / '+number(this.index);
    find('#product-title').textContent=p.name;find('.body').textContent=p.desc;
    const original=find('[data-surface=original]');if(original)original.hidden=!preview.refs[p.slug];
    surface('light');
   };
   listen(root,'click',e=>{
    if(e.target===this.dialog){this.dialog.close();return}
    const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('back')){window.scrollTo({top:0,behavior:this.motion.matches?'instant':'smooth'});find('.feature').focus({preventScroll:true});return}
    if(b.hasAttribute('data-go'))return this.go(Number(b.dataset.go));
    if(b===this.hint){if(this.active===N-1)this.all();else this.go(this.active+1);return}
    if(b.classList.contains('close')){this.dialog.close();return}
    if(b===zoom){
      const rect=zoom.getBoundingClientRect();
      zoom.style.setProperty('--origin',e.detail?((e.clientX-rect.left)/rect.width*100)+'% '+((e.clientY-rect.top)/rect.height*100)+'%':'center');
      zoom.setAttribute('aria-pressed',String(zoom.classList.toggle('big')));return
    }
    if(b.dataset.surface){surface(b.dataset.surface);return}
    if(b.dataset.detail===undefined)return;
    populate(Number(b.dataset.detail));
    this.savedOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';this.dialog.showModal();this.dialog.scrollTop=0;
   });
   if(this.dialog) listen(this.dialog,'close',()=>{document.documentElement.style.overflow=this.savedOverflow||'';this.requestPaint()});
   listen(zoom,'pointermove',e=>{
    if(!zoom.classList.contains('big')||e.pointerType!=='mouse')return;
    const r=zoom.getBoundingClientRect();zoom.style.setProperty('--origin',((e.clientX-r.left)/r.width*100)+'% '+((e.clientY-r.top)/r.height*100)+'%');
   });
   if(piece){
     document.title=piece.name+' | RIVANE';
     populate(collection.indexOf(piece));
     return;
   }
   const hashIndex=()=>collection.findIndex(p=>p.slug===location.hash.slice(1)||(location.hash==='#cufflinks'&&p.kind==='Cufflinks'));
   const selectHero=mountHero(find('.feature'),Math.max(0,hashIndex()),listen,this.motion);
   this.track=find('.track');this.stage=find('.stage');
   listen(this.stage,'transitionend',e=>{
     if(e.propertyName==='opacity'&&e.target.matches('.scene')&&e.target.getAttribute('aria-hidden')==='true')e.target.style.visibility='hidden';
   });
   this.layers=[...root.querySelectorAll('.scene')].map(scene=>({scene,room:scene.querySelector('.room'),piece:scene.querySelector('.piece'),word:scene.querySelector('.word'),copy:scene.querySelector('.copy')}));
   this.buttons=[...root.querySelectorAll('[data-go]:not(.back)')];
   this.hint=find('.hint');
   let start=null;
   listen(this.stage,'pointerdown',e=>{if(!e.target.closest('button')&&e.isPrimary){start=[e.clientX,e.clientY];this.stage.setPointerCapture(e.pointerId)}});
   listen(this.stage,'pointercancel',()=>start=null);
   listen(this.stage,'pointerup',e=>{
     if(!start)return;
     const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
     if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.25)this.go(this.active+(dx<0?1:-1));
   });
   listen(window,'keydown',e=>{
    if(e.defaultPrevented||this.dialog.open||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    const r=this.stage.getBoundingClientRect();
    if(r.top>innerHeight*.4||r.bottom<innerHeight*.6)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.go(this.active+(e.key==='ArrowRight'?1:-1))}
   });
   this.header=document.querySelector('[data-rivane-header],.page-header');
   const size=()=>{this.bar=this.header?this.header.getBoundingClientRect().height:0;this.style.setProperty('--bar',this.bar+'px');this.requestPaint()};
   this.resize=new ResizeObserver(size);if(this.header)this.resize.observe(this.header);this.resize.observe(this.track);
   listen(window,'resize',size,{passive:true});listen(window,'scroll',()=>this.requestPaint(),{passive:true});
   listen(this.motion,'change',()=>this.requestPaint());size();this.paint();
   const openSection=()=>{
     if(location.hash==='#collection'){this.all();return}
     const i=hashIndex();
     if(i>=0){selectHero(i);window.scrollTo({top:0,behavior:'instant'})}
   };
   listen(window,'hashchange',openSection);
   if(location.hash){
     if(document.readyState==='complete')openSection();
     else listen(window,'load',openSection,{once:true});
   }
 }
 disconnectedCallback(){
   if(this.dialog?.open)document.documentElement.style.overflow=this.savedOverflow||'';
   this.events.abort();this.resize?.disconnect();cancelAnimationFrame(this.frame);cancelAnimationFrame(this.animation);
 }
 requestPaint(){
   if(this.frame)return;
   this.frame=requestAnimationFrame(()=>{this.frame=0;this.paint()});
 }
 all(){window.scrollTo({top:scrollY+this.find('.list').getBoundingClientRect().top-this.bar,behavior:this.motion.matches?'instant':'smooth'})}
 go(i,back=false){
   i=Math.max(0,Math.min(N-1,i));
   if(this.banner){
    if(back)window.scrollTo({top:0,behavior:'instant'});
    this.slide=i;this.paint();return;
   }
   const span=Math.max(1,this.track.getBoundingClientRect().height-this.stage.offsetHeight);
   const y=scrollY+this.track.getBoundingClientRect().top-this.bar+span*i/(N-1);
   window.scrollTo({top:Math.max(0,y),behavior:this.motion.matches||Math.abs(this.active-i)>1?'instant':'smooth'});
 }
 mode(banner){
   const was=this.active;this.banner=banner;this.slide=was;
   this.toggleAttribute('banner',banner);cancelAnimationFrame(this.animation);
   window.scrollTo({top:0,behavior:'instant'});
   if(!banner){this.active=-1;this.go(was)}
   this.paint();
 }
 paint(){
   const r=this.track.getBoundingClientRect(),span=Math.max(1,r.height-this.stage.offsetHeight);
   const pos=this.banner?(this.slide||0):Math.max(0,Math.min(N-1,(this.bar-r.top)/span*(N-1)));
   const active=Math.round(pos);
   const reduced=this.motion.matches;
   this.layers.forEach(({scene,room,piece,word,copy},i)=>{
    if(this.active!==active){
     const now=i===active,was=i===this.active;
     scene.style.zIndex=now?2:was?1:0;
     scene.style.visibility=now||(!reduced&&was)?'visible':'hidden';
     scene.style.transition=reduced||this.active<0?'none':now?'opacity 460ms cubic-bezier(.22,.55,.2,1)':'opacity 150ms linear 325ms';
     scene.style.opacity=now?1:0;
    }
    if(i===active||Math.abs(pos-i)<1){
     const d=reduced?0:pos-i;
     room.style.transform='scale(1.055) translateY('+(d*1.1)+'%)';
     piece.style.transform='translate3d(-50%,calc(-50% - '+(d*22)+'px),0) scale('+(1-Math.min(1,Math.abs(d))*.025)+')';
     word.style.transform='translate3d(-50%,calc(-50% + '+(d*12)+'px),0)';
     copy.style.transform='translateY('+(-d*12)+'px)';
    }
    if(this.active!==active){scene.inert=i!==active;scene.setAttribute('aria-hidden',String(i!==active));this.buttons[i].setAttribute('aria-current',String(i===active))}
   });
   if(this.active!==active){this.hint.firstChild.textContent=active===N-1?'All pieces ':active===0?'Scroll to explore ':'Next piece ';this.active=active}
 }
}
if(!customElements.get('rivane-jewels'))customElements.define('rivane-jewels',RivaneJewels);
})();
