import {MIST,MOONLIGHT} from './weather.mjs?v=0915';
// A continuous world-space meadow surface. Indexed static geometry and procedural
// material; no texture download, no CPU work per frame. The plant roots use the same height.
import {cinematicHeight} from './field-layout.mjs?v=0910';
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
uniform vec3 camera;uniform vec2 optics;uniform float pitch;
out vec3 world;out float depth;
void main(){
 world=position;vec3 d=position-camera;float c=cos(pitch),s=sin(pitch);
 float y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 depth=z;gl_Position=vec4(d.x*optics.x,y*optics.y,120.2/119.8*z-48./119.8,z);
}`;
const FS=`#version 300 es
precision highp float;
in vec3 world;in float depth;
uniform float time,amount,moonLight,moonCover;uniform vec4 exhibitLight;out vec4 outColor;
${MIST}
${MOONLIGHT}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 xz=world.xz;float fog=1.-exp(-max(0.,depth-2.)*.042);
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));if(n.y<0.)n=-n;
 float diffuse=.34+.66*max(dot(n,normalize(vec3(-.6,.8,-.25))),0.);
 float broad=noise(xz*.31),grainFade=smoothstep(.15,.55,length(fwidth(xz)));
 float grain=.5;if(grainFade<1.)grain=mix(noise(xz*4.3),.5,grainFade);
 vec3 earth=mix(vec3(.017,.041,.105),vec3(.029,.125,.253),broad*.70+grain*.30)*diffuse;
 float bank=smoothstep(.12,.67,abs(world.x)/max(1.,world.z));
 float band=.66+.34*sin(world.z*.24-world.x*.18-time*.72);
 vec3 tint=mix(vec3(.045,.12,.46),vec3(.025,.23,.52),smoothstep(-2.,3.,world.x));
 float foreground=1.-smoothstep(3.,16.,depth);
 vec3 glow=tint*(bank*.65+.35*foreground)*band*(.13+.15*broad)*amount*exp(-max(0.,depth-6.)*.04);
 // Diffuse blue reflection under the luminous plants, graduating into
 // the same cool aerial perspective as the flower shader.
 vec3 air=mix(vec3(.075,.111,.253),vec3(.035,.138,.294),smoothstep(-.65,.65,world.x/max(1.,world.z)));
 float basin=.5+.5*sin(world.z*.19+sin(world.x*.21)*1.6);
 vec2 delta=xz-exhibitLight.xz;
 float spill=0.;if(exhibitLight.w>0.)spill=exhibitLight.w/(1.+dot(delta,delta)*.72);
 // Ground reflection traced by the same travelling light as the petals.
 vec3 col=mix(earth+glow*(.47+.73*basin)+vec3(.015,.065,.15)*spill,air,fog*.91);
 col+=vec3(.014,.047,.124)*foreground*grain*(1.-broad);
 float veil=smoothstep(13.,42.,depth)*(1.-smoothstep(42.,86.,depth));
 col+=vec3(.023,.043,.095)*veil*(.67+.26*basin);
 col=valleyMist(col,world,depth,time);
 if(moonLight>0.)col=moonWash(col,moonLight,moonWindow(world,time)*(1.-.33*moonCover),depth);
 outColor=vec4(col,1.);
}`;
export function createMeadow(gl,compile){
 const program=gl.createProgram(),vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
 let v,f,count;
 try{
  v=compile(gl.VERTEX_SHADER,VS);f=compile(gl.FRAGMENT_SHADER,FS);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const nx=128,nz=112,vertices=[],indices=[];
  for(let j=0;j<=nz;j++){
   const q=j/nz,z=-.7+94.7*Math.pow(q,1.7),span=Math.max(4,z*1.72);
   for(let i=0;i<=nx;i++){const x=(i/nx*2-1)*span;vertices.push(x,cinematicHeight(x,z)-.055,z);}
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;indices.push(a,b,a+1,a+1,b,b+1)}
  count=indices.length;
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);gl.bindVertexArray(null);
 }catch(e){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib);throw e}
 finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
 const u=Object.fromEntries(['camera','optics','pitch','time','amount','moonLight','moonCover','exhibitLight'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {draw(cam,t,amount,exhibitLight=[0,0,0,0],moonLight=0,moonCover=0){gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);gl.uniform1f(u.time,t);gl.uniform1f(u.amount,amount);gl.uniform1f(u.moonLight,moonLight);gl.uniform1f(u.moonCover,moonCover);gl.uniform4f(u.exhibitLight,...exhibitLight);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);gl.bindVertexArray(null);return count/3},dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib)}};
}
