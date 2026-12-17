const $=s=>document.querySelector(s);
const menu=$('#menu-toggle'),nav=$('#site-nav'),motion=$('#motion-control');
const navMotion=$('.nav-motion'),locationLabel=$('.nav-location');
if(menu&&nav){
 const desktop=matchMedia('(min-width:701px)');
 const setMenu=open=>{
  if(nav.classList.contains('open')===open)return;
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.textContent=open?'×':'☰';
  menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  if(open)nav.scrollTop=0;
 };
 const close=()=>setMenu(false);
 menu.hidden=false;
 menu.addEventListener('click',()=>setMenu(!nav.classList.contains('open')));
 nav.addEventListener('click',e=>{if(e.target.closest('a'))close()});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('open')){close();menu.focus({preventScroll:true})}
 });
 const outside=e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))close()};
 document.addEventListener('pointerdown',outside);
 document.addEventListener('focusin',outside);
 desktop.addEventListener?.('change',close);
 const links=[...nav.querySelectorAll('a[href^="#"]')],progress=$('#header .reading-progress');
 let raf=0,current;
 function followLink(){
  const link=links.find(a=>a.hash===current);
  if(locationLabel)locationLabel.textContent=link?.classList.contains('pill')?'Контакты':link?.textContent||'';
  if(!desktop.matches)return;
  if(!link||link.classList.contains('pill')){nav.style.setProperty('--nav-on','0');return}
  nav.style.setProperty('--nav-x',link.offsetLeft+'px');
  nav.style.setProperty('--nav-width',link.offsetWidth+'px');
  nav.style.setProperty('--nav-on','1');
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(followLink).observe(nav);
 function update(){
  raf=0;
  if(document.documentElement.dataset.navigation==='stage')return;
  const maxScroll=document.documentElement.scrollHeight-innerHeight;
  const fraction=Math.min(1,Math.max(0,scrollY/Math.max(1,maxScroll)));
  let active='#home';
  for(const a of links){
   const section=$(a.hash);
   if(section&&section.getBoundingClientRect().top<=innerHeight*.42)active=a.hash;
  }
  progress?.style.setProperty('--read',fraction.toFixed(5));
  if(active===current)return;
  current=active;
  for(const a of links){
   if(a.hash===active)a.setAttribute('aria-current','location');
   else a.removeAttribute('aria-current');
  }
  followLink();
 }
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(update)};
 for(const event of ['scroll','resize','scene-layout-change'])addEventListener(event,schedule,{passive:true});
 update();
}
if(motion){
 motion.hidden=false;
 let paused=false;
 function apply(){
  document.documentElement.dataset.motion=paused?'paused':'auto';
  motion.setAttribute('aria-pressed',String(paused));
  motion.textContent=paused?'Возобновить графику':'Остановить графику';
  navMotion?.setAttribute('aria-checked',String(!paused));
  dispatchEvent(new Event('scene-motion-change'));
 }
 function toggle(){
  // The static cards and cinematic installations have different heights.
  // Keep the same point in the visible case or chapter under the reader.
  const native=document.documentElement.dataset.navigation==='continuous';
  const y=innerHeight*.45;
  const anchor=native&&[...document.querySelectorAll('#works [data-gallery],main>section,footer')]
   .filter(el=>{const r=el.getBoundingClientRect();return r.top<=y&&r.bottom>y})
   .at(-1);
  const old=anchor&&anchor.getBoundingClientRect();
  const bottom=native&&innerHeight+scrollY>=document.documentElement.scrollHeight-2;
  paused=!paused;apply();
  if(bottom)scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
  else if(old){
   const next=anchor.getBoundingClientRect();
   const shift=next.top+next.height*((y-old.top)/old.height)-y;
   if(Math.abs(shift)>1)scrollBy({top:shift,behavior:'instant'});
  }
 }
 motion.addEventListener('click',toggle);
 if(navMotion){navMotion.hidden=false;navMotion.addEventListener('click',toggle)}
 apply();
}
for(const link of document.querySelectorAll('.service-more a'))link.addEventListener('click',()=>{const detail=link.closest('details');if(detail)detail.open=false});

