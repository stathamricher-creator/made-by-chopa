// Run with Node. No packages, network or WebGL context required.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createCinematicField, groupBotanicalField, meadowCamera, meadowFlight}
  from '../release/1.0/lab/field-layout.mjs';
import {openingBounds, openingGroups, openingWeight, steadyCamera, MAX_BEND, MAX_DEPTH_BEND}
  from '../release/1.3/lab/opening.mjs';
import {createFlowerMesh} from '../release/1.4/lab/botanical-mesh.mjs';
import {fieldFragment} from '../release/1.4/lab/field-shaders.mjs';
import {petalMap} from '../release/1.2/lab/petal-map.mjs';
import {phoneTier, mobileRenderProfile, settledInterval} from '../release/1.4/lab/cinematic-controller.mjs';

const rows=createCinematicField();
// The border is generated separately on each call. Check every property,
// including the transforms, species, maturity, colour and animation seed.
const original=groupBotanicalField(rows,{border:true});
const previous=new Map();
for(const g of original)for(const p of g.plants)previous.set(JSON.stringify(p),g.detail);
assert.equal(previous.size,11694);
const groups=openingGroups(rows);
const counts=[0,0,0,0,0];
for(const g of groups){
  counts[g.detail+1]+=g.plants.length;
  for(const p of g.plants){
    const key=JSON.stringify(p);
    assert.ok(previous.has(key),'new, moved or duplicate plant');
    assert.equal(p.species,g.species);
    assert.ok(g.detail>=previous.get(key),'a plant lost detail');
    previous.delete(key);
  }
  if(g.detail>=0){
    const spheres=openingBounds(createFlowerMesh(g.species,g.detail),g.plants);
    assert.equal(spheres.length,8*g.plants.length);
    assert.ok(spheres.every((n,i)=>Number.isFinite(n)&&(i%4!==3||n>0)));
  }
}
assert.equal(previous.size,0);
assert.deepEqual(counts,[9845,1346,400,75,28]);

for(let s=0;s<6;s++)for(let d=0;d<4;d++){
  const m=createFlowerMesh(s,d),n=m.materials.length;
  assert.ok(n<65536&&m.indices.length%3===0&&m.indices.every(i=>i<n));
  assert.equal(m.surfaceCode.length,n);
  assert.equal(m.positions.length,3*n);
  assert.ok(m.positions.every(Number.isFinite));
  assert.ok(m.uvs.every(u=>u>=0&&u<=1));
  if(d===3)assert.equal(m.stamens,3*m.petals+7);
  for(let i=0;i<n;i++){
    const k=3*i;
    assert.ok(Math.abs(Math.hypot(m.normals[k],m.normals[k+1],m.normals[k+2])-1)<1e-5);
    assert.equal(Math.floor(m.surfaceCode[i]),m.materials[i]);
  }
}
const map=petalMap();
assert.deepEqual(map.pixels,petalMap().pixels);
assert.equal(map.pixels.length,map.width*map.height*4);
assert.ok(!fieldFragment(false).includes('discard'));
assert.ok(fieldFragment(true).includes('discard'));
assert.equal(openingWeight(0),1);
assert.equal(openingWeight(.76),0);
// The maximum radial displacement in openingBounds uses the longer axis.
assert.ok(MAX_BEND>=MAX_DEPTH_BEND&&MAX_DEPTH_BEND>0);
for(const [w,h] of [[390,844],[393,852],[1280,720]]){
  for(const [chapter,t] of [[0,0],[.76,3],[1,8],[2,5],[4,18]]){
    const original=meadowFlight(meadowCamera(w,h,0,0,chapter,t,false,true),chapter,t);
    assert.deepEqual(steadyCamera({...original},chapter),original);
  }
}
assert.equal(mobileRenderProfile(1).scale,2);
assert.equal(phoneTier(1,45,0,1),1);
assert.equal(phoneTier(1,45,0,2),0);
assert.equal(phoneTier(0,34,3,0),1);
assert.equal(settledInterval(true,false,true,8001),32);
assert.equal(settledInterval(true,false,false,9000),0);
const root=new URL('../',import.meta.url);
for(const [version,page] of [['1.2','archive/1.2/index.html'],['1.3','archive/1.3/index.html'],['1.4','index.html']]){
  const html=readFileSync(new URL(page,root),'utf8');
  const files=new Set(html.match(/release\/1\.\d+\/[\w./-]+/g));
  assert.ok(files.has(`release/${version}/preview/scene.mjs`));
  if(page==='index.html'){
    const hero=html.split('<section class="hero"')[1].split('</section>')[0];
    assert.ok(!hero.includes('href="#works"')&&!hero.includes('Смотреть работы'));
    assert.match(html,/<nav id="site-nav".*href="#works"/);
  }
  for(const path of files)assert.ok(existsSync(new URL(path,root)),path);
}
const sky=new URL('release/1.4/preview/night-wind.css',root);
for(const [,file] of readFileSync(sky,'utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)){
  assert.ok(existsSync(new URL(file,sky)),file);
}
console.log('Opening OK · 11,694 original plants · 24 meshes · 103 detailed flowers · camera, material, cadence, assets');
