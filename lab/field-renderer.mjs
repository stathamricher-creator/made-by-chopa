// Experimental WebGL2 renderer. True meshes for LOD0/1, depth-tested procedural quads for LOD2.
const VERTEX="#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aPosition;\nlayout(location=1) in vec3 aNormal;\nlayout(location=2) in vec2 aUV;\nlayout(location=3) in float aMaterial;\nlayout(location=4) in vec4 aOrigin;\nlayout(location=5) in vec4 aPose;\nlayout(location=6) in float aColor;\nuniform vec3 uCamera;\nuniform vec2 uOptics;\nuniform float uPitch,uTime;\nuniform bool uSprite;\nout vec3 vNormal;out vec2 vUV;out float vDepth,vType,vColor,vAge;\nmat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}\nvoid main(){\n vec3 p=aPosition,n=aNormal;float w=sin(uTime*.75+aPose.z+aOrigin.x*.16)*.085;\n if(uSprite){p.xy*=vec2(1.0,1.35);p.y+=.60;p.z=0.;}\n else {p.y*=aPose.w;p.xy=rot(aPose.y)*p.xy;n.xy=rot(aPose.y)*n.xy;p.xz=rot(aPose.x)*p.xz;n.xz=rot(aPose.x)*n.xz;}\n p.x+=w*max(0.,p.y)*max(0.,p.y);\n vec3 d=aOrigin.xyz+p*aOrigin.w-uCamera;\n float c=cos(uPitch),s=sin(uPitch),y=d.y*c-d.z*s,z=d.y*s+d.z*c;\n float near=.2,far=120.;\n gl_Position=vec4(d.x*uOptics.x,y*uOptics.y,((far+near)/(far-near))*z-2.*far*near/(far-near),z);\n vUV=aUV;vNormal=normalize(n);vDepth=z;vType=aMaterial;vColor=aColor;vAge=aPose.w;\n}";
const FRAGMENT="#version 300 es\nprecision highp float;\nin vec3 vNormal;in vec2 vUV;in float vDepth,vType,vColor,vAge;\nuniform bool uSprite;uniform float uSpecies;\nout vec4 outColor;\nvec3 tint(float c){if(c<.5)return vec3(.99,.97,.94);if(c<1.5)return vec3(.87,.81,.98);if(c<2.5)return vec3(.76,.93,.91);return vec3(.96,.80,.87);}\nvoid main(){\n vec3 color=tint(vColor);float depthFog=smoothstep(8.,92.,vDepth);\n if(uSprite){\n vec2 p=(vUV-vec2(.5,.67))*vec2(2.,2.7);float a=atan(p.y,p.x),r=length(p);\n float count=5.+mod(uSpecies,4.);float petal=.36+.43*pow(abs(cos(a*count*.5)),2.0);\n float flower=1.-smoothstep(petal-.035,petal+.015,r);\n float stem=(1.-smoothstep(.017,.041,abs(vUV.x-.5)))*step(.05,vUV.y)*step(vUV.y,.67);\n vec2 l=(vUV-vec2(.40,.30))*vec2(9.,14.);vec2 l2=(vUV-vec2(.62,.42))*vec2(9.,14.);\n float leaf=max(1.-smoothstep(.75,1.,length(l)),1.-smoothstep(.75,1.,length(l2)));\n float alpha=max(flower,max(stem,leaf*.8));if(alpha<.22)discard;\n vec3 greens=vec3(.11,.23,.17);color=mix(greens,color*(.76+.24*clamp(r,0.,1.)),flower);\n if(r<.13)color=vec3(.73,.65,.40);\n }else{\n vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;\n vec3 light=normalize(vec3(-.4,.85,-.35));float diff=max(dot(n,light),0.);float wrap=max(dot(-n,light),0.);\n if(vType<.5){float vein=.96+.04*cos((vUV.y-.5)*18.);color*=vein*(.43+.48*diff+.20*wrap);color*=.84+.16*smoothstep(0.,.75,vUV.x);}\n else if(vType<2.5){color=(vType<1.5?vec3(.07,.18,.12):vec3(.13,.27,.19))*(.48+.65*diff);}\n else{color=vec3(.74,.62,.35)*(.44+.60*diff);}\n }\n color=mix(color,vec3(.025,.027,.049),depthFog*.76);outColor=vec4(color,1.);\n}";
export function createRenderer(canvas,groups,meshFactory){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err)}return s}
 const v=shader(gl.VERTEX_SHADER,VERTEX),f=shader(gl.FRAGMENT_SHADER,FRAGMENT),prog=gl.createProgram();
 gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);const u=Object.fromEntries(['uCamera','uOptics','uPitch','uTime','uSprite','uSpecies'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 const resources=[],batch=[];
 function build(g,mesh,sprite){
  const vao=gl.createVertexArray();resources.push(['vao',vao]);gl.bindVertexArray(vao);
  const buffer=(target,data)=>{const b=gl.createBuffer();resources.push(['buffer',b]);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b};
  const attr=(loc,n,data)=>{buffer(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0)};
  attr(0,3,mesh.positions);attr(1,3,mesh.normals);attr(2,2,mesh.uvs);attr(3,1,Float32Array.from(mesh.materials));
  const instances=Float32Array.from(g.plants.flatMap(p=>[p.x,p.y,p.z,p.size,p.rotation,p.tilt,p.phase,p.age,p.color]));
  buffer(gl.ARRAY_BUFFER,instances);
  for(const [loc,n,offset] of [[4,4,0],[5,4,16],[6,1,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);gl.vertexAttribDivisor(loc,1)}
  buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);gl.bindVertexArray(null);
  return {vao,count:mesh.indices.length,instances:g.plants.length,sprite,species:g.species,lod:g.lod};
 }
 const quad={positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array([0,0,-1,0,0,-1,0,0,-1,0,0,-1]),uvs:new Float32Array([0,0,1,0,1,1,0,1]),materials:new Uint8Array(4),indices:new Uint16Array([0,1,2,0,2,3])};
 for(const g of groups){if(!g.plants.length)continue;const sprite=build(g,quad,true);const mesh=g.lod<2?build(g,meshFactory(g.species,g.lod===0?2:1),false):null;batch.push({sprite,mesh})}
 function draw(cam,time,mode){
  if(gl.isContextLost())throw Error('context lost');
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);gl.uniform3f(u.uCamera,cam.x,cam.y,cam.z);gl.uniform2f(u.uOptics,cam.f/cam.aspect,cam.f);gl.uniform1f(u.uPitch,cam.pitch);gl.uniform1f(u.uTime,time);
  let calls=0,triangles=0,instances=0;
  for(const b of batch){const a=mode==='hybrid'&&b.mesh?b.mesh:b.sprite;gl.bindVertexArray(a.vao);gl.uniform1i(u.uSprite,a.sprite?1:0);gl.uniform1f(u.uSpecies,a.species);gl.drawElementsInstanced(gl.TRIANGLES,a.count,gl.UNSIGNED_SHORT,0,a.instances);calls++;triangles+=a.count/3*a.instances;instances+=a.instances}
  gl.bindVertexArray(null);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error '+err);return {calls,triangles,instances};
 }
 function dispose(){for(const [kind,obj] of resources){if(kind==='vao')gl.deleteVertexArray(obj);else gl.deleteBuffer(obj)}gl.deleteProgram(prog)}
 return {draw,dispose};
}
