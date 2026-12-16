(() => {
 const root=document.documentElement;
 const mount=document.querySelector('#night-sky .lunar-disc');
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const short=matchMedia('(max-height: 535px)');
 if(!mount||root.dataset.navigation!=='continuous'||pref.matches||short.matches)return;
 const canvas=document.createElement('canvas');
 canvas.className='lunar-orb';
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,
   powerPreference:'low-power',depth:true,stencil:false,failIfMajorPerformanceCaveat:false});
 if(!gl)return;

 function shader(type,source){
   const out=gl.createShader(type);
   gl.shaderSource(out,source);gl.compileShader(out);
   return gl.getShaderParameter(out,gl.COMPILE_STATUS)?out:null;
 }
 const vert=shader(gl.VERTEX_SHADER,`
   attribute vec3 aPos;
   uniform vec2 uView;
   varying vec3 vSurface;
   varying vec3 vPosition;
   varying vec3 vNormal;
   void main(){
     float c=cos(uView.x),s=sin(uView.x);
     float k=cos(uView.y),m=sin(uView.y);
     mat3 yaw=mat3(c,0.,s, 0.,1.,0., -s,0.,c);
     mat3 pitch=mat3(1.,0.,0., 0.,k,-m, 0.,m,k);
     mat3 model=pitch*yaw;
     vec3 q=model*aPos;
     vSurface=aPos;
     vPosition=q;
     vNormal=normalize(q);
     gl_Position=vec4(q.xy*.94,-q.z*.6,1.);
   }
 `);
 const frag=shader(gl.FRAGMENT_SHADER,`
   #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
   #else
    precision mediump float;
   #endif
   uniform sampler2D uSurface;
   uniform vec2 uView;
   uniform vec3 uSun;
   varying vec3 vSurface;
   varying vec3 vPosition;
   varying vec3 vNormal;
   const float PI=3.14159265;
   void main(){
     vec3 geo=normalize(vSurface);
     vec3 n=normalize(vNormal);
     float z=max(0.,n.z);
     float c=cos(uView.x),s=sin(uView.x);
     float k=cos(uView.y),m=sin(uView.y);
     mat3 yaw=mat3(c,0.,s, 0.,1.,0., -s,0.,c);
     mat3 pitch=mat3(1.,0.,0., 0.,k,-m, 0.,m,k);
     mat3 model=pitch*yaw;
     vec2 lonLat=vec2(atan(geo.x,geo.z)/(2.*PI)+.5,.5-asin(clamp(geo.y,-1.,1.))/PI);
     vec3 tex=texture2D(uSurface,lonLat).rgb;
     vec3 east=normalize(vec3(geo.z,0.,-geo.x)+vec3(.00001,0.,0.));
     vec3 north=normalize(cross(geo,east));
     vec2 slope=(tex.rg-.5)*1.48;
     vec3 bump=model*normalize(geo-east*slope.x-north*slope.y);
     float incidence=dot(n,uSun);
     float lambert=max(0.,dot(bump,uSun));
     float penumbra=smoothstep(-.105,.075,incidence);
     float key=pow(lambert,.72)*penumbra;
     float grazing=1.-smoothstep(.10,.65,incidence);
     float basin=clamp((tex.b-.25)*1.73,.12,.95);
     vec3 deep=mix(vec3(.021,.033,.078),vec3(.060,.126,.305),smoothstep(-.61,.3,n.x+.34*n.y));
     vec3 earthshine=deep*(.62+basin*.80)+vec3(.033,.050,.100)*pow(z,.66)*(.62+.52*basin);
     vec3 cobalt=mix(vec3(.29,.48,.88),vec3(.66,.83,1.),smoothstep(.29,.99,key));
     float relief=1.-grazing*.18*smoothstep(.04,.31,length(slope))*(1.-lambert);
     vec3 light=key*cobalt*(.28+basin*.93)*relief;
     float rim=exp(-z*10.)*smoothstep(.20,.80,incidence);
     vec3 rimLight=rim*vec3(.074,.21,.38);
     float blueBounce=pow(max(0.,dot(n,normalize(vec3(-.25,-.85,.25)))),3.);
     // Broad, uneven reflections tighten where illuminated crater rims face
     // the viewer. Dark floors do not take a highlight.
     vec3 halfway=normalize(uSun+vec3(0.,0.,1.));
     float litRidge=smoothstep(.025,.185,lambert-max(incidence,0.));
     float scattered=pow(max(0.,dot(bump,halfway)),21.)*key;
     float ridgeLit=litRidge*penumbra*smoothstep(.12,.58,lambert);
     vec3 gleam=vec3(.41,.65,.94)*(scattered*.095+ridgeLit*.17);
     vec3 color=earthshine+light+rimLight+gleam+blueBounce*vec3(.008,.025,.070);
     gl_FragColor=vec4(clamp(color,0.,1.),smoothstep(0.,.055,z));
   }
 `);
 if(!vert||!frag)return;
 const program=gl.createProgram();
 gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
 const buffer=gl.createBuffer(),elements=gl.createBuffer();
 const pos=gl.getAttribLocation(program,'aPos');
 const view=gl.getUniformLocation(program,'uView'),sun=gl.getUniformLocation(program,'uSun');
 let elementCount=0;
 function setMesh(payload){
   const w=384,h=164,row=w+1,num=(h+1)*row;
   if(payload.byteLength!==num*2)throw new Error('Invalid lunar elevation grid');
   const heights=new DataView(payload);
   const verts=new Float32Array(num*3),ids=new Uint16Array(w*h*6);
   for(let j=0;j<=h;j++){
     const lat=Math.PI*(.5-j/h),cl=Math.cos(lat),sl=Math.sin(lat);
     for(let i=0;i<=w;i++){
       const at=j*row+i,lng=Math.PI*(i/w*2-1);
       const rad=1+3.45*heights.getInt16(at*2,true)/1737400;
       verts[at*3]=rad*cl*Math.sin(lng);verts[at*3+1]=rad*sl;verts[at*3+2]=rad*cl*Math.cos(lng);
     }
   }
   for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++){
     const a=j*row+i,b=a+1,c=a+row,d=c+1;
     ids[k++]=a;ids[k++]=c;ids[k++]=b;ids[k++]=b;ids[k++]=c;ids[k++]=d;
   }
   gl.useProgram(program);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
   gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
   elementCount=ids.length;
 }
 const texture=gl.createTexture();
 const photo=new Image();
 let ready=false,lost=false,frame=0,last=0;
 let tx=0,ty=0,px=0,py=0,progress=0,clock=0,scroll=window.scrollY,heroH=innerHeight,viewH=innerHeight,diameter=0;
 const hero=document.querySelector('#home');
 function measure(){
   viewH=innerHeight;
   heroH=hero?.offsetHeight||viewH;
   diameter=mount.getBoundingClientRect().width;
   if(ready&&diameter>0){
     const display=canvas.getBoundingClientRect().width;
     const res=Math.min(520,Math.max(164,Math.round(display*Math.min(devicePixelRatio||1,3))));
     if(res!==canvas.width||res!==canvas.height){
       canvas.width=res;canvas.height=res;gl.viewport(0,0,res,res);
     }
   }
 }
 function allowed(){
   return ready&&!lost&&!document.hidden&&!pref.matches&&!short.matches&&root.dataset.motion!=='paused'&&
     scroll<Math.max(300,heroH*.74)&&diameter>0;
 }
 function draw(now){
   frame=0;if(!allowed())return;
   const dt=last?Math.min(.045,(now-last)/1000):1/60;
   last=now;clock+=dt;
   const damp=1-Math.exp(-dt*9.2);
   const target=Math.min(1,scroll/Math.max(320,viewH));
   px+=(tx-px)*damp;py+=(ty-py)*damp;progress+=(target-progress)*damp;
   const d=Math.min(1,progress*1.72);
   const approach=d*d*(3-2*d);
   const driftX=Math.sin(clock*.34)*2.1-approach*18;
   const driftY=Math.cos(clock*.26)*1.3-approach*15;
   mount.style.setProperty('--lunar-drift',`translate(${driftX.toFixed(2)}px,${driftY.toFixed(2)}px)`);
   gl.uniform2f(view,-.24+Math.sin(clock*.39)*.081+px*.081+approach*.46,.118+Math.sin(clock*.24)*.042+py*.038-approach*.12);
   const x=.81+Math.sin(clock*.36)*.063,y=.43+Math.cos(clock*.27)*.11,z=.46;
   const l=Math.hypot(x,y,z);
   gl.uniform3f(sun,x/l,y/l,z/l);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.drawElements(gl.TRIANGLES,elementCount,gl.UNSIGNED_SHORT,0);
   if(mount.dataset.lunarLive!=='true')mount.dataset.lunarLive='true';
   frame=requestAnimationFrame(draw);
 }
 function sync(){
   if(allowed()){
     if(!frame)frame=requestAnimationFrame(draw);
   } else{
     if(frame)cancelAnimationFrame(frame);
     frame=0;last=0;
     if(pref.matches||lost||root.dataset.motion==='paused'){
       delete mount.dataset.lunarLive;mount.style.removeProperty('--lunar-drift');
     }
   }
 }
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
 window.addEventListener('pointermove',ev=>{
   if(ev.pointerType==='touch'||window.scrollY>innerHeight)return;
   tx=ev.clientX/Math.max(1,innerWidth)*2-1;
   ty=ev.clientY/Math.max(1,innerHeight)*2-1;
 },{passive:true});
 window.addEventListener('scroll',()=>{scroll=window.scrollY;sync();},{passive:true});
 window.addEventListener('resize',()=>{measure();sync();},{passive:true});
 if('ResizeObserver' in window){const ro=new ResizeObserver(()=>{measure();sync();});ro.observe(mount);if(hero)ro.observe(hero);}
 document.addEventListener('visibilitychange',sync);
 pref.addEventListener?.('change',sync);
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-motion']});
 const source=()=>new Promise((resolve,reject)=>{
   photo.onload=()=>resolve(photo);photo.onerror=reject;
   photo.src=new URL('./assets/lunar-surface-hd.jpg',import.meta.url).href;
 });
 const start=async()=>{
   try{
     const [im,mesh]=await Promise.all([source(),fetch(new URL('./assets/lunar-mesh-hd.bin',import.meta.url)).then(r=>{
       if(!r.ok)throw Error('Missing lunar geometry');
       return r.arrayBuffer();
     })]);
     if(lost||pref.matches)return;
     setMesh(mesh);
     gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     gl.generateMipmap(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     gl.uniform1i(gl.getUniformLocation(program,'uSurface'),0);
     if(gl.getError()!==gl.NO_ERROR)return;
     mount.append(canvas);ready=true;measure();sync();
   }catch{/* The static image remains visible. */}
 };
 if('requestIdleCallback' in window)window.requestIdleCallback(start,{timeout:1700});
 else setTimeout(start,350);
})();
