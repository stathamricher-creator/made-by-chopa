(() => {
 const root=document.documentElement;
 const mount=document.querySelector('#night-sky .lunar-disc');
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const short=matchMedia('(max-height: 535px)');
 if(!mount||root.dataset.navigation!=='continuous'||pref.matches||short.matches)return;
 const canvas=document.createElement('canvas');
 canvas.className='lunar-orb';
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,
   powerPreference:'low-power',depth:false,stencil:false,failIfMajorPerformanceCaveat:false});
 if(!gl)return;

 function shader(type,source){
   const out=gl.createShader(type);
   gl.shaderSource(out,source);gl.compileShader(out);
   return gl.getShaderParameter(out,gl.COMPILE_STATUS)?out:null;
 }
 const vert=shader(gl.VERTEX_SHADER,`
   attribute vec2 aPos;
   varying vec2 uv;
   void main(){uv=aPos;gl_Position=vec4(aPos,0.,1.);}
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
   uniform float uEdge;
   varying vec2 uv;
   const float PI=3.14159265;
   void main(){
     vec2 p=uv/.981;
     float r=length(p);
     if(r>1.+uEdge){gl_FragColor=vec4(0.);return;}
     float z=sqrt(max(.0,1.-dot(p,p)));
     vec3 n=normalize(vec3(p,z));
     float c=cos(uView.x),s=sin(uView.x);
     float k=cos(uView.y),m=sin(uView.y);
     mat3 yaw=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
     mat3 pitch=mat3(1.,0.,0., 0.,k,m, 0.,-m,k);
     mat3 view=yaw*pitch;
     mat3 back=mat3(vec3(view[0][0],view[1][0],view[2][0]),
                    vec3(view[0][1],view[1][1],view[2][1]),
                    vec3(view[0][2],view[1][2],view[2][2]));
     vec3 geo=view*n;
     vec2 lonLat=vec2(atan(geo.x,geo.z)/(2.*PI)+.5,.5-asin(clamp(geo.y,-1.,1.))/PI);
     vec3 tex=texture2D(uSurface,lonLat).rgb;
     vec3 east=normalize(vec3(geo.z,0.,-geo.x)+vec3(.00001,0.,0.));
     vec3 north=normalize(cross(geo,east));
     vec2 slope=(tex.rg-.5)*1.48;
     vec3 bump=back*normalize(geo-east*slope.x-north*slope.y);
     float incidence=dot(n,uSun);
     float lambert=max(0.,dot(bump,uSun));
     float penumbra=smoothstep(-.105,.075,incidence);
     float key=pow(lambert,.72)*penumbra;
     float grazing=1.-smoothstep(.10,.65,incidence);
     float basin=clamp((tex.b-.25)*1.73,.12,.95);
     vec3 deep=mix(vec3(.021,.033,.078),vec3(.060,.126,.305),smoothstep(-.61,.3,n.x+.34*n.y));
     vec3 earthshine=deep*(.52+basin*.86)+vec3(.020,.028,.065)*pow(z,.66)*(.65+.45*basin);
     vec3 cobalt=mix(vec3(.36,.58,.98),vec3(.71,.84,1.),smoothstep(.29,.99,key));
     float relief=1.-grazing*.18*smoothstep(.04,.31,length(slope))*(1.-lambert);
     vec3 light=key*cobalt*(.28+basin*.93)*relief;
     float rim=exp(-z*10.)*smoothstep(.20,.80,incidence);
     vec3 rimLight=rim*vec3(.074,.21,.38);
     float blueBounce=pow(max(0.,dot(n,normalize(vec3(-.25,-.85,.25)))),3.);
     vec3 color=earthshine+light+rimLight+blueBounce*vec3(.008,.025,.070);
     gl_FragColor=vec4(clamp(color,0.,1.),1.-smoothstep(1.-uEdge,1.+uEdge,r));
   }
 `);
 if(!vert||!frag)return;
 const program=gl.createProgram();
 gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
 const buffer=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.useProgram(program);
 const pos=gl.getAttribLocation(program,'aPos');
 gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const view=gl.getUniformLocation(program,'uView'),sun=gl.getUniformLocation(program,'uSun');
 const edge=gl.getUniformLocation(program,'uEdge');
 const texture=gl.createTexture();
 const photo=new Image();
 let ready=false,lost=false,frame=0,last=0;
 let tx=0,ty=0;
 const hero=document.querySelector('#home');
 function allowed(){
   return ready&&!lost&&!document.hidden&&!pref.matches&&!short.matches&&root.dataset.motion!=='paused'&&
     window.scrollY<Math.max(300,(hero?.offsetHeight||innerHeight)*.74)&&mount.getBoundingClientRect().width>0;
 }
 function draw(now){
   frame=0;
   if(!allowed())return;
   if(!last||now-last>=32){
     last=now;
     const w=canvas.getBoundingClientRect().width;
     const res=Math.min(480,Math.max(160,Math.round(w*Math.min(devicePixelRatio||1,3))));
     if(res!==canvas.width||res!==canvas.height){canvas.width=res;canvas.height=res;gl.viewport(0,0,res,res);}
     const d=Math.min(1,window.scrollY/Math.max(320,innerHeight));
     const clock=now*.001;
     gl.uniform2f(view,-.22+Math.sin(clock*.39)*.071+tx*.055+d*.24,.118+Math.sin(clock*.24)*.034+ty*.025);
     const x=.81+Math.sin(clock*.36)*.063,y=.43+Math.cos(clock*.27)*.11,z=.46;
     const l=Math.hypot(x,y,z);
     gl.uniform3f(sun,x/l,y/l,z/l);
     gl.uniform1f(edge,1.45/res);
     gl.drawArrays(gl.TRIANGLES,0,3);
     mount.dataset.lunarLive='true';
   }
   frame=requestAnimationFrame(draw);
 }
 function sync(){
   if(allowed()){
     if(!frame)frame=requestAnimationFrame(draw);
   } else{
     if(frame)cancelAnimationFrame(frame);
     frame=0;last=0;
     if(pref.matches||lost||root.dataset.motion==='paused')delete mount.dataset.lunarLive;
   }
 }
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
 window.addEventListener('pointermove',ev=>{
   if(ev.pointerType==='touch'||window.scrollY>innerHeight)return;
   tx=ev.clientX/Math.max(1,innerWidth)*2-1;
   ty=ev.clientY/Math.max(1,innerHeight)*2-1;
 },{passive:true});
 window.addEventListener('scroll',sync,{passive:true});
 window.addEventListener('resize',sync,{passive:true});
 document.addEventListener('visibilitychange',sync);
 pref.addEventListener?.('change',sync);
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-motion']});
 photo.onload=()=>{
   if(lost)return;
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,photo);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.uniform1i(gl.getUniformLocation(program,'uSurface'),0);
   if(gl.getError()!==gl.NO_ERROR)return;
   mount.append(canvas);ready=true;sync();
 };
 const start=()=>{photo.src=new URL('./assets/lunar-surface.jpg',import.meta.url).href;};
 if('requestIdleCallback' in window)window.requestIdleCallback(start,{timeout:1700});
 else setTimeout(start,350);
})();
