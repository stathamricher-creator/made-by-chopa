import assert from 'node:assert/strict';
import {followSeconds,scrollState,qualityStep,transitionShot,mobileRenderProfile,renderTier,documentChapter,boardHandoff,accumulatePaintTime} from './cinematic-controller.mjs';
for(const h of [390,844,1080]){
 assert.deepEqual(scrollState(0,h),{progress:0,opacity:1});
 assert.equal(scrollState(h*.46,h).progress,.5);
 assert.equal(scrollState(h,h).progress,1);
 assert.equal(scrollState(h,h,true).progress,0);
 assert.equal(scrollState(-h,h).progress,0);
 assert(scrollState(h,h).opacity>=.16);
}
for(const q of [.7,.85,1]){assert(qualityStep(q,40)>=.7);assert(qualityStep(q,15)<=1);assert.equal(qualityStep(q,25),q)}
assert.equal(qualityStep(1,40),.85);assert.equal(qualityStep(.7,40),.7);
console.log('scene state: scroll bounds, reduced motion and adaptive quality passed');

assert.equal(transitionShot(0).lift,0);assert.equal(transitionShot(1).lift,0);assert(transitionShot(.53).lift>.99);assert.equal(transitionShot(.53,true).lift,0);
let prior=transitionShot(0);for(let i=1;i<=1000;i++){const next=transitionShot(i/1000);assert(next.lift>=0&&next.lift<=1);assert(Math.abs(next.lift-prior.lift)<.01);assert(next.opacity<=prior.opacity+1e-10);prior=next;}
console.log('Reversible shot: bounded continuous lift and settled/reduced-motion states passed');

assert.equal(renderTier(2,45),1);assert.equal(renderTier(1,45),0);assert.equal(renderTier(0,45),0);
assert.equal(renderTier(0,16,2),0);assert.equal(renderTier(0,16,3),1);
assert(mobileRenderProfile(0).scale>=1.65&&mobileRenderProfile(0).interval<=33.33);
assert(mobileRenderProfile(2).scale>mobileRenderProfile(1).scale);
console.log('Bounded mobile frame governor and recovery hysteresis passed');

assert.equal(renderTier(0,34,3),1);assert.equal(renderTier(0,37,3),0);

assert.equal(documentChapter(1500,[0,700,4000,7000,9000],800),1);
assert.equal(documentChapter(4000,[0,700,4000,7000,9000],800),2);
assert(documentChapter(3600,[0,700,4000,7000,9000],800)>1);
for(let y=0,last=0;y<=9000;y++){const p=documentChapter(y,[0,700,4000,7000,9000],800);assert(p>=last&&p-last<.01);last=p;}
console.log('Chapter approach windows preserve continuous native scroll');

// 0.50: forward, reverse, interrupted and reduced-motion installation handoffs.
let board={chapter:1,rise:1};
for(const goal of [2,3,1,0,3]){
 for(let i=0;i<100;i++){
  const prev=board;board=boardHandoff(board,goal,goal?1:0,1/60);
  assert(board.rise>=0&&board.rise<=1);
  if(prev.chapter!==board.chapter)assert(prev.rise<=.005);
 }
 assert.equal(board.chapter,goal);assert.equal(board.rise,goal?1:0);
}
assert.deepEqual(boardHandoff(board,1,1,1/60,true),{chapter:0,rise:0});
console.log('World installations: sequential grounded handoff, reversal and reduced motion passed');

// 30 Hz paint throttling must preserve 60 Hz simulation time, independent of
// skipped callbacks. A paused or blocked tab cannot accumulate an unbounded step.
let smooth={chapter:1,rise:0},throttled={chapter:1,rise:0},pending=0;
for(let i=0;i<60;i++){
 smooth=boardHandoff(smooth,1,1,1/60);pending=accumulatePaintTime(pending,1/60);
 if(i%2===1){throttled=boardHandoff(throttled,1,1,pending);pending=0;assert(Math.abs(smooth.rise-throttled.rise)<1e-10);}
}
assert.equal(accumulatePaintTime(.09,.06),.1);
console.log('Paint cadence preserves reveal timing and bounded catch-up');

assert.equal(mobileRenderProfile(0).scale,1.65);assert(mobileRenderProfile(1).scale>=1.85);assert(mobileRenderProfile(2).scale>=2);console.log('Retina minimum: never use the previous sub-CSS-pixel render scale');

// A dropped frame in document mode must advance the return as far as
// the outward trip, preserving the original 60 Hz curve and pause cap.
assert.equal(followSeconds(1600,'continuous'),.06);
assert.equal(followSeconds(1600,'stage'),.06);
assert.equal(followSeconds(1600,'document'),.5);
assert.equal(followSeconds(-1,'document'),0);
for(const ms of [0,16,30,50])assert.equal(followSeconds(ms,'continuous'),followSeconds(ms,'document'));
const approach=(p,target,ms)=>p+(target-p)*(1-Math.exp(-7*followSeconds(ms,'document')));
for(const ms of [20,100,250,500]){
 const n=500/ms;
 let forward=0,reverse=1;
 for(let i=0;i<n;i++){forward=approach(forward,1,ms);reverse=approach(reverse,0,ms)}
 assert(Math.abs(forward+reverse-1)<1e-12);assert(reverse<.04);
}
console.log('Document easing is independent of frame duration up to the catch-up bound');

import {phoneTier,readingInterval,settledInterval} from './cinematic-controller.mjs';
assert.equal(phoneTier(2,52,0,1),2);
assert.equal(phoneTier(2,52,0,2),1);
assert.equal(phoneTier(1,52,0,5),1);
assert.equal(phoneTier(1,16,2,0),1);
assert.equal(phoneTier(1,16,3,0),2);
assert.equal(readingInterval(true,true,1999),0);
assert.equal(readingInterval(true,true,2200),32);
assert.equal(readingInterval(true,false,3000),0);
assert.equal(readingInterval(false,true,3000),0);
console.log('Retina recovery, sustained pressure and idle reading cadence passed');

import {meteorPath} from './cinematic-controller.mjs';
for(const [w,h] of [[390,844],[1440,810],[844,390]]){
 for(const x of [1,w*.5,w-1]){
  const y=h*.37,{dx,dy,mirror}=meteorPath(x,y,w,h);
  assert(x+dx>0 && x+dx<w && dy>0 && y+dy<=h*.491);
  assert.equal(Math.sign(dx),-mirror);
 }
}

assert.equal(settledInterval(true,false,true,8000),0);
assert.equal(settledInterval(true,false,true,8100),32);
assert.equal(settledInterval(true,true,false,2300),32);
assert.equal(settledInterval(false,true,false,3800),32);
assert.equal(settledInterval(false,false,true,9000),0);
assert.equal(settledInterval(true,false,false,20000),0);
assert.equal(settledInterval(true,false,true,10),0);
console.log('Idle paint budget preserves the opening, camera movement and touch response');
