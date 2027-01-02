// Browser diagnostic, never imported by the site. Track the exact crown
// vertex in world space with the production shaders and a locked lens.
import {createCinematicField,meadowCamera,meadowFlight,project} from '../release/1.0/lab/field-layout.mjs';
import {openingGroups} from '../release/1.3/lab/opening.mjs';
import {fieldVertex as previous} from '../release/1.2/lab/field-shaders.mjs';
import {fieldVertex as current} from '../release/1.3/lab/field-shaders.mjs';
import {fieldVertex as luminous} from '../release/1.4/lab/field-shaders.mjs';

const samples=121,rate=20;
const camera=meadowFlight(meadowCamera(390,844,0,0,0,0,false,true),0,0);
function track(gl,plants,source){
  const program=gl.createProgram();
  function attach(type,code){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,source(false));
  attach(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}');
  gl.transformFeedbackVaryings(program,['vWorld'],gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u=name=>gl.getUniformLocation(program,name);
  gl.uniform1i(u('uArtFinish'),1);
  gl.uniform1f(u('uOpening'),1);
  gl.uniform3f(u('uCamera'),camera.x,camera.y,camera.z);
  gl.uniform2f(u('uOptics'),camera.f/camera.aspect,camera.f);
  gl.uniform2f(u('uCameraTrig'),Math.cos(camera.pitch),Math.sin(camera.pitch));
  const size=plants.length,coords=new Float32Array(samples*size*3);
  const output=gl.createBuffer(),target=gl.TRANSFORM_FEEDBACK_BUFFER;
  gl.bindBuffer(target,output);
  gl.bufferData(target,coords.byteLength,gl.STREAM_READ);
  gl.bindBuffer(target,null);
  const species=u('uSpecies'),clock=u('uTime');
  const counts=Array.from({length:6},(_,s)=>plants.filter(p=>p.species===s).length);
  for(let i=0;i<samples;i++){
    gl.uniform1f(clock,i/rate);
    let first=0;
    for(const [s,n] of counts.entries()){
      if(!n)continue;
      gl.uniform1f(species,s);
      gl.vertexAttrib3f(0,.09*Math.sin(s*1.3+.5),.96+.035*Math.sin(s*2.7),0);
      gl.bindBufferRange(target,0,output,12*(size*i+first),12*n);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,first,n);
      gl.endTransformFeedback();
      first+=n;
    }
  }
  gl.bindBufferBase(target,0,null);
  gl.bindBuffer(target,output);
  gl.getBufferSubData(target,0,coords);
  gl.deleteBuffer(output);
  gl.deleteProgram(program);
  if(gl.getError()!==gl.NO_ERROR||!coords.every(Number.isFinite))throw Error('Invalid trajectory');
  return plants.map((_,j)=>{
    let min=Infinity,max=-Infinity;
    for(let i=0;i<samples;i++){
      const k=3*(i*size+j);
      const q=project(camera,coords[k],coords[k+1],coords[k+2]);
      if(!q||q[0]<=0||q[0]>=camera.width||q[1]<=0||q[1]>=camera.height)return null;
      min=Math.min(min,q[0]);
      max=Math.max(max,q[0]);
    }
    return max-min;
  });
}

export function measureSway(release='1.3'){
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)throw Error('WebGL 2 required');
  try{
    const plants=openingGroups(createCinematicField()).filter(g=>g.detail>=2)
      .flatMap(g=>g.plants).sort((a,b)=>a.species-b.species);
    function attribute(slot,values){
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,4,gl.FLOAT,false,0,0);
    }
    attribute(4,plants.flatMap(p=>[p.x,p.y,p.z,p.size]));
    attribute(5,plants.flatMap(p=>[p.rotation,p.tilt,p.phase,p.age]));
    gl.vertexAttrib3f(1,0,1,0);
    gl.vertexAttrib1f(3,3);
    gl.enable(gl.RASTERIZER_DISCARD);
    const before=track(gl,plants,release==='1.4'?current:previous);
    const after=track(gl,plants,release==='1.4'?luminous:current);
    const both=(_,j)=>before[j]!==null&&after[j]!==null;
    function median(values){
      const a=values.filter(both).sort((a,b)=>a-b);
      if(!a.length)throw Error('No common crowns');
      return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
    }
    const a=median(before),b=median(after);
    return {crowns:before.filter(both).length,seconds:(samples-1)/rate,previousPx:a,currentPx:b,ratio:b/a};
  }finally{gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
