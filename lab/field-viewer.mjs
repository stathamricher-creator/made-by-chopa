import {createField,cameraFor,project,groupField} from './field-layout.mjs';
import {createFlowerMesh} from './botanical-mesh.mjs';
import {createRenderer} from './field-renderer.mjs';
(function startField(){
 const $=s=>document.querySelector(s),mode=$('#mode'),pause=$('#pause'),metrics=$('#metrics'),status=$('#status'),timeline=$('#timeline'),lighting=$('#lighting'),transmission=$('#transmission'),occlusion=$('#occlusion');
 let canvas=$('#field'),renderer=null,ctx=null,raf=0,last=0,elapsed=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,px=0,py=0,sx=0,sy=0,lastReport=0,samples=[],progress=0;
 const rows=createField(),groups=groupField(rows),ordered=[...rows].sort((a,b)=>b.z-a.z);
 const colors=['#efede8','#d8c6f4','#c4e7df','#f2d1e0'],names=['#172f24','#223c2d'];
 const atlas=colors.map((color,c)=>Array.from({length:6},(_,k)=>{
  const a=document.createElement('canvas');a.width=a.height=96;const g=a.getContext('2d');if(!g)return a;
  g.strokeStyle=names[0];g.lineWidth=2;g.beginPath();g.moveTo(48,30);g.quadraticCurveTo(55,56,48,91);g.stroke();
  g.fillStyle=names[1];for(const [x,y,rot] of [[37,60,-.65],[59,72,.72]]){g.save();g.translate(x,y);g.rotate(rot);g.beginPath();g.ellipse(0,0,9,3,0,0,7);g.fill();g.restore()}
  g.translate(48,31);let n=[5,6,5,7,6,8][k];for(let j=0;j<n;j++){g.save();g.rotate(j*Math.PI*2/n+k*.13);const gr=g.createLinearGradient(0,0,0,-29);gr.addColorStop(0,'#a49eae');gr.addColorStop(.4,color);gr.addColorStop(1,color);g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-7,-8,-11,-25,-2,-29);g.bezierCurveTo(11,-31,10,-10,0,0);g.fill();g.restore()}g.fillStyle='#b9aa77';g.beginPath();g.arc(0,0,3.8,0,7);g.fill();return a;
 }));
 function fallback(reason){renderer?.dispose();renderer=null;const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;ctx=canvas.getContext('2d');mode.value='sprites';mode.disabled=true;lighting.disabled=transmission.disabled=occlusion.disabled=true;status.textContent=ctx?'Canvas 2D · GPU недоступен: '+reason:'Графика недоступна';document.documentElement.dataset.renderer=ctx?'canvas2d':'none';resize()}
 function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,innerWidth<700?1.5:1.75);const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(w>0&&h>0){canvas.width=w;canvas.height=h}schedule()}
 function fallbackDraw(cam,t){ctx.clearRect(0,0,canvas.width,canvas.height);let visible=0;for(const p of ordered){
  const pt=project(cam,p.x+Math.sin(t*.75+p.phase+p.x*.16)*.085*p.size,p.y+p.size*.65,p.z);if(!pt)continue;
  const sz=p.size*cam.f*cam.height*.5/pt[2]*1.18;if(pt[0]+sz<0||pt[0]-sz>cam.width||pt[1]+sz<0||pt[1]-sz>cam.height)continue;
  ctx.globalAlpha=1-Math.max(0,Math.min(1,(pt[2]-8)/84))*.72;ctx.drawImage(atlas[p.color][p.species],pt[0]-sz*.5,pt[1]-sz*.5,sz,sz*1.35);visible++;
 }ctx.globalAlpha=1;return{instances:visible,calls:null,triangles:null}}
 function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
 function frame(ms){raf=0;if(document.hidden)return;let dt=last?Math.min(.06,(ms-last)/1000):0;last=ms;if(!paused)elapsed+=dt;const damp=paused?1:1-Math.exp(-dt*5);sx+=(px-sx)*damp;sy+=(py-sy)*damp;const target=Number(timeline.value)/100;progress+=(target-progress)*(paused?1:1-Math.exp(-dt*8));if(Math.abs(target-progress)<.0001)progress=target;const cam=cameraFor(canvas.width,canvas.height,sx,sy,progress);let stats;
  const start=performance.now();try{stats=renderer?renderer.draw(cam,elapsed,mode.value,{light:lighting.value==='back'?[.43,.39,.81]:[-.43,.79,-.44],transmission:transmission.checked?1:0,occlusion:occlusion.checked?1:0}):ctx?fallbackDraw(cam,elapsed):null}catch(e){fallback(e.message);return}
  samples.push(performance.now()-start);if(samples.length>120)samples.shift();
  if(stats&&(ms-lastReport>500||paused||!lastReport)){lastReport=ms;const sorted=[...samples].sort((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)];metrics.textContent=(renderer?'WebGL2 · '+stats.calls+' draw calls · '+stats.triangles.toLocaleString('ru-RU')+' triangles · ':'Canvas · ')+stats.instances+' растений · CPU submit p95 '+p95.toFixed(2)+' мс (не GPU/FPS)'}
  if(!paused)schedule()
 }
 function pointer(e){const r=canvas.getBoundingClientRect();px=(e.clientX-r.left)/r.width*2-1;py=(e.clientY-r.top)/r.height*2-1;schedule()}
 document.querySelector('.stage').addEventListener('pointermove',pointer,{passive:true});document.querySelector('.stage').addEventListener('pointerleave',()=>{px=py=0;schedule()});
 pause.textContent=paused?'Продолжить':'Пауза';pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Продолжить':'Пауза';last=0;schedule()};$('#reset').onclick=()=>{px=py=sx=sy=elapsed=progress=0;timeline.value=0;schedule()};mode.onchange=()=>{samples=[];schedule()};timeline.addEventListener('input',schedule);for(const control of [lighting,transmission,occlusion])control.addEventListener('change',schedule);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=0}else schedule()});addEventListener('resize',resize,{passive:true});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost')},{once:true});
 try{renderer=createRenderer(canvas,groups,createFlowerMesh);document.documentElement.dataset.renderer='webgl2';status.textContent='WebGL2 · experimental mesh / sprite comparison'}catch(e){fallback(e.message)}
 resize();
})();
