"""A/B mobile-sized Playwright WebKit/Chromium, NOT physical Safari/iPhone.
Real browser tap for projected controls; synthetic touch events and timed
programmatic scroll (not native device momentum). Never bypass CSP.
"""
import json,sys,time,statistics,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('mobile-perf-results');OUT.mkdir(exist_ok=True)
engine=sys.argv[1]
# Use identical instrumentation for both versions; API wall time != GPU duration.
INIT="""(() => {
 const stats={calls:{},ms:{},bytes:{},frames:[],paintTimes:[],firstPaint:null};
 window.__perfProbe=stats;
 const proto=window.WebGL2RenderingContext?.prototype;
 if(proto)for(const name of ['bufferData','bufferSubData','texImage2D','texSubImage2D','drawElementsInstanced','drawArrays','compileShader','linkProgram']){
  const orig=proto[name];if(typeof orig!=='function')continue;
  proto[name]=function(...args){
   const t=performance.now();try{return orig.apply(this,args)}finally{
    const key=name==='bufferData'&&args[2]===this.DYNAMIC_DRAW?'dynamicBufferData':name;
    stats.calls[key]=(stats.calls[key]||0)+1;
    stats.ms[key]=(stats.ms[key]||0)+performance.now()-t;
    if(name==='bufferData'||name==='bufferSubData'){
     const a=args[name==='bufferData'?1:2];
     const bytes=typeof a==='number'?a:(args.length>=5?args[4]*(a?.BYTES_PER_ELEMENT||1):a?.byteLength||0);
     stats.bytes[key]=(stats.bytes[key]||0)+bytes;
    }
   }
  };
 }
 let lastPaint=0;new MutationObserver(()=>{const n=Number(document.documentElement?.dataset.scenePaints||0);if(n&&n!==lastPaint){lastPaint=n;const t=performance.now();stats.paintTimes.push(t);if(stats.firstPaint===null)stats.firstPaint=t;}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-scene-paints']});
 let prev;function tick(t){if(prev!==undefined)stats.frames.push(t-prev);prev=t;requestAnimationFrame(tick)}requestAnimationFrame(tick);
})()"""
def wait(page,expression,timeout=60):
    deadline=time.monotonic()+timeout
    while not page.evaluate(expression):
        if time.monotonic()>deadline: raise AssertionError(expression)
        page.wait_for_timeout(100)
def snap(page):
    return page.evaluate("""() => {const p=window.__perfProbe,d=document.documentElement.dataset;return {calls:{...p.calls},ms:{...p.ms},bytes:{...p.bytes},frames:p.frames.length,paintSamples:p.paintTimes.length,firstPaint:p.firstPaint,paint:Number(d.scenePaints||0),tier:d.sceneTier,renderer:d.renderer,time:performance.now(),p95:d.sceneFrameP95,triangles:d.sceneSubmittedTriangles}}""")
def diff(page,old):
    new=snap(page)
    samples=page.evaluate("(i)=>window.__perfProbe.frames.slice(i)",old['frames'])
    painted=page.evaluate("(i)=>{const a=window.__perfProbe.paintTimes.slice(Math.max(0,i-1));return a.slice(1).map((v,j)=>v-a[j])}",old['paintSamples'])
    def pct(a,q):return round(sorted(a)[int((len(a)-1)*q)],2) if a else None
    def delta(k):return {n:round(v-old[k].get(n,0),3) for n,v in new[k].items() if v!=old[k].get(n,0)}
    return {'ms':round(new['time']-old['time'],2),'raf_count':len(samples),'raf_p50_ms':round(statistics.median(samples),2) if samples else None,'raf_p95_ms':round(sorted(samples)[int((len(samples)-1)*.95)],2) if samples else None,'paints':new['paint']-old['paint'],'paint_p50_ms':pct(painted,.5),'paint_p95_ms':pct(painted,.95),'renderer':new['renderer'],'tier':new['tier'],'submitted_triangles':new['triangles'],'api_calls':delta('calls'),'api_cpu_wall_ms':delta('ms'),'api_upload_bytes':delta('bytes')}
def scroll_to(page,selector):
    page.evaluate("""selector=>new Promise(resolve=>{const el=document.querySelector(selector);const r=el.getBoundingClientRect(),start=scrollY,end=selector==='#home'?0:Math.max(0,scrollY+r.top+(el.matches('.project')?r.height*.46-innerHeight*.47:(r.height-innerHeight)*.5)),t=performance.now();function step(now){const p=Math.min(1,(now-t)/1800);window.scrollTo({top:start+(end-start)*p,behavior:'instant'});if(p<1)requestAnimationFrame(step);else resolve()}requestAnimationFrame(step)})""",selector)
