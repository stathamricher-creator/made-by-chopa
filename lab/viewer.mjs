import {createFlowerMesh} from './botanical-mesh.mjs';
(function viewer(){
 const $=s=>document.querySelector(s), canvas=$('#view'), ctx=canvas.getContext('2d',{alpha:true}),metrics=$('#metrics'),status=$('#renderer'), species=$('#species'), detail=$('#detail'), angle=$('#angle'), elevation=$('#elevation');
 if(!ctx){status.textContent='Canvas недоступен. Основной сайт сохраняет независимый постер.';return}
 let mesh=null,wire=false,pending=false,drag=null;
 const palettes=[[.93,.91,.95],[.22,.36,.29],[.29,.43,.32],[.80,.70,.46]],tints=[[1,1,1],[1,.98,.89],[.90,.84,1],[.96,.97,1],[1,.87,.91],[.85,.99,.96]];
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function invalidate(){if(!pending){pending=true;requestAnimationFrame(draw)}}
 function regenerate(){mesh=createFlowerMesh(Number(species.value),Number(detail.value));metrics.textContent=mesh.petals+' лепестков\\n'+mesh.positions.length/3+' вершин\\n'+mesh.indices.length/3+' треугольников';invalidate()}
 function draw(){pending=false;if(!mesh)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),W=Math.round(rect.width*dpr),H=Math.round(rect.height*dpr);if(!W||!H)return;if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 const az=+angle.value*Math.PI/180,el=+elevation.value*Math.PI/180,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),dist=2.8,scale=Math.min(W,H)*1.78;
 const p=mesh.positions,n=mesh.normals,vs=[];
 for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1]-.57,z=p[i+2],x1=ca*x-sa*z,z1=sa*x+ca*z,y1=ce*y-se*z1,z2=se*y+ce*z1,d=dist-z2,f=scale/d;
 const nx=ca*n[i]-sa*n[i+2],nz1=sa*n[i]+ca*n[i+2],ny=ce*n[i+1]-se*nz1,nz=se*n[i+1]+ce*nz1;
 vs.push([W*.5+x1*f,H*.51-y1*f,d,nx,ny,nz]);}
 const tris=[],idx=mesh.indices;
 for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2],va=vs[a],vb=vs[b],vc=vs[c];tris.push([a,b,c,(va[2]+vb[2]+vc[2])/3]);}
 tris.sort((a,b)=>b[3]-a[3]);ctx.clearRect(0,0,W,H);
 for(const [a,b,c] of tris){const A=vs[a],B=vs[b],C=vs[c],material=mesh.materials[a];const nx=(A[3]+B[3]+C[3])/3,ny=(A[4]+B[4]+C[4])/3,nz=(A[5]+B[5]+C[5])/3;
 const diffuse=clamp(Math.abs(nx*-.38+ny*.77+nz*.51),0,1),shade=.36+.64*diffuse,pal=palettes[material],tint=material===0?tints[mesh.species]:[1,1,1];
 const rgb=pal.map((v,k)=>Math.round(255*clamp(v*tint[k]*shade,0,1)));
 ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.lineTo(C[0],C[1]);ctx.closePath();ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fill();ctx.strokeStyle=wire?'rgba(15,18,26,.42)':ctx.fillStyle;ctx.lineWidth=wire?.6*dpr:.4*dpr;ctx.stroke();
 }
 status.textContent='3D mesh · CPU projection · '+mesh.indices.length/3+' triangles';}
 species.addEventListener('change',regenerate);detail.addEventListener('change',regenerate);angle.addEventListener('input',invalidate);elevation.addEventListener('input',invalidate);
 $('#wire').addEventListener('click',()=>{wire=!wire;$('#wire').setAttribute('aria-pressed',String(wire));$('#wire').textContent=wire?'Скрыть сетку':'Показать сетку';invalidate()});
 $('#reset').addEventListener('click',()=>{angle.value=35;elevation.value=32;invalidate()});
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag=[e.pointerId,e.clientX,e.clientY,+angle.value,+elevation.value];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag[0]!==e.pointerId)return;angle.value=((drag[3]+(e.clientX-drag[1])*.6)%360+360)%360;elevation.value=clamp(drag[4]-(e.clientY-drag[2])*.3,8,80);invalidate()});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,()=>{drag=null});
 if(typeof ResizeObserver==='function')new ResizeObserver(invalidate).observe(canvas);else addEventListener('resize',invalidate,{passive:true});regenerate();
})();
