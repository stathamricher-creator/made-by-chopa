// Two translucent folds, drawn in one call. Phase and brightness live on
// the moving curtain, so the narrow rays follow the folds as they drift.
// Only vertices evaluate the waves. No texture, noise pass or second clock.
const VERTEX=`#version 300 es
precision highp float;
uniform vec4 uView; // seconds, visible fraction, aspect, intensity
out mediump vec4 vRay;
out mediump vec3 vSky;
void main(){
 float t=uView.x,layer=float(gl_InstanceID);
 float u=float(gl_VertexID/2)/384.*1.5-.25;
 float h=mix(-.27,1.,float(gl_VertexID%2));
 float mobile=1.-smoothstep(.62,1.42,uView.z);
 float a=u*6.28-t*.37+1.9*layer;
 float b=u*13.7+.61*sin(a*1.6)+t*.29+2.7*layer;
 float fold=u*24.8+1.4*sin(b)-t*.64;
 float x=u+.037*sin(b)+.018*sin(fold)+.005*sin(fold*1.92+t*.23);
 float base=.198+.021*mobile-.048*layer;
 float y=base+.037*cos(a-.72)+.019*sin(b+.3)+.012*cos(fold)
             +.004*sin(fold*1.82-.6*t);
 float height=.157+.032*cos(a+.8)+.027*sin(fold*.68+t*.29);
 float threads=.56+.22*sin(u*147.+1.7*cos(b)+t*1.1)
                    +.14*sin(u*421.-t*1.8+sin(fold))+.08*cos(u*767.+t*1.9);
 float flare=.66+.24*cos(b+.9)+.10*sin(2.4*a+layer);
 float energy=flare*(.65+.65*threads)*mix(1.,.54,layer);
 // A common vanishing point keeps the rays together in perspective.
 x+=h*height*(.11+.18*sin(.26*t+layer)-x)*mix(.44,1.12,mobile);
 y-=h*height;
 vSky=vec3(x,y,mobile);
 float tone=.5+.5*sin(a+.45*cos(b)-.4*t);
 vRay=vec4(h,energy*uView.w,tone,threads);
 gl_Position=vec4(2.*x-1.,1.-2.*y*uView.y,0.,1.);
}`;

const FRAGMENT=`#version 300 es
precision mediump float;
in vec4 vRay;
in vec3 vSky;
uniform highp vec4 uView;
out vec4 color;
void main(){
 vec2 d=(vSky.xy-vec2(.72,.195))*vec2(uView.z,1.);
 float mask=smoothstep(.0012,.017,dot(d,d));
 float center=1.-smoothstep(.12,.42,abs(vSky.x-.5));
 mask*=1.-center*smoothstep(.118+.114*vSky.z,.251+.062*vSky.z,vSky.y);
 mask*=smoothstep(.046,.13,vSky.y)*(1.-smoothstep(.27,.33,vSky.y));
 float y=vRay.x;
 float column=smoothstep(-.22,.04,y)*(1.-smoothstep(.025,.91,y));
 float edge=smoothstep(-.104,.015,y)*(1.-smoothstep(.01,.20,y));
 float light=mask*vRay.y*(column*(.136+.146*vRay.w)+edge*.219);
 vec3 tint=mix(vec3(.26,.46,1.),vec3(.19,.97,.94),vRay.z);
 tint=mix(tint,vec3(.54,.28,1.),smoothstep(.02,.58,y));
 color=vec4(tint*light,light);
}`;

export function createAurora(gl,linkProgram){
 const program=linkProgram(FRAGMENT,VERTEX);
 const view=gl.getUniformLocation(program,'uView');
 return {
  draw(cam,time,intensity,visible){
   // The poster contains the flowers only. Come up from the real nebula
   // after the initial handoff, even when the canvas extends below Safari.
   const f=Math.min(1,Math.max(0,(time-.09)/1.32));
   if(f===0)return;
   gl.bindVertexArray(null);
   gl.useProgram(program);
   gl.uniform4f(view,time,visible,cam.aspect/visible,intensity*f*f*(3-2*f));
   gl.disable(gl.DEPTH_TEST);
   gl.depthMask(false);
   gl.enable(gl.BLEND);
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   try{gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,770,2)}
   finally{
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
   }
  },
  dispose(){gl.deleteProgram(program)}
 };
}
