import {createGarden} from './garden.mjs?v=1100';
import {ease} from './lunar-field.mjs?v=1100';
// Field Lab: shared GLSL ES 3.00 shaders and instanced WebGL2 renderer.
import {VERTEX,FRAGMENT,MOTION_VERTEX} from '../../1.0/lab/field-shaders.mjs?v=1000';
import {createInstallationRenderer} from '../../1.0/lab/installation-renderer.mjs?v=0920';
import {motionEnvelope,localEnvelope,plantEnvelopes,planeSupports} from '../../1.0/lab/field-frustum.mjs?v=0892';
import {createPetalFlight} from '../../1.0/lab/petal-flight.mjs?v=0916';
import {createPollen} from '../../1.0/lab/pollen.mjs?v=0915';
import {createMeadow} from '../../1.0/lab/meadow.mjs?v=0915';
import {cinematicHeight,meadowBoards,meadowExhibit,processStations,galleryArt,studioAssembly} from '../../1.0/lab/field-layout.mjs?v=0910';

/* Physical editorial installations. Same projection, depth buffer, ground and
   bloom as flowers. One dynamic vertex batch, a single static 1024px atlas. */
const BOARD_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
layout(location=2) in float kind;
uniform vec3 camera;uniform vec2 optics;uniform float pitch;
out vec2 tex;out float material;out vec3 world;out float depth;
void main(){
 tex=uv;material=kind;world=position;vec3 d=position-camera;
 float c=cos(pitch),s=sin(pitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;
 depth=z;gl_Position=vec4(d.x*optics.x,y*optics.y,120.2/119.8*z-48./119.8,z);
}`;
const BOARD_FS=`#version 300 es
precision highp float;
in vec2 tex;in float material;in vec3 world;in float depth;
uniform sampler2D atlas;
uniform vec3 camera,galleryAccent;uniform float clock,rise;out vec4 outColor;
void main(){
 vec3 col;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 viewDir=normalize(camera-world);
 float edge=pow(1.-abs(dot(n,viewDir)),2.4);
 float mineral=.5+.5*sin(world.y*19. + world.x*7.9 + sin(world.y*5.2-world.z*4.3)*1.6);
 float glow=.80+.20*sin(clock*1.35+world.x*.64);
 float scan=(world.y-.5*world.x-(2.0+1.9*sin(clock*.46)))*.57;float sweep=exp(-scan*scan);
 if(material>5.5){
  if(material<7.5){vec3 tint=mix(vec3(.77,.90,1.),galleryAccent,.46);col=mix(galleryAccent*.15,tint,.20+.57*edge)*(.93+.07*glow);}
  else if(material<8.5){col=mix(vec3(.083,.30,.39),vec3(.35,.68,.77),.44+.44*edge)*(.58+.42*glow);}
  else{
   // World-space travelling light. No distortion or overlay on the artwork.
   float pulse=.5+.5*sin(clock*1.35-world.y*2.7+world.x*1.8);
   float birth=1.-smoothstep(.26,.86,rise);
   float filament=.5+.5*sin(world.x*3.1-world.y*4.4+clock*1.6);
   vec3 blue=mix(galleryAccent*.62,mix(galleryAccent,vec3(1.),.24),pulse*.65+filament*.20);
   if(material<9.5)col=mix(galleryAccent*.26,mix(galleryAccent,vec3(1.),.33),.19+.13*pulse+.28*birth);
   else if(material<10.5)col=mix(blue,vec3(.92,.98,1.),.48+.38*pulse)*(.72+.28*birth);
   else col=mix(vec3(.25,.39,.86),vec3(.69,.86,1.),pulse)*(.55+.35*birth);
  }
 }
 else if(material<.5){col=texture(atlas,tex).rgb;col+=vec3(.038,.085,.15)*(sweep*.43+edge*.45)*glow;}
 else if(material<1.5){col=mix(vec3(.032,.067,.097),vec3(.067,.20,.27),mineral*.42+edge*.38)+vec3(.12,.29,.45)*edge;}
 else if(material<2.5){col=mix(vec3(.085,.29,.41),vec3(.42,.71,.83),.2+.65*edge)*glow;}
 else if(material<3.5){col=vec3(.016,.039,.065)+vec3(.027,.059,.084)*mineral;}
 else if(material<4.5){float birth=sin(3.14159265*clamp(rise,0.,1.));col=vec3(.075,.26,.43)*(.52+.38*birth+.10*glow);}
 else {col=mix(vec3(.032,.15,.25),vec3(.27,.58,.83),edge*.70)+vec3(.035,.09,.16)*sweep*glow;}
 col=mix(col,vec3(.018,.035,.085),1.-exp(-max(0.,depth-8.)*.018));
 outColor=vec4(col,1.);
}`;
function makeBoardAtlas(onChange){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d');if(!g)throw Error('board texture unavailable');
 const names=[['01 / CASE 01','БУХ-ИННОВАЦИЯ','КОРПОРАТИВНЫЙ САЙТ'],['01 / CASE 02—03','ATELIER NOIR','MADE BY CHOPA'],['02 / SERVICES','УСЛУГИ','САЙТЫ / СЕРВИСЫ'],['02 / EXPERIENCE','3D И АНИМАЦИЯ','ИНТЕРАКТИВ'],['03 / PROCESS','ОТ ИДЕИ','К ДИЗАЙНУ'],['03 / DELIVERY','К РЕЛИЗУ','РАЗРАБОТКА / QA'],['04 / CONTACT','СВЯЗЬ','MADE BY CHOPA'],['04 / STUDIO','ПРОЕКТ','LET’S CREATE']];
 const previews=[
  {file:'account-desktop.jpg',x:518,y:522,w:244,h:492,aspectScale:2*4.72/3.02},
  {file:'nails-desktop.jpg',x:774,y:522,w:244,h:492,aspectScale:2*4.65/2.88},
  {file:'chopa-cover.jpg',x:6,y:10,w:244,h:492,aspectScale:2*5.03/2.82}
 ];
 const exhibitNames={0:'MADE BY CHOPA',6:'БУХ-ИННОВАЦИЯ',7:'ATELIER NOIR'};
 // Real same-origin case captures. A failed image leaves an honest label, never a fabricated chart.
 function loadCase({file,x,y,w,h,aspectScale=1}){
  const img=new Image();
  img.onload=()=>{g.save();g.fillStyle='#061020';g.fillRect(x,y,w,h);const k=Math.min(w*aspectScale/img.naturalWidth,h/img.naturalHeight);const dw=img.naturalWidth*k/aspectScale,dh=img.naturalHeight*k;g.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.strokeStyle='#b4d7ff';g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1);g.restore();onChange();};
  img.onerror=()=>{onChange();};
  img.src=new URL('../../1.0/preview/assets/cases/'+file,import.meta.url).href;
 }
 for(let i=0;i<8;i++){
  const ox=(i%4)*256,oy=Math.floor(i/4)*512;
  g.save();g.translate(ox,oy);g.beginPath();g.rect(0,0,256,512);g.clip();
  const grad=g.createLinearGradient(0,0,256,512);grad.addColorStop(0,'#203c55');grad.addColorStop(.24,'#10273e');grad.addColorStop(.66,'#0a1a2e');grad.addColorStop(1,'#071522');
  g.fillStyle=grad;g.fillRect(0,0,256,512);
  g.strokeStyle='#a7d8ed50';g.lineWidth=1;g.beginPath();g.moveTo(20,21);g.lineTo(236,21);g.moveTo(20,489);g.lineTo(236,489);g.stroke();
  g.strokeStyle='#b8e3ff0e';g.beginPath();
  for(let l=0;l<12;l++){const x=14+l*20;g.moveTo(x,23);g.bezierCurveTo(x+55,136,x-67,345,x-11,489);}g.stroke();
  g.fillStyle='#b9daff';g.font='600 13px Arial';g.fillText(names[i][0],22,40,212);
  g.fillStyle='#f1f7ff';g.font='bold 30px Arial';g.fillText(names[i][1],22,86,212);
  g.fillStyle='#9fc8ff';g.font='600 13px Arial';g.fillText(names[i][2],22,114,212);
  g.strokeStyle='#75adff';g.lineWidth=2;
  if(exhibitNames[i]){
   g.fillStyle='#061320';g.fillRect(0,0,256,512);
   g.strokeStyle='#7faeba73';g.strokeRect(4.5,7.5,247,497);
   g.restore();continue;
  }else if(i<2){
   g.fillStyle='#071223';g.fillRect(22,145,212,135);
  }else if(i<4){
   // Native landscape layout, not a stretched portrait image.
   g.save();g.scale(.5,2);g.fillStyle='#071525';g.fillRect(0,0,512,256);
   const accent=i===2?'#9ed8ff':'#a7b9ff';const panel=g.createLinearGradient(0,0,512,256);panel.addColorStop(0,'#1c3650');panel.addColorStop(1,'#081424');g.fillStyle=panel;g.fillRect(9,8,494,240);
   g.strokeStyle='#8cbbec75';g.strokeRect(10,9,492,238);
   g.fillStyle=accent;g.font='600 11px Arial';g.fillText(i===2?'02 / WEB DESIGN':'02 / MOTION STUDIO',24,29);
   g.fillStyle='#f2f7ff';g.font='bold 30px Arial';g.fillText(i===2?'Услуги':'3D и анимация',24,63,450);
   const labels=i===2?['Сайт-визитка','Лендинг','Веб-сервис']:['3D-графика','Интерактив','Своя идея'];
   for(let j=0;j<3;j++){const x=24+j*156,y=84;g.fillStyle='#0a1a2c';g.fillRect(x,y,145,91);g.strokeStyle='#7faee655';g.strokeRect(x+.5,y+.5,144,90);g.fillStyle=accent;g.font='600 12px Arial';g.fillText('0'+(j+1),x+10,y+20);
    const cx=x+112,cy=y+27;g.strokeStyle=accent;g.lineWidth=1.5;g.beginPath();if(i===2){g.rect(cx-12,cy-9,24,18);g.moveTo(cx-12,cy-4);g.lineTo(cx+12,cy-4);g.moveTo(cx-7,cy+1);g.lineTo(cx+5,cy+1);}else{g.moveTo(cx,cy-13);g.lineTo(cx+13,cy-5);g.lineTo(cx+13,cy+7);g.lineTo(cx,cy+14);g.lineTo(cx-13,cy+7);g.lineTo(cx-13,cy-5);g.closePath();g.moveTo(cx,cy-13);g.lineTo(cx,cy+14);g.moveTo(cx-13,cy-5);g.lineTo(cx+13,cy+7);}g.stroke();
    g.fillStyle='#eff6ff';g.font='600 15px Arial';g.fillText(labels[j],x+10,y+67,126);}
   const buttonX=i===2?24:342;g.fillStyle='#1b3c58';g.fillRect(buttonX,195,146,36);g.strokeStyle=accent;g.strokeRect(buttonX+.5,195.5,145,35);g.fillStyle='#f0f7ff';g.font='600 14px Arial';g.fillText('Подробнее',buttonX+11,217);g.fillStyle='#a4bbd7';g.font='12px Arial';g.fillText('Стоимость по запросу',i===2?190:24,218);
   g.restore();g.restore();continue;
  }else if(i<6){
   const labels=i===4?['01','Задача и идея','02','Дизайн']:['03','Разработка','04','Готовый проект'];
   for(let j=0;j<2;j++){const y=175+j*139;g.fillStyle='#8cc6ff';g.font='bold 43px Arial';g.fillText(labels[j*2],22,y+24);g.fillStyle='#eff6ff';g.font='bold 20px Arial';g.fillText(labels[j*2+1],22,y+58,212);g.strokeStyle='#82b9ff66';g.beginPath();g.moveTo(22,y+82);g.lineTo(234,y+82);g.stroke();
    const cx=207,cy=y+12;g.strokeStyle='#a1d9ff';g.lineWidth=1.2;g.beginPath();const k=(i-4)*2+j;
    if(k===0){g.arc(cx,cy,11,0,Math.PI*2);g.moveTo(cx-15,cy);g.lineTo(cx+15,cy);g.moveTo(cx,cy-15);g.lineTo(cx,cy+15);}
    else if(k===1){g.rect(cx-12,cy-10,24,20);g.moveTo(cx-12,cy-4);g.lineTo(cx+12,cy-4);g.moveTo(cx-3,cy-4);g.lineTo(cx-3,cy+10);}
    else if(k===2){g.moveTo(cx-14,cy);g.lineTo(cx,cy-9);g.lineTo(cx+14,cy);g.lineTo(cx,cy+9);g.closePath();g.moveTo(cx-14,cy+7);g.lineTo(cx,cy+16);g.lineTo(cx+14,cy+7);}
    else{g.arc(cx,cy,12,0,Math.PI*2);g.moveTo(cx-6,cy);g.lineTo(cx-1,cy+5);g.lineTo(cx+7,cy-5);}g.stroke();}
  }else{
   g.beginPath();g.arc(128,250,77,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(65,250);g.lineTo(191,250);g.moveTo(128,187);g.lineTo(128,313);g.stroke();
  }
  g.strokeStyle='#a8d7ff75';g.lineWidth=1;g.beginPath();g.arc(211,460,21,0,Math.PI*2);g.stroke();
  for(let k=0;k<6;k++){let a=k*Math.PI/3;g.beginPath();g.ellipse(211+Math.sin(a)*11,460+Math.cos(a)*11,5.5,10,-a,0,Math.PI*2);g.fillStyle='#347bff';g.fill();g.stroke();}
  g.fillStyle='#fff';g.beginPath();g.arc(211,460,3.8,0,Math.PI*2);g.fill();g.restore();
 }
 for(const item of previews)loadCase(item);
 return c;
}
function createBoardRenderer(gl,compile){
 const program=gl.createProgram(),vao=gl.createVertexArray(),vb=gl.createBuffer(),texture=gl.createTexture();
 let v,f,atlas,atlasDirty=false;
 try{
  v=compile(gl.VERTEX_SHADER,BOARD_VS);f=compile(gl.FRAGMENT_SHADER,BOARD_FS);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  for(const [loc,size,offset] of [[0,3,0],[1,2,12],[2,1,20]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,24,offset);}
  gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  try{atlas=makeBoardAtlas(()=>{atlasDirty=true});gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas)}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 }catch(e){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteTexture(texture);throw e}
 finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
 const u=Object.fromEntries(['camera','optics','pitch','atlas','clock','rise','galleryAccent'].map(k=>[k,gl.getUniformLocation(program,k)]));
 let key='',count=0,boardCapacity=0,boardScratch=new Float32Array(16384);let boardRebuilds=0;
 function build(chapter,rise,progress=0){
  let cursor=0;const vertices={push(...values){if(cursor+values.length>boardScratch.length){const next=new Float32Array(Math.max(boardScratch.length*2,cursor+values.length));next.set(boardScratch);boardScratch=next;}boardScratch.set(values,cursor);cursor+=values.length;}},stations=chapter===3?processStations(rise,progress):null;
  for(const b of meadowBoards(chapter,rise)){
   const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
   const p=(x,y,z)=>[b.x+x*c+z*s,y,b.z-x*s+z*c];
   const uv0=[(b.tile%4)*.25+3/1024,1-(Math.floor(b.tile/4)+1)*.5+3/1024],uv1=[(b.tile%4+1)*.25-3/1024,1-Math.floor(b.tile/4)*.5-3/1024];
   function quad(a,d,e,f,kind,uv=false){const pts=[a,d,e,a,e,f],coords=uv?[[uv0[0],uv0[1]],[uv1[0],uv0[1]],[uv1[0],uv1[1]],[uv0[0],uv0[1]],[uv1[0],uv1[1]],[uv0[0],uv1[1]]]:Array(6).fill([0,0]);for(let k=0;k<6;k++)vertices.push(...pts[k],...coords[k],kind);}
   function box(x0,x1,y0,y1,z0,z1,kind,front=false){
    const a=p(x0,y0,z0),d=p(x1,y0,z0),e=p(x1,y1,z0),f=p(x0,y1,z0),A=p(x0,y0,z1),D=p(x1,y0,z1),E=p(x1,y1,z1),F=p(x0,y1,z1);
    quad(a,d,e,f,front?0:kind,front);quad(A,F,E,D,kind);quad(a,f,F,A,kind);quad(d,D,E,e,kind);quad(f,e,E,F,kind);quad(a,A,D,d,kind);
   }
   const w=b.width/2,y=b.bottom,top=y+b.height;
   // Beveled mineral faces, cut from long rounded slabs, not screen rectangles.
   function outline(inset,z){
    const l=-w+inset,r=w-inset,lo=y+inset,hi=top-inset,radius=(chapter===2?.43:.35)-inset*.53,points=[];
    for(const [x,h,a] of [[r-radius,lo+radius,-90],[r-radius,hi-radius,0],[l+radius,hi-radius,90],[l+radius,lo+radius,180]])
     for(let i=0;i<=4;i++){const t=(a+i*22.5)*Math.PI/180;points.push([x+radius*Math.cos(t),h+radius*Math.sin(t),z]);}
    return points;
   }
   function world(v){return p(...v);}
   function onFace(v){
    const f=(v[0]+w)/b.width,g=(v[1]-y)/b.height;
    return [...world(v),uv0[0]+f*(uv1[0]-uv0[0]),uv0[1]+g*(uv1[1]-uv0[1]),0];
   }
   const skin=outline(.062,-.105),chamfer=outline(0,-.045),back=outline(.038,.115);
   const center=[0,y+b.height*.5,-.105];
   for(let i=0;i<skin.length;i++){
    const j=(i+1)%skin.length;vertices.push(...onFace(center),...onFace(skin[i]),...onFace(skin[j]));
    quad(world(skin[i]),world(skin[j]),world(chamfer[j]),world(chamfer[i]),2);
    quad(world(chamfer[i]),world(chamfer[j]),world(back[j]),world(back[i]),1);
    vertices.push(...p(0,y+b.height*.5,.115),0,0,1,...world(back[j]),0,0,1,...world(back[i]),0,0,1);
   }
   // Service installations are actual beveled phone bodies, not DOM overlays.
   if(chapter===2){const mid=w*.16,sz=-.116;
    box(-mid,mid,top-.095,top-.065,sz,-.108,3);box(-w*.26,w*.26,y+.065,y+.081,sz,-.109,2);
    box(w-.01,w+.048,y+b.height*.53,y+b.height*.67,-.035,.035,7);
    box(-w-.035,-w+.005,y+b.height*.59,y+b.height*.70,-.035,.035,7);
    const stage=studioAssembly(b.rise,b.tile%2),e=stage.entry,sign=b.tile%2===0?-1:1,xx=sign*(w+.08+.18*(1-e)),yy=y+b.height*.45;
    if(e>.01){const span=.27*e;quad(p(xx,yy-.24,.04),p(xx+sign*span,yy-.24,.04),p(xx+sign*span,yy+.24,.04),p(xx,yy+.24,.04),1);quad(p(xx,yy+.20,.032),p(xx+sign*span*stage.signal,yy+.20,.032),p(xx+sign*span*stage.signal,yy+.23,.032),p(xx,yy+.23,.032),10);}
    // Light assembles around the landscape frame, never over the artwork or controls.
    if(stage.trail>.005){for(const sy of [-1,1]){const cy=y+b.height*.5+sy*(b.height*.5+.07),len=w*stage.trail;quad(p(-len,cy-.012,-.06),p(len,cy-.012,-.06),p(len,cy+.012,-.06),p(-len,cy+.012,-.06),10);}}
   }
   // Thin luminous assembly schematics rise alongside the process boards.
   // They share world projection, occlusion, the existing vertex batch and bloom.
   if(stations){const pair=b.tile===4?0:2;
    for(let j=0;j<2;j++){const st=stations[pair+j];if(st.entry<.005)continue;
     const sign=b.tile===4?-1:1,span=.43+.20*j,xx=sign*(w+.15+.09*j+.24*(1-st.entry));
     const yy=y+b.height*(.68-j*.30)-.65*(1-st.entry),zz=-.04-.08*j;
     const segment=(ax,ay,bx,by,f=1)=>{const ex=ax+(bx-ax)*f,ey=ay+(by-ay)*f,len=Math.hypot(ex-ax,ey-ay);if(len<.002)return;const nx=-(ey-ay)/len*.009,ny=(ex-ax)/len*.009;quad(p(ax+nx,ay+ny,zz),p(ex+nx,ey+ny,zz),p(ex-nx,ey-ny,zz),p(ax-nx,ay-ny,zz),10);};
     segment(sign*w,yy,xx,yy,st.entry);const a=xx,bx=xx+sign*span*st.entry;
     segment(a,yy-.20,bx,yy-.20,st.build);segment(bx,yy-.20,bx,yy+.20,st.build);segment(bx,yy+.20,a,yy+.20,st.build);segment(a,yy+.20,a,yy-.20,st.build);
     if(st.build>.03){const m=(a+bx)*.5;const symbol=pair+j;if(symbol===0){segment(a,yy,m,yy+.12,st.build);segment(m,yy+.12,bx,yy,st.build);}else if(symbol===1){segment(a,yy-.10,bx,yy+.10,st.build);segment(a,yy+.10,bx,yy-.10,st.build);}else if(symbol===2){segment(a,yy,m,yy-.12,st.build);segment(m,yy-.12,m,yy+.12,st.build);segment(m,yy+.12,bx,yy,st.build);}else{segment(a,yy,m,yy-.10,st.build);segment(m,yy-.10,bx,yy+.12,st.build);}}
    }
   }
   if(b.rise>.045){
    const foot=b.ground-.09,stand=Math.max(foot+.08,y+.12);
    // One embedded tapered mount, with a quiet blue seam at the root.
    box(-w*.54,w*.54,foot,foot+.16,-.29,.29,3);
    const low=w*.22,high=w*.10;
    for(const k of [-1,1]){
     quad(p(-low,foot,-.13*k),p(low,foot,-.13*k),p(high,stand,-.063*k),p(-high,stand,-.063*k),1);
     quad(p(low*k,foot,-.13),p(low*k,foot,.13),p(high*k,stand,.063),p(high*k,stand,-.063),1);
    }
    // Four low calyx ribs grow from the mount. They occupy world space, below
    // the readable part of the face, rather than dressing it in a DOM border.
    const rib=(side,depth,height,span)=>{
     const shape=t=>{
      const h=height*b.rise*t,lead=span*(.12*t+.88*t*t),x=side*(w*.43+lead),z=depth+Math.sin(t*Math.PI*.72)*.32;
      const half=.19*Math.sin(Math.PI*t)+.014*(1-t);
      return [p(x-half,foot+h,z),p(x+half,foot+h,z+.14*Math.sin(Math.PI*t))];
     };
     for(let i=0;i<5;i++){const a=shape(i/5),z=shape((i+1)/5);quad(a[0],a[1],z[1],z[0],5);}
    };
    rib(-1,-.28,1.22,w*.66);rib(1,-.19,1.45,w*.72);
    rib(-1,.37,.82,w*.81);rib(1,.42,.90,w*.91);
    const az=b.tile%2===0?.12:.42;
    const ring=(angle,d)=>{const a=angle+az,x=b.x+Math.cos(a)*b.width*d,z=b.z+Math.sin(a)*1.55*d;return [x,cinematicHeight(x,z)+.023,z]};
    for(let i=0;i<20;i++){const angle=i/20*Math.PI*2,next=(i+1)/20*Math.PI*2;if(i%9===8)continue;
     quad(ring(angle,.89),ring(next,.89),ring(next,.911),ring(angle,.911),4);
    }
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);if(cursor*4>boardCapacity){gl.bufferData(gl.ARRAY_BUFFER,boardScratch.byteLength,gl.DYNAMIC_DRAW);boardCapacity=boardScratch.byteLength;}if(cursor)gl.bufferSubData(gl.ARRAY_BUFFER,0,boardScratch,0,cursor);count=cursor/6;boardRebuilds++;
 }
 return {draw(cam,chapter,rise,time,processProgress=0){
  if(!(rise>.003&&chapter>=1&&chapter<=4))return 0;
  const n=Math.round(chapter),q=Math.round(rise*1000)/1000,phase=n===3?Math.round(processProgress*120)/120:0,next=n+':'+q+':'+phase;
  if(next!==key){build(n,q,phase);key=next;}
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(u.atlas,0);
  if(atlasDirty){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);atlasDirty=false}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}}
  gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);gl.uniform1f(u.clock,time);gl.uniform1f(u.rise,q);gl.uniform3fv(u.galleryAccent,[.42,.72,1.]);
  gl.drawArrays(gl.TRIANGLES,0,count);gl.bindVertexArray(null);return count/3;
 },get rebuilds(){return boardRebuilds},dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteTexture(texture)}};
}

export function createRenderer(canvas,groups,meshFactory){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err)}return s}
 const v=shader(gl.VERTEX_SHADER,VERTEX),f=shader(gl.FRAGMENT_SHADER,FRAGMENT),prog=gl.createProgram();
 gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);const u=Object.fromEntries(['uCamera','uOptics','uCameraTrig','uCullNorm','uTime','uSprite','uSpecies','uLight','uMoon','uMoonCover','uSpill','uExhibitLight','uTransmission','uOcclusion','uInteraction','uNeon','uRipple','uRipple2','uSceneFlow','uPassage','uMeadowWake','uCull','uBotanical','uArtFinish','uCachedMotion'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 const terrainLast=new URLSearchParams(location.search).get('terrainLast')!=='0';
 const resources=[],batch=[],geometryBuffers=new WeakMap();let allocatedBuffers=0,cullScans=0,instanceUploads=0;
 const motionKeys=['uCamera','uOptics','uCameraTrig','uTime','uInteraction','uRipple','uRipple2','uSceneFlow','uPassage','uMeadowWake'];
 let motionProgram=null,motionUniforms=null,feedback=null,motionChecked=false,motionInstances=0;
 let motionInitialized=false;
 function prepareGalleryMotion(){
  if(motionInitialized)return;
  motionInitialized=true;
  if(new URLSearchParams(location.search).get('instanceMotion')==='0')return;
  let mv,mf,mp;try{mv=shader(gl.VERTEX_SHADER,MOTION_VERTEX);mf=shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}');mp=gl.createProgram();gl.attachShader(mp,mv);gl.attachShader(mp,mf);gl.transformFeedbackVaryings(mp,['tfMotion0','tfMotion1','tfMotion2','tfMotion3','tfMotion4'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(mp);if(!gl.getProgramParameter(mp,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(mp));feedback=gl.createTransformFeedback();if(!feedback)throw Error('feedback allocation');motionUniforms=Object.fromEntries(motionKeys.map(k=>[k,gl.getUniformLocation(mp,k)]));motionProgram=mp;mp=null;}catch{if(mp)gl.deleteProgram(mp);}finally{if(mv)gl.deleteShader(mv);if(mf)gl.deleteShader(mf);}
 }
 const gpuTimer=new URLSearchParams(location.search).get('profile')==='1'?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;let pendingQuery=null,gpuMs=null,queryActive=false;
 const cpuView=new Float64Array(9),planes=new Float64Array(24),cachedPlanes=new Float64Array(24);
 const bounds=[0,0,0];
 const margin=.22;let cacheValid=false,cacheReuse=false,cacheEpoch=0;
 function updateFrustum(enabled){
  cacheReuse=false;if(!enabled){cacheValid=false;return;}
  const [cx,cy,cz,cc,ss,ox,oy,mx,my]=cpuView;
  const plane=(i,x,y,z,d,n)=>{const j=i*4;planes[j]=x/n;planes[j+1]=y/n;planes[j+2]=z/n;planes[j+3]=(d-x*cx-y*cy-z*cz)/n;};
  plane(0,0,ss,cc,-.2,1);plane(1,0,-ss,-cc,120,1);
  plane(2,ox,ss,cc,0,mx);plane(3,-ox,ss,cc,0,mx);
  plane(4,0,ss+oy*cc,cc-oy*ss,0,my);plane(5,0,ss-oy*cc,cc+oy*ss,0,my);
  let drift=0;
  if(cacheValid)for(let i=0;i<24;i+=4){const d=Math.abs(planes[i]-cachedPlanes[i])*bounds[0]+Math.abs(planes[i+1]-cachedPlanes[i+1])*bounds[1]+Math.abs(planes[i+2]-cachedPlanes[i+2])*bounds[2]+Math.abs(planes[i+3]-cachedPlanes[i+3]);drift=Math.max(drift,d);}
  if(cacheValid&&drift<margin*.96){cacheReuse=true;return;}
  cachedPlanes.set(planes);cacheEpoch++;cacheValid=true;
 }
 function build(g,mesh,sprite){
  const vao=gl.createVertexArray();resources.push(['vao',vao]);gl.bindVertexArray(vao);
  const buffer=(target,data)=>{const b=gl.createBuffer();resources.push(['buffer',b]);allocatedBuffers++;gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b};
  let geom=geometryBuffers.get(mesh);if(!geom){geom={attrs:[mesh.positions,mesh.normals,mesh.uvs,mesh.surfaceCode??Float32Array.from(mesh.materials)].map(data=>buffer(gl.ARRAY_BUFFER,data)),index:buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices)};geometryBuffers.set(mesh,geom);}
  for(const [loc,n] of [[0,3],[1,3],[2,2],[3,1]]){gl.bindBuffer(gl.ARRAY_BUFFER,geom.attrs[loc]);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0);}
  // Identical attribute values and order, no temporary array per plant.
  const instances=new Float32Array(g.plants.length*9);let offset=0;
  for(const p of g.plants){
   instances[offset++]=p.x;instances[offset++]=p.y;instances[offset++]=p.z;
   instances[offset++]=p.size;instances[offset++]=p.rotation;instances[offset++]=p.tilt;
   instances[offset++]=p.phase;instances[offset++]=p.age;instances[offset++]=p.color;
  }
  // Drift bounds must contain extremities as well as root positions.
  const localBounds=[0,0,0];
  for(let j=0;j<instances.length;j+=9){
   const radius=6.15*instances[j+3]+.025;
   for(let k=0;k<3;k++)localBounds[k]=Math.max(localBounds[k],Math.abs(instances[j+k])+radius);
  }
  for(let k=0;k<3;k++)bounds[k]=Math.max(bounds[k],localBounds[k]);
  const envelopes=plantEnvelopes(mesh,g.plants,sprite);
  const instanceBuffer=gl.createBuffer();resources.push(['buffer',instanceBuffer]);allocatedBuffers++;gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);gl.bufferData(gl.ARRAY_BUFFER,instances,gl.DYNAMIC_DRAW);
  for(const [loc,n,offset] of [[4,4,0],[5,4,16],[6,1,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);gl.vertexAttribDivisor(loc,1)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,geom.index);
  let motionBuffer=null,motionVao=null;
  if(motionProgram&&!sprite){
   motionBuffer=gl.createBuffer();resources.push(['buffer',motionBuffer]);allocatedBuffers++;gl.bindBuffer(gl.ARRAY_BUFFER,motionBuffer);gl.bufferData(gl.ARRAY_BUFFER,g.plants.length*80,gl.DYNAMIC_COPY);
   for(let j=0;j<5;j++){gl.enableVertexAttribArray(7+j);gl.vertexAttribPointer(7+j,4,gl.FLOAT,false,80,j*16);gl.vertexAttribDivisor(7+j,1);}
   motionVao=gl.createVertexArray();resources.push(['vao',motionVao]);gl.bindVertexArray(motionVao);gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);
   for(const [loc,n,offset] of [[4,4,0],[5,4,16]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);}
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  return {vao,motionBuffer,motionVao,count:mesh.indices.length,instances:g.plants.length,sprite,species:g.species,lod:g.lod,instanceBuffer,source:instances,packed:new Float32Array(instances.length),visible:new Uint8Array(g.plants.length),uploadedCount:g.plants.length,compacted:false,envelopes,envelope:-1,supports:envelopes?.map(()=>new Float64Array(6)),localBounds,localPlanes:new Float64Array(24),localValid:false};
 }
 const quad={positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array([0,0,-1,0,0,-1,0,0,-1,0,0,-1]),uvs:new Float32Array([0,0,1,0,1,1,0,1]),materials:new Uint8Array(4),indices:new Uint16Array([0,1,2,0,2,3])};
 // The valley and the gallery share the distant plants. Leave the closer
 // gallery meshes off the startup path and warm one species per idle slice.
 for(const group of (typeof groups==='function'?groups():groups)){
  if(!group.plants.length)continue;
  const detail=group.detail??(group.lod<2?(group.lod===0?2:0):-1);
  batch.push({group,detail,mesh:null,sprite:null,drop:0});
 }
 function buildMesh(b){
  if(!motionInitialized)prepareGalleryMotion();
  return b.mesh??=build(b.group,meshFactory(b.group.species,b.detail),false);
 }
 function warmField(){
  for(let i=batch.length-1;i>=0;i--){
   const next=batch[i];
   if(next.detail<0||next.mesh)continue;
   buildMesh(next);return false;
  }
  return true;
 }

 // Bounded, half-resolution, separable highlight bloom. Scene is RGBA8,
 // not HDR; preserve transparent background and the opaque petal detail.
 let garden=null;
 let petals=null,petalsFailed=false;
 let post=null,postFailed=false,pollen=null,pollenFailed=false,meadow=null,meadowFailed=false,boards=null,installations=null,boardsFailed=false;
 const maxTextureSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);let opticalPrograms=null,drawCount=0;
 const fullscreen=`#version 300 es
 precision highp float;out vec2 uv;
 void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
 const blur=`#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;
 uniform sampler2D source;uniform vec2 stepUV;uniform bool extract;
 uniform float focus;
 vec3 sampleLight(vec2 p){vec4 c=texture(source,p);if(!extract)return c.rgb;float peak=max(c.r,max(c.g,c.b));float white=min(c.r,min(c.g,c.b));float luminous=mix(peak,white,.28);return c.rgb*mix(smoothstep(.48,.84,luminous),1.,focus);}
 void main(){vec3 b=sampleLight(uv)*.227027;
 b+=(sampleLight(uv+stepUV*1.384615)+sampleLight(uv-stepUV*1.384615))*.316216;
 b+=(sampleLight(uv+stepUV*3.230769)+sampleLight(uv-stepUV*3.230769))*.070270;
 outColor=vec4(b,1.);}`;
 const composite=`#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;
 uniform sampler2D scene,halo,depthMap;uniform float strength,contact,glowTint,exposure;uniform bool economy;
 uniform vec2 pixelSize;uniform float focal;
 uniform vec4 waveA,waveB;
 uniform float focus,cover;
 // Use the bending shader's NDC metric. The crest travels at .92 units/s
 // even on the extended iOS surface. No pass or texture for the light.
 float moonWave(vec4 wave){
  if(wave.w<=0.)return 0.;
  vec2 q=(uv*2.-1.-wave.xy)*vec2(pixelSize.y/pixelSize.x,1.);
  float d=length(q)-wave.z;
  float width=.021+.035*wave.z;
  float edge=1.-smoothstep(0.,width,abs(d));
  float trail=1.-smoothstep(0.,width*4.,abs(d+width*.75));
  return wave.w*(edge*.052+trail*.060);
 }
 // Screen-space contact occlusion: only nearby geometry in front of this
 // fragment contributes, not distant silhouettes or transparent sky.
 float eyeDepth(vec2 p){float z=texture(depthMap,p).r;return .2*120./(120.-z*119.8);}
 float contactTap(vec2 p,float d,vec2 delta){
  float n=eyeDepth(p+delta);float gap=d-n;
  return smoothstep(.025,.12,gap)*(1.-smoothstep(.20,.64,gap));
 }
 float occlusion(vec2 p,float d){
  if(d>=30.|| (focus>.98&&d>5.5))return 0.;
  float radius=clamp(.19*focal/d,1.3,9.);
  vec2 q=radius*pixelSize;
  float v=contactTap(p,d,vec2(q.x,0.))+contactTap(p,d,vec2(-q.x,0.))
   +contactTap(p,d,vec2(0.,q.y))+contactTap(p,d,vec2(0.,-q.y))
   ;
  if(!economy&&focus<.9)v+=contactTap(p,d,q*.7071)+contactTap(p,d,-q*.7071)+contactTap(p,d,vec2(q.x,-q.y)*.7071)+contactTap(p,d,vec2(-q.x,q.y)*.7071);
  return min(.65,v*(economy?.25:.125))*(1.-smoothstep(15.,30.,d));
 }
 // A soft far field from the existing half-resolution bloom target.
 // The sharp crowns and the glow share one depth lookup and three passes.
 void main(){
  vec4 c=texture(scene,uv);
  vec3 b=strength>0.?texture(halo,uv).rgb:vec3(0.);
  float d=c.a>.99?eyeDepth(uv):120.;
  if(focus>.001&&c.a>.99){
    float outOfFocus=.65*smoothstep(3.,6.15,d)+.14*smoothstep(7.,23.,d);
    outOfFocus+=.65*(1.-smoothstep(1.05,1.94,d));
    vec3 surface=mix(c.rgb,b,outOfFocus);
    float ray=uv.x-.67-.085*sin(7.*uv.y);
    float foot=exp(-ray*ray*28.);
    float dim=uv.x-.43;
    float hollow=exp(-dim*dim*10.24);
    float veil=smoothstep(4.,13.,d)*(1.-smoothstep(16.,55.,d));
    float air=smoothstep(2.4,8.,d);
    float path=foot*(1.-cover*.14)*(.4+.6*air);
    vec3 mist=mix(vec3(.098,.135,.38),vec3(.108,.29,.51),uv.x);
    vec3 foggy=mix(surface,mist,.24*veil);
    foggy+=vec3(.015,.026,.072)*air*(.5+.5*veil);
    foggy+=vec3(.078,.145,.198)*path*(.13+.87*veil);
    foggy+=vec3(.04,.023,.056)*hollow*veil;
    // Soften undersampled filaments on a one-pixel display.
    float change=length(fwidth(surface));
    if(change>.085&&d<5.){
      vec2 o=.63*pixelSize;
      vec3 around=texture(scene,uv+o).rgb+texture(scene,uv-o).rgb
       +texture(scene,uv+vec2(o.x,-o.y)).rgb+texture(scene,uv+vec2(-o.x,o.y)).rgb;
      foggy=mix(foggy,.25*around,.40*smoothstep(.085,.55,change));
    }
    // Thin aerial perspective towards the sky instead of a hard horizon.
    float skyline=smoothstep(19.,76.,d);
    foggy=mix(foggy,mix(vec3(.10,.126,.31),vec3(.12,.225,.435),uv.x),skyline*.42);
    c.rgb=mix(c.rgb,foggy,focus);
  }
  vec3 g=b*strength*mix(1.,.24+.85*smoothstep(.31,.78,b.b),focus);g=mix(g,vec3(dot(g,vec3(.2126,.7152,.0722))),.035*glowTint);g*=mix(vec3(1.),vec3(.56,.83,1.15),glowTint);
 if(waveA.w>0.||waveB.w>0.){
  float energy=moonWave(waveA)+moonWave(waveB);
  // Pick up light on the already lit petal edges, leaving shadows intact.
  g+=vec3(.31,.78,1.)*energy*(.65+1.6*c.b);
 }
 float a=c.a+(1.-c.a)*clamp(max(g.r,max(g.g,g.b))*1.65,0.,1.);
 float shade=c.a>.99&&contact>0.?occlusion(uv,d)*contact:0.;
 vec3 lit=c.rgb*(1.-shade*vec3(.87,.92,1.));
 vec3 rgb=lit+g*(1.-lit)*(.36+.64*(1.-c.a));
 outColor=vec4(min(rgb*exposure,vec3(a)),a);}`;
 function linkProgram(fragment,vertex=fullscreen){
  const p=gl.createProgram();let vs,fs;
  try{vs=shader(gl.VERTEX_SHADER,vertex);fs=shader(gl.FRAGMENT_SHADER,fragment);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
  catch(e){gl.deleteProgram(p);throw e}
  finally{if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs)}
 }
 function freePost(){
  if(!post)return;
  for(const t of post.targets){gl.deleteFramebuffer(t.fbo);gl.deleteTexture(t.tex)}
  if(post.depth)gl.deleteTexture(post.depth);
  // Program/VAO lifetime is the renderer lifetime, not the framebuffer size.
  post=null;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 function preparePost(w,h,compact=false){
  if(postFailed||w*h>3200000||w>maxTextureSize||h>maxTextureSize)return false;
  if(post?.w===w&&post?.h===h&&post.compact===compact)return true;
  const divisor=compact?3:2;
  freePost();post={w,h,compact,bw:Math.max(1,Math.ceil(w/divisor)),bh:Math.max(1,Math.ceil(h/divisor)),targets:[]};
  try{
   if(!opticalPrograms){const blurProgram=linkProgram(blur);try{const compProgram=linkProgram(composite);opticalPrograms={blur:blurProgram,comp:compProgram,vao:gl.createVertexArray()};opticalPrograms.bu=Object.fromEntries(['source','stepUV','extract','focus'].map(k=>[k,gl.getUniformLocation(blurProgram,k)]));opticalPrograms.cu=Object.fromEntries(['scene','halo','strength','depthMap','contact','pixelSize','focal','glowTint','exposure','economy','waveA','waveB','focus','cover'].map(k=>[k,gl.getUniformLocation(compProgram,k)]));}catch(e){gl.deleteProgram(blurProgram);throw e}}
   Object.assign(post,opticalPrograms);
   function target(tw,th,depth){
    const t={tex:gl.createTexture(),fbo:gl.createFramebuffer()};post.targets.push(t);
    gl.bindTexture(gl.TEXTURE_2D,t.tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
    if(depth){
     post.depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,post.depth);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,tw,th,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,post.depth,0)
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Optical framebuffer incomplete');
    return t;
   }
   post.scene=target(w,h,true);post.a=target(post.bw,post.bh,false);post.b=target(post.bw,post.bh,false);

   gl.bindFramebuffer(gl.FRAMEBUFFER,null);return true;
  }catch{freePost();postFailed=true;gl.getError();return false}
 }
 function waveUniform(location,wave){
  if(!wave||!wave[3]||wave[2]>=3){gl.uniform4f(location,0,0,0,0);return}
  const age=wave[2],fade=Math.max(0,(age-2.15)/.85);
  gl.uniform4f(location,wave[0],wave[1],age*.92,wave[3]*Math.exp(-age*.56)*(1-fade*fade*(3-2*fade)));
 }
 function finishPost(strength,contact,cam,neon,optics){
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(post.vao);gl.useProgram(post.blur);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(post.bu.source,0);
  const focus=strength>0?1-ease(.05,.46,optics.chapter??1):0;
  gl.uniform1f(post.bu.focus,focus);
  gl.viewport(0,0,post.bw,post.bh);
  function pass(dest,src,x,y,extract){gl.bindFramebuffer(gl.FRAMEBUFFER,dest.fbo);gl.bindTexture(gl.TEXTURE_2D,src.tex);gl.uniform2f(post.bu.stepUV,x,y);gl.uniform1i(post.bu.extract,extract?1:0);gl.drawArrays(gl.TRIANGLES,0,3)}
  if(strength>0){const radius=1.+1.45*neon-.78*focus;pass(post.a,post.scene,1.5*radius/post.w,0,true);pass(post.b,post.a,0,radius/(post.compact?Math.ceil(post.h/2):post.bh),false)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,post.w,post.h);gl.useProgram(post.comp);
  gl.uniform1f(post.cu.focus,focus);gl.uniform1f(post.cu.cover,optics.moonCover||0);
  gl.bindTexture(gl.TEXTURE_2D,post.scene.tex);gl.uniform1i(post.cu.scene,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,post.b.tex);gl.uniform1i(post.cu.halo,1);gl.uniform1f(post.cu.strength,strength);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,post.depth);gl.uniform1i(post.cu.depthMap,2);
  waveUniform(post.cu.waveA,optics.artFinish&&optics.ripple);
  waveUniform(post.cu.waveB,optics.artFinish&&optics.ripple2);
  gl.uniform1f(post.cu.contact,contact);gl.uniform1f(post.cu.glowTint,neon);gl.uniform2f(post.cu.pixelSize,1/post.w,1/post.h);gl.uniform1f(post.cu.focal,cam.f*post.h*.5);gl.uniform1f(post.cu.exposure,optics.exposure??1);gl.uniform1i(post.cu.economy,optics.economy===true?1:0);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);
 }

 // Frustum planes bound the union of all reachable positions in the
 // current motion envelope. The vertex shader retains its wider guard.
 // Preserve order, attributes and LOD. Upload only when membership changes.
 const coarseSphere=new Float64Array(6).fill(6.15);
 function selectInstances(a,enabled,cached,envelope,optics,drop){
  if(!enabled){
   if(a.compacted){gl.bindBuffer(gl.ARRAY_BUFFER,a.instanceBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.source);instanceUploads++;a.compacted=false;a.visible.fill(0);a.uploadedCount=a.instances;}
   a.cacheEpoch=-1;a.localValid=false;return a.instances;
  }
  if(!a.envelopes)envelope=-1;
  const refine=optics.tightCull!==false&&a.envelopes&&!a.sprite&&envelope!==0;
  // A moving impulse can reach a new plant even if the camera is fixed.
  if(refine)cached=false;
  if(cached&&a.compacted&&a.localValid&&envelope===a.envelope){
   // A global cache hit is exact for batches scanned in that same epoch.
   if(cacheReuse&&a.cacheEpoch===cacheEpoch&&a.globalAligned)return a.uploadedCount;
   // Each batch retains the exact planes used for its last conservative scan.
   // Nearby meshes do not inherit the distant field's enormous motion bounds.
   let drift=0;const b=a.localBounds,p=a.localPlanes;
   for(let i=0;i<24;i+=4){const d=Math.abs(planes[i]-p[i])*b[0]+Math.abs(planes[i+1]-p[i+1])*b[1]+Math.abs(planes[i+2]-p[i+2])*b[2]+Math.abs(planes[i+3]-p[i+3]);drift=Math.max(drift,d);}
   if(drift<margin*.96)return a.uploadedCount;
  }
  const src=a.source,mask=a.visible,p=planes,pad=.025+(cached?margin:0);
  a.envelope=envelope;
  if(refine){
   for(let k=0;k<a.envelopes.length;k++)planeSupports(p,a.envelopes[k],a.supports[k]);
  }else if(envelope>=0)planeSupports(p,a.envelopes[envelope],a.supports[envelope]);
  let count=0,changed=!a.compacted;cullScans++;
  for(let i=0,j=0;i<a.instances;i++,j+=9){
   const x=src[j],y=src[j+1]-drop,z=src[j+2],s=src[j+3];
   const tier=refine?localEnvelope(optics,cpuView,x,y,z,s):envelope;
   const b=tier<0?coarseSphere:a.supports[tier];
   // Reject side and bottom first. Near/far/top/bottom planes have no x term.
   const keep=drop<1.78*s+.19&&p[8]*x+p[9]*y+p[10]*z+p[11]+s*b[2]>=-pad
    &&p[12]*x+p[13]*y+p[14]*z+p[15]+s*b[3]>=-pad
    &&p[17]*y+p[18]*z+p[19]+s*b[4]>=-pad
    &&p[21]*y+p[22]*z+p[23]+s*b[5]>=-pad
    &&p[1]*y+p[2]*z+p[3]+s*b[0]>=-pad
    &&p[5]*y+p[6]*z+p[7]+s*b[1]>=-pad;
   const bit=keep?1:0;if(mask[i]!==bit){mask[i]=bit;changed=true;}count+=bit;
  }
  if(changed){
   let dst=0;
   for(let i=0,j=0;i<a.instances;i++,j+=9)if(mask[i]){a.packed[dst]=src[j];a.packed[dst+1]=src[j+1];a.packed[dst+2]=src[j+2];a.packed[dst+3]=src[j+3];a.packed[dst+4]=src[j+4];a.packed[dst+5]=src[j+5];a.packed[dst+6]=src[j+6];a.packed[dst+7]=src[j+7];a.packed[dst+8]=src[j+8];dst+=9;}
   if(count){gl.bindBuffer(gl.ARRAY_BUFFER,a.instanceBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.packed,0,count*9);instanceUploads++;}
   a.compacted=true;a.uploadedCount=count;
  }
  a.cacheEpoch=cached?cacheEpoch:-1;a.localValid=cached;a.globalAligned=cached&&!cacheReuse;if(cached)a.localPlanes.set(planes);return count;
 }
 function draw(cam,time,mode,optics={}){
  if(gl.isContextLost())throw Error('context lost');
  const cpuStart=performance.now();cullScans=0;instanceUploads=0;
  if(gpuTimer&&drawCount%60===0){if(pendingQuery&&gl.getQueryParameter(pendingQuery,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(gpuTimer.GPU_DISJOINT_EXT))gpuMs=gl.getQueryParameter(pendingQuery,gl.QUERY_RESULT)/1e6;gl.deleteQuery(pendingQuery);pendingQuery=null;}if(!pendingQuery){pendingQuery=gl.createQuery();if(pendingQuery){gl.beginQuery(gpuTimer.TIME_ELAPSED_EXT,pendingQuery);queryActive=true;}}}
  const strength=Math.max(0,Math.min(.65,optics.bloom??.48));
  const neon=Math.max(0,Math.min(1,optics.neon??.64));
  const contact=mode==='hybrid'?Math.max(0,Math.min(1,optics.contact??.62)):0;
  const optical=(mode==='hybrid'||(mode==='near'&&optics.adaptiveGlow===true))&&(strength>0||contact>0)&&preparePost(canvas.width,canvas.height,optics.compactHalo===true);
  const pollenAmount=Math.max(0,Math.min(1,optics.pollen??0));
  gl.bindFramebuffer(gl.FRAMEBUFFER,optical?post.scene.fbo:null);
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const exhibit=optics.boards?.exhibit??-1,rise=optics.boards?.rise??0;
  const gallery=exhibit>=0?exhibit:(optics.boards?.studio??-1)>=0?optics.boards.studio+3:-1;
  const b=gallery>=0&&rise>.003?meadowExhibit(gallery,rise):null;
  const station=optics.boards?.chapter??0,installation=station>=2&&rise>.003&&exhibit<0;
  const pass=optics.passage;
  const accent=gallery>=0?galleryArt(gallery).accent:null;
  const exhibitLight=b?[b.x,b.bottom+b.height*.48,b.z-.15,rise*(.88+.52*(pass?.flare??0))]:installation?[0,cinematicHeight(0,10.8)+1.2,10.8,rise*(.42+.18*Math.sin(Math.PI*rise))]:[0,0,0,0];
  const moonLight=optics.artFinish&&optics.botanical?(optics.moonLight??1):0;
  const moonCover=optics.moonCover??0;
  let groundTriangles=0;
  // Draw opaque terrain after opaque flowers; their existing depth rejects hidden ground fragments.
  // Diagnostic legacy ordering is retained for fixed-frame A/B testing.
  if(!terrainLast){if(optics.terrain&&!meadowFailed){try{meadow??=createMeadow(gl,shader);groundTriangles=meadow.draw(cam,time,neon,exhibitLight,moonLight,moonCover)}catch(e){meadow?.dispose();meadow=null;meadowFailed=true}}}
  let boardTriangles=0;
  if(rise>.003&&!boardsFailed){
   try{
    if(gallery>=0){
     installations??=createInstallationRenderer(gl,shader);
     boardTriangles=installations.draw(cam,gallery,rise,time);
    }else{
     boards??=createBoardRenderer(gl,shader);
     boardTriangles=boards.draw(cam,station,rise,time,optics.boards.processProgress??0);
    }
   }catch(error){
    console.warn('Installation unavailable',error);
    installations?.dispose();installations=null;
    boards?.dispose();boards=null;boardsFailed=true;
   }
  }
  const cpuCull=optics.cpuCull===true&&optics.cull===true;
  const ox=cam.f/cam.aspect,oy=cam.f,cc=Math.cos(cam.pitch),ss=Math.sin(cam.pitch),mx=Math.sqrt(1+ox*ox),my=Math.sqrt(1+oy*oy);
  if(cpuCull){cpuView[0]=cam.x;cpuView[1]=cam.y;cpuView[2]=cam.z;cpuView[3]=cc;cpuView[4]=ss;cpuView[5]=ox;cpuView[6]=oy;cpuView[7]=mx;cpuView[8]=my;}
  const cached=cpuCull&&optics.cacheCull===true;
  const envelope=cpuCull&&optics.tightCull!==false?motionEnvelope(optics):-1;
  updateFrustum(cpuCull);
  if(!cached)cacheValid=cacheReuse=false;
  let calls=0,triangles=0,instances=0,submitted=0,submittedTriangles=0;
  motionInstances=0;
  const chapter=optics.chapter??1;
  // A staggered handoff, from the far bank towards the lens. Avoid
  // submitting a second full meadow beneath the visible surface.
  for(const b of batch){
    const physical=b.detail>=0&&(mode==='hybrid'||(mode==='near'&&b.group.lod===0));
    const start=b.detail===0?.146:b.detail===1?.258:.381;
    if(physical&&chapter<=start){b.active=null;b.visibleCount=0;continue;}
    b.drop=physical?1.90*(1-ease(start,start+.234,chapter)):0;
    const a=physical?buildMesh(b):(b.sprite??=build(b.group,quad,true));
    b.visibleCount=selectInstances(a,cpuCull,cached&&!b.drop,envelope,optics,b.drop);
    b.active=a;instances+=a.instances;triangles+=a.count/3*a.instances;
  }
  if(motionProgram&&chapter>.146){
   const m=motionUniforms;gl.useProgram(motionProgram);gl.uniform3f(m.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(m.uOptics,ox,oy);gl.uniform2f(m.uCameraTrig,cc,ss);gl.uniform1f(m.uTime,time);gl.uniform3f(m.uInteraction,...(optics.interaction||[0,0,0]));gl.uniform4f(m.uRipple,...(optics.ripple||[0,0,0,0]));gl.uniform4f(m.uRipple2,...(optics.ripple2||[0,0,0,0]));gl.uniform3f(m.uPassage,pass?.x??0,pass?.z??0,pass?.strength??0);gl.uniform3f(m.uSceneFlow,...(optics.sceneFlow||[0,0,1]));gl.uniform2f(m.uMeadowWake,...(optics.meadowWake||[0,0]));
   gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);gl.enable(gl.RASTERIZER_DISCARD);
   for(const b of batch){const a=b.active,n=b.visibleCount;if(!n||!a.motionVao)continue;if(chapter<.615)gl.uniform3f(m.uCamera,cam.x,cam.y+b.drop,cam.z);gl.bindVertexArray(a.motionVao);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,a.motionBuffer);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,n);gl.endTransformFeedback();motionInstances+=n;}
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.disable(gl.RASTERIZER_DISCARD);gl.bindVertexArray(null);
   if(!motionChecked&&motionInstances){motionChecked=true;if(gl.getError()!==gl.NO_ERROR){gl.deleteProgram(motionProgram);motionProgram=null;motionInstances=0;}}
  }
  gl.useProgram(prog);gl.uniform3f(u.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(u.uOptics,ox,oy);gl.uniform2f(u.uCameraTrig,cc,ss);gl.uniform2f(u.uCullNorm,Math.hypot(1,ox),Math.hypot(1,oy));gl.uniform1f(u.uTime,time);gl.uniform1i(u.uCull,optics.cull===true?1:0);gl.uniform3f(u.uInteraction,...(optics.interaction||[0,0,0]));gl.uniform4f(u.uRipple,...(optics.ripple||[0,0,0,0]));gl.uniform4f(u.uRipple2,...(optics.ripple2||[0,0,0,0]));gl.uniform3f(u.uPassage,pass?.x??0,pass?.z??0,pass?.strength??0);gl.uniform3f(u.uSceneFlow,...(optics.sceneFlow||[0,0,1]));gl.uniform2f(u.uMeadowWake,...(optics.meadowWake||[0,0]));gl.uniform1i(u.uBotanical,optics.botanical===true?1:0);gl.uniform1i(u.uArtFinish,optics.artFinish===true?1:0);
  if(accent)gl.uniform3f(u.uSpill,.38*accent[0]*accent[0],.46*accent[1]*accent[1],.40*accent[2]*accent[2]);
  else gl.uniform3f(u.uSpill,.035,.16,.34);
  const light=optics.light||[-.43,.79,-.44];gl.uniform3f(u.uLight,...light);gl.uniform4f(u.uExhibitLight,...exhibitLight);gl.uniform1f(u.uTransmission,optics.transmission??1);gl.uniform1f(u.uOcclusion,optics.occlusion??1);gl.uniform1f(u.uNeon,neon);
  // Unproject the lunar disc into the same camera as the petals. Correct
  // for the part of the drawing buffer underneath a floating browser bar.
  const lunarX=.44/ox,lunarY=(optics.moonY??.61)/oy;
  const invLength=1/Math.hypot(lunarX,lunarY,1);
  gl.uniform4f(u.uMoon,lunarX*invLength,(lunarY*cc+ss)*invLength,
   (cc-lunarY*ss)*invLength,moonLight);
  gl.uniform1f(u.uMoonCover,moonCover);
  let heroTriangles=0;
  if(chapter<.555){
    garden??=createGarden(gl,linkProgram);
    const blooms=garden.draw(cam,time,optics,lunarX*invLength,(lunarY*cc+ss)*invLength,(cc-lunarY*ss)*invLength);
    heroTriangles=blooms.triangles;
    triangles+=heroTriangles;submittedTriangles+=heroTriangles;
    instances+=blooms.count;submitted+=blooms.count;calls+=blooms.calls;
    gl.useProgram(prog);
  }
  let lastMotion=-1,lastSprite=-1,lastSpecies=-1,lastDrop=0;
  for(const b of batch){const a=b.active,n=b.visibleCount;if(!n)continue;gl.bindVertexArray(a.vao);const motion=motionProgram&&a.motionVao?1:0,sprite=a.sprite?1:0;if(motion!==lastMotion){gl.uniform1i(u.uCachedMotion,motion);lastMotion=motion;}if(lastDrop!==b.drop){gl.uniform3f(u.uCamera,cam.x,cam.y+b.drop,cam.z);lastDrop=b.drop;}if(sprite!==lastSprite){gl.uniform1i(u.uSprite,sprite);lastSprite=sprite;}if(a.species!==lastSpecies){gl.uniform1f(u.uSpecies,a.species);lastSpecies=a.species;}gl.drawElementsInstanced(gl.TRIANGLES,a.count,gl.UNSIGNED_SHORT,0,n);calls++;submitted+=n;submittedTriangles+=a.count/3*n;}
  gl.bindVertexArray(null);
  if(terrainLast){if(optics.terrain&&!meadowFailed){try{meadow??=createMeadow(gl,shader);groundTriangles=meadow.draw(cam,time,neon,exhibitLight,moonLight,moonCover)}catch(e){meadow?.dispose();meadow=null;meadowFailed=true}}}
  const seedPoints=garden&&chapter<.365?garden.spark(cam,time,optics):0;
  if(seedPoints)calls++;
  if(moonLight>0&&pollenAmount>0&&!petalsFailed){
   try{
    petals??=createPetalFlight(gl,linkProgram);
    petals.draw(cam,time,moonLight*(.59+.37*ease(.08,.38,chapter)),moonCover);
   }catch(e){petals?.dispose();petals=null;petalsFailed=true;console.warn('Petal flight disabled',e)}
  }
  if(pollenAmount>0&&!pollenFailed){try{pollen??=createPollen(gl,shader);pollen.draw(cam,time,pollenAmount,optics.meadowWake||[0,0])}catch{pollen?.dispose();pollen=null;pollenFailed=true}}
  if(optical)finishPost(strength,contact,cam,neon,optics);if(queryActive){gl.endQuery(gpuTimer.TIME_ELAPSED_EXT);queryActive=false;}if(++drawCount===1||(gpuTimer&&drawCount%120===0)){const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error '+err);}return {heroTriangles,seedPoints,screenPoints:boardTriangles&&exhibit>=0?installations?.screenPoints:null,envelope,cpuSubmitMs:performance.now()-cpuStart,gpuMs,cullScans,instanceUploads,motionInstances,motionEnabled:!!motionProgram,boardRebuilds:(boards?.rebuilds??0)+(installations?.builds??0),calls,triangles,instances,submitted,submittedTriangles,cpuCull,cullCacheReuse:cacheReuse,allocatedBuffers:allocatedBuffers+(garden?.buffers??0),bloom:!!optical&&strength>0,contact:!!optical&&contact>0,postCalls:optical?(strength>0?3:1):0,haloPixels:optical?post.bw*post.bh:0,pollen:!!pollen&&pollenAmount>0?180:0,groundTriangles,boardTriangles,boardsReady:!!(boards||installations),exhibitTextureReady:boardTriangles>0&&gallery>=0&&!!installations?.ready,boardsFailed};
 }
 function warmCases(screenLimit){if(gl.isContextLost()||boardsFailed)return true;try{installations??=createInstallationRenderer(gl,shader);return installations.warmOne(screenLimit);}catch{return true;}}
 function dispose(){garden?.dispose();garden=null;if(queryActive){gl.endQuery(gpuTimer.TIME_ELAPSED_EXT);queryActive=false;}if(pendingQuery){gl.deleteQuery(pendingQuery);pendingQuery=null;}installations?.dispose();installations=null;boards?.dispose();boards=null;meadow?.dispose();meadow=null;pollen?.dispose();pollen=null;petals?.dispose();petals=null;freePost();if(opticalPrograms){gl.deleteProgram(opticalPrograms.blur);gl.deleteProgram(opticalPrograms.comp);gl.deleteVertexArray(opticalPrograms.vao);opticalPrograms=null}for(const [kind,obj] of resources){if(kind==='vao')gl.deleteVertexArray(obj);else gl.deleteBuffer(obj)}if(motionProgram)gl.deleteProgram(motionProgram);if(feedback)gl.deleteTransformFeedback(feedback);gl.deleteProgram(prog)}
 return {draw,dispose,warmCases,warmField};
}
