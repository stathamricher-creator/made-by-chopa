import {cinematicHeight} from '../../1.0/lab/field-layout.mjs?v=0910';
import {ANEMONE,COSMOS,CUP,BUD,SEDGE,SPRAY,FOLIAGE} from './corolla.mjs?v=1100';

const {sin,cos,abs,min,max,PI}=Math;
export function ease(a,b,x){
  const t=min(1,max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function lens(aspect){
  const narrow=1-ease(.6,1.3,aspect);
  return {x:-.16,y:1.88,z:-.58,pitch:.052+.005*narrow,f:1.88-.12*narrow};
}

// Short, low dolly. Rejoin the existing rail before any portfolio controls rise.
export function gardenCamera(camera,chapter,seconds,t,lookX,lookY){
  if(chapter>=.78)return camera;
  const a=camera.aspect,ref=lens(a),travel=ease(0,5.6,seconds);
  const orbit=t*PI/14,pan=min(1,a);
  ref.x+=pan*(.065*travel+.089*sin(orbit)+.056*lookX);
  ref.z+=.105*travel+.058*sin(2*orbit);
  ref.y+=.028*travel+.016*sin(orbit*2)+.018*lookY;
  ref.pitch+=.003*sin(orbit)+.002*lookY;
  const k=ease(.03,.78,chapter);
  for(const key of ['x','y','z','pitch','f'])camera[key]=ref[key]+k*(camera[key]-ref[key]);
  return camera;
}

// Reflectance of the lit lobes. Pool warmer, paler petals below the moon.
const palette=[
  [.11,.28,.96], [.148,.469,1], [.39,.32,.96], [.24,.65,.99],
  [.60,.70,.99], [.098,.58,.96], [.32,.19,.85], [.411,.435,1]
];
export function plantGarden(aspect){
  let seed=873913;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const groups=new Map(),ref=lens(aspect),ox=ref.f/aspect;
  const cp=cos(ref.pitch),sp=sin(ref.pitch);
  function put(form,level,x,y,z,size,hue,light,tilt,lean,roll,rootY){
    const key=form+10*level;
    if(!groups.has(key))groups.set(key,{form,level,plants:[]});
    groups.get(key).plants.push({
      x,y,z,size,tint:palette[hue],light,tilt,lean,cr:cos(roll),sr:sin(roll),
      phase:2*PI*r(),rootY,bend:(r()-.5)*size*1.6
    });
  }
  // Principal flowers are blocked in the reference lens only once. Unproject
  // their crowns to different depths, then grow stems down to the actual hill.
  const spaces=[];
  function crown(u,v,d,radius,hue,form,light,tilt,lean,level){
    const slope=(1-2*v)/ref.f;
    const dz=d*(cp-sp*slope),x=ref.x+(2*u-1)*d/ox,z=ref.z+dz;
    const y=ref.y+d*(cp*slope+sp);
    const size=radius*2*d/ref.f;
    const h=cinematicHeight(x,z);
    if(y<h+.055)return;
    put(form,level,x,y,z,size,hue,light,tilt,lean,r()*2*PI,h-.055);
    spaces.push({u,v,radius:form===BUD?.41*radius:radius,d});
  }
  const portrait=aspect<.8;
  const main=portrait?[
    // x, y, depth, projected radius, colour, habit, light, tilt, roll
    [.301,.84,2.21,.113,1,ANEMONE,1.04,.47,-.145],
    [.785,.746,2.89,.089,7,COSMOS,1.09,.39,.09],
    [.853,.963,1.91,.116,0,ANEMONE,.91,.20,.14],
    [-.04,.698,3.8,.073,7,CUP,.91,.08,.28],
    [.509,1.018,1.83,.078,2,COSMOS,.86,.27,.25],
    [.42,.664,4.35,.054,3,ANEMONE,.92,.48,-.13],
    [.118,1.013,1.95,.09,7,CUP,.92,.16,-.1],
    [.991,.625,4.24,.036,4,ANEMONE,.9,.25,.16],
    [.586,.797,2.49,.054,3,BUD,.97,.01,-.27],
    [.142,.639,4.7,.035,3,BUD,.83,.06,.24],
    [.713,.630,5.1,.033,2,CUP,.87,.25,.14]
  ]:[
    [.199,.812,2.13,.156,1,ANEMONE,1.09,.49,-.375],
    [.764,.752,2.63,.139,7,COSMOS,1.06,.48,.33],
    [.583,.989,1.94,.14,0,CUP,.98,.46,.12],
    [.028,.987,1.98,.135,2,COSMOS,.81,.26,.17],
    [.946,.865,2.10,.153,0,ANEMONE,.89,.34,.32],
    [.353,.762,3.02,.088,2,CUP,1.02,.19,-.18],
    [.384,1.018,1.88,.152,3,COSMOS,.97,.41,-.14],
    [.061,.65,3.75,.084,7,CUP,.9,-.04,.24],
    [.942,.595,4.15,.079,1,CUP,1.06,.12,-.32],
    [.65,.70,3.94,.054,3,ANEMONE,.87,.29,-.06],
    [.486,.842,2.63,.068,1,ANEMONE,.86,.46,.17],
    [.263,.68,3.55,.066,0,COSMOS,.86,.41,-.09],
    [.814,.991,1.95,.098,2,ANEMONE,.86,.33,.15],
    [.558,.725,3.45,.052,0,COSMOS,.77,.24,.05],
    [.693,.89,2.41,.054,2,BUD,.97,.01,-.21],
    [.116,.636,3.3,.063,3,BUD,.91,.06,.45],
    [.831,.619,3.82,.047,3,BUD,.89,-.06,-.21],
    [.318,.889,2.32,.058,3,BUD,.78,-.06,.34]
  ];
  for(const item of main){
    // Leave room between the main corollas at in-between aspect ratios.
    const radius=item[3]*(portrait?min(1.05,aspect/.45):min(1,aspect/1.49));
    item[3]=radius;
    crown(...item,radius>.081?3:radius>.037?2:1);
  }
  function variety(x,z){
    const p=r(),drift=sin(1.4*x+z*.8)+.53*cos(1.2*z-x*3);
    return p<.045?4:p<.115?3:p<.21?7:p<.33?2:p<.4?5:p<.48?6:drift>.35?1:0;
  }
  // Use projected separation to leave space for the outlines and the stamens.
  // Three bands bridge the macro flowers to the far field with no LOD swaps.
  const width=min(2.4,max(.52,aspect));
  for(const [tries,lo,hi,base,span] of [[145,.70,1.115,.037,.037],[370,.608,1.08,.019,.027],[840,.575,.79,.010,.017]]){
    for(let i=0;i<tries*width;i++){
      const u=r()*1.23-.102,v=lo+(hi-lo)*r(),a=(2*u-1)*aspect;
      const hill=.047*min(1,a*a)+.027*Math.max(0,a);
      const screenV=v-hill;
      const rad=base+span*r(),bud=r()<.128;
      const footprint=bud?.38*rad:rad;
      if(spaces.some(p=>{
        const x=(u-p.u)*aspect,y=(screenV-p.v)*1.3;
        return x*x+y*y<(p.radius+footprint)**2*(p.radius>.079&&screenV>p.v?1.12:.84);
      }))continue;
      const d=(.83+.42*r())/max(.10,(2*v-1)/ref.f-Math.tan(ref.pitch));
      const x=ref.x+a*d/ref.f;
      const type=bud?BUD:r()<.32?COSMOS:r()<.42?CUP:ANEMONE;
      const hue=variety(x,d);
      const shine=.73+.38*r()+.10*sin(x*2.7-d*.77);
      crown(u,screenV,d,rad,hue,type,shine,(r()-.22)*.86,(r()-.5)*.95,rad>.052?2:rad>.021?1:0);
    }
  }
  // Lower tier of leaves and blue ground cover. Thin, curved reed clusters
  // interrupt the silhouette. No alpha-blended cards near the camera.
  for(let i=0;i<1280*width;i++){
    const d=2.14+Math.pow(r(),1.14)*12;
    const x=ref.x+(r()*2-1)*d*1.195/ox,z=ref.z+d;
    const h=cinematicHeight(x,z),strand=i%3===0;
    const patch=sin(x*2.7-.85*z)+.65*cos(4.5*x+z*2.33);
    const s=.086+.095*r()+.026*patch;
    if(strand){
      const size=(.193+.105*r())*(1+.085*patch);
      put(SEDGE,d<4?1:0,x,h+.19,z,size,0,.53+.4*r(),0,0,r()*PI,h-.05);
    }else{
      const y=h+.29+.36*r()+.085*patch;
      const form=r()<.6?ANEMONE:COSMOS;
      if(d<3.12)continue;
      const radius=ref.f*.57*s/d;
      const quality=radius>.032?1:0;
      put(form,quality,x,y,z,s*1.14,variety(x,z),.56+.42*r(),r()*.57,(r()-.5)*.87,r()*2*PI,h-.05);
    }
  }
  // Backlit leaf fans below the lower edge. Keep these out of the crowns.
  const beds=Math.round(32*width);
  for(let i=0;i<beds;i++){
    const d=2.01+r()*1.39,z=ref.z+d;
    const x=ref.x+(r()*2-1)*d*1.14/ox,ground=cinematicHeight(x,z);
    const size=.174+.078*r();
    put(FOLIAGE,2,x,ground+.23,z,size,0,.90+.36*r(),0,0,r()*PI,ground-.04);
  }
  // A low fringe remains in frame under a floating browser toolbar.
  if(portrait){
    crown(.19,1.119,1.48,.104,1,ANEMONE,.84,.25,-.2,2);
    crown(.742,1.124,1.69,.097,3,COSMOS,.86,.27,.12,2);
    crown(.355,.956,2.4,.046,0,CUP,.92,.16,-.25,2);
  }else{
    crown(.664,1.041,1.67,.084,7,ANEMONE,.83,.3,.07,2);
    crown(.254,1.024,1.72,.085,6,COSMOS,.91,.59,.19,2);
    crown(.864,.918,2.75,.059,3,ANEMONE,.78,.28,.09,2);
  }
  // Smaller pearl-coloured sprays break the scale of the main blooms.
  const sprigs=portrait?
    [[.105,.740,3.02,.067],[.61,.929,2.1,.066],[.586,.638,4.84,.041],[.977,.858,2.15,.059],
      [.025,.963,1.96,.044],[.254,.645,4.49,.051],[.697,.672,3.84,.045]]:
    [[.065,.718,3,.096],[.306,.984,2.05,.104],[.423,.676,3.9,.05],[.665,.932,2.4,.09],
      [.867,.669,3.47,.061],[.988,.976,2.15,.08],[.638,.639,4.12,.047],
      [.242,.676,3.13,.061],[.463,.942,2.48,.065],[.15,.589,4.22,.043]];
  for(const [u,v,d,rad] of sprigs){
    crown(u,v,d,rad,4,SPRAY,1.04,.35+r()*.36,(r()-.5)*.67,1);
  }
  return [...groups.values()].sort((a,b)=>b.level-a.level||a.form-b.form);
}
