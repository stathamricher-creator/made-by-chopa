// Touch-directed chapter navigation. Native document flow remains a complete fallback.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function spatialHandoff(position,index){
 const offset=index-position,d=Math.min(1,Math.abs(offset));
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 // A short optical handoff, not a vertical slide or a pair of overlapping text planes.
 const presence=1-smooth((d-.08)/.49),reveal=1-smooth((d-.02)/.50);
 return {offset,d,presence,reveal,depthScale:1+(.085*(offset<0?1:-1))*smooth(d/.65)};
}
export function gestureDestination(index,dy,velocity,height,count){
 const threshold=Math.min(100,Math.max(42,height*.13));
 const direction=Math.abs(dy)>=threshold?Math.sign(-dy):Math.abs(velocity)>.45&&Math.abs(dy)>18?Math.sign(-velocity):0;
 return clamp(index+direction,0,count-1);
}
export function mountStage(){
 const root=document.documentElement;
 const mode=new URLSearchParams(location.search).get('mode');
 if(mode!=='stage'){root.dataset.navigation=mode==='document'?'document':'continuous';return;}
 const main=document.querySelector('main'),panels=[...main.querySelectorAll(':scope > section[id]')];
 if(panels.length<2)return;
 const ids=panels.map(p=>p.id),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>motion.matches||root.dataset.motion==='paused';
 const footer=document.querySelector('footer');
 if(footer)panels.at(-1).append(footer);
 const controls=document.createElement('nav');controls.className='stage-controls';controls.setAttribute('aria-label','Переключение сцен');
 controls.innerHTML='<button type="button" class="stage-prev" aria-label="Предыдущая сцена">↑</button><span class="stage-counter" aria-live="polite"></span><button type="button" class="stage-next" aria-label="Следующая сцена">↓</button><a class="stage-linear" href="?mode=document" aria-label="Обычная версия сайта" title="Обычная версия сайта">Обычная версия</a>';
 document.body.append(controls);
 const prev=controls.querySelector('.stage-prev'),next=controls.querySelector('.stage-next'),counter=controls.querySelector('.stage-counter');
 const lookup=()=>Math.max(0,ids.indexOf(location.hash.slice(1)));
 let index=lookup(),position=index,target=index,raf=0,last=0,velocity=0,drag=null,wheelSum=0,wheelAt=0,wheelLock=0;
 const interactive=e=>!!e.target.closest('button,a,input,textarea,select,summary,label,[contenteditable],dialog,header,.stage-controls');
 const dialogOpen=()=>!!document.querySelector('dialog[open]');
 function publish(){
  root.dataset.scenePosition=position.toFixed(4);
  root.dataset.sceneChapter=String(index);
  root.dataset.sceneTravel=Math.abs(velocity).toFixed(3);
  root.style.setProperty('--stage-progress',(position/Math.max(1,panels.length-1)*100).toFixed(2)+'%');
  root.style.setProperty('--stage-travel',Math.min(1,Math.abs(velocity)/2.8).toFixed(3));
  const phase=position-Math.floor(position),flow=Math.sin(Math.PI*phase)**2;
  root.dataset.sceneFlow=flow.toFixed(4);root.style.setProperty('--world-flow',flow.toFixed(4));
  root.style.setProperty('--world-phase',(phase*100).toFixed(2)+'%');
  panels.forEach((p,i)=>{
   const shot=spatialHandoff(position,i),{offset,d:distance,presence,reveal}=shot;
   p.style.setProperty('--chapter-scale',shot.depthScale.toFixed(5));
   p.style.setProperty('--chapter-reveal',reveal.toFixed(4));
   p.style.setProperty('--chapter-sign',offset<0?'-1':'1');
   p.style.setProperty('--chapter-offset',offset.toFixed(4));
   p.style.setProperty('--chapter-distance',distance.toFixed(4));
   p.style.setProperty('--chapter-presence',presence.toFixed(4));
   const visible=Math.abs(offset)<.57;
   p.style.visibility=visible?'visible':'hidden';
   p.classList.toggle('chapter-active',i===index);
  });
  dispatchEvent(new Event('scene-navigation'));
 }
 function semantics(){
  panels.forEach((p,i)=>{p.inert=i!==index;p.setAttribute('aria-hidden',String(i!==index));if(i===index)p.querySelectorAll('.reveal').forEach(e=>e.classList.add('visible'))});
  document.querySelectorAll('#site-nav a[href^="#"]').forEach(a=>{if(a.hash==='#'+ids[index])a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  prev.disabled=index===0;next.disabled=index===panels.length-1;
  controls.querySelector('.stage-linear').href=location.pathname+'?mode=document#'+ids[index];
  counter.textContent=String(index+1).padStart(2,'0')+' / '+String(panels.length).padStart(2,'0');
 }
 function tick(ms){
  raf=0;if(document.hidden)return;
  const dt=last?Math.min(.06,(ms-last)/1000):.016;last=ms;
  if(reduced()){position=target;velocity=0}else{
   // Analytic critically damped spring, independent of frame rate. No overshoot.
   const old=position,delta=position-target,k=12,decay=Math.exp(-k*dt),b=velocity+k*delta;
   position=clamp(target+(delta+b*dt)*decay,0,panels.length-1);
   velocity=(velocity-k*b*dt)*decay;
   if(position===target||(old-target)*(position-target)<0){position=target;velocity=0}
   if(Math.abs(position-target)<.001&&Math.abs(velocity)<.025){position=target;velocity=0}
  }
  publish();
  if(position!==target)raf=requestAnimationFrame(tick);else last=0;
 }
 function animate(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
 function go(i,{historyMode='push',focus=false}={}){
  i=clamp(i,0,panels.length-1);const old=index;
  drag=null;target=i;index=i;if((target-position)*velocity<0)velocity=0;
  if(historyMode==='push'&&location.hash!=='#'+ids[i])history.pushState(null,'','#'+ids[i]);
  if(old!==i&&panels[old].contains(document.activeElement))document.activeElement.blur();
  semantics();
  if(focus){panels[i].tabIndex=-1;panels[i].focus({preventScroll:true})}
  animate();
 }
 function canScroll(panel,dy){
  return dy>0?panel.scrollTop+panel.clientHeight<panel.scrollHeight-3:panel.scrollTop>3;
 }
 root.dataset.navigation='stage';root.style.scrollBehavior='auto';history.scrollRestoration='manual';
 window.scrollTo(0,0);semantics();publish();
 controls.querySelector('.stage-linear').href=location.pathname+'?mode=document#'+ids[index];
 prev.onclick=()=>go(index-1,{focus:true});next.onclick=()=>go(index+1,{focus:true});
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const i=ids.indexOf(a.hash.slice(1));if(i<0)return;e.preventDefault();go(i,{focus:e.detail===0});
 },true);
 const restore=()=>{window.scrollTo(0,0);go(lookup(),{historyMode:'none'})};
 addEventListener('popstate',restore);addEventListener('hashchange',restore);
 addEventListener('wheel',e=>{
  if(dialogOpen()||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  if(!d)return;
  if(canScroll(panels[index],d))return;
  e.preventDefault();const now=performance.now();if(now<wheelLock)return;
  if(now-wheelAt>180||Math.sign(wheelSum)!==Math.sign(d))wheelSum=0;
  wheelAt=now;wheelSum+=d;
  if(Math.abs(wheelSum)>55){go(index+Math.sign(wheelSum));wheelSum=0;wheelLock=now+650}
 },{passive:false});
 addEventListener('touchstart',e=>{
  if(dialogOpen()||interactive(e)||e.touches.length!==1)return;
  const p=e.touches[0];drag={x:p.clientX,y:p.clientY,t:performance.now(),lastY:p.clientY,lastT:performance.now(),velocity:0,claimed:false,index};
 },{passive:true});
 addEventListener('touchmove',e=>{
  if(!drag||e.touches.length!==1||dialogOpen())return;
  const p=e.touches[0],dy=p.clientY-drag.y,dx=p.clientX-drag.x,now=performance.now();
  if(!drag.claimed){
   if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>12){drag=null;return}
   if(Math.abs(dy)<10)return;
   if(canScroll(panels[index],-dy)){drag=null;return}
   drag.claimed=true;drag.origin=position;if(raf)cancelAnimationFrame(raf);raf=0;last=0;velocity=0;
  }
  if(e.cancelable)e.preventDefault();
  drag.velocity=(p.clientY-drag.lastY)/Math.max(1,now-drag.lastT);
  drag.lastY=p.clientY;drag.lastT=now;
  position=clamp(drag.origin-dy/Math.max(1,innerHeight)*1.25,Math.max(0,drag.index-1),Math.min(panels.length-1,drag.index+1));velocity=clamp(-drag.velocity*1000/Math.max(1,innerHeight)*1.25,-3,3);target=position;publish();
 },{passive:false});
 addEventListener('touchend',e=>{
  if(!drag)return;const d=drag;drag=null;
  if(d.claimed){const p=e.changedTouches[0];go(gestureDestination(d.index,p.clientY-d.y,performance.now()-d.lastT<100?d.velocity:0,innerHeight,panels.length))}
 },{passive:true});
 addEventListener('touchcancel',()=>{if(drag){drag=null;go(index,{historyMode:'none'})}},{passive:true});
 addEventListener('keydown',e=>{
  if(dialogOpen()||interactive(e)||e.altKey||e.metaKey||e.ctrlKey)return;
  const d=['ArrowDown','PageDown','ArrowRight'].includes(e.key)?1:['ArrowUp','PageUp','ArrowLeft'].includes(e.key)?-1:0;
  if(d){e.preventDefault();if(canScroll(panels[index],d))panels[index].scrollBy({top:d*Math.min(300,innerHeight*.65),behavior:reduced()?'instant':'smooth'});else go(index+d,{focus:true})}
  if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?0:panels.length-1,{focus:true})}
 });
 addEventListener('resize',()=>{publish()},{passive:true});
 addEventListener('scene-motion-change',()=>{if(reduced()){position=target;velocity=0;publish()}animate()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=0;velocity=0;drag=null;target=index}else animate()});
}
if(typeof document!=='undefined')mountStage();
