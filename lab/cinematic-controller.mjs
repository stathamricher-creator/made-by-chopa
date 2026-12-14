import {createField,cameraFor,project,groupField} from './field-layout.mjs';
import {createFlowerMesh} from './botanical-mesh.mjs';
import {createRenderer} from './field-renderer.mjs';
export function scrollState(scroll,heroHeight,reduced=false){
 const h=Math.max(1,heroHeight||1),p=Math.max(0,Math.min(1,scroll/(h*.92)));
 const smooth=p*p*(3-2*p);
 return {progress:reduced?0:p,opacity:1-.83*smooth};
}
function mount(){
 const canvas0=document.querySelector('#garden'),poster=document.querySelector('#garden-poster'),hero=document.querySelector('.hero');
 if(!canvas0||!poster||!hero)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const rows=createField(),groups=groupField(rows),ordered=[...rows].sort((a,b)=>b.z-a.z);
 let canvas=canvas0,renderer=null,ctx=null,raf=0,last=null,time=0,progress=0,px=0,py=0,sx=0,sy=0,target=scrollState(window.scrollY,hero.offsetHeight,media.matches),lastPaint=-Infinity,atlas=null,failed=false;
 function show(mode){document.documentElement.dataset.renderer=mode;poster.classList.add('live')}
 function makeAtlas(){
  return ['#f5f1e9','#d9c9ee','#c1e6e1','#efcfdc'].map(color=>Array.from({length:6},(_,k)=>{
    const a=document.createElement('canvas');a.width=a.height=96;const g=a.getContext('2d');if(!g)return a;
    g.strokeStyle='#224335';g.lineWidth=2;g.beginPath();g.moveTo(48,31);g.quadraticCurveTo(51,60,48,94);g.stroke();
    g.fillStyle='#284939';for(const [x,y,angle] of [[37,60,-.65],[59,72,.72]]){g.save();g.translate(x,y);g.rotate(angle);g.beginPath();g.ellipse(0,0,9,3,0,0,Math.PI*2);g.fill();g.restore()}
    g.translate(48,31);const n=[5,6,5,7,6,8][k];for(let j=0;j<n;j++){g.save();g.rotate(j*Math.PI*2/n+k*.13);const gr=g.createLinearGradient(0,0,0,-29);gr.addColorStop(0,'#a8a0b3');gr.addColorStop(.38,color);gr.addColorStop(1,color);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-7,-8,-11,-25,-2,-29);g.bezierCurveTo(11,-31,10,-10,0,0);g.fill();g.restore()}
    g.fillStyle='#c9b986';g.beginPath();g.arc(0,0,3.8,0,Math.PI*2);g.fill();return a;
  }))
 }
 function schedule(){if(!raf&&!document.hidden&&!failed)raf=requestAnimationFrame(frame)}
 function resize(){const dpr=Math.min(devicePixelRatio||1,innerWidth<700?1.35:1.75);const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(w>0&&h>0&&(canvas.width!==w||canvas.height!==h)){canvas.width=w;canvas.height=h}schedule()}
 function fallback(){
  if(raf)cancelAnimationFrame(raf);raf=0;
  try{renderer?.dispose()}catch{}renderer=null;poster.classList.remove('live');document.documentElement.dataset.renderer='poster';
  if(canvas===canvas0){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next}
  try{ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');atlas=makeAtlas();if(!atlas[0][0].getContext('2d'))throw Error('Atlas unavailable')}catch{failed=true;return}
  last=null;resize();schedule()
 }
 function paint2D(cam,t){
  ctx.clearRect(0,0,canvas.width,canvas.height);let visible=0;
  for(const p of ordered){
   const wind=Math.sin(t*.78+p.phase+p.x*.16)*.065+Math.sin(t*.37+p.z*.27)*.025;
   const q=project(cam,p.x+wind*p.size,p.y+p.size*.65,p.z);if(!q)continue;
   const z=p.size*cam.f*cam.height*.5/q[2]*1.18;if(q[0]+z<0||q[0]-z>cam.width||q[1]+z<0||q[1]-z>cam.height)continue;
   ctx.globalAlpha=1-Math.max(0,Math.min(1,(q[2]-8)/84))*.60;
   ctx.drawImage(atlas[p.color][p.species],q[0]-z*.5,q[1]-z*.5,z,z*1.35);visible++;
  }ctx.globalAlpha=1;return visible
 }
 function frame(ms){
  raf=0;if(document.hidden||failed)return;
  const reduced=media.matches,dt=last===null?0:Math.min(.06,(ms-last)/1000);last=ms;
  if(!reduced){time+=dt;const damp=1-Math.exp(-dt*7);progress+=(target.progress-progress)*damp;sx+=(px-sx)*damp;sy+=(py-sy)*damp}else{progress=target.progress;sx=sy=0}
  if(Math.abs(target.progress-progress)<.0002)progress=target.progress;
  if(ctx&&!reduced&&ms-lastPaint<30){schedule();return}
  lastPaint=ms;
  const cam=cameraFor(canvas.width,canvas.height,sx,sy,progress);
  try{
   if(renderer){renderer.draw(cam,time,'hybrid');show('webgl2')}
   else if(ctx){if(!paint2D(cam,reduced?0:time))throw Error('No visible plants');show('canvas2d')}
  }catch{if(renderer){fallback();return}failed=true;poster.classList.remove('live');document.documentElement.dataset.renderer='poster';return}
  canvas.style.filter='brightness('+target.opacity.toFixed(3)+')';
  document.documentElement.dataset.sceneProgress=progress.toFixed(3);
  if(!reduced)schedule()
 }
 function onScroll(){target=scrollState(window.scrollY,hero.offsetHeight,media.matches);schedule()}
 window.addEventListener('scroll',onScroll,{passive:true});
 window.addEventListener('resize',()=>{onScroll();resize()},{passive:true});
 window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!media.matches){px=e.clientX/Math.max(1,innerWidth)*2-1;py=e.clientY/Math.max(1,innerHeight)*2-1;schedule()}},{passive:true});
 document.addEventListener('pointerleave',()=>{px=py=0;schedule()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=null}else{onScroll();resize()}});
 media.addEventListener?.('change',()=>{last=null;onScroll()});
 canvas0.addEventListener('webglcontextlost',e=>{e.preventDefault();if(renderer)fallback()},{once:true});
 document.documentElement.dataset.renderer='poster';
 try{if(media.matches)throw Error('Reduced motion');renderer=createRenderer(canvas,groups,createFlowerMesh);resize()}catch{fallback()}
}
mount();
