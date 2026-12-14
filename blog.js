/* The RIVANE Journal: post cards, the journal list and single post pages. Needs catalog.js (posts, escapeHtml).
   Post bodies use a small safe format: blank line = new paragraph, "## " heading, "### " subheading,
   "- " list item, **bold**, [text](link). All other text is escaped, so no HTML can be injected. */
const formatDate=d=>new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
const readingTime=p=>Math.max(1,Math.round(String(p.body).split(/\s+/).length/200));
function inlineFormat(s){
 return escapeHtml(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,label,url)=>{
  if(/^[a-z][a-z0-9+.-]*:/i.test(url)&&!/^(https?|mailto|tel):/i.test(url))return label;
  return /^https?:/i.test(url)?`<a href="${url}" target="_blank" rel="noopener">${label}</a>`:`<a href="${url}">${label}</a>`;
 });
}
function renderPostBody(src){
 const out=[];let para=[],list=[];
 const flushPara=()=>{if(para.length){out.push(`<p>${para.map(inlineFormat).join(' ')}</p>`);para=[];}};
 const flushList=()=>{if(list.length){out.push(`<ul>${list.map(l=>`<li>${inlineFormat(l)}</li>`).join('')}</ul>`);list=[];}};
 for(const raw of String(src).split('\n')){
  const line=raw.trim();
  if(!line){flushPara();flushList();}
  else if(line.startsWith('### ')){flushPara();flushList();out.push(`<h3>${inlineFormat(line.slice(4))}</h3>`);}
  else if(line.startsWith('## ')){flushPara();flushList();out.push(`<h2>${inlineFormat(line.slice(3))}</h2>`);}
  else if(/^[-*] /.test(line)){flushPara();list.push(line.slice(2));}
  else{flushList();para.push(line);}
 }
 flushPara();flushList();return out.join('');
}
const postCard=p=>`<article class="post-card"><a href="blog-post.html?slug=${p.slug}"><div class="post-cover"><img src="${p.cover||'jewels/08-radiant-room.webp'}" alt="" loading="lazy" decoding="async"></div><p class="post-meta">${formatDate(p.date)} · ${readingTime(p)} min read${p.tags[0]?` · ${p.tags[0]}`:''}</p><h3>${p.title}</h3><p class="post-excerpt">${p.excerpt}</p><span class="text-link">Read the story ↗</span></a></article>`;

(()=>{
 if(typeof document==='undefined')return;
 const where=document.body.dataset.page,params=new URLSearchParams(location.search);
 const home=document.querySelector('#journal-grid');
 if(home){if(posts.length)home.innerHTML=posts.slice(0,3).map(postCard).join('');else home.closest('section').hidden=true;}

 if(where==='blog'){
  const tags=['All',...new Set(posts.flatMap(p=>p.tags))],bar=document.querySelector('#journal-tags'),grid=document.querySelector('#journal-list');
  let tag=tags.includes(params.get('tag'))?params.get('tag'):'All';
  const render=()=>{
   bar.innerHTML=tags.length>2?tags.map(t=>`<button type="button" class="filter${t===tag?' active':''}" aria-pressed="${t===tag}" data-tag="${t}">${t}</button>`).join(''):'';
   const list=posts.filter(p=>tag==='All'||p.tags.includes(tag));
   grid.innerHTML=list.length?list.map(postCard).join(''):'<div class="empty-state"><h3>New stories are on the way.</h3><p>Check back soon.</p></div>';
   const url=new URL(location.href);tag==='All'?url.searchParams.delete('tag'):url.searchParams.set('tag',tag);history.replaceState(null,'',url);
  };
  bar.addEventListener('click',e=>{const b=e.target.closest('[data-tag]');if(b){tag=b.dataset.tag;render();}});render();
 }

 if(where==='post'){
  const root=document.querySelector('#post'),p=posts.find(x=>x.slug===params.get('slug'));
  if(!p){root.innerHTML='<div class="page-intro"><h1>STORY NOT FOUND.</h1><a href="blog.html">Back to the journal ↗</a></div>';return;}
  const title=p.seoTitle||`${p.title} | RIVANE Journal`,description=p.seoDescription||p.excerpt;
  document.title=title;
  const meta=(sel,make,val)=>{let el=document.querySelector(sel);if(!el){el=document.createElement('meta');make(el);document.head.append(el);}el.setAttribute('content',val);};
  meta('meta[name=description]',el=>el.name='description',description);
  meta('meta[property="og:title"]',el=>el.setAttribute('property','og:title'),title);
  meta('meta[property="og:description"]',el=>el.setAttribute('property','og:description'),description);
  if(p.cover)meta('meta[property="og:image"]',el=>el.setAttribute('property','og:image'),new URL(p.cover,location.href).href);
  const ld=document.createElement('script');ld.type='application/ld+json';
  ld.textContent=JSON.stringify({'@context':'https://schema.org','@type':'BlogPosting',headline:p.title,description,datePublished:p.date,author:{'@type':'Organization',name:p.author||'RIVANE'},publisher:{'@type':'Organization',name:'RIVANE'},image:p.cover?new URL(p.cover,location.href).href:undefined,mainEntityOfPage:location.href}).replace(/</g,'\\u003c');
  document.head.append(ld);
  const more=posts.filter(x=>x.slug!==p.slug).slice(0,3);
  root.innerHTML=`<p class="eyebrow"><a href="blog.html">JOURNAL</a>${p.tags.map(t=>` / <a href="blog.html?tag=${encodeURIComponent(t)}">${t.toUpperCase()}</a>`).join('')}</p><h1>${p.title}</h1><p class="post-byline">${p.author?`${p.author} · `:''}${formatDate(p.date)} · ${readingTime(p)} min read</p>${p.cover?`<figure class="post-hero"><img src="${p.cover}" alt="" fetchpriority="high" decoding="async"></figure>`:''}<div class="post-layout"><article class="post-body">${p.excerpt?`<p class="post-lede">${p.excerpt}</p>`:''}${renderPostBody(p.body)}</article><aside class="post-aside"><p class="eyebrow">SHOP THE LOOK</p><p>Find the pieces from this story in the RIVANE collection.</p><a class="button button--dark" href="shop.html">Shop the collection <span>↗</span></a><button type="button" class="guide-link" id="post-share">Share this story ↗</button></aside></div>${more.length?`<section class="related"><h2 class="eyebrow">MORE FROM THE JOURNAL</h2><div class="journal-grid">${more.map(postCard).join('')}</div></section>`:''}`;
  document.querySelector('#post-share').addEventListener('click',async()=>{try{if(navigator.share)await navigator.share({title,url:location.href});else{await navigator.clipboard.writeText(location.href);toast('Link copied');}}catch(err){if(err.name!=='AbortError')toast('Could not share this link');}});
 }
})();
