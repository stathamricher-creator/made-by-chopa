import {WIND,MOONLIGHT} from './weather.mjs?v=0915';

// Three curved petals share a 6 x 4 grid generated from vertex IDs.
// Each flight resets out of view. The camera's depth buffer hides petals in the grass.
const vertex=`#version 300 es
precision highp float;
uniform vec3 camera;
uniform vec2 optics;
uniform float time,pitch,amount,cover;
out vec2 uv;
out vec3 position;
flat out float alpha,light,violet;
${WIND}
${MOONLIGHT}
mat2 rotateBy(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 float id=float(gl_InstanceID);
 float cycle=(time+2.25+id*6.4)/19.2;
 float age=fract(cycle)*19.2/(7.3+.38*id);
 if(age>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float signX=mod(floor(cycle)+id,2.)<1.?1.:-1.;
 float phase=id*2.39+floor(cycle)*1.71;
 vec2 wind=windFront(vec2(signX*(1.+id),4.+id),time-.18);
 float sway=sin(age*8.6+phase);
 // A gust lifts the petal, then gravity takes over as it approaches the lens.
 float z=5.1-3.72*age+.24*id+.18*sway;
 float x=signX*(.43+.64*age+.11*sway)+.085*wind.y;
 float lift=(.24-.018*id)*sin(3.141593*age);
 float y=-.38+1.85*age-2.36*age*age+lift+.063*wind.x+.043*sin(age*12.+phase);
 // Reserve the central column for the title and link, also on narrow phones.
 float lane=.77+.085*sway+.045*wind.y;
 x=mix(x,signX*lane,smoothstep(-.30,-.01,y));
 vec3 center=vec3(vec2(x,y)*z/optics,z);
 center.x-=.048*camera.x;
 float c=cos(pitch),s=sin(pitch);
 vec3 world=camera+vec3(center.x,c*center.y+s*z,c*z-s*center.y);
 light=moonWindow(world,time)*(1.-.33*cover);
 alpha=amount*smoothstep(.01,.14,age)*(1.-smoothstep(.80,.98,age));
 violet=.5+.5*cos(phase);

 int cell=gl_VertexID/6;
 const vec2 corners[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(1,1),vec2(0,1),vec2(0,0));
 uv=(vec2(cell/4,cell%4)+corners[gl_VertexID%6])/vec2(6.,4.);
 float u=uv.x,q=2.*uv.y-1.,bowl=sin(3.141593*u);
 float width=(.043+.30*sqrt(max(0.,bowl)))*(.64+.54*u);
 vec3 blade=vec3(u-.49-.06*u*u*(1.-q*q),q*width,
                 -.16*bowl+.094*q*q*bowl+.065*u*q+.05*u*u*wind.y);
 // Tumble around the midrib independently of the slower fall and yaw.
 blade.yz=rotateBy(.64+phase+age*7.7+.66*wind.y)*blade.yz;
 blade.xz=rotateBy(.63*sin(phase+age*9.4)+.24*wind.x)*blade.xz;
 blade.xy=rotateBy(signX*(.38+age*4.8+.51*sway)+phase)*blade.xy;
 position=center+blade*(.125+.018*violet);
 gl_Position=vec4(position.xy*optics,(120.2*position.z-48.)/119.8,position.z);
}`;

const fragment=`#version 300 es
precision highp float;
in vec2 uv;
in vec3 position;
flat in float alpha,light,violet;
out vec4 outColor;
void main(){
 vec3 n=normalize(cross(dFdx(position),dFdy(position)));
 float incidence=abs(dot(n,normalize(vec3(.30,.39,.87))));
 float q=abs(2.*uv.y-1.);
 float vein=1.-smoothstep(0.,max(.07,fwidth(q)),q);
 float edge=smoothstep(.68,1.,max(q,uv.x));
 vec3 silk=mix(vec3(.09,.40,.96),vec3(.46,.29,.93),violet);
 vec3 color=silk*(.55+.47*incidence)*(.78+.36*light);
 color+=vec3(.52,.75,1.)*(.25*vein+(.25+.30*light)*edge+.17*uv.x);
 outColor=vec4(min(color,vec3(1.))*alpha,alpha);
}`;

export function createPetalFlight(gl,link){
 const program=link(fragment,vertex);
 const u=Object.fromEntries(['camera','optics','pitch','time','amount','cover'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {
  draw(cam,time,amount,cover){
   gl.useProgram(program);
   gl.bindVertexArray(null);
   gl.uniform3f(u.camera,cam.x,cam.y,cam.z);
   gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);
   gl.uniform1f(u.pitch,cam.pitch);
   gl.uniform1f(u.time,time);
   gl.uniform1f(u.amount,amount);
   gl.uniform1f(u.cover,cover);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);
   gl.drawArraysInstanced(gl.TRIANGLES,0,144,3);
   gl.depthMask(true);gl.disable(gl.BLEND);
  },
  dispose(){gl.deleteProgram(program)}
 };
}
