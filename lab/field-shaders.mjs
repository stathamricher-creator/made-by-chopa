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
uniform vec4 uRipple; // origin in NDC, age, strength
uniform vec3 uInteraction; // normalized screen coordinates, smoothly decaying strength
uniform bool uSprite;
out vec3 vNormal,vView,vWorld;
out vec2 vUV;
out float vDepth,vType,vColor,vAge,vPhase,vRipple;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=aPosition,n=aNormal;
 // Two travelling gust fronts, slow coherent wind and independent local flutter.
 float gust=.5+.5*sin(uTime*.49-aOrigin.z*.20+aOrigin.x*.09);
 float wave=sin(uTime*.91-aOrigin.z*.44+aOrigin.x*.25);
 float local=sin(uTime*1.72+aPose.z+aOrigin.x*.16);
 float proximity=1.-smoothstep(8.,24.,aOrigin.z);
 float wind=(.035+.065*gust*gust+.075*proximity*gust)*wave+(.022+.026*proximity)*local;
 float side=(.022+.026*proximity)*sin(uTime*.64-aOrigin.z*.31+aPose.z*.30);
 float cp=cos(uPitch),sp=sin(uPitch);
 vec3 origin=aOrigin.xyz+vec3(0.,aOrigin.w*.85,0.)-uCamera;
 float depth=origin.y*sp+origin.z*cp;
 vec2 screen=vec2(origin.x*uOptics.x,(origin.y*cp-origin.z*sp)*uOptics.y)/max(depth,.2);
 vec2 delta=screen-uInteraction.xy;
 float nearInfluence=exp(-dot(delta,delta)*9.)*uInteraction.z*(1.-smoothstep(8.,23.,depth));
 float radius=length((screen-uRipple.xy)*vec2(uOptics.y/uOptics.x,1.));
 float front=uRipple.z*.85;
 float wavefront=exp(-pow((radius-front)/.16,2.))*exp(-uRipple.z*.85)*uRipple.w;
 float ripple=wavefront*(1.-smoothstep(20.,58.,depth));
 wind+=clamp(delta.x*1.6,-.45,.45)*nearInfluence+clamp(screen.x-uRipple.x,-.8,.8)*ripple*.43;
 side+=ripple*.17;
 vRipple=ripple;
 side+=nearInfluence*.09;
 if(uSprite){p.xy*=vec2(1.,1.35);p.y+=.60;p.y*=aPose.w;p.z=0.;}
 else {
  p.y*=aPose.w;n.y/=aPose.w;
  p.xy=rot(aPose.y)*p.xy;n.xy=rot(aPose.y)*n.xy;
  p.xz=rot(aPose.x)*p.xz;n.xz=rot(aPose.x)*n.xz;
  float lean=-.55+.18*sin(aPose.z);p.yz=rot(lean)*p.yz;n.yz=rot(lean)*n.yz;
 }
 float h=max(0.,p.y);
 p.x+=wind*h*h;p.z+=side*h*h;
 n.y-=2.*h*(wind*n.x+side*n.z);
 vec3 d=aOrigin.xyz+p*aOrigin.w-uCamera;
 float c=cos(uPitch),s=sin(uPitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 float near=.2,far=120.;
 gl_Position=vec4(d.x*uOptics.x,y*uOptics.y,((far+near)/(far-near))*z-2.*far*near/(far-near),z);
 vUV=aUV;vNormal=normalize(n);vView=-d;vWorld=aOrigin.xyz+p*aOrigin.w;vDepth=z;vType=aMaterial;vColor=aColor;vAge=aPose.w;vPhase=aPose.z;
}`;
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal,vView,vWorld;
in vec2 vUV;
in float vDepth,vType,vColor,vAge,vPhase,vRipple;
uniform bool uSprite;uniform float uSpecies;
uniform vec3 uLight;
uniform float uTransmission,uOcclusion,uNeon,uTime;
out vec4 outColor;
vec3 tint(float c){if(c<.5)return vec3(.99,.97,.94);if(c<1.5)return vec3(.88,.82,.98);if(c<2.5)return vec3(.78,.93,.91);return vec3(.96,.83,.88);}
vec3 emissionTint(float c,float phase){
 if(c<.5)return mix(vec3(.60,.71,1.),vec3(.88,.67,1.),.5+.5*sin(phase));
 if(c<1.5)return vec3(.80,.53,1.);
 if(c<2.5)return vec3(.42,.88,1.);
 return vec3(1.,.48,.76);
}
float petals(float s){if(s<.5)return 5.;if(s<1.5)return 6.;if(s<2.5)return 5.;if(s<3.5)return 7.;if(s<4.5)return 6.;return 8.;}
void main(){
 vec3 color=tint(vColor);vec3 neon=emissionTint(vColor,vPhase);
 float zone=smoothstep(.15,.55,abs(vWorld.x)/max(1.,vWorld.z));
 float foreground=1.-smoothstep(8.,30.,vDepth);
 vec3 bankTint=mix(vec3(.30,.64,1.),vec3(.86,.38,1.),smoothstep(-2.,2.,vWorld.x));float crest=.5+.5*sin(uTime*.72-vDepth*.24+vPhase*.22);float pulse=.68+.24*crest+.08*sin(uTime*.91+vPhase);float fog=1.-exp(-max(0.,vDepth-5.)*.018);
 if(uSprite){
  vec2 p=(vUV-vec2(.5,.67))*vec2(2.,2.7);float a=atan(p.y,p.x)+vPhase,r=length(p);
  float count=petals(uSpecies);float petal=.33+.47*pow(abs(cos(a*count*.5)),1.6+.7*sin(vPhase));
  float aa=max(fwidth(r-petal),.008);float flower=1.-smoothstep(petal-aa,petal+aa,r);
  float stem=(1.-smoothstep(.012,.036,abs(vUV.x-.5)))*step(.05,vUV.y)*step(vUV.y,.67);
  vec2 l=(vUV-vec2(.40,.30))*vec2(9.,14.),l2=(vUV-vec2(.62,.42))*vec2(9.,14.);
  float leaf=max(1.-smoothstep(.75,1.,length(l)),1.-smoothstep(.75,1.,length(l2)));
  float alpha=max(flower,max(stem,leaf*.8));if(alpha<.35)discard;
  color=mix(vec3(.085,.18,.13),color*(.76+.24*clamp(r,0.,1.)),flower);
  float edge=smoothstep(.22,.65,r);
  color+=neon*flower*uNeon*pulse*(.10+.22*edge)*(1.-.55*smoothstep(15.,70.,vDepth));
  if(r<.12)color=mix(vec3(.69,.61,.43),neon*.82,uNeon*.45);
 }else{
  vec3 n=normalize(vNormal),view=normalize(vView);if(dot(n,view)<0.)n=-n;
  vec3 light=normalize(uLight);float nl=dot(n,light),diff=max(nl,0.);
  float hemi=.5+.5*n.y;float rim=pow(1.-abs(dot(n,view)),2.5);
  if(vType<.5){
   float root=smoothstep(.02,.65,vUV.x);float veins=.96+.04*cos((vUV.y-.5)*24.+vUV.x*5.);
   float transmitted=max(-nl,0.)*(.30+.24*root)*uTransmission;
   vec3 base=mix(color*vec3(.68,.65,.76),color,root);
   float rootAO=1.-uOcclusion*.23*(1.-smoothstep(.06,.68,vUV.x));
   float channels=pow(.5+.5*cos((vUV.y-.5)*27.+vUV.x*6.),8.)*smoothstep(.15,.45,vUV.x)*(1.-smoothstep(.8,1.,vUV.x));
   float edgeLight=pow(1.-abs(dot(n,view)),3.);
   color=base*veins*(.46+.40*diff+.12*hemi+transmitted)*rootAO+color*rim*.065+neon*uNeon*pulse*(.12+.20*root+.21*rim)+bankTint*uNeon*zone*foreground*(.11+.17*edgeLight+.075*channels);
  }else if(vType<2.5){
   vec3 base=vType<1.5?vec3(.052,.15,.10):vec3(.11,.24,.17);
   float vein=vType>1.5?exp(-abs(vUV.y-.5)*28.)*.09:0.;
   color=base*(.32+.54*diff+.14*hemi+.17*max(-nl,0.))+vec3(vein*.36,vein,vein*.52)+bankTint*uNeon*zone*foreground*(.035+.045*rim);
  }else{
   float granule=.84+.16*cos(vUV.x*55.)*cos(vUV.y*76.);
   color=vec3(.72,.60,.34)*granule*(.39+.61*diff)+neon*uNeon*.12;
  }
 }
 color+=neon*vRipple*(uSprite?.38:(vType<.5?.47:.12));
 color=mix(color,vec3(.025,.027,.049),fog*.40);
 color=color/(1.+.65*max(color-vec3(.78),vec3(0.)));
 outColor=vec4(clamp(color,0.,1.),1.);
}`;
