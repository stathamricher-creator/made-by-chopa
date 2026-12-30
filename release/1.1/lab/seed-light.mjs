import {cinematicHeight} from '../../1.0/lab/field-layout.mjs?v=0910';
import {ease} from './lunar-field.mjs?v=1100';
import {BUD} from './corolla.mjs?v=1100';

// Small pools of light sit just above the terrain. The warm motes start at
// real corollas and lift in the same wave as the response of the petals.
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 seed;
layout(location=1) in vec2 variation;
uniform vec3 camera;
uniform vec4 optics,one,two;
uniform float time,height,amount;
out vec3 glow;
out float sharp;
float crest(vec4 wave,vec2 screen,float delay){
  if(wave.w<=0.)return 0.;
  float radius=length((wave.xy-screen)*vec2(optics.y/optics.x,1.));
  float age=wave.z-delay-radius/.92;
  return wave.w*smoothstep(-.05,.10,age)*(1.-smoothstep(.10,.99,age));
}
void main(){
  float phase=variation.x,kind=variation.y;
  vec3 d=seed.xyz-camera;
  float shine=.5+.5*sin(time*(.84+.32*sin(phase))+phase);
  float luminosity=.34+.66*shine;
  float size=abs(seed.w);
  if(seed.w<0.){
    vec2 screen=vec2(d.x,d.y*optics.z-d.z*optics.w)*optics.xy/max(.2,d.z*optics.z+d.y*optics.w);
    float delay=.19*kind;
    float push=crest(one,screen,delay)+crest(two,screen,delay);
    float speed=.20+.058*kind;
    float age=fract(time*speed+phase);
    float theta=age*3.4+phase*6.28;
    float envelope=4.*age*(1.-age);
    d.x+=size*(.35*sin(theta)+.25*sin(.92*time-d.z+phase)+age*.6+.32*push*sin(phase));
    d.y+=size*(.2+1.50*age+.7*push);
    d.z+=size*(.31*cos(theta)+.24*sin(time*.78+phase));
    float rare=smoothstep(.78,.96,kind);
    luminosity=envelope*(rare*shine*shine*.62+push*.96);
    glow=mix(vec3(.43,.88,1.),vec3(1.,.693,.26),.65*kind+.35)*luminosity*amount;
    size*=.105+rare*.065+push*.086;
    sharp=.88;
  }else{
    d.x+=.028*sin(phase+time*.67);
    d.y+=.018*sin(phase*1.17+time*.86);
    float warm=smoothstep(.90,.976,kind);
    glow=mix(vec3(.17,.5,1.),vec3(.69,.86,1.),kind);
    glow=mix(glow,vec3(1.,.73,.37),warm);
    glow*=amount*(.33+.67*luminosity)*(.23+.53*kind+.39*warm);
    sharp=kind;
  }
  float y=d.y*optics.z-d.z*optics.w,z=d.y*optics.w+d.z*optics.z;
  gl_Position=vec4(d.x*optics.x,y*optics.y,120.2/119.8*z-48./119.8,z);
  gl_PointSize=clamp(height*optics.y*size/max(.2,z),1.6,29.);
}`;
const fragment=`#version 300 es
precision mediump float;
in vec3 glow;
in float sharp;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  float b=max(0.,1.-r);
  float intensity=b*b*(.21+1.87*exp(-r*(6.+12.*sharp)));
  color=vec4(glow*intensity,intensity*max(glow.r,max(glow.g,glow.b)));
}`;

export function createSeedLight(gl,linkProgram){
  const program=linkProgram(fragment,vertex),vao=gl.createVertexArray(),buffer=gl.createBuffer();
  const u={};
  let count=0;
  for(const name of ['optics','camera','one','two','time','height','amount']){
    u[name]=gl.getUniformLocation(program,name);
  }
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16);
  gl.bindVertexArray(null);

  function plant(groups,aspect){
    let state=343245;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    const seeds=[];
    // A winding path, with alternating patches of light and shadow.
    const n=Math.floor(1520*Math.max(.47,Math.min(2.4,aspect)));
    for(let i=0;i<n;i++){
      const z=4.8+Math.pow(random(),1.72)*38;
      const a=random()*2-1;
      const path=.29+.26*Math.sin(.63*z+.1);
      const bend=(i%5===0?path+a*.316:a);
      const x=bend*z*aspect*.59;
      const patch=.5+.5*Math.sin(1.7*x-.9*z+2*Math.cos(.58*z));
      const y=cinematicHeight(x,z)+.24+.52*random()+.24*patch;
      const size=(.032+random()*.061)*(.57+.5*patch);
      seeds.push(x,y,z,size,random()*Math.PI*2,random());
    }
    for(const {form,level,plants} of groups){
      if(form>=BUD||level<2)continue;
      for(const p of plants){
        for(let i=0;i<(level===3?15:6);i++){
          seeds.push(p.x,p.y,p.z,-p.size,random()*6.28,random());
        }
      }
    }
    count=seeds.length/6;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(seeds),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
  }
  function draw(cam,time,optics){
    const amount=1-ease(.04,.365,optics.chapter);
    if(amount<=0)return 0;
    gl.useProgram(program);
    gl.uniform4f(u.optics,cam.f/cam.aspect,cam.f,Math.cos(cam.pitch),Math.sin(cam.pitch));
    gl.uniform3f(u.camera,cam.x,cam.y,cam.z);
    gl.uniform1f(u.height,cam.height);gl.uniform1f(u.time,time);
    gl.uniform1f(u.amount,amount);
    gl.uniform4fv(u.one,optics.ripple);gl.uniform4fv(u.two,optics.ripple2);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
    gl.bindVertexArray(vao);gl.drawArrays(gl.POINTS,0,count);
    gl.bindVertexArray(null);gl.depthMask(true);gl.disable(gl.BLEND);
    return count;
  }
  function dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(buffer)}
  return {plant,draw,dispose};
}
