"""One browser, same geometry and clock. Compare the conservative sphere with the tighter frustum."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

RUN="""async (url)=>{
 const [L,M,R]=await Promise.all(['field-layout','botanical-mesh','field-renderer'].map(k=>import(url+'/lab/'+k+'.mjs')));
 const groups=L.groupBotanicalField(L.createCinematicField(),{border:true});
 const c=document.createElement('canvas'),r=R.createRenderer(c,groups,M.createFlowerMesh);
 const gl=c.getContext('webgl2');
 const results=[];
 const options={botanical:true,artFinish:true,cull:true,cpuCull:true,cacheCull:true,bloom:.43,
  terrain:true,pollen:.75,contact:.62,neon:.90,light:[-.46,.72,-.56]};
 try{
  for(const [name,w,h,t,ch,gesture] of [
   ['opening',393,796,0,0,{}],
   ['settled',393,796,5.4,0,{}],
   ['touch',393,796,5.5,0,{interaction:[.12,-.47,.38],ripple:[.04,-.7,.26,.7]}],
   ['receding',393,796,5.51,0,{interaction:[.12,-.47,.11]}],
   ['studio',393,796,9.,2,{boards:{chapter:2,rise:1,exhibit:-1,studio:0}}],
   ['wide',768,432,5.4,0,{}],
   ['passage',768,432,3,.54,{passage:L.passage(.54,0),sceneFlow:[.54,.56,1],meadowWake:[.78,-1]}]
  ]){
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   const camera=L.meadowFlight(L.meadowCamera(w,h,0,0,ch,t,false,true),ch,t,false,ch===2?1:0);
   const cam=ch===2?L.exhibitCamera(camera,3,1):camera;
   const opts={...options,...gesture,economy:w<h,compactHalo:w<h};
   const render=tightCull=>{
    const data=new Uint8Array(w*h*4);
    const start=performance.now();
    const s=r.draw(cam,t,'hybrid',{...opts,tightCull});
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    if(gl.getError()||!s.bloom||s.boardsFailed)throw Error('GL');
    return {data,ms:performance.now()-start,triangles:s.submittedTriangles,plants:s.submitted,
      envelope:s.envelope,instances:s.instances,total:s.triangles};
   };
   const ref=render(false),opt=render(true);
   let different=0,maximum=0,lit=0;
   for(let i=0;i<ref.data.length;i++){
    const d=Math.abs(ref.data[i]-opt.data[i]);
    if(d){different++;maximum=Math.max(maximum,d)}
    if(i%4===2&&ref.data[i]>40)lit++;
   }
   delete ref.data;delete opt.data;
   results.push({name,ref,opt,different,maximum,lit});
  }
 }finally{r.dispose()}
 return results;
}"""

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('json')
    parser.add_argument('--engine',default='chromium',choices=['webkit','chromium'])
    args=parser.parse_args()
    base=args.url.rstrip('/')
    with sync_playwright() as pw:
        launch={} if args.engine=='webkit' else dict(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
        browser=getattr(pw,args.engine).launch(**launch)
        page=browser.new_page()
        page.route('**/__budget__',lambda req:req.fulfill(content_type='text/html',body='<title>Coverage</title>'))
        page.goto(base+'/__budget__')
        frames=page.evaluate(RUN,base)
        browser.close()
    Path(args.json).write_text(json.dumps(frames,indent=2))
    for f in frames:
        a,b=f['ref'],f['opt']
        print(f['name'],a['triangles'],b['triangles'],f['different'],f['maximum'])
        assert a['instances']==b['instances'] and a['total']==b['total']
        assert b['triangles']<=a['triangles'] and f['lit']>1000
        assert f['different']==0,f
    assert frames[1]['opt']['triangles']<frames[1]['ref']['triangles']*.9

if __name__=='__main__':main()
