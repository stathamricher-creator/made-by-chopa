"""Browser regression suite. Run against an HTTP-served checkout."""
import os
from pathlib import Path
import base64
from playwright.sync_api import sync_playwright

BASE = os.environ.get("CHOPA_BASE_URL", "http://127.0.0.1:8080/").rstrip("/")
OUT = Path(os.environ.get("CHOPA_TEST_OUT", "test-results"))
OUT.mkdir(parents=True, exist_ok=True)
URL = BASE + "/preview/"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    for name,w,h in [("desktop",1440,810),("mobile",390,844),("fullhd",1920,1080),("landscape",844,390)]:
        page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=1,has_touch=(name=="mobile"),is_mobile=(name=="mobile"))
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(URL,wait_until="load")
        page.wait_for_function("['webgl2','canvas2d'].includes(document.documentElement.dataset.renderer)")
        page.wait_for_timeout(1200)
        assert page.locator(".scene-intro").evaluate("e=>getComputedStyle(e).pointerEvents")=="none"
        renderer=page.evaluate("document.documentElement.dataset.renderer")
        assert not page.evaluate("document.documentElement.scrollWidth>innerWidth")
        page.screenshot(path=str(OUT/f"{name}.png"))
        page.evaluate("window.scrollTo({top:innerHeight*1.1,behavior:'instant'})")
        page.wait_for_function("document.documentElement.dataset.sceneProgress==='1.000' && document.documentElement.dataset.sceneActive==='false'",timeout=60000)
        page.wait_for_timeout(400)
        paints=page.evaluate("document.documentElement.dataset.scenePaints")
        page.wait_for_timeout(400)
        assert page.evaluate("document.documentElement.dataset.scenePaints")==paints,"settled scene still painting"
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04")
        if w<701:
            page.locator("#menu-toggle").tap() if name=="mobile" else page.locator("#menu-toggle").click()
            assert page.locator("#site-nav").is_visible()
            page.keyboard.press("Escape")
            assert not page.locator("#site-nav").is_visible()
        if name=="mobile":
            page.locator(".real-case img").last.scroll_into_view_if_needed()
            page.locator("#works").scroll_into_view_if_needed()
            page.wait_for_function("[...document.querySelectorAll(\'.real-case img\')].length===4 && [...document.querySelectorAll(\'.real-case img\')].every(i=>i.complete&&i.naturalWidth>0)")
            page.screenshot(path=str(OUT/"real-cases-mobile.png"))
            page.locator("[data-project=account]").click()
            assert page.locator("dialog").is_visible()
            page.wait_for_function("[...document.querySelectorAll(\'.case-detail img\')].length===2 && [...document.querySelectorAll(\'.case-detail img\')].every(i=>i.complete&&i.naturalWidth>0)")
            page.keyboard.press("Escape")
            assert not page.locator("dialog").is_visible()
            assert page.locator("[data-project=account]").evaluate("e=>e===document.activeElement")
            page.locator("details.service-row summary").first.click()
            assert page.locator("details.service-row").first.evaluate("e=>e.open")
            page.locator("#brief").click()
            assert page.locator("#brief-form").is_visible()
            page.keyboard.press("Escape")
            page.locator("#motion-control").click()
            page.wait_for_function("document.documentElement.dataset.sceneProgress==='0.000'")
            assert page.evaluate("document.documentElement.dataset.motion")=="paused"
            page.set_viewport_size({"width":844,"height":390})
            page.wait_for_timeout(500)
            assert not page.evaluate("document.documentElement.scrollWidth>innerWidth")
            assert page.evaluate("document.documentElement.dataset.renderer") in ["webgl2","canvas2d"]
            page.screenshot(path=str(OUT/"mobile-rotated.png"))
        if name=="desktop" and renderer=="webgl2":
            # Isolate a frozen camera: the same field with bloom disabled/enabled.
            optics=page.evaluate("""async ()=>{
                const {createRenderer}=await import('../lab/field-renderer.mjs');
                const {createField,groupField,cameraFor}=await import('../lab/field-layout.mjs');
                const {createFlowerMesh}=await import('../lab/botanical-mesh.mjs');
                const c=document.createElement('canvas');c.width=640;c.height=360;
                const r=createRenderer(c,groupField(createField()),createFlowerMesh);
                const gl=c.getContext('webgl2'),cam=cameraFor(c.width,c.height);
                const snap=(bloom)=>{
                    const stats=r.draw(cam,0,'hybrid',{bloom});
                    const pixels=new Uint8Array(c.width*c.height*4);
                    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                    return {stats,pixels,png:c.toDataURL('image/png')};
                };
                try{
                    const off=snap(0),on=snap(.24);
                    let changed=0,halo=0,opaque=0,peak=0;
                    for(let i=0;i<off.pixels.length;i+=4){
                        const a=off.pixels,b=on.pixels;
                        if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)changed++;
                        if(a[i+3]===0&&b[i+3]>3)halo++;
                        if(a[i+3]===255&&b[i+3]===255)opaque++;
                        peak=Math.max(peak,b[i],b[i+1],b[i+2]);
                    }
                    c.width=320;c.height=180;
                    const resized=r.draw(cameraFor(320,180),0,'hybrid',{bloom:.24});
                    const cheap=r.draw(cameraFor(320,180),0,'near',{bloom:.24});
                    return {off:off.stats,on:on.stats,changed,halo,opaque,peak,resized,cheap,
                        offPng:off.png,onPng:on.png,error:gl.getError()};
                }finally{r.dispose()}
            }""")
            assert not optics["off"]["bloom"] and optics["on"]["bloom"],optics["on"]
            assert optics["on"]["postCalls"]==3 and optics["on"]["calls"]==optics["off"]["calls"]
            assert optics["changed"]>100 and optics["halo"]>20 and optics["opaque"]>100 and optics["peak"]>100
            assert optics["resized"]["bloom"] and not optics["cheap"]["bloom"] and optics["error"]==0
            for key,filename in [("offPng","optics-no-bloom.png"),("onPng","optics-bloom.png")]:
                (OUT/filename).write_bytes(base64.b64decode(optics[key].split(",",1)[1]))
            print("Optical bloom ablation", {k:v for k,v in optics.items() if not k.endswith("Png")},flush=True)
            can_lose=page.evaluate("""()=>{const gl=document.querySelector('#garden').getContext('webgl2');const ext=gl.getExtension('WEBGL_lose_context');if(!ext)return false;window.__testLoss=ext;ext.loseContext();return true}""")
            if can_lose:
                page.wait_for_function("document.documentElement.dataset.renderer==='canvas2d'")
                page.evaluate("window.__testLoss.restoreContext()")
                page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'",timeout=15000)
                print("context loss and restore passed",flush=True)
            else: print("context loss extension unavailable",flush=True)
        assert not errors,errors
        print(name,renderer,flush=True)
        if name=="desktop" and os.getenv("CHOPA_REQUIRE_GPU")=="1": assert renderer=="webgl2","WebGL2 required"
        page.close()
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='canvas2d'")
    assert page.locator(".scene-intro").evaluate("e=>getComputedStyle(e).display")=="none"
    page.locator("#menu-toggle").click()
    page.locator("#site-nav a[href='#works']").click()
    page.locator("[data-project=account]").click()
    assert page.locator("dialog").is_visible()
    page.keyboard.press("Escape")
    page.locator("details.service-row summary").first.click()
    assert page.locator("details.service-row").first.evaluate("e=>e.open")
    page.locator("#brief").click()
    assert page.locator("#brief-form").is_visible()
    page.keyboard.press("Escape")
    assert page.evaluate("document.documentElement.dataset.sceneProgress")=="0.000"
    page.screenshot(path=str(OUT/"reduced-motion.png"))
    page.close()
    page=browser.new_page(viewport={"width":390,"height":844},java_script_enabled=False)
    page.goto(URL,wait_until="load")
    assert page.locator(".hero h1").is_visible()
    assert page.locator("details.service-row summary").count()==5
    assert page.locator("#garden-poster").is_visible()
    page.screenshot(path=str(OUT/"no-js.png"))
    page.close()
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.add_init_script("HTMLCanvasElement.prototype.getContext=function(){return null}")
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='poster'")
    assert page.locator("#garden-poster").is_visible()
    page.screenshot(path=str(OUT/"poster.png"))
    page.close()
    browser.close()
