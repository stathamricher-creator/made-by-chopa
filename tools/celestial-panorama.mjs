/**
 * Original two-dimensional radiance field for the garden's distant sky.
 * Build-time only. Pipe the PPM into FFmpeg with libwebp, no image input.
 * node tools/celestial-panorama.mjs | ffmpeg -i pipe:0 -c:v libwebp -quality 93 -compression_level 6 -frames:v 1 preview/assets/galaxy.webp
 */
const width=2688,height=1152;
let seed=0x5ca7a11;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const table=Float32Array.from({length:65536},()=>random()*2-1);
const pixel=new Float32Array(width*height*3);
const clamp=x=>Math.min(1,Math.max(0,x));
const cubic=x=>x*x*(3-2*x);
const gaussian=x=>Math.exp(-x*x);
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=cubic(x-i),v=cubic(y-j);
 const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
 return (table[c+a]*(1-u)+table[c+b]*u)*(1-v)+(table[d+a]*(1-u)+table[d+b]*u)*v;
}
function clouds(x,y,layers){
 let value=0,weight=.57;
 for(let i=0;i<layers;i++){
  value+=weight*noise(x,y);
  const a=1.69*x-1.19*y+7.61;
  y=1.19*x+1.69*y-5.22;x=a;
  weight*=.58;
 }
 return value;
}
// node tools/celestial-panorama.mjs --veil | ffmpeg -y -f rawvideo -pix_fmt rgba -s 960x400 -i - -frames:v 1 -c:v libwebp -quality 83 preview/assets/veil.webp
if(process.argv.includes('--veil')){
 const w=960,h=400,rgba=Buffer.alloc(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,i=(x+w*y)*4;
  const warp=clouds(u*4,v*3,5);
  const height=v-.5-.14*Math.sin(7*u+.14)-.21*warp;
  const filaments=clouds(u*8+9,height*9+warp,6);
  const density=gaussian(height*5.7)*clamp(.24+filaments)*Math.sin(Math.PI*v)**2;
  const violet=.5+.5*Math.sin(6*u+warp*2);
  rgba[i]=66+94*violet;rgba[i+1]=172-57*violet;rgba[i+2]=255;
  rgba[i+3]=Math.round(155*density);
 }
 process.stdout.write(rgba);
}else{
const axis=u=>.375-.106*Math.sin(u*6.28-1.3)+.135*Math.sin(u*6.28+.5)-.12*Math.sin(u*10.4-1.25);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=3*(y*width+x),u=x/width,v=y/height;
 const a=clouds(u*6+19,v*2.7-1,4),b=clouds(5*u,4*v-7,4);
 const p=u*13+a*1.35,q=v*5.6+b*.91;
 const broad=clouds(p,q,7),dust=clouds(p*2.21+b*1.28+3.1,q*2.21+a*.88,6);
 const offset=v-axis(u)+.14*a+.106*b+.107*broad;
 const thin=gaussian((offset-.074*dust-.058*broad)*15);
 const arm=gaussian(offset*7.9);
 const halo=gaussian(offset*4.4);
 const absorb=gaussian((offset+.06+.068*dust+.039*broad)*26);
 const concentration=.71+.58*gaussian((u-.39)*9)+.44*gaussian((u-.85)*9);
 const core=concentration*clamp(.24+.54*dust+.44*broad+.24*a+.085*b)*thin;
 const haze=(.38+.24*broad+.18*dust+.15*b)*halo;
 const nebula=(haze+core+.24*arm)*(.96-.63*absorb)*(.77+.21*broad);
 const voids=1.-.52*gaussian((u-.5)*5.5)*gaussian((v-.59)*6.5);
 const veil=clamp(.46+b*.32+dust*.42+Math.sin(11*u-2.2*v)*.27);
 const grain=(random()-.5)*(.78+5.*arm);
 const band=nebula*voids;
 const twilight=gaussian((v-.875)*6.5)*(.73+.32*a+.15*broad);
 const wash=gaussian((u-.71)*4+v*.93)*(.6+.31*b);
 pixel[i]=3+2*wash+band*(40-18*veil)+core*26+twilight*17+grain;
 pixel[i+1]=6+4*wash+band*(30+31*veil)+core*31+twilight*29+grain;
 pixel[i+2]=17+10*wash+band*(71+21*veil)+core*27+twilight*55+grain;
}
// Compact cores, a halo and diffraction spikes only on a few bright stars.
function star(x,y,r,energy,hue,spike=false){
 const radius=Math.ceil((spike?20:3.2)*r);
 const red=1.-.4*hue,green=.78+.15*hue,blue=.68+.32*hue;
 for(let v=Math.max(Math.floor(y)-radius,0);v<Math.min(height,y+radius);v++){
  for(let u=Math.max(Math.floor(x)-radius,0);u<Math.min(width,x+radius);u++){
   const dx=(u-x)/r,dy=(v-y)/r,d=dx*dx+dy*dy;
   let light=energy*(Math.exp(-d*1.56)+.092*Math.exp(-d*.36));
   if(spike)light+=energy*(.16*Math.exp(-d*.029)+.055*Math.exp(-d*.004)
    +.44*(gaussian(dx*3.1)*gaussian(dy*.096)+gaussian(dy*3.1)*gaussian(dx*.13)));
   const i=(v*width+u)*3;
   pixel[i]+=red*light;pixel[i+1]+=green*light;pixel[i+2]+=blue*light;
  }
 }
}
for(let n=0;n<19500;n++){
 const u=random(),v=n<14900?axis(u)+(random()+random()+random()-1.5)*.198:random();
 const bright=random()**8;
 if(v<0||v>1)continue;
 const presence=1.-.79*gaussian((u-.5)*5.)*gaussian((v-.62)*6.5);
 star(u*width,v*height,.43+.83*bright,(12+random()*51+bright*72)*presence,.43+random()*.57);
}
for(const [x,y,size,hue] of [
 [.086,.36,1.66,.88],[.163,.58,1.48,.46],[.232,.244,1.17,.82],
 [.343,.422,2.,.95],[.403,.33,1.21,.26],[.478,.182,1.41,.84],
 [.562,.369,1.79,.96],[.649,.29,1.18,.66],[.736,.533,1.27,.41],
 [.793,.263,1.72,.91],[.868,.43,1.29,.94],[.956,.358,1.12,.78]
])star(x*width,y*height,size,191,hue,true);
const output=Buffer.allocUnsafe(pixel.length);
for(let i=0;i<output.length;i++)output[i]=Math.round(Math.min(255,Math.max(0,pixel[i])));
process.stdout.write('P6\n'+width+' '+height+'\n255\n');
process.stdout.write(output);

}
