import assert from 'node:assert/strict';
import {scrollState,qualityStep,transitionShot} from './cinematic-controller.mjs';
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
