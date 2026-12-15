"""Owner-directed native scroll and permanent touch-responsive meadow."""
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path("continuous-test-results");OUT.mkdir(exist_ok=True)
URL="http://127.0.0.1:8083/preview/"
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    for mobile in [True,False]:
        label="mobile" if mobile else "desktop"
        ctx=browser.new_context(bypass_csp=True,viewport={"width":390 if mobile else 1440,"height":844 if mobile else 810},device_scale_factor=1,has_touch=mobile,is_mobile=mobile,record_video_dir=str(OUT),record_video_size={"width":390 if mobile else 960,"height":844 if mobile else 540})
        page=ctx.new_page();errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL,wait_until="load")
        page.wait_for_function("document.documentElement.dataset.navigation==='continuous' && document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
        sky=page.locator("#night-sky")
        assert sky.get_attribute("aria-hidden")=="true"
        assert sky.locator("circle").count()>=300
        assert sky.evaluate("e=>getComputedStyle(e).pointerEvents==='none' && e.nextElementSibling.id==='garden'")
        assert sky.locator(".sky-comet-flight").count()==2
        assert sky.locator(".sky-comet-flight").first.evaluate("e=>getComputedStyle(e).animationDelay==='7s'")
        assert sky.locator(".sky-comet-flight").last.evaluate("e=>getComputedStyle(e).animationDelay==='31s'")
        assert page.locator(".stage-controls").count()==0
        assert not page.locator("#home .round").is_visible()
        assert page.locator("#home .hero-content").evaluate("e=>getComputedStyle(e,'::before').content==='none'")
        assert page.evaluate("document.documentElement.scrollHeight>innerHeight*2 && document.documentElement.scrollWidth<=innerWidth")
        def fixed():
            return page.locator("#garden").evaluate("e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return Math.abs(b.top)<1&&Math.abs(b.left)<1&&Math.abs(b.height-innerHeight)<2&&s.position==='fixed'&&s.transform==='none'}")
        def shot(name):
            assert fixed()
            assert float(page.evaluate("document.documentElement.dataset.sceneIllumination"))>.70
            assert page.evaluate("document.documentElement.dataset.renderer==='webgl2'")
            page.screenshot(path=str(OUT/f"{label}-{name}.png"))
        page.wait_for_function("Number(document.documentElement.dataset.sceneShot)>.7",timeout=60000)
        shot("home")
        start_flight=page.evaluate("Number(document.documentElement.dataset.sceneFlight)")
        start_camera=page.evaluate("document.documentElement.dataset.sceneCamera")
        page.wait_for_function("(t)=>Math.abs(Number(document.documentElement.dataset.sceneFlight)-t)>.25",arg=start_flight,timeout=30000)
        assert page.evaluate("scrollY===0")
        assert page.evaluate("document.documentElement.dataset.sceneCamera")!=start_camera
        shot("idle-flight")
        assert page.evaluate("Number(document.documentElement.dataset.meadowRecede)===0")
        assert page.locator('#home').evaluate("e=>e.offsetHeight>=innerHeight-2")
        initial_depth=page.evaluate("Number(document.documentElement.dataset.sceneRailDepth)")
        assert initial_depth<.08
        assert page.evaluate("!document.documentElement.outerHTML.includes('data:image/webp;base64,')")
        assert page.locator('#process .process-diagram svg').count()==4
        page.evaluate("window.__garden= document.querySelector('#garden')")
        if mobile:
            cdp=ctx.new_cdp_session(page)
            def touch(kind,x=0,y=0):
                cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[] if kind in ["touchEnd","touchCancel"] else [{"x":x,"y":y,"id":1}]})
            touch("touchStart",25,700)
            for y in [650,570,490,410,330,240]:
                touch("touchMove",25,y);page.wait_for_timeout(65)
            touch("touchEnd")
        else:
            page.mouse.wheel(0,650)
        page.wait_for_function("scrollY>100",timeout=30000)
        shot("native-scroll")
        page.wait_for_function("Number(document.documentElement.dataset.scenePosition)>0",timeout=30000)
        assert page.evaluate("Number(document.documentElement.dataset.sceneFlow)>=0 && Number(document.documentElement.dataset.sceneFlow)<=.971")
        assert page.evaluate("Number(document.documentElement.dataset.sceneWake)>=0 && Number(document.documentElement.dataset.sceneWake)<=1")
        for n in ["works","services","process","contact"]:
            page.locator("#"+n).evaluate("e=>window.scrollTo({top:e.getBoundingClientRect().top+scrollY-80,behavior:'instant'})")
            page.wait_for_timeout(850)
            page.wait_for_function("(id)=>Number(document.getElementById(id).dataset.chapterPhase)>.8",arg=n,timeout=30000)
            shot(n)
            assert page.locator('#'+n).evaluate("e=>{const c=document.querySelector('#garden');return Number(getComputedStyle(e.closest('main')).zIndex)>Number(getComputedStyle(c).zIndex)}")
            if n=='works':
                page.wait_for_function("Number(document.documentElement.dataset.sceneRailDepth)< -2.20",timeout=30000)
                shot('meadow-travel-works')
                assert page.evaluate("Number(document.documentElement.dataset.sceneFieldCover)>.9")
                page.wait_for_function("document.querySelector('#meadow-traces path').getAttribute('d')?.length>50")
                assert page.locator('[data-motion-scene=works]').evaluate("e=>e.hasAttribute('data-layer')")
            if n=='contact':
                page.wait_for_function("Number(document.documentElement.dataset.sceneRailDepth)< -3.70",timeout=30000)
                shot('meadow-travel-finale')
            if n=='services':
                scene=page.locator('[data-motion-scene=services]')
                scene.scroll_into_view_if_needed()
                page.wait_for_function("Number(document.querySelector('[data-motion-scene=services]').dataset.motionPhase)>.25")
                page.wait_for_function("Number(document.documentElement.dataset.sceneBoardTriangles)>0 && document.documentElement.dataset.worldBoardChapter==='2'",timeout=30000)
                shot('service-cinematic')
                for kind,count in [('sites',3),('motion',2)]:
                    action=page.locator('[data-meadow-service="'+kind+'"]:not([hidden])')
                    action.wait_for(state='visible',timeout=30000)
                    if mobile:
                        action.tap()
                    else:
                        action.focus()
                        page.keyboard.press('Enter')
                    dialog=page.locator('#modal[data-kind=service][open]')
                    dialog.wait_for(state='visible')
                    assert dialog.locator('.service-dialog-list article').count()==count
                    assert dialog.locator('#service-discuss').is_visible()
                    page.wait_for_function("document.documentElement.dataset.sceneActive==='false'")
                    paused=page.evaluate("document.documentElement.dataset.scenePaints")
                    page.wait_for_timeout(350)
                    assert page.evaluate("document.documentElement.dataset.scenePaints")==paused

                    page.keyboard.press('Escape')
                    page.wait_for_function("(kind)=>document.activeElement?.dataset.meadowService===kind || document.activeElement?.matches('#services [data-service-group='+kind+'] summary')",arg=kind)
                    page.wait_for_function("(old)=>Number(document.documentElement.dataset.scenePaints)>Number(old)",arg=paused)

                assert page.locator('.scene-scan path').count()==1
                row=page.locator('#services details').first
                summary=row.locator('summary')
                summary.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                page.wait_for_function("document.querySelector('#services>.reveal:last-child').dataset.layerOpen && Number(document.querySelector('#services>.reveal:last-child').dataset.layerOpen)>.75")
                assert row.evaluate("e=>{const s=getComputedStyle(e.parentElement);return s.translate==='none'&&s.scale==='none'}")
                assert row.evaluate("e=>Number(e.dataset.rowPhase)>.7")
                summary.click()
                page.wait_for_function("document.querySelector('#services details').open",timeout=15000)
                assert row.locator('.service-visual').is_visible()
                page.wait_for_function("[...document.querySelectorAll('#services details[open] .service-geometry>*')].every(e=>Math.abs(parseFloat(getComputedStyle(e).strokeDashoffset))<.002)",timeout=30000)
                shot('service-story')
                summary.click()
                page.wait_for_function("!document.querySelector('#services details').open",timeout=15000)
            if n=='process':
                scene=page.locator('[data-motion-scene=process]')
                scene.scroll_into_view_if_needed()
                page.wait_for_function("Number(document.querySelector('[data-motion-scene=process]').dataset.motionPhase)>.25")
                page.wait_for_function("Number(document.documentElement.dataset.sceneBoardTriangles)>0 && document.documentElement.dataset.worldBoardChapter==='3'",timeout=30000)
                shot('process-cinematic')
                assert page.locator('.build-trace path').count()==2
                page.locator('#process .step').first.scroll_into_view_if_needed()
                page.wait_for_function("Number(document.querySelector('#process .step').dataset.stepDraw)>.20")
                assert page.locator('#process .step').count()==4
                assert page.locator('#process .step').first.evaluate("e=>Number(e.dataset.stepDraw)>.20")
                page.locator('#process .step').last.scroll_into_view_if_needed()
                page.wait_for_timeout(450)
                assert page.locator('#process .step').last.evaluate("e=>Number(e.dataset.stepDraw)>.20")
                shot('process-detail')
            if n=='works':
                scene=page.locator('[data-motion-scene=works]')
                scene.scroll_into_view_if_needed()
                page.wait_for_function("Number(document.querySelector('[data-motion-scene=works]').dataset.motionPhase)>.25",timeout=30000)
                page.wait_for_function("document.documentElement.dataset.sceneBoardsReady==='true' && Number(document.documentElement.dataset.sceneBoardTriangles)>0 && document.documentElement.dataset.worldBoardChapter==='1'",timeout=30000)
                shot('work-cinematic')
                start_flight=page.evaluate("Number(document.documentElement.dataset.sceneFlight)")
                page.wait_for_function("(t)=>Math.abs(Number(document.documentElement.dataset.sceneFlight)-t)>.20",arg=start_flight,timeout=30000)
                assert page.evaluate("Number(document.documentElement.dataset.sceneBoardTriangles)>0")
                shot('work-flight')
                assert page.locator('[data-motion-scene=works]>svg').evaluate("e=>getComputedStyle(e).visibility==='hidden'")
                assert page.locator('.frame-flower use').count()==6
                assert page.locator('[data-motion-scene=works]').evaluate("e=>Number(e.style.getPropertyValue('--assembly'))>=0 && Number(e.style.getPropertyValue('--assembly'))<=1")
                assert page.evaluate("Number(document.documentElement.dataset.meadowRecede)>.8")
                assert page.locator('.chapter-handoff').count()==4
                assert page.locator('#works').evaluate("e=>getComputedStyle(e).backgroundImage==='none'")
                assert page.locator('#works .project').first.evaluate("e=>getComputedStyle(e).backgroundImage.includes('rgba')")
                page.locator('.chopa-project').scroll_into_view_if_needed()
                page.wait_for_function("document.querySelector('.chopa-cover').complete && document.querySelector('.chopa-cover').naturalWidth===920")
                cover=page.locator('.chopa-art')
                cover.scroll_into_view_if_needed()
                if not mobile:
                    cover.hover(position={'x':40,'y':40})
                    page.wait_for_function("document.querySelector('.chopa-project').dataset.opticActive==='true'",timeout=30000)
                    assert cover.locator('xpath=..').evaluate("e=>parseFloat(e.style.getPropertyValue('--optic-x'))>=0")
                    page.mouse.move(2,2)
                    page.wait_for_function("document.querySelector('.chopa-project').dataset.opticActive==='false'",timeout=30000)
                page.wait_for_function("document.querySelector('.chopa-art').dataset.windVisible==='true' && getComputedStyle(document.querySelector('.portfolio-stem')).animationPlayState==='running'",timeout=30000)
                assert cover.locator('.portfolio-stem').count()==6
                before=cover.locator('.portfolio-stem').first.evaluate("e=>getComputedStyle(e).transform")
                page.wait_for_function("(old)=>getComputedStyle(document.querySelector('.portfolio-stem')).transform!==old",arg=before,timeout=30000)
                page.screenshot(path=str(OUT/f'{label}-chopa-wind-a.png'))
                page.wait_for_timeout(900)
                page.screenshot(path=str(OUT/f'{label}-chopa-wind-b.png'))
                page.screenshot(path=str(OUT/f'{label}-chopa-cover.png'))
        page.wait_for_function("document.querySelector('.chopa-art').dataset.windVisible==='false' && getComputedStyle(document.querySelector('.portfolio-stem')).animationPlayState==='paused'",timeout=30000)
        assert page.evaluate("document.documentElement.dataset.sceneActive==='true' && window.__garden===document.querySelector('#garden')")
        assert page.evaluate("[...document.querySelectorAll('main>section')].every(e=>getComputedStyle(e).position!=='fixed')")
        before=page.evaluate("document.documentElement.dataset.scenePaints")
        page.wait_for_function("(old)=>Number(document.documentElement.dataset.scenePaints)>Number(old)",arg=before,timeout=30000)
        page.wait_for_function("Number(document.documentElement.dataset.sceneRippleStrength)===0",timeout=30000)
        if mobile:
            touch("touchStart",18,inner_y:=int(844*.70));page.wait_for_function("Number(document.documentElement.dataset.sceneRippleStrength)>.5",timeout=30000);touch("touchEnd")
        else:
            page.mouse.click(15,600)
            page.wait_for_function("Number(document.documentElement.dataset.sceneRippleStrength)>.5",timeout=30000)
        page.wait_for_function("Number(document.documentElement.dataset.sceneRippleAge)>.20 && Number(document.documentElement.dataset.sceneRippleStrength)>.5",timeout=30000)
        shot("contact-touch")
        page.locator("#brief").click()
        assert page.locator("#brief-form").is_visible()
        page.locator("dialog .close").click()
        page.locator("#works").evaluate("e=>window.scrollTo({top:e.getBoundingClientRect().top+scrollY-80,behavior:'instant'})")
        page.locator("[data-project=account]").click()
        assert page.locator("dialog").is_visible()
        assert page.locator('dialog .case-story article').count()==2
        assert page.locator('dialog .case-feature-list span').count()==3
        assert page.locator('dialog').get_attribute('aria-labelledby')=='modal-title'
        page.wait_for_function("[...document.querySelectorAll('dialog .case-detail img')].every(i=>i.complete&&i.naturalWidth>0)")
        page.wait_for_function("[...document.querySelectorAll('dialog .case-head,dialog .case-detail,dialog .case-story')].every(e=>Number(getComputedStyle(e).opacity)>.98)",timeout=30000)
        page.screenshot(path=str(OUT/f'{label}-case-story.png'))
        page.locator("dialog .close").click()
        page.wait_for_function("!document.querySelector('#modal').open && document.body.style.overflow==='' && document.activeElement?.dataset.project==='account'")
        page.locator('[data-project=chopa]').scroll_into_view_if_needed()
        page.wait_for_function("Number(document.querySelector('.chopa-project').dataset.layerOpen)>.7")
        page.locator('[data-project=chopa]').click()
        page.wait_for_function("document.querySelector('#modal').open && document.querySelector('#modal-title')?.textContent.trim()==='MADE BY CHOPA'",timeout=30000)
        page.wait_for_function("[...document.querySelectorAll('dialog .case-detail img')].length===2 && [...document.querySelectorAll('dialog .case-detail img')].every(i=>i.complete&&i.naturalWidth>0)")
        assert page.locator('dialog .case-links a').count()==3
        page.wait_for_function("[...document.querySelectorAll('dialog .case-head,dialog .case-detail,dialog .case-story')].every(e=>Number(getComputedStyle(e).opacity)>.98)",timeout=30000)
        page.screenshot(path=str(OUT/f'{label}-chopa-story.png'))
        page.locator('dialog .close').click()
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        page.wait_for_function("scrollY===0 && Number(document.documentElement.dataset.scenePosition)<.05",timeout=60000)
        page.wait_for_function("Number(document.querySelector('#works').dataset.chapterPhase)<.2")
        page.wait_for_function("Math.abs(Number(document.documentElement.dataset.sceneRailDepth))<.08 && Number(document.documentElement.dataset.sceneWindDirection)<0",timeout=60000)
        page.wait_for_function("Number(document.documentElement.dataset.sceneBoardTriangles)===0")
        shot("reverse")
        assert page.evaluate("Number(document.documentElement.dataset.sceneFieldCover)<.05")
        assert page.evaluate("Number(document.documentElement.dataset.meadowRecede)===0")
        assert page.locator('#home .hero-content').evaluate("e=>Number(getComputedStyle(e).opacity)>.98")
        assert not errors,errors
        print(label,"native scroll, fixed live garden, contact ripple, reverse and dialog checks passed",flush=True)
        ctx.close()
    page=browser.new_page(bypass_csp=True,viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(URL)
    page.wait_for_function("document.documentElement.dataset.sceneActive==='false'")
    page.locator("#services").scroll_into_view_if_needed()
    assert page.evaluate("scrollY>100")
    assert page.evaluate("Number(document.documentElement.dataset.sceneFlight)===0")
    assert page.evaluate("Number(document.documentElement.dataset.sceneRailDepth)===0 && Number(document.documentElement.dataset.sceneFlow)===0 && Number(document.documentElement.dataset.sceneWake)===0")
    assert page.locator("#services .split-heading").evaluate("e=>getComputedStyle(e).opacity==='1'")
    assert not page.locator("#home .round").is_visible()
    assert page.locator('#process .step').first.evaluate("e=>getComputedStyle(e).getPropertyValue('--step-draw').trim()==='1'")
    assert page.locator('[data-motion-scene=services]').evaluate("e=>getComputedStyle(e).getPropertyValue('--scene-phase').trim()==='1'")
    assert page.locator(".glass-light").first.evaluate("e=>getComputedStyle(e).display==='none'")
    assert page.locator(".portfolio-stem").first.evaluate("e=>getComputedStyle(e).animationName==='none'")
    page.screenshot(path=str(OUT/"reduced-motion.png"))
    browser.close()
