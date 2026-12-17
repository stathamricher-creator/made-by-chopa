// Original, indexed studio objects. +Y up, the eye is on the -Z side.
// All transforms here are rigid. The vertex shader animates whole parts
// and keeps their normal frames consistent with their positions.
import {meadowExhibit} from './field-layout.mjs?v=0910';

export const FINISH = Object.freeze({
  silver:0, cobalt:1, glass:2, pearl:3, ink:4, champagne:5, light:6, iris:7,
  desktop:8, phone:9, lens:10, violet:11
});
const {silver,cobalt,glass,pearl,ink,champagne,light,iris,desktop,phone,lens,violet}=FINISH;
const TAU=Math.PI*2;
const {sin,cos,hypot}=Math;
const unit=([x,y,z])=>{const s=1/(hypot(x,y,z)||1);return [x*s,y*s,z*s]};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const offset=(p,a,t)=>[p[0]+a[0]*t,p[1]+a[1]*t,p[2]+a[2]*t];
const origin=[0,0,0];
function frame([x,y,z]=origin,[tx,ty,tz]=origin) {
  const a=cos(tx),b=sin(tx),c=cos(ty),d=sin(ty),e=cos(tz),f=sin(tz);
  return ([i,j,k],normal=false)=>{
    const l=a*j-b*k,m=b*j+a*k,u=c*i+d*m,v=c*m-d*i;
    return normal?[e*u-f*l,f*u+e*l,v]:[x+e*u-f*l,y+f*u+e*l,z+v];
  };
}
const identity=frame();
function combine(parent,local){
  return (v,n=false)=>parent(local(v,n),n);
}

export const FLOATS_PER_VERTEX=10;
function workshop(){
  const data=[],indices=[];
  let at=identity,part=0;
  function place(transform,group=0){at=transform;part=group}
  function point(p,n,m,u=0,v=0){
    const a=at(p),b=at(n,true);
    data.push(a[0],a[1],a[2],b[0],b[1],b[2],u,v,m,part);
    return data.length/FLOATS_PER_VERTEX-1;
  }
  function bridge(a,b,c,d){indices.push(a,b,c,a,c,d)}
  function stitch(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      bridge(a[i],a[j],b[j],b[i]);
    }
  }
  function cap(c,row,reverse=false){
    for(let j=0;j<row.length;j++){
      const a=row[j],b=row[(j+1)%row.length];
      indices.push(c,reverse?b:a,reverse?a:b);
    }
  }
  function facet(a,b,c,m,d){
    const n=unit(cross(sub(b,a),sub(c,a)));
    const i=point(a,n,m),j=point(b,n,m),k=point(c,n,m);
    if(d)bridge(i,j,k,point(d,n,m));
    else indices.push(i,j,k);
  }
  // Ring profiles supply both their radius and the radial/axial normal.
  function lathe(profile,m,segments=48,closed=false){
    let prev,first;
    for(const [r,z,nr,nz] of profile){
      const row=[];
      for(let j=0;j<segments;j++){
        const a=TAU*j/segments;
        row.push(point([r*cos(a),r*sin(a),z],[nr*cos(a),nr*sin(a),nz],m));
      }
      if(prev)stitch(prev,row);else first=row;
      prev=row;
    }
    if(closed)stitch(prev,first);
    return [first,prev];
  }
  function orb(r,m=glass,n=24,h=14){
    const rings=[];
    for(let i=1;i<h;i++){
      const a=Math.PI*i/h;
      rings.push([r*sin(a),-r*cos(a),sin(a),-cos(a)]);
    }
    const [a,b]=lathe(rings,m,n);
    cap(point([0,0,-r],[0,0,-1],m),a,true);
    cap(point([0,0,r],[0,0,1],m),b);
  }
  function torus(r,w,m,depth=w,n=56,cuts=10){
    const section=[];
    for(let i=0;i<cuts;i++){
      const a=TAU*i/cuts,s=cos(a)/w,t=sin(a)/depth,f=1/hypot(s,t);
      section.push([r+w*cos(a),depth*sin(a),s*f,t*f]);
    }
    lathe(section,m,n,true);
  }
  // Rounded solid with a curved edge, flat faces and wall normals.
  function tile(width,height,depth,radius,bevel,m,edge=m,cuts=5){
    const x=width/2,y=height/2,z=depth/2;
    const r=Math.min(radius,x*.999,y*.999),b=Math.min(bevel,r*.98,z*.98);
    const contour=[];
    for(let k=0;k<4;k++){
      const px=(k===1||k===2?-1:1)*(x-r),py=(k>=2?-1:1)*(y-r);
      for(let i=0;i<=cuts;i++){
        const a=Math.PI*.5*(k+i/cuts);
        contour.push([px,py,cos(a),sin(a)]);
      }
    }
    function row(q,sign,finish){
      const t=r-b+b*sin(q),d=(z-b+b*cos(q))*sign;
      return contour.map(([px,py,nx,ny])=>{
        const i=px+nx*t,j=py+ny*t;
        return point([i,j,d],[nx*sin(q),ny*sin(q),sign*cos(q)],finish,.5+i/(width-2*b),.5+j/(height-2*b));
      });
    }
    const sides=[];
    for(const sign of [-1,1]){
      const face=sign<0?m:edge;
      const front=row(0,sign,face);
      cap(point([0,0,z*sign],[0,0,sign],face,.5,.5),front,sign<0);
      let prev=edge===face?front:row(0,sign,edge);
      for(const q of [.55,1.08,Math.PI/2]){
        const next=row(q,sign,edge);
        stitch(prev,next);prev=next;
      }
      sides.push(prev);
    }
    stitch(...sides);
  }
  // Closed swept tube. Parallel transport is unnecessary for these curves:
  // their tangent is bounded away from the fixed guide direction.
  function sweep(path,width,height,twist,m,n=144,k=16){
    let first,prev;
    for(let i=0;i<n;i++){
      const t=TAU*i/n,p=path(t),axis=unit(sub(path(t+.0001),path(t-.0001)));
      const a=unit(cross(axis,[0,0,1])),b=cross(axis,a),row=[];
      const angle=twist(t);
      const left=offset(a.map(x=>x*cos(angle)),b,sin(angle));
      const up=cross(axis,left);
      for(let j=0;j<k;j++){
        const v=TAU*j/k;
        const q=offset(offset(p,left,cos(v)*width),up,sin(v)*height);
        const norm=unit(offset(left.map(x=>x*cos(v)/width),up,sin(v)/height));
        row.push(point(q,norm,m,t/TAU,j/k));
      }
      if(prev)stitch(prev,row);else first=row;
      prev=row;
    }
    stitch(prev,first);
  }
  function finish(){
    if(data.length/FLOATS_PER_VERTEX>65535)throw RangeError('Installation exceeds 16-bit index range');
    return {vertices:new Float32Array(data),indices:new Uint16Array(indices)};
  }
  return {place,orb,torus,tile,facet,sweep,lathe,finish};
}

