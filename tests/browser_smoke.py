"""Browser regression suite. Run against an HTTP-served checkout."""
import os
from pathlib import Path
import base64
from playwright.sync_api import sync_playwright

BASE = os.environ.get("CHOPA_BASE_URL", "http://127.0.0.1:8080/").rstrip("/")
OUT = Path(os.environ.get("CHOPA_TEST_OUT", "test-results"))
OUT.mkdir(parents=True, exist_ok=True)
URL = BASE + "/preview/?mode=document"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    for name,w,h in [("desktop",1440,810),("mobile",390,844),("fullhd",1920,1080),("landscape",844,390)]:
        page=browser.new_page(bypass_csp=True,viewport={"width":w,"height":h},device_scale_factor=1,has_touch=(name=="mobile"),is_mobile=(name=="mobile"))
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(URL,wait_until="load")
        page.wait_for_function("['webgl2','canvas2d'].includes(document.documentElement.dataset.renderer)")
        page.wait_for_timeout(1200)
        assert page.locator(".scene-intro").evaluate("e=>getComputedStyle(e).pointerEvents")=="none"
        renderer=page.evaluate("document.documentElement.dataset.renderer")
        assert not page.evaluate("document.documentElement.scrollWidth>innerWidth")
        page.screenshot(path=str(OUT/f"{name}.png"))
        if name in ("desktop","mobile"):
            # Freeze only the graphics scheduler, retain the actual rendered backdrop.
            page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
            sub=page.locator(".hero p")
            sub.scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            fg=sub.evaluate("e=>getComputedStyle(e).color")
            original=sub.screenshot(path=str(OUT/f"hero-subtitle-{name}.png"))
            old=sub.evaluate("""e=>{const before=e.getAttribute('style');e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important');return before}""")
            backdrop=sub.screenshot()
            sub.evaluate("(e,old)=>old===null?e.removeAttribute('style'):e.setAttribute('style',old)",old)
            page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            contrast=page.evaluate("""async ({a,b,fg})=>{
                async function pixels(src){
                    const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();
                    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
                    const x=c.getContext('2d');x.drawImage(img,0,0);return x.getImageData(0,0,c.width,c.height).data;
                }
                const A=await pixels(a),B=await pixels(b),F=fg.match(/[0-9.]+/g).slice(0,3).map(Number);
                const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
                const L=lum(F),ratios=[];
                for(let i=0;i<A.length;i+=4){
                    const p=[A[i],A[i+1],A[i+2]],q=[B[i],B[i+1],B[i+2]];
                    if(p.every((v,k)=>Math.abs(v-F[k])<28)&&Math.max(...p.map((v,k)=>Math.abs(v-q[k])))>45){
                        const l=lum(q);ratios.push((Math.max(L,l)+.05)/(Math.min(L,l)+.05));
                    }
                }
                ratios.sort((x,y)=>x-y);return {samples:ratios.length,p05:ratios[Math.floor(ratios.length*.05)]||0,min:ratios[0]||0};
            }""",{"a":base64.b64encode(original).decode(),"b":base64.b64encode(backdrop).decode(),"fg":fg})
            print("Hero subtitle sampled contrast",name,contrast,flush=True)
            assert contrast["samples"]>30 and contrast["p05"]>=4.5,contrast
        if name=="desktop":
            page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
            page.wait_for_timeout(350)
            hidden_paints=page.evaluate("document.documentElement.dataset.scenePaints")
            page.wait_for_timeout(650)
            assert page.evaluate("document.documentElement.dataset.scenePaints")==hidden_paints
            page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            page.wait_for_function("(old)=>Number(document.documentElement.dataset.scenePaints)>Number(old)",arg=hidden_paints,timeout=30000)
            assert page.locator("#garden").count()==1
            print("Visibility stop/resume passed",flush=True)
            page.mouse.move(w*.57,h*.75)
            page.wait_for_function("Number(document.documentElement.dataset.sceneInteraction)>.2",timeout=30000)
            page.evaluate("window.scrollTo({top:innerHeight*.46,behavior:'instant'})")
            page.wait_for_function("Math.abs(Number(document.documentElement.dataset.sceneProgress)-.5)<.06",timeout=60000)
            page.screenshot(path=str(OUT/"cinematic-midpoint.png"))
            page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
            page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04",timeout=60000)
        page.evaluate("window.scrollTo({top:innerHeight*1.1,behavior:'instant'})")
        try:
            page.wait_for_function("document.documentElement.dataset.sceneProgress==='1.000' && document.documentElement.dataset.sceneActive==='false'",timeout=60000)
        except Exception:
            print("Document settle diagnostic",name,page.evaluate("()=>({scrollY,hero:document.querySelector('.hero').offsetHeight,viewport:innerHeight,dataset:{...document.documentElement.dataset}})"),flush=True)
            raise
        page.wait_for_timeout(400)
        paints=page.evaluate("document.documentElement.dataset.scenePaints")
        page.wait_for_timeout(400)
        assert page.evaluate("document.documentElement.dataset.scenePaints")==paints,"settled scene still painting"
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04")
        if name=="mobile":
            cdp=page.context.new_cdp_session(page)
            cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":w*.62,"y":h*.75}]})
            page.wait_for_function("Number(document.documentElement.dataset.sceneInteraction)>.15",timeout=30000)
            cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            page.wait_for_function("Number(document.documentElement.dataset.sceneInteraction)<.04",timeout=30000)
            cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":w*.65,"y":h*.83}]})
            for y in [h*.72,h*.60,h*.48,h*.36]:
                cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":w*.65,"y":y}]})
                page.wait_for_timeout(70)
            cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            page.wait_for_function("scrollY>30",timeout=15000)
            page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
            page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04",timeout=60000)
            cdp.detach()
            print("Touch deformation, release and native swipe passed",flush=True)
        if w<701:
            page.locator("#menu-toggle").tap() if name=="mobile" else page.locator("#menu-toggle").click()
            assert page.locator("#site-nav").is_visible()
            page.keyboard.press("Escape")
            assert not page.locator("#site-nav").is_visible()
            assert page.locator("#menu-toggle").evaluate("e=>e===document.activeElement")
            page.locator("#menu-toggle").focus()
            page.keyboard.press("Enter")
            assert page.locator("#menu-toggle").get_attribute("aria-expanded")=="true"
            link=page.locator("#site-nav a[href='#works']")
            link.focus()
            page.keyboard.press("Enter")
            page.wait_for_function("""()=>document.querySelector("#site-nav a[href='#works']").getAttribute('aria-current')==='location'""")
            assert not page.locator("#site-nav").is_visible()
            print("Keyboard and touch navigation passed",flush=True)
        if name in ("desktop","mobile"):
            page.locator(".real-case img").last.scroll_into_view_if_needed()
            page.wait_for_function("[...document.querySelectorAll('.real-case img')].every(i=>i.complete&&i.naturalWidth>0)")
            page.locator(".project").first.scroll_into_view_if_needed()
            page.wait_for_timeout(650)
            assert not page.evaluate("document.documentElement.scrollWidth>innerWidth")
            # Measure layout, not the deliberate hover transform.
            page.mouse.move(0,0)
            boxes=page.locator(".project").evaluate_all("es=>es.map(e=>({x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth}))")
            print("Gallery layout",name,boxes,flush=True)
            if name=="desktop":
                assert abs(boxes[0]["y"]-boxes[1]["y"])<3 and boxes[0]["w"]>400,boxes
                page.locator(".project").first.hover()
                page.wait_for_timeout(700)
                page.locator(".project").first.screenshot(path=str(OUT/"gallery-desktop-hover.png"))
                page.mouse.move(0,0)
                button=page.locator("[data-project=account]")
                button.focus()
                page.keyboard.press("Enter")
                assert page.locator("dialog").is_visible()
                page.keyboard.press("Escape")
                assert button.evaluate("e=>e===document.activeElement")
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                print("Gallery desktop hover and keyboard activation passed",flush=True)
            else:
                assert boxes[1]["y"]>boxes[0]["y"] and boxes[0]["w"]>280,boxes
            page.locator("#works").screenshot(path=str(OUT/f"gallery-{name}.png"))
            page.locator("#process").scroll_into_view_if_needed()
            page.wait_for_timeout(800)
            steps=page.locator("#process .step")
            assert steps.count()==4
            sizes=steps.evaluate_all("es=>es.map(e=>({x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth,h:e.offsetHeight,text:e.innerText,overflow:e.scrollWidth>e.clientWidth+2}))")
            assert all(x["text"] and not x["overflow"] for x in sizes),sizes
            assert len({x["y"] for x in sizes})==(1 if name=="desktop" else 2),sizes
            page.locator("#process").screenshot(path=str(OUT/f"process-{name}.png"))
            print("Process layout",name,sizes,flush=True)
            if name=="desktop":
                action=page.locator(".hero .round")
                action.scroll_into_view_if_needed()
                action.focus()
                assert action.evaluate("e=>getComputedStyle(e).outlineStyle==='solid'&&parseFloat(getComputedStyle(e).outlineWidth)>=2")
                action.hover()
                page.wait_for_timeout(400)
                assert action.evaluate("e=>getComputedStyle(e).boxShadow!=='none'")
                # Scroll/hover can move the anchor relative to the pointer;
                # use its actual settled center and verify :active before sampling.
                action.scroll_into_view_if_needed()
                page.wait_for_timeout(350)
                box=action.bounding_box()
                page.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
                page.mouse.down()
                page.wait_for_function("document.querySelector('.hero .round').matches(':active')")
                page.wait_for_function("new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.hero .round')).transform).a<.98")
                transform=action.evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).a")
                page.mouse.up()
                assert .91<=transform<=.98,transform
                print("Focus, hover and active feedback passed",flush=True)
        if name=="mobile":
            page.locator(".real-case img").last.scroll_into_view_if_needed()
            page.locator("#works").scroll_into_view_if_needed()
            page.wait_for_function("[...document.querySelectorAll(\'.real-case img\')].length===4 && [...document.querySelectorAll(\'.real-case img\')].every(i=>i.complete&&i.naturalWidth>0)")
            page.screenshot(path=str(OUT/"real-cases-mobile.png"))
            page.locator("[data-project=account]").tap()
            assert page.locator("dialog").is_visible()
            assert page.locator('#shot-mobile img').is_visible()
            page.locator('.case-formats [aria-controls=shot-desktop]').click()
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
                const snap=(bloom,contact=.62,interaction=[0,0,0],time=0,neon=0)=>{
                    const stats=r.draw(cam,time,'hybrid',{bloom,contact,interaction,neon});
                    const pixels=new Uint8Array(c.width*c.height*4);
                    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                    return {stats,pixels,png:c.toDataURL('image/png')};
                };
                try{
                    const off=snap(0,0),on=snap(.24,0),shadow=snap(0,.62),wind=snap(0,0,[0,0,0],1.7),touch=snap(0,0,[0,-.55,1],0),lit=snap(.43,.62,[0,0,0],0,.68);
                    let changed=0,halo=0,opaque=0,peak=0,shadowed=0,windChanged=0,touchChanged=0,neonChanged=0,neonHalo=0;
                    for(let i=0;i<off.pixels.length;i+=4){
                        const a=off.pixels,b=on.pixels;
                        if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)changed++;
                        if(a[i+3]===0&&b[i+3]>3)halo++;
                        if(a[i+3]===255&&b[i+3]===255)opaque++;
                        peak=Math.max(peak,b[i],b[i+1],b[i+2]);
                        if(Math.max(Math.abs(a[i]-lit.pixels[i]),Math.abs(a[i+1]-lit.pixels[i+1]),Math.abs(a[i+2]-lit.pixels[i+2]))>12)neonChanged++;
                        if(a[i+3]===0&&lit.pixels[i+3]>6)neonHalo++;
                        if(a[i+3]===255&&shadow.pixels[i+3]===255&&a[i]+a[i+1]+a[i+2]-shadow.pixels[i]-shadow.pixels[i+1]-shadow.pixels[i+2]>5)shadowed++;
                        if(Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-wind.pixels[i+k])))>8)windChanged++;
                        if(Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-touch.pixels[i+k])))>8)touchChanged++;
                    }
                    c.width=320;c.height=180;
                    const resized=r.draw(cameraFor(320,180),0,'hybrid',{bloom:.24});
                    const cheap=r.draw(cameraFor(320,180),0,'near',{bloom:.24});
                    return {off:off.stats,on:on.stats,changed,halo,opaque,peak,resized,cheap,
                        shadow:shadow.stats,shadowed,windChanged,touchChanged,neonChanged,neonHalo,litPng:lit.png,offPng:off.png,onPng:on.png,shadowPng:shadow.png,windPng:wind.png,touchPng:touch.png,error:gl.getError()};
                }finally{r.dispose()}
            }""")
            assert not optics["off"]["bloom"] and optics["on"]["bloom"],optics["on"]
            assert optics["on"]["postCalls"]==3 and optics["on"]["calls"]==optics["off"]["calls"]
            assert optics["changed"]>100 and optics["halo"]>20 and optics["opaque"]>100 and optics["peak"]>100
            assert optics["resized"]["bloom"] and not optics["cheap"]["bloom"] and optics["error"]==0
            assert optics["shadow"]["contact"] and not optics["shadow"]["bloom"] and optics["shadow"]["postCalls"]==1
            assert not optics["off"]["contact"] and not optics["cheap"]["contact"]
            assert optics["shadowed"]>20 and optics["windChanged"]>100 and optics["touchChanged"]>20,optics["shadowed"]
            assert optics["neonChanged"]>500 and optics["neonHalo"]>50,optics["neonChanged"]
            for key,filename in [("litPng","nocturnal-neon.png"),("offPng","optics-no-bloom.png"),("onPng","optics-bloom.png"),("shadowPng","optics-contact.png"),("windPng","cinematic-wind.png"),("touchPng","cinematic-touch.png")]:
                (OUT/filename).write_bytes(base64.b64decode(optics[key].split(",",1)[1]))
            print("Optical and motion ablation", {k:v for k,v in optics.items() if not k.endswith("Png")},flush=True)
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
    page=browser.new_page(bypass_csp=True,viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='canvas2d'")
    assert page.locator(".scene-intro").evaluate("e=>getComputedStyle(e).display")=="none"
    assert page.locator(".hero .round").evaluate("e=>getComputedStyle(e).transitionDuration.split(',').every(s=>parseFloat(s)===0)")
    page.locator("#menu-toggle").click()
    page.locator("#site-nav a[href='#works']").click()
    page.locator("[data-project=account]").click()
    assert page.locator("dialog").is_visible()
    page.keyboard.press("Escape")
    page.locator("details.service-row summary").first.click()
    assert page.locator("details.service-row").first.evaluate("e=>e.open")
    page.locator("#brief").click()
    assert page.locator("#brief-form").is_visible()
    page.context.grant_permissions(["clipboard-read","clipboard-write"])
    page.locator("#brief-form input[name=name]").fill("QA")
    page.locator("#brief-form input[name=contact]").fill("qa@example.invalid")
    page.locator("#brief-form textarea[name=idea]").fill("Test only")
    page.locator("#brief-form button[type=submit]").click()
    page.wait_for_function("document.querySelector('#status').textContent.includes('Бриф скопирован')||document.querySelector('#status textarea')!==null")
    page.keyboard.press("Escape")
    assert page.evaluate("document.documentElement.dataset.sceneProgress")=="0.000"
    assert page.evaluate("document.documentElement.dataset.sceneActive")=="false"
    print("Reduced motion: navigation, case, service and brief copy passed",flush=True)
    page.screenshot(path=str(OUT/"reduced-motion.png"))
    page.close()
    page=browser.new_page(bypass_csp=True,viewport={"width":390,"height":844},java_script_enabled=False)
    page.goto(URL,wait_until="load")
    assert page.locator(".hero h1").is_visible()
    assert page.locator("details.service-row summary").count()==5
    assert page.locator("#garden-poster").is_visible()
    page.screenshot(path=str(OUT/"no-js.png"))
    page.close()
    page=browser.new_page(bypass_csp=True,viewport={"width":390,"height":844},reduced_motion="reduce")
    page.add_init_script("HTMLCanvasElement.prototype.getContext=function(){return null}")
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='poster'")
    assert page.locator("#garden-poster").is_visible()
    page.screenshot(path=str(OUT/"poster.png"))
    page.close()
    # 0.55: actual sequential exhibits replaced the old projected twin-board
    # portfolio. Test every real case, its decoded high-resolution artwork,
    # visible native CTA, focus return, reverse and removal at the hero.
    for name,w,h in [("desktop",1440,810),("mobile",390,844)]:
        page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=1,has_touch=(name=="mobile"),is_mobile=(name=="mobile"))
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(BASE+"/preview/",wait_until="load")
        page.wait_for_function("()=>document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
        for i,(key,title) in enumerate([("account","БУХ-ИННОВАЦИЯ"),("nails","ATELIER NOIR"),("chopa","MADE BY CHOPA")]):
            action=page.locator("[data-project="+key+"]")
            action.evaluate("e=>{const r=e.closest('article').getBoundingClientRect();scrollBy({top:r.top+r.height*.46-innerHeight*.47,behavior:'instant'})}")
            page.wait_for_function("(i)=>{const d=document.documentElement.dataset;return d.sceneExhibit===String(i)&&Number(d.sceneExhibitRise)>.95&&Number(d.sceneExhibitApproach)>.85&&Number(d.sceneBoardTriangles)>0&&d.sceneExhibitTexture==='true'}",arg=i,timeout=90000)
            assert action.is_visible()
            # The caption deliberately follows the portal arrival; wait for its
            # original opacity requirement rather than assuming it at approach .85.
            page.wait_for_function("(key)=>Number(getComputedStyle(document.querySelector('[data-project='+key+']').closest('.info')).opacity)>.85",arg=key,timeout=30000)
            assert action.evaluate("e=>Number(getComputedStyle(e.closest('.info')).opacity)>.85")
            page.screenshot(path=str(OUT/f"world-case-{name}-{key}.png"))
            if name=="mobile":action.tap()
            else:
                action.focus()
                page.keyboard.press("Enter")
            page.locator("dialog[open]").wait_for(state="visible")
            assert title in page.locator("#modal-title").inner_text()
            page.keyboard.press("Escape")
            page.locator("dialog").wait_for(state="hidden")
            assert action.evaluate("e=>document.activeElement===e")
        action=page.locator("[data-project=account]")
        action.evaluate("e=>{const r=e.closest('article').getBoundingClientRect();scrollBy({top:r.top+r.height*.46-innerHeight*.47,behavior:'instant'})}")
        page.wait_for_function("()=>document.documentElement.dataset.sceneExhibit==='0'&&Number(document.documentElement.dataset.sceneExhibitRise)>.95",timeout=90000)
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        page.wait_for_function("()=>document.documentElement.dataset.sceneExhibit==='-1'&&Number(document.documentElement.dataset.sceneBoardTriangles)===0",timeout=90000)
        assert not errors,errors
        page.close()
        print("Sequential high-resolution case controls",name,"passed",flush=True)
    browser.close()
