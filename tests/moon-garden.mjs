// Run with node tests/moon-garden.mjs. No GPU, build or downloads needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gardenCamera,plantGarden} from '../release/1.1/lab/lunar-field.mjs';
import {makeCorolla,ANEMONE,COSMOS,CUP,BUD,SPRAY} from '../release/1.1/lab/corolla.mjs';
import {meadowCamera,meadowFlight} from '../release/1.0/lab/field-layout.mjs';

const meshes=new Map();
for(const [width,height,budget] of [[390,844,110000],[727,1576,110000],[768,1024,160000],[1280,720,300000]]){
  const field=plantGarden(width/height);
  assert.deepEqual(field,plantGarden(width/height),'the first frame must be deterministic');
  for(const form of [ANEMONE,COSMOS,CUP,BUD,SPRAY]){
    assert(field.some(g=>g.form===form&&g.level>0&&g.plants.length));
  }
  let triangles=0;
  for(const {form,level,plants} of field){
    const key=form+10*level;
    if(!meshes.has(key)){
      const {vertices,indices}=makeCorolla(form,level);
      assert.equal(vertices.length%10,0);
      assert.equal(indices.length%3,0);
      assert(vertices.every(Number.isFinite));
      assert(indices.every(i=>i<vertices.length/10));
      for(let j=3;j<vertices.length;j+=10){
        assert(Math.abs(Math.hypot(vertices[j],vertices[j+1],vertices[j+2])-1)<.001,'bad normal');
      }
      meshes.set(key,indices.length/3);
    }
    for(const p of plants){
      assert(p.size>0&&p.rootY<p.y);
      assert([p.x,p.y,p.z,p.cr,p.sr,p.light,p.bend,p.phase,...p.tint].every(Number.isFinite));
    }
    triangles+=meshes.get(key)*plants.length;
  }
  assert(triangles<budget,'close garden triangle budget exceeded');
  for(const chapter of [0,.4,.779999,.78,1,1.7,2,3,4]){
    const camera=meadowFlight(meadowCamera(width,height,.1,.2,chapter,5,false,true),chapter,5);
    const copy=gardenCamera({...camera},chapter,5,5,.1,.2);
    for(const key of ['x','y','z','pitch','f']){
      assert(Number.isFinite(copy[key]));
      if(chapter>=.78)assert.equal(camera[key],copy[key],'do not move the portfolio camera');
      if(chapter===.779999)assert(Math.abs(camera[key]-copy[key])<1e-8);
    }
  }
  console.log(width+'×'+height,triangles,'close garden triangles');
}
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const [_,path] of html.matchAll(/(?:href|src|srcset)="\.\/(release\/1\.1\/[^"?]+)(?:\?[^"]*)?"/g)){
  assert(readFileSync(new URL('../'+path,import.meta.url)).byteLength>0,path+' missing');
}
