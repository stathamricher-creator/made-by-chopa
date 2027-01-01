// The plants and the rail belong to 1.0. Only settle the lens at the opening
// and allocate more of the existing mesh budget to visible, close corollas.
import {groupBotanicalField,meadowCamera,meadowFlight,project} from '../../1.0/lab/field-layout.mjs?v=0910';

const {sin,cos,min,max}=Math;
// Horizontal deflection per squared unit of height. The projected wind
// vector lives inside this ellipse, including two overlapping gestures.
export const MAX_BEND=.246;
export const MAX_DEPTH_BEND=.073;
export function openingWeight(chapter){
  const u=min(1,max(0,(chapter-.055)/.70));
  return 1-u*u*(3-2*u);
}
function start(width,height,chapter){
  return meadowFlight(meadowCamera(width,height,0,0,chapter,0,false,true),chapter,0);
}
export function steadyCamera(cam,chapter){
  const w=openingWeight(chapter);
  if(!w)return cam;
  const base=start(cam.width,cam.height,chapter);
  // Keep the 1.0 angle of view. A restrained truck and push-in leave the
  // motion of the petal tips legible. Rejoin the unmodified rail at C1.
  cam.x+=(base.x-cam.x)*(.971*w);
  cam.y+=(base.y-cam.y)*(.969*w);
  cam.z+=(base.z-cam.z)*(.952*w);
  cam.pitch+=(base.pitch-cam.pitch)*(.95*w);
  cam.f+=(base.f-cam.f)*(.945*w);
  return cam;
}

function head(p){
  // Exact neutral crown from the vertex shader, including age and lean.
  const h=(.96+.035*sin(p.species*2.7))*p.age,b=.09*sin(p.species*1.3+.5);
  const x=b*cos(p.tilt)-h*sin(p.tilt),y=h*cos(p.tilt)+b*sin(p.tilt);
  const z=x*sin(p.rotation),a=-.55+.18*sin(p.phase);
  return [p.x+p.size*x*cos(p.rotation),p.y+p.size*(y*cos(a)-z*sin(a)),p.z+p.size*(y*sin(a)+z*cos(a))];
}
function collect(queue,upgrades,w,h,underBar,large,mid,small){
  // A tiny CPU coverage mask, once at layout time. A large flower entirely
  // behind its neighbours must not displace a visible one from the macro tier.
  const cam=start(w,h,0);
  cam.pitch=Math.atan(Math.tan(cam.pitch)-underBar/(h*cam.f));
  const cols=Math.ceil(w/8),rows=Math.ceil(h/8);
  const covered=new Uint8Array(cols*rows);
  const ranked=[];
  for(const entry of queue){
    const q=project(cam,...entry.center);
    if(!q)continue;
    const x=q[0]/8,y=q[1]/8,r=entry.p.size*cam.f*h*.026/q[2];
    if(r<2.1||x<-r||y<-r||x>cols+r||y>rows+r)continue;
    ranked.push({entry,x,y,r,d:q[2]});
  }
  ranked.sort((a,b)=>a.d-b.d);
  for(const flower of ranked){
    const {x,y,r}=flower;
    let seen=0;
    for(let j=max(0,Math.floor(y-r));j<=min(rows-1,y+r);j++){
      const dy=(j+.5-y)*1.31;
      for(let i=max(0,Math.floor(x-r));i<=min(cols-1,x+r);i++){
        const d=(i+.5-x)**2+dy*dy;
        if(d>r*r)continue;
        const k=j*cols+i;
        if(!covered[k])seen+=d<r*r*.30?1.8:1;
        if(d<r*r*.65)covered[k]=1;
      }
    }
    flower.score=seen;
  }
  ranked.sort((a,b)=>b.score-a.score);
  for(let i=0;i<min(small,ranked.length)&&ranked[i].score>=4;i++){
    const p=ranked[i].entry.p;
    const level=i<large?3:i<mid?2:1;
    if(level>(upgrades.get(p)??0))upgrades.set(p,level);
  }
}
export function openingGroups(rows){
  const original=groupBotanicalField(rows,{border:true});
  const candidates=[],upgrades=new Map(),bins=new Map();
  for(const g of original){
    for(const p of g.plants)if(p.z<7.25)candidates.push({p,center:head(p)});
  }
  // Compute a union once. Orientation changes and the Safari toolbar never
  // swap a mesh as it moves through the frame.
  collect(candidates,upgrades,390,844,0,8,31,86);
  collect(candidates,upgrades,393,852,154,8,31,86);
  collect(candidates,upgrades,1280,720,0,16,56,210);
  for(const g of original){
    for(const p of g.plants){
      const detail=max(g.detail,upgrades.get(p)??-1);
      const key=(detail+1)*6+g.species;
      if(!bins.has(key))bins.set(key,{detail,species:g.species,lod:detail<0?2:detail>=2?0:1,plants:[]});
      bins.get(key).plants.push(p);
    }
  }
  return [...bins.values()].sort((a,b)=>b.detail-a.detail||a.species-b.species);
}

// Bounds for the settled shot. Unlike the travel envelope they don't need
// room for an exhibition to rise. Both spheres include the entire touch
// response, so pointing at the field never forces a visibility rescan.
export function openingBounds(mesh,plants){
  const {positions:p,materials:m,species}=mesh;
  const h=.96+.035*sin(species*2.7),bend=.09*sin(species*1.3+.5);
  const drift=y=>Math.hypot(MAX_BEND*y*y*(1+.034*y),.68*MAX_BEND**2*y**3);
  let canopy=0,foliage=0;
  for(let i=0;i<m.length;i++){
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
    if(m[i]===0||m[i]===3){
      const r=Math.hypot(x-bend,z),rise=max(0,r-.026)**2*6.25;
      // The cup and its radius interpolate linearly. A convex norm cannot
      // exceed the larger endpoint, whether fully open or a closed bud.
      const dy=Math.abs(y-h)+.052;
      canopy=max(canopy,Math.hypot(r*1.03,dy+.041*rise),Math.hypot(r*.66,dy+.122*rise));
    }else{
      const d=Math.hypot(x,y,z);
      foliage=max(foliage,Math.hypot(x,y-.34,z)+drift(d));
    }
  }
  const spheres=new Float32Array(plants.length*8);
  let i=0;
  for(const plant of plants){
    const {x,y,z,rotation,tilt,phase,size,age}=plant;
    const axis=-.55+.18*sin(phase),a=-sin(tilt),b=cos(tilt);
    const ux=a*cos(rotation),uy=b*cos(axis)-a*sin(rotation)*sin(axis),uz=b*sin(axis)+a*sin(rotation)*cos(axis);
    const stem=.34*size*age;
    const center=head(plant);
    spheres[i++]=center[0];spheres[i++]=center[1];spheres[i++]=center[2];
    spheres[i++]=(canopy+drift(max(0,(center[1]-y)/size))+.004)*size;
    spheres[i++]=x+stem*ux;spheres[i++]=y+stem*uy;spheres[i++]=z+stem*uz;
    spheres[i++]=(foliage+.004)*size;
  }
  return spheres;
}
export function sphereVisible(p,data,i,pad){
  const x=data[i],y=data[i+1],z=data[i+2],bound=-pad-data[i+3];
  return p[8]*x+p[9]*y+p[10]*z+p[11]>=bound
    && p[12]*x+p[13]*y+p[14]*z+p[15]>=bound
    && p[17]*y+p[18]*z+p[19]>=bound && p[21]*y+p[22]*z+p[23]>=bound
    && p[1]*y+p[2]*z+p[3]>=bound && p[5]*y+p[6]*z+p[7]>=bound;
}
