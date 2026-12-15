"""A/B mobile-sized Playwright WebKit/Chromium, NOT physical Safari/iPhone.
Real browser tap for projected controls; synthetic touch events and timed
programmatic scroll (not native device momentum). Never bypass CSP.
"""
import json,sys,time,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('mobile-perf-results');OUT.mkdir(exist_ok=True)
engine=sys.argv[1]
# Use identical instrumentation for both versions; API wall time != GPU duration.
INIT="""(() => {
 const stats={calls:{},ms:{},bytes:{},frames:[],paint:0};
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
 let prev;function tick(t){if(prev!==undefined)stats.frames.push(t-prev);prev=t;requestAnimationFrame(tick)}requestAnimationFrame(tick);
})()"""
def wait(page,expression,timeout=60):
    deadline=time.monotonic()+timeout
    while not page.evaluate(expression):
        if time.monotonic()>deadline: raise AssertionError(expression)
        page.wait_for_timeout(100)
def snap(page):
    return page.evaluate("""() => {const p=window.__perfProbe,d=document.documentElement.dataset;return {calls:{...p.calls},ms:{...p.ms},bytes:{...p.bytes},frames:p.frames.length,paint:Number(d.scenePaints||0),tier:d.sceneTier,renderer:d.renderer,time:performance.now(),p95:d.sceneFrameP95,triangles:d.sceneSubmittedTriangles}}""")
def diff(page,old):
    new=snap(page)
    samples=page.evaluate("(i)=>window.__perfProbe.frames.slice(i)",old['frames'])
    def delta(k):return {n:round(v-old[k].get(n,0),3) for n,v in new[k].items() if v!=old[k].get(n,0)}
    return {'ms':round(new['time']-old['time'],2),'raf_count':len(samples),'raf_p50_ms':round(statistics.median(samples),2) if samples else None,'raf_p95_ms':round(sorted(samples)[int((len(samples)-1)*.95)],2) if samples else None,'paints':new['paint']-old['paint'],'renderer':new['renderer'],'tier':new['tier'],'submitted_triangles':new['triangles'],'api_calls':delta('calls'),'api_cpu_wall_ms':delta('ms'),'api_upload_bytes':delta('bytes')}
def scroll_to(page,selector):
    page.evaluate("""selector=>new Promise(resolve=>{const el=document.querySelector(selector);const r=el.getBoundingClientRect(),start=scrollY,end=selector==='#home'?0:Math.max(0,scrollY+r.top+(r.height-innerHeight)*.5),t=performance.now();function step(now){const p=Math.min(1,(now-t)/1800);window.scrollTo({top:start+(end-start)*p,behavior:'instant'});if(p<1)requestAnimationFrame(step);else resolve()}requestAnimationFrame(step)})""",selector)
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
        start=snap(page);scroll_to(page,'[data-motion-scene=works]')
        if first['renderer']=='webgl2':
            page.locator('[data-meadow-case=account]:not([hidden])').wait_for(state='visible',timeout=60000)
            result['phases']['portfolio_rise']=diff(page,start)
            page.screenshot(path=str(OUT/f'{version}-{trial}-works.png'),timeout=60000)
            start=snap(page);page.locator('[data-meadow-case=account]:not([hidden])').tap(timeout=30000)
            page.locator('dialog[open] #modal-title').wait_for(state='visible',timeout=30000)
            result['actions']['projected_case']=page.locator('#modal-title').inner_text()
            result['phases']['case_open']=diff(page,start)
            page.locator('dialog .close').tap()
        else:
            result['actions']['projected_case']='not available: '+str(first['renderer'])
            result['phases']['portfolio_rise']=diff(page,start)
        start=snap(page);scroll_to(page,'[data-motion-scene=services]')
        if first['renderer']=='webgl2':
            page.locator('[data-meadow-service=sites]:not([hidden])').wait_for(state='visible',timeout=60000)
            result['phases']['services_rise']=diff(page,start)
            page.screenshot(path=str(OUT/f'{version}-{trial}-services.png'),timeout=60000)
            page.locator('[data-meadow-service=sites]:not([hidden])').tap(timeout=30000)
            page.locator('dialog[open]').wait_for(state='visible',timeout=30000)
            result['actions']['projected_services']='opened'
            page.locator('dialog .close').tap()
        else:result['phases']['services_rise']=diff(page,start)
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
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True,**({'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if engine=='chromium' else {}))
    results=[test(browser,v,i) for i,v in enumerate(['baseline','candidate','candidate','baseline'])]
    browser.close()
    if not all(results):sys.exit(1)
