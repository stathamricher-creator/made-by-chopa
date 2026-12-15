// Field Lab: shared GLSL ES 3.00 shaders and instanced WebGL2 renderer.
import {VERTEX,FRAGMENT} from './field-shaders.mjs';
import {createPollen} from './pollen.mjs';
import {createMeadow} from './meadow.mjs';
import {meadowBoards} from './field-layout.mjs';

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
uniform sampler2D atlas;out vec4 outColor;
void main(){
 vec3 col;
 if(material<.5){col=texture(atlas,tex).rgb;}
 else if(material<1.5){vec3 n=normalize(cross(dFdx(world),dFdy(world)));col=vec3(.09,.20,.39)*(.65+.35*abs(n.y))+vec3(.09,.23,.44)*pow(abs(n.z),2.);}
 else if(material<2.5){col=vec3(.32,.68,.98);}
 else {col=vec3(.023,.055,.11);}
 col=mix(col,vec3(.018,.035,.085),1.-exp(-max(0.,depth-8.)*.018));
 outColor=vec4(col,1.);
}`;
// Cache decoded case sources across the first reveal and context restoration.
// Start only when approaching portfolio, not during the initial hero paint.
const caseSources=new Map();
const caseFiles=['account-desktop.jpg','account-mobile.jpg','nails-desktop.jpg','chopa-cover.jpg'];
function boardImage(file){
 if(!caseSources.has(file)){
  const img=new Image();img.decoding='async';
  const ready=new Promise(resolve=>{
   img.onload=()=>resolve(img);
   img.onerror=()=>{caseSources.delete(file);resolve(null)};
  });
  caseSources.set(file,ready);img.src=new URL('../preview/assets/cases/'+file,import.meta.url).href;
 }
 return caseSources.get(file);
}
export function warmBoardImages(){return Promise.all(caseFiles.map(boardImage))}
function makeBoardAtlas(onChange){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d');if(!g)throw Error('board texture unavailable');
 const names=[['01 / CASE 01','БУХ-ИННОВАЦИЯ','КОРПОРАТИВНЫЙ САЙТ'],['01 / CASE 02—03','ATELIER NOIR','MADE BY CHOPA'],['02 / SERVICES','УСЛУГИ','САЙТЫ / СЕРВИСЫ'],['02 / EXPERIENCE','3D И АНИМАЦИЯ','ИНТЕРАКТИВ'],['03 / PROCESS','ОТ ИДЕИ','К ДИЗАЙНУ'],['03 / DELIVERY','К РЕЛИЗУ','РАЗРАБОТКА / QA'],['04 / CONTACT','СВЯЗЬ','MADE BY CHOPA'],['04 / STUDIO','ПРОЕКТ','LET’S CREATE']];
 const previews=[
  {file:'account-desktop.jpg',x:22,y:145,w:212,h:135},
  {file:'account-mobile.jpg',x:80,y:295,w:96,h:207},
  {file:'nails-desktop.jpg',x:278,y:145,w:212,h:133},
  {file:'chopa-cover.jpg',x:278,y:323,w:212,h:116}
 ];
 // Real same-origin case captures. A failed image leaves an honest label, never a fabricated chart.
 function loadCase({file,x,y,w,h}){
  return boardImage(file).then(img=>{if(!img)return;g.save();g.fillStyle='#061020';g.fillRect(x,y,w,h);const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);const dw=img.naturalWidth*k,dh=img.naturalHeight*k;g.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.strokeStyle='#b4d7ff';g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1);g.restore();});
 }
 for(let i=0;i<8;i++){
  const ox=(i%4)*256,oy=Math.floor(i/4)*512;
  g.save();g.translate(ox,oy);g.beginPath();g.rect(0,0,256,512);g.clip();
  const grad=g.createLinearGradient(0,0,256,512);grad.addColorStop(0,'#1b3865');grad.addColorStop(.55,'#0c1a34');grad.addColorStop(1,'#060d20');
  g.fillStyle=grad;g.fillRect(0,0,256,512);
  g.strokeStyle='#7db6f9';g.lineWidth=2;g.strokeRect(5,5,246,502);
  g.strokeStyle='#a1ccff44';g.lineWidth=1;g.strokeRect(13,13,230,486);
  g.fillStyle='#b9daff';g.font='600 13px Arial';g.fillText(names[i][0],22,40,212);
  g.fillStyle='#f1f7ff';g.font='bold 30px Arial';g.fillText(names[i][1],22,86,212);
  g.fillStyle='#9fc8ff';g.font='600 13px Arial';g.fillText(names[i][2],22,114,212);
  g.strokeStyle='#75adff';g.lineWidth=2;
  if(i<2){
   g.fillStyle='#071223';g.fillRect(22,145,212,135);g.fillStyle='#b9daff';g.font='600 11px Arial';g.fillText('РЕАЛЬНЫЙ КАДР ПРОЕКТА',29,214,198);
   if(i===1){g.font='bold 19px Arial';g.fillStyle='#eff6ff';g.fillText('MADE BY CHOPA',22,309,212);g.fillStyle='#071223';g.fillRect(22,323,212,116);}
   else{g.fillStyle='#071223';g.fillRect(80,295,96,207);}
  }else if(i<4){
   const labels=i===2?['01  Сайт-визитка','02  Лендинг','03  Веб-сервис']:['04  3D и анимация','05  Своя идея','Стоимость по запросу'];
   for(let j=0;j<labels.length;j++){const y=165+j*76;g.strokeStyle='#89b9ff66';g.beginPath();g.moveTo(22,y+51);g.lineTo(234,y+51);g.stroke();g.fillStyle='#e3f0ff';g.font='bold 17px Arial';g.fillText(labels[j],22,y+25,212);}
  }else if(i<6){
   const labels=i===4?['01','Задача и идея','02','Дизайн']:['03','Разработка','04','Готовый проект'];
   for(let j=0;j<2;j++){const y=175+j*139;g.fillStyle='#8cc6ff';g.font='bold 43px Arial';g.fillText(labels[j*2],22,y+24);g.fillStyle='#eff6ff';g.font='bold 20px Arial';g.fillText(labels[j*2+1],22,y+58,212);g.strokeStyle='#82b9ff66';g.beginPath();g.moveTo(22,y+82);g.lineTo(234,y+82);g.stroke();}
  }else{
   g.beginPath();g.arc(128,250,77,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(65,250);g.lineTo(191,250);g.moveTo(128,187);g.lineTo(128,313);g.stroke();
  }
  g.strokeStyle='#a8d7ff';g.lineWidth=1.5;g.beginPath();g.arc(211,460,24,0,Math.PI*2);g.stroke();
  for(let k=0;k<6;k++){let a=k*Math.PI/3;g.beginPath();g.ellipse(211+Math.sin(a)*11,460+Math.cos(a)*11,5.5,10,-a,0,Math.PI*2);g.fillStyle='#347bff';g.fill();g.stroke();}
  g.fillStyle='#fff';g.beginPath();g.arc(211,460,3.8,0,Math.PI*2);g.fill();g.restore();
 }
 Promise.all(previews.map(loadCase)).then(onChange);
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
 const u=Object.fromEntries(['camera','optics','pitch','atlas'].map(k=>[k,gl.getUniformLocation(program,k)]));
 let key='',count=0;
 function build(chapter,rise){
  const vertices=[];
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
   box(-w,w,y,top,-.075,.075,1,true);
   const rim=.023;for(const x of [-w,w])box(x-rim,x+rim,y,top,-.093,-.061,2);
   for(const yy of [y,top])box(-w,w,yy-rim,yy+rim,-.093,-.061,2);
   // Bases stay planted; the rising plates uncover their support legs.
   if(b.rise>.045){
    const foot=b.ground-.09,stand=Math.max(foot+.08,y);
    box(-w*.8,w*.8,foot,foot+.09,-.26,.26,3);
    for(const x of [-w*.58,w*.58])box(x-.035,x+.035,foot,stand,-.045,.045,1);
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);count=vertices.length/6;
 }
 return {draw(cam,chapter,rise){
  if(!(rise>.003&&chapter>=1&&chapter<=4))return 0;
  const n=Math.round(chapter),q=Math.round(rise*1000)/1000,next=n+':'+q;
  if(next!==key){build(n,q);key=next;}
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(u.atlas,0);
  if(atlasDirty){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);atlasDirty=false}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}}
  gl.uniform3f(u.camera,cam.x,cam.y,cam.z);gl.uniform2f(u.optics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.pitch,cam.pitch);
  gl.drawArrays(gl.TRIANGLES,0,count);gl.bindVertexArray(null);return count/3;
 },dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteTexture(texture)}};
}

export function createRenderer(canvas,groups,meshFactory){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err)}return s}
 const v=shader(gl.VERTEX_SHADER,VERTEX),f=shader(gl.FRAGMENT_SHADER,FRAGMENT),prog=gl.createProgram();
 gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);const u=Object.fromEntries(['uCamera','uOptics','uPitch','uTime','uSprite','uSpecies','uLight','uTransmission','uOcclusion','uInteraction','uNeon','uRipple','uRipple2','uSceneFlow','uMeadowWake','uCull','uBotanical'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 const resources=[],batch=[];
 const cpuView=new Float64Array(9);
 function build(g,mesh,sprite){
  const vao=gl.createVertexArray();resources.push(['vao',vao]);gl.bindVertexArray(vao);
  const buffer=(target,data)=>{const b=gl.createBuffer();resources.push(['buffer',b]);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b};
  const attr=(loc,n,data)=>{buffer(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0)};
  attr(0,3,mesh.positions);attr(1,3,mesh.normals);attr(2,2,mesh.uvs);attr(3,1,Float32Array.from(mesh.materials));
  const instances=Float32Array.from(g.plants.flatMap(p=>[p.x,p.y,p.z,p.size,p.rotation,p.tilt,p.phase,p.age,p.color]));
  const instanceBuffer=buffer(gl.ARRAY_BUFFER,instances);
  for(const [loc,n,offset] of [[4,4,0],[5,4,16],[6,1,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);gl.vertexAttribDivisor(loc,1)}
  buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);gl.bindVertexArray(null);
  return {vao,count:mesh.indices.length,instances:g.plants.length,sprite,species:g.species,lod:g.lod,instanceBuffer,source:instances,packed:new Float32Array(instances.length),visible:new Uint8Array(g.plants.length),uploadedCount:g.plants.length,compacted:false};
 }
 const quad={positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array([0,0,-1,0,0,-1,0,0,-1,0,0,-1]),uvs:new Float32Array([0,0,1,0,1,1,0,1]),materials:new Uint8Array(4),indices:new Uint16Array([0,1,2,0,2,3])};
 for(const g of groups){if(!g.plants.length)continue;const sprite=build(g,quad,true);const detail=g.detail??(g.lod<2?(g.lod===0?2:0):-1);const mesh=detail>=0?build(g,meshFactory(g.species,detail),false):null;batch.push({sprite,mesh})}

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
 vec3 sampleLight(vec2 p){vec4 c=texture(source,p);float m=max(c.r,max(c.g,c.b));return extract?c.rgb*smoothstep(.46,.84,m):c.rgb;}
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
  float d=eyeDepth(p);if(d>30.)return 0.;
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
 function preparePost(w,h){
  if(postFailed||w*h>3200000||w>maxTextureSize||h>maxTextureSize)return false;
  if(post?.w===w&&post?.h===h)return true;
  freePost();post={w,h,bw:Math.max(1,Math.ceil(w/2)),bh:Math.max(1,Math.ceil(h/2)),targets:[]};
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
  if(strength>0){const radius=1.+1.45*neon;pass(post.a,post.scene,1.5*radius/post.w,0,true);pass(post.b,post.a,0,radius/post.bh,false)}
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
 function selectInstances(a,enabled){
  if(!enabled){
   if(a.compacted){gl.bindBuffer(gl.ARRAY_BUFFER,a.instanceBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.source);a.compacted=false;a.visible.fill(0);a.uploadedCount=a.instances;}
   return a.instances;
  }
  const [cx,cy,cz,cc,ss,ox,oy,mx,my]=cpuView,src=a.source,mask=a.visible;
  let count=0,changed=!a.compacted;
  for(let i=0,j=0;i<a.instances;i++,j+=9){
   const dx=src[j]-cx,dy=src[j+1]-cy,dz=src[j+2]-cz,z=dy*ss+dz*cc,y=dy*cc-dz*ss;
   const radius=6.15*src[j+3]+.025;
   const keep=z+radius>=.2&&z-radius<=120&&Math.abs(dx*ox)<=z+radius*mx&&Math.abs(y*oy)<=z+radius*my;
   const bit=keep?1:0;if(mask[i]!==bit){mask[i]=bit;changed=true;}count+=bit;
  }
  if(changed){
   let dst=0;
   for(let i=0,j=0;i<a.instances;i++,j+=9)if(mask[i]){for(let k=0;k<9;k++)a.packed[dst++]=src[j+k];}
   if(count){gl.bindBuffer(gl.ARRAY_BUFFER,a.instanceBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.packed,0,count*9);}
   a.compacted=true;a.uploadedCount=count;
  }
  return count;
 }
 function draw(cam,time,mode,optics={}){
  if(gl.isContextLost())throw Error('context lost');
  const strength=Math.max(0,Math.min(.65,optics.bloom??.48));
  const neon=Math.max(0,Math.min(1,optics.neon??.64));
  const contact=mode==='hybrid'?Math.max(0,Math.min(1,optics.contact??.62)):0;
  const optical=(mode==='hybrid'||(mode==='near'&&optics.adaptiveGlow===true))&&(strength>0||contact>0)&&preparePost(canvas.width,canvas.height);
  const pollenAmount=Math.max(0,Math.min(1,optics.pollen??0));
  gl.bindFramebuffer(gl.FRAMEBUFFER,optical?post.scene.fbo:null);
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let groundTriangles=0;
  if(optics.terrain&&!meadowFailed){try{meadow??=createMeadow(gl,shader);groundTriangles=meadow.draw(cam,time,neon)}catch(e){meadow?.dispose();meadow=null;meadowFailed=true}}
  let boardTriangles=0;
  if(optics.boards?.rise>.003&&!boardsFailed){try{boards??=createBoardRenderer(gl,shader);boardTriangles=boards.draw(cam,optics.boards.chapter,optics.boards.rise)}catch(e){boards?.dispose();boards=null;boardsFailed=true}}
  gl.useProgram(prog);gl.uniform3f(u.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(u.uOptics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.uPitch,cam.pitch);gl.uniform1f(u.uTime,time);gl.uniform1i(u.uCull,optics.cull===true?1:0);gl.uniform3f(u.uInteraction,...(optics.interaction||[0,0,0]));gl.uniform4f(u.uRipple,...(optics.ripple||[0,0,0,0]));gl.uniform4f(u.uRipple2,...(optics.ripple2||[0,0,0,0]));gl.uniform3f(u.uSceneFlow,...(optics.sceneFlow||[0,0,1]));gl.uniform2f(u.uMeadowWake,...(optics.meadowWake||[0,0]));gl.uniform1i(u.uBotanical,optics.botanical===true?1:0);
  const light=optics.light||[-.43,.79,-.44];gl.uniform3f(u.uLight,...light);gl.uniform1f(u.uTransmission,optics.transmission??1);gl.uniform1f(u.uOcclusion,optics.occlusion??1);gl.uniform1f(u.uNeon,neon);
  const cpuCull=optics.cpuCull===true&&optics.cull===true;
  if(cpuCull){const ox=cam.f/cam.aspect,oy=cam.f;cpuView.set([cam.x,cam.y,cam.z,Math.cos(cam.pitch),Math.sin(cam.pitch),ox,oy,Math.sqrt(1+ox*ox),Math.sqrt(1+oy*oy)]);}
  let calls=0,triangles=0,instances=0,submitted=0,submittedTriangles=0;
  for(const b of batch){const a=(mode==='hybrid'||(mode==='near'&&b.mesh?.lod===0))&&b.mesh?b.mesh:b.sprite;const n=selectInstances(a,cpuCull);instances+=a.instances;triangles+=a.count/3*a.instances;if(!n)continue;gl.bindVertexArray(a.vao);gl.uniform1i(u.uSprite,a.sprite?1:0);gl.uniform1f(u.uSpecies,a.species);gl.drawElementsInstanced(gl.TRIANGLES,a.count,gl.UNSIGNED_SHORT,0,n);calls++;submitted+=n;submittedTriangles+=a.count/3*n;}
  gl.bindVertexArray(null);
  if(pollenAmount>0&&!pollenFailed){try{pollen??=createPollen(gl,shader);pollen.draw(cam,time,pollenAmount,optics.meadowWake||[0,0])}catch{pollen?.dispose();pollen=null;pollenFailed=true}}
  if(optical)finishPost(strength,contact,cam,neon,optics);if(++drawCount===1||drawCount%120===0){const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error '+err);}return {calls,triangles,instances,submitted,submittedTriangles,cpuCull,bloom:!!optical&&strength>0,contact:!!optical&&contact>0,postCalls:optical?(strength>0?3:1):0,pollen:!!pollen&&pollenAmount>0?180:0,groundTriangles,boardTriangles,boardsReady:!!boards,boardsFailed};
 }
 function dispose(){boards?.dispose();boards=null;meadow?.dispose();meadow=null;pollen?.dispose();pollen=null;freePost();if(opticalPrograms){gl.deleteProgram(opticalPrograms.blur);gl.deleteProgram(opticalPrograms.comp);gl.deleteVertexArray(opticalPrograms.vao);opticalPrograms=null}for(const [kind,obj] of resources){if(kind==='vao')gl.deleteVertexArray(obj);else gl.deleteBuffer(obj)}gl.deleteProgram(prog)}
 return {draw,dispose};
}