def test(browser,version,trial):
    ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='no-preference')
    page=ctx.new_page();page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    result={'version':version,'trial':trial,'engine':engine,'phases':{},'actions':{},'errors':errors}
    try:
        page.goto('http://127.0.0.1:8092/'+version+'/preview/',wait_until='domcontentloaded',timeout=90000)
        wait(page,"['webgl2','canvas2d','poster'].includes(document.documentElement.dataset.renderer)")
        first=snap(page);result['first_ready']=first
        page.wait_for_timeout(1800);result['phases']['hero']=diff(page,first)
        page.screenshot(path=str(OUT/f'{version}-{trial}-hero.png'),timeout=60000)
        start=snap(page)
        page.evaluate("""()=>{const el=document.querySelector('#garden');for(const [i,x] of [35,85,145,205,265,325].entries()){setTimeout(()=>{const type=i===0?'touchstart':'touchmove';const t={identifier:1,target:el,clientX:x,clientY:550};const ev=new Event(type,{bubbles:true});Object.defineProperties(ev,{touches:{value:[t]},changedTouches:{value:[t]}});el.dispatchEvent(ev);},i*70)}setTimeout(()=>(()=>{const ev=new Event('touchend',{bubbles:true});Object.defineProperty(ev,'touches',{value:[]});el.dispatchEvent(ev)})(),500)}""")
        wait(page,"Number(document.documentElement.dataset.sceneRippleStrength)>.1",10)
        page.wait_for_timeout(1200);result['phases']['synthetic_swipe']=diff(page,start)
        cards=['#works .cards .project:nth-child('+str(i+1)+')' for i in range(3)]
        assert page.locator('#works .cards .project').count()==3
        for direction,order in [('forward',[0,1,2]),('reverse',[2,1,0])]:
            for i in order:
                start=snap(page);scroll_to(page,cards[i])
                if first['renderer']=='webgl2':
                    wait(page,f"Number(document.documentElement.dataset.sceneExhibit)==={i} && Number(document.documentElement.dataset.sceneExhibitRise)>.95",60)
                else:
                    page.wait_for_timeout(1200)
                result['phases'][f'{direction}_project_{i}']=diff(page,start)
                page.screenshot(path=str(OUT/f'{version}-{trial}-{direction}-{i}.png'),timeout=60000)
                if direction=='forward' and i==1:
                    start=snap(page);page.locator(cards[i]+' [data-project]').tap(timeout=30000)
                    page.locator('dialog[open] #modal-title').wait_for(state='visible',timeout=30000)
                    result['actions']['case']=page.locator('#modal-title').inner_text()
                    assert result['actions']['case']=='ATELIER NOIR'
                    result['phases']['case_open']=diff(page,start);page.locator('dialog .close').tap()
        start=snap(page);scroll_to(page,'#home');page.wait_for_timeout(1200)
        result['phases']['return_home']=diff(page,start);assert page.evaluate('scrollY<2')
        assert not errors,errors;result['route']='passed'
    except Exception as exc:
        result['route']='failed';result['failure']=str(exc)
        try:page.screenshot(path=str(OUT/f'{version}-{trial}-failure.png'),timeout=10000)
        except Exception:pass
    finally:
        (OUT/f'{engine}-{version}-{trial}.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));print(json.dumps(result,ensure_ascii=False),flush=True);ctx.close()
    return result['route']=='passed'
def fixed_frames(browser,version):
    ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='reduce')
    page=ctx.new_page();page.goto('http://127.0.0.1:8092/'+version+'/preview/',wait_until='load')
    # Deterministic production renderer, fixed time/camera/viewport/optics, exact
    # framebuffer bytes. This is a visual regression, not a timing benchmark.
    results=page.evaluate("""async version=>{
      const base='/'+version+'/lab/';
      const l=await import(base+'field-layout.mjs'),r=await import(base+'field-renderer.mjs'),m=await import(base+'botanical-mesh.mjs');
      const c=document.createElement('canvas');c.width=546;c.height=1182;
      const gl=c.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
      if(!gl)return {unavailable:true};
      const renderer=r.createRenderer(c,l.groupBotanicalField(l.createCinematicField()),m.createFlowerMesh);
      const opts={bloom:.43,contact:.62,neon:.90,adaptiveGlow:true,cull:true,cpuCull:true,botanical:true,terrain:true,pollen:.25,economy:true,exposure:.85,light:[-.55,.79,-.44]};
      const cam=l.meadowFlight(l.meadowCamera(c.width,c.height,0,0,1,4.2,false),1,4.2,false);
      // Load all actual same-origin atlas images before freezing the image.
      renderer.draw(cam,4.2,'hybrid',{...opts,boards:{chapter:1,rise:1,exhibit:0}});
      await Promise.all(['account-desktop.jpg','account-mobile.jpg','nails-desktop.jpg','chopa-cover.jpg'].map(file=>new Promise((resolve,reject)=>{const i=new Image();i.onload=resolve;i.onerror=reject;i.src='/'+version+'/preview/assets/cases/'+file;})));
      await new Promise(resolve=>setTimeout(resolve,300));
      const out=[];
      for(const [index,rise] of [[-1,0],[0,.5],[0,1],[1,.5],[1,1],[2,.5],[2,1],[-1,1]]){
        const view=index<0?cam:l.exhibitCamera(cam,index,1);
        const stats=renderer.draw(view,4.2,'hybrid',{...opts,boards:{chapter:index<0?2:1,rise,exhibit:index}});
        if(rise>0&&(!stats.boardsReady||stats.boardsFailed||!stats.boardTriangles))throw Error('missing board');
        const pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const png=c.toDataURL('image/png').split(',')[1];
        const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),b=>b.toString(16).padStart(2,'0')).join('');
        out.push({index,rise,sha,triangles:stats.triangles,boards:stats.boardTriangles,png});
      }
      renderer.dispose();return out;
    }""",version)
    ctx.close()
    if isinstance(results,dict):return results
    for i,frame in enumerate(results):
        (OUT/f'{engine}-{version}-fixed-{i}.png').write_bytes(base64.b64decode(frame.pop('png')))
    return results
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True,**({'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if engine=='chromium' else {}))
    results=[test(browser,v,i) for i,v in enumerate(['baseline','candidate','candidate','baseline'])]
    baseline=fixed_frames(browser,'baseline');candidate=fixed_frames(browser,'candidate')
    same=isinstance(baseline,list) and baseline==candidate
    report={'engine':engine,'fixed_rgba_equal':same,'baseline':baseline,'candidate':candidate}
    (OUT/f'{engine}-pixel-parity.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
    browser.close()
    if not all(results) or not same:sys.exit(1)
