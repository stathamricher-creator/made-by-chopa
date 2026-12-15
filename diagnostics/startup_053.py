"""First-screen A/B. Clean and separately instrumented copies; no production edits.
Cold = fresh browser process and context (not a cold OS/GPU driver cache).
Warm = reload same URL in same browser/context. Inspect resource transfer sizes.
CPU spans and browser rAF/scene-paint intervals are not GPU/device FPS.
"""
import json,sys,time,math,statistics,shutil,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ENGINE,MODE=sys.argv[1:3]
OUT=Path('startup-results');OUT.mkdir(exist_ok=True)
# Balanced sequence, independent fresh browser per pair. Prespecified 4 pairs
# per version, each cold navigation followed by warm reload in same context.
ORDER=['baseline','candidate','candidate','baseline','candidate','baseline','baseline','candidate']
WRAPS={
 'lab/field-layout.mjs':[
  ('export function createCinematicField(seed=2048,amount=1){','field.layout'),
  ('export function groupBotanicalField(rows){','field.group'),
  ('export function groupField(rows){','field.groupFallback')],
 'lab/botanical-mesh.mjs':[
  ('export function createFlowerMesh(species=0,detail=2){','geometry.mesh')],
 'lab/cinematic-controller.mjs':[
  ('function initGPU(){','controller.initGPU'),
  ('function frame(ms){','controller.frame')],
 'lab/field-renderer.mjs':[
  ('export function createRenderer(canvas,groups,meshFactory){','renderer.create'),
  ('function build(g,mesh,sprite){','geometry.upload'),
  ('function shader(type,source){','shader.compileAndCheck'),
  ('function postProgram(fragment){','shader.postProgram'),
  ('function preparePost(w,h){','post.prepare'),
  ('function selectInstances(a,enabled){','geometry.cullAndPack'),
  ('function draw(cam,time,mode,optics={}){','renderer.draw'),
  ('function finishPost(strength,contact,cam,neon,optics){','post.composite')],
 'lab/meadow.mjs':[('export function createMeadow(gl,compile){','geometry.terrainInit')],
 'lab/pollen.mjs':[('export function createPollen(gl,compile){','geometry.pollenInit')]
}
def instrument(src):
    dst=Path('trace-'+src)
    for name in ['lab','preview']:
        shutil.copytree(Path(src)/name,dst/name)
    for path,spec in WRAPS.items():
        p=dst/path;s=p.read_text()
        for signature,stage in spec:
            assert s.count(signature)==1,(path,signature)
            m=re.match(r'(export )?function (\w+)\((.*)\)\{',signature)
            export,name,args=m.groups(); impl='__diag_'+name
            # Wrapper and implementation share the original lexical scope.
            replacement=(export or '')+'function '+name+'(...args){const p=globalThis.__startupProbe;return p?p.span('+json.dumps(stage)+',()=>'+impl+'(...args)):'+impl+'(...args)}\nfunction '+impl+'('+args+'){'
            s=s.replace(signature,replacement,1)
        p.write_text(s)
    return dst.as_posix()
INIT=r"""(() => {
 const p={spans:[],raf:[],paints:[],longtasks:[],first:null,depth:0,active:true};
 p.span=function(name,fn){if(!p.active)return fn();const start=performance.now(),depth=p.depth++;try{return fn()}finally{p.depth--;p.spans.push({name,start,end:performance.now(),depth})}};
 window.__startupProbe=p;
 let last=0;
 new MutationObserver(()=>{const n=Number(document.documentElement?.dataset.scenePaints||0);
   if(n&&n!==last){last=n;const t=performance.now();p.paints.push(t);if(p.first===null)p.first=t;}}
 ).observe(document,{subtree:true,attributes:true,attributeFilter:['data-scene-paints']});
 let prev;function tick(t){if(!p.active)return;if(prev!==undefined)p.raf.push({end:t,dt:t-prev});prev=t;requestAnimationFrame(tick)}requestAnimationFrame(tick);
 if(window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
  new PerformanceObserver(list=>{for(const e of list.getEntries())p.longtasks.push({start:e.startTime,duration:e.duration})}).observe({type:'longtask',buffered:true});
 }
 if(__TRACE__){
  const gl=window.WebGL2RenderingContext?.prototype;
  if(gl)for(const name of ['compileShader','linkProgram','getShaderParameter','getProgramParameter','bufferData','bufferSubData','texImage2D','texSubImage2D','drawElementsInstanced','drawArrays','checkFramebufferStatus','getError']){
   const fn=gl[name];if(typeof fn!=='function')continue;
   gl[name]=function(...args){return p.span('gl.'+name,()=>fn.apply(this,args))}
  }
  const proto=HTMLCanvasElement.prototype,original=proto.getContext;
  proto.getContext=function(...args){return p.span('canvas.getContext.'+args[0],()=>original.apply(this,args))}
 }
})()""".replace('__TRACE__','true' if MODE=='trace' else 'false')
COLLECT="""() => {
 const p=window.__startupProbe;p.active=false;const d=document.documentElement.dataset;
 const nav=performance.getEntriesByType('navigation')[0];
 return {first:p.first,renderer:d.renderer,tier:d.sceneTier,triangles:d.sceneSubmittedTriangles,paints:p.paints,raf:p.raf,spans:p.spans,longtasks:p.longtasks,elapsed:performance.now(),
 navigation:nav?{responseStart:nav.responseStart,responseEnd:nav.responseEnd,domContentLoadedEventEnd:nav.domContentLoadedEventEnd,loadEventEnd:nav.loadEventEnd,transferSize:nav.transferSize,encodedBodySize:nav.encodedBodySize}:null,
 resources:performance.getEntriesByType('resource').map(e=>({name:e.name,initiator:e.initiatorType,start:e.startTime,responseEnd:e.responseEnd,duration:e.duration,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize,responseStatus:e.responseStatus,deliveryType:e.deliveryType}))};
}"""
def percentile(values,q):
    # Nearest rank with sample size; no interpolated fantasy when samples small.
    return round(sorted(values)[max(0,math.ceil(q*len(values))-1)],3) if values else None
