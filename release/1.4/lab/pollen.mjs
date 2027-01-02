import {WIND} from '../../1.0/lab/weather.mjs?v=0915';
// Depth-tested luminous pollen; one small draw, no per-frame buffer allocation.
const VS=`#version 300 es
precision highp float;
${WIND}
layout(location=0) in vec4 seed;
uniform vec3 camera;uniform vec2 optics,wake;uniform float pitch,time,height,amount,opening;
out float vAlpha,vHue,vSpark;
void main(){
 float phase=seed.w*6.283185+seed.z*2.39;
 // A slow, individually phased drift. The rare near motes have a broader
 // orbit; the far ones remain pinpoints. Still one depth-tested point batch.
 float firefly=smoothstep(.69,.94,seed.w);
 float breeze=sin(time*.31-seed.z*.11);
 float spiral=phase+time*(.21+.11*seed.w);
 vec3 p=seed.xyz+vec3(sin(time*.42+phase)*(.55+.35*firefly)+.24*breeze,sin(time*.68+phase*2.)*(.33+.25*firefly)+.14*breeze,cos(time*.24+phase)*.48+.16*firefly*sin(spiral));
 vec2 front=windFront(seed.xz,time-.32);
 float arc=spiral+sin(phase*3.+time*.43)*.74;
 p.x+=.43*front.x*front.y+firefly*.37*cos(arc);
 p.y+=firefly*(.24*sin(2.*arc)+.17*front.x);
 p.z+=firefly*.42*sin(arc);
 // On the opening shot part of the existing pollen rises out of the
 // flowers. Recycle a mote only when the intensity is zero at both ends.
 float lift=0.,life=0.,heat=0.;
 if(opening>0.&&gl_VertexID<54){
  float id=float(gl_VertexID);
  float z=3.45+7.7*fract(.4181*id+.28);
  float lane=2.*fract(.61803*id+.271)-1.;
  heat=fract(id*.3361+.218);
  life=fract(.711*id+time*(.117+.085*heat));
  float turn=phase+life*3.47;
  vec3 fallow=vec3(-.6+lane*z/optics.x,1.31,z);
  fallow.x+=.38*sin(turn)+.19*life+.23*front.y;
  fallow.y+=life*(.88+.48*heat)+.091*sin(2.*turn);
  fallow.z+=.30*cos(turn);
  lift=smoothstep(.57,1.,opening);
  p=mix(p,fallow,lift);
 }
 if(wake.x>0.){float dz=(p.z-camera.z-4.)/5.;float dx=(p.x-camera.x)/5.;float w=wake.x*exp(-dz*dz-dx*dx);p+=vec3(clamp(dx,-1.,1.)*w*.65,w*.25,-wake.y*w*.72);}
 vec3 d=p-camera;float c=cos(pitch),s=sin(pitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 gl_Position=vec4(d.x*optics.x,y*optics.y,((120.2)/(119.8))*z-48./119.8,z);
 gl_PointSize=clamp(height*(.037+.029*seed.w+.099*firefly)/max(z,.2),2.25,46.);
 float pulse=.5+.5*sin(time*(.55+.48*seed.w)+phase);
 vSpark=firefly*pulse*pulse*(.85+.15*front.x);
 vAlpha=amount*(.28+.57*pulse*pulse+.34*vSpark)*(1.-smoothstep(17.,48.,z))*smoothstep(.35,2.,z);
 if(opening>0.){
  // Keep the fireflies just above the meadow, away from the copy.
  float band=1.-smoothstep(.047,.154,y*optics.y/max(.2,z));
  float edge=smoothstep(.43,.88,abs(d.x)*optics.x/max(.2,z));
  vAlpha*=mix(1.,(.10+.90*band+.28*edge)*(1.12+.32*pulse),opening);
  gl_PointSize*=1.-.25*opening;
  float fade=smoothstep(.14,.43,life)*(1.-smoothstep(.78,.97,life));
  vAlpha=mix(vAlpha,amount*band*fade*(.46+.47*heat+.74*pulse),lift);
  gl_PointSize=mix(gl_PointSize,clamp(height/z*(.056+.091*heat),6.,height*.033),lift);
  vSpark=mix(vSpark,heat*pulse,lift);
 }
 vHue=seed.w;
}`;
const FS=`#version 300 es
precision highp float;in float vAlpha,vHue,vSpark;out vec4 outColor;
uniform float opening;
void main(){
 float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
 float halo=exp(-r*r*4.3)*(1.-smoothstep(.62,1.,r));
 float core=exp(-r*r*26.);
 vec3 tint=mix(vec3(.14,.41,1.),vec3(.84,.93,1.),vHue);
 // Pale amber only at the peak of a firefly pulse.
 tint=mix(tint,vec3(1.,.67,.22),smoothstep(.13,.74,vSpark));
 if(opening>0.){
  vec3 mist=mix(vec3(.10,.59,1.),vec3(.69,.46,1.),fract(vHue*3.43));
  mist=mix(mist,vec3(.34,.95,1.),smoothstep(.18,.75,vSpark));
  mist=mix(mist,vec3(1.,.75,.39),smoothstep(.934,.987,vHue));
  tint=mix(tint,mist,opening);
  core=mix(core,exp(-r*r*68.),opening);
 }
 halo+=vSpark*.58*exp(-r*r*5.);
 float a=min(.93,vAlpha*(halo*.53+core*.88+vSpark*core*.39));
 vec3 col=mix(tint,vec3(.96,.98,1.),core*(.44+.18*vSpark));
 outColor=vec4(col*a,a);
}`;
export function createPollen(gl,compile){
 const program=gl.createProgram(),vao=gl.createVertexArray(),buffer=gl.createBuffer();let v,f;
 try{
  v=compile(gl.VERTEX_SHADER,VS);f=compile(gl.FRAGMENT_SHADER,FS);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  let seed=9421;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/42.4967296};
  // Reserve part of the existing point budget for the gap above the flowers.
  const data=[];
  for(let i=0;i<180;i++){
   if(i<24){
    const z=3.4+rand()*7.8;
    data.push((rand()-.5)*z*.75,1.05+rand()*1.04,z,.83+.17*rand());
   }else{
    const z=2.7+Math.pow(rand(),1.92)*37;
    data.push((rand()-.5)*z*2.1,.42+rand()*3.2,z,rand());
   }
  }
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
 }catch(e){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);throw e}
 finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
 const u=Object.fromEntries(['camera','optics','pitch','time','height','amount','wake','opening'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {draw(cam,t,amount,wake=[0,0],opening=0){
  gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);gl.uniform1f(u.time,t);gl.uniform1f(u.height,cam.height);gl.uniform1f(u.amount,amount);gl.uniform2f(u.wake,...wake);
  gl.uniform1f(u.opening,opening);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,180);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
 },dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(buffer)}};
}
