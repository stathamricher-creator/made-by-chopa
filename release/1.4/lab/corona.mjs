import {BREEZE,PHOSPHOR} from './field-shaders.mjs?v=1400';
import {MAX_BEND} from '../../1.3/lab/opening.mjs?v=1300';

// Only the translucent volume immediately around each corolla emits into
// the camera. It is depth-tested against the meadow, so a nearby opaque
// leaf can block a light. The sharp WebGL drawing buffer stays untouched.
const VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec4 aOrigin;
layout(location=1) in vec4 aPose;
layout(location=2) in vec4 aCrown;
uniform vec3 uCamera,uInteraction;
uniform vec2 uOptics,uCameraTrig;
uniform vec4 uRipple,uRipple2;
uniform float uTime,uAmount;
out mediump vec2 vRay;
flat out mediump vec4 vFlux;
${BREEZE}
${PHOSPHOR}
void main(){
 float cp=uCameraTrig.x,sp=uCameraTrig.y,size=aOrigin.w;
 vec3 origin=aOrigin.xyz+vec3(0.,size*.85,0.)-uCamera;
 float depth=origin.y*sp+origin.z*cp;
 vec2 p=vec2(origin.x,origin.y*cp-origin.z*sp)*uOptics;
 gl_Position=vec4(2.,2.,2.,1.);
 if(depth<.2||depth>15.||abs(p.x)>depth+size*1.35*uOptics.x||abs(p.y)>depth+size*1.35*uOptics.y)return;
 vec4 force,wind,petal;
 breeze(p/depth,depth,force,wind,petal);
 float h=max(0.,(aCrown.y-aOrigin.y)/size);
 float shrink=.68*min(${MAX_BEND**2},dot(force.xy,force.xy));
 vec3 d=aCrown.xyz-uCamera;
 d.xz+=force.xy*(size*h*h*(1.+petal.w*h));
 d.y-=size*shrink*h*h*h;
 // Centre the light on the anthers, a little above the petal pivot.
 d.y+=.043*size;d.z-=.046*size;
 float z=d.y*sp+d.z*cp;
 vec2 ray=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
 float seed=fract(aPose.z*.417+aCrown.w*.29);
 float energy=.69+.23*wind.x+.13*wind.y+.83*force.z+petal.y;
 vec2 pos=vec2(d.x,d.y*cp-d.z*sp)+ray*size*(.246+.052*seed+.037*force.z);
 // Let the volume wrap a little forward, never through an entire flower.
 float front=max(.205,z-.101*size);
 gl_Position=vec4(pos*uOptics,((120.2*front-.4*120.)/119.8)*z/front,z);
 vec3 tint=phosphor(aPose.z,aCrown.w);
 vRay=ray;
 vFlux=vec4(tint,energy*uAmount*(.56+.61*seed)*(1.-smoothstep(6.,15.,depth)));
}`;

const FRAGMENT=`#version 300 es
precision mediump float;
in vec2 vRay;
flat in vec4 vFlux;
out vec4 color;
void main(){
 float d=dot(vRay,vRay);
 float fog=max(0.,1.-d);
 float scatter=fog*fog/(1.+8.*d);
 float core=1./(1.+d*56.);
 vec3 pearl=mix(vFlux.rgb,vec3(.76,.94,1.),.53);
 vec3 light=(vFlux.rgb*scatter*.71+pearl*core*fog*.66)*vFlux.a;
 color=vec4(light,max(max(light.x,light.y),light.z));
}`;

export function createCorona(gl,linkProgram,batch){
 const samples=[];
 for(const {group,mesh} of batch){
  if(!mesh?.spheres)continue;
  for(let i=0;i<group.plants.length;i++){
   const p=group.plants[i];
   if(p.z>16)continue;
   const s=mesh.spheres,j=i*8;
   samples.push(p.x,p.y,p.z,p.size,p.rotation,p.tilt,p.phase,p.age,
    s[j],s[j+1],s[j+2],group.species);
  }
 }
 const count=samples.length/12;
 const program=linkProgram(FRAGMENT,VERTEX);
 const vao=gl.createVertexArray(),buffer=gl.createBuffer();
 if(!vao||!buffer){
  gl.deleteBuffer(buffer);gl.deleteVertexArray(vao);gl.deleteProgram(program);
  throw Error('Flower glow allocation failed');
 }
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(samples),gl.STATIC_DRAW);
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
  gl.vertexAttribDivisor(i,1);
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,null);
 gl.bindVertexArray(null);
 const u=Object.fromEntries(['Camera','Optics','CameraTrig','Interaction','Ripple','Ripple2','Time','Amount']
  .map(k=>[k,gl.getUniformLocation(program,'u'+k)]));
 return {
  draw(cam,time,optics,amount){
   gl.useProgram(program);
   gl.uniform3f(u.Camera,cam.x,cam.y,cam.z);
   gl.uniform2f(u.Optics,cam.f/cam.aspect,cam.f);
   gl.uniform2f(u.CameraTrig,Math.cos(cam.pitch),Math.sin(cam.pitch));
   gl.uniform1f(u.Time,time);
   gl.uniform1f(u.Amount,amount);
   gl.uniform3f(u.Interaction,...(optics.interaction||[0,0,0]));
   gl.uniform4f(u.Ripple,...(optics.ripple||[0,0,0,0]));
   gl.uniform4f(u.Ripple2,...(optics.ripple2||[0,0,0,0]));
   gl.bindVertexArray(vao);
   gl.depthMask(false);
   gl.enable(gl.BLEND);
   gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);
   try{gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)}
   finally{
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(null);
   }
  },
  dispose(){
   gl.deleteBuffer(buffer);
   gl.deleteVertexArray(vao);
   gl.deleteProgram(program);
  }
 };
}
