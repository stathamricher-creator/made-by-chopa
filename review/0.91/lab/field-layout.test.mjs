import {meadowBorder,createField,createCinematicField,directedCamera,livingCamera,meadowCamera,meadowRail,meadowFlow,meadowTrace,meadowBoards,meadowCasePoints,meadowServicePoints,exhibitStoryboard,meadowExhibit,exhibitCamera,exhibitEase,meadowFlight,cinematicHeight,cameraFor,project,groupField,groupBotanicalField} from './field-layout.mjs';
import assert from 'node:assert/strict';
for(const density of [.25,1,2]){const rows=createField(2048,density);assert.deepEqual(rows,createField(2048,density));assert.equal(groupField(rows).flatMap(g=>g.plants).length,rows.length);for(const r of rows){assert(Object.values(r).every(Number.isFinite));assert(r.z>=3.3&&r.z<86&&r.species>=0&&r.species<6);for(const [w,h] of [[1440,810],[390,844],[1920,1080],[844,390]])for(const t of [0,.25,.5,.75,1])assert(project(cameraFor(w,h,0,0,t),r.x,r.y+r.size,r.z).every(Number.isFinite));}}
console.log('field layout tests passed: 3 densities, 4 viewport sizes, 5 timeline positions');

 // Sample the entire dolly, not only endpoints. Bound adjacent changes and
 // verify depth-dependent parallax in both orientations.
 for(const [w,h] of [[1440,810],[390,844],[844,390]]){
  let prev=null,maxDelta=0;
  for(let i=0;i<=1000;i++){
   const t=i/1000,cam=cameraFor(w,h,0,0,t);
   assert.deepEqual(cam,cameraFor(w,h,0,0,t));
   if(prev){const delta=Math.max(...['x','y','z','pitch','f'].map(k=>Math.abs(cam[k]-prev[k])));maxDelta=Math.max(delta,maxDelta);assert(delta<.012);}
   prev=cam;
  }
  const a=cameraFor(w,h,-1,0,0),b=cameraFor(w,h,1,0,0);
  const displacement=z=>Math.abs(project(a,0,1,z)[0]-project(b,0,1,z)[0]);
  assert(displacement(4)>displacement(30)*5);
  assert.equal(cameraFor(w,h,-1,0,1).x,cameraFor(w,h,1,0,1).x);
  console.log('Camera trajectory',w,h,{maxDelta,near:displacement(4),far:displacement(30)});
 }

for(const density of [.25,1,2]){
 const rows=createCinematicField(2048,density),base=createField(2048,density);
 assert.equal(rows.length,[168,612,10690].reduce((n,count)=>n+Math.round(count*density),0));assert.deepEqual(rows,createCinematicField(2048,density));
 assert(rows.filter(p=>p.z<9.3).length>base.filter(p=>p.z<9.3).length);
 for(const [w,h] of [[1440,810],[390,844],[844,390]])for(const t of [0,.3,.65,1]){
  const cam=directedCamera(w,h,0,0,t,4.2);for(const p of rows){const q=project(cam,p.x,p.y+p.size,p.z);assert(q&&q.every(Number.isFinite))}
 }
}
console.log('Reference-aligned foreground: denser cinematic coverage, deterministic distribution and valid camera projection');

for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const one=livingCamera(w,h,0,0,0,5),two=livingCamera(w,h,0,0,0,9);
 assert(Math.abs(one.x-two.x)>.08);
 assert.deepEqual(livingCamera(w,h,0,0,0,5,true),livingCamera(w,h,0,0,0,9,true));
 for(const p of createCinematicField())for(const t of [0,.5,1,4])assert(project(livingCamera(w,h,0,0,t,5),p.x,p.y+p.size,p.z)?.every(Number.isFinite));
}
console.log('Living camera: bounded idle motion, all chapters and static reduced motion passed');

