import {createFlowerMesh} from './botanical-mesh.mjs';
function verifyMesh(mesh){
  const n=mesh.positions.length/3;
  const ok=(b,msg)=>{if(!b)throw Error(msg)};
  ok(n>0&&n<65536,"vertex count");
  ok(mesh.normals.length===n*3&&mesh.uvs.length===n*2&&mesh.materials.length===n,"attribute sizes");
  ok(mesh.indices.length%3===0,"index count");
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
