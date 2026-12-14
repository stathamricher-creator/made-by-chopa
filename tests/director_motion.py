"""Short real-browser cinematic acceptance. The video is a software-rendered capture, not a physical GPU benchmark."""
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path("director-test-results");OUT.mkdir(exist_ok=True)
URL="http://127.0.0.1:8082/preview/?mode=document"
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"])
    context=browser.new_context(viewport={"width":960,"height":540},record_video_dir=str(OUT),record_video_size={"width":960,"height":540})
    page=context.new_page();errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL,wait_until="load")
    page.wait_for_function("document.documentElement.dataset.renderer==='webgl2'",timeout=60000)
    page.wait_for_function("Number(document.documentElement.dataset.scenePollen)===180 && Number(document.documentElement.dataset.sceneGroundTriangles)>20000",timeout=30000)
    first=page.evaluate("document.documentElement.dataset.sceneCamera")
    page.screenshot(path=str(OUT/"opening.png"))
    page.wait_for_function("Number(document.documentElement.dataset.sceneShot)>.7",timeout=60000)
    end=page.evaluate("document.documentElement.dataset.sceneCamera")
    assert end!=first,(first,end)
    assert page.evaluate("scrollY===0")
    page.screenshot(path=str(OUT/"settled-hero.png"))
    for t in [.3,.53,.65,1]:
        page.evaluate("(t)=>window.scrollTo({top:document.querySelector('.hero').offsetHeight*.92*t,behavior:'instant'})",t)
        page.wait_for_function("(t)=>Math.abs(Number(document.documentElement.dataset.sceneProgress)-t)<.035",arg=t,timeout=60000)
        if t==.53:
            assert float(page.evaluate("document.documentElement.dataset.sceneLift"))>.90
        if t==1:
            assert float(page.evaluate("document.documentElement.dataset.sceneLift"))<.02
        page.screenshot(path=str(OUT/f"scroll-{t}.png"))
    page.wait_for_function("document.documentElement.dataset.sceneActive==='false'",timeout=60000)
    paint=page.evaluate("document.documentElement.dataset.scenePaints")
    page.wait_for_timeout(600)
    assert page.evaluate("document.documentElement.dataset.scenePaints")==paint
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    page.wait_for_function("Number(document.documentElement.dataset.sceneProgress)<.04",timeout=60000)
    assert not errors,errors
    print("Autonomous shot, depth-aware pollen, three scroll stops and reverse passed",first,end,flush=True)
    # Record the full page route: section-dependent case depth and final reveal.
    page.evaluate("window.scrollTo({top:document.querySelector('#works').offsetTop,behavior:'instant'})")
    page.locator(".project").first.scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('.project').dataset.caseShot!==undefined")
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT/"gallery-arrival.png"))
    art=page.locator(".project .art").first
    art.hover(position={"x":30,"y":30})
    page.wait_for_function("parseFloat(document.querySelector('.project').style.getPropertyValue('--tilt-y'))!==0")
    page.screenshot(path=str(OUT/"gallery-pointer.png"))
    page.mouse.move(0,0)
    page.wait_for_function("parseFloat(document.querySelector('.project').style.getPropertyValue('--tilt-y'))===0")
    for section in ["services","process","contact"]:
        page.locator("#"+section).scroll_into_view_if_needed()
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT/f"route-{section}.png"))
    page.wait_for_function("Number(document.querySelector('#contact').dataset.finaleShot)>.7")
    assert page.locator(".finale-art svg").is_visible()
    page.locator("#brief").click()
    assert page.locator("dialog").is_visible()
    page.keyboard.press("Escape")
    assert not page.locator("dialog").is_visible()
    print("Full route, case pointer choreography and final CTA passed",flush=True)
    # Frozen same-camera terrain ablation and LOD comparison; timings are
    # synchronous software GPU draw+finish, not physical-device FPS.
    metrics=page.evaluate("""async ()=>{
      const {createRenderer}=await import('../lab/field-renderer.mjs');
      const {createCinematicField,directedCamera,groupField}=await import('../lab/field-layout.mjs');
      const {createFlowerMesh}=await import('../lab/botanical-mesh.mjs');
      const c=document.createElement('canvas');c.width=640;c.height=360;
      const r=createRenderer(c,groupField(createCinematicField()),createFlowerMesh),gl=c.getContext('webgl2');
      const cam=directedCamera(640,360,0,0,0,4.2);
      const opts={bloom:.46,contact:.62,neon:.72,pollen:0};
      function snap(mode,terrain){
        const o={...opts,terrain,adaptiveGlow:true};
        r.draw(cam,2,mode,o);gl.finish();
        let stats,times=[];
        for(let i=0;i<5;i++){const t=performance.now();stats=r.draw(cam,2,mode,o);gl.finish();times.push(performance.now()-t)}
        const pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return {stats,times,pixels,png:c.toDataURL('image/png')};
      }
      try{
        const bare=snap('hybrid',false),ground=snap('hybrid',true),near=snap('near',true),sprites=snap('sprites',true);
        let covered=0,changed=0;
        for(let i=0;i<bare.pixels.length;i+=4){
          if(bare.pixels[i+3]<8&&ground.pixels[i+3]>245)covered++;
          if(Math.max(...[0,1,2].map(k=>Math.abs(bare.pixels[i+k]-ground.pixels[i+k])))>8)changed++;
        }
        const summary=v=>({stats:v.stats,times:v.times,png:v.png});
        return {bare:summary(bare),ground:summary(ground),near:summary(near),sprites:summary(sprites),covered,changed,error:gl.getError()};
      }finally{r.dispose()}
    }""")
    import base64
    for name in ['bare','ground','near','sprites']:
        item=metrics[name]
        (OUT/f"field-{name}.png").write_bytes(base64.b64decode(item.pop("png").split(",",1)[1]))
    assert metrics["covered"]>1000 and metrics["changed"]>1000 and metrics["error"]==0,metrics
    assert metrics["ground"]["stats"]["groundTriangles"]>20000
    assert metrics["ground"]["stats"]["triangles"]>metrics["near"]["stats"]["triangles"]>metrics["sprites"]["stats"]["triangles"]
    print("Terrain and LOD ablation",metrics,flush=True)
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
        page.wait_for_function("Number(document.querySelector('.project').dataset.caseShot)===1 && Number(document.querySelector('#contact').dataset.finaleShot)===1")
        page.screenshot(path=str(OUT/f"{name}-reduced.png"))
        print(name,"reduced motion and layout passed",flush=True)
        page.close()
    browser.close()