for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 let prev=null,maxDelta=0;
 for(let i=0;i<=4000;i++){
  const chapter=i/1000,cam=meadowCamera(w,h,0,0,chapter,5);
  assert(Object.values(cam).every(Number.isFinite));
  if(prev){const delta=Math.max(...['x','y','z','pitch','f'].map(k=>Math.abs(cam[k]-prev[k])));maxDelta=Math.max(delta,maxDelta);assert(delta<.025);}
  prev=cam;
  const quiet=meadowFlow(chapter,0),moving=meadowFlow(chapter,1);
  assert(quiet.energy>=0&&moving.energy>=quiet.energy&&moving.energy<=.971);
  assert.equal(meadowFlow(chapter,1,true).energy,0);
 }
 for(let n=0;n<=4;n++)assert(meadowFlow(n,1).energy<1e-10);
 assert(meadowFlow(.5,1).energy>.7);
 assert.deepEqual(meadowCamera(w,h,0,0,.5,5,true),meadowCamera(w,h,0,0,.5,9,true));
 console.log('Continuous meadow camera and world crest',w,h,{maxDelta});
}

for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const shots=[0,1,2,3,4].map(n=>meadowCamera(w,h,0,0,n,5));
 assert(shots[4].z-shots[0].z< -3.8);
 assert(meadowRail(1).z< -2.3&&meadowRail(2).z< -3);
 assert.equal(meadowFlow(.5,1,false,-1).sign,-meadowFlow(.5,1,false,1).sign);
 const a=shots[0],b=shots[1];
 const drift=z=>{const p=project(a,.8,1.3,z),q=project(b,.8,1.3,z);assert(p&&q);return Math.hypot(p[0]-q[0],p[1]-q[1]);};
 assert(drift(4)>0&&drift(30)>0);
 assert(project(b,0,1.3,4)[2]>project(a,0,1.3,4)[2]);
 assert.deepEqual(meadowCamera(w,h,0,0,0,5,true),meadowCamera(w,h,0,0,4,5,true));
 console.log('Meadow travel',w,h,{depth:shots[4].z-shots[0].z,nearPixels:drift(4),farPixels:drift(30)});
}

const plants=createCinematicField(),botanical=groupBotanicalField(plants);
assert.equal(botanical.flatMap(x=>x.plants).length,plants.length);
assert.equal(new Set(botanical.flatMap(x=>x.plants)).size,plants.length);
assert(botanical.some(x=>x.detail>=1&&x.plants.some(p=>p.lod===2)));
assert(botanical.filter(x=>x.detail===3).reduce((a,b)=>a+b.plants.length,0)===8);
assert(botanical.filter(x=>x.detail===2).reduce((a,b)=>a+b.plants.length,0)===32);
assert(botanical.filter(x=>x.detail===-1).every(g=>g.plants.every(p=>!(p.z<11&&p.size/Math.max(.9,p.z-.35)/(1+.35*Math.abs(p.x)/Math.max(1,p.z))>.045))));
console.log('Botanical LOD preserves all plant IDs and promotes close impostors');

for(const [w,h] of [[1440,810],[390,844],[844,390]])for(const chapter of [1,2,3,4]){const cam=meadowCamera(w,h,0,0,chapter,5),y=z=>project(cam,0,cinematicHeight(0,z)+.4,z)[1]/h;assert(y(2.45)>1&&y(85)<.12&&y(8)>.30&&y(8)<.85);assert(meadowTrace(cam,1).startsWith('M'));}
console.log('Editorial meadow occupies whole viewport; ground ribbons use actual world projection');

for(let n=1;n<=4;n++){const low=meadowBoards(n,0),high=meadowBoards(n,1);assert.equal(high.length,2);for(let i=0;i<2;i++){assert.equal(low[i].ground,high[i].ground);assert.equal(low[i].x,high[i].x);assert.equal(low[i].z,high[i].z);assert(low[i].bottom+low[i].height<low[i].ground);assert(high[i].bottom>high[i].ground);assert(Math.abs(high[i].ground-cinematicHeight(high[i].x,high[i].z))<1e-10);}}
console.log('Standing boards rise from fixed terrain anchors');

