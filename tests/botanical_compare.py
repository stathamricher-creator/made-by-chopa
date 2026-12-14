"""0.39 compares genuine rendered images and geometry budgets against 0.38.
Headless SwiftShader is a laboratory renderer, never a physical mobile FPS test."""
import json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('botanical-results');OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':960,'height':540},bypass_csp=True)
    page.goto('http://127.0.0.1:8086/tests/')
    result=page.evaluate("""async()=>{
      const [old,now,layout,mesh]=await Promise.all([
        import('/.baseline/lab/field-renderer.mjs'),import('/lab/field-renderer.mjs'),
        import('/lab/field-layout.mjs'),import('/lab/botanical-mesh.mjs')]);
      const [oldLayout,oldMesh]=await Promise.all([import('/.baseline/lab/field-layout.mjs'),import('/.baseline/lab/botanical-mesh.mjs')]);
      const rows=layout.createCinematicField(),runs=[];
      const opts={bloom:.43,neon:.90,terrain:true,pollen:.55,contact:.62,cull:true};
      for(const [w,h] of [[527,1139],[960,540]]){
        const create=(mod,groups,factory)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
          const renderer=mod.createRenderer(canvas,groups,factory);return {canvas,gl,renderer}};
        const a=create(old,oldLayout.groupBotanicalField(oldLayout.createCinematicField()),oldMesh.createFlowerMesh),b=create(now,layout.groupBotanicalField(rows),mesh.createFlowerMesh);
        const pixels=new Uint8Array(w*h*4);
        const snapshot=(o,cam,options)=>{const stats=o.renderer.draw(cam,5,'hybrid',options);o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);return {stats,png:o.canvas.toDataURL('image/png'),error:o.gl.getError()}};
        for(const chapter of [0,.5,1,2.5,4]){
          const cam=layout.meadowCamera(w,h,0,0,chapter,5,false);
          const opt={...opts,sceneFlow:[.5,.4,1],meadowWake:[.4,1]};
          const orig=snapshot(a,cam,{...opt,bloom:.57,botanical:true}),optimized=snapshot(b,cam,{...opt,botanical:true});
          runs.push({size:[w,h],chapter,old:orig.stats,new:optimized.stats,oldError:orig.error,newError:optimized.error,oldPng:orig.png,newPng:optimized.png});
        }
        const cam=layout.meadowCamera(w,h,0,0,1.5,5,false),timings={old:[],new:[]};
        for(let i=0;i<2;i++){snapshot(a,cam,opts);snapshot(b,cam,{...opts,botanical:true,economy:true})}
        for(let i=0;i<12;i++){for(const [key,o] of (i%2?[['new',b],['old',a]]:[['old',a],['new',b]])){const t=performance.now();o.renderer.draw(cam,5+i/60,'hybrid',key==='new'?{...opts,botanical:true,economy:true}:{...opts,bloom:.57,botanical:true,economy:true});o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);timings[key].push(performance.now()-t)}}
        const pctl=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*p)];
        runs.push({size:[w,h],timings,medianOld:pctl(timings.old,.5),medianNew:pctl(timings.new,.5),p95Old:pctl(timings.old,.95),p95New:pctl(timings.new,.95)});
        a.renderer.dispose();b.renderer.dispose();
        a.gl.getExtension('WEBGL_lose_context')?.loseContext();b.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }return runs;
    }""")
    for i,x in enumerate(result):
        if 'oldPng' in x:
            for k in ['oldPng','newPng']:
                (OUT/f'{i}-{k}.png').write_bytes(base64.b64decode(x.pop(k).split(',')[1]))
            assert x['old']['instances']==x['new']['instances']==8968,x
            assert x['new']['triangles']<=x['old']['triangles']*1.12,x
            assert x['old']['bloom']==x['new']['bloom'] and x['old']['contact']==x['new']['contact'],x
            assert x['newError']==x['oldError']==0,x
    (OUT/'comparison.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
    browser.close()
