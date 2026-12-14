"""Gesture-stage regression, using actual Chromium touch events and no document scroll."""
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path("gesture-test-results");OUT.mkdir(exist_ok=True)
URL="http://127.0.0.1:8083/preview/?mode=stage"
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    context=browser.new_context(bypass_csp=True,viewport={"width":390,"height":844},device_scale_factor=1,has_touch=True,is_mobile=True,record_video_dir=str(OUT),record_video_size={"width":390,"height":844})
    page=context.new_page();errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.navigation==='stage' && document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
    cdp=context.new_cdp_session(page)
    def touch(kind,x=0,y=0):
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[] if kind in ["touchEnd","touchCancel"] else [{"x":x,"y":y,"id":1}]})
    def settle(n):
        page.wait_for_function("(n)=>Number(document.documentElement.dataset.sceneChapter)===n && Math.abs(Number(document.documentElement.dataset.scenePosition)-n)<.002",arg=n,timeout=60000)
        assert page.evaluate("scrollY===0")
        assert page.locator("main>section:not([inert])").count()==1
        assert float(page.locator("main>section:not([inert])").evaluate("e=>getComputedStyle(e).opacity"))>.99
    settle(0)
    assert page.locator('.stage-next').is_visible()
    assert page.locator('.stage-linear').is_visible()
    page.wait_for_function("Number(document.documentElement.dataset.sceneShot)>.7",timeout=60000)
    assert page.locator(".brand-symbol").is_visible()
    assert page.locator("#home .hero-content").evaluate("e=>getComputedStyle(e,'::before').content==='none'")
    assert page.locator("#home.hero p").evaluate("e=>getComputedStyle(e,'::before').content==='none'")
    page.wait_for_function("document.documentElement.dataset.sceneShot==='1.000'",timeout=60000)
    idle=page.evaluate("document.documentElement.dataset.sceneCamera")
    page.screenshot(path=str(OUT/"home.png"))
    page.wait_for_timeout(1600)
    assert page.evaluate("document.documentElement.dataset.sceneCamera")!=idle
    assert page.evaluate("scrollY===0")
    page.screenshot(path=str(OUT/"idle-motion.png"))
    # Inspect the actual GPU colors in an isolated frame, not UI text or CSS.
    colors=page.evaluate("""async ()=>{
      const {createRenderer}=await import('../lab/field-renderer.mjs');
      const {createCinematicField,directedCamera,groupField}=await import('../lab/field-layout.mjs');
      const {createFlowerMesh}=await import('../lab/botanical-mesh.mjs');
      const c=document.createElement('canvas');c.width=640;c.height=360;
      const gl=c.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
      const r=createRenderer(c,groupField(createCinematicField()),createFlowerMesh);
      const cam=directedCamera(640,360,0,0,0,4.2);
      try{
        const stats=r.draw(cam,2,'hybrid',{bloom:.57,neon:.90,terrain:true});
        const data=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
        const png=c.toDataURL();
        r.draw(cam,2,'hybrid',{bloom:.57,neon:.90,terrain:true,ripple:[-.35,-.65,.45,1],ripple2:[.4,-.4,.70,.9]});
        const wave=new Uint8Array(data.length);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,wave);
        let motionPixels=0;for(let i=0;i<data.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(data[i+k]-wave[i+k])))>12)motionPixels++}
        const wavePng=c.toDataURL();
        r.draw(cam,2,'hybrid',{bloom:.57,neon:.90,terrain:true,sceneFlow:[.5,1,1]});
        const flow=new Uint8Array(data.length);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,flow);
        let flowPixels=0;for(let i=0;i<data.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(data[i+k]-flow[i+k])))>12)flowPixels++}
        const flowPng=c.toDataURL();
        const wakeStats=r.draw(cam,2,'hybrid',{bloom:.57,neon:.90,terrain:true,meadowWake:[1,1]});
        const wake=new Uint8Array(data.length);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,wake);
        let wakePixels=0;for(let i=0;i<data.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(data[i+k]-wake[i+k])))>12)wakePixels++}
        const wakePng=c.toDataURL();
        let blue=0,white=0,other=0;
        for(let i=0;i<data.length;i+=4){
          const [rr,g,b,a]=data.subarray(i,i+4);
          if(a<240)continue;
          if(b>120&&b>rr*1.6&&b>g*1.17)blue++;
          if(Math.min(rr,g,b)>220&&Math.max(rr,g,b)-Math.min(rr,g,b)<35)white++;
          if(rr>145&&rr>b*1.25)other++;
        }
        return {blue,white,other,stats,png,wavePng,flowPng,flowPixels,motionPixels,wakePixels,wakePng,wakeStats,error:gl.getError()};
      }finally{r.dispose()}
    }""")
    import base64
    (OUT/"electric-blue-gpu.png").write_bytes(base64.b64decode(colors.pop("png").split(",",1)[1]))
    (OUT/"electric-blue-double-wave.png").write_bytes(base64.b64decode(colors.pop("wavePng").split(",",1)[1]))
    (OUT/'world-flow-gpu.png').write_bytes(base64.b64decode(colors.pop('flowPng').split(',',1)[1]))
    (OUT/'meadow-wake-gpu.png').write_bytes(base64.b64decode(colors.pop('wakePng').split(',',1)[1]))
    assert colors['wakePixels']>100,colors
    for k in ['calls','triangles','instances','postCalls','groundTriangles']:
        assert colors['wakeStats'][k]==colors['stats'][k],colors
    print("Electric blue GPU palette and wave ablation",colors,flush=True)
    assert colors['flowPixels']>1000,colors
    assert colors["motionPixels"]>1000,colors
    assert colors["blue"]>2000 and colors["white"]>50 and colors["other"]<colors["blue"]*.02 and colors["error"]==0,colors

    touch("touchStart",100,710)
    page.wait_for_function("Number(document.documentElement.dataset.sceneRippleStrength)>.5")
    touch("touchEnd")
    page.wait_for_function("Number(document.documentElement.dataset.sceneRippleAge)>.25 && Number(document.documentElement.dataset.sceneRippleStrength)>.5")
    page.screenshot(path=str(OUT/"released-wave.png"))
    page.wait_for_function("Number(document.documentElement.dataset.sceneRippleStrength)===0")
    touch("touchStart",38,670)
    page.wait_for_function("Number(document.documentElement.dataset.sceneInteraction)>.08",timeout=30000)
    page.screenshot(path=str(OUT/"touch-light.png"))
    for y in [635,590,540,470,400]:
        touch("touchMove",38,y)
        page.wait_for_timeout(70)
    page.wait_for_function("Number(document.documentElement.dataset.scenePosition)>.2 && Number(document.documentElement.dataset.scenePosition)<.8")
    assert float(page.locator("#home").evaluate("e=>getComputedStyle(e).opacity"))<.85
    assert abs(page.locator("#home").evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).m42"))<.01
    assert abs(page.locator("#works").evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).m42"))<.01
    assert page.locator('#home h1').evaluate("e=>getComputedStyle(e).translate==='none'")
    assert page.evaluate("[...document.querySelectorAll('main>section .reveal')].every(e=>getComputedStyle(e).transform==='none')")
    assert float(page.evaluate("document.documentElement.dataset.sceneFlow"))>.5
    page.screenshot(path=str(OUT/"drag.png"))
    for y in [360,330,300,270,240]:
        touch('touchMove',38,y);page.wait_for_timeout(70)
    page.screenshot(path=str(OUT/'world-handoff.png'))
    touch("touchEnd");settle(1)
    page.screenshot(path=str(OUT/"works.png"))
    works_camera=page.evaluate("document.documentElement.dataset.sceneCamera")
    page.wait_for_timeout(1400)
    assert page.evaluate("document.documentElement.dataset.sceneCamera")!=works_camera
    assert page.evaluate("document.documentElement.dataset.sceneActive==='true'")
    page.screenshot(path=str(OUT/"works-living.png"))
    continuity=page.evaluate("""async()=>{const {chapterIllumination}=await import('../lab/cinematic-controller.mjs');const {livingCamera}=await import('../lab/field-layout.mjs');let maxLight=0,maxCam=0,last,light;for(let i=0;i<=400;i++){const p=i/100,c=livingCamera(390,844,0,0,p,6,false),l=chapterIllumination(p);if(last){maxLight=Math.max(maxLight,Math.abs(l-light));maxCam=Math.max(maxCam,...['x','y','z','pitch','f'].map(k=>Math.abs(c[k]-last[k])))}last=c;light=l}return {maxLight,maxCam}}""")
    print('Continuous stage camera/light',continuity,flush=True)
    assert continuity['maxLight']<.02 and continuity['maxCam']<.10,continuity
    handoff=page.evaluate("""async()=>{const {spatialHandoff}=await import('../preview/stage.mjs');const {worldFlow}=await import('../lab/field-layout.mjs');let peak=0;for(let i=0;i<=400;i++){const p=i/100,f=worldFlow(p);peak=Math.max(peak,f.energy);for(let n=0;n<5;n++){const a=spatialHandoff(p,n);if(a.presence<0||a.presence>1||!Number.isFinite(a.depthScale))throw Error('invalid handoff')}}return {peak,start:worldFlow(0).energy,end:worldFlow(4).energy}}""")
    assert handoff['peak']>.99 and handoff['start']<.001 and handoff['end']<.001,handoff
    # A downward swipe at the top reverses the chapter.
    page.locator("#works").evaluate("e=>e.scrollTop=0")
    touch("touchStart",12,240)
    for y in [280,340,420,510]:
        touch("touchMove",12,y);page.wait_for_timeout(70)
    touch("touchEnd");settle(0)
    page.locator(".stage-next").tap();settle(1)
    page.locator("[data-project=account]").tap()
    assert page.locator("dialog").is_visible()
    page.locator("dialog .close").tap()
    assert not page.locator("dialog").is_visible()
    page.locator(".stage-next").tap();settle(2)
    page.locator("#services summary").first.tap()
    assert page.locator("#services details").first.evaluate("e=>e.open")
    page.locator(".stage-next").tap();settle(3)
    page.screenshot(path=str(OUT/"process-living.png"))
    page.locator(".stage-next").tap();settle(4)
    page.locator("#brief").tap()
    assert page.locator("#brief-form").is_visible()
    page.locator("dialog .close").tap()
    page.screenshot(path=str(OUT/"finale.png"))
    page.go_back();settle(3)
    assert not errors,errors
    print("Released wave decays; touch hold, live drag, forward/reverse, case, services, brief, history and zero document scroll passed",flush=True)
    context.close()
    page=browser.new_page(bypass_csp=True,viewport={"width":1440,"height":810},reduced_motion="reduce")
    page.goto(URL)
    page.wait_for_function("document.documentElement.dataset.navigation==='stage'")
    page.keyboard.press("ArrowDown")
    page.wait_for_function("document.documentElement.dataset.scenePosition==='1.0000'")
    page.locator(".stage-next").click()
    page.wait_for_function("document.documentElement.dataset.scenePosition==='2.0000'")
    assert page.evaluate("scrollY===0")
    page.locator(".stage-linear").click()
    assert "mode=document" in page.url
    assert page.evaluate("document.documentElement.dataset.navigation!== 'stage'")
    print("Reduced motion keyboard and document fallback passed",flush=True)
    browser.close()