for(const [w,h] of [[1440,810],[390,844],[844,390]])for(const chapter of [0,1,2,3,4]){
 const base=meadowCamera(w,h,0,0,chapter,5);
 assert.deepEqual(meadowFlight(base,chapter,0),meadowFlight(base,chapter,24));
 assert.deepEqual(meadowFlight(base,chapter,17,true),base);
 let last=null,min=Infinity,max=0;
 for(let i=0;i<=1440;i++){
  const cam=meadowFlight(base,chapter,i/60);
  if(last){const speed=Math.hypot(cam.x-last.x,cam.z-last.z)*60;min=Math.min(min,speed);max=Math.max(max,speed);}
  if(chapter>0&&chapter<4)for(const b of meadowBoards(chapter,1))for(const x of [-b.width/2,b.width/2])for(const y of [b.bottom,b.bottom+b.height]){
   const p=project(cam,b.x+x*Math.cos(b.yaw),y,b.z-x*Math.sin(b.yaw));assert(p[0]>=0&&p[0]<=w);
  }
  last=cam;
 }
 assert(min>.09&&max<.4);
}
console.log('Seamless continuous flight: 24s loop, bounded speed, motion-off preserves camera');

for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const cam=meadowCamera(w,h,0,0,1,5),first=meadowCasePoints(meadowFlight(cam,1,0),1),second=meadowCasePoints(meadowFlight(cam,1,6),1);
 assert.deepEqual(first.map(p=>p.id),['account','nails','chopa']);
 for(const a of [first,second])for(const p of a){assert.equal(p.rise,1);assert(p.point?.every(Number.isFinite));assert(p.point[0]>=0&&p.point[0]<=w);}
 assert(first.some((p,i)=>Math.abs(p.point[0]-second[i].point[0])>1));
 assert(meadowCasePoints(cam,0).every(p=>p.rise===0));
}
console.log('Case controls: genuine board face projection, moving camera and hidden lowered state');

