import {createFlowerMesh} from './botanical-mesh.mjs';
function verifyMesh(mesh){
  const n=mesh.positions.length/3;
  const ok=(b,msg)=>{if(!b)throw Error(msg)};
  ok(n>0&&n<65536,"vertex count");
  ok(mesh.normals.length===n*3&&mesh.uvs.length===n*2&&mesh.materials.length===n,"attribute sizes");
  ok(mesh.indices.length%3===0,"index count");
  ok(mesh.surfaceCode.length===n&&mesh.surfaceCode.every((x,i)=>mesh.materials[i]===0
    ? x>=0&&x<.5&&Number.isInteger(32*x) : x===mesh.materials[i]),"petal id encoding");
  const classes=new Set(mesh.materials);ok(classes.size===4&&[0,1,2,3].every(x=>classes.has(x)),"materials");
  ok(mesh.positions.every(Number.isFinite)&&mesh.normals.every(Number.isFinite)&&mesh.uvs.every(Number.isFinite),"finite");
  ok(mesh.uvs.every(x=>x>=0&&x<=1),"uv");
  let minArea=Infinity;
  for(let i=0;i<n;i++){const j=i*3;ok(Math.abs(Math.hypot(mesh.normals[j],mesh.normals[j+1],mesh.normals[j+2])-1)<1e-5,"unit normal")}
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];ok(a<n&&b<n&&c<n,"index range");
    const p=mesh.positions,u=[p[3*b]-p[3*a],p[3*b+1]-p[3*a+1],p[3*b+2]-p[3*a+2]],v=[p[3*c]-p[3*a],p[3*c+1]-p[3*a+1],p[3*c+2]-p[3*a+2]],area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;minArea=Math.min(minArea,area);ok(area>1e-10,"degenerate triangle");
  }
  let low=Infinity,high=-Infinity;for(let i=0;i<n;i++)if(mesh.materials[i]===0){const y=mesh.positions[3*i+1];low=Math.min(low,y);high=Math.max(high,y)}
  ok(high-low>.05,"petal depth");
  return {species:mesh.species,detail:mesh.detail,vertices:n,triangles:mesh.indices.length/3,petalDepth:+(high-low).toFixed(4),minArea:+minArea.toExponential(3)};
}
function runTests(create,verify){
  const results=[];
  for(let s=0;s<6;s++)for(let d=0;d<=3;d++){
    const mesh=create(s,d),other=create(s,d);if(!mesh.positions.every((x,i)=>x===other.positions[i])||!mesh.indices.every((x,i)=>x===other.indices[i]))throw Error("non-deterministic");results.push(verify(mesh));
  }
  for(const [s,d] of [[-1,2],[6,2],[1,-1],[1,4],[1.5,2]]){let failed=false;try{create(s,d)}catch(e){failed=e instanceof RangeError}if(!failed)throw Error("invalid parameters accepted")}
  return results;
}
console.table(runTests(createFlowerMesh,verifyMesh));

// Preserve the full tessellation of the predecessor. Check all six shapes at
// each tier, including the newly modelled pistil, anthers and secondary whorl.
for(let species=0;species<6;species++)for(let level=0;level<4;level++){
 const mesh=createFlowerMesh(species,level);
 const {materials,uvs,indices,petals,innerPetals,stamens}=mesh;
 const floor=[134,446,1794,4704][level]+(petals-5)*[16,30,154,504][level];
 if(indices.length/3<floor)throw Error('geometry regression');
 const corolla=[0,2,4,7][level];
 const expected=level>0&&[0,2,3,5].includes(species)?petals:0;
 if(innerPetals!==expected)throw Error('secondary whorl');
 const base=(1+[4,5,11,21][level])*(1+[2,3,7,12][level])*petals;
 const inner=(1+[0,3,6,11][level])*(1+corolla)*expected;
 if(materials.filter(x=>x===0).length!==base+inner)throw Error('petal topology');
 if((level===0)!==(stamens===0)||level>=2&&stamens<2*petals)throw Error('missing stamens');
 let pistil=0,stalk=0,pollen=0;
 for(let i=0;i<materials.length;i++)if(materials[i]===3){
  const u=uvs[i*2];
  if(u<.5)pistil++;
  else if(u<.76)stalk++;
  else pollen++;
 }
 if(!pistil||pollen!==stamens*[0,12,20,42][level]||stalk!==stamens*[0,0,12,30][level])throw Error('pollen topology');
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  if(mesh.surfaceCode[a]!==mesh.surfaceCode[b]||mesh.surfaceCode[a]!==mesh.surfaceCode[c])throw Error('interpolated petal id');
  if(materials[a]!==materials[b]||materials[a]!==materials[c])throw Error('interpolated material');
 }
}
console.log('All 24 botanical meshes preserve prior detail and coherent material groups');
