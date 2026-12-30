// Offline sky plate. Run at repository root with Node and FFmpeg.
// node scripts/aurora.mjs | ffmpeg -y -f rawvideo -pix_fmt rgb24 -s 1536x640 -i pipe:0 -frames:v 1 -c:v libwebp -quality 87 -compression_level 3 release/1.1/preview/assets/ribbons.webp
// The browser only decodes the final texture and never evaluates the noise.
const W=1536,H=640;
const {floor,sin,cos,exp,min,max}=Math;
const random=new Float32Array(65536);
let seed=21919;
for(let i=0;i<random.length;i++){
  seed=Math.imul(seed,1664525)+1013904223>>>0;
  random[i]=seed/4294967296;
}
const smooth=t=>t*t*(3-2*t);
function noise(x,y){
  const u=floor(x),v=floor(y);
  const a=smooth(x-u),b=smooth(y-v);
  const k=u+281*v;
  return (1-b)*((1-a)*random[k&65535]+a*random[(k+1)&65535])
      +b*((1-a)*random[(k+281)&65535]+a*random[(k+282)&65535]);
}
function mist(u,v){
  return .49*noise(u,v)+.27*noise(u*2.7+6,v*2.7)+.15*noise(u*6.4,v*6.4-2)
    +.065*noise(u*13.9,v*13.9)+.025*noise(u*36.,v*36.);
}
function bell(x){return exp(-x*x)}
const pixels=Buffer.alloc(W*H*3);
for(let j=0;j<H;j++){
  const y=(j+.5)/H;
  for(let i=0;i<W;i++){
    const x=(i+.5)/W;
    const shear=(x-.64)*(.59-y)*.195;
    const u=x+shear;
    const swirl=mist(8*u,4*y);
    const cloud=mist(13*u+swirl*4,11*y+swirl*2.5);
    const ripple=mist(u*38+cloud*2,22*y+cloud*2+9);
    const bank=.18+.82*(1.-bell((x-.48)*4));
    let light=0;
    for(let k=0;k<3;k++){
      const a=u-.024*k+swirl*.009;
      const wind=sin(a*16.5+cos(a*13-1)*1.3+.63+.23*k);
      const strand=sin(a*39.2+sin(a*16.7)*3.2-.21*k);
      const skyline=.431+(.095+.009*k)*wind+.067*strand+.031*sin(69*a+wind*3)
        +(.57-a)*.31+.019*sin(164*a+4*strand)+.056*(ripple-.5)-.063*k;
      const r=skyline-y;
      const body=r<0?.035:.14+.19*noise(a*15,31+k);
      const side=mist(246*a+cloud*3+.6*wind+sin(y*4),4*y-k*81);
      const beam=side*(.29+1.23*noise(745*a+sin(7*y)*.8,k*3+y*3));
      const glitter=.39+1.7*beam*beam+.29*noise(a*125,11+k);
      const band=(.08*bell(r/.022)+.17*bell(r/body))*glitter;
      light+=(band+.068*bell(r/.125)*cloud)*(.36+.89*noise(20*a,k*7))*(1-.22*k);
    }
    const chroma=.7*noise(8*u,3*y)+.3*swirl;
    const aqua=bell((x-.827)*3.25);
    const violet=bell((x-.101)*3.41);
    const veil=bell((.836-y+.09*cos(7*x))/.17)*(.045+.35*cloud*cloud)*(.23+.94*aqua+.54*violet);
    const edge=smooth(min(1,y*3.7))*smooth(min(1,(1-y)*9));
    const opacity=min(1,(light*bank+veil)*edge);
    const p=(j*W+i)*3;
    pixels[p]=floor(60+108*violet+44*chroma);
    pixels[p+1]=floor(109+68*aqua+72*chroma-44*violet);
    pixels[p+2]=255;
    for(let k=0;k<3;k++)pixels[p+k]=Math.round(pixels[p+k]*opacity*.65);
  }
}
process.stdout.write(pixels);