for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const cam=meadowCamera(w,h,0,0,2,5);
 for(let t=0;t<24;t+=.25){
  const points=meadowServicePoints(meadowFlight(cam,2,t),1);
  assert.deepEqual(points.map(p=>p.id),['sites','motion']);
  for(const p of points){assert.equal(p.rise,1);assert(p.point?.every(Number.isFinite));assert(p.point[0]>=24&&p.point[0]<=w-24);assert(p.point[1]>=0&&p.point[1]<=h);}
  assert(Math.abs(points[0].point[0]-points[1].point[0])>=44);
 }
 assert(meadowServicePoints(cam,0).every(p=>p.rise===0));
}
console.log('Service actions: non-overlapping projected anchors throughout the flight');
for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const at=p=>meadowFlight(meadowCamera(w,h,0,0,p,5),p,3);
 let from=at(0);
 for(let i=1;i<=2000;i++){
  const to=at(i/500);assert([to.x,to.y,to.z,to.pitch].every(Number.isFinite));
  assert(Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z)<.07);
  assert(Math.abs(to.pitch-from.pitch)<.009);from=to;
 }
 const forward=[.92,1.37,1.85,2.4,3.54].map(at);
 const backward=[3.54,2.4,1.85,1.37,.92].map(at);
 assert.deepEqual(forward,backward.reverse());
}
console.log('Chapter approach rail is continuous and deterministic across portrait and desktop');
for(const [w,h] of [[1440,810],[390,844],[844,390]]){
 const marks=[h,h*2.10,h*3.20];
 assert.equal(exhibitStoryboard(h*1.55,marks,h).index,-1);
 const states=marks.map((m,i)=>{
  const c=exhibitStoryboard(m,marks,h);
  assert.deepEqual(c,{index:i,lift:1,approach:1,distance:0});
  assert.ok(Math.abs(exhibitStoryboard(m-.36*h,marks,h).lift-exhibitStoryboard(m+.36*h,marks,h).lift)<1e-12);
  const a=meadowExhibit(i,0),b=meadowExhibit(i,1);
  assert.equal(a.x,b.x);assert.ok(a.z>b.z+2&&b.bottom>b.ground);assert.ok(a.bottom+a.height*.5>a.ground);
  const base=meadowCamera(w,h,0,0,1.15,5),next=exhibitCamera(base,i,c.approach);
  assert.ok(next.z>base.z&&next.y<base.y);
  assert.equal(exhibitCamera(base,i,0),base);
  const center=project(next,b.x,b.bottom+b.height*.5,b.z);
  assert.ok(center&&center[0]>0&&center[0]<w&&center[1]>0&&center[1]<h);
  return b.tile;
 });
 assert.equal(new Set(states).size,3);
}
console.log('Exhibits: three unique world objects, blank handoffs, reversible camera and framing');
for(const [w,h] of [[1440,810],[390,844],[320,568]]){
 const beat=h*1.10,marks=[beat,beat+h*1.10,beat+h*2.20];
 assert(exhibitStoryboard(beat-.35*h,marks,h).approach<.65);
 assert.equal(exhibitStoryboard(beat+.09*h,marks,h).approach,1);
 const departing=exhibitStoryboard(beat+.36*h,marks,h);
 assert(departing.approach<.25&&departing.lift>.4);
 assert.equal(exhibitStoryboard(beat+.55*h,marks,h).index,-1);
 for(let i=0;i<3;i++){
  const base=meadowCamera(w,h,0,0,1.15,5),solid=meadowExhibit(i,1);
  assert.notEqual(meadowExhibit(i,.20).yaw,solid.yaw);
  const a=exhibitCamera(base,i,.99),b=exhibitCamera(base,i,1);
  assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.06);
  const aim=project(b,solid.x,solid.bottom+solid.height*.53,solid.z);
  assert(aim&&aim[1]>h*.15&&aim[1]<h*.55);
 }
}
console.log('Exhibit choreography: early approach, stable center hold, camera-first retreat and safe framing');

// Foreground must extend towards the camera; deterministic population retained.
for(const density of [.25,1,2]){
 const p=createCinematicField(2048,density);
 assert(p.filter(x=>x.z<2.55).length>=Math.floor(85*density));
 assert(p.every(x=>x.z>=2.35));
 assert.equal(groupBotanicalField(p).flatMap(g=>g.plants).length,p.length);
}
console.log('Luminous foreground: near depth, deterministic population and full LOD coverage');

for(const [w,h] of [[390,844],[1440,810]]){
 const cam=meadowCamera(w,h,0,0,1.2,5);
 const drift=focus=>Math.abs(meadowFlight(cam,1.2,6,false,focus).x-meadowFlight(cam,1.2,18,false,focus).x);
 assert(drift(1)<drift(0)*.4);
 assert.deepEqual(meadowFlight(cam,1.2,6,true,1),cam);
 assert.deepEqual(meadowFlight(cam,1.2,6,false,0),meadowFlight(cam,1.2,6));
}
console.log('Exhibit-focused flight remains reversible and reduces settled lateral drift.');

// Verify the same reverse route and stationary approach endpoints.
assert.equal(exhibitEase(0),0);assert.equal(exhibitEase(1),1);
assert.equal(exhibitEase(.5),.5);
assert(exhibitEase(.001)<.000004&&1-exhibitEase(.999)<.000004);
for(const [w,h] of [[320,568],[390,844],[1440,810],[844,390]])for(let id=0;id<3;id++){
 const cam=meadowFlight(meadowCamera(w,h,0,0,1.15,5),1.15,4);
 const at=x=>exhibitCamera(cam,id,x);
 const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z,a.pitch-b.pitch);
 assert.deepEqual(at(0),cam);
 assert(delta(at(0),at(.001))<.0001);
 assert(delta(at(.999),at(1))<.0001);
 const samples=Array.from({length:101},(_,i)=>i/100);
 assert.deepEqual(samples.map(at),samples.slice().reverse().map(at).reverse());
}
console.log('Exhibit camera ease: stationary endpoints, deterministic reverse and four viewport compositions');

