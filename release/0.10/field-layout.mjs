// Deterministic field layout and common camera for mesh and sprite comparisons.
export function createField(seed=2048,amount=1){
 if(!Number.isInteger(seed)||!Number.isFinite(amount)||amount<.25||amount>2)throw RangeError('invalid field settings');
 let state=seed>>>0;
 const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const rows=[];
 for(let zone=0;zone<3;zone++){
  const n=Math.round([128,440,8400][zone]*amount);
  const a=[3.3,10.5,26][zone],b=[10.5,26,86][zone];
  const cols=Math.ceil(Math.sqrt(n*2)),nr=Math.ceil(n/cols);
  const strata=Array.from({length:n},(_,i)=>i);
  if(zone>0)for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[strata[i],strata[j]]=[strata[j],strata[i]];}
  for(let i=0;i<n;i++){
   const ix=i%cols,iz=Math.floor(i/cols);
   const q=zone===0?(iz+.06+r()*.88)/nr:(strata[i]+r())/n;
   const z=zone===2?4.8+81.2*Math.pow(q,.83):a+(b-a)*q;
   const x=((zone===0?(ix+.08+r()*.84)/cols:(i+r())/n)-.5)*z*3.1;
   const ridge=.045*Math.pow(Math.abs(x),1.25)+.032*x+.38*Math.sin(x*.15+z*.10)+.22*Math.cos(z*.23-x*.14);
   const hue=r(),size=(.32+r()*.36)*(zone===0?1:zone===1?.98:.58+.31*Math.min(1,z/24));
   rows.push({x,y:ridge,z,size,age:.72+r()*.28,rotation:r()*Math.PI*2,tilt:(r()-.5)*.8,phase:r()*Math.PI*2,species:Math.floor(r()*6),color:hue<.78?0:hue<.9?1:hue<.96?2:3,lod:zone});
  }
 }
 return rows;
}
export function cameraFor(width,height,offsetX=0,offsetY=0,progress=0){
 if(!(width>0&&height>0))throw RangeError('invalid viewport');
 const clamp=t=>Math.max(0,Math.min(1,t));
 const ease=v=>{const x=clamp(v);return x*x*x*(x*(x*6-15)+10)};
 const t=clamp(Number.isFinite(progress)?progress:0);
 const approach=ease(t/.67),reveal=ease((t-.20)/.80),dolly=ease(t);
 const dip=approach*(1-reveal);
 const aspect=width/height,portrait=clamp((1.1-aspect)*1.5);
 const fov=51+portrait*6+5*dip-2*reveal;
 const f=1/Math.tan(fov*Math.PI/360);
 const ox=clamp((offsetX+1)/2)*2-1,oy=clamp((offsetY+1)/2)*2-1;
 const parallax=(1-reveal)*(.30-.13*portrait);
 return {width,height,aspect,f,x:ox*parallax+.16*dip,y:2.1+oy*parallax*.4-.48*dip+.25*reveal,z:1.04*dolly,pitch:-.075-.025*dip-.32*reveal};
}
export function project(camera,x,y,z){
 const dx=x-camera.x,dy=y-camera.y,dz=z-camera.z,c=Math.cos(camera.pitch),s=Math.sin(camera.pitch),v=dy*c-dz*s,d=dy*s+dz*c;
 if(d<=.2)return null;
 return [camera.width*.5+dx/d*camera.f*camera.height*.5,camera.height*.5-v/d*camera.f*camera.height*.5,d];
}
export function groupField(rows){
 const groups=Array.from({length:18},()=>[]);
 for(const p of rows)groups[p.lod*6+p.species].push(p);
 return groups.map((plants,i)=>({lod:Math.floor(i/6),species:i%6,plants}));
}
