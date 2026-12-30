// Normalised flower heads. +Y follows the pistil, +Z points away from the visitor.
// The lower node hangs from the same head but stays pinned when the stem bends.
const {sin,cos,PI,abs,pow}=Math, TAU=2*PI;
export const ANEMONE=0, COSMOS=1, CUP=2, BUD=3, SEDGE=4, SPRAY=5, FOLIAGE=6;
const PETAL=0, LEAF=1, STEM=2, FILAMENT=3, POLLEN=4, HEART=5, DEW=6, TWIG=7, FLORET=8;

function unit(x,y,z){
  const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
  return [x*inv,y*inv,z*inv];
}

export function makeCorolla(form,level){
  const points=[],indices=[];
  // Ten floats per vertex. The last coordinate is either petal overlap,
  // the anchor fraction on the stem, or the colour of the pollen.
  function vertex(x,y,z,n,u,v,material,k){
    points.push(x,y,z,n[0],n[1],n[2],u,v,material,k);
  }
  function cells(base,rows,slices){
    for(let i=0;i<rows;i++){
      let a=base+i*(slices+1);
      for(let j=0;j<slices;j++,a++){
        const b=a+slices+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  function ellipsoid(x,y,z,rx,ry,rz,kind,k,n,m){
    const base=points.length/10;
    for(let i=0;i<=m;i++){
      const lat=PI*(i/m-.5),r=cos(lat),h=sin(lat);
      for(let j=0;j<=n;j++){
        const a=TAU*j/n,p=r*cos(a),q=r*sin(a);
        vertex(x+p*rx,y+h*ry,z+q*rz,unit(p/rx,h/ry,q/rz),j/n,i/m,kind,k);
      }
    }
    cells(base,m,n);
  }
  function petal(theta,layer,index,count){
    const base=points.length/10,bud=form===BUD,slim=form===COSMOS,cup=form===CUP;
    const id=index*37.42+form*2.7+layer*7.9;
    const lobe=sin(id+.83),twist=cos(id*1.78),curl=sin(4.4+id*1.1);
    const ca=cos(theta),sa=sin(theta);
    const length=(1+.087*lobe)*(layer?.725:1);
    const width=(slim?.334:cup?.56:bud?.245:.582)*(layer?.79:1)*(1+.084*curl);
    const rise=(slim?.16:cup?.49:.225)+.105*curl+.184*layer;
    const wave=1+(form===ANEMONE?.2:0)*lobe;
    const bands=[1,3,7,16][level],slices=[2,4,8,18][level];
    // Petal centreline folds back slightly at the lip. Side lobes turn
    // independently. The whorl is asymmetric so adjacent fans tuck underneath.
    function surface(t,s){
      const s2=s*s,t2=t*t,t3=t2*t;
      const end=t3*t2;
      const swell=Math.max(.002,sin(PI*(.038+.873*t)));
      const frill=sin(s*9.5+id+t*2.9)*.023+sin(s*5.-id*.77)*.042+.015*sin(17*s-t*4.3+id);
      const edge=slim?.040*cos(8*s)+.024*cos(s*15+id):.033*cos(6*s+.7*twist)+.018*cos(16*s+id);
      let r=.058+length*t*(.97-.164*s2*t-.12*s2*s2*t)+edge*end+.035*s*t*twist;
      let w=width*s*pow(swell,.52)*(.35+1.01*t)+.06*twist*t2;
      let h=-.051+layer*.055+.091*t+rise*t2+.082*sin(t*PI)*t-.163*end;
      h+=s*t*(.086+twist*.081)+s2*t*(.15+.085*lobe)-.055*s2*end;
      h+=t*end*.035*sin(11*s+id*3)+wave*(.038*cos(7*s+twist*t)*t+frill*t3)+.024*curl*sin(5*t);
      if(bud){
        r=.034+.21*sin(PI*t*.94)+.034*t+.014*twist*t;
        w=width*s*(.05+.9*sin(PI*t*.94));
        h=-.04+.84*t+.037*frill;
      }else if(cup){
        r=r*(1-.18*t2);
        h+=.095*t2;
      }
      return [r*ca-w*sa,h,r*sa+w*ca];
    }
    for(let i=0;i<=bands;i++){
      // Leave space for the tip even on the silhouette-only distant mesh.
      const t=level>1?1-pow(1-i/bands,1.18):i/bands;
      for(let j=0;j<=slices;j++){
        const s=level>1?sin((j/slices-.5)*2.56)/.95801586:j*2/slices-1;
        const p=surface(t,s);
        const tier=(slim||bud) ? .79 : layer;
        vertex(...p,[0,1,0],j/slices,t,PETAL,tier+.18*lobe);
      }
    }
    // Estimate both tangents from the grid itself, not two extra evaluations
    // of the folded surface for every vertex.
    const stride=(slices+1)*10;
    for(let i=0;i<=bands;i++){
      for(let j=0;j<=slices;j++){
        const p=base*10+i*stride+j*10;
        const l=j>0?p-10:p,r=j<slices?p+10:p;
        const a=i>0?p-stride:p,b=i<bands?p+stride:p;
        const ax=points[r]-points[l],ay=points[r+1]-points[l+1],az=points[r+2]-points[l+2];
        const bx=points[b]-points[a],by=points[b+1]-points[a+1],bz=points[b+2]-points[a+2];
        const normal=unit(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx);
        points[p+3]=normal[0];points[p+4]=normal[1];points[p+5]=normal[2];
      }
    }
    cells(base,bands,slices);
    if(level===3&&!bud&&(index*3+form+layer)%count===2){
      const a=.81+twist*.093,s=.31*lobe;
      const p=surface(a,s);
      const size=.034+.008*twist;
      ellipsoid(p[0],p[1]+.014,p[2],size,size*.86,size,DEW,a,9,6);
      if(layer===0){
        const q=surface(a-.061,s+.125);
        ellipsoid(q[0],q[1]+.009,q[2],.015,.013,.015,DEW,a-.061,7,4);
      }
    }
  }
  // Rounded lobes still read as blossoms when a head is just a few pixels.
  function miniature(){
    const n=form===COSMOS?6:5;
    for(let i=0;i<n;i++){
      const a=i*TAU/n,c=cos(a),s=sin(a),h=.14+.102*cos(2*a);
      const base=points.length/10;
      const corner=(r,w,y,u,v)=>{
        vertex(c*r-s*w,y,s*r+c*w,unit(-c*y*1.73,1,-s*y*1.73),u,v,FLORET,cos(a));
      };
      corner(.01,0,0,.5,0);
      corner(.48,-.41,.10,0,.46);
      corner(.89,-.30,h+.054,.10,.9);
      corner(1.02,0,h,.5,1);
      corner(.89,.30,h+.073,.90,.9);
      corner(.48,.41,.13,1,.46);
      indices.push(base,base+1,base+2,base,base+2,base+3,base,base+3,base+4,base,base+4,base+5);
    }
    const base=points.length/10;
    vertex(0,.15,0,[0,1,0],.5,.75,HEART,1);
    for(let i=0;i<=5;i++){
      const a=i*TAU/5;
      vertex(.127*cos(a),.045,.127*sin(a),unit(cos(a),.1,sin(a)),.5,.5,HEART,1);
      if(i)indices.push(base,base+i,base+i+1);
    }
  }
  function stamens(){
    const n=[0,0,16,30][level],ring=form===COSMOS?.145:.124;
    ellipsoid(0,.069,0,ring,.105,ring,HEART,0,[4,6,10,16][level],[2,3,5,8][level]);
    for(let i=0;i<n;i++){
      const a=i*TAU/n+sin(i*8)*.047,c=cos(a),s=sin(a);
      const reach=.185+sin(i*8.01)*.025,y=.152+sin(i*12.23)*.035+.015*cos(i*4);
      const base=points.length/10;
      const curve=level===3?2:1;
      for(let j=0;j<=curve;j++){
        const t=j/curve,r=.10+(reach-.10)*t*t,w=.009-.003*t;
        for(let l=-1;l<=1;l+=2){
          vertex(r*c-l*w*s,.042+(y-.042)*t,r*s+l*w*c,[-c,0,-s],.5+.5*l,t,FILAMENT,i%2);
        }
      }
      cells(base,curve,1);
      const p=.014+.007*(.5+.5*cos(i*4.21)),species=i%4;
      ellipsoid(c*reach,y,s*reach,p,p*1.37,p,POLLEN,species,level===3?5:3,level===3?3:2);
      if(level===3&&i%2===0)ellipsoid(c*.114,.154+cos(i*9)*.008,s*.114,.011,.014,.011,POLLEN,2,4,2);
    }
  }
  function stem(){
    const sides=level>1?6:3,rows=level>1?6:2,base=points.length/10;
    for(let i=0;i<=rows;i++){
      const t=i/rows,r=(form===SPRAY?.015:form===BUD?.032:.03)*(1+.26*t+.52*(i===0));
      for(let j=0;j<=sides;j++){
        const a=j*TAU/sides,c=cos(a),s=sin(a);
        vertex(r*c,-.018,r*s,[c,0,s],j/sides,t,STEM,t);
      }
    }
    cells(base,rows,sides);
  }
  function blade(angle,anchor,length,width,lift,swoop){
    const rows=[2,3,5,9][level],slices=level>0?2:1;
    const base=points.length/10,c=cos(angle),s=sin(angle);
    for(let i=0;i<=rows;i++){
      const t=i/rows,rad=length*(.55*t+.45*t*t),h=lift*t-swoop*t*t;
      const w=width*pow(Math.max(.003,sin(PI*t)),.72)*(1.2-.5*t);
      for(let j=0;j<=slices;j++){
        const across=j*2/slices-1;
        const off=w*across+length*.16*sin(3*t)*sin(angle*5);
        const edge=w*(.27*abs(across)+across*.56*sin(angle+4*t));
        const lean=(lift-2*swoop*t)/(length*(.55+.90*t));
        const fold=.42*across+.42*sin(angle+4*t);
        vertex(rad*c-off*s,h+edge,rad*s+off*c,unit(-c*lean+s*fold,1,-s*lean-c*fold),
          j/slices,t,LEAF,anchor);
      }
    }
    cells(base,rows,slices);
  }
  // Arching forget-me-not sprays. The branch and all the florets share
  // one local frame, so the flowers stay attached as the stem rotates.
  function constellation(){
    stem();
    for(let i=0;i<8;i++){
      const theta=i*2.39996,scale=.096+.041*(1+sin(i*4.86));
      const d=.12+.08*i,x=cos(theta)*d,z=sin(theta)*d;
      const y=.70-.095*i+.16*cos(theta*5.);
      const base=points.length/10;
      for(let h=0;h<=4;h++){
        const t=h/4,bow=1-(1-t)*(1-t);
        vertex(x*bow-.010,y*t,z*bow,[0,0,-1],0,t,TWIG,0);
        vertex(x*bow+.010,y*t,z*bow,[0,0,-1],1,t,TWIG,0);
      }
      cells(base,4,1);
      const tilt=.39+.39*cos(2*theta);
      const st=sin(tilt),ct=cos(tilt);
      for(let j=0;j<5;j++){
        const index=points.length/10,a=theta+TAU*j/5;
        for(let l=0;l<=2;l++){
          const r=[.095,.69,1][l],w=[.13,.53,.27][l];
          for(let m=-1;m<=1;m++){
            const along=(r-m*m*.093)*scale,across=m*scale*w;
            const side=along*cos(a)-across*sin(a),far=along*sin(a)+across*cos(a);
            const raise=(r*.275+m*m*.086)*scale;
            vertex(x+side,y+raise*ct+far*st,z+far*ct-raise*st,
              [0,ct,-st],.5+.5*m,l*.5,FLORET,2.+cos(a)*.35);
          }
        }
        cells(index,2,2);
      }
      ellipsoid(x,y+.018,z,scale*.21,scale*.164,scale*.21,POLLEN,2,5,3);
    }
    blade(2,.31,.52,.109,.7,.41);
    blade(.09,.58,.64,.116,.84,.62);
  }
  if(form===FOLIAGE){
    for(let i=0;i<7;i++){
      const a=i*2.39,q=sin(9.03*a);
      blade(a,1,1.25+.49*q,.279+.074*cos(3.21*a),2.52-.8*q,1.12-.46*sin(a));
    }
  }else if(form===SPRAY)constellation();
  else if(form===SEDGE){
    for(let i=0;i<(level===0?6:8);i++){
      const a=i*2.4,r=sin(a*17.479);
      blade(a,1,.81+.49*r,.055+.026*cos(a*7),1.85+.53*sin(8*a),.55+.41*r);
    }
  }else if(level===0&&form!==BUD){
    miniature();
  }else{
    const florets=form===COSMOS?8:5;
    for(let i=0;i<florets;i++)petal(TAU*i/florets+.024*sin(i*9),0,i,florets);
    if(form!==COSMOS&&form!==BUD){
      const inner=form===CUP?3:5;
      for(let i=0;i<inner;i++)petal(TAU*(i+.48)/inner,1,i,inner);
    }
    if(form!==BUD&&level>0)stamens();
    if(level>0||form===BUD)stem();
    if(level>0){
      const n=form===BUD?3:level===1?2:5;
      for(let i=0;i<n;i++){
        const a=i*2.39+form*4.4,base=.43+.127*i;
        const len=.70+.42*sin(6.7*a)+.08*i;
        blade(a,base,len,.127+.079*cos(a)+.045*i,.51+cos(a*3.1)*.36,.74);
      }
    }
  }
  return {vertices:new Float32Array(points),indices:new Uint16Array(indices)};
}