def metrics(a):
    return {'n':len(a),'p50':percentile(a,.5),'p95':percentile(a,.95),'max':round(max(a),3) if a else None}
def summarize(raw):
    first=raw['first']
    if first is None: return {'error':'no scene paint'}
    # Same 2500ms post-first window for every trial. Startup rAF gaps are separate.
    interval=[b-a for a,b in zip(raw['paints'],raw['paints'][1:]) if b<=first+2500]
    raf=[e['dt'] for e in raw['raf'] if first<e['end']<=first+2500 and e['end']-e['dt']>=first]
    startup={}
    for s in raw['spans']:
        if s['end']>first:continue
        row=startup.setdefault(s['name'],{'calls':0,'inclusive_ms':0,'max_ms':0})
        dt=s['end']-s['start'];row['calls']+=1;row['inclusive_ms']+=dt;row['max_ms']=max(row['max_ms'],dt)
    # Inclusive categories nest; do not sum them as mutually exclusive.
    for row in startup.values():
        for k in ['inclusive_ms','max_ms']:row[k]=round(row[k],3)
    frames=[s for s in raw['spans'] if s['name']=='controller.frame'][:8]
    res=[e for e in raw['resources'] if e['start']<first]
    return {'first_scene_paint_ms':round(first,3),'renderer':raw['renderer'],'tier':raw['tier'],'triangles':raw['triangles'],
      'raf_after_first':metrics(raf),'scene_paint_intervals':metrics(interval),
      'startup_raf_gaps':metrics([e['dt'] for e in raw['raf'] if e['end']<=first]),
      'first_8_frame_cpu_ms':[round(s['end']-s['start'],3) for s in frames],
      'startup_spans_inclusive':startup,
      'resources_before_first':{'count':len(res),'transfer_bytes':sum(e['transferSize'] or 0 for e in res),'last_response_end_ms':round(max((e['responseEnd'] for e in res),default=0),3)},
      'navigation':raw['navigation'],'longtask_count':len(raw['longtasks'])}
def save_trace(raw,stem):
    # Trace-event format, openable in Chrome tracing/Perfetto. Clock is
    # navigation-relative and spans measure synchronous CPU wall time only.
    events=[{'name':s['name'],'cat':'app','ph':'X','ts':round(s['start']*1000),'dur':round((s['end']-s['start'])*1000),'pid':1,'tid':1,'args':{'depth':s['depth']}} for s in raw['spans']]
    events.extend({'name':'scenePaint','cat':'frame','ph':'i','s':'t','ts':round(t*1000),'pid':1,'tid':2} for t in raw['paints'])
    events.extend({'name':e['name'],'cat':'resource','ph':'X','ts':round(e['start']*1000),'dur':round(e['duration']*1000),'pid':1,'tid':3,'args':{'transferSize':e['transferSize']}} for e in raw['resources'])
    (OUT/(stem+'.trace.json')).write_text(json.dumps({'traceEvents':events,'displayTimeUnit':'ms'}))
def trial(browser_type,version,path,i):
    args={'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if ENGINE=='chromium' else {}
    browser=browser_type.launch(headless=True,**args)
    ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='no-preference')
    page=ctx.new_page();page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    url='http://127.0.0.1:8093/'+path+'/preview/'
    records=[]
    try:
        for state in ['cold','warm']:
            errors.clear();stem=f'{ENGINE}-{MODE}-{version}-{i}-{state}'
            try:
                if state=='cold':page.goto(url,wait_until='domcontentloaded',timeout=90000)
                else:page.reload(wait_until='domcontentloaded',timeout=90000)
                page.wait_for_function("()=>window.__startupProbe?.first!==null && window.__startupProbe?.first!==undefined",timeout=60000)
                # No screenshot, devtools or gl.finish before the timed window.
                page.wait_for_function("()=>performance.now()>=window.__startupProbe.first+2600",timeout=60000)
                raw=page.evaluate(COLLECT)
                summary=summarize(raw)
                summary['errors']=list(errors)
                summary['valid']=raw['renderer']=='webgl2' and raw['first'] is not None and not errors
                (OUT/(stem+'.raw.json')).write_text(json.dumps(raw))
                if MODE=='trace':save_trace(raw,stem)
            except Exception as exc:
                summary={'valid':False,'error':str(exc),'errors':list(errors)}
            row={'engine':ENGINE,'mode':MODE,'version':version,'trial':i,'state':state,**summary}
            records.append(row);(OUT/(stem+'.json')).write_text(json.dumps(row,indent=2));print(json.dumps(row),flush=True)
    finally:
        ctx.close();browser.close()
    return records
paths={v:instrument(v) if MODE=='trace' else v for v in ['baseline','candidate']}
with sync_playwright() as p:
    results=[]
    for i,version in enumerate(ORDER):results.extend(trial(getattr(p,ENGINE),version,paths[version],i))
(OUT/f'{ENGINE}-{MODE}-all.json').write_text(json.dumps(results,indent=2))
if not all(r.get('valid') for r in results):sys.exit(1)
