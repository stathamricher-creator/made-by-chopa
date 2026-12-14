"""Smoke test of the actual root release under a GitHub Pages project prefix."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get("CHOPA_RELEASE_URL","http://127.0.0.1:8081/made-by-chopa/")
OUT=Path("release-test-results");OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    for name,w,h in [("desktop",1440,810),("mobile",390,844)]:
        page=browser.new_page(viewport={"width":w,"height":h},has_touch=name=="mobile",is_mobile=name=="mobile")
        errors=[];bad=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("response",lambda resp:bad.append(resp.url) if resp.url.startswith(URL) and resp.status>=400 else None)
        assert page.goto(URL,wait_until="load").ok
        page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
        assert "Cinematic Preview" not in page.title()
        page.wait_for_function("Number(document.documentElement.dataset.sceneGroundTriangles)>20000 && Number(document.documentElement.dataset.scenePollen)===180",timeout=60000)
        assert page.locator(".hero h1").is_visible()
        assert float(page.evaluate("document.documentElement.dataset.sceneNeon"))>=.85
        assert page.locator("script[src*='release/0.19/cinematic-controller.mjs']").count()==1
        page.screenshot(path=str(OUT/f"{name}.png"))
        assert page.evaluate("document.documentElement.dataset.navigation==='stage' && scrollY===0")
        page.locator(".stage-next").click()
        page.wait_for_function("document.documentElement.dataset.scenePosition==='1.0000'")
        page.locator(".real-case img").last.scroll_into_view_if_needed()
        page.wait_for_function("[...document.querySelectorAll('.real-case img')].every(i=>i.complete&&i.naturalWidth>0)")
        page.locator("[data-project=account]").click()
        assert page.locator("dialog").is_visible()
        page.wait_for_function("[...document.querySelectorAll('.case-detail img')].length===2&&[...document.querySelectorAll('.case-detail img')].every(i=>i.complete&&i.naturalWidth>0)")
        page.keyboard.press("Escape")
        page.locator(".stage-next").click()
        page.wait_for_function("document.documentElement.dataset.scenePosition==='2.0000'")
        page.locator(".stage-next").click()
        page.wait_for_function("document.documentElement.dataset.scenePosition==='3.0000'")
        page.locator(".stage-next").click()
        page.wait_for_function("document.documentElement.dataset.scenePosition==='4.0000'")
        page.locator("#brief").click()
        assert page.locator("#brief-form").is_visible()
        assert "не подключена" in page.locator("#status").inner_text()
        page.keyboard.press("Escape")
        assert "не подключена" in page.locator("#contact p").inner_text()
        assert not errors,errors
        assert not bad,bad
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print(name,"root release passed",flush=True)
        page.close()
    page=browser.new_page(java_script_enabled=False,viewport={"width":390,"height":844})
    assert page.goto(URL).ok
    assert page.locator(".hero h1").is_visible() and page.locator("#garden-poster").is_visible()
    page.close();browser.close()
