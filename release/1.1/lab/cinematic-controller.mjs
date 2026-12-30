import {gardenCamera} from './lunar-field.mjs?v=1100';
import {makeFlowerConstellation} from '../../1.0/lab/flower-constellation.mjs';
import {createCinematicField,directedCamera,livingCamera,meadowCamera,passage,meadowRail,worldFlow,meadowFlow,meadowTrace,meadowFlight,exhibitStoryboard,exhibitCamera,meadowServicePoints,project,groupField,groupBotanicalField,natureWave,natureGesture,studioChapter,studioLensWeight,atmosphereLens} from '../../1.0/lab/field-layout.mjs?v=0910';
import {createFlowerMesh} from '../../1.0/lab/botanical-mesh.mjs?v=0914';
import {createRenderer} from './field-renderer.mjs?v=1100';
export function scrollState(scroll,heroHeight,reduced=false){
 const h=Math.max(1,heroHeight||1),p=Math.max(0,Math.min(1,scroll/(h*.92))),smooth=p*p*(3-2*p);
 return {progress:reduced?0:p,opacity:1-.83*smooth};
}
// Reversible optical wipe: an elevated field briefly clears the lower viewport
// before a subdued landscape returns behind the gallery.
export function transitionShot(progress,still=false){
 const p=Math.max(0,Math.min(1,progress));
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const lift=smooth((p-.14)/.39)*(1-smooth((p-.57)/.43));
 return {lift:still?0:lift,opacity:1-.69*smooth(p)};
}
export function chapterIllumination(chapter){const n=Math.max(0,Math.min(4,chapter)),k=Math.min(3,Math.floor(n)),u=n-k,t=u*u*(3-2*u),levels=[1,.36,.25,.30,.48];return levels[k]+(levels[k+1]-levels[k])*t}
export function documentChapter(y,anchors,viewport=0){if(!anchors.length)return 0;for(let i=0;i<anchors.length-1;i++){if(y<anchors[i+1]){const end=anchors[i+1],start=viewport>0&&i>0?Math.max(anchors[i],end-viewport*1.05):anchors[i];return i+Math.max(0,Math.min(1,(y-start)/Math.max(1,end-start)))}}return anchors.length-1}
export function meadowLighting(chapter){const n=Math.max(0,Math.min(4,chapter)),k=Math.min(3,Math.floor(n)),u=n-k,t=u*u*(3-2*u),levels=[1,.79,.76,.76,.82];return levels[k]+(levels[k+1]-levels[k])*t}
export function mobileRenderProfile(tier){return [{scale:1.65,interval:31,economy:true},{scale:1.85,interval:15,economy:true},{scale:2.05,interval:0,economy:false}][Math.max(0,Math.min(2,tier|0))]}
export function renderTier(tier,p95,goodWindows=0){return p95>38?Math.max(0,tier-1):p95<(tier===0?36:19)&&goodWindows>=3?Math.min(2,tier+1):tier}
// Retain the Retina floor. Require two slow windows before backing off
// from the highest tier and three fast windows before restoring it.
export function phoneTier(tier,p95,good,slow){
 if(p95>38&&slow<2)return tier;
 return Math.max(1,renderTier(tier,p95,good));
}
export function readingInterval(phone,idle,restMs){
 return phone&&idle&&restMs>2000?32:0;
}
// Preserve full-rate camera handoffs, the opening shot and every gesture.
// A stationary mouse keeps its light, but need not keep a 120 Hz loop busy.
export function settledInterval(phone,reading,hero,restMs){
 if(reading&&restMs>3500)return 32;
 if(hero&&restMs>8000)return phone?32:22;
 return readingInterval(phone,reading,restMs);
}
export function accumulatePaintTime(pending,dt){return Math.min(.10,Math.max(0,pending)+Math.max(0,dt));}
// The document view stops painting below the opening section. Keep its
// easing symmetric when returning to the top, even on a slow renderer.
// Continuous flight retains its bounded simulation step in both directions.
export function followSeconds(rawMs,navigation){
 const limit=(navigation==='continuous'||navigation==='stage') ? .06 : .5;
 return Math.min(limit,Math.max(0,rawMs*.001));
}
export function qualityStep(current,p95){return p95>32?Math.max(.7,current-.15):p95<18?Math.min(1,current+.1):current}
// A chapter change first lowers the outgoing installation into the shared
// terrain. Only then can the incoming installation rise at the same anchors.
export function boardHandoff(current,requested,amount,dt,still=false,maxChapter=4){
 if(still)return {chapter:0,rise:0};
 const goal=Math.max(0,Math.min(1,amount)),n=Math.max(0,Math.min(maxChapter,Math.round(requested)||0));
 let {chapter,rise}=current;
 if(chapter!==n&&rise<=.005){chapter=n;rise=0;}
 const target=chapter===n?goal:0,step=Math.max(0,Math.min(.1,dt))* (target>rise?3.2:5.0);
 rise=target>rise?Math.min(target,rise+step):Math.max(target,rise-step);
 return {chapter,rise};
}
// Send the meteor toward the wider side so a tap at either edge works.
export function meteorPath(x,y,width,height){
 const sign=x<width/2?1:-1;
 const run=Math.min(440,Math.max(x,width-x)*.88,(height*.49-y)/.38);
 return {dx:sign*run,dy:run*.38,mirror:-sign};
}
function mount(){
 const root=document.documentElement,gpuCanvas=document.querySelector('#garden'),poster=document.querySelector('#garden-poster'),hero=document.querySelector('.hero');
 if(!gpuCanvas||!poster||!hero)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)'),reduced=()=>media.matches||root.dataset.motion==='paused';
 const modal=document.querySelector('#modal');let rows,groups,botanicalGroups,ordered,dialogOpen=Boolean(modal?.open);
 const continuous=()=>root.dataset.navigation==='continuous';
 const stillField=document.querySelector('#garden-floor img');
 stillField?.addEventListener('load',()=>{if(continuous()&&(ctx||reduced()))schedule()});
 const moon=document.querySelector('#night-sky .lunar-disc');
 const sky=document.querySelector('#night-sky .celestial-panorama');
 // Reuse the artwork in the sky's own coordinate system, including SVG slice.
 // A click is dispatched after a tap, so dragging the page doesn't launch it.
 const stars=sky?.parentElement.querySelector('svg');
 let meteor=null,constellation=null;
 const glints=[];
 function clearMeteor(){
  meteor?.cancel();meteor=null;constellation?.clear();
  for(const light of glints)light.getAnimations().forEach(a=>a.cancel());
 }
 if(stars&&typeof stars.animate==='function'){
  const trail=document.createElementNS(stars.namespaceURI,'use');
  trail.setAttribute('href','#sky-comet-shape');
  trail.setAttribute('opacity','0');
  // Reuse a small set of silver points across launches.
  for(let i=0;i<9;i++){
   const light=document.createElementNS(stars.namespaceURI,'path');
   light.setAttribute('d',i%3===1?'M0 -6 Q.6 -.6 4 0 Q.6 .6 0 6 Q-.6 .6 -4 0 Q-.6 -.6 0 -6Z':'M0 -1.35 L1.15 0 0 1.35 -1.15 0Z');
   light.setAttribute('fill',i%2?'#f4fcff':'#a2dbff');
   light.setAttribute('opacity','0');
   glints.push(light);
  }
  stars.append(...glints,trail);constellation=makeFlowerConstellation(stars);
  window.addEventListener('click',e=>{
   if(!continuous()||reduced()||modal?.open||window.scrollY>8||e.button!==0||
      e.clientY>innerHeight*.38||!hero.contains(e.target)||
      e.target.closest('a,button,input,summary,[role=button]'))return;
   const matrix=stars.getScreenCTM();
   if(!matrix||!matrix.a)return;
   const start=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
   const {dx,dy,mirror}=meteorPath(e.clientX,e.clientY,innerWidth,innerHeight);
   const scale=Math.min(1,innerWidth/460)/matrix.a;
   const pose=(t,length)=>'translate('+(start.x+t*dx/matrix.a)+'px,'+(start.y+t*dy/matrix.d)+'px) scale('+(mirror*scale*length)+','+scale*length+')';
   clearMeteor();
   constellation.play(e.clientX,e.clientY,dx,dy,matrix);
   const timing={duration:940,easing:'cubic-bezier(.22,.48,.44,1)'};
   meteor=trail.animate([
    {transform:pose(0,.14),opacity:0},
    {transform:pose(.1,.55),opacity:1,offset:.12},
    {transform:pose(.64,1),opacity:.98,offset:.63},
    {transform:pose(1,.32),opacity:0}
   ],timing);
   glints.forEach((light,i)=>{
    const t=.14+i*.067;
    const spread=(i%2?1:-1)*(17+(i*7)%23);
    const spark=(age,size)=>{
     const x=start.x+dx*(t+age*.085)/matrix.a;
     const y=start.y+dy*(t+age*.085)/matrix.d+spread*scale*age;
     return 'translate('+x+'px,'+y+'px) scale('+scale*size+')';
    };
    light.animate([
     {offset:0,transform:spark(0,0),opacity:0},
     {offset:t,transform:spark(0,0),opacity:0},
     {offset:t+.085,transform:spark(.44,2.1),opacity:1},
     {offset:t+.31,transform:spark(1,.42),opacity:0},
     {offset:1,transform:spark(1,0),opacity:0}
    ],timing);
   });
  });
  document.addEventListener('visibilitychange',clearMeteor);
  window.addEventListener('scene-motion-change',clearMeteor);
  media.addEventListener?.('change',clearMeteor);
 }
 const sections=[...document.querySelectorAll('main>section[id]')];
 const exhibitCards=[...document.querySelectorAll('#works .cards .project')];
 let exhibitAnchors=null,exhibitIntent={index:-1,lift:0,approach:0},exhibitState={chapter:0,rise:0},exhibitApproach=0;
 let framedExhibit=-1,captionIndex=-1,captionAmount=-1;
 const studioSlots=[...document.querySelectorAll('[data-studio-slot]')];let studioAnchors=null,studioIntent={index:-1,lift:0,approach:0},studioState={chapter:0,rise:0},studioApproach=0,framedStudio=-1;
 function sampleStudio(){if(!continuous()||reduced()||!renderer||root.dataset.exhibitBroken==='true'||!studioSlots.length||(!studioAnchors&&!studioSlots[0].offsetHeight)){studioIntent={index:-1,lift:0,approach:0};return;}const y=window.scrollY;studioAnchors??=studioSlots.map(el=>{const b=el.getBoundingClientRect();return b.top+y+b.height*.50;});studioIntent=exhibitStoryboard(y+innerHeight*.47,studioAnchors,innerHeight);}
 function syncExhibitCaption(index,amount){
  if(index!==captionIndex&&captionIndex>=0){
   exhibitCards[captionIndex]?.style.removeProperty('--exhibit-caption');
   exhibitCards[captionIndex]?.classList.remove('case-visible');
  }
  const q=Math.round(amount*120)/120;
  if(index>=0&&(index!==captionIndex||q!==captionAmount)){
   exhibitCards[index]?.style.setProperty('--exhibit-caption',String(q));
   exhibitCards[index]?.classList.toggle('case-visible',q>.5);
  }
  if(sky&&q!==captionAmount)setStyle(sky.parentElement,'--screen-light',String(q));
  captionIndex=index;captionAmount=q;
 }
 // The projected controls follow the real device faces, including the
 // extra canvas area under Safari's toolbar. The phone sits in front.
 const screenButtons=['desktop','mobile'].map(format=>{
  const button=document.createElement('button');
  button.type='button';button.className='device-target';button.hidden=true;
  button.dataset.format=format;button.setAttribute('aria-haspopup','dialog');
  button.addEventListener('click',()=>button.dispatchEvent(new Event('case-device-open',{bubbles:true})));
  document.body.append(button);
  return button;
 });
 function placeScreens(index,points){
  const card=exhibitCards[index];
  for(let i=0;i<2;i++){
   const button=screenButtons[i],p=points?.[i];
   if(!card||!p){
    if(document.activeElement===button)exhibitCards[button.dataset.index]?.querySelector('.open-project')?.focus({preventScroll:true});
    if(!button.hidden)button.hidden=true;
    continue;
   }
   if(button.dataset.index!==String(index)){
    button.dataset.index=String(index);button.dataset.caseId=card.dataset.gallery;
    button.setAttribute('aria-label',card.querySelector('h3').textContent+(i?' · Телефон':' · Компьютер'));
   }
   const x=j=>Math.round(p[2*j]*gardenWidth),y=j=>Math.round(p[2*j+1]*gardenHeight);
   const left=Math.min(x(0),x(3)),top=Math.min(y(0),y(1));
   const width=Math.max(x(1),x(2))-left,height=Math.max(y(2),y(3))-top;
   setStyle(button,'left',left+'px');setStyle(button,'top',top+'px');
   setStyle(button,'width',width+'px');setStyle(button,'height',height+'px');
   setStyle(button,'clip-path','polygon('+[0,1,2,3].map(j=>(x(j)-left)+'px '+(y(j)-top)+'px').join(',')+')');
   if(button.hidden)button.hidden=false;
  }
 }
 function sampleExhibits(){
  if(!continuous()||reduced()||!renderer||root.dataset.exhibitBroken==='true'){exhibitIntent={index:-1,lift:0,approach:0};return;}
  const y=window.scrollY;
  exhibitAnchors??=exhibitCards.map(el=>{const r=el.getBoundingClientRect();return r.top+y+r.height*.46;});
  exhibitIntent=exhibitStoryboard(y+innerHeight*.47,exhibitAnchors,innerHeight);
 }

 const sceneControls=[
  {id:'meadow-service-controls',scene:'services',chapter:2,kind:'service',label:'Открыть услуги в цветочном поле',points:meadowServicePoints,options:[['sites','Сайты и веб-сервисы'],['motion','3D и нестандартные проекты']]}
 ].map(group=>{
  const scene=document.querySelector('[data-motion-scene="'+group.scene+'"]');
  const controls=document.createElement('div');controls.id=group.id;controls.setAttribute('role','group');controls.setAttribute('aria-label',group.label);
  const buttons=new Map();
  for(const [id,title] of group.options){
   const button=document.createElement('button');button.type='button';button.hidden=true;
   if(group.kind==='case')button.dataset.meadowCase=id;else button.dataset.meadowService=id;
   button.setAttribute('aria-label',(group.kind==='case'?'Открыть кейс ':'Открыть услуги: ')+title);
   button.setAttribute('aria-haspopup','dialog');button.textContent=group.kind==='case'?'↗':'+';
   button.addEventListener('click',()=>button.dispatchEvent(new Event('meadow-'+group.kind+'-open',{bubbles:true})));
   controls.append(button);buttons.set(id,button);
  }
  document.body.append(controls);return {...group,scene,buttons};
 });
 function placeSceneControls(cam,state,enabled){
  for(const group of sceneControls){
   const show=enabled&&group.scene&&state.chapter===group.chapter&&state.rise>.92&&root.dataset.worldBoardChapter===String(group.chapter);
   const bounds=show?(group.bounds??=group.scene.getBoundingClientRect()):null;
   const points=show?group.points(cam,state.rise):[];
   for(const [id,button] of group.buttons){
    const item=points.find(p=>p.id===id),q=item?.point;
    const x=q?q[0]/cam.width*gardenWidth:0,y=q?q[1]/cam.height*gardenHeight:0;
    const visible=!!(q&&item.rise>.92&&bounds&&x>=24&&x<=innerWidth-24&&y>=Math.max(92,bounds.top+22)&&y<=Math.min(innerHeight-24,bounds.bottom-22));
    if(!visible&&document.activeElement===button){
     const regular=group.kind==='case'?document.querySelector('[data-project="'+id+'"]'):document.querySelector('#services [data-service-group="'+id+'"] summary');
     regular?.focus({preventScroll:true});
    }
    if(button.hidden===visible)button.hidden=!visible;
    if(visible)setStyle(button,'transform','translate3d('+Math.round(x-22)+'px,'+Math.round(y-22)+'px,0)');
   }
  }
 }
 const veil=document.querySelector('.veil')||root;
 const traces=[...document.querySelectorAll('#meadow-traces path')];let traceAt=-Infinity;
 let ix=0,iy=0,weight=0,tx=0,ty=0,tw=0,shotClock=0,chapterPosition=0,chapterTarget=0,scrollTravel=0,scrollDirection=1,windDirection=1,lastScroll=window.scrollY,lastScrollAt=performance.now();
 let ripple=[0,0,3,0],ripple2=[0,0,3,0],lastRipple=-Infinity,lastWaveX=0,lastWaveY=0;
 let canvas=gpuCanvas,fallbackCanvas=null,renderer=null,ctx=null,raf=0,last=null,time=0,progress=0,px=0,py=0,sx=0,sy=0,target=scrollState(window.scrollY,hero.offsetHeight,reduced()),lastPaint=-Infinity,lastPaintGPU=-Infinity,atlas=null,failed=false,quality=1,frames=[],frameCount=0,painted=0;
 let boardState={chapter:0,rise:0},pendingPaintTime=0,processProgress=0;
 let lastInputAt=performance.now(),heroHeight=hero.offsetHeight;
 let fieldReady=false;
 let shownMode='',anchorCache=null,pendingSize=null,warmPending=false,warmDone=false,warmAfter=0;const phone=matchMedia('(max-width:700px) and (pointer:coarse)').matches;let tier=phone?1:2,drawTimes=[],lastDrawAt=0,lastTierAt=0,goodWindows=0,slowWindows=0;
 function show(mode){if(shownMode===mode&&root.dataset.renderer===mode)return;shownMode=mode;root.dataset.renderer=mode;root.dataset.gardenReady='true';poster.classList.add('live');if(mode==='webgl2'){gpuCanvas.style.visibility='visible';fallbackCanvas?.remove();fallbackCanvas=null}}
 function setStyle(el,key,value){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)}
 function setData(key,value){if(root.dataset[key]!==value)root.dataset[key]=value}
 function invalidateLayout(){heroHeight=hero.offsetHeight;anchorCache=null;exhibitAnchors=null;studioAnchors=null;for(const group of sceneControls)group.bounds=null;onScroll()}
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(invalidateLayout);for(const section of sections)observer.observe(section)}
 function makeAtlas(){return ['#175bff','#237bff','#189dff','#3eb7ff'].map(color=>Array.from({length:6},(_,k)=>{
  const a=document.createElement('canvas');a.width=a.height=96;const g=a.getContext('2d');if(!g)return a;
  g.strokeStyle='#102b79';g.lineWidth=2;g.beginPath();g.moveTo(48,31);g.quadraticCurveTo(51,60,48,94);g.stroke();
  g.fillStyle='#163a9c';for(const [x,y,angle] of [[37,60,-.65],[59,72,.72]]){g.save();g.translate(x,y);g.rotate(angle);g.beginPath();g.ellipse(0,0,9,3,0,0,Math.PI*2);g.fill();g.restore()}
  g.translate(48,31);const glow=g.createRadialGradient(0,0,4,0,0,33);glow.addColorStop(0,color+'55');glow.addColorStop(.52,color+'22');glow.addColorStop(1,color+'00');g.fillStyle=glow;g.fillRect(-34,-31,68,64);const n=[5,6,5,7,6,8][k];for(let j=0;j<n;j++){g.save();g.rotate(j*Math.PI*2/n+k*.13+Math.sin(j*2.7+k)*.08);g.scale([.86,1,.76,.9,1.08,.72][k],1+.09*Math.sin(j+k));const gr=g.createLinearGradient(0,0,0,-29);gr.addColorStop(0,'#123dcc');gr.addColorStop(.38,color);gr.addColorStop(1,color);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-7,-8,-11,-25,-2,-29);g.bezierCurveTo(11,-31,10,-10,0,0);g.fill();g.restore()}
  g.fillStyle='#ffffff';g.beginPath();g.arc(0,0,3.8,0,Math.PI*2);g.fill();return a;
 }))}
 function schedule(){if(!raf&&!document.hidden&&!dialogOpen&&!failed)raf=requestAnimationFrame(frame)}
 function warmCases(ms,chapter,travel){
  if(warmDone||warmPending||!renderer||chapter>.08||travel>.025||weight>.03||ms<warmAfter)return;
  if(shotClock<.55||fieldReady&&(navigator.connection?.saveData||shotClock<4.2))return;
  // Safari may not offer idle callbacks. Spread the gallery preparation
  // over quiet frames, never more than one species at a time.
  if(typeof window.requestIdleCallback!=='function'){
   if(!fieldReady){fieldReady=renderer.warmField();warmAfter=ms+125;}
   return;
  }
  const activeRenderer=renderer;warmPending=true;
  window.requestIdleCallback(deadline=>{
   warmPending=false;warmAfter=performance.now()+(fieldReady?240:58);
   if(renderer!==activeRenderer||document.hidden||dialogOpen||chapterPosition>.08||scrollTravel>.025||weight>.03||deadline.timeRemaining()<6)return;
   if(!fieldReady){fieldReady=activeRenderer.warmField();return;}
   warmDone=activeRenderer.warmCases(1);
  });
 }
 // The browser may report a shorter visual viewport above its floating
 // toolbar. Use the actual CSS rectangle for projection, input and backing
 // pixels. Do not clear the old frame until its replacement can be drawn.
 let gardenWidth=innerWidth,gardenHeight=innerHeight;
 function resize(){
  if(dialogOpen)return;
  const native=continuous(),profile=mobileRenderProfile(tier);
  gardenWidth=native?(canvas.clientWidth||innerWidth):innerWidth;
  gardenHeight=native?(canvas.clientHeight||innerHeight):innerHeight;
  const cap=native?(phone?profile.scale:1.75*quality):(innerWidth<700?1.35:1.75);
  const dpr=Math.min(devicePixelRatio||1,cap,Math.sqrt(2800000/Math.max(1,gardenWidth*gardenHeight)))*(native?1:quality);
  const w=Math.max(1,Math.round(gardenWidth*dpr)),h=Math.max(1,Math.round(gardenHeight*dpr));
  pendingSize=canvas.width!==w||canvas.height!==h?[w,h]:null;
  schedule()
 }
 if(typeof ResizeObserver==='function'){
  const surfaceObserver=new ResizeObserver(()=>{if(continuous()&&(canvas.clientWidth!==gardenWidth||canvas.clientHeight!==gardenHeight))resize()});
  surfaceObserver.observe(gpuCanvas);
 }
 function fallback(){
  placeScreens(-1,null);
  setData('exhibitMode','fallback');
  placeSceneControls(null,boardState,false);
  if(raf)cancelAnimationFrame(raf);raf=0;
  try{renderer?.dispose()}catch{}renderer=null;gpuCanvas.style.visibility='hidden';
  if(!fallbackCanvas){fallbackCanvas=gpuCanvas.cloneNode(false);fallbackCanvas.id='garden-fallback';fallbackCanvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;visibility:visible';gpuCanvas.after(fallbackCanvas)}
  canvas=fallbackCanvas;poster.classList.remove('live');root.dataset.renderer='boot';
  try{ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable')}catch{failed=true;root.dataset.renderer='poster';canvas.style.visibility='hidden';return}
  failed=false;canvas.style.visibility='visible';quality=1;frames=[];last=null;resize();schedule()
 }
 function prepareField(){
  rows??=createCinematicField();
  return continuous()?(botanicalGroups??=groupBotanicalField(rows,{border:true})):(groups??=groupField(rows));
 }
 function initGPU(){if(reduced())return false;try{renderer=createRenderer(gpuCanvas,prepareField,createFlowerMesh);fieldReady=warmDone=false;warmAfter=0;canvas=gpuCanvas;ctx=null;failed=false;setData('exhibitBroken','false');setData('exhibitMode',continuous()?'cinematic':'fallback');exhibitAnchors=null;quality=1;frames=[];last=null;resize();return true}catch{renderer=null;return false}}
 function paint2D(cam,t,flow,wake=0,direction=0){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // Preserve the actual petals and illumination in reduced-motion mode.
  if(continuous()&&reduced()&&stillField?.naturalWidth){
   const height=stillField.clientHeight*canvas.height/gardenHeight;
   ctx.drawImage(stillField,0,0,canvas.width,Math.max(canvas.height,height));
   return 1;
  }
  // Only the animated Canvas fallback needs sorted plants and flower sprites.
  if(!ordered){
   rows??=createCinematicField();
   ordered=[...rows].sort((a,b)=>b.z-a.z);
   atlas=makeAtlas();
   if(!atlas[0][0].getContext('2d'))throw Error('Atlas unavailable');
  }
  const ground=ctx.createLinearGradient(0,cam.height*.46,0,cam.height);ground.addColorStop(0,'#090a1600');ground.addColorStop(.24,'#131522c0');ground.addColorStop(1,'#080e13');ctx.fillStyle=ground;ctx.fillRect(0,cam.height*.46,cam.width,cam.height*.54);let visible=0;
  for(const p of ordered){const d=flow?.energy>0?(p.z+flow.sign*p.x*.16-(3+flow.phase*26))/5.5:0,gust=flow?.energy>0?flow.energy/(1+d*d*2+d*d*d*d):0,wind=Math.sin(t*.78+p.phase+p.x*.16)*.065+Math.sin(t*.37+p.z*.27)*.025 +gust*(flow?.sign||0)*.35,dx=(p.x-cam.x)/3.8,dz=(p.z-cam.z-3.1)/3.2,near=wake>0?wake/(1+2*(dx*dx+dz*dz)):0,q=project(cam,p.x+(wind+near*Math.max(-1,Math.min(1,dx*2))*.4)*p.size,p.y+p.size*(.65+.08*gust),p.z+near*direction*.12);if(!q)continue;
   if(continuous()&&!reduced()&&(weight>.02||ripple[3]>.01||ripple2[3]>.01)){const nx=q[0]/cam.width*2-1,ny=1-q[1]/cam.height*2,dx=nx-ix,dy=ny-iy;let push=Math.exp(-(dx*dx+dy*dy)*9)*weight;for(const w of [ripple,ripple2]){if(w[3]>0){push+=natureWave(Math.hypot((nx-w[0])*cam.aspect,ny-w[1]),w[2],w[3])}}q[0]+=Math.max(-1,Math.min(1,dx*3))*push*14;q[1]-=Math.min(1,push)*7;}
   const z=p.size*cam.f*cam.height*.5/q[2]*1.18;if(q[0]+z<0||q[0]-z>cam.width||q[1]+z<0||q[1]-z>cam.height)continue;
   ctx.globalAlpha=1-Math.max(0,Math.min(1,(q[2]-8)/84))*.60;const img=atlas[p.color][p.species];
   if(z>18){ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(p.tilt*.65+wind);ctx.drawImage(img,-z*.5,-z*.5,z,z*1.35);ctx.restore()}else ctx.drawImage(img,q[0]-z*.5,q[1]-z*.5,z,z*1.35);visible++;
  }ctx.globalAlpha=1;return visible
 }
 function frame(ms){raf=0;if(document.hidden||dialogOpen||failed)return;
  const still=reduced(),raw=last===null?0:ms-last,dt=Math.min(.06,raw/1000);last=ms;
  // Match the static view even after a context loss or a runtime pause.
  // Leave the native picture in place and stop scheduling world frames.
  if(continuous()&&target.progress<.2&&(still||ctx)&&stillField?.naturalWidth){
   canvas.style.visibility='hidden';
   show('poster');setData('sceneActive','false');setData('sceneRippleStrength','0.000');last=null;
   return;
  }
  if(ctx&&canvas.style.visibility!=='visible')canvas.style.visibility='visible';
  // Keep the 60 ms wind step, but let a slow reveal use its full bounded
  // 100 ms of elapsed time. The outgoing pose still lowers before handoff.
  pendingPaintTime=still?0:accumulatePaintTime(raw===0?0:pendingPaintTime,raw/1000);
  if(still&&root.dataset.exhibitMode==='cinematic')setData('exhibitMode','fallback');
  if(!still){for(const wave of [ripple,ripple2]){wave[2]=Math.min(3,wave[2]+Math.min(.1,raw/1000));if(wave[2]>=3)wave[3]=0}time+=dt;shotClock+=Math.min(.25,raw/1000);const elapsed=followSeconds(raw,root.dataset.navigation);const damp=1-Math.exp(-elapsed*7),gesture=1-Math.exp(-elapsed*4.5);progress+=(target.progress-progress)*damp;chapterPosition+=(chapterTarget-chapterPosition)*damp;scrollTravel*=Math.exp(-dt*2.7);windDirection+=(scrollDirection-windDirection)*damp;sx+=(px-sx)*damp;sy+=(py-sy)*damp;ix+=(tx-ix)*gesture;iy+=(ty-iy)*gesture;weight+=(tw-weight)*gesture}else{progress=target.progress;chapterPosition=chapterTarget;scrollTravel=0;windDirection=scrollDirection=1;sx=sy=weight=0}
  if(Math.abs(target.progress-progress)<.0002)progress=target.progress;
  if(Math.abs(chapterTarget-chapterPosition)<.0002)chapterPosition=chapterTarget;
  if(ctx&&!still&&!pendingSize&&ms-lastPaint<30){schedule();return}lastPaint=ms;
  const stage=root.dataset.navigation==='stage',native=continuous(),live=stage||native,chapter=stage?Math.max(0,Math.min(4,Number(root.dataset.scenePosition)||0)):native?chapterPosition:0;
  const travel=still?0:native?Math.min(1,scrollTravel):stage?Math.min(1,Number(root.dataset.sceneTravel)||0):0;
  // In settled secondary chapters the background stays alive at a bounded paint cadence.
  const idleStage=live&&chapter>.85&&travel<.025&&Math.abs(chapterTarget-chapterPosition)<.01&&weight<.03&&ripple[3]===0&&ripple2[3]===0;
  const profile=mobileRenderProfile(tier);
  const quiet=travel<.025&&Math.abs(chapterTarget-chapterPosition)<.001&&
   Math.abs(tw-weight)<.004&&ripple[3]===0&&ripple2[3]===0;
  const reading=quiet&&chapter>.85&&Math.abs(exhibitApproach-exhibitIntent.approach)<.01&&
   Math.abs(studioApproach-studioIntent.approach)<.01;
  const atHome=quiet&&chapter<.01&&shotClock>6;
  const rest=ms-Math.max(lastInputAt,lastScrollAt);
  const interval=native?settledInterval(phone,reading,atHome,rest):idleStage?32:0;
  if(renderer&&!still&&!pendingSize&&ms-lastPaintGPU<interval){schedule();return}lastPaintGPU=ms;
  // Changing a canvas dimension clears its pixels; only do it inside the same paint.
  if(pendingSize){const [w,h]=pendingSize;pendingSize=null;canvas.width=w;canvas.height=h;}
  const paintDt=pendingPaintTime;pendingPaintTime=0;
  let cam=native?meadowFlight(meadowCamera(canvas.width,canvas.height,sx,sy,chapter,shotClock,still,!!renderer),chapter,time,still,Math.max(exhibitApproach,studioApproach)):stage?livingCamera(canvas.width,canvas.height,sx,sy,chapter,shotClock,still):directedCamera(canvas.width,canvas.height,sx,sy,progress,shotClock,still);
  if(native&&renderer&&!still)gardenCamera(cam,chapter,shotClock,time,sx,sy);
  // The outgoing exhibit descends before the next world object is drawn.
  exhibitState=boardHandoff(exhibitState,exhibitIntent.index+1,exhibitIntent.lift,paintDt,still||!native);
  const exhibit=exhibitState.chapter-1;
  if(still){exhibitApproach=0;framedExhibit=-1;}
  if(exhibit>=0&&(framedExhibit<0||exhibitApproach<.035))framedExhibit=exhibit;
  const targetApproach=exhibit===framedExhibit&&exhibit===exhibitIntent.index&&exhibit>=0?exhibitIntent.approach:0;
  exhibitApproach+=(targetApproach-exhibitApproach)*(1-Math.exp(-paintDt*(targetApproach>exhibitApproach?4.8:6.4)));
  if(exhibit<0&&exhibitApproach<.001){exhibitApproach=0;framedExhibit=-1;}
  if(!still&&native&&framedExhibit>=0)cam=exhibitCamera(cam,framedExhibit,exhibitApproach);
  // A separate handoff for nine studio objects, one visible at a time.
  studioState=boardHandoff(studioState,studioIntent.index+1,studioIntent.lift,paintDt,still||!native||exhibitState.rise>.003,9);
  const studio=studioState.chapter-1;
  if(still){studioApproach=0;framedStudio=-1;}
  if(studio>=0&&(framedStudio<0||studioApproach<.035))framedStudio=studio;
  const studioTarget=studio>=0&&studio===framedStudio&&studio===studioIntent.index?studioIntent.approach:0;
  studioApproach+=(studioTarget-studioApproach)*(1-Math.exp(-paintDt*(studioTarget>studioApproach?4.8:6.4)));
  if(studio<0&&studioApproach<.001){studioApproach=0;framedStudio=-1;}
  const studioLens=studioLensWeight(studioApproach,exhibitApproach);
  if(!still&&native&&framedStudio>=0&&studioLens>0)cam=exhibitCamera(cam,framedStudio+3,studioLens);
  // Extend the lower edge instead of pushing the horizon and exhibits
  // down when Safari reveals the area underneath its controls.
  if(native&&gardenHeight>innerHeight){
   const extra=(gardenHeight-innerHeight)/gardenHeight;
   cam.pitch=Math.atan(Math.tan(cam.pitch)-extra/cam.f);
  }
  cam.cssHeight=innerHeight;
  // One clock for the cirrus crossing the disc and the light below.
  const lunarTime=still?0:time;
  const drift=-Math.cos(lunarTime*Math.PI/19);
  const cover=1-drift*drift;
  const moonLight=cam.cssHeight>535?1-Math.min(1,progress*1.5):0;
  if(moon&&native&&moonLight>0){
   setStyle(moon,'--cirrus',drift.toFixed(3));
   setStyle(moon,'--cover',cover.toFixed(3));
  }
  if(sky&&native){
   // A distant plane responds just a few pixels to the same optical path.
   // Change the transform locally rather than a variable on the whole page.
   const x=Math.max(-14,Math.min(14,-cam.x*5.2));
   const y=Math.max(-10,Math.min(10,cam.pitch*72+(cam.y-1.82)*1.8));
   setStyle(sky,'transform',still?'none':'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)');
  }
  const studioVisible=studioState.rise>.003&&studio>=0;
  setData('sceneStudio',studioVisible?String(studio):'-1');
  setData('sceneStudioApproach',studioApproach.toFixed(3));
  const caption=Math.max(0,Math.min(1,(Math.min(exhibitState.rise,exhibitApproach)-.60)/.38));
  syncExhibitCaption(!still&&native?exhibit:-1,caption*caption*(3-2*caption));
  setData('sceneExhibit',exhibitState.rise>.003?String(exhibit):'-1');
  setData('sceneExhibitRise',exhibitState.rise.toFixed(3));setData('sceneExhibitApproach',exhibitApproach.toFixed(3));
  const flow=native?meadowFlow(chapter,scrollTravel,still,windDirection):live&&!still?worldFlow(chapter):{phase:0,energy:0,sign:1};
  const chapterLight=native?meadowLighting(chapter):chapterIllumination(chapter);
  if(stage&&!still&&chapter>.8){cam.x+=sx*.10*weight;cam.y+=sy*.065*weight;}
  const wake=native&&!still?Math.min(1,travel*.72+Math.min(1,Math.abs(chapterTarget-chapterPosition)*2)*.22+Math.sin(Math.PI*Math.max(exhibitApproach,studioLens))*.24):0;
  const pass=native&&!still?passage(chapter,exhibitApproach):null;
  const glowLift=live&&!still?weight*.09+travel*.035+flow.energy*.075+(pass?.strength??0)*.065:0;
  // Turn the existing key light subtly with the lens; artwork exposure stays fixed.
  const lens=atmosphereLens(framedExhibit>=0?exhibitApproach:0,framedStudio>=0?studioLens:0,framedExhibit===1?-1:1,framedStudio%2===1?-1:1);
  const keyTurn=native&&!still?lens.turn:0;
  const keyShift=native&&!still?lens.side:0;
  const lightArc=native&&!still?Math.sin(time*Math.PI/12)*(.10+.07*flow.energy)*(1-.70*keyTurn):0;
  const astralWeight=native&&!still?1-Math.min(1,chapter):0;
  const sceneLight=[-.55+.55*progress+(live?ix*weight*.25:0)+keyShift*.12+(pass?.strength??0)*.26+lightArc+.09*astralWeight,.79+.025*keyTurn-.07*astralWeight,-.44-.035*keyTurn-.12*astralWeight];
  const shot=transitionShot(progress,still),opacity=live?Math.min(1.12,chapterLight+glowLift):shot.opacity;
  let gpuExposure=false;
  boardState=boardHandoff(boardState,Number(root.dataset.worldBoardChapter)||0,Number(root.dataset.worldBoardRise)||0,paintDt,still||!native);
  const useStudio=native&&studioSlots.length>0&&root.dataset.exhibitMode==='cinematic';
  const boardChapter=exhibitState.rise>.003?1:studioVisible?studioChapter(studio):useStudio?0:boardState.chapter,boardRise=exhibitState.rise>.003?exhibitState.rise:studioVisible?studioState.rise:useStudio?0:boardState.rise;
  const processTarget=boardChapter===3?Math.max(0,Math.min(1,Number(root.dataset.worldProcessPhase)||0)):0;
  processProgress=still?0:processProgress+(processTarget-processProgress)*(1-Math.exp(-paintDt*7));
  if(Math.abs(processTarget-processProgress)<.001)processProgress=processTarget;
  setData('sceneProcessAssembly',processProgress.toFixed(3));
  // The installations gently displace the surrounding flowers as they rise.
  // Works in the existing wake uniforms; no extra flower draw or animation loop.
  const emergence=native&&!still&&boardChapter>0?Math.sin(Math.PI*boardRise)*.46:0;
  // Couple gesture response to the existing wake, without another draw or timer.
  const gestureWake=native&&!still?Math.min(.12,Math.abs(weight)*flow.energy*.12)*keyTurn:0;
  setData('sceneBoardChapter',String(boardChapter));setData('sceneBoardRise',boardRise.toFixed(3));
  try{if(renderer){const stats=renderer.draw(cam,still?0:time,native?'hybrid':quality<.85?'near':'hybrid',{chapter:native?chapter:1,interaction:[ix,iy,weight*(live?1-.22*progress:1-progress)],ripple:still?[0,0,0,0]:ripple,ripple2:still?[0,0,0,0]:ripple2,neon:.90-(native?.14:.30)*progress,bloom:(native?.43:.57)-(native?.10:.23)*progress+glowLift,adaptiveGlow:true,cull:native,cpuCull:native,cacheCull:native,artFinish:native,moonY:1-.39*cam.cssHeight/gardenHeight,moonLight,moonCover:cover,passage:pass,sceneFlow:[flow.phase,flow.energy,flow.sign],meadowWake:[Math.min(1,wake+emergence+gestureWake),windDirection],botanical:native,boards:{chapter:boardChapter,rise:boardRise,exhibit:exhibitState.rise>.003?exhibit:-1,studio:studioVisible&&exhibitState.rise<=.003?studio:-1,processProgress},economy:native&&phone&&profile.economy,compactHalo:native&&phone&&profile.economy,exposure:native?opacity:1,terrain:true,pollen:still?0:live?.18+.57*(1-progress) +travel*.12+flow.energy*.22:.75*(1-progress),light:sceneLight});gpuExposure=native&&stats.bloom;placeScreens(!still&&native&&caption>.60?exhibit:-1,stats.screenPoints);setData('sceneHeroTriangles',String(stats.heroTriangles));setData('sceneSeedPoints',String(stats.seedPoints));setData('sceneTriangles',String(stats.triangles));setData('sceneSubmitted',String(stats.submitted));setData('sceneSubmittedTriangles',String(stats.submittedTriangles));setData('sceneCullCache',String(stats.cullCacheReuse));if(painted%24===0){setData('sceneCpuSubmitMs',stats.cpuSubmitMs.toFixed(2));setData('sceneCullScans',String(stats.cullScans));setData('sceneInstanceUploads',String(stats.instanceUploads));setData('sceneMotionInstances',String(stats.motionInstances));setData('sceneBoardRebuilds',String(stats.boardRebuilds));setData('sceneMotionEngine',stats.motionEnabled?'instance':'vertex');if(stats.gpuMs!==null)setData('sceneGpuMs',stats.gpuMs.toFixed(2));}setData('sceneHaloPixels',String(stats.haloPixels));setData('sceneInstances',String(stats.instances));setData('sceneBloom',String(stats.bloom));setData('sceneNeon',(.90-(native?.14:.30)*progress).toFixed(2));setData('scenePollen',String(stats.pollen));setData('sceneGroundTriangles',String(stats.groundTriangles));setData('sceneBoardTriangles',String(stats.boardTriangles));setData('sceneBoardsReady',String(stats.boardsReady&&!stats.boardsFailed));setData('sceneExhibitTexture',String(stats.exhibitTextureReady));if(stats.boardsFailed){setData('exhibitBroken','true');setData('exhibitMode','fallback');}placeSceneControls(cam,boardState,!useStudio&&native&&!still&&exhibitState.rise<=.003&&stats.boardTriangles>0&&stats.boardsReady&&!stats.boardsFailed);setData('sceneContact',String(stats.contact));show('webgl2')}else if(ctx){if(!paint2D(cam,still?0:time,flow,wake,windDirection))throw Error('No visible plants');show('canvas2d')}}catch(error){console.warn('Scene draw failed',error);if(renderer){fallback();return}failed=true;poster.classList.remove('live');root.dataset.renderer='poster';canvas.style.visibility='hidden';return}
  setData('sceneIllumination',opacity.toFixed(3));
  setStyle(canvas,'transform',!live&&shot.lift>0?'translate3d(0,'+(-36*shot.lift).toFixed(2)+'%,0)':'none');
  setData('sceneLift',(native?0:shot.lift).toFixed(3));
  setStyle(root,'--field-lift',(native?0:shot.lift).toFixed(3));
  if(native){setData('scenePosition',chapter.toFixed(4));setData('sceneFlow',flow.energy.toFixed(3));setData('sceneWake',wake.toFixed(3));setData('sceneWindDirection',windDirection.toFixed(3));setData('sceneRailDepth',(still?0:meadowRail(chapter).z).toFixed(3));const cover=Math.max(0,Math.min(1,chapter));setData('sceneFieldCover',(still?0:cover).toFixed(3));if(traces.length&&ms-traceAt>66&&(!useStudio||!traces[0].hasAttribute('d'))){traceAt=ms;const visible=still?0:Math.min(1,Math.max(0,(chapter-.25)/.65));setStyle(root,'--terrain-trace',visible.toFixed(3));if(visible>0&&exhibitState.rise<=.003)for(let i=0;i<traces.length;i++){const d=meadowTrace(cam,i);if(traces[i].getAttribute('d')!==d)traces[i].setAttribute('d',d);}}setStyle(poster,'--meadow-light',opacity.toFixed(3));setStyle(veil,'--world-flow',flow.energy.toFixed(3));}
  setData('sceneFlight',native&&!still?(time%24).toFixed(3):'0');setData('sceneShot',Math.min(1,shotClock/4.2).toFixed(3));setData('sceneCamera',[cam.x,cam.y,cam.z,cam.pitch].map(n=>n.toFixed(3)).join(','));
  setStyle(canvas,'filter',gpuExposure?'none':'brightness('+opacity.toFixed(3)+')');
  if(!native||!phone){setStyle(veil,'--touch-x',((ix+1)*50).toFixed(1)+'%');setStyle(veil,'--touch-y',((1-iy)*50).toFixed(1)+'%');setStyle(veil,'--touch-glow',(still?0:weight*.13).toFixed(3));}
  setData('sceneRippleAge',ripple[2].toFixed(3));setData('sceneRippleStrength',(still?0:ripple[3]).toFixed(3));
  if(!native||!gpuExposure){setStyle(veil,'--wave-x',((ripple[0]+1)*50).toFixed(1)+'%');setStyle(veil,'--wave-y',((1-ripple[1])*50).toFixed(1)+'%');setStyle(veil,'--wave-radius',(ripple[2]*43).toFixed(2)+'%');setStyle(veil,'--wave-energy',(still?0:ripple[3]*Math.exp(-ripple[2]*1.3)*.10).toFixed(3));}
  setData('sceneInteraction',weight.toFixed(3));setData('sceneProgress',progress.toFixed(3));setData('sceneQuality',(native&&phone?profile.scale:quality).toFixed(2));setData('sceneRenderScale',(canvas.width/Math.max(1,innerWidth)).toFixed(2));setData('scenePaints',String(++painted));
  if(renderer&&!still&&!native&&progress<.95&&raw>0&&raw<1000){frames.push(raw);if(frames.length>90)frames.shift();if(++frameCount%45===0&&frames.length>=40){const sorted=[...frames].sort((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)],next=qualityStep(quality,p95);root.dataset.sceneFrameP95=p95.toFixed(1);if(next!==quality&&(!native||travel<.08)){quality=next;frames=[];resize()}}}
  // Measure actual rendered-frame cadence, not skipped rAF callbacks.
  if(renderer&&native&&!still){
   // Deliberate idle gaps must never trigger the adaptive scale governor.
   const now=performance.now(),delta=lastDrawAt?now-lastDrawAt:0;lastDrawAt=interval?0:now;
   if(delta>0&&delta<1000&&!idleStage&&!interval){drawTimes.push(delta);if(drawTimes.length>=24){
    const sorted=drawTimes.slice().sort((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)],median=sorted[Math.floor(sorted.length/2)];
    setData('sceneFrameP95',p95.toFixed(1));setData('sceneRenderedFPS',(1000/median).toFixed(1));
    goodWindows=p95<19?goodWindows+1:0;slowWindows=p95>38?slowWindows+1:0;drawTimes=[];
    if(phone&&shotClock>5.4&&now-lastTierAt>9000){const next=phoneTier(tier,p95,goodWindows,slowWindows);if(next!==tier&&travel<.08&&Math.abs(exhibitApproach-targetApproach)<.035&&Math.abs(studioApproach-studioTarget)<.035){tier=next;lastTierAt=now;lastDrawAt=0;goodWindows=slowWindows=0;resize()}}
   }}
   setData('sceneTier',String(tier));
  }
  if(native&&!still)warmCases(ms,chapter,travel);
  const moving= Math.abs(target.progress-progress)>.0002;
  const active=!still&&(target.progress<.999||moving||Math.abs(tw-weight)>.003||weight>.004||ripple[3]>0||ripple2[3]>0||live);setData('sceneActive',String(active));if(active)schedule();else last=null
 }
 function onScroll(){
  const y=window.scrollY,now=performance.now();for(const group of sceneControls)group.bounds=null;
  target=root.dataset.navigation==='stage'?{progress:Math.min(1,Number(root.dataset.scenePosition)||0)}:scrollState(y,heroHeight,reduced());
  if(continuous()){
   const anchors=anchorCache??=sections.map((s,i)=>i===0?0:Math.max(0,s.getBoundingClientRect().top+y-innerHeight*.20));
   chapterTarget=documentChapter(y,anchors,innerHeight);const signed=y-lastScroll,delta=Math.abs(signed);if(delta>1){scrollDirection=Math.sign(signed);scrollTravel=Math.min(1,Math.max(scrollTravel,delta/Math.max(1,now-lastScrollAt)/1.4));}
   lastScroll=y;lastScrollAt=now;
  }else if(target.progress>.85&&root.dataset.navigation!=='stage'){tw=0;px=py=0}
  sampleExhibits();sampleStudio();schedule()
 }
 window.addEventListener('scene-navigation',onScroll);window.addEventListener('scene-layout-change',invalidateLayout);window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',()=>{invalidateLayout();resize()},{passive:true});
 function pulse(x,y,energy){ripple2=ripple;ripple=[x,y,0,energy];lastRipple=performance.now();lastWaveX=x;lastWaveY=y;schedule()}
 function point(e,down=false){
  if(reduced()||(target.progress>.85&&root.dataset.navigation!=='stage'&&!continuous())||dialogOpen)return;
  lastInputAt=performance.now();
  tx=e.clientX/Math.max(1,gardenWidth)*2-1;ty=1-e.clientY/Math.max(1,gardenHeight)*2;
  if(e.pointerType==='mouse'){px=tx;py=-ty;tw=.65}else if(e.pointerType==='touch'||e.pointerType==='pen'){tw=1;if(root.dataset.navigation==='stage'||continuous()){px=tx;py=-ty;const elapsed=performance.now()-lastRipple,distance=Math.hypot((tx-lastWaveX)*gardenWidth/Math.max(1,gardenHeight),ty-lastWaveY);if(down||elapsed>285&&distance>.19)pulse(tx,ty,down?1:natureGesture(distance,elapsed))}}
  schedule()
 }
 function release(){lastInputAt=performance.now();tw=0;px=py=0;schedule()}
 window.addEventListener('pointermove',e=>point(e),{passive:true});
 window.addEventListener('pointerdown',e=>{point(e,true);if(!reduced()&&(root.dataset.navigation==='stage'||continuous())&&e.pointerType==='mouse'&&!dialogOpen)pulse(tx,ty,.75)},{passive:true});
 window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()},{passive:true});
 window.addEventListener('pointercancel',release,{passive:true});
 window.addEventListener('touchstart',e=>{if(continuous()&&e.touches.length===1){const p=e.touches[0];point({clientX:p.clientX,clientY:p.clientY,pointerType:'touch'},performance.now()-lastRipple>90)}},{passive:true});
 window.addEventListener('touchmove',e=>{if((root.dataset.navigation==='stage'||continuous())&&e.touches.length===1){const p=e.touches[0];point({clientX:p.clientX,clientY:p.clientY,pointerType:'touch'})}},{passive:true});
 window.addEventListener('touchend',release,{passive:true});window.addEventListener('touchcancel',release,{passive:true});
 document.addEventListener('pointerleave',release,{passive:true});
 if(modal)new MutationObserver(()=>{
  const next=modal.open;if(next===dialogOpen)return;dialogOpen=next;last=null;lastDrawAt=0;goodWindows=slowWindows=0;drawTimes=[];
  if(next){if(raf)cancelAnimationFrame(raf);raf=0;tw=0;px=py=0;setData('sceneActive','false');}
  else {invalidateLayout();resize();}
 }).observe(modal,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=null;lastDrawAt=0;goodWindows=slowWindows=0;drawTimes=[]}else{onScroll();resize()}});
 function motionChange(){last=null;lastInputAt=performance.now();exhibitAnchors=studioAnchors=null;if(reduced()){setData('exhibitMode','fallback');placeSceneControls(null,boardState,false);tw=weight=0;px=py=0;shotClock=4.2;ripple=[0,0,3,0];ripple2=[0,0,3,0]}if(!reduced()&&renderer&&root.dataset.exhibitBroken!=='true')setData('exhibitMode',continuous()?'cinematic':'fallback');onScroll();if(!reduced()&&!renderer)initGPU()}
 media.addEventListener?.('change',motionChange);window.addEventListener('scene-motion-change',motionChange);
 gpuCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(renderer)fallback()});gpuCanvas.addEventListener('webglcontextrestored',()=>{if(!initGPU())fallback()});
 root.dataset.renderer='boot';onScroll();if(!initGPU())fallback();
}
if(typeof document!=='undefined')mount();
