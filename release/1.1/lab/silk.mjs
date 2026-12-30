// One small, mip-filtered petal swatch, shared by every species. The major
// veins fork near the lip, following the fan. The material lives in petal UVs.
export function silkTexture(gl){
  const n=192,pixels=new Uint8ClampedArray(n*n*4);
  const {sin,cos,abs,exp,PI}=Math;
  for(let y=0;y<n;y++){
    const t=(y+.5)/n;
    for(let x=0;x<n;x++){
      const s=(x+.5)/n*2-1;
      const arc=s*(1+.072*sin(t*4.3))+.028*sin(6.6*s-4*t)+.014*cos(12*s+t*3);
      const rib=arc*5.25+.057*sin(arc*11-t*5.5);
      const branch=Math.max(0,t-.42)*.83;
      const line=(u)=>exp(-Math.pow((u-Math.round(u))*13,2));
      const veins=line(rib)+.61*line(rib-branch)+.42*line(rib+branch*.87);
      const warp=2*PI*(rib+.17*t);
      const fibers=sin(arc*161+sin(arc*18+t*5)*1.95)+.56*sin(224*arc+7*t)+.56*cos(333*arc-6*t);
      const fold=.50*sin(warp)+.30*sin(warp*2.7+.3*t)+.19*sin(warp*5.54+t*.3);
      const i=(y*n+x)*4;
      pixels[i]=128+99*fold+13*fibers;
      pixels[i+1]=112+48*cos(warp)+16*fibers+24*sin(arc*15+t*2)+18*sin(t*5+s*2);
      pixels[i+2]=255*veins*(.3+.7*t);
      pixels[i+3]=128+42*fibers+27*fold+18*cos(101*s+4*t);
    }
  }
  const texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.generateMipmap(gl.TEXTURE_2D);gl.bindTexture(gl.TEXTURE_2D,null);
  return texture;
}

export const GARDEN_VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 detail;
layout(location=3) in vec4 crown;
layout(location=4) in vec4 tangent;
layout(location=5) in vec4 axis;
layout(location=6) in vec4 pigment;
layout(location=7) in vec2 stem;
uniform vec3 camera,interaction;
uniform vec4 optics,waveA,waveB;
uniform float time,sink,air;
out vec3 N,V,T;
out vec4 surface;
flat out vec4 flower;
flat out vec3 light;
out float depth;

float wake(vec4 wave,vec2 q,float aspect){
  vec2 d=(q-wave.xy)*vec2(aspect,1.);
  float r=length(d)-.92*wave.z;
  return wave.w*(1.-smoothstep(.0,.21,abs(r)))*exp(-wave.z*.8);
}
void main(){
  float phase=tangent.w,size=crown.w;
  vec3 base=crown.xyz;
  float x=base.x,z=base.z;
  float local=sin(1.37*time+phase);
  float wind=sin(.86*time-1.10*z+.84*x+.38*local);
  float gust=sin(.5*time+x*1.63-z*.52);
  float sway=.64*wind+.22*gust+.14*local;
  float touch=0.,press=0.;
  if(waveA.w>0.||waveB.w>0.||interaction.z>.001){
    vec3 d=base-camera;
    vec2 p=vec2(d.x,d.y*optics.z-d.z*optics.w)*optics.xy/max(.2,d.z*optics.z+d.y*optics.w);
    float aspect=optics.y/optics.x;
    vec2 dist=(p-interaction.xy)*vec2(aspect,1.);
    float near=interaction.z*(1.-smoothstep(.02,.44,length(dist)));
    float a=waveA.w>0.?wake(waveA,p,aspect):0.;
    float b=waveB.w>0.?wake(waveB,p,aspect):0.;
    touch=a+b+near;
    press=clamp(dist.x*5.,-1.,1.)*near+sign(p.x-waveA.x)*a+sign(p.x-waveB.x)*b;
  }
  float bend=.151*sway+.40*press+air*.11*gust;
  vec3 drift=vec3(bend,-.03*wind*wind-.092*touch,.061*local+.048*gust)*size;
  vec3 up=axis.xyz,right=tangent.xyz;
  vec3 away=cross(right,up);
  // A small angular deflection rotates the whole head including the stamens.
  float bow=bend*.36;
  right.xy+=vec2(right.y,-right.x)*bow;
  up.xy+=vec2(up.y,-up.x)*bow;
  away.xy+=vec2(away.y,-away.x)*bow;
  mat3 basis=mat3(right,up,away);
  vec3 p=position;
  vec3 n=normal;
  if(detail.z==1.||detail.z==2.){
    float anchor=detail.w;
    float blade=detail.z==1.?detail.y:0.;
    vec2 spin=normalize(tangent.xz);
    p.xz=mat2(spin.x,spin.y,-spin.y,spin.x)*p.xz;
    n.xz=mat2(spin.x,spin.y,-spin.y,spin.x)*n.xz;
    p.x+=blade*blade*(.2*sway+.16*press);
    p*=size;
    p+=vec3(stem.y*anchor+size*.42*sin(3.141593*anchor),-stem.x*anchor,0.);
    p+=drift*(1.-anchor);
  }else{
    if(detail.z==0.||detail.z==6.){
      float t=detail.z==6.?detail.w:detail.y;
      p.y+=t*t*(.024*local+.063*touch);
      p.xz*=1.+.057*touch;
    }
    p=basis*p*size+drift;n=basis*n;
  }
  base.y-=sink;
  vec3 d=base+p-camera;
  depth=d.z*optics.z+d.y*optics.w;
  float y=d.y*optics.z-d.z*optics.w;
  gl_Position=vec4(d.x*optics.x,y*optics.y,120.2/119.8*depth-48./119.8,depth);
  N=n;V=-d;surface=detail;flower=pigment;
  T=position.z*right-position.x*away;
  light=vec3(.5+.5*wind,touch,phase);
}`;

export const GARDEN_FRAGMENT=`#version 300 es
precision highp float;
in vec3 N,V,T;
in vec4 surface;
flat in vec4 flower;
flat in vec3 light;
in float depth;
uniform vec3 moon;
uniform float cover;
uniform sampler2D silk;
out vec4 frag;

