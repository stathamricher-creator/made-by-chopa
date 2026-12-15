// Field Lab: shared GLSL ES 3.00 shaders and instanced WebGL2 renderer.
import {VERTEX,FRAGMENT,MOTION_VERTEX} from './field-shaders.mjs';
import {createPollen} from './pollen.mjs';
import {createMeadow} from './meadow.mjs';
import {cinematicHeight,meadowBoards,meadowExhibit,processStations,galleryArt,galleryAssembly,studioAssembly,STUDIO_ART} from './field-layout.mjs';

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
uniform sampler2D atlas,exhibitImage;uniform bool exhibitReady;uniform vec2 exhibitOrigin;
uniform vec3 camera,galleryAccent;uniform float clock,rise;out vec4 outColor;
void main(){
 vec3 col;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 viewDir=normalize(camera-world);
 float edge=pow(1.-abs(dot(n,viewDir)),2.4);
 float mineral=.5+.5*sin(world.y*19. + world.x*7.9 + sin(world.y*5.2-world.z*4.3)*1.6);
 float glow=.80+.20*sin(clock*1.35+world.x*.64);
 float scan=(world.y-.5*world.x-(2.0+1.9*sin(clock*.46)))*.57;float sweep=exp(-scan*scan);
 if(material>=11.5){
  // Sculptures alone use a studio key, rim and brushed mineral highlights.
  vec3 N=faceforward(n,-viewDir,n);
  vec3 keyLight=normalize(vec3(-.5,.85,-.7)),halfDir=normalize(keyLight+viewDir);
  float diffuse=.20+.80*max(0.,dot(N,keyLight)),spec=pow(max(0.,dot(N,halfDir)),34.);
  vec3 base=material<12.5?mix(vec3(.045,.075,.13),galleryAccent,.29):material<13.5?mix(vec3(.36,.48,.60),galleryAccent,.43):material<14.5?vec3(.055,.095,.15):mix(galleryAccent,vec3(.94,.99,1.),.66);
  col=base*(.55+.65*diffuse)+vec3(.64,.81,1.)*spec*.55+galleryAccent*edge*.30;
  if(material>=14.5)col+=base*.26;
 } else if(material>5.5){
  if(material<6.5){col=exhibitReady?texture(exhibitImage,(tex-exhibitOrigin)*vec2(4.,2.)).rgb:texture(atlas,tex).rgb;col+=vec3(.019,.04,.056)*(sweep*.18+edge*.18);}
  else if(material<7.5){vec3 tint=mix(vec3(.77,.90,1.),galleryAccent,.46);col=mix(galleryAccent*.15,tint,.20+.57*edge)*(.93+.07*glow);}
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
function makeBoardAtlas(onChange,onExhibit){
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
  img.onload=()=>{g.save();g.fillStyle='#061020';g.fillRect(x,y,w,h);const k=Math.min(w*aspectScale/img.naturalWidth,h/img.naturalHeight);const dw=img.naturalWidth*k/aspectScale,dh=img.naturalHeight*k;g.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.strokeStyle='#b4d7ff';g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1);g.restore();onExhibit?.(file,img);onChange();};
  img.onerror=()=>{onChange();};
  img.src=new URL('../preview/assets/cases/'+file,import.meta.url).href;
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
 for(const file of ['chopa-genesis-desktop.jpg','chopa-genesis-mobile.jpg']){const img=new Image();img.onload=()=>onExhibit?.(file,img);img.onerror=()=>onExhibit?.(file,null);img.src=new URL('../preview/assets/cases/'+file,import.meta.url).href;}
 return c;
}
function createBoardRenderer(gl,compile){
 const program=gl.createProgram(),vao=gl.createVertexArray(),vb=gl.createBuffer(),texture=gl.createTexture();
 let v,f,atlas,atlasDirty=false;const caseImages=new Map(),caseTextures=new Map();
 try{
  v=compile(gl.VERTEX_SHADER,BOARD_VS);f=compile(gl.FRAGMENT_SHADER,BOARD_FS);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  for(const [loc,size,offset] of [[0,3,0],[1,2,12],[2,1,20]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,24,offset);}
  gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  try{atlas=makeBoardAtlas(()=>{atlasDirty=true},(file,img)=>caseImages.set(file,img));gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas)}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 }catch(e){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteTexture(texture);throw e}
 finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
 const u=Object.fromEntries(['camera','optics','pitch','atlas','clock','rise','exhibitImage','exhibitReady','exhibitOrigin','galleryAccent'].map(k=>[k,gl.getUniformLocation(program,k)]));
 // A dedicated texture for each real exhibit uses a physical-aspect raster
 // instead of the 244px atlas tile. Retain the atlas as a graceful fallback.
 // Prepare on idle after the opening shot, with on-demand upload as a fallback.
 const exhibitSources=[
  {file:'account-desktop.jpg',tile:6,width:1024,height:656,aspectScale:2*4.72/3.02},
  {file:'nails-desktop.jpg',tile:7,width:1280,height:793,aspectScale:2*4.65/2.88},
  {file:'chopa-cover.jpg',tile:0,width:1152,height:646,aspectScale:2*5.03/2.82}
 ];
 function studioPlate(index){
  const art=STUDIO_ART[index],c=document.createElement('canvas');c.width=1280;c.height=720;
  const g=c.getContext('2d');if(!g)return null;
  const bg=g.createLinearGradient(0,0,1280,720);bg.addColorStop(0,'#111f37');bg.addColorStop(.55,'#07101f');bg.addColorStop(1,'#101d35');g.fillStyle=bg;g.fillRect(0,0,1280,720);
  const glow=g.createRadialGradient(960,345,20,960,345,400);glow.addColorStop(0,'#2854a46b');glow.addColorStop(1,'#08101d00');g.fillStyle=glow;g.fillRect(560,0,720,720);
  g.strokeStyle='#7fa9dc24';g.lineWidth=1;for(let x=650;x<1260;x+=48){g.beginPath();g.moveTo(x,110);g.lineTo(x,605);g.stroke();}for(let y=110;y<650;y+=48){g.beginPath();g.moveTo(650,y);g.lineTo(1240,y);g.stroke();}
  g.strokeStyle='#9dcaff88';g.lineWidth=2;g.strokeRect(26,26,1228,668);g.beginPath();g.moveTo(72,134);g.lineTo(1208,134);g.moveTo(72,596);g.lineTo(1208,596);g.stroke();
  g.fillStyle='#9ec7f7';g.font='600 25px system-ui';g.fillText(art.eyebrow,72,90);g.textAlign='right';g.fillText(String(index<5?index+1:index-4).padStart(2,'0')+' / '+(index<5?'05':'04'),1208,90);g.textAlign='left';
  g.fillStyle='#eff6ff';g.font='700 76px system-ui';if(art.title==='Дизайн и разработка'){g.font='700 64px system-ui';g.fillText('Дизайн и',72,288);g.fillText('разработка',72,365);}else{g.fillText(art.title,72,325,570);}
  g.fillStyle='#b5cbe4';g.font='500 29px system-ui';art.detail.split(' / ').forEach((line,i)=>g.fillText(line,75,435+i*45,510));
  g.fillStyle='#7eaff1';g.font='600 22px system-ui';g.fillText(index<5?'СТОИМОСТЬ ПО ЗАПРОСУ':'ПРОЦЕСС РАЗРАБОТКИ',72,651);
  g.textAlign='right';g.fillText('MADE BY CHOPA',1208,651);g.textAlign='left';return c;
 }
 function chopaPlate(img,desktop,mobile){
  const c=document.createElement('canvas');c.width=1600;c.height=900;const g=c.getContext('2d');if(!g)return null;
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  const bg=g.createLinearGradient(0,0,1600,900);bg.addColorStop(0,'#1d2b4a');bg.addColorStop(.50,'#070d20');bg.addColorStop(1,'#101934');g.fillStyle=bg;g.fillRect(0,0,1600,900);
  const halo=g.createRadialGradient(1140,430,10,1140,430,630);halo.addColorStop(0,'#4475e05c');halo.addColorStop(1,'#07102000');g.fillStyle=halo;g.fillRect(0,0,1600,900);
  g.strokeStyle='#b2cfff55';g.lineWidth=2;g.strokeRect(26,26,1548,848);g.beginPath();g.moveTo(68,196);g.lineTo(1532,196);g.moveTo(68,814);g.lineTo(1532,814);g.stroke();
  g.fillStyle='#a7c7ff';g.font='600 26px system-ui';g.fillText('03 / INTERACTIVE WORLD',68,75);g.textAlign='right';g.fillText('WEBGL  /  MOTION  /  DESIGN',1532,75);g.textAlign='left';
  g.fillStyle='#f0f6ff';g.font='750 90px system-ui';g.fillText('MADE BY CHOPA',68,165,1464);
  function screen(image,x,y,w,h,radius){
   g.save();g.beginPath();g.roundRect(x,y,w,h,radius);g.fillStyle='#040914';g.fill();g.strokeStyle='#b8d7ff';g.lineWidth=3;g.stroke();g.clip();if(image){const k=Math.min((w-16)/image.naturalWidth,(h-16)/image.naturalHeight),dw=image.naturalWidth*k,dh=image.naturalHeight*k;g.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}g.restore();
  }
  screen(desktop||img,68,227,1110,555,22);screen(mobile,1212,238,254,542,32);
  if(!mobile){g.fillStyle='#a7c7ff';g.font='500 24px system-ui';g.fillText('MOBILE',1270,510);}
  g.fillStyle='#a7c7ff';g.font='600 22px system-ui';g.fillText('ЖИВОЕ ЦИФРОВОЕ ПРОСТРАНСТВО',68,855);g.textAlign='right';g.fillText('GENESIS 0.80 / DESKTOP + MOBILE',1532,855);g.textAlign='left';return c;
 }
 function caseTexture(index){
  if(caseTextures.has(index))return caseTextures.get(index);
  if(index>=3){const plate=studioPlate(index-3);return plate?uploadCase(index,plate):null;}
  if(index===2){const img=caseImages.get('chopa-cover.jpg');if(!img||!caseImages.has('chopa-genesis-desktop.jpg')||!caseImages.has('chopa-genesis-mobile.jpg'))return null;const plate=chopaPlate(img,caseImages.get('chopa-genesis-desktop.jpg'),caseImages.get('chopa-genesis-mobile.jpg'));return plate?uploadCase(index,plate):null;}
  const item=exhibitSources[index],img=item&&caseImages.get(item.file);
  if(!img)return null;
  const c=document.createElement('canvas');const density=Math.min(2,Math.max(1,Math.min(img.naturalWidth/item.width,img.naturalHeight/item.height)));c.width=Math.round(item.width*density);c.height=Math.round(item.height*density);
  const g=c.getContext('2d');if(!g)return null;
  // Same tile coordinate system, border and contain fit as the original atlas.
  g.scale(c.width/256,c.height/512);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  const accents=['#95d4ff','#f2c8bc','#87acff'],accent=accents[index];
  const plate=g.createLinearGradient(0,0,256,512);plate.addColorStop(0,'#1b2b40');plate.addColorStop(.24,'#0b1425');plate.addColorStop(.82,'#050a14');plate.addColorStop(1,'#203049');g.fillStyle=plate;g.fillRect(0,0,256,512);
  const x=index===2?10:4,y=index===2?88:8,w=index===2?236:248,h=index===2?402:496,k=Math.min(w*item.aspectScale/img.naturalWidth,h/img.naturalHeight);
  const dw=img.naturalWidth*k/item.aspectScale,dh=img.naturalHeight*k,dx=x+(w-dw)/2,dy=y+(h-dh)/2;
  // Render the actual case capture at its native aspect, without painted-over text or fake UI.
  g.fillStyle='#02060d';g.fillRect(x,y,w,h);g.drawImage(img,dx,dy,dw,dh);
  if(index===2){g.save();g.scale(1/item.aspectScale,1);const ax=12*item.aspectScale;g.fillStyle='#9fceff';g.font='600 11px system-ui';g.fillText('03 / INTERACTIVE WORLD',ax,25);g.fillStyle='#f0f7ff';g.font='600 34px system-ui';g.fillText('Made by Chopa',ax,66,232*item.aspectScale);g.restore();g.strokeStyle='#7faef16e';g.beginPath();g.moveTo(12,77);g.lineTo(244,77);g.stroke();}
  // Distinct material bands in unused frame margins; no overpainting the image.
  g.fillStyle=accent+'50';g.fillRect(0,0,256,2);g.fillRect(0,510,256,2);
  const rim=g.createLinearGradient(0,0,256,512);rim.addColorStop(0,'#e1f3ff');rim.addColorStop(.32,accent);rim.addColorStop(.65,'#304963');rim.addColorStop(1,'#c6e4ff');g.strokeStyle=rim;g.lineWidth=.8;g.strokeRect(x-.8,y-1.6,w+1.6,h+3.2);
  g.strokeStyle=accent+'88';g.lineWidth=.55;g.beginPath();g.moveTo(6,29);g.lineTo(6,13);g.lineTo(20,13);g.moveTo(236,499);g.lineTo(250,499);g.lineTo(250,483);g.stroke();
  // Editorial markings occupy only unused letterbox space. Never cover the real screenshot.
  const topGap=dy-y,bottomGap=y+h-dy-dh;g.textAlign='left';
  if(index!==2&&topGap>19){g.fillStyle=accent;g.font='600 7px system-ui';g.fillText('0'+(index+1)+' / SELECTED WORK',12,y+11);g.fillStyle='#e7f2ff';g.font='500 6px system-ui';g.fillText(['CORPORATE WEB','BOOKING EXPERIENCE','INTERACTIVE WORLD'][index],12,y+19);}
  if(index!==2&&bottomGap>15){const yy=y+h-7;g.strokeStyle=accent+'70';g.beginPath();g.moveTo(12,yy-5);g.lineTo(244,yy-5);g.stroke();g.fillStyle='#e7f2ff';g.font='500 6px system-ui';g.fillText(['IDENTITY / INTERFACE','SERVICES / BOOKING','3D / MOTION'][index],12,yy+3);}
  g.textAlign='start';
  return uploadCase(index,c);
 }
 function uploadCase(index,c){
  const tex=gl.createTexture();if(!tex)return null;
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
  try{
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
   gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   const af=gl.getExtension('EXT_texture_filter_anisotropic');
   if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   caseTextures.set(index,tex);if(index>=3){const old=[...caseTextures.keys()].filter(k=>k>=3&&k!==index);while(old.length>1){const k=old.shift();gl.deleteTexture(caseTextures.get(k));caseTextures.delete(k);}}return tex;
  }catch{gl.deleteTexture(tex);return null}
  finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.activeTexture(gl.TEXTURE0);}
 }
 let key='',count=0,activeTexture=false,boardCapacity=0,boardScratch=new Float32Array(16384);let boardRebuilds=0;
 function build(chapter,rise,exhibit,progress=0){
  let cursor=0;const vertices={push(...values){if(cursor+values.length>boardScratch.length){const next=new Float32Array(Math.max(boardScratch.length*2,cursor+values.length));next.set(boardScratch);boardScratch=next;}boardScratch.set(values,cursor);cursor+=values.length;}},stations=chapter===3&&exhibit<0?processStations(rise,progress):null;
  for(const b of exhibit>=0?[meadowExhibit(exhibit,rise)]:meadowBoards(chapter,rise)){
   const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
   const p=(x,y,z)=>[b.x+x*c+z*s,y,b.z-x*s+z*c];
   const uv0=[(b.tile%4)*.25+3/1024,1-(Math.floor(b.tile/4)+1)*.5+3/1024],uv1=[(b.tile%4+1)*.25-3/1024,1-Math.floor(b.tile/4)*.5-3/1024];
   function quad(a,d,e,f,kind,uv=false){const pts=[a,d,e,a,e,f],coords=uv?[[uv0[0],uv0[1]],[uv1[0],uv0[1]],[uv1[0],uv1[1]],[uv0[0],uv0[1]],[uv1[0],uv1[1]],[uv0[0],uv1[1]]]:Array(6).fill([0,0]);for(let k=0;k<6;k++)vertices.push(...pts[k],...coords[k],kind);}
   function box(x0,x1,y0,y1,z0,z1,kind,front=false){
    const a=p(x0,y0,z0),d=p(x1,y0,z0),e=p(x1,y1,z0),f=p(x0,y1,z0),A=p(x0,y0,z1),D=p(x1,y0,z1),E=p(x1,y1,z1),F=p(x0,y1,z1);
    quad(a,d,e,f,front?0:kind,front);quad(A,F,E,D,kind);quad(a,f,F,A,kind);quad(d,D,E,e,kind);quad(f,e,E,F,kind);quad(a,A,D,d,kind);
   }
   const w=b.width/2,y=b.bottom,top=y+b.height;
   if(exhibit>=0){
    // Floating optical apertures. The project occupies the lens; everything
    // around it is negative space. No pedestal, face label or opaque backing.
    const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
    // A portal blooms before its image: the aperture expands first, the
    // image follows. Both close along the same reversible scroll timeline.
    const art=galleryArt(exhibit),assembly=galleryAssembly(exhibit,b.rise);
    const portalScale=assembly.aperture,scale=assembly.image;
    const cy=y+b.height*.5,wx=w*scale,hy=b.height*.5*scale;
    const outline=(inset,z)=>{
     const x=wx-inset,h=hy-inset,r=Math.min(x,h)*art.corner,pts=[];
     for(const [cx,yy,start] of [[x-r,-h+r,-90],[x-r,h-r,0],[-x+r,h-r,90],[-x+r,-h+r,180]])
      for(let j=0;j<=5;j++){const a=(start+j*18)*Math.PI/180;pts.push([cx+r*Math.cos(a),cy+yy+r*Math.sin(a),z]);}
     return pts;
    };
    const front=outline(.008*scale,-.054),lip=outline(0,0),rear=outline(.026*scale,.09);
    const uvVertex=(v)=>{
     const x=(v[0]+wx)/Math.max(.01,2*wx),h=(v[1]-cy+hy)/Math.max(.01,2*hy);
     return [...p(...v),uv0[0]+x*(uv1[0]-uv0[0]),uv0[1]+h*(uv1[1]-uv0[1]),6];
    };
    if(b.rise>art.imageDelay)for(let i=0;i<front.length;i++){
     const j=(i+1)%front.length;vertices.push(...uvVertex([0,cy,-.054]),...uvVertex(front[i]),...uvVertex(front[j]));
     quad(p(...front[i]),p(...front[j]),p(...lip[j]),p(...lip[i]),7);
     quad(p(...lip[i]),p(...lip[j]),p(...rear[j]),p(...rear[i]),1);
    }
    // Each studio work has a sculptural model in the right half of the same world object.
    if(exhibit>=3&&b.rise>art.imageDelay){
     const id=exhibit-3,e=assembly.edge,unit=Math.min(wx*.34,hy*.56)*e;
     const pivotX=wx*.48,pivotY=cy,angle=(1-e)*.85+(id%2?-.25:.25);
     const model=(a)=>{const [x,y,z]=a;return p(pivotX+unit*(x*Math.cos(angle)+z*Math.sin(angle)),pivotY+unit*y,-.18-unit*.35+unit*(-x*Math.sin(angle)+z*Math.cos(angle)));};
     // Bevelled, closed sculptures in the original depth-tested exhibit batch.
     const face=(a,b,c,k)=>vertices.push(...model(a),0,0,k,...model(b),0,0,k,...model(c),0,0,k);
     const surface=(a,b,c,d,k)=>quad(model(a),model(b),model(c),model(d),k);
     const solid=(x,y,w,h,z,depth=.17,mat=12)=>{
      const r=Math.min(w,h)*.13;
      const outline=(scale,zz)=>[[ -w/2+r,-h/2],[w/2-r,-h/2],[w/2,-h/2+r],[w/2,h/2-r],[w/2-r,h/2],[-w/2+r,h/2],[-w/2,h/2-r],[-w/2,-h/2+r]].map(([a,b])=>[x+a*scale,y+b*scale,zz]);
      const f=outline(.88,z-depth/2),l=outline(1,z-depth*.25),b=outline(.96,z+depth/2);
      for(let j=0;j<8;j++){const k=(j+1)%8;face([x,y,z-depth/2],f[j],f[k],mat);surface(f[j],f[k],l[k],l[j],13);surface(l[j],l[k],b[k],b[j],14);face([x,y,z+depth/2],b[k],b[j],14);}
     };
     const bar=(a,b,width=.045,mat=15)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*width/2,ny=dx/l*width/2;
      const v=(p,s,z)=>[p[0]+nx*s,p[1]+ny*s,p[2]+z];
      surface(v(a,1,-width/2),v(b,1,-width/2),v(b,-1,-width/2),v(a,-1,-width/2),mat);
      surface(v(a,1,-width/2),v(b,1,-width/2),v(b,1,width/2),v(a,1,width/2),13);
      surface(v(a,-1,-width/2),v(b,-1,-width/2),v(b,-1,width/2),v(a,-1,width/2),14);
     };
     const ring=(rx,ry,z,tilt=0,th=.065,mat=13)=>{
      // Four cross-section vertices give each orbit real depth and polished edges.
      const pt=(a,s,d)=>{const y=(ry+s*th)*Math.sin(a);return [(rx+s*th)*Math.cos(a),y*Math.cos(tilt)-d*Math.sin(tilt),z+y*Math.sin(tilt)+d*Math.cos(tilt)];};
      for(let j=0;j<40;j++){const a=j*Math.PI/20,b=(j+1)*Math.PI/20;surface(pt(a,-1,-th),pt(b,-1,-th),pt(b,1,-th),pt(a,1,-th),mat);surface(pt(a,1,-th),pt(b,1,-th),pt(b,1,th),pt(a,1,th),13);surface(pt(a,-1,-th),pt(b,-1,-th),pt(b,-1,th),pt(a,-1,th),14);surface(pt(a,-1,th),pt(b,-1,th),pt(b,1,th),pt(a,1,th),14);}
     };
     const crystal=(x,y,z,w,h,d)=>{
      const a=[x,y+h,z],b=[x,y-h,z],f=[x,y,z-d],rear=[x,y,z+d],left=[x-w,y,z],right=[x+w,y,z];
      for(const [u,v] of [[a,right],[right,b],[b,left],[left,a]]){face(u,v,f,u===a||u===left?13:12);face(v,u,rear,14);}
     };
     const stripe=(x,y,w,z,mat=15)=>solid(x,y,w,.045,z,.035,mat);
     if(id===0){ // identity: embossed monogram and independent contact plaque
      solid(-.10,.06,1.58,1.12,.08,.23);crystal(-.48,.20,-.14,.24,.31,.12);
      stripe(.19,.28,.59,-.085);stripe(.12,.07,.45,-.085,13);stripe(.08,-.13,.37,-.085,13);
      solid(.48,-.48,.77,.30,-.20,.14,13);stripe(.48,-.48,.43,-.30,15);
     }else if(id===1){ // landing: stacked hero, offer and conversion tiles
      solid(-.14,.17,1.48,.82,.16,.22);solid(-.55,.18,.39,.45,-.01,.14,13);
      stripe(.20,.30,.51,-.015);stripe(.15,.13,.43,-.015,13);
      solid(-.46,-.46,.63,.40,-.12,.18,12);solid(.37,-.46,.83,.40,-.15,.18,13);stripe(.37,-.46,.45,-.27);
     }else if(id===2){ // service system: three physical modules and a central hub
      for(const [x,y,z] of [[-.62,.43,.06],[.62,.43,.12],[0,-.55,.10]]){solid(x,y,.64,.44,z,.18);stripe(x,y+.06,.37,z-.13);bar([x,y,z],[0,0,-.20],.06,13);}
      crystal(0,0,-.22,.28,.31,.23);
     }else if(id===3){ // motion: gyroscopic optical engine
      ring(.91,.55,.09,.78,.073);ring(.72,.86,.06,-.70,.060,12);crystal(0,0,-.08,.46,.64,.40);crystal(.60,.33,-.28,.12,.17,.13);
     }else if(id===4){ // bespoke: three differently cut mineral volumes
      crystal(-.12,.08,-.10,.53,.80,.42);crystal(-.67,-.39,.12,.27,.39,.26);crystal(.62,.27,.15,.29,.43,.22);
      solid(.10,-.72,.88,.15,.14,.26,14);
     }else if(id===5){ // discovery: optical instrument with sight and cardinal marks
      ring(.77,.77,.12,0,.09);ring(.39,.39,-.07,0,.052,12);
      for(let j=0;j<8;j++){const a=j*Math.PI/4;bar([Math.cos(a)*.59,Math.sin(a)*.59,-.11],[Math.cos(a)*.72,Math.sin(a)*.72,-.11],.05);}
      bar([-.45,0,-.18],[.45,0,-.18],.035);bar([0,-.45,-.18],[0,.45,-.18],.035);crystal(0,0,-.24,.15,.18,.13);
     }else if(id===6){ // direction: offset material and composition samples
      solid(-.25,.25,1.24,.91,.23,.18,14);solid(.15,-.08,1.20,.94,-.04,.21,12);
      solid(-.13,.03,.35,.53,-.19,.10,13);solid(.31,.03,.34,.53,-.22,.12,15);stripe(.10,-.36,.78,-.18,13);
     }else if(id===7){ // production: exploded component stack with independent layers
      for(let j=0;j<3;j++){const y=.51-j*.48,z=.20-j*.17;solid(.04*(j-1),y,1.30-j*.10,.33,z,.18,j===1?13:12);stripe(.04*(j-1),y,.62,z-.12,15);}
      bar([-.79,.66,.05],[-.79,-.67,.05],.065,13);bar([.79,.66,.05],[.79,-.67,.05],.065,13);
     }else{ // delivery: sealed release plaque and raised approval mark
      solid(-.10,.04,1.48,1.12,.12,.25);solid(.43,-.22,.65,.62,-.13,.17,13);
      bar([-.48,.02,-.08],[-.18,-.27,-.08],.085);bar([-.18,-.27,-.08],[.34,.34,-.08],.085);
      stripe(-.30,.42,.49,-.07,13);crystal(.43,-.22,-.28,.16,.19,.12);
     }
    }
    // A short optical assembly sequence runs on the rim, never across the image.
    const reveal=assembly.edge,retire=assembly.retire;
    if(reveal>0&&retire>.01){const pad=.10*scale+.12*retire;for(const sign of [-1,1]){const xx=sign*(wx+pad),len=hy*.56*reveal;
     quad(p(xx-.009,cy-len,-.015),p(xx+.009,cy-len,-.015),p(xx+.009,cy+len,-.015),p(xx-.009,cy+len,-.015),10);
     const yy=cy+sign*(hy+pad);quad(p(-wx*.32*reveal,yy-.009,-.015),p(wx*.32*reveal,yy-.009,-.015),p(wx*.32*reveal,yy+.009,-.015),p(-wx*.32*reveal,yy+.009,-.015),11);
    }}
    // Single quiet halo, behind the actual artwork. No horns, spikes,
    // faceted seeds or multiple competing rings.
    const rx=w*portalScale*1.12,ry=b.height*.5*portalScale*1.13;
    const ring=(a,r)=>p(Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r,.26+art.ring*Math.sin(2*a));
    for(let i=0;i<48;i++){
     const a=i/48*Math.PI*2,n=(i+1)/48*Math.PI*2;
     quad(ring(a,.993),ring(n,.993),ring(n,1.007),ring(a,1.007),9);
    }
    // Faint spill in the grass: a broken ellipse following the actual terrain.
    // The stems can occlude it; no screen-space drop shadow under the project.
    const pool=(angle,r)=>{const x=b.x+Math.cos(angle)*w*portalScale*1.16*r,z=b.z+Math.sin(angle)*.92*portalScale*r;return [x,cinematicHeight(x,z)+.023,z];};
    for(let i=0;i<24;i++)if(i%6<4){
     const a=i/24*Math.PI*2,n=(i+1)/24*Math.PI*2;
     quad(pool(a,.95),pool(n,.95),pool(n,1.018),pool(a,1.018),4);
    }
    // Two fine, terrain-anchored light trails unfold outward with the artwork.
    // They never cover the case image and stay in the same existing draw batch.
    const stream=1-smooth((b.rise-.68)/.32);
    if(b.rise>.06&&stream>.015){for(const sign of [-1,1]){const path=(t,off)=>{const xx=b.x+sign*(w*.58+t*2.7*portalScale)+off,zz=b.z-.38-t*1.65 +art.trail*Math.sin(t*Math.PI);return [xx,cinematicHeight(xx,zz)+.04,zz];};for(let j=0;j<12;j++){const a=j/12*reveal,d=(j+1)/12*reveal,th=.017*stream*(1-.65*a);quad(path(a,-th),path(d,-th),path(d,th),path(a,th),10);}}}
    continue;
   }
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
 return {draw(cam,chapter,rise,time,exhibit=-1,processProgress=0,studio=-1){
  if(studio>=0&&exhibit<0)exhibit=studio+3;
  if(!(rise>.003&&chapter>=1&&chapter<=4))return 0;
  const n=Math.round(chapter),q=Math.round(rise*1000)/1000,phase=n===3&&exhibit<0?Math.round(processProgress*120)/120:0,next=n+':'+q+':'+exhibit+':'+phase;
  if(next!==key){build(n,q,exhibit,phase);key=next;}
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(u.atlas,0);
  if(atlasDirty){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);atlasDirty=false}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}}
  const hi=exhibit>=0?caseTexture(exhibit):null,tile=exhibitSources[exhibit]?.tile??0;
  activeTexture=!!hi;
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,hi||texture);gl.uniform1i(u.exhibitImage,1);
  gl.uniform1i(u.exhibitReady,hi?1:0);gl.uniform2f(u.exhibitOrigin,(tile%4)*.25,1-(Math.floor(tile/4)+1)*.5);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);gl.uniform1f(u.clock,time);gl.uniform1f(u.rise,q);gl.uniform3fv(u.galleryAccent,exhibit>=0?galleryArt(exhibit).accent:[.42,.72,1.]);
  gl.drawArrays(gl.TRIANGLES,0,count);gl.bindVertexArray(null);return count/3;
 },warmOne(){for(let i=0;i<exhibitSources.length;i++){if(!caseTextures.has(i)&&caseImages.has(exhibitSources[i].file)){caseTexture(i);break;}}return [0,1,2].every(k=>caseTextures.has(k));},get rebuilds(){return boardRebuilds},get exhibitReady(){return activeTexture},dispose(){for(const tex of caseTextures.values())gl.deleteTexture(tex);caseTextures.clear();caseImages.clear();gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteTexture(texture)}};
}

