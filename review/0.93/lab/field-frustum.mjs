// Conservative bounds for the field shader. One box per mesh and input
// envelope. The six plane supports are shared by every plant in a batch.
// Values are in plant-local units, before applying instance size/position.
//
// [max x wind, max z wind, max petal response, max change in petal height]
const LIMITS=[
  [.255,.074,.040,.120], // breeze only
  [.555,.365,.475,.248], // residual wake or light hover
  [1.18,.930,1.000,.435] // full single impulse
];

export function motionEnvelope(optics){
  const touch=Math.abs(optics.interaction?.[2]??0);
  const waves=Math.abs(optics.ripple?.[3]??0)+Math.abs(optics.ripple2?.[3]??0);
  const passage=Math.abs(optics.passage?.strength??0);
  const travel=Math.abs(optics.sceneFlow?.[1]??0);
  const wake=Math.abs(optics.meadowWake?.[0]??0);
  return classify(optics,touch,waves,passage,travel,wake);
}
function classify(optics,touch,waves,passage,travel,wake){
  // A crest adds to the flow before the wake. Bound both radial impulses
  // separately because their lateral forces can add even at saturation.
  const flow=travel+passage;
  const wind=.223+.78*touch+.528*waves+.39*passage+.65*flow*Math.abs(optics.sceneFlow?.[2]??1)+.54*wake;
  const side=.048+.09*touch+.12*Math.min(1,waves)+.144*waves+.17*passage+.61*flow+.34*wake*Math.abs(optics.meadowWake?.[1]??0);
  const response=Math.min(1,.95*touch+.8*Math.min(1,waves)+.52*flow+.4*wake);
  const breath=.10+.22*response+.11*flow;
  for(let i=0;i<LIMITS.length;i++){
    const limit=LIMITS[i];
    if(wind<=limit[0]&&side<=limit[1]&&response<=limit[2]&&breath<=limit[3])return i;
  }
  // Strong overlapping input keeps the earlier wide GPU sphere.
  return -1;
}

// A gesture or wake near the camera cannot displace every plant equally.
// Refine only expensive mesh batches and only while a strong impulse is
// active. Fade envelopes can only reduce the true displacement. A small
// outward bias covers the shader's float32 rounding near each boundary.
function pulseLimit(w,x,y,aspect){
  if(!w||w[3]<=0)return 0;
  const dx=(x-w[0])*aspect,dy=y-w[1];
  const d=(Math.sqrt(dx*dx+dy*dy)-w[2]*.92)/(.16+.075*w[2]);
  return (Math.exp(-d*d-w[2]*.56)+.001)*Math.abs(w[3]);
}
export function localEnvelope(o,view,x,y,z,size){
  const dx=x-view[0],dz=z-view[2];
  let touch=0,waves=0,passage=0,travel=0,wake=0;
  if(o.interaction?.[2]>0||o.ripple?.[3]>0||o.ripple2?.[3]>0){
    const dy=y+size*.85-view[1];
    const d=Math.max(.2,dy*view[4]+dz*view[3]);
    const sx=dx*view[5]/d,sy=(dy*view[3]-dz*view[4])*view[6]/d;
    if(o.interaction?.[2]>0){
      const a=sx-o.interaction[0],b=sy-o.interaction[1];
      touch=(Math.exp(-9*(a*a+b*b))+.001)*o.interaction[2];
    }
    const ratio=view[6]/view[5];
    waves=pulseLimit(o.ripple,sx,sy,ratio)+pulseLimit(o.ripple2,sx,sy,ratio);
  }
  if(o.sceneFlow?.[1]>0){
    const f=o.sceneFlow,d=(z+f[2]*x*.16-(3+f[0]*26))/5.5;
    travel=(Math.exp(-d*d)+.001)*f[1];
  }
  if(o.passage?.strength>0){
    const a=x-o.passage.x,b=z-o.passage.z+.13*a*a;
    if(a*a*.0961+b*b*.4489<1.005)passage=o.passage.strength;
  }
  if(o.meadowWake?.[0]>0){
    const d=(dz-3.1)/3.2;
    wake=(Math.exp(-d*d-dx*dx/14.44)+.001)*o.meadowWake[0];
  }
  return classify(o,touch,waves,passage,travel,wake);
}

export function plantEnvelopes(mesh,plants,sprite){
  if(sprite)return LIMITS.map(([wind,side])=>{
    const f=1.28*1.28,x=.505+wind*f,z=.005+side*f;
    return [-x,x,-.08,1.28,-z,z];
  });
  const bend=.09*Math.sin(mesh.species*1.3+.5);
  const {positions:p,materials:m}=mesh;
  let radial=0,fixed=0,base=0,crown=0;
  for(let i=0,j=0;i<m.length;i++,j+=3){
    if(m[i]===0||m[i]===3){
      radial=Math.max(radial,Math.hypot(p[j]-bend,p[j+2]));
      crown=Math.max(crown,p[j+1]);
      if(p[j+1]<.44)return null;
    }else{
      fixed=Math.max(fixed,Math.hypot(p[j],p[j+2]));
      base=Math.max(base,p[j+1]);
      if(p[j+1]<0)return null;
    }
  }
  if(!Number.isFinite(radial))return null;
  // A spun crown stays inside a cylinder. Its axis follows the exact three
  // rotations of the vertex shader. Translation by the wind happens last.
  const boxes=LIMITS.map(()=>[0,0,0,0,0,0]);
  for(const plant of plants){
    const {age,tilt,rotation,phase}=plant;
    const c=Math.cos(tilt),s=Math.sin(tilt),lean=-.55+.18*Math.sin(phase);
    const x=-s*Math.cos(rotation),z=-s*Math.sin(rotation);
    const up=[x,c*Math.cos(lean)-z*Math.sin(lean),c*Math.sin(lean)+z*Math.cos(lean)];
    for(let i=0;i<boxes.length;i++){
      const box=boxes[i],[wind,side,response,breath]=LIMITS[i];
      const radius=Math.max(fixed,Math.abs(bend)+radial*(1.09+.23*response))+.002;
      const height=Math.max(base,crown+breath+.036)*age+.002;
      const h=Math.min(Math.hypot(height,radius),
        Math.max(0,up[1]*height)+radius*Math.sqrt(Math.max(0,1-up[1]*up[1])));
      const flex=h*h*(1+.125*h);
      for(let k=0;k<3;k++){
        const axis=up[k],end=height*axis;
        const arc=radius*Math.sqrt(Math.max(0,1-axis*axis));
        const swing=flex*(k===0?wind:k===2?side:0)+.004;
        box[2*k]=Math.min(box[2*k],Math.min(end,0)-arc-swing);
        box[2*k+1]=Math.max(box[2*k+1],Math.max(end,0)+arc+swing);
      }
    }
  }
  return boxes;
}

export function planeSupports(planes,box,out){
  for(let i=0,j=0;i<6;i++,j+=4){
    const x=planes[j],y=planes[j+1],z=planes[j+2];
    out[i]=Math.min(6.15,x*box[x<0?0:1]+y*box[y<0?2:3]+z*box[z<0?4:5]);
  }
}