function screens(s,id){
  const b=meadowExhibit(id,1),dir=id===1?-1:1;
  const w=b.width*.79,h=w/(id===2?16/9:1.6);
  const x=-dir*b.width*.104;
  const monitor=frame([x,.07,.07],[.01,-dir*.044,0]);
  const block=(tr,z,...args)=>{s.place(combine(tr,frame([0,0,z])));s.tile(...args)};
  block(monitor,.02,w+.164,h+.164,.134,.103,.034,silver);
  block(monitor,-.043,w+.121,h+.121,.032,.085,.014,ink);
  block(monitor,-.061,w+.004,h+.004,.008,.038,.002,desktop,ink);
  // Share the two screen planes with the accessible HTML controls.
  const quad=(tr,w,h,z)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>tr([i*w/2,j*h/2,z]));
  // A low milled edge and a recessed opening in the front of the notebook.
  s.place(frame([x,.07-h*.5-.125,-.29],[0,-dir*.044,0]));
  s.tile(w+.29,.115,1.04,.046,.026,silver);
  s.place(combine(frame([x,.07-h*.5-.125,-.29],[0,-dir*.044,0]),frame([0,.034,-.521])));
  s.tile(w*.16,.033,.014,.014,.005,ink);

  const mh=b.height*.735,mw=mh*390/844;
  const handset=frame([dir*b.width*.397,-b.height*.134,-.65],[.016,-dir*.16,-dir*.043]);
  s.place(handset,1);
  s.tile(mw+.12,mh+.12,.139,.161,.027,silver,silver,8);
  s.place(combine(handset,frame([0,0,-.071])),1);
  s.tile(mw+.081,mh+.081,.03,.146,.014,ink,ink,8);
  s.place(combine(handset,frame([0,0,-.087])),1);
  s.tile(mw+.004,mh+.004,.006,.118,.002,phone,ink,8);
  for(const [x,y,l] of [[-1,.31,.16],[-1,.1,.16],[1,.155,.31]]){
    s.place(combine(handset,frame([x*(mw*.5+.061),y,0])),1);
    s.tile(.022,l,.042,.01,.006,silver,silver,2);
  }
  return [quad(monitor,w,h,-.065),quad(handset,mw,mh,-.09)];
}

