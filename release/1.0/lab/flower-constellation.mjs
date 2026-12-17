// A handful of vector stars in the existing sky; no new render target, timer,
// perpetual animation, or hit area. One trace is reused for every meteor.
export function makeFlowerConstellation(svg){
 const ns=svg.namespaceURI,layer=document.createElementNS(ns,'g');
 layer.setAttribute('class','flower-constellation');
 layer.setAttribute('aria-hidden','true');
 layer.setAttribute('pointer-events','none');
 layer.setAttribute('opacity','0');
 const trace=document.createElementNS(ns,'path'),points=[];
 const lengths=[30,25,32,28,29],shifts=[-.06,.04,-.03,.08,-.04];
 const pt=(r,theta)=>[r*Math.cos(theta),r*Math.sin(theta)];
 let d='';
 for(let i=0;i<5;i++){
  const a=-1.52+i*Math.PI*.4+shifts[i],r=lengths[i];
  const petal=[pt(5,a-.36),pt(r*.64,a-.29),pt(r,a-.045),pt(r*.77,a+.23),pt(6,a+.34)];
  d+='M'+petal.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L');
  points.push([...petal[1],.82],[...petal[2],i===0?1.6:1.28],[...petal[3],.65]);
 }
 trace.setAttribute('d',d);trace.setAttribute('fill','none');
 trace.setAttribute('stroke','#a1bfee');trace.setAttribute('stroke-width','.65');
 trace.setAttribute('stroke-linejoin','round');trace.setAttribute('opacity','.66');
 layer.append(trace);
 for(const [x,y,r] of [...points,[0,0,1.45]]){
  const star=document.createElementNS(ns,'circle');
  star.setAttribute('cx',x.toFixed(1));star.setAttribute('cy',y.toFixed(1));
  star.setAttribute('r',r);star.setAttribute('fill',r>1?'#e1efff':'#a6c6ee');
  layer.append(star);
 }
 svg.append(layer);let animation=null;
 const clear=()=>{animation?.cancel();animation=null};
 return {clear,play(x,y,dx,dy,matrix){
  clear();
  const scale=Math.min(1.40,innerWidth/420),pad=35*scale;
  const px=Math.max(pad,Math.min(innerWidth-pad,x+dx*.38));
  const py=Math.max(pad+8,Math.min(innerHeight*.38-pad,y+dy*.40));
  const c=new DOMPoint(px,py).matrixTransform(matrix.inverse());
  layer.setAttribute('transform','translate('+c.x+' '+c.y+') scale('+(scale/matrix.a)+' '+(scale/matrix.d)+') rotate(-9)');
  animation=layer.animate([{opacity:0},{offset:.12,opacity:0},{offset:.34,opacity:.83},
    {offset:.61,opacity:.69},{opacity:0}],{duration:2800,easing:'ease-in-out'});
 }};
}
