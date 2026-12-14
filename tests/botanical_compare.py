"""0.47 checks unchanged meadow, standing board ablation, and flight captures against frozen 0.46.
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
      const opts={bloom:.43,neon:.90,terrain:true,pollen:.55,contact:.62,cull:true,botanical:true,cpuCull:true};
      for(const [w,h] of [[527,1139],[960,540]]){
        const create=(mod,groups,factory)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
          const renderer=mod.createRenderer(canvas,groups,factory);return {canvas,gl,renderer}};
        const a=create(old,oldLayout.groupBotanicalField(oldLayout.createCinematicField()),oldMesh.createFlowerMesh),b=create(now,layout.groupBotanicalField(rows),mesh.createFlowerMesh);
        const pixels=new Uint8Array(w*h*4);
        const snapshot=(o,cam,options)=>{const stats=o.renderer.draw(cam,5,'hybrid',options);o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);return {stats,pixels:pixels.slice(),png:o.canvas.toDataURL('image/png'),error:o.gl.getError()}};
        for(const chapter of [0,.5,1,2.5,4]){
          const cam=layout.meadowCamera(w,h,0,0,chapter,5,false);
          const opt={...opts,sceneFlow:[.5,.4,1],meadowWake:[.4,1]};
          const orig=snapshot(a,cam,opt),optimized=snapshot(b,cam,opt),prior=snapshot(a,oldLayout.meadowCamera(w,h,0,0,chapter,5,false),opt);
          let sum=0,big=0,max=0;for(let i=0;i<orig.pixels.length;i++){const d=Math.abs(orig.pixels[i]-optimized.pixels[i]);sum+=d;big+=d>4?1:0;max=Math.max(max,d);}
          const bands=(pixels)=>{const a=[0,0,0,0],total=[0,0,0,0];for(let i=0;i<pixels.length;i+=4){const band=Math.min(3,Math.floor((h-1-Math.floor(i/4/w))*4/h));total[band]++;if(pixels[i+2]>70&&pixels[i+2]>pixels[i]*1.3&&pixels[i+2]>pixels[i+1]*1.15)a[band]++;}return a.map((v,j)=>v/total[j])};
          runs.push({size:[w,h],chapter,blueBands:bands(optimized.pixels),priorBlueBands:bands(prior.pixels),mae:sum/orig.pixels.length,changedOver4:big/orig.pixels.length,max,old:orig.stats,new:optimized.stats,oldError:orig.error,newError:optimized.error,oldPng:orig.png,newPng:optimized.png,priorPng:prior.png});
        }
        for(const chapter of [1,2,3]){
          const cam=layout.meadowCamera(w,h,0,0,chapter,5,false);
          const base=snapshot(b,cam,opts);
          const low=snapshot(b,cam,{...opts,boards:{chapter,rise:.2}});
          const mid=snapshot(b,cam,{...opts,boards:{chapter,rise:.55}});
          const high=snapshot(b,cam,{...opts,boards:{chapter,rise:1}});
          let changed=0;for(let i=0;i<base.pixels.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(base.pixels[i+k]-high.pixels[i+k])))>12)changed++;}
          const restored=snapshot(b,cam,opts);
          let resetDiff=0;for(let i=0;i<base.pixels.length;i++)resetDiff=Math.max(resetDiff,Math.abs(base.pixels[i]-restored.pixels[i]));
          runs.push({size:[w,h],boardChapter:chapter,base:base.stats,low:low.stats,mid:mid.stats,high:high.stats,changed,resetDiff,error:high.error,basePng:base.png,lowPng:low.png,midPng:mid.png,highPng:high.png});
        }
        for(const chapter of [0,1,4]){
          const fixed=layout.meadowCamera(w,h,0,0,chapter,5,false);
          const phaseA=snapshot(b,layout.meadowFlight(fixed,chapter,0),{...opts,boards:{chapter:1,rise:chapter===1?1:0}});
          const phaseB=snapshot(b,layout.meadowFlight(fixed,chapter,6),{...opts,boards:{chapter:1,rise:chapter===1?1:0}});
          let changed=0;for(let i=0;i<phaseA.pixels.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(phaseA.pixels[i+k]-phaseB.pixels[i+k])))>12)changed++;}
          runs.push({size:[w,h],flightChapter:chapter,changed,phaseA:phaseA.stats,phaseB:phaseB.stats,error:phaseA.error||phaseB.error,flightAPng:phaseA.png,flightBPng:phaseB.png});
        }
        const cam=layout.meadowCamera(w,h,0,0,1.5,5,false),timings={old:[],new:[]};
        for(let i=0;i<2;i++){snapshot(a,cam,opts);snapshot(b,cam,{...opts,economy:true,cpuCull:true})}
        for(let i=0;i<12;i++){for(const [key,o] of (i%2?[['new',b],['old',a]]:[['old',a],['new',b]])){const t=performance.now();o.renderer.draw(cam,5+i/60,'hybrid',key==='new'?{...opts,economy:true,cpuCull:true}:{...opts,economy:true});o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);timings[key].push(performance.now()-t)}}
        const pctl=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*p)];
        runs.push({size:[w,h],timings,medianOld:pctl(timings.old,.5),medianNew:pctl(timings.new,.5),p95Old:pctl(timings.old,.95),p95New:pctl(timings.new,.95)});
        a.renderer.dispose();b.renderer.dispose();
        a.gl.getExtension('WEBGL_lose_context')?.loseContext();b.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }return runs;
    }""")
    for i,x in enumerate(result):
        if 'oldPng' in x:
            for k in ['oldPng','newPng','priorPng']:
                (OUT/f'{i}-{k}.png').write_bytes(base64.b64decode(x.pop(k).split(',')[1]))
            assert x['old']['instances']==x['new']['instances']==8968,x
            assert x['new']['triangles']==x['old']['triangles'],x
            assert x['new']['submittedTriangles']==x['old']['submittedTriangles'] and x['new']['submitted']==x['old']['submitted'],x
            assert x['mae']<.10 and x['changedOver4']<.001,x
            assert x['old']['bloom']==x['new']['bloom'] and x['old']['contact']==x['new']['contact'],x
            assert x['newError']==x['oldError']==0,x
            if x['chapter']>=1:
                assert x['blueBands'][0]>.025 and x['blueBands'][1]>.05 and x['blueBands'][2]>.05,x
        if 'boardChapter' in x:
            for k in ['basePng','lowPng','midPng','highPng']:
                (OUT/f'{i}-{k}.png').write_bytes(base64.b64decode(x.pop(k).split(',')[1]))
            assert x['high']['boardsReady'] and not x['high']['boardsFailed'],x
            assert 0 < x['high']['boardTriangles'] <= 240,x
            assert x['changed'] > 500 and x['resetDiff']==0 and x['error']==0,x
            for k in ['instances','triangles','submittedTriangles','bloom','contact']:
                assert x['base'][k]==x['high'][k],x
        if 'flightChapter' in x:
            for k in ['flightAPng','flightBPng']:
                (OUT/f'{i}-{k}.png').write_bytes(base64.b64decode(x.pop(k).split(',')[1]))
            assert x['changed']>500 and x['error']==0,x
            assert x['phaseA']['instances']==x['phaseB']['instances']==8968,x
            assert x['phaseA']['boardTriangles']==x['phaseB']['boardTriangles'],x
    (OUT/'comparison.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
    browser.close()
