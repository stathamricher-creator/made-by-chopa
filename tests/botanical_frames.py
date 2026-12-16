"""Fixed WebGL botanical studies. Use identical input, timing, viewport and exposure in each build."""
import argparse
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

SETUP = """async ([root,detail])=>{
 const path=root+'/lab/';
 const [layout,mesh,renderer]=await Promise.all(['field-layout','botanical-mesh','field-renderer'].map(x=>import(path+x+'.mjs')));
 const canvas=document.createElement('canvas');
 const plants=Array.from({length:6},(_,species)=>({
   x:species*6,y:0,z:0,lod:0,size:1,age:.96,rotation:.5,tilt:.025,
   phase:1.75+species*.85,species,color:species%4
 }));
 const field=detail<0?layout.groupBotanicalField(layout.createCinematicField(),{border:true}):
   plants.map(p=>({lod:0,plants:[p],detail,species:p.species}));
 const r=renderer.createRenderer(canvas,field,mesh.createFlowerMesh);
 const gl=canvas.getContext('webgl2');
 window.picture=([w,h,id,t,age])=>{
   if(canvas.width!==w)canvas.width=w;
   if(canvas.height!==h)canvas.height=h;
   const portrait=w<h;
   const cam=detail<0?layout.meadowFlight(layout.meadowCamera(w,h,0,0,0,t,false,true),0,t,false,0):
    {width:w,height:h,x:plants[id].x,y:1.71,z:-1.53,aspect:w/h,pitch:-.736,f:1.55};
   const opts={botanical:true,artFinish:true,cull:true,cpuCull:true,cacheCull:true,bloom:.43,contact:.62,
    neon:.90,economy:portrait,compactHalo:portrait,terrain:detail<0,pollen:detail<0?.75:0,
    exposure:1,light:[-.46,.72,-.56],ripple:age>=0?[.06,-.53,age,1]:[0,0,0,0]};
   const stats=r.draw(cam,t,'hybrid',opts);
   const png=canvas.toDataURL('image/png').split(',')[1];
   const err=gl.getError();if(err)throw Error('gl '+err);
   if(!stats.bloom||!stats.submittedTriangles)throw Error(JSON.stringify(stats));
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
        output=Path(args.out)
        output.mkdir(parents=True,exist_ok=True)
        meta={}
        for detail in args.details:
            page=browser.new_page()
            page.on('console',lambda msg: print(msg.text[:240],flush=True) if msg.type in ('warning','error') else None)
            page.route('**/__frames__',lambda route:route.fulfill(content_type='text/html',body='<!doctype html><title>WebGL</title>'))
            page.goto(args.url.rstrip('/')+'/__frames__')
            page.evaluate(SETUP,[args.url.rstrip('/'),detail])
            def save(name,params):
                result=page.evaluate('a=>picture(a)',params)
                (output/f'{name}.png').write_bytes(base64.b64decode(result.pop('png')))
                meta[name]=result
                print(name,result['stats']['submittedTriangles'],flush=True)
            if detail>=0:
                for species in range(6):
                    save(f'flower-{detail}-{species}',[args.macro,args.macro,species,4.7,-1])
            else:
                for size in args.sizes:
                    w,h=map(int,size.split('x'))
                    for i,(time,age) in enumerate([(0,-1),(2.5,-1),(5.4,-1),(5.4,.42),(5.4,1.3)]):
                        save(f'field-{size}-{i}',[w,h,0,time,age])
            page.evaluate('release()')
            page.close()
        (output/'stats.json').write_text(json.dumps(meta,indent=2))
        browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('url',help='local HTTP root containing lab/ and preview/')
    p.add_argument('out')
    p.add_argument('--engine',default='chromium',choices=['chromium','webkit'])
    p.add_argument('--sizes',nargs='+',default=['1280x720','780x1688'])
    p.add_argument('--details',type=int,nargs='+',default=[3,-1],help='0..3 flower meshes, -1 complete field')
    p.add_argument('--macro',type=int,default=640)
    capture(p.parse_args())
