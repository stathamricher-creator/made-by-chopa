"""Fixed WebGL poses, including the shared depth and bloom passes. No UI, no FPS claims."""
import argparse
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

SETUP = """async ([root,solo])=>{
 const path=root+'/lab/';
 const [layout,mesh,renderer]=await Promise.all(['field-layout','botanical-mesh','field-renderer'].map(x=>import(path+x+'.mjs')));
 const canvas=document.createElement('canvas');
 const field=solo?[]:layout.groupBotanicalField(layout.createCinematicField(),{border:true});
 const r=renderer.createRenderer(canvas,field,mesh.createFlowerMesh);
 const gl=canvas.getContext('webgl2');
 for(let i=0;i<80;i++){
   if(r.warmCases())break;
   await new Promise(resolve=>setTimeout(resolve,60))
 }
 window.picture=([w,h,id,t,approach,rise])=>{
   if(canvas.width!==w)canvas.width=w;
   if(canvas.height!==h)canvas.height=h;
   const chapter=id<0?0:id<3?1:id<8?2:3;
   const start=layout.meadowFlight(layout.meadowCamera(w,h,0,0,chapter,t,false,true),chapter,t,false,approach);
   const cam=layout.exhibitCamera(start,id,approach);
   const opts={botanical:true,artFinish:true,cull:true,cpuCull:true,cacheCull:true,bloom:id<0?.43:.33,contact:.62,neon:id<0?.90:.76,economy:w<h,compactHalo:w<h,terrain:!solo,pollen:solo?0:id<0?.75:.18,
    exposure:[1,.79,.76,.76][chapter],light:id<0?[-.46,.72,-.56]:[.12,.815,-.475],
    boards:{chapter,rise,exhibit:id<3?id:-1,studio:id>=3?id-3:-1}};
   const stats=r.draw(cam,t,'hybrid',opts);
   const png=canvas.toDataURL('image/png').split(',')[1];
   const err=gl.getError();if(err)throw Error('gl '+err);
   if(!stats.bloom||stats.boardsFailed||(id>=0&&rise>.25&&(!stats.exhibitTextureReady||!stats.boardTriangles)))throw Error(JSON.stringify(stats));
   return {cam,stats,png};
 };
 window.release=()=>r.dispose();
}"""

def capture(args):
    with sync_playwright() as pw:
        launch = {}
        if args.engine=='chromium':
            launch=dict(executable_path=os.getenv('CHROMIUM'),args=[
                '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        browser=getattr(pw,args.engine).launch(**launch)
        page=browser.new_page()
        page.on('console',lambda msg: print(msg.text[:240],flush=True) if msg.type in ('warning','error') else None)
        page.route('**/__frames__',lambda route:route.fulfill(content_type='text/html',body='<!doctype html><title>WebGL</title>'))
        page.goto(args.url.rstrip('/')+'/__frames__')
        page.evaluate(SETUP,[args.url.rstrip('/'),args.solo])
        output=Path(args.out)
        output.mkdir(parents=True,exist_ok=True)
        meta={}
        for size in args.sizes:
            w,h=map(int,size.split('x'))
            for idx in args.ids:
                for step in range(args.frames):
                    approach=1 if args.frames==1 else step/(args.frames-1)
                    rise=min(1.,.04+approach*1.35)
                    name=f'{size}-{idx:02d}-{step:02d}'
                    result=page.evaluate('a=>picture(a)',[w,h,idx,args.time+step/30,approach,rise])
                    (output/f'{name}.png').write_bytes(base64.b64decode(result.pop('png')))
                    meta[name]=result
                    print(name, result['stats']['boardTriangles'],flush=True)
        (output/'stats.json').write_text(json.dumps(meta,indent=2))
        page.evaluate('release()')
        browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('url',help='local HTTP root containing lab/ and preview/')
    p.add_argument('out')
    p.add_argument('--engine',default='chromium',choices=['chromium','webkit'])
    p.add_argument('--sizes',nargs='+',default=['1280x720','780x1688'])
    p.add_argument('--ids',type=int,nargs='+',default=list(range(12)))
    p.add_argument('--time',type=float,default=5.0)
    p.add_argument('--frames',type=int,default=1)
    p.add_argument('--solo',action='store_true',help='Isolate exhibit geometry and optics')
    capture(p.parse_args())
