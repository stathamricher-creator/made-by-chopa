// Optical Atmosphere 0.2 — shared GLSL ES 3.00 source.
export const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in float aMaterial;
layout(location=4) in vec4 aOrigin;
layout(location=5) in vec4 aPose;
layout(location=6) in float aColor;
uniform vec3 uCamera;
uniform vec2 uOptics;
uniform float uPitch,uTime;
uniform bool uSprite;
out vec3 vNormal,vView;
out vec2 vUV;
out float vDepth,vType,vColor,vAge,vPhase;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=aPosition,n=aNormal;
 float wind=sin(uTime*.78+aPose.z+aOrigin.x*.16)*.065+sin(uTime*.37+aOrigin.z*.27)*.025;
 if(uSprite){p.xy*=vec2(1.,1.35);p.y+=.60;p.y*=aPose.w;p.z=0.;}
 else {
  p.y*=aPose.w;n.y/=aPose.w;
  p.xy=rot(aPose.y)*p.xy;n.xy=rot(aPose.y)*n.xy;
  p.xz=rot(aPose.x)*p.xz;n.xz=rot(aPose.x)*n.xz;
  float lean=-.55+.18*sin(aPose.z);p.yz=rot(lean)*p.yz;n.yz=rot(lean)*n.yz;
 }
 float h=max(0.,p.y);p.x+=wind*h*h;n.y-=2.*wind*h*n.x;
 vec3 d=aOrigin.xyz+p*aOrigin.w-uCamera;
 float c=cos(uPitch),s=sin(uPitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 float near=.2,far=120.;
 gl_Position=vec4(d.x*uOptics.x,y*uOptics.y,((far+near)/(far-near))*z-2.*far*near/(far-near),z);
 vUV=aUV;vNormal=normalize(n);vView=-d;vDepth=z;vType=aMaterial;vColor=aColor;vAge=aPose.w;vPhase=aPose.z;
}`;
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal,vView;
in vec2 vUV;
in float vDepth,vType,vColor,vAge,vPhase;
uniform bool uSprite;uniform float uSpecies;
uniform vec3 uLight;
uniform float uTransmission,uOcclusion;
out vec4 outColor;
vec3 tint(float c){if(c<.5)return vec3(.99,.97,.94);if(c<1.5)return vec3(.88,.82,.98);if(c<2.5)return vec3(.78,.93,.91);return vec3(.96,.83,.88);}
float petals(float s){if(s<.5)return 5.;if(s<1.5)return 6.;if(s<2.5)return 5.;if(s<3.5)return 7.;if(s<4.5)return 6.;return 8.;}
void main(){
 vec3 color=tint(vColor);float fog=1.-exp(-max(0.,vDepth-5.)*.018);
 if(uSprite){
  vec2 p=(vUV-vec2(.5,.67))*vec2(2.,2.7);float a=atan(p.y,p.x)+vPhase,r=length(p);
  float count=petals(uSpecies);float petal=.33+.47*pow(abs(cos(a*count*.5)),1.6+.7*sin(vPhase));
  float aa=max(fwidth(r-petal),.008);float flower=1.-smoothstep(petal-aa,petal+aa,r);
  float stem=(1.-smoothstep(.012,.036,abs(vUV.x-.5)))*step(.05,vUV.y)*step(vUV.y,.67);
  vec2 l=(vUV-vec2(.40,.30))*vec2(9.,14.),l2=(vUV-vec2(.62,.42))*vec2(9.,14.);
  float leaf=max(1.-smoothstep(.75,1.,length(l)),1.-smoothstep(.75,1.,length(l2)));
  float alpha=max(flower,max(stem,leaf*.8));if(alpha<.35)discard;
  color=mix(vec3(.085,.18,.13),color*(.68+.30*clamp(r,0.,1.)),flower);
  if(r<.12)color=vec3(.69,.61,.43);
 }else{
  vec3 n=normalize(vNormal),view=normalize(vView);if(dot(n,view)<0.)n=-n;
  vec3 light=normalize(uLight);float nl=dot(n,light),diff=max(nl,0.);
  float hemi=.5+.5*n.y;float rim=pow(1.-abs(dot(n,view)),2.5);
  if(vType<.5){
   float root=smoothstep(.02,.65,vUV.x);float veins=.96+.04*cos((vUV.y-.5)*24.+vUV.x*5.);
   float transmitted=max(-nl,0.)*(.30+.24*root)*uTransmission;
   vec3 base=mix(color*vec3(.58,.55,.69),color,root);
   float rootAO=1.-uOcclusion*.23*(1.-smoothstep(.06,.68,vUV.x));
   color=base*veins*(.34+.42*diff+.12*hemi+transmitted)*rootAO+color*rim*.065;
  }else if(vType<2.5){
   vec3 base=vType<1.5?vec3(.052,.15,.10):vec3(.11,.24,.17);
   float vein=vType>1.5?exp(-abs(vUV.y-.5)*28.)*.09:0.;
   color=base*(.32+.54*diff+.14*hemi+.17*max(-nl,0.))+vec3(vein*.36,vein,vein*.52);
  }else{
   float granule=.84+.16*cos(vUV.x*55.)*cos(vUV.y*76.);
   color=vec3(.72,.60,.34)*granule*(.39+.61*diff);
  }
 }
 color=mix(color,vec3(.025,.027,.049),fog*.44);
 color=color/(1.+.12*max(color-vec3(.72),vec3(0.)));
 outColor=vec4(clamp(color,0.,1.),1.);
}`;
