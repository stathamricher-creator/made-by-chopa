// One phase in world space for plant motion, pollen and low drifting fog.
// Both components stay in [0,1] and [-1,1] to preserve the frustum bounds.
export const WIND=`
vec2 windFront(vec2 xz,float t){
 float front=dot(xz,vec2(.41,-.32))+t*.88;
 float beat=sin(front*.53-.25*sin(xz.y*.41+t*.19));
 float crest=smoothstep(-.46,.92,beat);
 return vec2(crest,sin(front+.82*beat+.34*sin(t*.61+xz.y*.16)));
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