// Scroll-bound choreography; no perpetual animation loop after the garden stops.
const choreograph=()=>{
 const cards=[...document.querySelectorAll('.work .project')],finale=$('#contact');
 const mq=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 const reduced=()=>mq.matches||document.documentElement.dataset.motion==='paused';
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 let frame=0;const pointer=new Map();
 const layers=[...document.querySelectorAll('#works>.section-index, #works>.display,#works .project,#services .split-heading,#services>.reveal:last-child,#process>.section-index,#process>.display,#process .step,#contact .finale-copy,[data-motion-scene]')];
 const isNative=()=>document.documentElement.dataset.navigation==='continuous';
 if(isNative())for(const item of layers)item.dataset.layer='';
 const hero=$('#home'),root=document.documentElement,process=$('#process'),steps=[...document.querySelectorAll('#process .step')];
 const services=[...document.querySelectorAll('#services details.service-row')];
 const chapters=[...document.querySelectorAll('main>section:not(#home)')];
 const opticalTargets=[...document.querySelectorAll('.project,.step,.service-row summary')];
 let activeOptic=null,opticPoint=null;
 const finaleArt=$('.finale-art');
 const finaleObserver=typeof IntersectionObserver==='function'&&finaleArt?new IntersectionObserver(([entry])=>state(finaleArt,'finaleVisible',String(entry.isIntersecting)),{threshold:.05}):null;
 if(finaleObserver)finaleObserver.observe(finaleArt);

 const scenes=[...document.querySelectorAll('[data-motion-scene]')];
 const studioStages=[...document.querySelectorAll('.process-scene .build-layer')];
 const cardObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)entry.target.dataset.cardVisible=String(entry.isIntersecting)},{threshold:.01}):null;
 if(cardObserver)for(const card of cards)cardObserver.observe(card);
 // Avoid repeating identical writes and calculating immutable sibling positions each scroll frame.
 const lastValues=new WeakMap();
 function write(el,property,value){let cache=lastValues.get(el);if(!cache){cache=new Map();lastValues.set(el,cache)}if(cache.get(property)===value)return;cache.set(property,value);el.style.setProperty(property,value)}
 function state(el,key,value){if(el.dataset[key]!==value)el.dataset[key]=value}

 const sceneObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries){entry.target.dataset.sceneVisible=String(entry.isIntersecting);schedule()}},{rootMargin:'80px 0px'}):null;
 for(const scene of scenes){scene.dataset.sceneVisible=String(!sceneObserver);sceneObserver?.observe(scene);}
 for(const row of services){row.addEventListener('toggle',()=>{schedule();dispatchEvent(new Event('scene-layout-change'))});}
 const layerOffsets=new Map(layers.map(item=>[item,item.matches('.project,.step')?Math.min(3,[...item.parentElement.children].indexOf(item))*.045:item.matches('.motion-scene')?.045:item.matches('.display')?.02:0]));
 let geometry=new WeakMap(),heights=new WeakMap();function measuredHeight(el){if(!el)return 0;if(!heights.has(el))heights.set(el,el.offsetHeight);return heights.get(el)}function documentTop(el){if(geometry.has(el))return geometry.get(el);let y=0;for(let n=el;n;n=n.offsetParent)y+=n.offsetTop;geometry.set(el,y);return y}
 const invalidateGeometry=()=>{geometry=new WeakMap();heights=new WeakMap();schedule()};
 if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(invalidateGeometry);for(const section of document.querySelectorAll('main>section'))ro.observe(section)}
 function render(){
  frame=0;if(document.hidden)return;
  const h=innerHeight,still=reduced();
  if(isNative()){
   const yScroll=window.scrollY;
   const depart=still||!hero?0:ease(yScroll/Math.max(1,measuredHeight(hero)*.64));
   write(root,'--hero-depart',depart.toFixed(4));
   const retreat=still?0:ease(yScroll/Math.max(1,measuredHeight(hero)*.9||h));write(root,'--meadow-recede',retreat.toFixed(4));state(root,'meadowRecede',retreat.toFixed(4));
   // Reversible chapter optics follow native scroll, not a second render loop.
   for(const chapter of chapters){
    const y=documentTop(chapter)-yScroll,phase=still?1:ease((h*.94-y)/(h*.66));
    write(chapter,'--chapter-phase',phase.toFixed(4));state(chapter,'chapterPhase',phase.toFixed(4));write(chapter,'--handoff',(still?1:ease((h*.94-y)/(h*.48))).toFixed(4));
   }
   for(let i=0;i<services.length;i++){
    const row=services[i],y=documentTop(row)-yScroll,phase=still?1:ease((h*.97-y)/(h*.45));
    write(row,'--row-phase',phase.toFixed(4));state(row,'rowPhase',phase.toFixed(4));write(row,'--service-side',String(i%2?-1:1));
   }

   for(const item of layers){const y=documentTop(item)-yScroll;const stagger=layerOffsets.get(item)||0,servicePanel=item.matches('#services>.reveal:last-child'),open=still?1:servicePanel?ease((h*1.07-y)/(h*.23)):ease((h*(1.03-stagger)-y)/(h*.48));write(item,'--layer-open',open.toFixed(4));state(item,'layerOpen',open.toFixed(4));const shimmer=still?0:Math.sin(Math.PI*open)**2;write(item,'--arrival-light',shimmer.toFixed(4));}
  }
  if(isNative())for(const scene of scenes){const top=documentTop(scene)-window.scrollY,sceneHeight=measuredHeight(scene),phase=still?1:ease((h*.94-top)/Math.max(h*.58,sceneHeight*.92));write(scene,'--scene-phase',phase.toFixed(4));state(scene,'motionPhase',phase.toFixed(4));write(scene,'--assembly',ease((phase-.12)/.77).toFixed(4));if(scene.dataset.motionScene==='process'){for(let i=0;i<studioStages.length;i++){write(studioStages[i],'--studio-stage',(still?1:ease((phase-i*.13)/.57)).toFixed(4));}}}
  // The editorial slot drives a physical installation in the existing scene.
  // Choose only one installation; preserve native document and keyboard navigation.
  if(isNative()){
   let chosen=0,amount=0,processPhase=0;
   for(const scene of scenes){
    const top=documentTop(scene)-window.scrollY,bottom=top+measuredHeight(scene);
    const rise=still?0:ease((h*.94-top)/(h*.36))*ease((bottom-h*.12)/(h*.32));
    const chapter={services:2,process:3}[scene.dataset.motionScene]||0;
    if(chapter&&rise>amount){chosen=chapter;amount=rise;}
    if(chapter===3)processPhase=still?0:ease((h*.94-top)/Math.max(h*.58,measuredHeight(scene)*.82));
   }
   state(root,'worldBoardChapter',String(chosen));state(root,'worldBoardRise',amount.toFixed(3));state(root,'worldProcessPhase',processPhase.toFixed(3));
  }
  if(process&&steps.length){
   const stage=root.dataset.navigation==='stage',y=window.scrollY;
   const sectionTop=documentTop(process)-y,sectionHeight=measuredHeight(process);
   const overall=still||stage?1:ease((h*.90-sectionTop)/Math.max(h*.55,sectionHeight*.78));
   write(process,'--process-progress',overall.toFixed(4));state(process,'processProgress',overall.toFixed(4));
   for(let i=0;i<steps.length;i++){const step=steps[i],top=documentTop(step)-y,entry=ease((h*.94-top)/(h*.42)),draw=still||stage?1:Math.max(.06,ease((entry-i*.10)/.70));write(step,'--step-draw',draw.toFixed(4));state(step,'stepDraw',draw.toFixed(4));write(step,'--step-energy',(still?0:Math.sin(Math.PI*draw)**2).toFixed(4));write(step,'--studio-direction',String(i%2?-1:1));}
  }
  for(const card of cards){
   const top=isNative()?documentTop(card)-window.scrollY:card.getBoundingClientRect().top,stage=document.documentElement.dataset.navigation==='stage',chapter=Number(document.documentElement.dataset.scenePosition)||0,shot=still?1:stage?ease(1-Math.abs(1-chapter)*1.22):ease((h*.94-top)/(h*.49));
   write(card,'--shot',shot.toFixed(3));state(card,'caseShot',shot.toFixed(3));
   const p=still?null:pointer.get(card);
   write(card,'--tilt-x',p?(-p.y*4).toFixed(2)+'deg':'0deg');
   write(card,'--tilt-y',p?(p.x*5).toFixed(2)+'deg':'0deg');
   write(card,'--shine-x',p?(50+p.x*40).toFixed(1)+'%':'50%');
   write(card,'--shine-y',p?(50+p.y*40).toFixed(1)+'%':'35%');
  }
  if(activeOptic&&opticPoint&&!still){
   write(activeOptic,'--optic-x',Math.round(opticPoint.x)+'px');
   write(activeOptic,'--optic-y',Math.round(opticPoint.y)+'px');
   state(activeOptic,'opticActive','true');
  }
  if(finale){const top=isNative()?documentTop(finale)-window.scrollY:finale.getBoundingClientRect().top,v=still?1:document.documentElement.dataset.navigation==='stage'?ease(1-Math.abs(4-(Number(document.documentElement.dataset.scenePosition)||0))*1.18):ease((h*.92-top)/(h*.66));write(finale,'--finale',v.toFixed(3));state(finale,'finaleShot',v.toFixed(3));}
 }
 const schedule=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(render)};
 function clearOptic(target=activeOptic){if(target&&activeOptic===target){state(target,'opticActive','false');activeOptic=null;opticPoint=null}}
 function moveOptic(e){
  if(reduced()||(e.pointerType==='mouse'&&!fine.matches)||!isNative())return;
  const target=e.currentTarget;
  if(activeOptic!==target){clearOptic();activeOptic=target}
  const b=target.getBoundingClientRect();
  opticPoint={x:Math.max(0,Math.min(b.width,e.clientX-b.left)),y:Math.max(0,Math.min(b.height,e.clientY-b.top))};
  schedule();
 }
 for(const target of opticalTargets){
  for(const name of ['pointermove','pointerdown'])target.addEventListener(name,moveOptic,{passive:true});
  for(const name of ['pointerleave','pointercancel'])target.addEventListener(name,()=>clearOptic(target),{passive:true});
  target.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')clearOptic(target)},{passive:true});
 }

 for(const card of cards){
  card.addEventListener('pointermove',e=>{if(reduced()||(e.pointerType==='mouse'&&!fine.matches))return;const b=card.getBoundingClientRect();pointer.set(card,{x:clamp((e.clientX-b.left)/b.width)*2-1,y:clamp((e.clientY-b.top)/b.height)*2-1});schedule()},{passive:true});
  for(const type of ['pointerleave','pointerup','pointercancel'])card.addEventListener(type,()=>{pointer.delete(card);schedule()},{passive:true});
 }
 addEventListener('scroll',schedule,{passive:true,capture:true});addEventListener('scene-navigation',schedule);addEventListener('resize',invalidateGeometry,{passive:true});
 addEventListener('scene-motion-change',()=>{pointer.clear();clearOptic();schedule()});addEventListener('scene-layout-change',invalidateGeometry);
 mq.addEventListener?.('change',()=>{clearOptic();schedule()});fine.addEventListener?.('change',schedule);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;pointer.clear();clearOptic()}else schedule()});
 schedule();
};
choreograph();

// Local portfolio animation is independent of the garden render loop.
const wind=document.querySelector('.chopa-art');if(wind&&typeof IntersectionObserver==='function'){const observer=new IntersectionObserver(([entry])=>{wind.dataset.windVisible=String(entry.isIntersecting)},{threshold:.1});observer.observe(wind);const visibility=()=>{document.documentElement.dataset.pageHidden=String(document.hidden)};document.addEventListener('visibilitychange',visibility);visibility();}
