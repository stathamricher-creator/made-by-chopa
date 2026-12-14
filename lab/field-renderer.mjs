// Field Lab: shared GLSL ES 3.00 shaders and instanced WebGL2 renderer.
import {VERTEX,FRAGMENT} from './field-shaders.mjs';
export function createRenderer(canvas,groups,meshFactory){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err)}return s}
 const v=shader(gl.VERTEX_SHADER,VERTEX),f=shader(gl.FRAGMENT_SHADER,FRAGMENT),prog=gl.createProgram();
 gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);const u=Object.fromEntries(['uCamera','uOptics','uPitch','uTime','uSprite','uSpecies','uLight','uTransmission','uOcclusion'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 const resources=[],batch=[];
 function build(g,mesh,sprite){
  const vao=gl.createVertexArray();resources.push(['vao',vao]);gl.bindVertexArray(vao);
  const buffer=(target,data)=>{const b=gl.createBuffer();resources.push(['buffer',b]);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b};
  const attr=(loc,n,data)=>{buffer(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0)};
  attr(0,3,mesh.positions);attr(1,3,mesh.normals);attr(2,2,mesh.uvs);attr(3,1,Float32Array.from(mesh.materials));
  const instances=Float32Array.from(g.plants.flatMap(p=>[p.x,p.y,p.z,p.size,p.rotation,p.tilt,p.phase,p.age,p.color]));
  buffer(gl.ARRAY_BUFFER,instances);
  for(const [loc,n,offset] of [[4,4,0],[5,4,16],[6,1,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);gl.vertexAttribDivisor(loc,1)}
  buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);gl.bindVertexArray(null);
  return {vao,count:mesh.indices.length,instances:g.plants.length,sprite,species:g.species,lod:g.lod};
 }
 const quad={positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array([0,0,-1,0,0,-1,0,0,-1,0,0,-1]),uvs:new Float32Array([0,0,1,0,1,1,0,1]),materials:new Uint8Array(4),indices:new Uint16Array([0,1,2,0,2,3])};
 for(const g of groups){if(!g.plants.length)continue;const sprite=build(g,quad,true);const mesh=g.lod<2?build(g,meshFactory(g.species,g.lod===0?2:0),false):null;batch.push({sprite,mesh})}
 function draw(cam,time,mode,optics={}){
  if(gl.isContextLost())throw Error('context lost');
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);gl.uniform3f(u.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(u.uOptics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.uPitch,cam.pitch);gl.uniform1f(u.uTime,time);
  const light=optics.light||[-.43,.79,-.44];gl.uniform3f(u.uLight,...light);gl.uniform1f(u.uTransmission,optics.transmission??1);gl.uniform1f(u.uOcclusion,optics.occlusion??1);
  let calls=0,triangles=0,instances=0;
  for(const b of batch){const a=(mode==='hybrid'||(mode==='near'&&b.mesh?.lod===0))&&b.mesh?b.mesh:b.sprite;gl.bindVertexArray(a.vao);gl.uniform1i(u.uSprite,a.sprite?1:0);gl.uniform1f(u.uSpecies,a.species);gl.drawElementsInstanced(gl.TRIANGLES,a.count,gl.UNSIGNED_SHORT,0,a.instances);calls++;triangles+=a.count/3*a.instances;instances+=a.instances}
  gl.bindVertexArray(null);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error '+err);return {calls,triangles,instances};
 }
 function dispose(){for(const [kind,obj] of resources){if(kind==='vao')gl.deleteVertexArray(obj);else gl.deleteBuffer(obj)}gl.deleteProgram(prog)}
 return {draw,dispose};
}
