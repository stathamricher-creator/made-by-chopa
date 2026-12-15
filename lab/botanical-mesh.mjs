// MADE BY CHOPA / Botanical Geometry 0.1. Independent indexed parametric meshes. No dependencies.
export function createFlowerMesh(species=0,detail=2){
  if(!Number.isInteger(species)||species<0||species>5)throw new RangeError("species 0..5");
  if(!Number.isInteger(detail)||detail<0||detail>3)throw new RangeError("detail 0..3");
  const profiles=[
    [5,.39,.141,.15,.19],[6,.41,.122,.115,.14],[5,.44,.092,.19,.22],
    [7,.35,.112,.16,.16],[6,.40,.151,.105,.11],[8,.36,.082,.19,.18]
  ];
  const [petals,length,width,curl,cup]=profiles[species], tau=Math.PI*2;
  const pos=[],uv=[],mat=[],ind=[];
  const h=.96+.035*Math.sin(species*2.7), bend=.09*Math.sin(species*1.3+.5);
  const surface=(nu,nv,material,fn,flip=false)=>{
    const start=pos.length/3;
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
      const u=i/nu,v=j/nv,p=fn(u,v);pos.push(...p);uv.push(u,v);mat.push(material);
    }
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=start+i*(nv+1)+j,b=a+nv+1,c=b+1,d=a+1;
      if(flip)ind.push(a,c,b,a,d,c);else ind.push(a,b,c,a,c,d);
    }
  };
  const stemCenter=t=>[bend*t*t,h*t,.035*Math.sin(t*Math.PI)*Math.sin(species+1)];
  surface(detail===0?3:8*detail,detail===0?3:5+detail,1,(u,v)=>{
    const p=stemCenter(u),a=v*tau,r=.026*(1-.64*u);
    return[p[0]+r*Math.cos(a),p[1],p[2]+r*Math.sin(a)];
  });
  for(let k=0;k<3;k++){
    const height=.25+k*.18,root=stemCenter(height),angle=k*2.38+species*.43,ln=.24+.035*k;
    surface(detail===0?2:5*detail,detail===0?1:4*detail,2,(u,v)=>{
      const q=2*v-1,span=.075*Math.pow(Math.sin(Math.PI*(.013+.974*u)),.85),r=ln*u,side=q*span;
      return[root[0]+r*Math.cos(angle)-side*Math.sin(angle),root[1]+.095*u+.04*Math.sin(u*Math.PI)-.022*q*q*u,root[2]+r*Math.sin(angle)+side*Math.cos(angle)];
    },true);
  }
  const center=stemCenter(1);
  for(let k=0;k<petals;k++){
    const a=k*tau/petals+.16*species+.085*Math.sin(k*2.37+species),l=length*(1+.11*Math.sin(k*4.3+species)),w=width*(1+.13*Math.cos(k*2.1+species));
    surface([4,5,11,21][detail],[2,3,7,12][detail],0,(u,v)=>{
      const q=2*v-1,macro=detail>=2?1:0,edge=Math.pow(Math.abs(q),3),fold=Math.sin(Math.PI*u);
      // Six distinct silhouettes: paddle, heart, blade, cup, fan and star.
      // Same tessellation and mesh instance budget; differences are in shape.
      const blade=[.77,.57,1.08,.71,.52,.94][species];
      const taper=[0,.12,-.10,.055,.14,-.07][species];
      const notch=[.020,.046,.006,.014,.028,.007][species];
      const lip=[.054,.031,-.018,.066,.035,-.024][species];
      const span=w*(.045+.955*Math.pow(Math.sin(Math.PI*(.025+.94*u)),blade))*(1+taper*(u-.5)*2);
      const hand=Math.sin(k*2.7+species*1.6),foldLine=Math.exp(-Math.pow((q-hand*.12)*3.9,2));
      const split=notch*Math.pow(u,7)*(1-.70*Math.abs(q));
      const r=.037+u*l-split+macro*.011*Math.sin(q*7+k*1.7)*Math.pow(u,5);
      const side=q*span*(1+.07*Math.sin(u*6+k)+macro*.085*edge*Math.sin(u*17+k*2.1))+.029*hand*fold;
      const y=center[1]+cup*u*u+curl*(.26*fold+.42*Math.pow(u,4))+lip*Math.pow(u,3)
        +q*q*fold*(.051+.048*Math.cos(k*1.7+species))+.023*q*Math.sin(k+u*5)
        +macro*fold*(.064*foldLine+.020*edge*Math.sin(u*19+k)+.020*q*Math.sin(u*7+k))
        +macro*.052*edge*fold*Math.sin(k*1.9+species*.7+q*.5)
        +.023*fold*q*Math.sin(k*2.1+species+u*3.);
      return[center[0]+r*Math.cos(a)-side*Math.sin(a),y,center[2]+r*Math.sin(a)+side*Math.cos(a)];
    },true);
  }
  surface(detail===0?2:5*detail,detail===0?6:8*detail,3,(u,v)=>{
    const a=v*tau,t=.035+(Math.PI/2-.055)*u,r=(.042+.0028*species)*Math.sin(t);
    const facets=1.+.035*Math.cos(a*petals);return[center[0]+r*facets*Math.cos(a),center[1]+.051*Math.cos(t)+.008,center[2]+r*facets*Math.sin(a)];
  },true);
  const norm=new Float64Array(pos.length);
  for(let i=0;i<ind.length;i+=3){
    const a=ind[i]*3,b=ind[i+1]*3,c=ind[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
    for(const j of [a,b,c])for(let t=0;t<3;t++)norm[j+t]+=n[t];
  }
  for(let i=0;i<norm.length;i+=3){
    const m=Math.hypot(norm[i],norm[i+1],norm[i+2]);
    if(m>1e-12){norm[i]/=m;norm[i+1]/=m;norm[i+2]/=m}else{norm[i]=0;norm[i+1]=1;norm[i+2]=0}
  }
  return {positions:Float32Array.from(pos),normals:Float32Array.from(norm),uvs:Float32Array.from(uv),materials:Uint8Array.from(mat),indices:Uint16Array.from(ind),species,detail,petals};
}
