// Deterministic field layout and common camera for mesh and sprite comparisons.
export function createField(seed=2048,amount=1,dense=false){
 if(!Number.isInteger(seed)||!Number.isFinite(amount)||amount<.25||amount>2)throw RangeError('invalid field settings');
 let state=seed>>>0;
 const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const rows=[];
 for(let zone=0;zone<3;zone++){
  const n=Math.round((dense?[168,612,10690]:[128,440,8400])[zone]*amount);
  const a=[3.3,10.5,26][zone],b=[10.5,26,86][zone];
  const cols=Math.ceil(Math.sqrt(n*2)),nr=Math.ceil(n/cols);
  const strata=Array.from({length:n},(_,i)=>i);
  if(zone>0)for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[strata[i],strata[j]]=[strata[j],strata[i]];}
  for(let i=0;i<n;i++){
   const ix=i%cols,iz=Math.floor(i/cols);
   const q=zone===0?(iz+.06+r()*.88)/nr:(strata[i]+r())/n;
   const z=zone===2?4.8+81.2*Math.pow(q,.83):a+(b-a)*q;
   const x=((zone===0?(ix+.08+r()*.84)/cols:(i+r())/n)-.5)*z*3.1;
   const ridge=meadowHeight(x,z);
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

/** Director layer: a finite autonomous opening shot, then reversible scroll choreography.
 *  cameraFor remains the baseline laboratory camera for controlled comparisons.
 */
export function directedCamera(width,height,offsetX=0,offsetY=0,progress=0,seconds=4,still=false){
 const cam=cameraFor(width,height,offsetX,offsetY,progress);
 if(still)return cam;
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};
 const p=clamp(progress),opening=ease(seconds/4.2),live=1-ease(p/.85);
 const arc=Math.sin(Math.PI*ease(p));
 const drift=Math.sin(seconds*.22)*.10*live*opening;
 const fov=2*Math.atan(1/cam.f)*180/Math.PI+5*(1-opening)*live+3*arc;
 return {...cam,
  x:cam.x+(-.46*(1-opening)+drift)*live+.32*arc,
  y:cam.y-.58*(1-opening)*live-.25*arc,
  z:cam.z-.78*(1-opening)*live+.62*ease(p),
  pitch:cam.pitch+.055*(1-opening)*live-.055*arc,
  f:1/Math.tan(fov*Math.PI/360)
 };
}
/** Make the foreground read as separate close-up flowers, not uniform noise.
 * Keep deterministic plant IDs, group structure and conservative depth range.
 */
export function createCinematicField(seed=2048,amount=1){
 const rows=createField(seed,amount,true).map(p=>{
  const flank=Math.abs(p.x)/p.z, foreground=1-Math.min(1,Math.max(0,(p.z-3.3)/9));
  const hero=foreground*Math.min(1,Math.max(0,(flank-.22)/.42));
  const variation=.5+.5*Math.sin(p.phase*2.7+p.x*.18);
  const distant=Math.min(1,Math.max(0,(p.z-25)/35));
  const accent=hero>.25&&variation>.48?(p.x<0?(variation>.78?2:1):(variation>.79?3:1)):p.color;
  const bank=.5+.5*Math.sin(p.x*.62+Math.sin(p.z*.28)*1.8+p.z*.17);
  const canopy=(p.lod===0?1.02:1.00)+bank*.19;
  return {...p,color:accent,size:p.size*canopy*(1+hero*(.12+.27*variation))*(1-.13*distant),
   y:cinematicHeight(p.x,p.z)};
 });
 // Reallocate distant impostors into a continuous, irregular foreground carpet.
 // This keeps the total instance budget constant rather than multiplying density.
 let state=(seed^0x73c2a419)>>>0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const n=Math.round(780*amount),eligible=rows.map((p,i)=>p.lod===2&&p.z>35?i:-1).filter(i=>i>=0);
 const cols=Math.ceil(Math.sqrt(n*1.6)),depthRows=Math.ceil(n/cols);
 for(let i=0;i<Math.min(n,eligible.length);i++){
  const k=eligible[Math.floor(i*eligible.length/n)],p=rows[k];
  const q=(Math.floor(i/cols)+.1+.8*rand())/depthRows;
  const z=2.35+9.50*Math.pow(q,2.0);
  const lane=(i%cols+.07+.86*rand())/cols-.5;
  const x=(lane+Math.sin(z*.70+lane*8)*.038)*(z*2.40+.58*Math.exp(-z*.28));
  const v=rand(),h=rand(),size=(.23+.27*v)*(1+.20*Math.sin(x*.65+z))*(1+.07*Math.exp(-z*.28));
  rows[k]={...p,x,z,y:cinematicHeight(x,z),size,age:.85+.15*rand(),
   color:h<.72?0:h<.86?1:h<.95?2:3,lod:i%7===0?1:2};
 }
 return rows;
}

/** Shared height field: ground and plants agree at every world coordinate. */
export function meadowHeight(x,z){return .045*Math.pow(Math.abs(x),1.25)+.032*x+.38*Math.sin(x*.15+z*.10)+.22*Math.cos(z*.23-x*.14)}
export function cinematicHeight(x,z){
 const middle=.44*Math.exp(-Math.pow(x/(1.3+z*.13),2))*Math.exp(-Math.pow((z-10)/5.5,2));
 return meadowHeight(x,z)+.22*Math.sin(z*.24+x*.15)*(1-Math.min(1,Math.max(0,(z-3.3)/9)))+middle;
}
// A continuous camera, not a CSS translation of the canvas. Chapter zero
// has a slow orbit and breathing dolly; subsequent scenes keep subtle depth.
export function worldFlow(chapter){const n=Math.max(0,Math.min(4,chapter)),k=Math.min(3,Math.floor(n)),u=n-k;return {phase:u,energy:Math.sin(Math.PI*u)**2,sign:k%2===0?1:-1};}
export function livingCamera(width,height,offsetX=0,offsetY=0,chapter=0,seconds=4.2,still=false){
 const p=Math.max(0,Math.min(1,chapter)),cam=directedCamera(width,height,offsetX,offsetY,p,seconds,still);
 const portrait=Math.max(0,Math.min(1,(1.05-cam.aspect)*1.5));
 const live=1-p,phase=seconds*.48,arc=Math.sin(Math.PI*p);
 // Beyond the hero, each chapter is a distinct camera composition in the same world.
 const q=Math.max(0,Math.min(3,chapter-1)),a=Math.min(2,Math.floor(q)),u=q-a,v=u*u*(3-2*u);
 const shots=[[0,0,0,0,0],[.40,.26,-.32,.045,-.035],[-.34,.42,-.57,.09,.025],[.12,.10,-.18,.13,.06]];
 const shot=shots[a].map((n,i)=>n+(shots[a+1][i]-n)*v);
 cam.x+=shot[0];cam.y+=shot[1];cam.z+=shot[2];cam.pitch+=shot[3];cam.f*=1+shot[4];
 cam.pitch-=.048*portrait*live;
 if(still)return cam;
 // Move the eye through one world: a depth push, banking arc, then a soft optical release.
 const flow=worldFlow(chapter),bridge=flow.energy;
 cam.x+=flow.sign*.58*bridge;cam.y+=.36*bridge;cam.z+=.88*bridge;
 cam.pitch-=.095*bridge;cam.f*=1+.105*bridge;
 const intro=Math.min(1,seconds/4.2);const depth=.30+.70*live;
 cam.x+=intro*Math.sin(phase)*.34*depth + offsetX*(.10+.10*live);
 cam.y+=intro*Math.sin(phase*.73+.7)*.14*depth + .12*arc + offsetY*.035;
 cam.z+=intro*(.19*Math.sin(phase*.66)+.09*Math.sin(phase*1.17))*depth+.20*arc;
 cam.pitch+=intro*.016*Math.sin(phase*.86)*depth-.065*arc;
 cam.f*=1+.018*Math.sin(phase*.7)*depth+.07*arc;
 return cam;
}

/** A continuous physical camera rail through the SAME field. The first shot
 * matches the prior opening; five positions provide real parallax, not a canvas transform.
 * Coordinates are small world-unit offsets from the original living camera. */
export function meadowRail(chapter){
 const n=Math.max(0,Math.min(4,Number.isFinite(chapter)?chapter:0)),k=Math.min(3,Math.floor(n)),u=n-k;
 const t=u*u*u*(u*(u*6-15)+10);
 const shots=[[0,0,0,0,0],[.16,.19,-2.35,-.015,-.045],[-.24,.28,-3.02,.008,-.065],[.26,.32,-3.55,.025,-.075],[.03,.35,-3.90,.035,-.082]];
 const p=shots[k].map((x,i)=>x+(shots[k+1][i]-x)*t);
 const wave=Math.sin(Math.PI*u)**2;
 return {x:p[0]+(k%2===0?1:-1)*.22*wave,y:p[1]+.045*wave,z:p[2]-.11*wave,pitch:p[3]+.013*wave,f:p[4]-.012*wave};
}
export function meadowCamera(width,height,offsetX=0,offsetY=0,chapter=0,seconds=4.2,still=false,cinema=false){
 const n=Math.max(0,Math.min(4,chapter)),cam=livingCamera(width,height,offsetX*.82,offsetY*.82,0,seconds,still);
 if(still)return cam;
 const portrait=Math.max(0,Math.min(1,(1.05-cam.aspect)*1.5));
 const rail=meadowRail(n),drift=Math.min(1,seconds/4.2);
 cam.x+=rail.x*(1-.35*portrait)+drift*.07*Math.sin(seconds*.35+n*.5);
 cam.y+=rail.y+.035*offsetY*(1-.5*portrait);
 cam.z+=rail.z;
 cam.pitch+=rail.pitch+drift*.008*Math.sin(seconds*.4+n*.3);
 cam.f*=1+rail.f;
 // Low first shot over the petals, then a soft forward glide. Fade the
 // opening movement smoothly into the portfolio rail on early scroll.
 const opening=Math.max(0,Math.min(1,seconds/5.4)),ride=opening*opening*(3-2*opening);
 // Release the opening pose with zero initial velocity on the 3D rail.
 const heroWeight=cinema?1-exhibitEase(n):(1-Math.min(1,n))**3;
 cam.x+=heroWeight*(ride-.3)*.51;
 cam.y+=heroWeight*(-.22+.17*ride);
 cam.z+=heroWeight*(-.27+.82*ride);
 cam.pitch+=heroWeight*(-.01+.023*ride);
 // WebGL gallery: push through the valley before the exhibit lens takes over.
 // Keep the low eye between services too. The paired legacy controls retain their original crane.
 const low=cinema?1:0;
 if(low>0){
  const u=exhibitEase(n),sweep=4*u*(1-u);
  // Lead the turn with a low pass, then lift toward the gallery.
  // Both ends match the resting poses, even when scrolling in reverse.
  const turn=sweep*(1-2*u);
  const arc=Math.sin(Math.PI*ride)*heroWeight;
  cam.x+=(.76-.34*portrait)*sweep+(.48-.23*portrait)*turn-(.32-.15*portrait)*arc;
  cam.y+=.14*arc-.18*turn;
  cam.pitch-=.014*arc;
  cam.f*=1-.035*arc;
  cam.z+=low*((.26+.32*portrait)*(1-u)+4.35*u+.62*sweep+1.26*exhibitEase(n-1)+.52*exhibitEase(n-2));
  cam.f*=1+low*(.048*u-.072*sweep);
  cam.y+=low*((.20+.25*portrait)*(1-u)+.36*u-.25*sweep);
  cam.pitch+=low*((.061+.071*portrait)*(1-u)+.016*sweep-.025*u);
 }
 // Retreat, crane and tilt together: the physical field fills the viewport.
 const u=Math.min(1,n),cover=(1-low)*u*u*u*(u*(u*6-15)+10);
 const pitch=-Math.atan(1.13/cam.f),nearZ=2.45;
 const targetHeight=cinematicHeight(0,nearZ)+.40+(nearZ-cam.z)*Math.tan(-pitch+Math.atan(1.12/cam.f));
 cam.y+=(targetHeight-cam.y)*cover;
 cam.pitch+=(pitch-cam.pitch)*cover;
 return cam;
}

export function passage(chapter,approach){
 // One position on the scroll rail controls both the crest and its light.
 const u=exhibitEase(chapter),v=exhibitEase(approach);
 const bridge=4*u*(1-u),flare=4*v*(1-v);
 return {x:.86*bridge,z:2.6+5.1*u+2.5*v,
  strength:Math.min(1,.93*bridge+.84*flare),flare};
}

/** Front moves through the valley as the document advances, and reverses with it.
 * Signed scroll input is smoothed in the controller; no extra per-plant uniform. */
export function meadowFlow(chapter,travel=0,still=false,direction=1){
 const f=worldFlow(chapter),speed=Math.max(0,Math.min(1,Number.isFinite(travel)?travel:0));
 const dir=Math.max(-1,Math.min(1,Number.isFinite(direction)?direction:1));
 return {...f,sign:f.sign*dir,energy:still?0:f.energy*(.19+.78*speed)};
}

// The opening lens starts behind the first authored row. A separate low
// border fills that short strip, without moving or reclassifying the original
// 11,470 plants. The row spacing is irregular with no screen-space anchors.
export function meadowBorder(seed=6519){
 const TAU=2*Math.PI;
 let state=seed>>>0;
 const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const rows=[];
 for(let i=0;i<8;i++){
  const count=15+2*i;
  for(let j=0;j<count;j++){
   const z=.42+(.18+r()*.64+i)*.258;
   const x=-.62+((j+.08+r()*.84)/count-.5)*(3.58+1.98*z);
   const patch=.5+.5*Math.sin(2.4*x+z*2.7+.5*Math.cos(x*3.1));
   const species=Math.floor(r()*6);
   const size=(.26+.175*r())*(.82+patch*.24);
   const phase=r()*TAU;
   rows.push({x,y:cinematicHeight(x,z),z,size,phase,species,
    rotation:r()*TAU,tilt:(r()-.5)*.62,age:.80+.16*r(),
    lod:0,color:Math.floor(3.2*r()**2.5)});
  }
 }
 // Interleave shorter blooms between the original rows. Choose the most
 // open of a few deterministic sites, keeping every existing root in place.
 for(let i=0;i<48;i++){
  let x,z,best=-1;
  for(let n=0;n<12;n++){
   const a=-.52+(r()-.5)*2.65,b=.97+1.41*r();
   let gap=Infinity;
   for(const p of rows){
    const dx=p.x-a,dz=p.z-b;
    gap=Math.min(gap,dx*dx+dz*dz);
   }
   if(gap>best){best=gap;x=a;z=b;}
  }
  rows.push({x,y:cinematicHeight(x,z),z,size:.223+.105*r(),phase:r()*TAU,
   species:Math.floor(r()*6),rotation:r()*TAU,tilt:(r()-.5)*.49,
   age:.73+.19*r(),lod:0,color:Math.floor(3.9*r()**1.8)});
 }
 return rows;
}

// Static projected-size LOD: reserve full 3D detail for the nearest,
// most visible blossoms and upgrade previously flat close impostors.
// No plant is removed or relocated. Stable IDs mean no LOD popping on scroll.
export function groupBotanicalField(rows,{border=false}={}){
 // Worst-case apparent size across the opening camera and both screen orientations.
 const score=p=>p.size/Math.max(.9,p.z-.35)/(1+.35*Math.abs(p.x)/Math.max(1,p.z));
 const near=rows.filter(p=>p.lod===0).sort((a,b)=>score(b)-score(a));
 const impostors=rows.filter(p=>p.lod===2&&p.z<8&&Math.abs(p.x)<p.z*.85).sort((a,b)=>score(b)-score(a));
 const candidates=[...near,...impostors].sort((a,b)=>score(b)-score(a));
 const macro=new Set(candidates.slice(0,8));
 const high=new Set(candidates.slice(8,40));
 const medium=new Set(candidates.slice(40,150));
 const low=new Set(candidates.slice(150));
 const closeRelief=new Set(candidates.slice(150).filter(p=>score(p)>.073).slice(0,64));
 // Every potentially large close impostor receives a real mesh, not a billboard.
 const close=new Set(rows.filter(p=>p.lod===2&&p.z<11&&score(p)>.045));
 const bins=new Map();
 function assign(p,detail){
  const key=detail+':'+p.species;
  if(!bins.has(key))bins.set(key,{lod:detail<0?2:detail>=2?0:1,detail,species:p.species,plants:[]});
  bins.get(key).plants.push(p);
 }
 for(const p of rows){
  assign(p,macro.has(p)?3:high.has(p)?2:medium.has(p)||closeRelief.has(p)?1:p.lod===1||low.has(p)||close.has(p)?0:-1);
 }
 if(border)for(const p of meadowBorder())assign(p,1);
 // Opaque foreground first to reduce overdraw. Keep every instance.
 return [...bins.values()].sort((a,b)=>b.detail-a.detail||a.species-b.species);
}

export function meadowTrace(camera,index){const points=[],centerZ=[10,18,29][index],rx=[3.8,6.2,9.5][index],rz=[2.5,4,5.5][index];for(let i=0;i<=40;i++){const t=i/40*Math.PI*2,x=rx*Math.cos(t),z=centerZ+rz*Math.sin(t),p=project(camera,x,cinematicHeight(x,z)+.12,z);if(!p)return '';points.push((i?'L':'M')+(p[0]/camera.width*1000).toFixed(1)+' '+(p[1]/camera.height*1000).toFixed(1));}return points.join(' ')+'Z';}

// Fixed world-space anchors. Each plate rises vertically from its own terrain
// root; its base never follows the viewport or a DOM element.
export function meadowBoards(chapter,rise=1){
 const n=Math.max(1,Math.min(4,Math.round(chapter)||1));
 const q=Math.max(0,Math.min(1,Number.isFinite(rise)?rise:0));
 const layout=n===2?[{x:-.64,z:10.55,width:3.85,height:2.18,yaw:.075,tile:2,elevation:0},{x:.64,z:11.2,width:3.85,height:2.18,yaw:-.08,tile:3,elevation:2.36}]:[{x:-1.32,z:10.7,width:2.75,height:4.65+(n-1)*.34,yaw:.12,tile:(n-1)*2},{x:1.25,z:11.3,width:2.2,height:5.05+(n-1)*.34,yaw:-.15,tile:(n-1)*2+1}];
 return layout.map(b=>{
  const ground=cinematicHeight(b.x,b.z);
  // One shared physical stage: the left installation leads, the right follows.
  // Both reverse along the identical path and retain their ground coordinates.
  const delay=b.tile%2===0?0:.13;
  const u=Math.max(0,Math.min(1,(q-delay)/(1-delay)));
  const lift=u*u*u*(u*(u*6-15)+10);
  return {...b,ground,yaw:b.yaw+(n===2?(b.tile%2===0?-.29:.29)*(1-lift):0),bottom:ground+.43+(b.elevation||0)*lift-(1-lift)*(b.height+.65),rise:lift};
 });
}

// Four reversible process stations share the existing physical stage. The
// scroll timeline is continuous; there is no independent animation timer.
export function studioAssembly(rise,index=0){
 const q=Math.max(0,Math.min(1,Number.isFinite(rise)?rise:0)),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const t=smooth((q-.10-.06*index)/.70);
 return {entry:t,signal:smooth((q-.24-.06*index)/.64),trail:smooth(q/.65)*(1-smooth((q-.78)/.22))};
}
export function processStations(rise,progress){
 const q=Math.max(0,Math.min(1,Number.isFinite(rise)?rise:0)),p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
 return Array.from({length:4},(_,i)=>{const a=Math.max(0,Math.min(1,(q-i*.105)/.68));const entry=a*a*(3-2*a);const b=Math.max(0,Math.min(1,(p*1.35-i*.19)/.55));const build=b*b*(3-2*b);return {entry,build,side:i%2?1:-1};});
}

// The exhibit stays world-anchored. Its entry, pause and exit are controlled
// by the scroll distance between the viewport center and the editorial beat.
export function exhibitStoryboard(position,beats,viewport){
 const v=Math.max(1,viewport),limit=v*.54;
 let index=-1,distance=Infinity;
 for(let i=0;i<beats.length;i++){const d=position-beats[i];if(Math.abs(d)<Math.abs(distance)){index=i;distance=d;}}
 if(index<0||Math.abs(distance)>=limit)return {index:-1,lift:0,approach:0,distance:0};
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const signed=distance/limit,k=Math.abs(signed);
 // Leave a hold at the center, then let the camera back away before the
 // exhibit sinks. Reverse scrolling follows this exact same composition.
 const approach=signed<0?1-ease((k-.20)/.80):1-ease((k-.23)/.56);
 return {index,lift:1-ease((k-.45)/.55),approach,distance:signed};
}
// The same physical anchors, but a distinct cinematic identity for each work.
const GALLERY_ART=Object.freeze([
 Object.freeze({id:'account',arc:.58,glide:.10,aperture:.80,imageDelay:.13,corner:.10,trail:.17,ring:0,accent:Object.freeze([.36,.71,1.])}),
 Object.freeze({id:'nails',arc:-.46,glide:.035,aperture:.91,imageDelay:.075,corner:.19,trail:.34,ring:.065,accent:Object.freeze([.88,.63,.74])}),
 Object.freeze({id:'chopa',arc:.34,glide:.075,aperture:.86,imageDelay:.10,corner:.15,trail:.26,ring:-.045,accent:Object.freeze([.42,.59,1.])})
]);
export const STUDIO_ART=Object.freeze([
 ['Сайт-визитка','ЛИЧНЫЙ БРЕНД','Структура / адаптация / контакты','sites'],
 ['Лендинг','ПРЕЗЕНТАЦИЯ ПРОДУКТА','История / интерфейс / действие','sites'],
 ['Веб-сервис','ЦИФРОВАЯ СИСТЕМА','Запись / кабинеты / интеграции','sites'],
 ['3D и анимация','MOTION EXPERIENCE','Графика / движение / интерактив','motion'],
 ['Своя идея','CUSTOM PROJECT','Концепция / прототип / реализация','motion'],
 ['Задача','01 / DISCOVERY','Цель / аудитория / результат','process'],
 ['Направление','02 / ART DIRECTION','Стиль / структура / концепция','process'],
 ['Дизайн и разработка','03 / PRODUCTION','Интерфейс / анимация / функции','process'],
 ['Готовый проект','04 / DELIVERY','Тестирование / адаптация / запуск','process']
].map((a,i)=>Object.freeze({title:a[0],eyebrow:a[1],detail:a[2],kind:a[3],index:i,arc:i%2?-.46:.46,glide:.065,aperture:.84,imageDelay:.10,corner:.095,trail:.22,ring:0,accent:Object.freeze(i===3||i===4?[.53,.61,1.]:[.34,.72,1.])})));
export function galleryArt(index){const i=Math.max(0,Math.min(11,index|0));return i<3?GALLERY_ART[i]:STUDIO_ART[i-3]}
export function studioChapter(index){return index>=0&&index<9?(index<5?2:3):0}
export function studioExhibit(index,rise){const id=Math.max(0,Math.min(8,index|0)),art=STUDIO_ART[id],q=Math.max(0,Math.min(1,rise)),u=1-q,x=id%2? .09:-.09,z=10.4+2.35*u*u,width=5.1,height=2.86,ground=cinematicHeight(x,z);return {x,z,width,height,ground,yaw:(id%2?-.10:.10)+(id%2?-1:1)*.44*u*u,bottom:ground+.82-(height*.5+.32)*u,rise:q,tile:0,art};}

export function galleryAssembly(index,rise){
 const art=galleryArt(index),q=Math.max(0,Math.min(1,rise)),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 return {aperture:.09+.91*smooth(q/art.aperture),image:.07+.93*smooth((q-art.imageDelay)/(1-art.imageDelay)),edge:smooth((q-.08)/.60),retire:1-smooth((q-.63)/.37)};
}
export function meadowExhibit(index,rise){
 if(index>=3)return studioExhibit(index-3,rise);
 const id=Math.max(0,Math.min(2,index|0)),data=[
  {x:-.32,z:10.2,width:4.72,height:3.02,yaw:.15,tile:6},
  {x:.08,z:10.05,width:4.65,height:2.88,yaw:-.13,tile:7},
  {x:-.04,z:10.5,width:5.03,height:2.82,yaw:.095,tile:0}
 ][id];
 const lift=Math.max(0,Math.min(1,rise)),unfurl=1-lift,side=id===1?-1:1;
 const z=data.z+2.35*unfurl*unfurl,ground=cinematicHeight(data.x,z);
 // The aperture starts small among the flowers and travels forward while rising.
 return {...data,z,yaw:data.yaw+side*.44*unfurl*unfurl,ground,bottom:ground+.82-(data.height*.5+.32)*unfurl,rise:lift};
}
// Stationary endpoints prevent abrupt lens velocity on entering/leaving a shot.
// Complementary lens weights prevent a discontinuous cut when the outgoing
// case and incoming studio installation briefly overlap in scroll time.
// Continuous world-space light handoff; signed weights avoid a hard key-light flip.
export function atmosphereLens(portfolio,studio,portfolioSide,studioSide){
 const smooth=v=>{const x=Math.max(0,Math.min(1,Number.isFinite(v)?v:0));return x*x*(3-2*x)};
 const p=smooth(portfolio),s=smooth(studio),sum=p+s;
 return {turn:Math.max(p,s),side:(p*portfolioSide+s*studioSide)/Math.max(1,sum)};
}
export function studioLensWeight(studio,portfolio){
 const p=Math.max(0,Math.min(1,Number.isFinite(portfolio)?portfolio:0)),s=Math.max(0,Math.min(1,Number.isFinite(studio)?studio:0));
 return s*(1-p*p*(3-2*p));
}
export function exhibitEase(approach){
 const u=Math.max(0,Math.min(1,approach));
 return u*u*(3-2*u);
}
// The four projected corners depend only on the viewport and stationary artwork.
// Keep at most one viewport of poses (3 cases + 9 studio pieces).
const poses=new Map();
let poseWidth,poseHeight;
function arrivalPose(cam,index){
 if(cam.width!==poseWidth||cam.height!==poseHeight){
  poses.clear();poseWidth=cam.width;poseHeight=cam.height;
 }
 if(poses.has(index))return poses.get(index);
 const b=meadowExhibit(index,1);
 const targetZ=b.z-(index>=3?5.55:[4.85,4.95,5.70][index]);
 const aimY=b.bottom+b.height*.5;
 const targetY=cinematicHeight(b.x,targetZ)+1.32;
 const targetPitch=Math.atan2(aimY-targetY,b.z-targetZ)-.095;
 // Fit the true four corners of the work, rather than its decorative halo.
 const frame={...cam,x:b.x,y:targetY,z:targetZ,pitch:targetPitch,f:1};
 let fit=3.15;
 for(const side of [-1,1])for(const yy of [b.bottom,b.bottom+b.height]){
  const bx=side*b.width*.5;
  const q=project(frame,b.x+bx*Math.cos(b.yaw)-.054*Math.sin(b.yaw),yy,b.z-bx*Math.sin(b.yaw)-.054*Math.cos(b.yaw));
  if(!q)continue;
  const dx=Math.abs(q[0]-cam.width*.5),dy=q[1]-cam.height*.5;
  fit=Math.min(fit,cam.width*.465/Math.max(1,dx),(dy<0?.42:.30)*cam.height/Math.max(1,Math.abs(dy)));
 }
 const pose={b,aimY,targetZ,fit};
 poses.set(index,pose);
 return pose;
}
export function exhibitCamera(cam,index,approach){
 if(index<0||approach<=0)return cam;
 const p=exhibitEase(approach),{b,aimY,targetZ,fit}=arrivalPose(cam,index);
 const portrait=Math.min(1,Math.max(0,(1.05-cam.aspect)*1.5));
 const art=galleryArt(index),arc=Math.sin(Math.PI*p)**2*art.arc*(1-.32*portrait);
 // Each artwork has its own restrained approach arc, with the same settled framing.
 // Descend first, then travel forward at petal height, with a physically framed arrival.
 const descent=exhibitEase(Math.min(1,p/.58));
 const glide=p+art.glide*Math.sin(Math.PI*p)**2;
 const x=cam.x+(b.x-cam.x)*p+arc,z=cam.z+(targetZ-cam.z)*glide;
 const lowY=cinematicHeight(x,z)+1.32;
 const y=cam.y+(lowY-cam.y)*descent;
 const pitch=cam.pitch+(Math.atan2(aimY-y,Math.max(.4,b.z-z))-.095-cam.pitch)*descent;
 return {...cam,x,y,z,pitch,f:cam.f+(fit*(index===2||index>=3?.94:1)-cam.f)*p};
}

export function meadowFlight(cam,chapter,time,still=false,focus=0){
 if(still)return cam;
 const p=2*Math.PI*((Number.isFinite(time)?time:0)%24)/24;
 const u=Math.min(1,Math.max(0,chapter)),k=u*u*(3-2*u);
 const portrait=Math.min(1,Math.max(0,(1.05-cam.aspect)*1.5));
 const settled=Math.max(0,Math.min(1,focus)),orbit=1-.62*settled*settled*(3-2*settled);
 const a=(.74+.48*k)*(1-.53*portrait)*orbit,b=(.38+.25*k)*orbit;
 // An approach curve on the physical rail: reverses exactly when the visitor
 // scrolls back. Integer chapter compositions and the 24s idle orbit remain.
 const station=Math.max(0,Math.min(4,chapter)),fraction=station-Math.floor(station);
 const approach=Math.sin(Math.PI*fraction)**2,side=Math.floor(station)%2===0?1:-1;
 return {...cam,x:cam.x*(1-.82*portrait*k)-.06*portrait*k+a*Math.sin(p)+side*approach*(.30-.12*portrait),
  z:cam.z+b*(Math.cos(p)-1)-.37*approach,
  // A low, forward-facing interchapter glide; preserve every settled station.
  y:cam.y+(.12+.08*k)*Math.sin(p*2)*orbit-(.22+.16*portrait)*approach-.09*(1-k)*orbit*(1-Math.cos(p))+.065*(1-k)*Math.sin(p)*orbit+.07*approach*side,pitch:cam.pitch-.012*Math.sin(p)*orbit+.024*approach+.008*(1-k)*orbit*(1-Math.cos(p))-.009*(1-k)*Math.sin(p*2)*orbit+.006*side*approach};
}

// Project actionable points from the same world faces and UV positions as the
// case texture atlas; CSS conversion happens only at the UI boundary.
function meadowActionPoints(camera,chapter,rise,anchors){
 const boards=meadowBoards(chapter,rise);
 return anchors.map(([id,index,u,v])=>{
  const b=boards[index],x=(u/256-.5)*b.width,z=-.10,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  return {id,rise:b.rise,point:project(camera,b.x+x*c+z*s,b.bottom+(1-v/512)*b.height,b.z-x*s+z*c)};
 });
}
const CASE_ANCHORS=[['account',0,215,265],['nails',1,215,265],['chopa',1,215,426]];
const SERVICE_ANCHORS=[['sites',0,52,425],['motion',1,207,425]];
export const meadowCasePoints=(camera,rise)=>meadowActionPoints(camera,1,rise,CASE_ANCHORS);
export const meadowServicePoints=(camera,rise)=>meadowActionPoints(camera,2,rise,SERVICE_ANCHORS);

// CPU reference of the two-ring response; also used by the Canvas fallback.
export function natureWave(distance,age,strength){
 if(!Number.isFinite(distance)||!Number.isFinite(age)||!Number.isFinite(strength)||strength<=0||age<0||age>=3)return 0;
 const t=Math.max(0,Math.min(1,(age-2.15)/.85)),fade=1-t*t*(3-2*t),d=(distance-age*.92)/(.16+.075*age);
 return Math.exp(-d*d-age*.56)*fade*Math.min(1,strength);
}
export function natureGesture(distance,elapsed){
 const d=Math.max(0,Number.isFinite(distance)?distance:0),ms=Math.max(1,Number.isFinite(elapsed)?elapsed:1);
 return Math.max(.44,Math.min(.86,.48+.38*Math.min(1,d*260/ms)));
}
