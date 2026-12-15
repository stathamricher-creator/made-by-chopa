"""Silk Flight: separate conservative cull equivalence from intentional art.
Actual GPU readback, not a physical mobile FPS benchmark."""
import base64,json
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('silk-results');OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':960,'height':540})
    page.goto('http://127.0.0.1:8089/tests/')
    result=page.evaluate("""async()=>{
      const [old,now,L,M]=await Promise.all([import('/.baseline/lab/field-renderer.mjs'),import('/lab/field-renderer.mjs'),import('/lab/field-layout.mjs'),import('/lab/botanical-mesh.mjs')]);
      const rows=L.createCinematicField(),groups=L.groupBotanicalField(rows),report=[];
      const opts={bloom:.43,neon:.90,terrain:true,pollen:.55,contact:.62,cull:true,cpuCull:true,botanical:true,sceneFlow:[.5,.4,1],meadowWake:[.4,1]};
      for(const [w,h] of [[527,1139],[960,540]]){
        const create=mod=>{const c=document.createElement('canvas');c.width=w;c.height=h;const gl=c.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});return {c,gl,r:mod.createRenderer(c,groups,M.createFlowerMesh)}};
        const a=create(old),b=create(now),q=create(now);
        const snap=(o,cam,t,opt,mode='hybrid',image=false)=>{
          const start=performance.now(),stats=o.r.draw(cam,t,mode,opt),pixels=new Uint8Array(w*h*4);
          o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);
          return {stats,pixels,ms:performance.now()-start,error:o.gl.getError(),png:image?o.c.toDataURL('image/png'):null};
        };
        const diff=(a,b)=>{let sum=0,big=0,max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);sum+=d;big+=d>4;max=Math.max(max,d);}return {mae:sum/a.length,changedOver4:big/a.length,max};};
        let cacheHits=0;
        for(const [i,t] of [5,5.016,5.032,5.048,5.064,5.080,5.096,5.112].entries()){
          const chapter=i<6?0:1.4,cam=L.meadowFlight(L.meadowCamera(w,h,0,0,chapter,t),chapter,t);
          const oldFrame=snap(a,cam,t,opts),cached=snap(b,cam,t,{...opts,cacheCull:true}),uncached=snap(q,cam,t,opts);
          if(cached.stats.cullCacheReuse)cacheHits++;
          report.push({size:[w,h],frame:i,cache:cached.stats.cullCacheReuse,baseline:diff(oldFrame.pixels,cached.pixels),optimization:diff(uncached.pixels,cached.pixels),oldInstances:oldFrame.stats.instances,newInstances:cached.stats.instances,oldTriangles:oldFrame.stats.triangles,newTriangles:cached.stats.triangles,submitted:cached.stats.submittedTriangles,allocatedBuffers:cached.stats.allocatedBuffers,errors:[oldFrame.error,cached.error,uncached.error]});
        }
        const cam=L.meadowCamera(w,h,0,0,0,5,false);
        const before=snap(q,cam,5,opts,'hybrid',true),after=snap(b,cam,5,{...opts,cacheCull:true,artFinish:true},'hybrid',true);
        const simple=snap(b,cam,5,opts,'near'),restored=snap(b,cam,5,{...opts,cacheCull:true,artFinish:true});
        report.push({size:[w,h],art:true,cacheHits,artDiff:diff(before.pixels,after.pixels),restore:diff(after.pixels,restored.pixels),beforePng:before.png,afterPng:after.png,buffersBefore:after.stats.allocatedBuffers,buffersAfter:simple.stats.allocatedBuffers,errors:[before.error,after.error,simple.error,restored.error]});
        // Alternate draw order and read back completed frames. These are software
        // rendering durations, not real GPU hardware or a device FPS promise.
        const timings={old:[],new:[]};
        for(let i=0;i<8;i++){const t=5+i/60;const c=L.meadowFlight(cam,0,t);
          for(const [key,o] of (i%2?[['new',b],['old',a]]:[['old',a],['new',b]]))timings[key].push(snap(o,c,t,key==='new'?{...opts,cacheCull:true,artFinish:true}:opts).ms);
        }
        const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
        report.push({size:[w,h],timings,medianOld:med(timings.old),medianNew:med(timings.new)});
        for(const o of [a,b,q]){o.r.dispose();o.gl.getExtension('WEBGL_lose_context')?.loseContext()}
      }return report;
    }""")
    for i,x in enumerate(result):
        if 'frame' in x:
            assert x['oldInstances']==x['newInstances'] and x['oldTriangles']==x['newTriangles'],x
            assert not any(x['errors']),x
            assert x['optimization']['mae']==0,x
            assert x['baseline']['mae']<.10 and x['baseline']['changedOver4']<.001,x
        elif x.get('art'):
            assert not any(x['errors']) and x['cacheHits']>0,x
            assert x['restore']['mae']==0 and x['artDiff']['mae']>0,x
            assert x['buffersAfter']>x['buffersBefore'],x
            for key in ['beforePng','afterPng']:
                (OUT/f'{i}-{key}.png').write_bytes(base64.b64decode(x.pop(key).split(',')[1]))
    (OUT/'report.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
    browser.close()
