import {createCinematicField,directedCamera,livingCamera,worldFlow,project,groupField} from './field-layout.mjs';
import {createFlowerMesh} from './botanical-mesh.mjs';
import {createRenderer} from './field-renderer.mjs';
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
export function qualityStep(current,p95){return p95>32?Math.max(.7,current-.15):p95<18?Math.min(1,current+.1):current}
function mount(){
 const root=document.documentElement,gpuCanvas=document.querySelector('#garden'),poster=document.querySelector('#garden-poster'),hero=document.querySelector('.hero');
 if(!gpuCanvas||!poster||!hero)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)'),reduced=()=>media.matches||root.dataset.motion==='paused';
 const rows=createCinematicField(),groups=groupField(rows),ordered=[...rows].sort((a,b)=>b.z-a.z);
 let ix=0,iy=0,weight=0,tx=0,ty=0,tw=0,shotClock=0;
 let ripple=[0,0,3,0],ripple2=[0,0,3,0],lastRipple=-Infinity,lastWaveX=0,lastWaveY=0;
 let canvas=gpuCanvas,fallbackCanvas=null,renderer=null,ctx=null,raf=0,last=null,time=0,progress=0,px=0,py=0,sx=0,sy=0,target=scrollState(window.scrollY,hero.offsetHeight,reduced()),lastPaint=-Infinity,lastPaintGPU=-Infinity,atlas=null,failed=false,quality=1,frames=[],frameCount=0,painted=0;
 function show(mode){root.dataset.renderer=mode;poster.classList.add('live');if(mode==='webgl2'){gpuCanvas.style.visibility='visible';fallbackCanvas?.remove();fallbackCanvas=null}}
 function makeAtlas(){return ['#175bff','#237bff','#189dff','#3eb7ff'].map(color=>Array.from({length:6},(_,k)=>{
  const a=document.createElement('canvas');a.width=a.height=96;const g=a.getContext('2d');if(!g)return a;
  g.strokeStyle='#102b79';g.lineWidth=2;g.beginPath();g.moveTo(48,31);g.quadraticCurveTo(51,60,48,94);g.stroke();
  g.fillStyle='#163a9c';for(const [x,y,angle] of [[37,60,-.65],[59,72,.72]]){g.save();g.translate(x,y);g.rotate(angle);g.beginPath();g.ellipse(0,0,9,3,0,0,Math.PI*2);g.fill();g.restore()}
  g.translate(48,31);const glow=g.createRadialGradient(0,0,4,0,0,33);glow.addColorStop(0,color+'55');glow.addColorStop(.52,color+'22');glow.addColorStop(1,color+'00');g.fillStyle=glow;g.fillRect(-34,-31,68,64);const n=[5,6,5,7,6,8][k];for(let j=0;j<n;j++){g.save();g.rotate(j*Math.PI*2/n+k*.13+Math.sin(j*2.7+k)*.08);g.scale([.86,1,.76,.9,1.08,.72][k],1+.09*Math.sin(j+k));const gr=g.createLinearGradient(0,0,0,-29);gr.addColorStop(0,'#123dcc');gr.addColorStop(.38,color);gr.addColorStop(1,color);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-7,-8,-11,-25,-2,-29);g.bezierCurveTo(11,-31,10,-10,0,0);g.fill();g.restore()}
  g.fillStyle='#ffffff';g.beginPath();g.arc(0,0,3.8,0,Math.PI*2);g.fill();return a;
 }))}
 function schedule(){if(!raf&&!document.hidden&&!failed)raf=requestAnimationFrame(frame)}
 function resize(){const dpr=Math.min(devicePixelRatio||1,innerWidth<700?1.35:1.75,Math.sqrt(2800000/Math.max(1,innerWidth*innerHeight)))*quality,w=Math.max(1,Math.round(innerWidth*dpr)),h=Math.max(1,Math.round(innerHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}schedule()}
 function fallback(){
  if(raf)cancelAnimationFrame(raf);raf=0;
  try{renderer?.dispose()}catch{}renderer=null;gpuCanvas.style.visibility='hidden';
  if(!fallbackCanvas){fallbackCanvas=gpuCanvas.cloneNode(false);fallbackCanvas.id='garden-fallback';fallbackCanvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;visibility:visible';gpuCanvas.after(fallbackCanvas)}
  canvas=fallbackCanvas;poster.classList.remove('live');root.dataset.renderer='poster';
  try{ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');atlas=atlas||makeAtlas();if(!atlas[0][0].getContext('2d'))throw Error('Atlas unavailable')}catch{failed=true;canvas.style.visibility='hidden';return}
  failed=false;canvas.style.visibility='visible';quality=1;frames=[];last=null;resize();schedule()
 }
 function initGPU(){if(reduced())return false;try{renderer=createRenderer(gpuCanvas,groups,createFlowerMesh);canvas=gpuCanvas;ctx=null;failed=false;quality=1;frames=[];last=null;resize();return true}catch{renderer=null;return false}}
 function paint2D(cam,t){ctx.clearRect(0,0,canvas.width,canvas.height);const ground=ctx.createLinearGradient(0,cam.height*.46,0,cam.height);ground.addColorStop(0,'#090a1600');ground.addColorStop(.24,'#131522c0');ground.addColorStop(1,'#080e13');ctx.fillStyle=ground;ctx.fillRect(0,cam.height*.46,cam.width,cam.height*.54);let visible=0;
  for(const p of ordered){const wind=Math.sin(t*.78+p.phase+p.x*.16)*.065+Math.sin(t*.37+p.z*.27)*.025,q=project(cam,p.x+wind*p.size,p.y+p.size*.65,p.z);if(!q)continue;
   const z=p.size*cam.f*cam.height*.5/q[2]*1.18;if(q[0]+z<0||q[0]-z>cam.width||q[1]+z<0||q[1]-z>cam.height)continue;
   ctx.globalAlpha=1-Math.max(0,Math.min(1,(q[2]-8)/84))*.60;const img=atlas[p.color][p.species];
   if(z>18){ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(p.tilt*.65+wind);ctx.drawImage(img,-z*.5,-z*.5,z,z*1.35);ctx.restore()}else ctx.drawImage(img,q[0]-z*.5,q[1]-z*.5,z,z*1.35);visible++;
  }ctx.globalAlpha=1;return visible
 }
 function frame(ms){raf=0;if(document.hidden||failed)return;
  const still=reduced(),raw=last===null?0:ms-last,dt=Math.min(.06,raw/1000);last=ms;
  if(!still){for(const wave of [ripple,ripple2]){wave[2]=Math.min(3,wave[2]+Math.min(.1,raw/1000));if(wave[2]>=3)wave[3]=0}time+=dt;shotClock+=Math.min(.25,raw/1000);const damp=1-Math.exp(-dt*7),gesture=1-Math.exp(-dt*4.5);progress+=(target.progress-progress)*damp;sx+=(px-sx)*damp;sy+=(py-sy)*damp;ix+=(tx-ix)*gesture;iy+=(ty-iy)*gesture;weight+=(tw-weight)*gesture}else{progress=target.progress;sx=sy=weight=0}
  if(Math.abs(target.progress-progress)<.0002)progress=target.progress;
  if(ctx&&!still&&ms-lastPaint<30){schedule();return}lastPaint=ms;
  const stage=root.dataset.navigation==='stage',chapter=stage?Math.max(0,Math.min(4,Number(root.dataset.scenePosition)||0)):0;
  const cam=stage?livingCamera(canvas.width,canvas.height,sx,sy,chapter,shotClock,still):directedCamera(canvas.width,canvas.height,sx,sy,progress,shotClock,still);
  const flow=stage&&!still?worldFlow(chapter):{phase:0,energy:0,sign:1};
  const chapterLight=chapterIllumination(chapter);
  const travel=stage&&!still?Math.min(1,Number(root.dataset.sceneTravel)||0):0;
  // In settled secondary chapters the background stays alive at a bounded paint cadence.
  const idleStage=stage&&chapter>.98&&travel<.025&&weight<.03&&ripple[3]===0&&ripple2[3]===0;
  if(renderer&&!still&&idleStage&&ms-lastPaintGPU<32){schedule();return}lastPaintGPU=ms;
  if(stage&&!still&&chapter>.8){cam.x+=sx*.10*weight;cam.y+=sy*.065*weight;}
  const glowLift=stage&&!still?weight*.11+travel*.075+flow.energy*.19:0;
  try{if(renderer){const stats=renderer.draw(cam,still?0:time,quality<.85?'near':'hybrid',{interaction:[ix,iy,weight*(root.dataset.navigation==='stage'?1-.45*progress:1-progress)],ripple:still?[0,0,0,0]:ripple,ripple2:still?[0,0,0,0]:ripple2,neon:.90-.30*progress,bloom:.57-.23*progress+glowLift,adaptiveGlow:true,sceneFlow:[flow.phase,flow.energy,flow.sign],terrain:true,pollen:still?0:stage?.18+.57*(1-progress) +travel*.12+flow.energy*.22:.75*(1-progress),light:[-.55+.55*progress+(stage?ix*weight*.25:0),.79,-.44]});root.dataset.sceneBloom=String(stats.bloom);root.dataset.sceneNeon=(.90-.30*progress).toFixed(2);root.dataset.scenePollen=String(stats.pollen);root.dataset.sceneGroundTriangles=String(stats.groundTriangles);root.dataset.sceneContact=String(stats.contact);show('webgl2')}else if(ctx){if(!paint2D(cam,still?0:time))throw Error('No visible plants');show('canvas2d')}}catch{if(renderer){fallback();return}failed=true;poster.classList.remove('live');root.dataset.renderer='poster';canvas.style.visibility='hidden';return}
  const shot=transitionShot(progress,still),opacity=stage?Math.min(1.12,chapterLight+glowLift):shot.opacity;
  root.dataset.sceneIllumination=opacity.toFixed(3);
  canvas.style.transform=!stage&&shot.lift>0?'translate3d(0,'+(-36*shot.lift).toFixed(2)+'%,0)':'none';
  root.dataset.sceneLift=shot.lift.toFixed(3);
  root.style.setProperty('--field-lift',shot.lift.toFixed(3));
  root.dataset.sceneShot=Math.min(1,shotClock/4.2).toFixed(3);root.dataset.sceneCamera=[cam.x,cam.y,cam.z,cam.pitch].map(n=>n.toFixed(3)).join(',');
  canvas.style.filter='brightness('+opacity.toFixed(3)+')';root.style.setProperty('--touch-x',((ix+1)*50).toFixed(1)+'%');root.style.setProperty('--touch-y',((1-iy)*50).toFixed(1)+'%');root.style.setProperty('--touch-glow',(still?0:weight*.13).toFixed(3));root.dataset.sceneRippleAge=ripple[2].toFixed(3);root.dataset.sceneRippleStrength=(still?0:ripple[3]).toFixed(3);root.style.setProperty('--wave-x',((ripple[0]+1)*50).toFixed(1)+'%');root.style.setProperty('--wave-y',((1-ripple[1])*50).toFixed(1)+'%');root.style.setProperty('--wave-radius',(ripple[2]*43).toFixed(2)+'%');root.style.setProperty('--wave-energy',(still?0:ripple[3]*Math.exp(-ripple[2]*1.3)*.10).toFixed(3));root.dataset.sceneInteraction=weight.toFixed(3);root.dataset.sceneProgress=progress.toFixed(3);root.dataset.sceneQuality=quality.toFixed(2);root.dataset.scenePaints=String(++painted);
  if(renderer&&!still&&progress<.95&&raw>0&&raw<1000){frames.push(raw);if(frames.length>90)frames.shift();if(++frameCount%45===0&&frames.length>=40){const sorted=[...frames].sort((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)],next=qualityStep(quality,p95);root.dataset.sceneFrameP95=p95.toFixed(1);if(next!==quality){quality=next;frames=[];resize()}}}
  const moving= Math.abs(target.progress-progress)>.0002;
  const active=!still&&(target.progress<.999||moving||Math.abs(tw-weight)>.003||weight>.004||ripple[3]>0||ripple2[3]>0||stage);root.dataset.sceneActive=String(active);if(active)schedule();else last=null
 }
 function onScroll(){target=root.dataset.navigation==='stage'?{progress:Math.min(1,Number(root.dataset.scenePosition)||0)}:scrollState(window.scrollY,hero.offsetHeight,reduced());if(target.progress>.85&&root.dataset.navigation!=='stage'){tw=0;px=py=0}schedule()}
 window.addEventListener('scene-navigation',onScroll);window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',()=>{onScroll();resize()},{passive:true});
 function pulse(x,y,energy){ripple2=ripple;ripple=[x,y,0,energy];lastRipple=performance.now();lastWaveX=x;lastWaveY=y;schedule()}
 function point(e,down=false){
  if(reduced()||(target.progress>.85&&root.dataset.navigation!=='stage')||document.querySelector('dialog[open]'))return;
  tx=e.clientX/Math.max(1,innerWidth)*2-1;ty=1-e.clientY/Math.max(1,innerHeight)*2;
  if(e.pointerType==='mouse'){px=tx;py=-ty;tw=.65}else if(e.pointerType==='touch'||e.pointerType==='pen'){tw=1;if(root.dataset.navigation==='stage'){px=tx;py=-ty;if(down||(performance.now()-lastRipple>250&&Math.hypot(tx-lastWaveX,ty-lastWaveY)>.3))pulse(tx,ty,down?1:.72)}}
  schedule()
 }
 function release(){tw=0;px=py=0;schedule()}
 window.addEventListener('pointermove',e=>point(e),{passive:true});
 window.addEventListener('pointerdown',e=>{point(e,true);if(!reduced()&&root.dataset.navigation==='stage'&&e.pointerType==='mouse'&&!document.querySelector('dialog[open]'))pulse(tx,ty,.75)},{passive:true});
 window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()},{passive:true});
 window.addEventListener('pointercancel',release,{passive:true});
 window.addEventListener('touchmove',e=>{if(root.dataset.navigation==='stage'&&e.touches.length===1){const p=e.touches[0];point({clientX:p.clientX,clientY:p.clientY,pointerType:'touch'})}},{passive:true});
 window.addEventListener('touchend',release,{passive:true});window.addEventListener('touchcancel',release,{passive:true});
 document.addEventListener('pointerleave',release,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=null}else{onScroll();resize()}});
 function motionChange(){last=null;if(reduced()){tw=weight=0;px=py=0;shotClock=4.2;ripple=[0,0,3,0];ripple2=[0,0,3,0]}onScroll();if(!reduced()&&!renderer)initGPU()}
 media.addEventListener?.('change',motionChange);window.addEventListener('scene-motion-change',motionChange);
 gpuCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(renderer)fallback()});gpuCanvas.addEventListener('webglcontextrestored',()=>{if(!initGPU())fallback()});
 root.dataset.renderer='poster';onScroll();if(!initGPU())fallback();
}
if(typeof document!=='undefined')mount();
