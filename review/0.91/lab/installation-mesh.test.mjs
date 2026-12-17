import assert from 'node:assert/strict';
import {installationMesh, FLOATS_PER_VERTEX, FINISH} from './installation-mesh.mjs';
import {installationPose} from './installation-renderer.mjs';
import {meadowCamera,exhibitCamera,project} from './field-layout.mjs';

const viewports=[[320,568],[390,844],[768,1024],[844,390],[1120,960],[1440,810],[2560,1080]];
const types=new Set(Object.values(FINISH));
let total=0;
for(let id=0;id<12;id++){
  const mesh=installationMesh(id),{vertices:v,indices}=mesh;
  const n=v.length/FLOATS_PER_VERTEX,materials=new Set();
  assert(n>0&&n<65536&&Number.isInteger(n));
  assert.equal(indices.length%3,0);
  assert(v.every(Number.isFinite));
  assert(indices.every(i=>i<n));
  assert.deepEqual(mesh,installationMesh(id));
  total+=indices.byteLength+v.byteLength;
  for(let i=0;i<v.length;i+=FLOATS_PER_VERTEX){
    assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<1e-5);
    assert(types.has(v[i+8]));
    materials.add(v[i+8]);
    if(v[i+8]===FINISH.desktop||v[i+8]===FINISH.phone){
      assert(v[i+6]>=0&&v[i+6]<=1&&v[i+7]>=0&&v[i+7]<=1);
    }
  }
  for(const key of [FINISH.desktop,FINISH.phone])assert.equal(materials.has(key),id<3);
  assert(materials.size>=2);
  // Reject degenerate faces even in the little milled details.
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*FLOATS_PER_VERTEX,b=indices[i+1]*FLOATS_PER_VERTEX,c=indices[i+2]*FLOATS_PER_VERTEX;
    const dx=v[b]-v[a],dy=v[b+1]-v[a+1],dz=v[b+2]-v[a+2];
    const ux=v[c]-v[a],uy=v[c+1]-v[a+1],uz=v[c+2]-v[a+2];
    assert(Math.hypot(dy*uz-dz*uy,dz*ux-dx*uz,dx*uy-dy*ux)>1e-11,'degenerate '+id+' / '+i);
  }
  // Sample the rigid envelope over multiple beats. Browser tests also cover
  // articulated motion, text, controls and interaction.
  for(const [w,h] of viewports){
    const cam=exhibitCamera(meadowCamera(w,h,0,0,id<3?1:id<8?2:3,5,false,true),id,1);
    for(let t=0;t<=20;t+=2){
      const pose=installationPose(cam,id,1,t),m=pose.basis;
      let minX=1,minY=1,maxX=0,maxY=0;
      for(let j=0;j<v.length;j+=FLOATS_PER_VERTEX){
        const x=v[j],y=v[j+1],z=v[j+2],s=pose.size;
        const q=project(cam,pose.x+s*(m[0]*x+m[3]*y+m[6]*z),
          pose.y+s*(m[1]*x+m[4]*y+m[7]*z),pose.z+s*(m[2]*x+m[5]*y+m[8]*z));
        assert(q);
        minX=Math.min(minX,q[0]/w);maxX=Math.max(maxX,q[0]/w);
        minY=Math.min(minY,q[1]/h);maxY=Math.max(maxY,q[1]/h);
      }
      const meta=JSON.stringify({id,w,h,t,minX,maxX,minY,maxY});
      assert(minX>.025&&maxX<.975&&minY>.125&&maxY<.84,meta);
      if(id>=3&&w/h<1.15)assert(maxY<.68,meta);
      if(id>=3&&w/h>=1.15)assert(minX>.40,meta);
      if(id<3&&w/h<1)assert(maxX-minX>.76,meta);
    }
  }
  console.log('exhibit',id,n,'vertices',indices.length/3,'triangles');
}
assert.throws(()=>installationMesh(12),RangeError);
assert.throws(()=>installationMesh(-1),RangeError);
assert(total<3*1024*1024);
console.log('Indexed buffers',total,'bytes, 12 objects and seven viewports passed');