for(const [w,h] of [[320,568],[390,844],[430,932]])for(let id=0;id<3;id++){
 const base=meadowFlight(meadowCamera(w,h,0,0,1.15,5),1.15,4);
 const c=exhibitCamera(base,id,1),b=meadowExhibit(id,1);
 assert(c.y<base.y-2.0,'portrait exhibit should descend towards petals');
 const top=project(c,b.x,b.bottom+b.height,b.z),bottom=project(c,b.x,b.bottom,b.z);
 assert(top&&bottom&&top[1]<bottom[1]&&top[1]>-h*.15&&bottom[1]<h*.87);
}
console.log('Portrait exhibit descends from crane height to a closer low-angle composition.');

for(const [w,h] of [[320,568],[390,844],[430,932],[1440,810]])for(let id=0;id<3;id++){
 const base=meadowFlight(meadowCamera(w,h,0,0,1.15,5),1.15,4),b=meadowExhibit(id,1),c=exhibitCamera(base,id,1);
 assert(Math.abs(c.y-cinematicHeight(c.x,c.z)-1.32)<.001);
 const early=exhibitCamera(base,id,.5);assert(early.y<base.y-1);
 const pts=[];for(const side of [-1,1])for(const yy of [b.bottom,b.bottom+b.height]){const x=side*b.width*.5;pts.push(project(c,b.x+x*Math.cos(b.yaw)-.054*Math.sin(b.yaw),yy,b.z-x*Math.sin(b.yaw)-.054*Math.cos(b.yaw)));}
 assert(pts.every(q=>q&&q[0]>w*.025&&q[0]<w*.975&&q[1]>h*.05&&q[1]<h*.83));
 const spanX=Math.max(...pts.map(q=>q[0]))-Math.min(...pts.map(q=>q[0]));const spanY=Math.max(...pts.map(q=>q[1]))-Math.min(...pts.map(q=>q[1]));
 assert(spanX>w*.65||spanY>h*.55);
}
console.log('Petal-level arrival and full artwork framing across four viewports');

// Reversible spatial assembly is monotone and has no hidden temporal state.
{const {processStations}=await import('./field-layout.mjs');const timeline=Array.from({length:101},(_,i)=>i/100);const forward=timeline.map(t=>processStations(t,t));assert.deepEqual(forward,timeline.slice().reverse().map(t=>processStations(t,t)).reverse());assert(forward[0].every(s=>s.entry===0&&s.build===0));assert(forward[100].every(s=>s.entry===1&&s.build===1));for(let i=1;i<forward.length;i++)for(let j=0;j<4;j++){assert(forward[i][j].entry>=forward[i-1][j].entry);assert(forward[i][j].build>=forward[i-1][j].build);}}
console.log('Spatial process stations: deterministic reversible rise and four sequential assembly phases');

assert(meadowExhibit(1,1).width>meadowExhibit(1,1).height,'nail case is landscape');
{const a=meadowBoards(2,0),b=meadowBoards(2,1);assert(a.every((p,i)=>p.x===b[i].x&&p.z===b[i].z&&p.yaw!==b[i].yaw));}
console.log('Landscape nail case and phone reveal at fixed world anchors');

assert(meadowBoards(2,1).every(b=>b.width>b.height));assert(meadowBoards(2,1)[1].bottom>meadowBoards(2,1)[0].bottom+1.5);
console.log('Landscape staggered service installations');

