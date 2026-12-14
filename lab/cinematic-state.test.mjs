import assert from 'node:assert/strict';
import {scrollState,qualityStep} from './cinematic-controller.mjs';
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
