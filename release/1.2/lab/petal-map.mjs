// A swatch in the original petal's (base-to-tip, edge-to-edge) coordinates.
// R: forked vascular tissue; G: pigment; B: signed fine relief; A: flecks.
// Built once at GPU setup. One filtered lookup, independent of screen size.
export function petalMap(width=320,height=224){
  const pixels=new Uint8ClampedArray(width*height*4);
  const {min,max,sin,cos,abs,floor}=Math;
  // The thread pattern reuses the same wave at different frequencies.
  // A small LUT avoids hundreds of thousands of trig calls at startup.
  const table=new Float32Array(4096),frequency=4096/(Math.PI*2);
  for(let i=0;i<4096;i++)table[i]=sin(i/frequency);
  const wave=a=>table[(a*frequency)&4095];
  const slope=a=>table[((a*frequency|0)+1024)&4095];
  let state=284361;
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  // A column-wise rasterizer keeps each strand continuous at any slope.
  function strand(x,v,r,w,channel=0){
    const c=v*height;
    for(let i=max(0,floor(c-r));i<=min(height-1,c+r);i++){
      const t=max(0,1-abs(c-i)/r),p=4*(i*width+x)+channel;
      pixels[p]=max(pixels[p],t*t*(3-2*t)*w);
    }
  }
  for(let x=0;x<width;x++){
    const u=(x+.5)/width;
    const axis=.5+.023*sin(5.2*u)*sin(3.14*u);
    const strength=1-u*.58;
    strand(x,axis,3.8-1.6*u,246*strength);
    for(let sign=-1;sign<=1;sign+=2){
      for(let j=0;j<6;j++){
        const seed=sign*2.7+j*3.81;
        const root=.015+.089*j+.014*sin(seed);
        const t=(u-root)/(.68-.023*j);
        if(t<=0||t>=1)continue;
        // The small lateral veins split off towards the margin.
        const f=t*t*(1.60-.60*t);
        const s=axis+sign*(.535*f+.017*sin(t*8.+seed)*t);
        strand(x,s,2.7-t,198-59*t);
        for(let branch=0;branch<3;branch++){
          const a=t-.23-.18*branch;
          if(a<0||a>.31)continue;
          const flank=s+sign*a*(.44-.44*a+.05*cos(seed));
          strand(x,flank,1.76,148*(1-a*2.9));
        }
      }
    }
    for(let y=0;y<height;y++){
      const i=4*(y*width+x),v=(y+.5)/height;
      const grain=noise()-.5;
      const thread=v+.012*wave(9*v+4*u)+.007*wave(23*v-3*u)+.003*slope(56*v-10*u);
      const rib=wave(73*thread+2*u)+.51*slope(151*thread-5*u);
      const fine=wave(304*thread-6*u)+.54*slope(553*thread+3*u);
      pixels[i+1]=128+34*rib+22*fine+43*grain+13*wave(8*u-17*v);
      pixels[i+2]=128+41*slope(73*thread+2*u)+25*slope(304*thread-6*u)+49*grain;
    }
  }
  for(let j=0;j<61;j++){
    const x=width*(.14+.43*noise()*noise()),y=.50+(noise()-.50)*.68;
    const r=1.6+noise()*3.4,w=115+noise()*140;
    for(let k=floor(x-r);k<=x+r;k++){
      const a=1-((x-k)/r)**2;
      if(a>0)strand(k,y,r*.72*Math.sqrt(a),w*min(1,a*3),3);
    }
  }
  return {width,height,pixels};
}

export function uploadPetalMap(gl){
  const {width,height,pixels}=petalMap();
  const map=gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE0);
  return map;
}
