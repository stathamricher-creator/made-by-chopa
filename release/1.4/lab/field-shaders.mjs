import {WIND,MIST,MOONLIGHT} from '../../1.0/lab/weather.mjs?v=0915';
import {MAX_BEND,MAX_DEPTH_BEND} from '../../1.3/lab/opening.mjs?v=1300';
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
// Share the actual stem motion with the light centred on the flower.
export const BREEZE=`

// Causal impulse of a damped oscillator. There is no kick at t=0, and a
// gentler return after the first bend. Time is in seconds, independent of FPS.
float brush(vec4 pulse, vec2 screen, vec2 ratio, float rate) {
 if(pulse.w<=0.)return 0.;
 float distance=length((screen-pulse.xy)*ratio);
 float t=pulse.z-distance/1.38;
 if(t<=0.||t>1.82)return 0.;
 float phase=rate*t;
 return 1.97*sin(phase)*exp(-.52*phase)*pulse.w*
        (1.-smoothstep(.09,.65,distance))*(1.-smoothstep(1.38,1.82,t));
}
void breeze(vec2 screen,float depth,out vec4 primary,out vec4 secondary,out vec4 petal){
 float seed=aPose.z;
 // A gust travels across the contour of the hill. Long pliable stems
 // respond later and take a wider arc than the shorter ones at their feet.
 float slack=clamp(.04+1.68*(aPose.w-.68)+.58*aOrigin.w+.24*sin(seed+1.21),.08,.98);
 float rate=mix(9.2,4.8,slack);
 float t=uTime-.45*slack;
 vec2 ground=aOrigin.xz;
 float reach=1.-smoothstep(7.,19.,depth);
 float arrival=t-dot(ground,vec2(.68,-.34))+.22*sin(ground.y*1.38+ground.x*.56)-1.12;
 // Two oblique wave trains separate after the crest. Their frequencies
 // are deliberately different, so a group falls back in a changing order.
 float eddy=.58*ground.x+.91*ground.y;
 float crest=sin(.98*arrival+.39*sin(.55*t+eddy*.41));
 float gust=smoothstep(-.78,.97,crest);
 float phase=1.64*arrival+.28*sin(.83*t-.49*ground.y)+.24*sin(seed);
 float soft=sin(phase)+.30*sin(2.31*t+eddy+.54*cos(seed));
 float fine=sin(t*(2.85+.46*cos(seed))+seed+.42*ground.y);
 float crossWind=sin(1.33*t+eddy+.23*fine);
 float flex=.73+.52*slack;
 vec2 force=flex*vec2((.113+.043*gust)*soft+.087*gust+.017*fine,
                      .050*crossWind+.013*gust+.009*fine);
 vec2 ratio=vec2(uOptics.y/uOptics.x,1.);
 vec2 offset=(screen-uInteraction.xy)*ratio;
 float proximity=(1.-smoothstep(.015,.33,length(offset)))*uInteraction.z*reach;
 float a=brush(uRipple,screen,ratio,rate),b=brush(uRipple2,screen,ratio,rate);
 vec2 drift=(screen-uRipple.xy)*ratio*a+(screen-uRipple2.xy)*ratio*b;
 vec2 touch=(offset*proximity*1.08+drift*.78)*vec2(1.,.35);
 float push=clamp((a+b)*reach,-.22,1.);
 force+=vec2(touch.x,.042*push+.014*proximity+touch.y)*reach;
 // Smooth saturation preserves changes in direction even under a fingertip.
 float amp=length(force/vec2(${MAX_BEND},${MAX_DEPTH_BEND}));
 if(amp>.73)force*=(1.-.0729/(amp-.46))/amp;
 float torque=.062*crossWind+.052*soft+.017*fine+.115*push*cos(seed);
 float energy=max(0.,push)*.44+proximity*.31;
 primary=vec4(force,energy,torque);
 secondary=vec4(gust,fine,reach,soft*.7);
 // A delayed lift at the tips and a silver edge crossing the middle rows.
 float gleam=gust*smoothstep(-.14,1.09,soft)*reach;
 petal=vec4(.007*fine+.009*soft+.011*push,.37*gleam,.42*max(0.,push),.034*gust);
}

`;
const MOTION=`uniform float uOpening;
${BREEZE}
void plantMotion(out vec4 m0,out vec4 m1,out vec4 m2){
 float cp=uCameraTrig.x,sp=uCameraTrig.y;
 vec3 origin=aOrigin.xyz+vec3(0.,aOrigin.w*.85,0.)-uCamera;
 float depth=origin.y*sp+origin.z*cp;
 vec2 screen=vec2(origin.x*uOptics.x,(origin.y*cp-origin.z*sp)*uOptics.y)/max(depth,.2);
 vec4 h0=vec4(0.),h1=vec4(0.),h2=vec4(0.);
 if(uOpening>0.){
  breeze(screen,depth,h0,h1,h2);
  if(uOpening>=1.){m0=h0;m1=h1;m2=h2;return;}
 }
 // Two travelling gust fronts, slow coherent wind and independent local flutter.
 vec2 front=windFront(aOrigin.xz,uTime);
 float gust=front.x;
 float wave=front.y;
 float local=sin(uTime*1.72+aPose.z+aOrigin.x*.16);
 float proximity=1.-smoothstep(8.,24.,aOrigin.z);
 float wind=(.026+.093*gust+.074*proximity*gust)*wave+(.012+.018*proximity)*local;
 float side=(.022+.026*proximity)*(.68*sin(uTime*.64-aOrigin.z*.31+aPose.z*.30)+.32*wave);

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
 float vFlow=clamp(flow+wake*.23+ripple*.16,0.,1.);
 float twist=sin(uTime*.8+aPose.z)*.10 + response*.88*sin(uTime*2.+aPose.z*.65);

 wind+=clamp(delta.x*2.4,-.78,.78)*nearInfluence+rippleX*.66;
 // Keep a coherent travelling crest with independent flower phases.
 side+=ripple*.12+rippleY*.18+flow*(.48+.13*proximity*local)+wake*.34*uMeadowWake.y;
 wind+=flow*uSceneFlow.z*(.46+.19*proximity*gust)+wake*clamp((aOrigin.x-uCamera.x)*.5,-1.,1.)*(.44+.10*local);

 side+=nearInfluence*.09;
 float breath=.10*sin(uTime*1.6+aPose.z)+.22*response+.11*flow*local;
 m0=mix(vec4(wind,side,response,twist),h0,uOpening);
 m1=mix(vec4(gust,local,proximity,wave),h1,uOpening);
 m2=mix(vec4(breath,vFlow,ripple,(.08*gust+.045*local)*proximity),h2,uOpening);
}
`;
// The same phosphor palette is used for reflected and scattered light.
export const PHOSPHOR=`
vec3 phosphor(float phase,float species){
 float pigment=fract(.711*phase+.319*species);
 float violet=smoothstep(.57,.84,pigment);
 float ice=1.-smoothstep(.09,.54,pigment);
 return mix(mix(vec3(.078,.34,1.),vec3(.025,.88,1.),ice),
            vec3(.69,.17,1.),violet);
}
`;
export const fieldVertex = sprite => `#version 300 es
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
const bool uSprite=${sprite};
uniform bool uCull,uArtFinish;
${WIND}
${MOTION}
out vec3 vNormal,vView,vWorld;
out vec2 vUV;
out float vDepth;flat out float vType,vColor,vAge,vPhase,vRipple,vResponse,vTwist,vFlow;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// Shortest rotation taking up onto the tangent of the bent stem.
vec3 followStem(vec3 v,vec2 slope){
 float c=inversesqrt(1.+dot(slope,slope));
 vec2 tilt=slope*c;
 float crossHeight=dot(tilt,v.xz);
 v.xz+=tilt*(v.y-crossHeight/(1.+c));
 v.y=c*v.y-crossHeight;
 return v;
}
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
 vec4 m0,m1,m2;mat2 spin,tilt,yaw,bend;
 if(uCachedMotion){
  m0=aMotion0;m1=aMotion1;m2=aMotion2;
  spin=mat2(aMotion3.x,aMotion3.y,-aMotion3.y,aMotion3.x);
  bend=mat2(aMotion3.z,aMotion3.w,-aMotion3.w,aMotion3.z);
  tilt=mat2(aMotion4.x,aMotion4.y,-aMotion4.y,aMotion4.x);
  yaw=mat2(aMotion4.z,aMotion4.w,-aMotion4.w,aMotion4.z);
 }else{
  plantMotion(m0,m1,m2);
  spin=rot(m0.w);tilt=rot(aPose.y);yaw=rot(aPose.x);bend=rot(-.55+.18*sin(aPose.z));
 }
 float wind=m0.x,side=m0.y,response=m0.z;
 float gust=m1.x,local=m1.y,proximity=m1.z,wave=m1.w;
 float cachedBreath=m2.x,elastic=m2.w;
 vTwist=m0.w;vResponse=response;vRipple=m2.z;vFlow=m2.y;
 vec3 pivot=vec3(0.);
 if(uSprite){p.xy*=vec2(1.,1.35);p.y+=.60;p.y*=aPose.w;p.z=0.;}
 else {
  if(aMaterial<.5||aMaterial>2.5){
   vec3 crown=vec3(.09*sin(uSpecies*1.3+.5),.96+.035*sin(uSpecies*2.7),0.);
   pivot=crown;
   vec3 q=p-crown;q.xz=spin*q.xz;n.xz=spin*n.xz;
   if(aMaterial<.5){
    // Radial petal flex, with its normal following the animated surface.
    // Adjacent petals lag the stem by different amounts. Zero at
    // the root, smoothly increasing toward the flexible tip.
    float ordinal=aMaterial*32.;
    float sail=fract(ordinal*.618+.24)*2.-1.;
    float flutter=(.65*local+.35*wave)*sail*(.018+.016*response);
    // Tips on the windward side flex first. Inner petals stay sheltered.
    float delay=ordinal*2.39996+aPose.z;
    float flutterTip=.006*sin(uTime*3.74+delay)*(.40+.60*gust)
        +(.008*wave+.014*response)*sail;
    flutter=mix(flutter,flutterTip,uOpening);
    float breath=cachedBreath+(uArtFinish?flutter*proximity:0.);
    // Shorter inner petals open less than the main whorl. The normal
    // includes the derivative of the same height displacement.
    float u=aUV.x,flare=1.+mix(.20*response+.025*wave,.034*response+.002*wave,uOpening);
    float radius=length(q.xz);
    vec2 radial=q.xz/max(radius,.04);
    if(uArtFinish){
     // A stable stage of opening per stem. Young cups loosen as a touch
     // wave passes. Keep the centre attached and the inner whorl shorter.
     float stage=fract(aPose.z*.731+aPose.x*.417);
     // Naturally tall, star-shaped varieties need less extra curl.
     float cup=(uSpecies==2.||uSpecies==5.)?.30:1.;
     float bud=cup*smoothstep(.74,.96,stage)*(1.-.84*response);
     float reach=max(0.,radius-.026)*2.5;
     float lift=.122*bud+.041*sail*(1.-bud);
     flare*=1.-bud*(.41+.045*sail);
     u=min(u,max(0.,radius-.02)*2.6);
     breath*=1.-.72*bud;
     q.y+=reach*reach*lift;
     n.xz-=radial*(5.*reach*lift)*n.y;
    }
    q.xz*=flare;q.y+=u*u*breath;
    n.xz=(n.xz-radial*(2.*u*breath/.42)*n.y)/flare;
   }else if(uArtFinish&&aUV.x>.49){
    // The stems of the stamens flex at their base, following the corona.
    float extension=smoothstep(.51,.73,aUV.x);
    q.xz*=1.+extension*mix(.23*response+.09*wave,.02*response+.006*wave,uOpening);
    q.y+=extension*cachedBreath*.05;
   }
   p=crown+q;
  }
  p.y*=aPose.w;n.y/=aPose.w;
  p.xy=tilt*p.xy;n.xy=tilt*n.xy;
  p.xz=yaw*p.xz;n.xz=yaw*n.xz;
  p.yz=bend*p.yz;n.yz=bend*n.yz;
 }
 float h=max(0.,p.y);
 vec3 atRest=p,restNormal=n;
 // Approximate the length constraint of a parabolic stem. As the crown
 // swings away from its rest axis it also lowers, following a shallow arc.
 float contraction=.68*min(${MAX_BEND**2},wind*wind+side*side);
 if(uArtFinish&&!uSprite){
  float flex=h*h*(1.+elastic*h);
  p.x+=wind*flex;p.z+=side*flex;
  p.y-=uOpening*contraction*h*h*h;
  n.y-=(2.*h+3.*elastic*h*h)*(wind*n.x+side*n.z);
  n.xz*=1.-3.*uOpening*contraction*h*h;
 }else{
  p.x+=wind*h*h;p.z+=side*h*h;
  n.y-=2.*h*(wind*n.x+side*n.z);
 }
 float depthOffset=0.;
 if(uOpening>0.&&!uSprite&&pivot.y>.0){
  // Rigid head, flexible stem. Anthers and petals keep their relative
  // spacing as the flower leans. The root is fixed in world coordinates.
  pivot.y*=aPose.w;pivot.xy=tilt*pivot.xy;pivot.xz=yaw*pivot.xz;pivot.yz=bend*pivot.yz;
  float y=max(.0,pivot.y);
  vec2 slope=vec2(wind,side)*(2.*y+3.*elastic*y*y)/(1.-3.*contraction*y*y);
  vec3 center=pivot;
  center.xz+=vec2(wind,side)*(y*y*(1.+elastic*y));
  center.y-=contraction*y*y*y;
  p=mix(p,center+followStem(atRest-pivot,slope),uOpening);
  n=mix(n,followStem(restNormal,slope),uOpening);
  // Neighbouring lips can cross at the macro scale. Reserve a narrower
  // depth interval around each crown, keeping its own petal order and
  // full perspective. A small bias prevents stems poking through a cup.
  vec3 axis=vec3(0.,sp,cp);
  vec3 anchor=mix(pivot,center,.46);
  float band=1.-smoothstep(4.,8.,aOrigin.z);
  depthOffset=uOpening*band*aOrigin.w*(.75*dot(axis,anchor-p)-.092);
 }
 vec3 d=aOrigin.xyz+p*aOrigin.w-uCamera;
 float y=d.y*cp-d.z*sp,z=d.y*sp+d.z*cp;
 float near=.2,far=120.;
 float bias=depthOffset/max(.20,z+depthOffset);
 gl_Position=vec4(d.x*uOptics.x,y*uOptics.y,((far+near)/(far-near))*z-2.*far*near/(far-near)*(1.-bias),z);
 vUV=aUV;vNormal=normalize(n);vView=-d;vWorld=aOrigin.xyz+p*aOrigin.w;vDepth=z;vType=aMaterial;vColor=aColor;vAge=aPose.w;vPhase=aPose.z;
}`;
// Fragment rejection is required only on the small, transparent silhouettes.
// Specialize both programs so opaque flowers can use early depth rejection.
export const fieldFragment = sprite => `#version 300 es
precision highp float;
in vec3 vNormal,vView,vWorld;
in vec2 vUV;
in float vDepth;flat in float vType,vColor,vAge,vPhase,vRipple,vResponse,vTwist,vFlow;
uniform float uOpening;
uniform sampler2D uVeins;
const bool uSprite=${sprite};
uniform bool uBotanical,uArtFinish;uniform float uSpecies;
uniform vec3 uLight;
uniform vec4 uMoon;
uniform float uMoonCover;
uniform vec4 uExhibitLight;
uniform vec3 uSpill;
uniform float uTransmission,uOcclusion,uNeon,uTime;
out vec4 outColor;
${MIST}
${MOONLIGHT}
${PHOSPHOR}
vec3 tint(float c){return mix(vec3(.025,.085,.54),vec3(.035,.30,.80),c/3.);}
vec3 emissionTint(float c,float phase){return mix(vec3(.035,.18,.79),vec3(.10,.51,.91),.25+.18*c+.08*sin(phase));}
float petals(float s){if(s<.5)return 5.;if(s<1.5)return 6.;if(s<2.5)return 5.;if(s<3.5)return 7.;if(s<4.5)return 6.;return 8.;}
void main(){
 float gap=uMoon.w>0.?moonWindow(vWorld,uTime)*(1.-.33*uMoonCover):1.;
 vec3 color=tint(vColor);vec3 neon=emissionTint(vColor,vPhase);
 float iris=0.,frost=0.;
 if(uBotanical&&!uSprite&&vType<.5&&vDepth<18.){
  float distanceFade=1.-smoothstep(8.,18.,vDepth);
  float seed=.5+.5*sin(vPhase*2.17+uSpecies*2.41);
  frost=distanceFade*smoothstep(.86,.99,seed);
  iris=distanceFade*(1.-smoothstep(.018,.15,seed));
  color=mix(color,vec3(.055,.48,.86),frost*.60);
  color=mix(color,vec3(.38,.13,.69),iris*.70);
  neon=mix(neon,vec3(.15,.64,.97),frost*.55);
  neon=mix(neon,vec3(.51,.21,.76),iris*.61);
 }
 float zone=smoothstep(.15,.55,abs(vWorld.x)/max(1.,vWorld.z));
 float foreground=1.-smoothstep(8.,30.,vDepth);
 float bankSide=smoothstep(-2.,2.,vWorld.x);vec3 bankTint=mix(vec3(.075,.23,.95),vec3(.035,.52,1.),bankSide);float crest=.5+.5*sin(uTime*.72-vWorld.z*.24+vWorld.x*.18+vPhase*.10);float pulse=.68+.24*crest+.08*sin(uTime*.91+vPhase);float fog=1.-exp(-max(0.,vDepth-5.)*.018);
 ${sprite?`{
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
 }`:`{
  vec3 n=normalize(vNormal),view=normalize(vView);if(dot(n,view)<0.)n=-n;
  vec3 light=normalize(uLight);float nl=dot(n,light),diff=max(nl,0.);
  float hemi=.5+.5*n.y;float grazing=1.-abs(dot(n,view));float rim=grazing*grazing*sqrt(max(0.,grazing));
  if(vType<.5){
   float u=vUV.x,q=2.*vUV.y-1.,across=abs(q);
   float outer=smoothstep(.02,.68,u);
   float edge=smoothstep(.81,1.,across)*smoothstep(.10,.36,u);
   float tip=smoothstep(.76,1.,u);
   float thin=max(edge,tip);
   float through=max(-nl,0.)*(.30+.24*outer)*uTransmission;
   float ao=1.-uOcclusion*.43*(1.-smoothstep(.06,.68,u));
   float hemiLight=.56+.31*diff+.13*hemi+through;
   if(uArtFinish&&uBotanical){
    // Wavelength-dependent scatter in the thin lip and a blue-violet
    // shadow body. Specular silk changes with the actual curved normal.
    float close=1.-smoothstep(8.,22.,vDepth);
    float seed=.5+.5*sin(vPhase*1.79+uSpecies);
    float lunar=.5+.5*nl;
    vec3 pearl=mix(vec3(.27,.61,1.),vec3(.45,.44,.95),seed);
    vec3 body=mix(color,neon,.17);
    vec3 shadow=mix(vec3(.018,.032,.18),vec3(.085,.044,.23),seed);
    float thickness=smoothstep(.04,.74,across)*(.70-.45*tip);
    vec3 tissue=mix(shadow,body,.18+.82*outer);
    // A translucent wash follows each petal from the indigo throat to the lip.
    float wash=smoothstep(.35,1.,u)*(.44+.36*lunar+.20*hemi);
    tissue=mix(tissue,vec3(.51,.80,.98),frost*wash*.80);
    tissue=mix(tissue,vec3(.82,.64,.97),iris*wash*.92);
    float fold=1.-.53*thickness;
    color=tissue*(.81*hemiLight+.27*lunar)*mix(.80,1.,ao)*fold;
    color+=neon*uNeon*pulse*(.09+.13*outer+.24*rim);
    color+=bankTint*uNeon*zone*foreground*(.075+.13*rim);
    float scatter=thin*(.19+.27*through+.12*lunar+.21*rim);
    color+=mix(pearl,vec3(.18,.79,1.),lunar*.76)*scatter;
    if(vDepth<22.){
     // The central vein and its fine branches fade at their Nyquist limit.
     // Modulate the velvet reflection with fluting instead of painting lines.
     float span=max(fwidth(q),.004);
     float keel=(1.-smoothstep(0.,.042+span,across))*smoothstep(.05,.36,u)*(1.-tip);
     float vein=across*(14.+6.*u)-u*2.4+sin(u*4.+vPhase)*.68;
     float fiber=.5+.5*cos(vein);
     float feather=fiber*fiber*fiber;
     float relief=smoothstep(.04,.30,u)*(1.-smoothstep(.80,1.,u))*(1.-smoothstep(.036,.16,span));
     float filament=.5+.5*cos(vein*2.7+u*2.);
     float silk=max(0.,dot(n,normalize(light+view)));
     float s2=silk*silk,s4=s2*s2,s8=s4*s4,s16=s8*s8;
     // Broaden the silk highlight; keep lunar edges and dew as distinct materials.
     float sheen=(.16*s8+.17*s16+.045*s16*s16)*(.72+.28*fiber);
     vec3 thread=mix(pearl,vec3(.24,.85,1.),.26+.54*lunar);
     color*=1.-close*relief*(.13*(1.-fiber)+.048*(1.-filament));
     color+=close*relief*thread*(keel*.18+feather*(.022+.08*sheen)+filament*.014);
     color+=close*(pearl*sheen+thread*rim*(.19+.24*thin)+vec3(.04,.24,.57)*through*(.34+.42*tip));
     // Dim the overlap where a cupped petal tucks under its neighbour.
     float overlap=smoothstep(.28,.92,across)*(1.-smoothstep(.24,.84,u));
     color*=1.-close*overlap*(.31+.18*(1.-lunar));
     color+=close*relief*thread*(.053*feather+.042*keel)*outer;
     // Catch moonlight on the raised lip, leaving the folds in shadow.
     float lip=smoothstep(.81,.985,u)*(1.-.7*thickness)*(.24+.76*lunar);
     color+=close*lip*mix(vec3(.085,.12,.14),vec3(.21,.15,.13),iris);
     // Cool light reflected by the white heart, strongest under the anthers.
     float throat=1.-smoothstep(0.,.29,u);
     color+=close*throat*mix(vec3(.20,.35,.79),vec3(.43,.64,1.),fiber)*(.49+.23*diff);
     // Irregular shallow nectary ridges fan out from the heart. Their signal
     // is attached to each petal and fades before the line spacing is subpixel.
     float nearHeart=smoothstep(.03,.13,u)*(1.-smoothstep(.26,.55,u));
     float flute=q*(17.+9.*u)+sin(vein*.34+vPhase)*.75;
     float ridge=.5+.5*cos(flute);
     float pigment=close*nearHeart*(1.-smoothstep(.40,1.95,fwidth(flute)));
     vec3 nectar=mix(vec3(.37,.56,.91),vec3(.69,.64,.96),iris*.65);
     color+=pigment*(nectar*(.095+.085*silk)*ridge*ridge-thread*.041*(1.-ridge));
     // A second, much more distant light. The steep half-vector lobe
     // glides over folds while the light through the tissue stays broad.
     float moonFacing=dot(n,uMoon.xyz);
     float back=max(0.,-moonFacing);
     float halfDot=max(0.,dot(n,normalize(view+uMoon.xyz)));
     float lobe=halfDot*halfDot;
     lobe*=lobe;lobe*=lobe;lobe*=lobe;
     float luminance=close*uMoon.w*(.34+1.04*gap);
     float silver=(.12+.32*thin)*back+.10*max(0.,moonFacing);
     float sheenMoon=lobe*(.18+.65*lobe*lobe)*(.67+.33*fiber);
     color*=1.-close*uMoon.w*(.12+.21*(1.-outer)+.08*thickness);
     color+=luminance*(vec3(.23,.59,.97)*silver*(.32+.68*outer)
                     +vec3(.65,.87,1.)*sheenMoon);
     if(uOpening>0.&&vDepth<10.){
      // Vary handedness and the course of the midrib from petal to petal.
      // The material follows the original UVs through the entire bend.
      float fingerprint=fract(vType*19.77+vPhase*.711+uSpecies*.167);
      float veinV=mix(vUV.y,1.-vUV.y,step(.5,fingerprint));
      veinV+=(fingerprint-.5)*.11*sin(u*4.38+vPhase)*u*(1.-q*q);
      vec2 uv=vec2(u,veinV);
      vec4 detail=texture(uVeins,uv,-.37);
      float reliefLight=(detail.b-.5)*(.31+.69*lunar);
      float bodyLight=detail.g-.5;
      float near=uOpening*(1.-smoothstep(4.5,10.,vDepth));
      float veins=detail.r*(.50+.50*through+.41*gap);
      float lipDistance=min(.54*(1.-across),1.-u);
      float lipWidth=max(.001,fwidth(lipDistance));
      float fringe=(1.-smoothstep(0.,.008+lipWidth,lipDistance))*min(1.,.017/lipWidth);
      float bloomMask=smoothstep(.03,.24,u)*(1.-.53*thin);
      vec3 silverBlue=mix(vec3(.56,.83,1.),vec3(.98,.77,1.),iris);
      // Shallow veins catch side light while the adjacent fold stays dark.
      vec3 body=color*(.91+.49*bodyLight+.25*reliefLight);
      vec3 fibreLight=mix(phosphor(vPhase,uSpecies),silverBlue,.37+.30*gap);
      body+=fibreLight*(.72*veins+.20*reliefLight)*bloomMask;
      body+=fibreLight*(.12+vFlow)*detail.a*bloomMask;
      body+=vec3(.20,.33,.41)*fringe*(.29+.71*outer)*(.4+.6*back);
      body*=1.-.36*detail.a;
      body+=vec3(.26,.26,.12)*detail.a*max(0.,lunar-.27);
      body*=1.-.19*(1.-outer)*(.55+.45*across);
      color=mix(color,body,near);
     }
     // A silver edge appears on the lit side of the rolled petal.
     color+=vec3(.23,.36,.41)*lip*gap*gap*close*uMoon.w*(.38+.62*abs(moonFacing));
     // A lens attached to the petal's own surface, lit from the same
     // direction as the blades. Attenuate below a pixel to avoid sparkle.
     float code=vType*32.;
     float dew=fract(vPhase*.781+code*.618+uSpecies*.131);
     vec2 surface=vUV*vec2(.42,.24);
     vec2 ddx=dFdx(surface),ddy=dFdy(surface);
     if(dew>.56&&vDepth<8.){
      float a=fract(5.71*dew+.21*vPhase);
      float b=fract(3.13*dew+vPhase*.67);
      vec2 center=vec2(.39+.38*a,.26+.48*b)*vec2(.42,.24);
      float radius=.009+.010*fract(17.37*dew+code*.71)+.0045*uOpening;
      vec2 p=(surface-center)/radius;
      float rr=dot(p,p);
      float px=max(length(ddx),length(ddy))/radius;
      if(rr<2.6&&px<1.12){
       float visibility=(1.-smoothstep(.42,1.12,px))*(1.-smoothstep(5.,8.,vDepth));
       vec2 gradient=vec2(dot(p,ddx),dot(p,ddy));
       vec2 lens=gradient*sqrt(rr/max(dot(gradient,gradient),.000000001));
       float edge=clamp(.65*px,.055,.49);
       float mask=1.-smoothstep(1.-edge,1.+edge,rr);
       vec2 key=normalize(vec2(light.x-.18,light.y+.10));
       float face=dot(lens,key);
       float shadow=(1.-smoothstep(.54,1.43,length(lens+key*.28)))*.57;
       float glint=1.-smoothstep(.03,.24+.19*px,length(lens-key*.42));
       float arc=smoothstep(.22,.91,-face)*(1.-smoothstep(.64,1.,rr));
       vec3 refracted=color*(.63+.48*clamp(-face,0.,1.));
       vec3 glass=refracted+vec3(.18,.47,.68)*arc+vec3(.17,.33,.52)*rr*rr;
       glass+=vec3(.80,.94,1.)*glint*(.82+.18*lunar);
       float catchlight=1.-smoothstep(.06,.27+.18*px,length(lens-vec2(.31,-.42)));
       glass+=vec3(.64,.86,1.)*catchlight*luminance;
       color=mix(color,mix(color*(1.-shadow),glass,mask),visibility);
      }
     }
    }
   }else{
    // Simpler material for the legacy document and stage views.
    float veins=.94+.06*cos((vUV.y-.5)*24.+u*5.);
    color*=mix(.40,1.,outer)*veins*hemiLight*ao;
    color+=neon*uNeon*pulse*(.13+.21*outer+.24*rim)+bankTint*uNeon*zone*foreground*(.11+.17*rim);
    color+=vec3(.025,.25,.58)*uNeon*(edge*.65+tip*.32);
   }
  }else if(vType<2.5){
   float u=vUV.x,side=abs(2.*vUV.y-1.);
   float keel=1.-smoothstep(.0,.13,side);
   float lip=smoothstep(.70,1.,side);
   vec3 tint=mix(vec3(.026,.10,.31),vec3(.024,.225,.33),.5+.5*sin(vPhase));
   vec3 base=vType<1.5?vec3(.027,.075,.142):tint*(.48+.65*u);
   color=base*(.46+.47*diff+.18*hemi+.21*max(-nl,0.));
   if(vType>1.5){
    float lamina=.67+.33*cos(side*10.-u*3.);
    color*=.80+.20*lamina;
    color+=vec3(.028,.13,.19)*(keel*.56+lip*.52+rim*.88)*(.26+.74*u);
    color+=vec3(.026,.076,.25)*uNeon*crest*u;
   }
   color+=vec3(.012,.065,.132)*rim+bankTint*uNeon*zone*foreground*(.044+.061*rim);
  }else{
   // A pearl pistil, curved translucent filaments, and luminous pollen.
   float u=vUV.x;
   float facing=.22+.78*diff;
   if(u<.5){
    float cell=.5+.5*cos(vUV.y*56.5487+sin(u*35.)*.7)*cos(u*39.);
    float textureWeight=1.-smoothstep(.07,.20,length(fwidth(vUV)));
    float grain=mix(.92,.78+.22*cell,textureWeight);
    color=mix(vec3(.34,.48,.84),vec3(1.,.98,.93),facing)*grain+vec3(.13,.12,.16)*(1.-u*2.);
   }else if(u<.76){
    color=mix(vec3(.30,.47,.92),vec3(.94,.99,1.),smoothstep(.51,.73,u))*(.75+.25*facing);
   }else{
    color=mix(vec3(.62,.75,1.),vec3(1.,.97,.88),facing)+vec3(.10,.14,.18)*rim;
    if(uBotanical&&uArtFinish){
     float pollen=(1.-smoothstep(4.,13.,vDepth))*(.55+.45*fract(vPhase*.73));
     color=mix(color,mix(vec3(.83,.45,.21),vec3(1.12,.88,.53),facing),pollen);
    }
   }
  }
 }`}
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
 // The travelling pulse catches the lip first. Saturate the colder blues
 // gradually so the surface relief remains legible even under two gestures.
 if(uBotanical&&uArtFinish&&!uSprite&&vType<.5){
  float shimmer=max(smoothstep(.72,1.,vUV.x),smoothstep(.72,1.,abs(2.*vUV.y-1.)));
  float energy=.68*vResponse+.42*vFlow+.26*vRipple;
  vec3 radiance=mix(neon,vec3(.34,.79,1.),.18+.48*shimmer);
  color+=radiance*energy*(.46+.56*shimmer)*(1.-.52*min(color,vec3(1.)));
  color.g+=energy*(.067+.034*shimmer);
 }else{
  color+=(neon+vec3(.066,.25,.16)*vFlow)*vFlow*(uSprite?.28:(vType<.5?.47:.025));
  color+=neon*vResponse*(uSprite?.50:(vType<.5?.65:.08));
  color+=vec3(.055,.16,.29)*vRipple*(uSprite?.26:(vType<.5?.42:.06));
  if((!uSprite&&vType<.5)||(uSprite&&vUV.y>.45))color.g+=vResponse*.13;
 }
 // Blue hour. Light scatters at the same depth in the meadow and on
 // the plants above it. Keep the sky transparent for the celestial plane.
 if(uBotanical){
  float air=smoothstep(9.,62.,vDepth);
  vec3 horizon=mix(vec3(.103,.146,.315),vec3(.050,.179,.37),smoothstep(-.65,.65,vWorld.x/max(1.,vWorld.z)));
  color=mix(color,horizon,air*.90);
  // Scattered light in the valley. The ridges stay dark in front of it.
  if(uMoon.w>0.&&vDepth>6.){
   float offset=(vView.x*uMoon.z-vView.z*uMoon.x)/vDepth;
   float shaft=1./(1.+offset*offset*20.);
   float ridge=smoothstep(6.,23.,vDepth)*(1.-smoothstep(36.,76.,vDepth));
   float mist=smoothstep(14.,55.,vDepth);
   color*=1.-uMoon.w*.19*ridge*(1.-shaft);
   color+=uMoon.w*(.48+.85*gap)*(vec3(.053,.108,.16)*shaft*ridge+vec3(.064,.112,.175)*mist*(.26+.74*shaft));
  }
  color=valleyMist(color,vWorld,vDepth,uTime);
  if(uMoon.w>0.)color=moonWash(color,uMoon.w,gap,vDepth);
  float veil=smoothstep(13.,42.,vDepth)*(1.-smoothstep(42.,86.,vDepth));
  color+=vec3(.023,.043,.095)*veil*(.80+.13*sin(vWorld.z*.19+sin(vWorld.x*.21)*1.6));
 }
 color=mix(color,vec3(.006,.018,.065),fog*.31);
 if(uOpening>0.&&uBotanical){
  // Bioluminescence follows the moving tissue, including the back of a petal.
  vec3 lightInk=phosphor(vPhase,uSpecies);
  float drive=.84+.26*crest+1.6*vFlow+.84*vResponse;
  float front=1.-smoothstep(3.,11.,vDepth);
  float power=uOpening*(.30+.70*front);
  ${sprite?`
   vec2 local=(vUV-vec2(.5,.67))*vec2(2.,2.7);
   float pin=1.-smoothstep(.03,.31,dot(local,local));
   float key=smoothstep(.22,.91,fract(vPhase*.67));
   color+=power*lightInk*pin*key*drive*(1.-smoothstep(13.,52.,vDepth))*.51;
  `:`
   if(vType<.5){
    float u=vUV.x,width=min(vUV.y,1.-vUV.y);
    // Measure both sides in petal coordinates. Below one pixel, attenuate
    // the luminous rim instead of turning a distant blade solid white.
    float dist=min(.51*width,1.-u);
    float pixel=max(.0025,fwidth(dist));
    float edgeLight=(1.-smoothstep(.001,.009+pixel,dist))*min(1.,.017/pixel);
    float diffusion=exp2(-31.*dist);
    float id=fract(vType*17.09+vPhase*.381+uSpecies*.475);
    float transmission=.5+.5*dot(normalize(vNormal),vec3(-.57,.79,.22));
    float exitance=drive*(.40+.74*id)*(.56+.44*front)*(.79+.37*transmission);
    float face=smoothstep(.05,.47,u);
    float tip=smoothstep(.60,1.,u);
    float pulse=smoothstep(.16,.66,u)*smoothstep(.14,.82,crest);
    vec3 clear=mix(lightInk,vec3(.50,.96,1.),.14+.27*tip);
    vec3 rimLight=(lightInk*diffusion*.66+clear*edgeLight*1.58)*face;
    // A refracted band inboard of the emitting edge, under a fine white seam.
    rimLight+=vec3(.50,.81,1.)*edgeLight*edgeLight*face*(.37+.65*tip);
    float heart=1.-smoothstep(.02,.45,u);
    float ridge=1.-smoothstep(.0,.13+pixel,abs(vUV.y-.5));
    vec3 veins=lightInk*(heart*(.53+.47*ridge)+ridge*.33*(1.-tip)*face);
    vec3 lit=color*vec3(.65,.71,.83);
    lit+=lightInk*(.055+.079*tip+.050*pulse);
    lit+=exitance*(rimLight+veins)*(.72+.28*front);
    color=mix(color,lit,power);
   }else if(vType>2.5){
    vec3 centre=mix(vec3(.50,.93,1.),vec3(.95,.63,1.),lightInk.r);
    vec3 spark=vUV.x<.5?centre*1.12:vUV.x<.76?centre*.57:vec3(1.,.94,.76)*1.12;
    color+=power*drive*spark*(vUV.x>.76?.13:.49);
   }else{
    color+=power*lightInk*(.028+.101*smoothstep(.63,1.,vUV.x)*vUV.y)*drive;
   }
  `}
 }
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
uniform bool uArtFinish;
${WIND}
${MOTION}
out vec4 tfMotion0,tfMotion1,tfMotion2,tfMotion3,tfMotion4;
void main(){
 plantMotion(tfMotion0,tfMotion1,tfMotion2);
 float twist=tfMotion0.w,lean=-.55+.18*sin(aPose.z);
 tfMotion3=vec4(cos(twist),sin(twist),cos(lean),sin(lean));
 tfMotion4=vec4(cos(aPose.y),sin(aPose.y),cos(aPose.x),sin(aPose.x));
 gl_Position=vec4(0.,0.,0.,1.);
}`;
