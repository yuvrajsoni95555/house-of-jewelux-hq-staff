const base = new URL('.', import.meta.url);
// Names, descriptions and display words can be edited here.
const products = [
  {id:'green',word:'GREEN',name:'Green Trim Polo',description:'A classic polo in deep green, finished with crisp white trim.',note:'A STUDY IN<br>CONTRAST'},
  {id:'ribbed',word:'RIBBED',name:'Black Ribbed Polo',description:'A black ribbed polo with a cream collar and contrasting sleeve detail.',note:'A STUDY IN<br>LINE'},
  {id:'brown',word:'TEXTURE',name:'Brown Textured Polo',description:'A warm brown polo defined by its textured surface and simple form.',note:'A STUDY IN<br>TEXTURE'},
  {id:'cable',word:'CABLE',name:'Black Cable-Knit Zip Polo',description:'A black cable-knit polo with a short zip and a softly structured collar.',note:'A STUDY IN<br>STRUCTURE'},
  {id:'burgundy',word:'QUARTER',name:'Burgundy Quarter-Zip',description:'A burgundy quarter-zip sweatshirt with contrasting cream sleeves.',note:'A STUDY IN<br>COLOUR'}
];
const asset = path => new URL(path, base).href;
const number = n => String(n).padStart(2,'0');
class FashionShowcase extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.onScroll=this.onScroll.bind(this);this.onMotionChange=this.onMotionChange.bind(this);}
  connectedCallback(){
    const root=this.shadowRoot;
    root.innerHTML=`<link rel="stylesheet" href="${asset('showcase.css?v=20261211-2')}"><div class="collection" aria-label="Clothing collection"><div class="gallery-stage">${products.map((p,i)=>`<section class="scene" aria-label="${p.name}, piece ${i+1} of ${products.length}" ${i?'inert aria-hidden="true"':''} style="opacity:${i?0:1}"><div class="scene-bg" style="background-image:url('${asset(`assets/showcase-scene-${p.id}.webp`)}')"></div><div class="scene-index"><strong>${number(i+1)}</strong> <span>/ ${number(products.length)}</span></div><div class="big-type" aria-hidden="true">${p.word}</div><img class="hero-product" src="${asset(`assets/showcase-${p.id}-cutout.webp`)}" alt="Front view of ${p.name}"><div class="scene-copy"><p class="eyebrow">RIVANE / ${number(i+1)}</p><h2>${p.name}</h2><p class="description">${p.description}</p><button class="discover" type="button" data-product="${i}" aria-label="Discover ${p.name}">DISCOVER <span aria-hidden="true">↗</span></button></div><div class="scene-note" aria-hidden="true">${p.note}</div>${i===0?'<div class="scroll-hint" aria-hidden="true">SCROLL TO EXPLORE <span>↓</span></div>':''}</section>`).join('')}<nav class="progress" aria-label="Collection navigation">${products.map((item,j)=>`<button type="button" data-go="${j}" aria-label="Go to ${item.name}" ${j===0?'aria-current="true"':''}></button>`).join('')}</nav></div></div><dialog class="detail" aria-labelledby="detail-title"><div class="detail-shell"><div class="detail-top"><span>RIVANE / <span id="detail-number"></span></span><button class="close" aria-label="Close product details">CLOSE <span>×</span></button></div><div class="detail-heading"><div><p class="eyebrow">A CLOSER LOOK</p><h2 id="detail-title"></h2></div><p id="detail-description"></p></div><div id="detail-gallery" class="detail-gallery"></div><div class="detail-bottom"><span>RIVANE / 01</span><button class="close close-bottom">RETURN TO COLLECTION ↑</button></div></div></dialog>`;
    this.dialog=root.querySelector('dialog');this.track=root.querySelector('.collection');this.scenes=[...root.querySelectorAll('.scene')];this.layers=this.scenes.map(scene=>({background:scene.querySelector('.scene-bg'),product:scene.querySelector('.hero-product'),copy:scene.querySelector('.scene-copy'),type:scene.querySelector('.big-type')}));this.nav=[...root.querySelectorAll('[data-go]')];this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.gestures=window.RivaneStory(this,products.length,false);
    root.addEventListener('click',e=>{
      const button=e.target.closest('button');if(!button)return;
      if(button.dataset.go!==undefined){const top=this.track.getBoundingClientRect().top+window.scrollY;const span=Math.max(1,this.track.offsetHeight-window.innerHeight);window.scrollTo({top:top+span*Number(button.dataset.go)/(products.length-1),behavior:this.motion.matches?'auto':'smooth'});return;}
      if(button.classList.contains('close')){this.dialog.close();return;}
      if(button.dataset.product===undefined)return;
      const i=Number(button.dataset.product),p=products[i];this.returnFocus=button;
      root.querySelector('#detail-number').textContent=number(i+1);root.querySelector('#detail-title').textContent=p.name;root.querySelector('#detail-description').textContent=p.description;
      root.querySelector('#detail-gallery').innerHTML=['front','back','model'].map((view,j)=>`<figure><img src="${asset(`assets/showcase-${p.id}-${view}.webp`)}" alt="${p.name}, ${view==='model'?'worn by a model':view+' view'}" ${j?'loading="lazy"':''}><figcaption><span>${view==='model'?'ON THE MODEL':view.toUpperCase()+' VIEW'}</span><span>0${j+1} / 03</span></figcaption></figure>`).join('');
      this.dialog.showModal();this.previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
    });
    this.dialog.addEventListener('close',()=>{document.body.style.overflow=this.previousOverflow||'';this.returnFocus?.focus({preventScroll:true});});
    window.addEventListener('scroll',this.onScroll,{passive:true});window.addEventListener('resize',this.onScroll);this.motion.addEventListener('change',this.onMotionChange);this.onScroll();
  }
  disconnectedCallback(){this.gestures?.abort();window.removeEventListener('scroll',this.onScroll);window.removeEventListener('resize',this.onScroll);this.motion?.removeEventListener('change',this.onMotionChange);this.transitionAnimation?.cancel();}
  onMotionChange(){if(this.motion.matches)this.transitionAnimation?.cancel();this.onScroll();}
  setScene(active){
    this.scenes.forEach((scene,i)=>{
      scene.style.opacity=i===active?'1':'0';
      scene.style.transform='';scene.style.zIndex=i===active?'2':'1';
      scene.style.pointerEvents=i===active?'auto':'none';scene.inert=i!==active;
      scene.setAttribute('aria-hidden',i===active?'false':'true');
      const layer=this.layers[i];layer.background.style.transform='';layer.product.style.transform='';layer.copy.style.transform='';layer.type.style.transform='';
    });
    this.nav.forEach((button,i)=>{if(i===active)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');});
    this.activeScene=active;
  }
  async transitionToLatest(){
    if(this.transitioning)return;
    this.transitioning=true;
    while(this.isConnected&&this.activeScene!==this.desiredScene){
      if(this.motion.matches){this.setScene(this.desiredScene);break;}
      const outgoing=this.scenes[this.activeScene];
      this.transitionAnimation=outgoing.animate([{opacity:1},{opacity:0}],{duration:160,easing:'ease-in',fill:'forwards'});
      try{await this.transitionAnimation.finished;}catch{}
      if(!this.isConnected)break;
      const next=this.desiredScene;
      this.setScene(next);
      this.transitionAnimation.cancel();
      if(this.motion.matches)continue;
      const scene=this.scenes[next],layer=this.layers[next];
      this.transitionAnimation=scene.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-out'});
      layer.product.animate([{opacity:0,transform:'translate3d(-50%, -46%, 0) scale(.96)'},{opacity:1,transform:'translate3d(-50%, -50%, 0) scale(1)'}],{duration:620,easing:'cubic-bezier(.16,1,.3,1)'});
      layer.type.animate([{opacity:0,transform:'translate3d(-50%, -46%, 0)'},{opacity:1,transform:'translate3d(-50%, -50%, 0)'}],{duration:580,easing:'cubic-bezier(.16,1,.3,1)'});
      layer.copy.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:550,delay:70,easing:'cubic-bezier(.16,1,.3,1)'});
      try{await this.transitionAnimation.finished;}catch{}
    }
    this.transitionAnimation=null;this.transitioning=false;
  }
  onScroll(){if(this.ticking)return;this.ticking=true;requestAnimationFrame(()=>{
    const rect=this.track.getBoundingClientRect();const span=Math.max(1,rect.height-innerHeight);const position=Math.max(0,Math.min(products.length-1,(-rect.top/span)*(products.length-1)));const active=Math.round(position);
    this.desiredScene=active;
    if(this.activeScene===undefined)this.setScene(active);
    else if(this.activeScene!==active)this.transitionToLatest();
    this.ticking=false;
  });}
}
if(!customElements.get('fashion-showcase'))customElements.define('fashion-showcase',FashionShowcase);
