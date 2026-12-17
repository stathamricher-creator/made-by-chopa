import {installationMesh,FLOATS_PER_VERTEX} from './installation-mesh.mjs?v=0920';
import {INSTALLATION_VERTEX,INSTALLATION_FRAGMENT} from './installation-shaders.mjs';
import {project,exhibitEase,meadowExhibit,galleryArt} from './field-layout.mjs?v=0910';

const CAPTURES=[
  ['account-desktop.jpg','account-mobile.jpg'],
  ['nails-desktop.jpg','nails-mobile.jpg'],
  ['chopa-genesis-desktop.jpg','chopa-genesis-mobile.jpg']
];
// Rest pose in radians, world radius, turning speed.
const POSES=[
  [-.17,.23,.09,1.31,.41],[-.28,.19,-.09,1.22,.41],
  [.43,-.58,-.045,1.23,.38],[.22,.13,-.41,1.39,.49],
  [-.18,-.17,.23,1.26,.42],[-.20,.31,-.27,1.35,.46],
  [-.19,-.25,.04,1.35,.34],[-.49,-.61,-.12,1.25,.37],
  [.21,.27,-.11,1.39,.48]
];
function rotate(out,x,y,z){
  const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
  out[0]=e*c;out[1]=f*c;out[2]=-d;
  out[3]=e*d*b-f*a;out[4]=f*d*b+e*a;out[5]=c*b;
  out[6]=e*d*a+f*b;out[7]=f*d*a-e*b;out[8]=a*c;
  return out;
}

// Position objects in the valley. Portrait reserves the lower third for the
// native caption. Landscape places the sculpture beside the reading column.
export function installationPose(cam,id,rise,time,basis=new Float32Array(9)){
  const b=meadowExhibit(id,rise),opening=exhibitEase(rise),away=1-opening;
  const center=b.bottom+b.height*.5;
  const height=cam.cssHeight??cam.height;
  if(id<3){
    rotate(basis,-.024*away,b.yaw*.82,(id===1?-1:1)*.067*away);
    const compact=cam.aspect<1.3;
    const edge=height<520&&cam.aspect>1.3;
    return {x:b.x+.046*(id===1?-1:1),y:center-(edge?.20:0),z:b.z,
      size:(compact?.866:edge?.87:.944)*opening,opening,basis};
  }
  const [x,y,z,scale,speed]=POSES[id-3];
  const phase=time*speed+id*1.35;
  const wide=cam.aspect>1.15;
  const narrow=Math.min(1,Math.max(0,(.86-cam.aspect)/.40));
  const short=wide&&height<520;
  const size=scale*(wide?(short?.82:.939):.88+.53*narrow)*opening;
  const lateral=wide?Math.min(2.42,.90*cam.aspect):0;
  const sign=id%2?-1:1;
  rotate(basis,x+.092*Math.cos(phase*.74)+away*.45,
    y+Math.sin(phase)*(id===11?.36:.19)+sign*away*1.16,
    z+.065*Math.sin(phase*.87)+.28*away*sign);
  return {x:b.x+lateral*opening,y:center+(wide?(short?-.66:-.45):-.11+1.12*narrow)*opening+.066*Math.sin(phase)-.74*away,
    z:b.z-.27*opening,size,opening,basis};
}

