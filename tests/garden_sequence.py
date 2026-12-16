"""Chronological DOM + WebGL opening and touch. Time is virtual, the frames are browser output."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from studio_journey import clock

STEP = """([ms,tap])=>{
 const c=document.querySelector('#garden');
 if(tap){
  const init={clientX:innerWidth*tap[0],clientY:innerHeight*tap[1],
   pointerId:2,pointerType:'touch',isPrimary:true,bubbles:true};
  const target=document.elementFromPoint(init.clientX,init.clientY);
  for(const type of ['pointerdown','pointerup'])target.dispatchEvent(new PointerEvent(type,init))
 }
 paintWorld(ms);
 const d=document.documentElement.dataset;
 for(const a of document.querySelector('#night-sky').getAnimations({subtree:true})){
  a.pause();a.currentTime=ms-1000
 }
 const box=document.querySelector('#home h1').getBoundingClientRect();
 return {renderer:d.renderer,instances:+d.sceneInstances,triangles:+d.sceneSubmittedTriangles,
  shot:+d.sceneShot,ripple:+d.sceneRippleAge,camera:d.sceneCamera,
  canvas:[c.width,c.height],title:[box.x,box.y,box.width,box.height],
  overflow:document.documentElement.scrollWidth>innerWidth};
}"""

def main(args):
    out=Path(args.out)
    out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=[
            '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for size in args.sizes:
            w,h=map(int,size.split('x'))
            page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=w<600,has_touch=w<600,
                                  device_scale_factor=args.dpr)
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.add_init_script(clock)
            page.goto(args.url)
            page.wait_for_function('!!window.paintWorld',timeout=90000)
            frames=[]
            taps={52:[.34,.78],63:[.71,.70]}
            for i in range(96):
                if args.samples and i not in (0,4,10,16,22,26,32,38,44,48,52,55,59,63,66,69,72,76,80,85,90,95):
                    continue
                data=page.evaluate(STEP,[1000+i*60,taps.get(i)])
                data['step']=i
                frames.append(data)
                assert data['renderer']=='webgl2' and data['instances']>=11470 and not data['overflow'],data
                x,y,width,height=data['title']
                assert x>=-1 and x+width<=w+1 and y>=0 and y+height<=h,data
                if i in taps:assert data['ripple']<.11,data
                if i%10==0 or args.samples:print(w,i,data,flush=True)
                page.screenshot(path=str(out/f'{w}-{i:02}.png'),timeout=120000)
            assert not errors,errors
            assert frames[-1]['shot']>=.98,frames[-1]
            (out/f'{w}.json').write_text(json.dumps(frames,indent=2))
            page.close()
        browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('url')
    p.add_argument('out')
    p.add_argument('--sizes',nargs='+',default=['390x844','1280x720'])
    p.add_argument('--dpr',type=float,default=1)
    p.add_argument('--samples',action='store_true',help='Sparse storyboard with large time steps, unsuitable for motion comparisons')
    main(p.parse_args())
