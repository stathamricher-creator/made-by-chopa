// Shared by transform feedback and the vertex fallback. A tapered front
// bends stems away from the flight path and lights their crowns together.
const PASSAGE = `
 if(uPassage.z>0.){
  vec2 path=aOrigin.xz-uPassage.xy;
  path.y+=.13*path.x*path.x;
  vec2 q=path*vec2(.31,.67);
  float surge=uPassage.z*(1.-smoothstep(.04,1.,dot(q,q)));
  wind+=surge*clamp(path.x*1.3,-1.,1.)*.39;
  side+=surge*.17;
  flow+=surge*(1.-flow);
 }
`;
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
layout(location=7) in vec4 aMotion0;
layout(location=8) in vec4 aMotion1;
layout(location=9) in vec4 aMotion2;
layout(location=10) in vec4 aMotion3;
layout(location=11) in vec4 aMotion4;
uniform bool uCachedMotion;
uniform vec3 uCamera;
uniform vec2 uOptics;
uniform float uTime;
uniform vec2 uCameraTrig,uCullNorm;
uniform vec2 uMeadowWake; // travel intensity, signed direction
uniform vec3 uPassage;
uniform vec3 uSceneFlow; // spatial handoff: phase, energy, bank direction
uniform vec4 uRipple,uRipple2; // origin in NDC, age, strength
uniform float uSpecies;
uniform vec3 uInteraction; // normalized screen coordinates, smoothly decaying strength
uniform bool uSprite,uCull,uArtFinish;
out vec3 vNormal,vView,vWorld;
out vec2 vUV;
out float vDepth;flat out float vType,vColor,vAge,vPhase,vRipple,vResponse,vTwist,vFlow;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=aPosition,n=aNormal;
 // Conservative early clip: the sphere encloses the undeformed plant plus
 // all bounded gust/interaction displacement. Nothing in the visible frustum
 // is simplified or dropped. Uniform switch allows direct visual ablation.
 if(uCull){
  vec3 d=aOrigin.xyz-uCamera;
  float cc=uCameraTrig.x,ss=uCameraTrig.y,z=d.y*ss+d.z*cc,y=d.y*cc-d.z*ss;
  float radius=6.*aOrigin.w;
  if(z+radius<.2||z-radius>120.||abs(d.x*uOptics.x)>z+radius*uCullNorm.x||abs(y*uOptics.y)>z+radius*uCullNorm.y){
   gl_Position=vec4(2.,2.,2.,1.);return;
  }
 }
 float cp=uCameraTrig.x,sp=uCameraTrig.y;
 float gust,wave,local,proximity,wind,side,response,twist,cachedBreath;mat2 spin,tilt,yaw,bend;float elastic;
 if(uCachedMotion){wind=aMotion0.x;side=aMotion0.y;response=aMotion0.z;twist=aMotion0.w;gust=aMotion1.x;local=aMotion1.y;proximity=aMotion1.z;wave=aMotion1.w;cachedBreath=aMotion2.x;vFlow=aMotion2.y;vRipple=aMotion2.z;vResponse=response;vTwist=twist;spin=mat2(aMotion3.x,aMotion3.y,-aMotion3.y,aMotion3.x);bend=mat2(aMotion3.z,aMotion3.w,-aMotion3.w,aMotion3.z);tilt=mat2(aMotion4.x,aMotion4.y,-aMotion4.y,aMotion4.x);yaw=mat2(aMotion4.z,aMotion4.w,-aMotion4.w,aMotion4.z);elastic=aMotion2.w;}else{
 // Two travelling gust fronts, slow coherent wind and independent local flutter.
 gust=.5+.5*sin(uTime*.49-aOrigin.z*.20+aOrigin.x*.09);
 wave=sin(uTime*.91-aOrigin.z*.44+aOrigin.x*.25+(gust-.5)*.64);
 local=sin(uTime*1.72+aPose.z+aOrigin.x*.16);
 proximity=1.-smoothstep(8.,24.,aOrigin.z);
 wind=(.035+.065*gust*gust+.075*proximity*gust)*wave+(.022+.026*proximity)*local;
 side=(.022+.026*proximity)*sin(uTime*.64-aOrigin.z*.31+aPose.z*.30);
 vec3 origin=aOrigin.xyz+vec3(0.,aOrigin.w*.85,0.)-uCamera;
 float depth=origin.y*sp+origin.z*cp;
 vec2 screen=vec2(origin.x*uOptics.x,(origin.y*cp-origin.z*sp)*uOptics.y)/max(depth,.2);
 vec2 delta=screen-uInteraction.xy;
 float nearInfluence=0.;if(uInteraction.z>0.)nearInfluence=exp(-dot(delta,delta)*9.)*uInteraction.z*(1.-smoothstep(8.,23.,depth));
 vec2 ratio=vec2(uOptics.y/uOptics.x,1.);
 float wavefront=0.,previous=0.;
 if(uRipple.w>0.){float age=uRipple.z;float d1=(length((screen-uRipple.xy)*ratio)-age*.92)/(.16+.075*age);wavefront=exp(-d1*d1)*exp(-age*.56)*(1.-smoothstep(2.15,3.,age))*uRipple.w;}
 if(uRipple2.w>0.){float age=uRipple2.z;float d2=(length((screen-uRipple2.xy)*ratio)-age*.92)/(.16+.075*age);previous=exp(-d2*d2)*exp(-age*.56)*(1.-smoothstep(2.15,3.,age))*uRipple2.w;}
 float reach=1.-smoothstep(20.,58.,depth);
 float ripple=min(1.,wavefront+previous)*reach;
 // Independent impulse origins: the older ring never snaps to the newest touch.
 float rippleX=(clamp((screen.x-uRipple.x)*1.6,-.8,.8)*wavefront+clamp((screen.x-uRipple2.x)*1.6,-.8,.8)*previous)*reach;
 float rippleY=(clamp((screen.y-uRipple.y)*1.6,-.8,.8)*wavefront+clamp((screen.y-uRipple2.y)*1.6,-.8,.8)*previous)*reach;
 // A broad crest passes through the valley in world coordinates, not through UI pixels.
 float crest=3.+uSceneFlow.x*26.;
 float dFlow=(aOrigin.z+uSceneFlow.z*aOrigin.x*.16-crest)/5.5;
 float flow=0.;if(uSceneFlow.y>0.)flow=exp(-dFlow*dFlow)*uSceneFlow.y;
 ${PASSAGE}
 // A bounded near-camera wake bends anchored plants as the viewer passes.
 float wake=0.;
 if(uMeadowWake.x>0.){
  float dz=(aOrigin.z-uCamera.z-3.1)/3.2;
  float dx=(aOrigin.x-uCamera.x)/3.8;
  wake=uMeadowWake.x*exp(-dz*dz-dx*dx);
 }
 response=clamp(nearInfluence*.95+ripple*.80+flow*.52+wake*.40,0.,1.);
 vFlow=clamp(flow+wake*.23+ripple*.16,0.,1.);
 twist=sin(uTime*.8+aPose.z)*.10 + response*.88*sin(uTime*2.+aPose.z*.65);
 vResponse=response;vTwist=twist;
 wind+=clamp(delta.x*2.4,-.78,.78)*nearInfluence+rippleX*.66;
 // Keep a coherent travelling crest with independent flower phases.
 side+=ripple*.12+rippleY*.18+flow*(.48+.13*proximity*local)+wake*.34*uMeadowWake.y;
 wind+=flow*uSceneFlow.z*(.46+.19*proximity*gust)+wake*clamp((aOrigin.x-uCamera.x)*.5,-1.,1.)*(.44+.10*local);
 vRipple=ripple;
 side+=nearInfluence*.09;
 cachedBreath=.10*sin(uTime*1.6+aPose.z)+.22*response+.11*flow*local;
 spin=rot(twist);tilt=rot(aPose.y);yaw=rot(aPose.x);bend=rot(-.55+.18*sin(aPose.z));elastic=(.08*gust+.045*local)*proximity;
 }
 if(uSprite){p.xy*=vec2(1.,1.35);p.y+=.60;p.y*=aPose.w;p.z=0.;}
 else {
  if(aMaterial<.5||aMaterial>2.5){
   vec3 crown=vec3(.09*sin(uSpecies*1.3+.5),.96+.035*sin(uSpecies*2.7),0.);
   vec3 q=p-crown;q.xz=spin*q.xz;n.xz=spin*n.xz;
   if(aMaterial<.5){
    // Radial petal flex, with its normal following the animated surface.
    float breath=cachedBreath;
    float u=aUV.x,flare=1.+.23*response+.024*wave;
    vec2 radial=q.xz/max(length(q.xz),.04);
    q.xz*=flare;q.y+=u*u*breath;
    n.xz=n.xz/flare-radial*(2.*u*breath/.42)*n.y;
   }
   p=crown+q;
  }
  p.y*=aPose.w;n.y/=aPose.w;
  p.xy=tilt*p.xy;n.xy=tilt*n.xy;
  p.xz=yaw*p.xz;n.xz=yaw*n.xz;
  p.yz=bend*p.yz;n.yz=bend*n.yz;
 }
 float h=max(0.,p.y);
 if(uArtFinish&&!uSprite){
  float flex=h*h*(1.+elastic*h);
  p.x+=wind*flex;p.z+=side*flex;
  n.y-=(2.*h+3.*elastic*h*h)*(wind*n.x+side*n.z);
 }else{
  p.x+=wind*h*h;p.z+=side*h*h;
  n.y-=2.*h*(wind*n.x+side*n.z);
 }
 vec3 d=aOrigin.xyz+p*aOrigin.w-uCamera;
 float y=d.y*cp-d.z*sp,z=d.y*sp+d.z*cp;
 float near=.2,far=120.;
 gl_Position=vec4(d.x*uOptics.x,y*uOptics.y,((far+near)/(far-near))*z-2.*far*near/(far-near),z);
 vUV=aUV;vNormal=normalize(n);vView=-d;vWorld=aOrigin.xyz+p*aOrigin.w;vDepth=z;vType=aMaterial;vColor=aColor;vAge=aPose.w;vPhase=aPose.z;
}`;
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal,vView,vWorld;
in vec2 vUV;
in float vDepth;flat in float vType,vColor,vAge,vPhase,vRipple,vResponse,vTwist,vFlow;
uniform bool uSprite,uBotanical,uArtFinish;uniform float uSpecies;
uniform vec3 uLight;
uniform vec4 uExhibitLight;
uniform vec3 uSpill;
uniform float uTransmission,uOcclusion,uNeon,uTime;
out vec4 outColor;
vec3 tint(float c){return mix(vec3(.025,.085,.54),vec3(.035,.30,.80),c/3.);}
vec3 emissionTint(float c,float phase){return mix(vec3(.035,.18,.79),vec3(.10,.51,.91),.25+.18*c+.08*sin(phase));}
float petals(float s){if(s<.5)return 5.;if(s<1.5)return 6.;if(s<2.5)return 5.;if(s<3.5)return 7.;if(s<4.5)return 6.;return 8.;}
void main(){
 vec3 color=tint(vColor);vec3 neon=emissionTint(vColor,vPhase);
 if(uBotanical&&!uSprite&&vType<.5&&vDepth<18.){
  float distanceFade=1.-smoothstep(8.,18.,vDepth);
  float seed=.5+.5*sin(vPhase*2.17+uSpecies*2.41);
  float frost=distanceFade*smoothstep(.86,.99,seed);
  float iris=distanceFade*(1.-smoothstep(.018,.15,seed));
  color=mix(color,vec3(.055,.48,.86),frost*.60);
  color=mix(color,vec3(.24,.09,.67),iris*.52);
  neon=mix(neon,vec3(.15,.64,.97),frost*.55);
  neon=mix(neon,vec3(.38,.16,.83),iris*.45);
 }
 float zone=smoothstep(.15,.55,abs(vWorld.x)/max(1.,vWorld.z));
 float foreground=1.-smoothstep(8.,30.,vDepth);
 float bankSide=smoothstep(-2.,2.,vWorld.x);vec3 bankTint=mix(vec3(.075,.23,.95),vec3(.035,.52,1.),bankSide);float crest=.5+.5*sin(uTime*.72-vWorld.z*.24+vWorld.x*.18+vPhase*.10);float pulse=.68+.24*crest+.08*sin(uTime*.91+vPhase);float fog=1.-exp(-max(0.,vDepth-5.)*.018);
 if(uSprite){
  vec2 p=(vUV-vec2(.5,.67))*vec2(2.,2.7);float a=atan(p.y,p.x)+vPhase+vTwist,r=length(p)/(1.+.18*vResponse);
  float count=petals(uSpecies);float radialCos=cos(a*count*.5);float petal=.33+.47*pow(abs(radialCos),1.6+.7*sin(vPhase));
  float aa=max(fwidth(r-petal),.008);float flower=1.-smoothstep(petal-aa,petal+aa,r);
  float stem=(1.-smoothstep(.012,.036,abs(vUV.x-.5)))*step(.05,vUV.y)*step(vUV.y,.67);
  vec2 l=(vUV-vec2(.40,.30))*vec2(9.,14.),l2=(vUV-vec2(.62,.42))*vec2(9.,14.);
  float leaf=max(1.-smoothstep(.75,1.,length(l)),1.-smoothstep(.75,1.,length(l2)));
  float alpha=max(flower,max(stem,leaf*.8));if(alpha<.35)discard;
  color=mix(vec3(.015,.04,.16),color*(.68+.32*clamp(r,0.,1.)),flower);
  float edge=smoothstep(.22,.65,r);
  float contour=(1.-smoothstep(.015,.095,abs(petal-r)))*flower;
  color+=vec3(.015,.21,.53)*contour*uNeon;
  color+=neon*flower*uNeon*pulse*(.10+.22*edge)*(1.-.55*smoothstep(15.,70.,vDepth));
  float heart=(1.-smoothstep(.085,.17,r))*flower;
  if(uBotanical&&vDepth<32.){
   // Analytic petal volume, radial veins and sculpted blue rim, only on sprites.
   float sector=2.*radialCos*radialCos-1.;
   float valley=clamp(.5+.5*sector,0.,1.);
   float shape=clamp((petal-r)/max(.08,petal),0.,1.);
   float radial2=radialCos*radialCos,radial4=radial2*radial2;float fold=radial4*radial4*radial2;
   float vein=fold*smoothstep(.15,.42,r)*(1.-smoothstep(.65,.82,r));
   float nearDetail=1.-smoothstep(10.,32.,vDepth);
   color*=mix(1.,.72+.35*shape+.13*valley,flower*nearDetail);
   color+=flower*nearDetail*vec3(.018,.19,.52)*(vein*.32+contour*.48);
   color+=flower*vec3(.025,.16,.38)*smoothstep(.42,.79,r)*nearDetail;
   heart=(1.-smoothstep(.050,.116,r))*flower;
  }
  color=mix(color,vec3(1.),heart);
 }else{
  vec3 n=normalize(vNormal),view=normalize(vView);if(dot(n,view)<0.)n=-n;
  vec3 light=normalize(uLight);float nl=dot(n,light),diff=max(nl,0.);
  float hemi=.5+.5*n.y;float grazing=1.-abs(dot(n,view));float rim=grazing*grazing*sqrt(max(0.,grazing));
  if(vType<.5){
   float root=smoothstep(.02,.65,vUV.x);float veins=.94+.06*cos((vUV.y-.5)*24.+vUV.x*5.);
   float transmitted=max(-nl,0.)*(.30+.24*root)*uTransmission;
   vec3 base=mix(color*.40,color,root);
   float rootAO=1.-uOcclusion*.43*(1.-smoothstep(.06,.68,vUV.x));
   float channel=.5+.5*cos((vUV.y-.5)*27.+vUV.x*6.);float channel2=channel*channel;float channel4=channel2*channel2;float channels=channel4*channel4*smoothstep(.15,.45,vUV.x)*(1.-smoothstep(.8,1.,vUV.x));
   float edgeLight=grazing*grazing*grazing;
   float contour=smoothstep(.72,.99,abs(vUV.y*2.-1.))*smoothstep(.08,.35,vUV.x);
   float tip=smoothstep(.76,1.,vUV.x);
   if(uBotanical){base*=.78+.22*cos((vUV.y-.5)*3.14159);}
   color=base*veins*(.58+.27*diff+.12*hemi+transmitted)*rootAO+color*rim*.065+neon*uNeon*pulse*(.13+.21*root+.24*rim)+bankTint*uNeon*zone*foreground*(.11+.17*edgeLight+.075*channels)+vec3(.025,.25,.58)*uNeon*(contour*.65+tip*.32+channels*.23);
   if(uBotanical&&vDepth<22.){
    // A restrained satin material: broad curved relief plus a fine vein.
    // Avoid the previous stack of overlapping high-frequency specular lobes.
    float close=1.-smoothstep(8.,22.,vDepth);
    float across=abs(vUV.y*2.-1.);
    float midrib=exp(-across*22.)*smoothstep(.10,.30,vUV.x)*(1.-smoothstep(.80,1.,vUV.x));
    float spec=max(0.,dot(n,normalize(light+view)));
    float spec2=spec*spec,spec4=spec2*spec2,spec8=spec4*spec4;float satin=spec8*spec4*spec2;
    float grain=.5+.5*cos(across*19.+vUV.x*8.);
    float fold=smoothstep(.22,.96,across);
    color*=1.-close*(.25*fold+.12*(1.-root));
    color+=close*(mix(vec3(.045,.13,.31),vec3(.09,.23,.42),vAge)*satin*.34+vec3(.065,.19,.42)*midrib*.24);
    color+=close*vec3(.065,.19,.40)*contour*(.18+.10*grain)+close*vec3(.012,.036,.065)*midrib*(1.-fold);
    color+=close*vec3(.035,.12,.28)*transmitted*.24;
    if(uArtFinish){
     // A broad silk reflection follows the petal curvature, with deeper folds
     // and a colder tip. Reuse root, midrib, grain and satin already computed.
     float silk=(1.-fold)*satin*(.65+.35*grain);
     float ice=spec8*spec8;
     float facet=midrib*(1.-fold)*(.55+.45*grain);
     float ribLight=midrib*(.32+.68*crest);
     // Cobalt velvet body, ice-blue illuminated lip, and a narrow radial ridge.
     // Use the existing normal, grain and rim; no added texture or geometry cost.
     float lip=contour*(.35+.65*edgeLight);vec3 spectralLip=mix(vec3(.14,.28,.56),vec3(.055,.35,.55),bankSide);
     // Backlit thin tips transition from cobalt to cyan. Keep the centre
     // of the petal darker so the highlighted edges remain legible.
     float thin=tip*.62+contour*.38;
     float through=thin*(.24+.76*transmitted)*(.68+.32*grain);
     color+=close*(vec3(.055,.37,.44)*through+vec3(.09,.28,.24)*channels*root*(.25+.75*satin));
     float valley=fold*(1.-.55*root);
     color*=1.-close*(.25*valley+.10*(1.-root));
     color+=close*(vec3(.036,.16,.34)*(silk*.42+ribLight*.29)+spectralLip*lip*(.50+.18*crest)+vec3(.035,.12,.19)*tip*contour*.16+vec3(.19,.36,.48)*ice*(.15+.15*root)+vec3(.025,.12,.27)*facet*(.17+.12*crest)+vec3(.028,.105,.20)*contour*silk*(.20+.12*crest)+vec3(.035,.095,.17)*grain*midrib*root*.24);
    }
   }
  }else if(vType<2.5){
   vec3 base=vType<1.5?vec3(.012,.035,.105):vec3(.023,.08,.23);
   float vein=vType>1.5?exp(-abs(vUV.y-.5)*28.)*.09:0.;
   color=base*(.32+.54*diff+.14*hemi+.17*max(-nl,0.))+vec3(vein*.36,vein,vein*.52)+bankTint*uNeon*zone*foreground*(.035+.045*rim);
  }else{
   float grid=cos(vUV.x*55.)*cos(vUV.y*76.);float granule=.94+.06*grid*(1.-smoothstep(.10,.36,length(fwidth(vUV))*12.));
   color=vec3(.98,.99,1.)*(.90+.10*granule);if(uBotanical)color*=.90+.10*max(0.,dot(n,light));
  }
 }
 // Compose the middle distance as overlapping pools of light, not a fully
 // illuminated blue carpet. The pattern is anchored to the terrain; neither
 // flower counts nor plant attributes vary with the camera.
 if(uBotanical&&vDepth>5.){
  float middle=smoothstep(5.,12.,vDepth)*(1.-smoothstep(41.,72.,vDepth));
  float pockets=0.;
  if(middle>0.){
   float bend=vWorld.x*.47+sin(vWorld.z*.20)*1.20;
   pockets=smoothstep(.15,.83,.5+.28*sin(bend+vWorld.z*.095)+.22*cos(vWorld.z*.39-vWorld.x*.24));
   float bodyMask=uSprite?smoothstep(.12,.24,length((vUV-vec2(.5,.67))*vec2(2.,2.7))):(vType<2.5?1.:.28);
   color*=mix(1.,.24+.76*pockets,middle*bodyMask);
  }
  float skyward=smoothstep(30.,74.,vDepth);
  color=mix(color,vec3(color.r*.91,color.g*.94,color.b*.86),skyward*.46);
  color+=middle*pockets*vec3(.010,.060,.105)*(uSprite?.68:(vType<.5?.82:.17));
 }
 // A local light from the actual moving aperture, not a screen overlay.
 if(uExhibitLight.w>0.&&uBotanical){
  vec3 d=uExhibitLight.xyz-vWorld;float dist=dot(d,d);
  float pool=uExhibitLight.w/(1.+dist*.32);
  float facing=uSprite?.65:.30+.70*abs(dot(normalize(vNormal),d*inversesqrt(max(dist,.01))));
  color+=uSpill*pool*facing*(uSprite?.62:(vType<.5?1.:.34));
 }
 color+=(neon+vec3(.066,.25,.16)*vFlow)*vFlow*(uSprite?.28:(vType<.5?.47:.025));
 color+=neon*vResponse*(uSprite?.50:(vType<.5?.65:.08));
 // The crest illuminates petal edges while leaving the white hearts intact.
 color+=vec3(.055,.16,.29)*vRipple*(uSprite?.26:(vType<.5?.42:.06));
 if((!uSprite&&vType<.5)||(uSprite&&vUV.y>.45)){color.g+=vResponse*.13;}
 // Air perspective is world-anchored. A faint moonlit cobalt horizon
 // separates the distant banks without an opaque screen-space fog layer.
 if(uBotanical){
  float air=smoothstep(18.,76.,vDepth);
  vec3 horizon=mix(vec3(.015,.028,.072),vec3(.026,.075,.16),smoothstep(-.65,.65,vWorld.x/max(1.,vWorld.z)));
  color=mix(color,horizon,air*.43);
 }
 color=mix(color,vec3(.006,.018,.065),fog*.31);
 color=color/(1.+.65*max(color-vec3(.78),vec3(0.)));
 outColor=vec4(clamp(color,0.,1.),1.);
}`;

