"""Side-by-side live art capture. These are not pixel-identical frames or device FPS."""
import json,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as BrowserTimeout
OUT=Path('art-results');OUT.mkdir(exist_ok=True)
engine=sys.argv[1]
def wait(page,expression,arg=None):
    try:
        page.wait_for_function(expression,arg=arg,timeout=90000)
    except BrowserTimeout:
        print(page.evaluate("""()=>{
            const d=document.documentElement.dataset;
            const slot=document.querySelector('[data-studio-slot="7"]')?.getBoundingClientRect();
            const row=document.getElementById('studio-service-1');
            return {scrollY,innerWidth,innerHeight,rowTop:row?.getBoundingClientRect().top,
                open:row?.open,slotDelta:slot&&slot.top+slot.height*.5-innerHeight*.47,
                renderer:d.renderer,studio:d.sceneStudio,approach:d.sceneStudioApproach,
                rise:d.sceneBoardRise,chapter:d.sceneBoardChapter,texture:d.sceneExhibitTexture};
        }"""),flush=True)
        raise
def snap(page,stem):
    page.screenshot(path=str(OUT/(stem+'.png')),timeout=60000)
    return page.evaluate("""()=>{const d=document.documentElement.dataset;const c=document.querySelector('#garden');return {dpr:devicePixelRatio,canvas:[c.width,c.height],viewport:[innerWidth,innerHeight],scale:c.width/innerWidth,renderer:d.renderer,instances:d.sceneInstances,triangles:d.sceneTriangles,submittedTriangles:d.sceneSubmittedTriangles,quality:d.sceneQuality,frameP95:d.sceneFrameP95,cpuSubmitMs:d.sceneCpuSubmitMs,gpuMs:d.sceneGpuMs,cullScans:d.sceneCullScans,instanceUploads:d.sceneInstanceUploads,motionEngine:d.sceneMotionEngine,motionInstances:d.sceneMotionInstances,boardRebuilds:d.sceneBoardRebuilds,renderedFPS:d.sceneRenderedFPS,exhibit:d.sceneExhibit,texture:d.sceneExhibitTexture,camera:d.sceneCamera}}""")
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True,**({'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if engine=='chromium' else {}))
    report=[]
    for width,height in [(390,844),(1440,810)]:
        for version in ['baseline','candidate']:
            ctx=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=3 if width<700 else 1,has_touch=width<700,is_mobile=width<700)
            if version=='candidate' and width<700:
                boot=ctx.new_page()
                boot.route('**/lab/cinematic-controller.mjs*',lambda route:route.abort())
                boot.goto('http://127.0.0.1:8094/candidate/preview/',wait_until='load')
                startup=boot.evaluate("""()=>({mode:document.documentElement.dataset.renderer,poster:getComputedStyle(document.querySelector('#garden-poster')).backgroundImage,canvas:getComputedStyle(document.querySelector('#garden')).opacity})""")
                assert startup['mode']=='boot' and 'url(' not in startup['poster'] and startup['canvas']=='0',startup
                boot.close()
            page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            stem=f'{engine}-{width}-{version}'
            page.goto('http://127.0.0.1:8094/'+version+'/preview/',wait_until='load')
            wait(page,"()=>document.documentElement.dataset.renderer==='webgl2'")
            if version=='candidate':
                assert page.evaluate("""()=>!getComputedStyle(document.querySelector('#garden-poster')).backgroundImage.includes('url(')""")
            wait(page,"()=>Number(document.documentElement.dataset.sceneShot)>.95")
            home=snap(page,stem+'-home')
            if version=='candidate' and width<700:
                assert home['dpr']==3 and home['scale']>=1.84,home
                assert page.locator('#night-sky .studio-dust path').count()==44
                assert page.locator('#night-sky .starlight-band path').count()==3
                assert page.locator('#night-sky .odyssey-nebula path').count()==4
                assert page.locator('#night-sky .odyssey-nebula ellipse').count()==3
                assert page.locator('#night-sky .astral-depth path').count()==3
                assert page.locator('#night-sky .astral-depth ellipse').count()==2
                assert page.locator('.studio-process-labels text').count()==4
                assert page.locator('#services [data-studio-service]').count()==5
            report.append({'stem':stem,'home':home})
            if version=='candidate':
                page.evaluate("""()=>window.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',clientX:innerWidth*.45,clientY:innerHeight*.72,bubbles:true}))""")
                wait(page,"()=>{const d=document.documentElement.dataset;return Number(d.sceneRippleStrength)>.5&&Number(d.sceneInteraction)>.02}")
                report.append({'stem':stem,'case':'nature-touch','stats':snap(page,stem+'-touch')})
                page.evaluate("""()=>window.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',bubbles:true}))""")
                wait(page,"()=>Number(document.documentElement.dataset.sceneRippleStrength)===0")
            for i,key in enumerate(['account','nails','chopa']):
                action=page.locator('[data-project='+key+']')
                if version=='candidate':
                    assert action.evaluate("e=>e.closest('article').dataset.gallery")==key
                # Capture a genuine mid-unfurl frame in the same scroll route.
                # At 0.39 viewport before the centre, storyboard lift is ~0.5.
                if i==0:
                    action.evaluate("e=>{const r=e.closest('article').getBoundingClientRect();scrollBy({top:r.top+r.height*.46-innerHeight*.86,behavior:'instant'})}")
                    wait(page,"()=>{const d=document.documentElement.dataset;const q=Number(d.sceneExhibitRise);return d.sceneExhibit==='0'&&q>.25&&q<.75&&Number(d.sceneBoardTriangles)>0}")
                    report.append({'stem':stem,'case':'account-opening','stats':snap(page,stem+'-opening')})
                action.evaluate("e=>{const r=e.closest('article').getBoundingClientRect();scrollBy({top:r.top+r.height*.46-innerHeight*.47,behavior:'instant'})}")
                wait(page,"i=>{const d=document.documentElement.dataset;return d.sceneExhibit===String(i)&&Number(d.sceneExhibitRise)>.95&&Number(d.sceneExhibitApproach)>.85&&d.sceneExhibitTexture==='true'}",i)
                stats=snap(page,stem+'-'+key)
                if version=='candidate' and width<700:
                    assert stats['scale']>=1.84,stats
                report.append({'stem':stem,'case':key,'stats':stats})
            if version=='candidate':
                assert page.locator('[data-studio-slot]').count()==9
                page.locator('[data-studio-slot="0"]').evaluate("e=>{const r=e.getBoundingClientRect();scrollBy({top:r.top+r.height*.5-innerHeight*.47,behavior:'instant'})}")
                wait(page,"()=>{const d=document.documentElement.dataset;return d.sceneBoardChapter==='2'&&d.sceneStudio==='0'&&Number(d.sceneBoardRise)>.9&&Number(d.sceneStudioApproach)>.85&&Number(d.sceneBoardTriangles)>0&&d.sceneExhibitTexture==='true'}")
                report.append({'stem':stem,'case':'service-phone','stats':snap(page,stem+'-service')})
                assert page.locator('[data-studio-slot="0"] .studio-slot-action').get_attribute('href')=='#studio-service-1'
                page.locator('[data-studio-slot="0"] .studio-slot-action').click(timeout=60000)
                wait(page,"()=>document.getElementById('studio-service-1').open&&location.hash==='#studio-service-1'")
                # The fragment changes before the native smooth scroll completes.
                # Poll synchronously. A Promise resolving false is still truthy to
                # the poller, so it can return while the row is several screens away.
                wait(page,"""()=>{
                    const row=document.getElementById('studio-service-1');
                    const top=row.getBoundingClientRect().top;
                    const inset=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
                    const gap=parseFloat(getComputedStyle(row).scrollMarginTop)||0;
                    return row.open&&(Math.abs(top-inset-gap)<2||Math.abs(top-gap)<2);
                }""")
                # Let the details toggle and layout invalidation finish before measuring
                # the process slot below it. The renderer still has to meet every gate.
                page.locator('#studio-service-1').evaluate("""async row=>{
                    const closed=new Promise(resolve=>row.addEventListener('toggle',resolve,{once:true}));
                    row.open=false;
                    await closed;
                    await new Promise(resolve=>requestAnimationFrame(resolve));
                }""")
                page.locator('[data-studio-slot="7"]').evaluate("e=>{const r=e.getBoundingClientRect();scrollBy({top:r.top+r.height*.5-innerHeight*.47,behavior:'instant'})}")
                wait(page,"()=>{const d=document.documentElement.dataset;return d.sceneBoardChapter==='3'&&d.sceneStudio==='7'&&Number(d.sceneBoardRise)>.9&&Number(d.sceneStudioApproach)>.85&&Number(d.sceneBoardTriangles)>0&&d.sceneExhibitTexture==='true'}")
                report.append({'stem':stem,'case':'process-assembly','stats':snap(page,stem+'-process')})
            assert not errors,errors
            ctx.close()
    (OUT/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
    browser.close()
