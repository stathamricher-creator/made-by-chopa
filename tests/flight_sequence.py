"""Sample the live controller at fixed clock steps. Software rendering, not real-time FPS."""
from pathlib import Path
import json, os, sys
from playwright.sync_api import sync_playwright

url, directory = sys.argv[1:3]
out = Path(directory)
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    for width,height in [(390,844),(1280,720)]:
        mobile = width < 600
        page = browser.new_page(viewport=dict(width=width,height=height),is_mobile=mobile,has_touch=mobile)
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script("""{
          const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=cb=>{
            if(cb.name!=='frame'||!String(cb).includes('lastPaintGPU'))return raf(cb);
            window.nextGarden=cb;return -1
          };
        }""")
        page.goto(url)
        page.wait_for_function('!!window.nextGarden')
        page.evaluate('nextGarden(1000)')
        page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'")
        end=page.evaluate("""()=>{const r=document.querySelector('[data-project=account]').closest('article').getBoundingClientRect();return r.top+scrollY+r.height*.46-innerHeight*.47}""")
        frames=[]
        for i in range(63):
            t=min(1,max(0,(i-5)/22)) if i<36 else max(0,1-(i-36)/22)
            state=page.evaluate("""async ([y,ms])=>{
              scrollTo({top:y,behavior:'instant'});
              await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
              nextGarden(ms);
              const d=document.documentElement.dataset;
              return [d.renderer,d.scenePosition,d.sceneExhibitApproach,d.sceneCamera,d.sceneSubmittedTriangles,d.sceneExhibitTexture];
            }""",[end*t,1000+(i+1)*60])
            assert state[0]=='webgl2',state
            frames.append(state)
            page.screenshot(path=str(out/f'{width}-{i:02}.png'))
            if i%10==0:print(width,i,state,flush=True)
        assert not errors,errors
        assert float(frames[35][2])>.94,frames[35]
        (out/f'{width}.json').write_text(json.dumps(frames))
        page.close()
    browser.close()
