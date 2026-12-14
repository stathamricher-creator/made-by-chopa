"""Compare exact previous release and optimized renderer on frozen scenes.
Software-GPU timings are laboratory observations, not physical iPhone FPS."""
import json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('performance-results');OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':960,'height':540},bypass_csp=True)
    page.goto('http://127.0.0.1:8086/tests/') # neutral origin, no live background competing with benchmark
    result=page.evaluate("""async()=>{
      const [old,now,layout,mesh]=await Promise.all([
        import('/.baseline/lab/field-renderer.mjs'),import('/lab/field-renderer.mjs'),
        import('/lab/field-layout.mjs'),import('/lab/botanical-mesh.mjs')]);
      const rows=layout.createCinematicField(),groups=layout.groupField(rows),runs=[];
      const opts={bloom:.57,neon:.90,terrain:true,pollen:.55,contact:.62};
      for(const [w,h] of [[527,1139],[960,540]]){
        const create=(mod)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
          const renderer=mod.createRenderer(canvas,groups,mesh.createFlowerMesh);return {canvas,gl,renderer}};
        const a=create(old),b=create(now);
        const snapshot=(o,cam,options)=>{const stats=o.renderer.draw(cam,2.4,'hybrid',options);const pixels=new Uint8Array(w*h*4);o.gl.readPixels(0,0,w,h,o.gl.RGBA,o.gl.UNSIGNED_BYTE,pixels);return {stats,pixels,png:o.canvas.toDataURL('image/png')}};
        for(const [chapter,offset,ripple] of [[0,0,[0,0,0,0]],[1.5,.5,[-.3,-.4,.4,1]],[3.8,-.7,[.3,.4,.7,.85]]]){
          const cam=layout.meadowCamera(w,h,offset,.3,chapter,2.4,false),opt={...opts,ripple,sceneFlow:[.5,.4,1]};
          const orig=snapshot(a,cam,opt),optimized=snapshot(b,cam,{...opt,cull:true});
          let total=0,big=0,max=0;
          for(let i=0;i<orig.pixels.length;i++){const d=Math.abs(orig.pixels[i]-optimized.pixels[i]);total+=d;max=Math.max(max,d);if(d>4)big++}
          runs.push({size:[w,h],chapter,mae:total/orig.pixels.length,changedOver4:big/orig.pixels.length,max,old:orig.stats,new:optimized.stats,oldPng:orig.png,newPng:optimized.png});
        }
        const cam=layout.meadowCamera(w,h,0,0,0,4.2,false),timings={old:[],new:[]};
        for(let i=0;i<3;i++){a.renderer.draw(cam,4+i/60,'hybrid',opts);b.renderer.draw(cam,4+i/60,'hybrid',{...opts,cull:true});a.gl.finish();b.gl.finish()}
        for(let i=0;i<8;i++){for(const [key,o] of (i%2?[['new',b],['old',a]]:[['old',a],['new',b]])){const t=performance.now();o.renderer.draw(cam,4+i/60,'hybrid',key==='new'?{...opts,cull:true}:opts);o.gl.finish();timings[key].push(performance.now()-t)}}
        const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
        runs.push({size:[w,h],timings,medianOld:median(timings.old),medianNew:median(timings.new),maxOld:Math.max(...timings.old),maxNew:Math.max(...timings.new)});
        a.renderer.dispose();b.renderer.dispose();
        a.gl.getExtension('WEBGL_lose_context')?.loseContext();b.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }return runs;
    }""")
    for i,x in enumerate(result):
        if 'oldPng' in x:
            for k in ['oldPng','newPng']:
                (OUT/f'{i}-{k}.png').write_bytes(base64.b64decode(x.pop(k).split(',')[1]))
            assert x['old']['instances']==x['new']['instances']
            assert x['old']['triangles']==x['new']['triangles']
            assert x['old']['bloom']==x['new']['bloom'] and x['old']['contact']==x['new']['contact']
            assert x['mae']<.10 and x['changedOver4']<.001,x
    (OUT/'comparison.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
    browser.close()
