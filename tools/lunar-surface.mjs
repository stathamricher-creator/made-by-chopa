// Build the moon once. The browser only composites the small, shaded disc.
// node tools/lunar-surface.mjs | ffmpeg -y -f rawvideo -pix_fmt rgba -s 256x256 -i - -frames:v 1 -c:v libwebp -quality 94 preview/assets/moon.webp
const size=256,pixels=Buffer.alloc(size*size*4);
let seed=31337;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const table=Float32Array.from({length:4096},random);
const clamp=x=>Math.min(1,Math.max(0,x));
const cubic=x=>x*x*(3-2*x);
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=cubic(x-i),v=cubic(y-j);
 const at=(a,b)=>table[(a&63)+64*(b&63)];
 return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
}
// Project crater bowls and their raised rims onto the visible hemisphere.
const craters=Array.from({length:275},()=>{
 const a=random()*Math.PI*2,z=random(),s=Math.sqrt(1-z*z);
 return [s*Math.cos(a),s*Math.sin(a),z,.009+.106*random()**5];
});
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const x=(i+.5-size/2)/126,y=(j+.5-size/2)/126,d=x*x+y*y;
 if(d>=1)continue;
 const z=Math.sqrt(1-d),u=x+.28*z,v=y-.24*z;
 let light=.72*x-.57*y-.397*z;
 for(const [a,b,c,r] of craters){
  const dx=x-a,dy=y-b,dz=z-c,k=(dx*dx+dy*dy+dz*dz)/(r*r);
  if(k<1.6)light+=(.72*dx-.57*dy-.397*dz)/r*(k<.78?-.28:.18)*(1-k/1.6);
 }
 const dust=noise(102*u,102*v)-.5;
 const basalt=cubic(clamp(2.4*(.65*noise(4*u,4*v)+.25*noise(10*u,10*v)+.1*noise(24*u,24*v)-.32)));
 const albedo=.99-.21*basalt+.09*(noise(u*44,v*44)-.5)+.095*dust;
 const day=Math.pow(clamp(light+.065*dust),.29)*albedo,limb=(1-z)**4;
 const night=(.47+.47*z+.45*limb)*albedo;
 const off=(j*size+i)*4;
 for(const [k,value] of [28*night+273*day,48*night+280*day,90*night+275*day].entries())
  pixels[off+k]=Math.min(255,Math.round(value));
 pixels[off+3]=Math.round(255*clamp((1-d)*62));
}
process.stdout.write(pixels);
