// One phase in world space for plant motion, pollen and low drifting fog.
// Both components stay in [0,1] and [-1,1] to preserve the frustum bounds.
export const WIND=`
vec2 windFront(vec2 xz,float t){
 float front=dot(xz,vec2(.41,-.32))+t*.88;
 float beat=sin(front*.53-.25*sin(xz.y*.41+t*.19));
 float crest=smoothstep(-.46,.92,beat);
 return vec2(crest,sin(front+.82*beat+.34*sin(t*.61+xz.y*.16)));
}`;

// Soft cloud shadows in field coordinates, shared by petals, haze and soil.
// The two moving bands break up the shadow edge without a noise texture.
export const MOONLIGHT=`
float moonWindow(vec3 world,float t){
 vec2 p=world.xz+world.y*vec2(.18,.42);
 float fold=sin(dot(p,vec2(.49,.81))-t*.21);
 float gap=sin(dot(p,vec2(.94,-.63))-t*.46+.78*fold+1.6);
 return smoothstep(-.74,.81,gap+.35*fold);
}
vec3 moonWash(vec3 rgb,float light,float gap,float depth){
 float fade=light*(1.-smoothstep(24.,62.,depth));
 vec3 shade=vec3(.69,.72,.83),silver=vec3(1.09,1.12,1.10);
 return rgb*mix(vec3(1.),mix(shade,silver,gap),fade);
}`;

export const MIST=`
vec3 valleyMist(vec3 rgb,vec3 world,float depth,float t){
 if(depth<7.||depth>74.)return rgb;
 float drift=dot(world.xz,vec2(.205,-.16))+t*.44;
 float roll=sin(drift+.65*sin(world.z*.39+t*.11));
 float height=1.38+.52*roll+.29*sin(world.x*.61+world.z*.29+t*.21);
 float fog=(1.-smoothstep(height-.8,height+.56,world.y))*
           smoothstep(7.,19.,depth)*(1.-smoothstep(41.,74.,depth));
 vec3 scatter=mix(vec3(.26,.26,.61),vec3(.27,.59,.9),smoothstep(-6.,7.,world.x));
 return mix(rgb,scatter,fog*(.24+.085*roll));
}`;
