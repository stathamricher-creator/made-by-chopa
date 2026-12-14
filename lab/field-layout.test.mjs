import {createField,cameraFor,project,groupField} from './field-layout.mjs';
import assert from 'node:assert/strict';
for(const density of [.25,1,2]){const rows=createField(2048,density);assert.deepEqual(rows,createField(2048,density));assert.equal(groupField(rows).flatMap(g=>g.plants).length,rows.length);for(const r of rows){assert(Object.values(r).every(Number.isFinite));assert(r.z>=3.3&&r.z<86&&r.species>=0&&r.species<6);for(const [w,h] of [[1440,810],[390,844],[1920,1080],[844,390]])for(const t of [0,.25,.5,.75,1])assert(project(cameraFor(w,h,0,0,t),r.x,r.y+r.size,r.z).every(Number.isFinite));}}
console.log('field layout tests passed: 3 densities, 4 viewport sizes, 5 timeline positions');