// Two-ring interaction envelope: bounded, smooth decay and independent origins.
{const {natureWave,natureGesture}=await import('./field-layout.mjs');assert.equal(natureWave(0,0,1),1);assert.equal(natureWave(2.76,3,1),0);assert(natureWave(2.75,2.99,1)<.001);for(let age=0;age<3;age+=.025){const centre=age*.92;const peak=natureWave(centre,age,.8);assert(peak>=0&&peak<=.8);assert(peak>=natureWave(centre+.15,age,.8));}assert(natureGesture(.5,300)>natureGesture(.2,600));assert(natureGesture(99,1)<=.86);assert(natureGesture(0,1)>=.44);}
console.log('Living Nature interaction: bounded travelling crest, smooth expiry and speed-sensitive gesture');

// Each case has an individual art direction, reversible assembly, unchanged endpoint coverage.
{const {galleryArt,galleryAssembly}=await import('./field-layout.mjs');const profiles=[0,1,2].map(galleryArt);assert.equal(new Set(profiles.map(p=>p.id)).size,3);assert.equal(new Set(profiles.map(p=>p.corner)).size,3);for(let id=0;id<3;id++){const start=galleryAssembly(id,0),end=galleryAssembly(id,1);assert(Math.abs(start.image-.07)<1e-8);assert(Math.abs(end.image-1)<1e-8&&Math.abs(end.aperture-1)<1e-8);let last=start;for(let i=1;i<=200;i++){const a=galleryAssembly(id,i/200);assert(a.image>=last.image&&a.aperture>=last.aperture&&a.retire<=last.retire);last=a;}}}
console.log('Spatial Gallery: three art directions, bounded and reversible image reveal');

{const {studioAssembly}=await import('./field-layout.mjs');for(let id=0;id<2;id++){const start=studioAssembly(0,id),end=studioAssembly(1,id);assert.deepEqual(start,{entry:0,signal:0,trail:0});assert.deepEqual(end,{entry:1,signal:1,trail:0});let last=start;for(let i=1;i<=200;i++){const a=studioAssembly(i/200,id);assert(a.entry>=last.entry&&a.signal>=last.signal);assert(a.trail>=0&&a.trail<=1);last=a;}}}
console.log('Living Studio: reversible staged service signal and light rail');

{const {studioExhibit,studioChapter,STUDIO_ART}=await import('./field-layout.mjs');assert.equal(STUDIO_ART.length,9);assert.equal(new Set(STUDIO_ART.map(a=>a.title)).size,9);for(let i=0;i<9;i++){assert.equal(studioChapter(i),i<5?2:3);const b=studioExhibit(i,1);assert(b.width>b.height);for(const [w,h] of [[320,568],[390,844],[1440,810],[844,390]]){const base=meadowCamera(w,h,0,0,i<5?2:3,5);const c=exhibitCamera(base,i+3,1);const pts=[];for(const side of [-1,1])for(const yy of [b.bottom,b.bottom+b.height]){const x=side*b.width*.5;pts.push(project(c,b.x+x*Math.cos(b.yaw)-.054*Math.sin(b.yaw),yy,b.z-x*Math.sin(b.yaw)-.054*Math.cos(b.yaw)));}assert(pts.every(q=>q&&q[0]>w*.025&&q[0]<w*.975&&q[1]>h*.05&&q[1]<h*.83));}}}
console.log('Nine landscape studio exhibits use the gallery camera and retain safe portrait framing');

{const {studioLensWeight}=await import('./field-layout.mjs');for(let s=0;s<=1;s+=.05){assert(Math.abs(studioLensWeight(s,0)-s)<1e-10);assert.equal(studioLensWeight(s,1),0);let last=s;for(let i=0;i<=1000;i++){const w=studioLensWeight(s,i/1000);assert(w<=last+1e-10&&w>=0&&last-w<.002);last=w;}}assert.equal(studioLensWeight(NaN,0),0);}
console.log('Continuous Cinema: complementary lens weights, continuous and bounded handoff');