// One invocation per plant; the same deformation terms feed every original mesh vertex.
export const MOTION_VERTEX = `#version 300 es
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
uniform float uTime;
uniform vec2 uCameraTrig,uCullNorm;
uniform vec2 uMeadowWake; // travel intensity, signed direction
uniform vec3 uPassage;
uniform vec3 uSceneFlow; // spatial handoff: phase, energy, bank direction
uniform vec4 uRipple,uRipple2; // origin in NDC, age, strength
uniform float uSpecies;
uniform vec3 uInteraction; // normalized screen coordinates, smoothly decaying strength
uniform bool uSprite,uCull,uArtFinish;
out vec4 tfMotion0,tfMotion1,tfMotion2,tfMotion3,tfMotion4;
float vRipple,vResponse,vTwist,vFlow;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 // Two travelling gust fronts, slow coherent wind and independent local flutter.
 float gust=.5+.5*sin(uTime*.49-aOrigin.z*.20+aOrigin.x*.09);
 float wave=sin(uTime*.91-aOrigin.z*.44+aOrigin.x*.25+(gust-.5)*.64);
 float local=sin(uTime*1.72+aPose.z+aOrigin.x*.16);
 float proximity=1.-smoothstep(8.,24.,aOrigin.z);
 float wind=(.035+.065*gust*gust+.075*proximity*gust)*wave+(.022+.026*proximity)*local;
 float side=(.022+.026*proximity)*sin(uTime*.64-aOrigin.z*.31+aPose.z*.30);
 float cp=uCameraTrig.x,sp=uCameraTrig.y;
 vec3 origin=aOrigin.xyz+vec3(0.,aOrigin.w*.85,0.)-uCamera;
 float depth=origin.y*sp+origin.z*cp;
 vec2 screen=vec2(origin.x*uOptics.x,(origin.y*cp-origin.z*sp)*uOptics.y)/max(depth,.2);
 vec2 delta=screen-uInteraction.xy;
 float nearInfluence=0.;if(uInteraction.z>0.)nearInfluence=exp(-dot(delta,delta)*9.)*uInteraction.z*(1.-smoothstep(8.,23.,depth));
 vec2 ratio=vec2(uOptics.y/uOptics.x,1.);
 float wavefront=0.,previous=0.;
 if(uRipple.w>0.){float age=uRipple.z;float d1=(length((screen-uRipple.xy)*ratio)-age*.92)/(.16+.075*age);wavefront=exp(-d1*d1)*exp(-age*.56)*(1.-smoothstep(2.15,3.,age))*uRipple.w;}
 if(uRipple2.w>0.){float age=uRipple2.z;float d2=(length((screen-uRipple2.xy)*ratio)-age*.92)/(.16+.075*age);previous=exp(-d2*d2)*exp(-age*.56)*(1.-smoothstep(2.15,3.,age))*uRipple2.w;}
 float reach=1.-smoothstep(20.,58.,depth);
 float ripple=min(1.,wavefront+previous)*reach;
 // Independent impulse origins: the older ring never snaps to the newest touch.
 float rippleX=(clamp((screen.x-uRipple.x)*1.6,-.8,.8)*wavefront+clamp((screen.x-uRipple2.x)*1.6,-.8,.8)*previous)*reach;
 float rippleY=(clamp((screen.y-uRipple.y)*1.6,-.8,.8)*wavefront+clamp((screen.y-uRipple2.y)*1.6,-.8,.8)*previous)*reach;
 // A broad crest passes through the valley in world coordinates, not through UI pixels.
 float crest=3.+uSceneFlow.x*26.;
 float dFlow=(aOrigin.z+uSceneFlow.z*aOrigin.x*.16-crest)/5.5;
 float flow=0.;if(uSceneFlow.y>0.)flow=exp(-dFlow*dFlow)*uSceneFlow.y;
 ${PASSAGE}
 // A bounded near-camera wake bends anchored plants as the viewer passes.
 float wake=0.;
 if(uMeadowWake.x>0.){
  float dz=(aOrigin.z-uCamera.z-3.1)/3.2;
  float dx=(aOrigin.x-uCamera.x)/3.8;
  wake=uMeadowWake.x*exp(-dz*dz-dx*dx);
 }
 float response=clamp(nearInfluence*.95+ripple*.80+flow*.52+wake*.40,0.,1.);
 vFlow=clamp(flow+wake*.23+ripple*.16,0.,1.);
 float twist=sin(uTime*.8+aPose.z)*.10 + response*.88*sin(uTime*2.+aPose.z*.65);
 vResponse=response;vTwist=twist;
 wind+=clamp(delta.x*2.4,-.78,.78)*nearInfluence+rippleX*.66;
 // Keep a coherent travelling crest with independent flower phases.
 side+=ripple*.12+rippleY*.18+flow*(.48+.13*proximity*local)+wake*.34*uMeadowWake.y;
 wind+=flow*uSceneFlow.z*(.46+.19*proximity*gust)+wake*clamp((aOrigin.x-uCamera.x)*.5,-1.,1.)*(.44+.10*local);
 vRipple=ripple;
 side+=nearInfluence*.09;
 float breath=.10*sin(uTime*1.6+aPose.z)+.22*response+.11*flow*local;
 tfMotion0=vec4(wind,side,response,twist);tfMotion1=vec4(gust,local,proximity,wave);tfMotion2=vec4(breath,vFlow,ripple,(.08*gust+.045*local)*proximity);float lean=-.55+.18*sin(aPose.z);tfMotion3=vec4(cos(twist),sin(twist),cos(lean),sin(lean));tfMotion4=vec4(cos(aPose.y),sin(aPose.y),cos(aPose.x),sin(aPose.x));gl_Position=vec4(0.,0.,0.,1.);
}`;