void main(){
  float mat=surface.z,u=surface.x,t=surface.y,k=surface.w;
  float motion=light.x,touch=light.y;
  vec3 view=normalize(V);
  vec3 n=normalize(N);
  if(dot(n,view)<0.)n=-n;
  float facing=max(0.,dot(n,view));
  float rim=1.-facing;
  float sky=clamp(.45+.55*n.y,0.,1.);
  vec3 col;
  float open=1.-.18*cover;
  float gain=flower.a*(.94+.10*motion+.34*touch);
  if(mat<.5){
    vec4 print=texture(silk,surface.xy);
    float s=2.*u-1.;
    float flank=abs(s);
    float outer=1.-step(.5,k);
    float fibre=print.a-.50;
    vec3 side=normalize(T);
    vec3 ns=normalize(n+side*((print.r-.5)*.55+fibre*.22));
    float face=dot(ns,moon);
    float edgeLight=1.-abs(dot(ns,view));
    vec3 skylight=normalize(vec3(-.49,.89,-.39));
    float diffuse=clamp(.52+.48*dot(skylight,ns),0.,1.);
    float through=max(-face,0.)+max(face,0.)*.83;
    float azimuth=1.-.32*flank*flank+.17*(print.g-.44);
    float folded=.78+.38*(print.g-.42)+.085*fibre;
    float vellum=.18+.57*diffuse+.48*through*open;
    float back=smoothstep(.03,.87,-face);
    float curl=clamp(.5+.5*ns.x,0.,1.);
    float lit=clamp(.21+.50*sky+.63*back+.18*curl,0.,1.);
    float canopy=1.-outer*(1.-smoothstep(.43,.88,t))*.55;
    float occlude=1.-.20*(1.-smoothstep(.02,.28,1.-flank))*(1.-.8*t);
    float tip=smoothstep(.35,1.,t);
    float depthTint=.205+.795*smoothstep(.0,.89,t);
    float density=(.90+.098*k)*azimuth*canopy*occlude;
    vec3 tint=mix(flower.rgb*vec3(.63,.28,.75),flower.rgb,.15+.85*t);
    // Concentrated ultramarine pigment gives way to the thin translucent lip.
    col=tint*folded*depthTint*vellum*density*vec3(1.,.93,1.16)*(.59+.55*lit);
    col+=vec3(.009,.013,.047)*(.56+.44*sky);
    col+=vec3(.147,.247,.26)*through*tip*(.5+.58*sky)*open;
    col+=vec3(.045,.109,.195)*tip*lit*lit*canopy;
    col+=vec3(.075,.035,.075)*(1.-lit)*(.39+.61*tip);
    col+=vec3(.046,.102,.127)*tip*fibre;
    float shaft=.235*smoothstep(.035,.18,t)*(1.-smoothstep(.17,.61,t));
    col+=shaft*vec3(.82,.85,1.)*(.45+.56*print.g)*(.34+.66*canopy);
    col+=vec3(.15,.295,.375)*print.b*canopy*depthTint*(.56+.56*through)*(.72+.60*fibre);
    vec3 halfVector=normalize(view+normalize(vec3(moon.x,.72,moon.z*.58)));
    float glint=pow(max(0.,dot(ns,halfVector)),18.);
    float satin=.32*glint+.24*edgeLight*edgeLight;
    col+=vec3(.42,.65,.82)*satin*(.58+.42*print.a)*depthTint;
    float margin=min((1.-flank)*.56,1.-t);
    float aa=max(.002,fwidth(margin));
    float lip=(1.-smoothstep(.0,.012+aa,margin))*min(1.,.017/aa);
    col+=vec3(.37,.54,.67)*lip*(.22+.78*t)*(.31+.69*through);
    col+=vec3(.04,.19,.28)*rim*rim*(.34+.66*sky);
    col*=gain*vec3(.91,.995,1.);
    col+=vec3(.087,.043,.018)*(1.-smoothstep(.04,.31,t));
    col+=touch*vec3(.06,.22,.28)*(.25+.75*tip);
  }else if(mat<2.5){
    float key=abs(dot(n,moon));
    float vein=1.-smoothstep(.01,.08,abs(u-.5));
    float shade=mat<1.5?.41+.59*t:.84-.28*t;
    vec3 leaf=mix(vec3(.009,.058,.143),vec3(.061,.295,.451),key*sky);
    float freckle=fract((t-.18*abs(u-.5))*9.);
    float ribs=1.-smoothstep(.0,.125,abs(freckle-.5));
    col=(leaf+vec3(.024,.125,.211)*(rim*rim+.46*vein+.17*ribs+touch))*shade*gain;
    col+=vec3(.019,.046,.091)*(.55+.45*t);
  }else if(mat<3.5){
    col=mix(vec3(.16,.095,.07),vec3(.99,.88,.61),t)*gain;
  }else if(mat<4.5){
    float pearl=.44+.56*max(dot(n,normalize(vec3(-.38,.8,-.4))),0.);
    col=mix(vec3(1.,.63,.21),vec3(1.,.94,.72),.27*k)*(.42+.64*pearl)*(.53+.57*gain);
  }else if(mat<5.5){
    float dusty=.5+.5*cos(84.*u+3.*sin(t*22.))*sin(t*74.);
    col=mix(vec3(.012,.009,.061),vec3(.17,.12,.27),sky*dusty)*gain;
    col+=vec3(.047,.046,.09)*sky;
    col+=k*vec3(.4,.51,.79)*smoothstep(.48,.75,t);
    col+=vec3(.86,.61,.29)*(.15+.72*sky)*smoothstep(.56,.69,t)*(1.-smoothstep(.79,.88,t))*dusty;
  }else if(mat>7.5){
    col=mix(vec3(.041,.065,.25),flower.rgb*1.01+vec3(.076,.11,.08),t)*gain*(.80+.20*k)*(.63+.45*sky);
    col+=.145*rim*rim*vec3(.57,.87,1.);
    if(k>1.5)col=mix(vec3(.29,.38,.84),vec3(.78,.93,1.),t)*gain*(.83+.18*(k-2.));
  }else if(mat>6.5){
    col=vec3(.048,.175,.27)*gain;
  }else{
    float l=clamp(dot(n,moon),-1.,1.);
    float sparkle=pow(max(0.,dot(n,normalize(vec3(.54,.56,-.63)))),34.);
    float focus=pow(max(0.,dot(n,normalize(vec3(-.2,-.77,-.59)))),9.);
    col=flower.rgb*(.17+.42*max(0.,-l))+vec3(.39,.75,.93)*(rim*rim+focus*.6);
    col+=vec3(.92,1.,1.)*sparkle*1.75;
  }
  float mist=smoothstep(3.,16.,depth);
  col=mix(col,vec3(.085,.18,.43),mist*.78);
  frag=vec4(col,1.);
}`;