{const {atmosphereLens}=await import('./field-layout.mjs');assert.deepEqual(atmosphereLens(0,0,1,-1),{turn:0,side:0});assert.equal(atmosphereLens(1,0,1,-1).side,1);assert.equal(atmosphereLens(0,1,1,-1).side,-1);let last=1;for(let i=0;i<=1000;i++){const t=i/1000,a=atmosphereLens(1-t,t,1,-1);assert(a.side<=last+1e-10&&last-a.side<.004);assert(a.turn>=0&&a.turn<=1);last=a.side;}}
console.log('Living Atmosphere: continuous signed key-light handoff');

{
 const {passage}=await import('./field-layout.mjs');
 for(const [w,h] of [[390,844],[1280,720],[844,390],[390,844]]){
  const at=t=>meadowFlight(meadowCamera(w,h,0,0,t,4,false,true),t,4);
  const ts=Array.from({length:1001},(_,i)=>i/500);
  const poses=ts.map(at);
  assert.deepEqual(poses,ts.slice().reverse().map(at).reverse());
  for(let i=1;i<poses.length;i++){
   const a=poses[i-1],b=poses[i];
   assert(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<.09);
   assert(Math.abs(b.pitch-a.pitch)<.005);
   if(i<=500)assert(b.y<3.6 && b.y>cinematicHeight(b.x,b.z)+.6);
  }
  assert(at(1).z>at(0).z+.5);
  // 0.88 extends the same low rail through the studio, including handoffs.
  for(let i=500;i<=2000;i++){
   const a=at(i/500),b=at((i+1)/500);
   assert(a.y<3.6 && a.y>cinematicHeight(a.x,a.z)+.60);
   assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.09);
  }
  assert.deepEqual(meadowCamera(w,h,0,0,.7,1,true,true),meadowCamera(w,h,0,0,0,1,true));
  for(let i=0;i<12;i++){
   const a=exhibitCamera(at(1),i,1);
   const b=exhibitCamera(at(2),i,1);
   for(const k of ['x','y','z','pitch','f'])assert(Math.abs(a[k]-b[k])<1e-10);
  }
 }
 for(const [chapter,approach] of [[0,0],[1,0],[1,1],[2,0]])assert.equal(passage(chapter,approach).strength,0);
 assert(passage(.5,0).strength>.9);
 assert(passage(1,.5).flare===1);
 assert.equal(passage(1,1).z,meadowExhibit(0,1).z);
}
console.log('0.87: low passage, reverse route, settled framing, reduced motion and spill envelope');

// The low front row is additive. Inspect identity, detail, world-space
// positions, seed reproducibility and finite projections at the opening.
const border=meadowBorder();
assert.deepEqual(border,meadowBorder());
assert.notDeepEqual(border,meadowBorder(1));
assert.equal(border.length,224);
const extended=groupBotanicalField(plants,{border:true});
assert.equal(extended.flatMap(g=>g.plants).length,11694);
const issued=new Map(extended.flatMap(g=>g.plants.map(p=>[p,g.detail])));
for(const g of botanical)for(const p of g.plants)assert.equal(issued.get(p),g.detail);
assert.equal(issued.size,11694);
const lens=meadowFlight(meadowCamera(1280,720,0,0,0,0,false,true),0,0);
let visibleBorder=0;
for(const p of border){
 assert.equal(p.y,cinematicHeight(p.x,p.z));
 assert(p.z>0&&p.z<2.5&&p.size>0&&p.size<.5);
 const screen=project(lens,p.x,p.y+p.size*.86,p.z);
 if(screen&&screen[0]>0&&screen[0]<1280&&screen[1]>540&&screen[1]<720)visibleBorder++;
}
assert(visibleBorder>35);
console.log('Opening border supplements all original plants without changing their detail',visibleBorder);
