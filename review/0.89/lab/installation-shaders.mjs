// Fixed meshes, articulated on the GPU. Rotate the normal along with each
// independent part so a reflected light never sticks to the screen.
export const INSTALLATION_VERTEX=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float kind;
layout(location=4) in float part;
uniform vec3 camera,anchor;
uniform vec4 projection;
uniform mat3 basis;
uniform float size,opening,clock;
uniform int piece;
out vec3 nWorld,view,local;
out vec2 tex;
flat out float finish;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=position,n=normal;
 float departure=1.-opening;
 if(piece<3){
  if(part>.5){
   mat2 m=turn(departure*(piece==1?-.22:.22));
   p.xy=m*p.xy;
   n.xy=m*n.xy;
   p.yz-=vec2(.52,.38)*departure;
  }
 }else if(piece==3){
  float beat=sin(clock*.91+6.2831853*part);
  p.z+=part*departure*.76+.023*beat;
 }else if(piece==4 || piece==5 || piece==10){
  float twist=(part-.5)*(piece==4?2.05:1.55);
  mat2 m=turn(twist*(departure+.095*sin(clock*.81)));
  p.xz=m*p.xz;n.xz=m*n.xz;
  p.y+=(part-.5)*(.61*departure+.044*sin(clock*1.25));
 }else if(piece==7){
  mat2 m=turn(part*.32*departure+.055*sin(clock+part*5.));
  p.xy=m*p.xy;n.xy=m*n.xy;
 }else if(piece==9 && (kind==1. || kind==3.)){
  mat2 m=turn(departure*2.35+.10*sin(clock*.75));
  p.xy=m*p.xy;n.xy=m*n.xy;
 }
 vec3 world=anchor+basis*p*size;
 vec3 d=world-camera;
 float y=d.y*projection.z-d.z*projection.w;
 float z=d.y*projection.w+d.z*projection.z;
 gl_Position=vec4(d.x*projection.x,y*projection.y,(120.2*z-48.)/119.8,z);
 nWorld=basis*n;local=position;view=-d;tex=uv;finish=kind;
}`;

// The environment is analytic. A broad skylight, milled silver strips,
// a violet fill and the blue meadow occupy fixed directions in world space.
// Glass uses a refracted environment with wavelength-dependent absorption.
// It does not sample the active framebuffer or require a transparent pass.
export const INSTALLATION_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
in vec3 nWorld,view,local;
in vec2 tex;
flat in float finish;
uniform sampler2D wideImage,tallImage;
uniform bool ready;
uniform float clock;
uniform vec3 accent;
uniform int piece;
uniform mat3 basis;
out vec4 outColor;
float sq(float x){return x*x;}
float strip(float x,float edge,float blur){
 return 1.-smoothstep(edge-blur,edge+blur,abs(x));
}
vec3 environment(vec3 r,float blur){
 float y=r.y+.105*r.x;
 float horizon=strip(y+.17,.050,.034+blur);
 float window=strip(r.x+.56*r.z+.22*r.y,.21,.046+blur)*smoothstep(-.34,.73,r.y);
 float line=strip(r.x-.31*r.z-.11*r.y,.052,.025+blur)*smoothstep(-.90,.32,r.y);
 float roof=strip(y-.66,.14,.08+blur);
 float west=max(0.,dot(r,vec3(-.84,.48,-.25)));
 float east=max(0.,dot(r,vec3(.75,-.24,.61)));
 float ground=1.-smoothstep(-.82,-.09,r.y);
 vec3 sky=mix(vec3(.012,.025,.089),vec3(.28,.50,.92),smoothstep(.20,1.,r.y));
 vec3 base=mix(sky,vec3(.033,.13,.61),ground);
 base+=vec3(.55,.75,1.35)*horizon+vec3(.13,.41,1.15)*roof;
 base+=vec3(1.62,1.71,1.78)*window+vec3(.96,1.20,1.65)*line;
 base+=vec3(.72,.93,1.06)*sq(sq(west))+vec3(.70,.40,.88)*sq(sq(east));
 return base;
}
// Secondary pavilion reflection from the twelve radial facets. Trace a
// single internal bounce, in the stone's own coordinates. Other materials
// never run this loop. Bound the intersection test to the convex pavilion.
vec3 pavilion(vec3 ray){
 vec3 d=transpose(basis)*ray;
 vec3 p=local+d*.004;
 float best=20.;
 vec3 exitNormal=vec3(0.,1.,0.);
 vec2 radial=vec2(.965925826,.258819045);
 for(int i=0;i<12;i++){
  vec3 wall=vec3(radial.x,-.8686,radial.y);
  float nearT=(.7991-dot(p,wall))/max(dot(d,wall),.0001);
  if(nearT>0. && nearT<best){best=nearT;exitNormal=wall;}
  radial=mat2(.866025404,.5,-.5,.866025404)*radial;
 }
 vec3 bounce=normalize(basis*reflect(d,normalize(exitNormal)));
 vec3 light=environment(bounce,.022);
 float band=strip(bounce.y+.27*bounce.z,.072,.036);
 return light*vec3(.39,.66,1.)+band*vec3(.40,.64,.84);
}
vec3 gem(vec3 n,vec3 v,vec3 reflected,float facing){
 vec3 ray=refract(-v,n,.662);
 vec3 back=normalize(vec3(-n.x,-n.y,n.z)+.68*local+.12);
 vec3 inside=reflect(ray,back);
 float cut=dot(inside,vec3(.75,.51,.41));
 float refracted=strip(cut+.06,.12,.08);
 float seam=strip(cut+.12,.013,.028);
 float scatter=strip(dot(inside,vec3(-.38,.78,.49))-.29,.024,.02);
 float edge=1.-facing;
 vec3 body=finish==11.?vec3(.28,.09,.65):finish==10.?vec3(.018,.035,.16):
  finish==7.?mix(vec3(.052,.13,.84),vec3(.07,.69,.97),.45+.40*inside.x):
  mix(vec3(.015,.083,.50),accent,.16+.15*inside.y);
 vec3 through=environment(inside,.052);
 vec3 color=body*(.25+.83*through+.51*refracted);
 color+=vec3(.09,.26,.56)*sq(sq(abs(cut)))+.24*through*through;
 color+=vec3(.10,.61,1.)*seam+vec3(.37,.13,.63)*scatter;
 if(piece==11)color=color*.68+pavilion(ray)*.73;
 if(piece==3)color+=vec3(.06,.13,.29)*strip(dot(ray.xy,local.yx),.046,.03);
 if(finish==10.)color*=.46;
 float fresnel=.09+.91*sq(sq(edge))*edge;
 color=mix(color,reflected,fresnel)+reflected*(.15+.34*sq(edge));
 return color+vec3(.18,.50,.80)*sq(edge);
}
void main(){
 vec3 n=normalize(nWorld);
 vec3 v=normalize(view);
 if(dot(v,n)<0.)n=-n;
 float facing=max(0.,dot(n,v)),edge=1.-facing;
 vec3 r=reflect(-v,n);
 vec3 col;
 if(finish==8.||finish==9.){
  if(ready){
   col=finish==8.?texture(wideImage,tex).rgb:texture(tallImage,tex).rgb;
   // Counter the meadow exposure while leaving the source colors intact.
   col*=1.22;
  }else{
   col=mix(vec3(.021,.05,.11),accent*.18,tex.y);
  }
  col+=vec3(.022,.035,.062)*edge;
 }else{
  vec3 env=environment(r,.018);
  float key=max(0.,dot(n,normalize(vec3(-.58,.81,-.54))));
  float sheen=max(0.,dot(r,normalize(vec3(-.72,.45,-.58))));
  float bounce=smoothstep(-.68,.64,n.y);
  if(finish==2.||finish>=7.){
   col=gem(n,v,env,facing);
  }else if(finish==3.){
   col=vec3(.81,.88,.99)*(.21+.50*key+.31*bounce)+env*.29+vec3(.26,.22,.35)*sq(edge);
  }else if(finish==4.){
   col=vec3(.016,.022,.044)+env*.084+vec3(.07,.11,.15)*sq(edge);
  }else if(finish==6.){
   col=vec3(.72,.89,1.08)+env*.28;
  }else{
   vec3 tint=finish==0.?vec3(.92,.97,1.):finish==5.?vec3(1.,.61,.29):vec3(.067,.27,.87);
   vec3 metal=env*.75+vec3(.18)*bounce+.11*key;
   col=tint*metal+env*sq(edge)*.28;
   if(finish==1.)col+=vec3(.014,.064,.30)*(.4+.6*bounce);
   if(finish==5.)col+=vec3(.29,.103,.013)*(.62+.52*bounce);
  }
  float sharp=sq(sq(sq(sq(sq(sheen)))));
  col+=vec3(.85,.96,1.)*sharp*.78;
  col+=vec3(.48,.68,.94)*sq(sq(edge))*.62;
  col*=1.-.12*smoothstep(.04,.77,local.z);
  // A soft shoulder preserves the hue of hot reflections on RGBA8.
  col=col/(1.+.65*max(vec3(0.),col-.80));
 }
 outColor=vec4(col,1.);
}`;