export function createInstallationRenderer(gl,compile){
  const program=gl.createProgram();
  let vs,fs;
  try{
    vs=compile(gl.VERTEX_SHADER,INSTALLATION_VERTEX);
    fs=compile(gl.FRAGMENT_SHADER,INSTALLATION_FRAGMENT);
    gl.attachShader(program,vs);gl.attachShader(program,fs);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  }catch(error){gl.deleteProgram(program);throw error}
  finally{if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs)}
  const uniforms=['camera','projection','basis','anchor','size','opening','clock','piece','accent','wideImage','tallImage','ready'];
  const u=Object.fromEntries(uniforms.map(k=>[k,gl.getUniformLocation(program,k)]));
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
  const strength=anisotropy?Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0;
  const cube=new Float32Array(9),meshes=new Map();
  let ready=false,screenPoints=null;
  // Only fully raised screens are clickable, so there is no departure rotation.
  const points=[new Float32Array(8),new Float32Array(8)];
  function projectScreens(cam,pose,planes){
    for(let i=0;i<2;i++)for(let j=0;j<4;j++){
      const [x,y,z]=planes[i][j],m=pose.basis;
      const p=project(cam,pose.x+pose.size*(m[0]*x+m[3]*y+m[6]*z),
        pose.y+pose.size*(m[1]*x+m[4]*y+m[7]*z),
        pose.z+pose.size*(m[2]*x+m[5]*y+m[8]*z));
      if(!p)return null;
      points[i][2*j]=p[0]/cam.width;points[i][2*j+1]=p[1]/cam.height;
    }
    return points;
  }
  gl.useProgram(program);
  gl.uniform1i(u.wideImage,0);
  gl.uniform1i(u.tallImage,1);
  function texture(pixel){
    const t=gl.createTexture();
    if(!t)throw Error('Exhibit texture allocation failed');
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    try{
      if(!pixel){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,8,15,255]));
      }else{
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,strength);
      }
    }catch(error){gl.deleteTexture(t);throw error}
    finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
    return t;
  }
  const blank=texture(null);
  // The hero only warms the first pair. Studio sculptures have no screens.
  // Other pairs retain the original pixels and upload when their case is shown.
  const screens=new Map();
  const prefetch=!globalThis.navigator?.connection?.saveData;
  function requestScreens(id,priority='low'){
    if(!CAPTURES[id])return null;
    if(!screens.has(id)){
      const pair=CAPTURES[id].map(name=>{
        const image=new Image(),record={image,texture:null,failed:false};
        image.decoding='async';
        image.fetchPriority=priority;
        image.onerror=()=>{record.failed=true};
        image.src=new URL('../preview/assets/cases/'+name,import.meta.url).href;
        return record;
      });
      screens.set(id,pair);
    }
    return screens.get(id);
  }
  function upload(item){
    if(item.texture||!item.image.complete||!item.image.naturalWidth)return;
    item.texture=texture(item.image);
    item.image=null;
  }
  function geometry(id){
    if(meshes.has(id))return meshes.get(id);
    const data=installationMesh(id),vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    for(const [loc,dim,off] of [[0,3,0],[1,3,3],[2,2,6],[3,1,8],[4,1,9]]){
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,dim,gl.FLOAT,false,FLOATS_PER_VERTEX*4,off*4);
    }
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    const mesh={vao,vb,ib,count:data.indices.length,planes:data.planes};
    meshes.set(id,mesh);
    return mesh;
  }
  // Still build one object at a time in idle slots. Preparing the shapes
  // does not require the other case images or their GPU textures.
  function warmOne(screenLimit=CAPTURES.length){
    for(let i=0;i<12;i++){
      if(!meshes.has(i)){geometry(i);return false}
      if(i<screenLimit&&i<CAPTURES.length)for(const item of requestScreens(i)){
        if(!item.texture&&!item.failed){upload(item);return false}
      }
    }
    return true;
  }
  function draw(cam,id,rise,time){
    const obj=geometry(id),pose=installationPose(cam,id,rise,time,cube);
    const images=requestScreens(id,'auto');
    if(images)for(const item of images){
      if(item.failed)throw Error('Case image missing');
      if(item.image?.fetchPriority==='low')item.image.fetchPriority='auto';
      upload(item);
    }
    ready=!images||images.every(x=>x.texture);
    screenPoints=ready&&obj.planes&&rise>=.999?projectScreens(cam,pose,obj.planes):null;
    // Wait until this case is actually visible before starting its successor.
    if(prefetch&&images&&ready&&rise>.48)requestScreens(id+1);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,images?.[1].texture||blank);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,images?.[0].texture||blank);
    gl.uniform1i(u.ready,ready?1:0);
    gl.uniform3f(u.camera,cam.x,cam.y,cam.z);
    gl.uniform4f(u.projection,cam.f/cam.aspect,cam.f,Math.cos(cam.pitch),Math.sin(cam.pitch));
    gl.uniformMatrix3fv(u.basis,false,cube);
    gl.uniform3f(u.anchor,pose.x,pose.y,pose.z);
    gl.uniform1f(u.size,pose.size);gl.uniform1f(u.opening,pose.opening);
    gl.uniform1i(u.piece,id);gl.uniform1f(u.clock,time);
    gl.uniform3fv(u.accent,galleryArt(id).accent);
    gl.bindVertexArray(obj.vao);
    gl.drawElements(gl.TRIANGLES,obj.count,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
    return obj.count/3;
  }
  function dispose(){
    gl.deleteProgram(program);
    gl.deleteTexture(blank);
    for(const pair of screens.values())for(const item of pair){
      if(item.texture)gl.deleteTexture(item.texture);
      if(item.image)item.image.onerror=null;
    }
    for(const {vao,ib,vb} of meshes.values()){
      gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib);
    }
    screens.clear();meshes.clear();
  }
  return {draw,dispose,warmOne,get screenPoints(){return screenPoints},get ready(){return ready},get builds(){return meshes.size}};
}
