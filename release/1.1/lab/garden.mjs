import {createSeedLight} from './seed-light.mjs?v=1100';
import {makeCorolla} from './corolla.mjs?v=1100';
import {plantGarden,ease} from './lunar-field.mjs?v=1100';
import {GARDEN_VERTEX,GARDEN_FRAGMENT,silkTexture} from './silk.mjs?v=1100';

// Static crown transforms. The vertex shader bends the stalk around its rooted
// base. No scene traversal or per-flower data uploads on the animation path.
function instances(plants){
  const packed=new Float32Array(18*plants.length);
  let i=0;
  for(const p of plants){
    const cl=Math.cos(p.lean),sl=Math.sin(p.lean),ct=Math.cos(p.tilt),st=Math.sin(p.tilt);
    const x=p.cr*cl-p.sr*st*sl;
    const y=p.cr*sl+p.sr*st*cl;
    packed.set([p.x,p.y,p.z,p.size,x,y,p.sr*ct,p.phase,-sl*ct,cl*ct,-st,1,
      ...p.tint,p.light,p.y-p.rootY,p.bend],i);
    i+=18;
  }
  return packed;
}
export function createGarden(gl,linkProgram){
  const program=linkProgram(GARDEN_FRAGMENT,GARDEN_VERTEX);
  const texture=silkTexture(gl),seeds=createSeedLight(gl,linkProgram);
  const u={};
  for(const name of ['optics','camera','silk','time','moon','cover','interaction','waveA','waveB','sink','air']){
    u[name]=gl.getUniformLocation(program,name);
  }
  const batches=new Map();
  let active=[],framing=0;
  function upload(target,data){
    const buffer=gl.createBuffer();gl.bindBuffer(target,buffer);
    if(data)gl.bufferData(target,data,gl.STATIC_DRAW);
    return buffer;
  }
  function attrib(location,n,stride,offset,step=0){
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,n,gl.FLOAT,false,4*stride,4*offset);
    if(step)gl.vertexAttribDivisor(location,step);
  }
  function build(form,level){
    const mesh=makeCorolla(form,level);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const vertex=upload(gl.ARRAY_BUFFER,mesh.vertices);
    const index=upload(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
    attrib(0,3,10,0);attrib(1,3,10,3);attrib(2,4,10,6);
    const layout=upload(gl.ARRAY_BUFFER);
    for(let i=0;i<5;i++)attrib(3+i,i===4?2:4,18,4*i,1);
    return {vao,vertex,index,layout,count:mesh.indices.length,n:0,level};
  }
  function arrange(aspect){
    // Use a stable reference as the browser chrome and adaptive resolution move.
    framing=aspect;
    const groups=plantGarden(aspect);
    seeds.plant(groups,aspect);
    active=groups.map(({form,level,plants})=>{
      const key=form+10*level;
      if(!batches.has(key))batches.set(key,build(form,level));
      const b=batches.get(key);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.layout);
      gl.bufferData(gl.ARRAY_BUFFER,instances(plants),gl.STATIC_DRAW);
      b.n=plants.length;
      return b;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindVertexArray(null);
  }
  function draw(cam,time,optics,lx,ly,lz){
    if(Math.abs(cam.aspect-framing)>.024)arrange(cam.aspect);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(u.silk,0);
    gl.uniform4f(u.optics,cam.f/cam.aspect,cam.f,Math.cos(cam.pitch),Math.sin(cam.pitch));
    gl.uniform3f(u.camera,cam.x,cam.y,cam.z);
    gl.uniform3f(u.moon,lx,ly,lz);
    gl.uniform1f(u.cover,optics.moonCover||0);
    gl.uniform1f(u.time,time);
    gl.uniform1f(u.air,optics.meadowWake[0]);
    gl.uniform3fv(u.interaction,optics.interaction);
    gl.uniform4fv(u.waveA,optics.ripple);gl.uniform4fv(u.waveB,optics.ripple2);
    const sink=ease(.277,.555,optics.chapter)*1.88;
    gl.uniform1f(u.sink,sink);
    let count=0,triangles=0,calls=0;
    for(const b of active){
      // Low ground cover is already buried when the camera glides forward.
      if(sink>(b.level===0?.99:b.level===1?1.32:1.75))continue;
      gl.bindVertexArray(b.vao);calls++;
      gl.drawElementsInstanced(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,0,b.n);
      count+=b.n;triangles+=b.count/3*b.n;
    }
    gl.bindVertexArray(null);gl.bindTexture(gl.TEXTURE_2D,null);
    return {count,triangles,calls};
  }
  function dispose(){
    seeds.dispose();gl.deleteProgram(program);gl.deleteTexture(texture);
    for(const b of batches.values()){
      gl.deleteVertexArray(b.vao);
      gl.deleteBuffer(b.vertex);gl.deleteBuffer(b.index);gl.deleteBuffer(b.layout);
    }
    batches.clear();active=[];
  }
  return {draw,spark:seeds.draw,dispose,get buffers(){return batches.size*3+1}};
}
