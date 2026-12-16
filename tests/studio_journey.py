"""Real DOM + WebGL. Sample a reproducible studio approach, handoff and reverse.
The injected clock controls only the scene rAF, not CSS. This is a storyboard, not a benchmark.
"""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

clock = """{
 const raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=cb=>{
  if(cb.name==='frame' && String(cb).includes('lastPaintGPU')){
    window.paintWorld=cb;return -1
  }
  return raf(cb)
 };
}"""
step = """async ([y,ms,idx])=>{
 scrollTo({top:y,behavior:'instant'});
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 paintWorld(ms);
 const d=document.documentElement.dataset;
 const caption=document.querySelector('[data-studio-slot="'+idx+'"] .studio-slot-caption');
 const c=caption.getBoundingClientRect();
 return {renderer:d.renderer,chapter:d.scenePosition,studio:d.sceneStudio,
  approach:d.sceneStudioApproach,rise:d.sceneBoardRise,triangles:d.sceneBoardTriangles,
  camera:d.sceneCamera,loaded:d.sceneExhibitTexture,height:innerHeight,
  caption:[c.x,c.y,c.width,c.height],opacity:getComputedStyle(caption).opacity,
  overflow:document.documentElement.scrollWidth>innerWidth};
}"""
def main(url,directory,first):
    out=Path(directory)
    out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=[
            '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for w,h in [(390,844),(1280,720)]:
            page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=w<600,has_touch=w<600)
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.add_init_script(clock)
            page.goto(url)
            page.wait_for_function('!!window.paintWorld',timeout=90000)
            page.evaluate("paintWorld(1000)")
            page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'",timeout=90000)
            a,b=page.evaluate("""i=>[i,i+1].map(j=>{
              const r=document.querySelector('[data-studio-slot="'+j+'"]').getBoundingClientRect();
              return r.top+scrollY+r.height*.5-innerHeight*.47
            })""",first)
            frames=[]
            # lead-in and hold, arrive at first, drift to the next, then back
            for i in range(75):
                ease=lambda k:max(0,min(1,k))
                y=(a-h*.69*(1-ease((i-6)/9))+(b-a)*ease((i-24)/10)*(1-ease((i-49)/10)))
                idx=first+int(y>(a+b)*.5)
                data=page.evaluate(step,[y,1060+i*60,idx])
                frames.append(data)
                assert data['renderer']=='webgl2' and not data['overflow'],data
                if i in (23,48,74):
                    assert data['studio']==str(idx) and float(data['approach'])>.90,data
                    assert data['loaded']=='true' and int(data['triangles'])>0,data
                    x,top,width,height=data['caption']
                    assert top>=0 and top+height<=h+1 and x>=-1 and x+width<=w+1,data
                if i%5==0:print(w,i,data,flush=True)
                page.screenshot(path=str(out/f'{w}-{i:02}.png'),timeout=90000)
            assert not errors,errors
            (out/f'{w}.json').write_text(json.dumps(frames,indent=2))
            page.close()
        browser.close()

if __name__=='__main__':
    main(sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 0)
