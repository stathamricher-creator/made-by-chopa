// Indexed parametric flowers, one shared geometry per species and detail tier.
// A plant is transformed by the field shader. Petals, pistil and stamens share
// one crown pivot. Continuous cross-sections use averaged normals at their seam.
const TAU=Math.PI*2;
const PROFILES=[
 // count, length, width, curl, cup, blade, taper, notch, lip, inner scale
 [5,.39,.15,.15,.19,.68, .06,.015, .048,.59],
 [6,.41,.13,.115,.14,.50,.17,.036, .028,0],
 [5,.43,.107,.18,.215,.82,.055,.009,-.018,.70],
 [7,.36,.107,.17,.165,.67,.085,.014, .046,.68],
 [6,.40,.149,.12,.13,.45,.16,.034, .031,0],
 [8,.37,.082,.19,.19,.88,-.08,.006,-.025,.64]
];
export function createFlowerMesh(species=0,detail=2){
 if(!Number.isInteger(species)||species<0||species>5)throw new RangeError("species 0..5");
 if(!Number.isInteger(detail)||detail<0||detail>3)throw new RangeError("detail 0..3");
 const [petals,length,width,curl,cup,blade,taper,notch,lip,innerScale]=PROFILES[species];
 const pos=[],uv=[],mat=[],ind=[],seams=[];
 const h=.96+.035*Math.sin(species*2.7),bend=.09*Math.sin(species*1.3+.5);
 const surface=(nu,nv,material,fn,flip=false,closed=false,from=0,to=1)=>{
  const start=pos.length/3;
  for(let i=0;i<=nu;i++){
   const first=start+i*(nv+1),t=i/nu;
   // More longitudinal samples where the edge is turning fastest.
   const u=material===0&&nu>4?.5-.5*Math.cos(Math.PI*t):t;
   if(closed)seams.push(first,first+nv);
   for(let j=0;j<=nv;j++){
    const v=j/nv,p=fn(u,v);pos.push(p[0],p[1],p[2]);uv.push(from+(to-from)*u,v);mat.push(material);
   }
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const a=start+i*(nv+1)+j,b=a+nv+1,c=b+1,d=a+1;
   if(flip)ind.push(a,c,b,a,d,c);else ind.push(a,b,c,a,c,d);
  }
 };
 const stemCenter=t=>[bend*t*t,h*t,.035*Math.sin(t*Math.PI)*Math.sin(species+1)];
 // Tube segments are almost entirely hidden below the canopy. Use the
 // vertices saved here for the lobes and the tips around the pistil.
 surface([2,4,6,9][detail],[3,4,5,6][detail],1,(u,v)=>{
  const p=stemCenter(u),a=v*TAU,r=.026*(1-.64*u);
  return [p[0]+r*Math.cos(a),p[1],p[2]+r*Math.sin(a)];
 },false,true);
 // Stem leaves and a basal rosette. They share the original instance,
 // depth buffer, wind field and draw call. Four low blades fill the gaps
 // between neighbouring crowns without lifting the foreground silhouette.
 const leaves=detail>0?7:5;
 for(let k=0;k<leaves;k++){
  const basal=k>=3,variant=k+species*1.7;
  const height=basal?.084+(k-3)*.035:.24+k*.18;
  const root=stemCenter(height),angle=k*2.39996+species*.43;
  const length=basal?.515+.072*Math.sin(variant*3):.35+.042*k;
  const width=basal?.133+.026*Math.cos(variant):.106;
  const c=Math.cos(angle),s=Math.sin(angle);
  const nu=basal?[2,3,4,4][detail]:[2,3,4,7][detail];
  const nv=basal?[1,1,2,2][detail]:[1,2,3,4][detail];
  surface(nu,nv,2,(u,v)=>{
   const q=2*v-1,f=Math.sin(Math.PI*u);
   const span=width*(.022+f**.77)*(1.-.33*u);
   const r=length*u,side=q*span+.063*Math.sin(variant)*f*u;
   const lift=basal?.29+.12*Math.sin(variant*2.1):.16;
   const y=lift*u+(basal?.146:.077)*f-.061*q*q*f+.052*q*f*Math.cos(variant+.65*u);
   return [root[0]+r*c-side*s,root[1]+y,root[2]+r*s+side*c];
  },true);
 }
 const center=stemCenter(1),innerPetals=detail>0&&innerScale?petals:0;
 const macro=detail>=2?1:0;
 const petalStarts=[];
 function corolla(k,inner){
  const turn=k*2.37+species,hand=Math.sin(k*2.7+species*1.6);
  const a=(k+(inner?.47:0))*TAU/petals+.16*species+.082*Math.sin(turn);
  const c=Math.cos(a),s=Math.sin(a);
  const scale=inner?innerScale:1;
  const l=length*(1+.10*Math.sin(k*4.3+species))*scale;
  const w=width*(1+.10*Math.cos(k*2.1+species))*(inner?.63:1);
  const nu=inner?[0,3,6,11][detail]:[4,6,11,22][detail];
  const nv=inner?[0,2,4,7][detail]:[2,3,7,12][detail];
  petalStarts.push(mat.length);
  surface(nu,nv,0,(u,v)=>{
   const q=2*v-1,edge=q*q,f=Math.sin(Math.PI*u),u2=u*u,u4=u2*u2;
   // Broad lobes, heart-shaped notches, narrow blades, bells, fans and stars.
   const span=w*(.010+.990*Math.sin(Math.PI*(.016+.982*u))**blade)*(1+taper*(u-.5)*2);
   const vein=q-hand*.10*f;
   const keel=Math.exp(-vein*vein*12.);
   const roll=1.-u4*u4;
   // Keep the lobes separated on broad petals even at the last ring.
   // Narrow star petals retain their fine tip.
   const heart=notch>.02;
   const lobe=1.-1.4*edge;
   const split=notch*u4*u2*(heart ? .38+.62*lobe*lobe : 1.-edge*roll)*scale;
   const scallop=Math.sin(q*5+k*1.7+u*3)*u4*roll;
   const lipWave=macro*edge*f*(.005*Math.sin(16*u+turn)+.0027*Math.cos(23*u-k));
   const r=.026+u*l-split+macro*.007*scallop*scale+lipWave*scale;
   const side=q*(span+(heart ? .17*w*u4*u4 : 0))*(1+.065*Math.sin(u*6+k)+macro*.044*edge*Math.sin(u*14+k*2.1))
     +(.032*hand+.018*q)*f*scale;
   // A corrugated midrib flows towards a thin, gently rolled edge. Stagger
   // adjacent roots in height to avoid an unnaturally planar whorl.
   // Some open flowers turn their tips back towards the stem.
   const reflex=species===4 ? .044 : species===1 ? .033 : species===3 ? .028 : 0;
   // The blade climbs out of the cup and turns back towards the light.
   // A narrow inner whorl stays upright as the outer petals open.
   const wave=Math.sin(turn*1.72);
   const drop=inner?.002:(.034+.013*wave)*macro;
   const bowl=cup*u2+curl*(.26*f+.42*u4)+lip*u2*u-reflex*u4*u4
     +macro*(.016*wave*u2+.012*f*u2)-drop*u4*u2;
   const fluting=f*(.035*keel+edge*(.050+.031*Math.cos(turn))+.014*q*Math.sin(k+u*5));
   const torsion=.020*q*u*roll*Math.sin(k+u*3)+.018*f*hand+.014*Math.sin(turn*1.4)*u2;
   const lace=macro*(.009*edge*f*Math.sin(u*14+k)+.008*scallop+.006*f*Math.cos(vein*10))
     +lipWave+.0034*macro*f*Math.sin(vein*16+turn-u*1.4);
   const fold=macro*f*edge*(.011*Math.sin(20*u+q*2+turn)+.008*Math.cos(turn+q*2));
   const y=center[1]+(bowl+fluting+torsion+lace+fold)*scale+(inner?.012+.098*u-.027*u4:0);
   return [center[0]+r*c-side*s,y,center[2]+r*s+side*c];
  },true);
 }
 for(let k=0;k<petals;k++)corolla(k,false);
 for(let k=0;k<innerPetals;k++)corolla(k,true);

 petalStarts.push(mat.length);
 // Material 3 uses three disjoint U bands so pistil, filament and pollen
 // can share the same animated crown and draw call. V is the azimuth.
 if(detail===0){
  // The head of a distant flower is a few pixels wide. Give it one
  // continuous eight-sided cap with a smooth shared pole.
  const top=mat.length,r=.042+.0018*species;
  pos.push(center[0],center[1]+.057,center[2]);mat.push(3);uv.push(0,.5);
  for(let i=0;i<8;i++){
   const a=TAU*i/8;
   pos.push(center[0]+r*Math.cos(a),center[1]+.008,center[2]+r*Math.sin(a));
   mat.push(3);uv.push(.46,i/8);
   ind.push(top,top+1+(i+1)%8,top+1+i);
  }
 }else surface([0,3,5,7][detail],[0,6,9,13][detail],3,(u,v)=>{
  const a=v*TAU,t=.017+(Math.PI/2-.009)*u;
  const r=(.034+.0018*species)*Math.sin(t);
  const facets=1.+.045*Math.cos(a*petals);
  return [center[0]+r*facets*Math.cos(a),center[1]+.049*Math.cos(t)+.008,center[2]+r*facets*Math.sin(a)];
 },true,true,0,.46);
 const stamens=[0,petals,petals*2+2,petals*3+7][detail];
 for(let k=0;k<stamens;k++){
  // Golden-angle phyllotaxis. Vary reach, height and tilt together so each
  // anther sits at the tip of its own continuous arch.
  const a=k*2.39996323+species*.55,c=Math.cos(a),s=Math.sin(a);
  const extent=Math.sqrt((k+.5)/stamens);
  const length=detail===1?.021+extent*.018:.037+extent*.046;
  const top=detail===1?.052-.013*extent:.094+.015*Math.sin(k*1.91+species)-.022*extent;
  const root=.015+.014*extent;
  const r=detail===1?.011:(detail===3?.0071:.0084)+.0018*Math.cos(k*1.53);
  if(detail>=2){
   surface(detail===3?3:2,3,3,(u,v)=>{
    const angle=v*TAU+a,t=.0042-.0019*u;
    const reach=root+(length-root)*u*(.68+.32*u);
    return [center[0]+reach*c+t*Math.cos(angle),center[1]+.014+(top-.014)*u,
     center[2]+reach*s+t*Math.sin(angle)];
   },false,true,.51,.73);
  }
  // One shared tip per cap. Preserve a round silhouette even when a
  // grain of pollen covers just a few pixels.
  const sides=[0,3,4,6][detail],bands=[0,2,3,4][detail],start=mat.length;
  for(let i=0;i<=bands;i++){
   const t=Math.PI*i/bands,cap=i===0||i===bands;
   const h=Math.cos(t)*r*(detail===1?1.32:1.55),rim=Math.sin(t)*r;
   for(let j=0;j<(cap?1:sides);j++){
    const angle=j/sides*TAU;
    const reach=length+h*.44+rim*Math.cos(angle)*.90,tangent=rim*Math.sin(angle);
    pos.push(center[0]+reach*c-tangent*s,center[1]+top+h*.90-rim*Math.cos(angle)*.44,
     center[2]+reach*s+tangent*c);
    uv.push(.78+.22*i/bands,j/sides);
    mat.push(3);
   }
  }
  const end=mat.length-1;
  for(let j=0;j<sides;j++){
   const next=(j+1)%sides;
   ind.push(start,start+1+j,start+1+next,end,end-sides+next,end-sides+j);
   for(let i=0;i<bands-2;i++){
    const a=start+1+i*sides+j,b=start+1+i*sides+next;
    ind.push(a,a+sides,b+sides,a,b+sides,b);
   }
  }
 }
 const norm=new Float64Array(pos.length);
 for(let i=0;i<ind.length;i+=3){
  const a=ind[i]*3,b=ind[i+1]*3,c=ind[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2];
  const vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  norm[a]+=nx;norm[a+1]+=ny;norm[a+2]+=nz;
  norm[b]+=nx;norm[b+1]+=ny;norm[b+2]+=nz;
  norm[c]+=nx;norm[c+1]+=ny;norm[c+2]+=nz;
 }
 for(let i=0;i<seams.length;i+=2){
  const a=seams[i]*3,b=seams[i+1]*3;
  for(let k=0;k<3;k++)norm[a+k]=norm[b+k]=norm[a+k]+norm[b+k];
 }
 for(let i=0;i<norm.length;i+=3){
  const m=Math.hypot(norm[i],norm[i+1],norm[i+2]);
  if(m>1e-12){norm[i]/=m;norm[i+1]/=m;norm[i+2]/=m}
  else {norm[i]=0;norm[i+1]=1;norm[i+2]=0}
 }
 // Reuse the material attribute for a constant petal number in [0,.5).
 // Other material classes and the public mesh format remain unchanged.
 const surfaceCode=Float32Array.from(mat);
 for(let k=0;k+1<petalStarts.length;k++)surfaceCode.fill(k/32,petalStarts[k],petalStarts[k+1]);
 return {surfaceCode,positions:Float32Array.from(pos),normals:Float32Array.from(norm),uvs:Float32Array.from(uv),
  materials:Uint8Array.from(mat),indices:Uint16Array.from(ind),species,detail,petals,innerPetals,stamens};
}
