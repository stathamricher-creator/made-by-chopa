"""Short real-browser cinematic acceptance. The video is a software-rendered capture, not a physical GPU benchmark."""
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path("director-test-results");OUT.mkdir(exist_ok=True)
URL="http://127.0.0.1:8082/preview/"
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    context=browser.new_context(viewport={"width":960,"height":540},record_video_dir=str(OUT),record_video_size={"width":960,"height":540})
    page=context.new_page();errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
    page.wait_for_function("Number(document.documentElement.dataset.scenePollen)===180",timeout=30000)
    first=page.evaluate("document.documentElement.dataset.sceneCamera")
    page.screenshot(path=str(OUT/"opening.png"))
    page.wait_for_function("Number(document.documentElement.dataset.sceneShot)>.7",timeout=60000)
    end=page.evaluate("document.documentElement.dataset.sceneCamera")
    assert end!=first,(first,end)
    assert page.evaluate("scrollY===0")
    page.screenshot(path=str(OUT/"settled-hero.png"))
    for t in [.3,.65,1]:
        page.evaluate("(t)=>window.scrollTo({top:document.querySelector('.hero').offsetHeight*.92*t,behavior:'instant'})",t)
        page.wait_for_function("(t)=>Math.abs(Number(document.documentElement.dataset.sceneProgress)-t)<.035",arg=t,timeout=60000)
        page.screenshot(path=str(OUT/f"scroll-{t}.png"))
    page.wait_for_function("document.documentElement.dataset.sceneActive==='false'",timeout=60000)
    paint=page.evaluate("document.documentElement.dataset.scenePaints")
    page.wait_for_timeout(600)
    assert page.evaluate("document.documentElement.dataset.scenePaints")==paint
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04",timeout=60000)
    assert not errors,errors
    print("Autonomous shot, depth-aware pollen, three scroll stops and reverse passed",first,end,flush=True)
    context.close()
    for name,w,h in [("mobile",390,844),("fullhd",1920,1080)]:
        page=browser.new_page(viewport={"width":w,"height":h},reduced_motion="reduce")
        page.goto(URL,wait_until="load")
        page.wait_for_function("document.documentElement.dataset.renderer==='canvas2d'",timeout=60000)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate("document.documentElement.dataset.sceneActive")== "false"
        link=page.locator(".hero .round")
        assert link.evaluate("e=>getComputedStyle(e).transitionDuration.split(',').every(s=>parseFloat(s)===0)")
        link.hover();page.mouse.down()
        assert link.evaluate("e=>getComputedStyle(e).transform==='none'")
        page.mouse.up()
        page.locator("#process").scroll_into_view_if_needed()
        assert page.locator("#process .step").count()==4
        page.screenshot(path=str(OUT/f"{name}-reduced.png"))
        print(name,"reduced motion and layout passed",flush=True)
        page.close()
    browser.close()