// A polished radial cut. In contrast to smooth surfaces the facets have
// individual normals. Each silhouette is closed front-to-back.
function marquise(s,width,height,depth,m){
  const x=width*.5,y=height*.5,d=depth*.5;
  const tip=[0,y,0],foot=[0,-y,0],a=[-x,-y*.21,0],b=[x,-y*.21,0];
  const rim=[foot,a,tip,b];
  for(const side of [-1,1]){
    const center=[0,-y*.18,side*d];
    for(let i=0;i<4;i++)s.facet(rim[i],rim[(i+1)%4],center,m);
  }
}
function signature(s){
  // Eight fluted rays echo the logomark. Alternate a polished metal cut
  // with a split blue-glass ray and separate polished pin.
  for(let i=0;i<8;i++){
    const a=i*TAU/8,main=!(i%2),r=main?.57:.48;
    const spoke=frame(origin,[0,0,a]);
    s.place(combine(spoke,frame([0,r,0],[.22,main?.31:-.29,0])),i/8);
    marquise(s,main?.326:.26,main?1.02:.78,main?.46:.34,main?glass:silver);
    for(const side of [-1,1]){
      s.place(combine(spoke,frame([.097*side,.58,.035],[.15,-.2*side,-.155*side])),i/8);
      marquise(s,.079,main?.96:.63,.165,main?silver:cobalt);
    }
    s.place(combine(spoke,frame([0,main?1.145:.97,0])),i/8);
    s.orb(main?.042:.031,main?champagne:pearl,12,8);
  }
  s.place(frame([0,0,-.20]));
  s.torus(.216,.024,champagne);
  s.place(frame([0,0,-.19]));
  s.orb(.19,pearl,36,22);
}
function stair(s){
  const n=18;
  for(let i=0;i<n;i++){
    const k=i/(n-1),a=k*TAU*1.12-2;
    const r=.575-.06*k;
    s.place(frame([r*cos(a),k*1.68-.89,r*sin(a)],[0,-a,0]),k);
    s.tile(.84,.095,.284,.042,.018,i%5===0?silver:i%2?cobalt:glass,i%5===0?silver:glass,3);
  }
  s.place(frame([.224,1.078,-.455]),1);
  s.orb(.145,champagne,32,20);
}
function modules(s){
  for(let j=-1;j<=1;j++){
    const turn=frame([0,.485*j,0],[0,.25*j,0]);
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
      if(j===0&&x===0&&z===0)continue;
      s.place(combine(turn,frame([x*.49,0,z*.49])),(j+1)*.5);
      const color=j===x&&z===-1?pearl:j===0&&x===1&&z===0?champagne:
        (x+j+z)%3===0?silver:(j===0?cobalt:glass);
      s.tile(.465,.465,.465,.073,.064,color,color,3);
    }
  }
}
function motion(s){
  const path=t=>[.306*(sin(t)+2*sin(t*2)),.306*(cos(t)-2*cos(t*2)),.336*sin(t*3)];
  s.sweep(path,.218,.14,t=>t*2,iris,216,20);
  // A narrow parallel filament follows the same trefoil.
  const thread=t=>{const [x,y,z]=path(t);return [x*1.09,y*1.09,z-.25]};
  s.sweep(thread,.018,.018,()=>0,champagne,160,6);
}
function blossom(s){
  for(let j=0;j<3;j++){
    const count=[9,7,5][j];
    for(let i=0;i<count;i++){
      const a=i*TAU/count+.31*j,lean=[.53,.81,1.19][j]+.08*sin(i*3);
      const t=frame(origin,[0,0,a]);
      const petal=combine(t,frame([0,.17,-.07*j],[-lean,.28,.19]));
      const radius=.20-j*.011;
      // Revolved, tapered petal with an elliptical width and a rolled tip.
      const k=combine(petal,frame([0,.45-j*.04,0]));
      s.place((p,n)=>k(n?unit([p[0],(p[1]+5.34*p[1]*p[2])*radius/(.53-j*.04),p[2]*3]):
        [p[0],p[1]*(.53-j*.04)/radius,p[2]/3-.89*p[1]*p[1]],n),.21*j+i*.054);
      s.orb(radius,j===0?glass:j===1?violet:iris,14,14);
    }
  }
  s.place(frame([0,0,-.70]));
  s.orb(.205,champagne);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    s.place(frame([.247*cos(a),.247*sin(a),-.72-.05*cos(3*a)]));
    s.orb(.034,pearl,10,6);
  }
}
function aperture(s){
  s.place(identity);
  s.torus(.865,.135,ink,.235,80,16);
  s.torus(.728,.052,silver,.192);
  s.place(frame([0,0,-.17]));
  s.torus(.914,.025,silver,.05,80);
  s.torus(.819,.016,champagne,.028,80);
  for(let i=0;i<40;i++){
    const a=i*TAU/40;
    s.place(frame([.88*cos(a),.88*sin(a),-.22],[0,0,a]),i/40);
    s.tile(i%5?.038:.068,.013,.012,.005,.004,i%5?silver:champagne,silver,1);
  }
  for(let i=0;i<9;i++){
    const a=i*TAU/9;
    s.place(frame(origin,[0,0,a]),i/9);
    s.facet([-.10,.31,-.158],[.49,.18,-.082],[.49,.49,.012],[cobalt,ink][i%2],[0,.79,-.08]);
    s.facet([-.10,.31,-.158],[0,.79,-.08],[-.40,.61,-.045],silver);
  }
  s.place(frame([0,0,-.112]));
  s.torus(.316,.025,silver);
  s.place(frame([0,0,-.074]));
  s.orb(.307,lens,44,26);
}
function compass(s){
  s.place(frame(origin,[.27,0,0]));
  s.torus(.79,.075,silver,.12,80,14);
  s.torus(.657,.022,glass,.064,72);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    s.place(frame([.668*cos(a),.65*sin(a),.18*sin(a)],[.25,0,a]),i/12);
    s.tile(i%3?.07:.15,.028,.052,.012,.009,i%3?silver:champagne,champagne,2);
  }
  for(let i=0;i<2;i++){
    const needle=frame(origin,[0,0,i*Math.PI-.58]);
    s.place(combine(needle,frame([0,.49,-.235],[.14,.36,0])),i);
    marquise(s,.42,1.26,.196,i?pearl:cobalt);
  }
  s.place(frame([0,0,-.287]));
  s.orb(.14,champagne);
}
function stack(s){
  for(let i=0;i<4;i++){
    const k=i/3,level=frame([0,(k-.5)*1.44,0],[0,(k-.5)*.37,0]);
    s.place(combine(level,frame(origin,[Math.PI*.5,0,0])),k);
    s.tile(1.48,1.48,.13,.19,.035,[cobalt,silver,ink,glass][i]);
    for(const side of [-1,1])for(const x of [-1,1]){
      if(i<3){
        s.place(combine(level,frame([x*.49,.22,side*.49],[Math.PI*.5,0,0])),k);
        s.torus(.066,.031,i===1?champagne:silver,.19,16,8);
      }else{
        s.place(combine(level,frame([x*.49,.075,side*.49])),k);
        s.orb(.044,champagne,12,6);
      }
    }
    if(i===3){
      s.place(combine(level,frame([0,.078,0],[Math.PI*.5,0,Math.PI*.25])),1);
      s.tile(.60,.60,.073,.12,.021,iris,silver);
      s.place(combine(level,frame([0,.155,0],[Math.PI*.5,0,0])),1);
      s.torus(.156,.032,champagne);
    }
  }
}
function jewel(s){
  const cut=(i,r,y,a=0)=>[cos(TAU*i/12+a)*r,y,sin(TAU*i/12+a)*r];
  const root=[0,-.92,0],top=[0,.61,0];
  for(let i=0;i<12;i++){
    const a=cut(i,.91,.126),b=cut(i+1,.91,.126),c=cut(i+.5,.67,.462);
    const d=cut(i,.45,.61),e=cut(i+1,.45,.61);
    const a2=cut(i,.91,.092),b2=cut(i+1,.91,.092);
    s.facet(top,d,e,glass);
    s.facet(a,b,c,iris);
    s.facet(c,d,e,glass);
    s.facet(a,d,c,i%2?violet:glass);
    s.facet(b,c,e,i%2?glass:violet);
    s.facet(a,b,b2,silver,a2);
    const shoulder=cut(i+.5,.72,-.16);
    const split=cut(i,.44,-.45);
    const next=cut(i+1,.44,-.45);
    s.facet(a2,b2,shoulder,glass);
    s.facet(a2,split,shoulder,i%2?iris:glass);
    s.facet(b2,shoulder,next,i%2?glass:iris);
    s.facet(split,next,shoulder,i%2?violet:glass);
    s.facet(root,split,next,glass);
  }
  s.place(frame(origin,[1.15,.42,0]));
  s.torus(1.073,.028,champagne,.05,88);
  s.place(frame([.975,-.162,-.39]));
  s.orb(.087,pearl,20);
}
const models=[signature,stair,modules,motion,blossom,aperture,compass,stack,jewel];

export function installationMesh(id){
  if(!Number.isInteger(id)||id<0||id>=models.length+3)throw RangeError('Unknown exhibit');
  const studio=workshop();
  if(id<3){
    const planes=screens(studio,id);
    return {...studio.finish(),planes};
  }
  models[id-3](studio);
  return studio.finish();
}