export function createRenderer(canvas,groups,meshFactory){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err)}return s}
 const v=shader(gl.VERTEX_SHADER,VERTEX),f=shader(gl.FRAGMENT_SHADER,FRAGMENT),prog=gl.createProgram();
 gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);const u=Object.fromEntries(['uCamera','uOptics','uCameraTrig','uCullNorm','uTime','uSprite','uSpecies','uLight','uExhibitLight','uTransmission','uOcclusion','uInteraction','uNeon','uRipple','uRipple2','uSceneFlow','uMeadowWake','uCull','uBotanical','uArtFinish','uCachedMotion'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 const terrainLast=new URLSearchParams(location.search).get('terrainLast')!=='0';
 const resources=[],batch=[],geometryBuffers=new WeakMap();let allocatedBuffers=0,cullScans=0,instanceUploads=0;
 const motionKeys=['uCamera','uOptics','uCameraTrig','uTime','uInteraction','uRipple','uRipple2','uSceneFlow','uMeadowWake'];
 let motionProgram=null,motionUniforms=null,feedback=null,motionChecked=false,motionInstances=0;
 if(new URLSearchParams(location.search).get('instanceMotion')!=='0'){
  let mv,mf,mp;try{mv=shader(gl.VERTEX_SHADER,MOTION_VERTEX);mf=shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}');mp=gl.createProgram();gl.attachShader(mp,mv);gl.attachShader(mp,mf);gl.transformFeedbackVaryings(mp,['tfMotion0','tfMotion1','tfMotion2','tfMotion3','tfMotion4'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(mp);if(!gl.getProgramParameter(mp,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(mp));feedback=gl.createTransformFeedback();if(!feedback)throw Error('feedback allocation');motionUniforms=Object.fromEntries(motionKeys.map(k=>[k,gl.getUniformLocation(mp,k)]));motionProgram=mp;mp=null;}catch{if(mp)gl.deleteProgram(mp);}finally{if(mv)gl.deleteShader(mv);if(mf)gl.deleteShader(mf);}
 }
 const gpuTimer=new URLSearchParams(location.search).get('profile')==='1'?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;let pendingQuery=null,gpuMs=null,queryActive=false;
 const cpuView=new Float64Array(9),planes=new Float64Array(24),cachedPlanes=new Float64Array(24);
 const bounds=[0,0,0];for(const g of groups)for(const p of g.plants){bounds[0]=Math.max(bounds[0],Math.abs(Math.fround(p.x)));bounds[1]=Math.max(bounds[1],Math.abs(Math.fround(p.y)));bounds[2]=Math.max(bounds[2],Math.abs(Math.fround(p.z)));}
 const margin=.22;let cacheValid=false,cacheReuse=false,cacheEpoch=0;
 function updateFrustum(cam,enabled){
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
  let geom=geometryBuffers.get(mesh);if(!geom){geom={attrs:[mesh.positions,mesh.normals,mesh.uvs,Float32Array.from(mesh.materials)].map(data=>buffer(gl.ARRAY_BUFFER,data)),index:buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices)};geometryBuffers.set(mesh,geom);}
  for(const [loc,n] of [[0,3],[1,3],[2,2],[3,1]]){gl.bindBuffer(gl.ARRAY_BUFFER,geom.attrs[loc]);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0);}
  // Identical attribute values and order, no temporary array per plant.
  const instances=new Float32Array(g.plants.length*9);let offset=0;
  for(const p of g.plants){
   instances[offset++]=p.x;instances[offset++]=p.y;instances[offset++]=p.z;
   instances[offset++]=p.size;instances[offset++]=p.rotation;instances[offset++]=p.tilt;
   instances[offset++]=p.phase;instances[offset++]=p.age;instances[offset++]=p.color;
  }
  const localBounds=[0,0,0],cullRadii=new Float64Array(g.plants.length);for(let j=0;j<instances.length;j+=9){for(let k=0;k<3;k++)localBounds[k]=Math.max(localBounds[k],Math.abs(instances[j+k]));cullRadii[j/9]=6.15*instances[j+3]+.025;}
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
  return {vao,motionBuffer,motionVao,count:mesh.indices.length,instances:g.plants.length,sprite,species:g.species,lod:g.lod,instanceBuffer,source:instances,packed:new Float32Array(instances.length),visible:new Uint8Array(g.plants.length),uploadedCount:g.plants.length,compacted:false,cullRadii,localBounds,localPlanes:new Float64Array(24),localValid:false};
 }
 const quad={positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array([0,0,-1,0,0,-1,0,0,-1,0,0,-1]),uvs:new Float32Array([0,0,1,0,1,1,0,1]),materials:new Uint8Array(4),indices:new Uint16Array([0,1,2,0,2,3])};
 for(const g of groups){if(!g.plants.length)continue;const detail=g.detail??(g.lod<2?(g.lod===0?2:0):-1);const mesh=detail>=0?build(g,meshFactory(g.species,detail),false):null;const sprite=mesh?null:build(g,quad,true);batch.push({group:g,sprite,mesh})}

 // Bounded, half-resolution, separable highlight bloom. Scene is RGBA8,
 // not HDR; preserve transparent background and the opaque petal detail.
 let post=null,postFailed=false,pollen=null,pollenFailed=false,meadow=null,meadowFailed=false,boards=null,boardsFailed=false;
 const maxTextureSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);let opticalPrograms=null,drawCount=0;
 const fullscreen=`#version 300 es
 precision highp float;out vec2 uv;
 void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
 const blur=`#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;
 uniform sampler2D source;uniform vec2 stepUV;uniform bool extract;
 vec3 sampleLight(vec2 p){vec4 c=texture(source,p);if(!extract)return c.rgb;float peak=max(c.r,max(c.g,c.b));float white=min(c.r,min(c.g,c.b));float luminous=mix(peak,white,.28);return c.rgb*smoothstep(.48,.84,luminous);}
 void main(){vec3 b=sampleLight(uv)*.227027;
 b+=(sampleLight(uv+stepUV*1.384615)+sampleLight(uv-stepUV*1.384615))*.316216;
 b+=(sampleLight(uv+stepUV*3.230769)+sampleLight(uv-stepUV*3.230769))*.070270;
 outColor=vec4(b,1.);}`;
 const composite=`#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;
 uniform sampler2D scene,halo,depthMap;uniform float strength,contact,glowTint,exposure;uniform bool economy;
 uniform vec2 pixelSize;uniform float focal;
 // Screen-space contact occlusion: only nearby geometry in front of this
 // fragment contributes, not distant silhouettes or transparent sky.
 float eyeDepth(vec2 p){float z=texture(depthMap,p).r;return .2*120./(120.-z*119.8);}
 float contactTap(vec2 p,float d,vec2 delta){
  float n=eyeDepth(p+delta);float gap=d-n;
  return smoothstep(.025,.12,gap)*(1.-smoothstep(.20,.64,gap));
 }
 float occlusion(vec2 p){
  float d=eyeDepth(p);if(d>=30.)return 0.;
  float radius=clamp(.19*focal/d,1.3,9.);
  vec2 q=radius*pixelSize;
  float v=contactTap(p,d,vec2(q.x,0.))+contactTap(p,d,vec2(-q.x,0.))
   +contactTap(p,d,vec2(0.,q.y))+contactTap(p,d,vec2(0.,-q.y))
   ;
  if(!economy)v+=contactTap(p,d,q*.7071)+contactTap(p,d,-q*.7071)+contactTap(p,d,vec2(q.x,-q.y)*.7071)+contactTap(p,d,vec2(-q.x,q.y)*.7071);
  return min(.65,v*(economy?.25:.125))*(1.-smoothstep(15.,30.,d));
 }
 void main(){vec4 c=texture(scene,uv);vec3 g=strength>0.?texture(halo,uv).rgb*strength:vec3(0.);g=mix(g,vec3(dot(g,vec3(.2126,.7152,.0722))),.035*glowTint);g*=mix(vec3(1.),vec3(.56,.83,1.15),glowTint);
 float a=c.a+(1.-c.a)*clamp(max(g.r,max(g.g,g.b))*1.65,0.,1.);
 float shade=c.a>.99&&contact>0.?occlusion(uv)*contact:0.;
 vec3 lit=c.rgb*(1.-shade*vec3(.87,.92,1.));
 vec3 rgb=lit+g*(1.-lit)*(.36+.64*(1.-c.a));
 outColor=vec4(min(rgb*exposure,vec3(a)),a);}`;
 function postProgram(fragment){
  const p=gl.createProgram();let vs,fs;
  try{vs=shader(gl.VERTEX_SHADER,fullscreen);fs=shader(gl.FRAGMENT_SHADER,fragment);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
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
   if(!opticalPrograms){const blurProgram=postProgram(blur);try{const compProgram=postProgram(composite);opticalPrograms={blur:blurProgram,comp:compProgram,vao:gl.createVertexArray()};opticalPrograms.bu=Object.fromEntries(['source','stepUV','extract'].map(k=>[k,gl.getUniformLocation(blurProgram,k)]));opticalPrograms.cu=Object.fromEntries(['scene','halo','strength','depthMap','contact','pixelSize','focal','glowTint','exposure','economy'].map(k=>[k,gl.getUniformLocation(compProgram,k)]));}catch(e){gl.deleteProgram(blurProgram);throw e}}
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
 function finishPost(strength,contact,cam,neon,optics){
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(post.vao);gl.useProgram(post.blur);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(post.bu.source,0);
  gl.viewport(0,0,post.bw,post.bh);
  function pass(dest,src,x,y,extract){gl.bindFramebuffer(gl.FRAMEBUFFER,dest.fbo);gl.bindTexture(gl.TEXTURE_2D,src.tex);gl.uniform2f(post.bu.stepUV,x,y);gl.uniform1i(post.bu.extract,extract?1:0);gl.drawArrays(gl.TRIANGLES,0,3)}
  if(strength>0){const radius=1.+1.45*neon;pass(post.a,post.scene,1.5*radius/post.w,0,true);pass(post.b,post.a,0,radius/(post.compact?Math.ceil(post.h/2):post.bh),false)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,post.w,post.h);gl.useProgram(post.comp);
  gl.bindTexture(gl.TEXTURE_2D,post.scene.tex);gl.uniform1i(post.cu.scene,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,post.b.tex);gl.uniform1i(post.cu.halo,1);gl.uniform1f(post.cu.strength,strength);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,post.depth);gl.uniform1i(post.cu.depthMap,2);
  gl.uniform1f(post.cu.contact,contact);gl.uniform1f(post.cu.glowTint,neon);gl.uniform2f(post.cu.pixelSize,1/post.w,1/post.h);gl.uniform1f(post.cu.focal,cam.f*post.h*.5);gl.uniform1f(post.cu.exposure,optics.exposure??1);gl.uniform1i(post.cu.economy,optics.economy===true?1:0);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);
 }

 // CPU counterpart to the existing conservative GPU sphere test. Margin
 // exceeds the shader radius (6*size); the shader still clips every kept plant.
 // Preserve order, attributes and LOD. Upload only when membership changes.
 function selectInstances(a,enabled,cached){
  if(!enabled){
   if(a.compacted){gl.bindBuffer(gl.ARRAY_BUFFER,a.instanceBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.source);instanceUploads++;a.compacted=false;a.visible.fill(0);a.uploadedCount=a.instances;}
   a.cacheEpoch=-1;a.localValid=false;return a.instances;
  }
  if(cached&&a.compacted&&a.localValid){
   // A global cache hit is exact for batches scanned in that same epoch.
   if(cacheReuse&&a.cacheEpoch===cacheEpoch&&a.globalAligned)return a.uploadedCount;
   // Each batch retains the exact planes used for its last conservative scan.
   // Nearby meshes do not inherit the distant field's enormous motion bounds.
   let drift=0;const b=a.localBounds,p=a.localPlanes;
   for(let i=0;i<24;i+=4){const d=Math.abs(planes[i]-p[i])*b[0]+Math.abs(planes[i+1]-p[i+1])*b[1]+Math.abs(planes[i+2]-p[i+2])*b[2]+Math.abs(planes[i+3]-p[i+3]);drift=Math.max(drift,d);}
   if(drift<margin*.96)return a.uploadedCount;
  }
  const [cx,cy,cz,cc,ss,ox,oy,mx,my]=cpuView,src=a.source,mask=a.visible;
  let count=0,changed=!a.compacted;cullScans++;
  for(let i=0,j=0;i<a.instances;i++,j+=9){
   const dx=src[j]-cx,dy=src[j+1]-cy,dz=src[j+2]-cz,z=dy*ss+dz*cc,y=dy*cc-dz*ss;
   const radius=a.cullRadii[i]+(cached?margin:0);
   const keep=z+radius>=.2&&z-radius<=120&&Math.abs(dx*ox)<=z+radius*mx&&Math.abs(y*oy)<=z+radius*my;
   const bit=keep?1:0;if(mask[i]!==bit){mask[i]=bit;changed=true;}count+=bit;
  }
  if(changed){
   let dst=0;
   for(let i=0,j=0;i<a.instances;i++,j+=9)if(mask[i]){for(let k=0;k<9;k++)a.packed[dst++]=src[j+k];}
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
  const exhibitLight=b?[b.x,b.bottom+b.height*.48,b.z-.15,rise*.88]:installation?[0,cinematicHeight(0,10.8)+1.2,10.8,rise*(.42+.18*Math.sin(Math.PI*rise))]:[0,0,0,0];
  let groundTriangles=0;
  // Draw opaque terrain after opaque flowers; their existing depth rejects hidden ground fragments.
  // Diagnostic legacy ordering is retained for fixed-frame A/B testing.
  if(!terrainLast){if(optics.terrain&&!meadowFailed){try{meadow??=createMeadow(gl,shader);groundTriangles=meadow.draw(cam,time,neon,exhibitLight)}catch(e){meadow?.dispose();meadow=null;meadowFailed=true}}}
  let boardTriangles=0;
  if(optics.boards?.rise>.003&&!boardsFailed){try{boards??=createBoardRenderer(gl,shader);boardTriangles=boards.draw(cam,optics.boards.chapter,optics.boards.rise,time,optics.boards.exhibit,optics.boards.processProgress??0,optics.boards.studio??-1)}catch(e){boards?.dispose();boards=null;boardsFailed=true}}
  const cpuCull=optics.cpuCull===true&&optics.cull===true;
  const ox=cam.f/cam.aspect,oy=cam.f,cc=Math.cos(cam.pitch),ss=Math.sin(cam.pitch),mx=Math.sqrt(1+ox*ox),my=Math.sqrt(1+oy*oy);
  if(cpuCull){cpuView[0]=cam.x;cpuView[1]=cam.y;cpuView[2]=cam.z;cpuView[3]=cc;cpuView[4]=ss;cpuView[5]=ox;cpuView[6]=oy;cpuView[7]=mx;cpuView[8]=my;}
  const cached=cpuCull&&optics.cacheCull===true;updateFrustum(cam,cached);
  let calls=0,triangles=0,instances=0,submitted=0,submittedTriangles=0;
  motionInstances=0;
  for(const b of batch){const a=(mode==='hybrid'||(mode==='near'&&b.mesh?.lod===0))&&b.mesh?b.mesh:(b.sprite??=build(b.group,quad,true));const n=selectInstances(a,cpuCull,cached);b.active=a;b.visibleCount=n;instances+=a.instances;triangles+=a.count/3*a.instances;}
  if(motionProgram){
   const m=motionUniforms;gl.useProgram(motionProgram);gl.uniform3f(m.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(m.uOptics,ox,oy);gl.uniform2f(m.uCameraTrig,cc,ss);gl.uniform1f(m.uTime,time);gl.uniform3f(m.uInteraction,...(optics.interaction||[0,0,0]));gl.uniform4f(m.uRipple,...(optics.ripple||[0,0,0,0]));gl.uniform4f(m.uRipple2,...(optics.ripple2||[0,0,0,0]));gl.uniform3f(m.uSceneFlow,...(optics.sceneFlow||[0,0,1]));gl.uniform2f(m.uMeadowWake,...(optics.meadowWake||[0,0]));
   gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);gl.enable(gl.RASTERIZER_DISCARD);
   for(const b of batch){const a=b.active,n=b.visibleCount;if(!a.motionVao||!n)continue;gl.bindVertexArray(a.motionVao);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,a.motionBuffer);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,n);gl.endTransformFeedback();motionInstances+=n;}
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.disable(gl.RASTERIZER_DISCARD);gl.bindVertexArray(null);
   if(!motionChecked&&motionInstances){motionChecked=true;if(gl.getError()!==gl.NO_ERROR){gl.deleteProgram(motionProgram);motionProgram=null;motionInstances=0;}}
  }
  gl.useProgram(prog);gl.uniform3f(u.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(u.uOptics,ox,oy);gl.uniform2f(u.uCameraTrig,cc,ss);gl.uniform2f(u.uCullNorm,Math.hypot(1,ox),Math.hypot(1,oy));gl.uniform1f(u.uTime,time);gl.uniform1i(u.uCull,optics.cull===true?1:0);gl.uniform3f(u.uInteraction,...(optics.interaction||[0,0,0]));gl.uniform4f(u.uRipple,...(optics.ripple||[0,0,0,0]));gl.uniform4f(u.uRipple2,...(optics.ripple2||[0,0,0,0]));gl.uniform3f(u.uSceneFlow,...(optics.sceneFlow||[0,0,1]));gl.uniform2f(u.uMeadowWake,...(optics.meadowWake||[0,0]));gl.uniform1i(u.uBotanical,optics.botanical===true?1:0);gl.uniform1i(u.uArtFinish,optics.artFinish===true?1:0);
  const light=optics.light||[-.43,.79,-.44];gl.uniform3f(u.uLight,...light);gl.uniform4f(u.uExhibitLight,...exhibitLight);gl.uniform1f(u.uTransmission,optics.transmission??1);gl.uniform1f(u.uOcclusion,optics.occlusion??1);gl.uniform1f(u.uNeon,neon);
  for(const b of batch){const a=b.active,n=b.visibleCount;if(!n)continue;gl.bindVertexArray(a.vao);gl.uniform1i(u.uCachedMotion,motionProgram&&a.motionVao?1:0);gl.uniform1i(u.uSprite,a.sprite?1:0);gl.uniform1f(u.uSpecies,a.species);gl.drawElementsInstanced(gl.TRIANGLES,a.count,gl.UNSIGNED_SHORT,0,n);calls++;submitted+=n;submittedTriangles+=a.count/3*n;}
  gl.bindVertexArray(null);
  if(terrainLast){if(optics.terrain&&!meadowFailed){try{meadow??=createMeadow(gl,shader);groundTriangles=meadow.draw(cam,time,neon,exhibitLight)}catch(e){meadow?.dispose();meadow=null;meadowFailed=true}}}
  if(pollenAmount>0&&!pollenFailed){try{pollen??=createPollen(gl,shader);pollen.draw(cam,time,pollenAmount,optics.meadowWake||[0,0])}catch{pollen?.dispose();pollen=null;pollenFailed=true}}
  if(optical)finishPost(strength,contact,cam,neon,optics);if(queryActive){gl.endQuery(gpuTimer.TIME_ELAPSED_EXT);queryActive=false;}if(++drawCount===1||(gpuTimer&&drawCount%120===0)){const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error '+err);}return {cpuSubmitMs:performance.now()-cpuStart,gpuMs,cullScans,instanceUploads,motionInstances,motionEnabled:!!motionProgram,boardRebuilds:boards?.rebuilds??0,calls,triangles,instances,submitted,submittedTriangles,cpuCull,cullCacheReuse:cacheReuse,allocatedBuffers,bloom:!!optical&&strength>0,contact:!!optical&&contact>0,postCalls:optical?(strength>0?3:1):0,haloPixels:optical?post.bw*post.bh:0,pollen:!!pollen&&pollenAmount>0?180:0,groundTriangles,boardTriangles,boardsReady:!!boards,exhibitTextureReady:boardTriangles>0&&gallery>=0&&!!boards?.exhibitReady,boardsFailed};
 }
 function warmCases(){if(gl.isContextLost()||boardsFailed)return true;try{boards??=createBoardRenderer(gl,shader);return boards.warmOne();}catch{return true;}}
 function dispose(){if(queryActive){gl.endQuery(gpuTimer.TIME_ELAPSED_EXT);queryActive=false;}if(pendingQuery){gl.deleteQuery(pendingQuery);pendingQuery=null;}boards?.dispose();boards=null;meadow?.dispose();meadow=null;pollen?.dispose();pollen=null;freePost();if(opticalPrograms){gl.deleteProgram(opticalPrograms.blur);gl.deleteProgram(opticalPrograms.comp);gl.deleteVertexArray(opticalPrograms.vao);opticalPrograms=null}for(const [kind,obj] of resources){if(kind==='vao')gl.deleteVertexArray(obj);else gl.deleteBuffer(obj)}if(motionProgram)gl.deleteProgram(motionProgram);if(feedback)gl.deleteTransformFeedback(feedback);gl.deleteProgram(prog)}
 return {draw,dispose,warmCases};
}
