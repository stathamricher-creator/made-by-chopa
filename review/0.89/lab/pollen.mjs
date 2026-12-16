// Depth-tested luminous pollen; one small draw, no per-frame buffer allocation.
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec4 seed;
uniform vec3 camera;uniform vec2 optics,wake;uniform float pitch,time,height,amount;
out float vAlpha,vHue,vSpark;
void main(){
 float phase=seed.w*6.283185;
 // A slow, individually phased drift. The rare near motes have a broader
 // orbit; the far ones remain pinpoints. Still one depth-tested point batch.
 float firefly=smoothstep(.83,.98,seed.w);
 float breeze=sin(time*.31-seed.z*.11);
 float spiral=phase+time*(.21+.11*seed.w);
 vec3 p=seed.xyz+vec3(sin(time*.42+phase)*(.55+.35*firefly)+.24*breeze,sin(time*.68+phase*2.)*(.33+.25*firefly)+.14*breeze,cos(time*.24+phase)*.48+.16*firefly*sin(spiral));
 p.y+=firefly*.16*sin(time*.27+phase*3.);
 if(wake.x>0.){float dz=(p.z-camera.z-4.)/5.;float dx=(p.x-camera.x)/5.;float w=wake.x*exp(-dz*dz-dx*dx);p+=vec3(clamp(dx,-1.,1.)*w*.65,w*.25,-wake.y*w*.72);}
 vec3 d=p-camera;float c=cos(pitch),s=sin(pitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 gl_Position=vec4(d.x*optics.x,y*optics.y,((120.2)/(119.8))*z-48./119.8,z);
 gl_PointSize=clamp(height*(.037+.029*seed.w+.025*firefly)/max(z,.2),2.25,28.);
 float pulse=.5+.5*sin(time*(.55+.48*seed.w)+phase);
 vSpark=firefly*pow(pulse,3.)*(.78+.22*breeze*breeze);
 vAlpha=amount*(.28+.57*pulse*pulse+.34*vSpark)*(1.-smoothstep(17.,48.,z))*smoothstep(.35,2.,z);
 vHue=seed.w;
}`;
const FS=`#version 300 es
precision highp float;in float vAlpha,vHue,vSpark;out vec4 outColor;
void main(){
 float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
 float halo=exp(-r*r*4.3)*(1.-smoothstep(.62,1.,r));
 float core=exp(-r*r*26.);
 vec3 tint=mix(vec3(.14,.41,1.),vec3(.84,.93,1.),vHue);
 // Saturated blue fringe and a tiny almost-white centre: not a flat dot.
 float a=min(.93,vAlpha*(halo*.53+core*.88+vSpark*core*.39));
 vec3 col=mix(tint,vec3(.96,.98,1.),core*(.44+.36*vSpark));
 outColor=vec4(col*a,a);
}`;
export function createPollen(gl,compile){
 const program=gl.createProgram(),vao=gl.createVertexArray(),buffer=gl.createBuffer();let v,f;
 try{
  v=compile(gl.VERTEX_SHADER,VS);f=compile(gl.FRAGMENT_SHADER,FS);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  let seed=9421;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const data=[];for(let i=0;i<180;i++){const z=2.7+Math.pow(rand(),1.92)*37;data.push((rand()-.5)*z*2.1,.42+rand()*3.2,z,rand())}
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
 }catch(e){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);throw e}
 finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
 const u=Object.fromEntries(['camera','optics','pitch','time','height','amount','wake'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {draw(cam,t,amount,wake=[0,0]){
  gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);gl.uniform1f(u.time,t);gl.uniform1f(u.height,cam.height);gl.uniform1f(u.amount,amount);gl.uniform2f(u.wake,...wake);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,180);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
 },dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(buffer)}};
}
