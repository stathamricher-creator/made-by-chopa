"""Deterministic lossless-render regression: fixed camera, time and input, same browser."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
engine=sys.argv[1]
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True,**({'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if engine=='chromium' else {}))
    page=browser.new_page(viewport={'width':390,'height':844})
    page.goto('http://127.0.0.1:8094/',wait_until='load')
    results=page.evaluate("""async()=>{
      const load=async version=>{
        const prefix='/'+version+'/lab/';
        const [layout,mesh,renderer]=await Promise.all(['field-layout.mjs','botanical-mesh.mjs','field-renderer.mjs'].map(x=>import(prefix+x)));
        const canvas=document.createElement('canvas');canvas.width=360;canvas.height=640;
        const r=renderer.createRenderer(canvas,layout.groupBotanicalField(layout.createCinematicField(),{border:true}),mesh.createFlowerMesh);
        const gl=canvas.getContext('webgl2');
        return {layout,canvas,r,gl};
      };
      const a=await load('baseline'),b=await load('candidate'),out=[];
      try{
        for(const [chapter,time] of [[0,4.2],[0,9.3],[2,5.6]]){
          const cam=a.layout.meadowFlight(a.layout.meadowCamera(360,640,.06,-.03,chapter,5),chapter,time);
          const opts={interaction:[.12,-.15,.42],ripple:[.1,-.2,.35,.7],ripple2:[-.2,.1,.7,.25],sceneFlow:[.4,.3,1],meadowWake:[.3,1],botanical:true,artFinish:true,cull:true,cpuCull:true,cacheCull:true,bloom:.43,contact:.62,neon:.90,economy:true,compactHalo:true,terrain:true,pollen:.7};
          const pixels=[];
          for(const x of [a,b]){
            const stats=x.r.draw(cam,time,'hybrid',opts),data=new Uint8Array(360*640*4);
            x.gl.readPixels(0,0,360,640,x.gl.RGBA,x.gl.UNSIGNED_BYTE,data);
            const error=x.gl.getError();if(error)throw Error('GL '+error);
            pixels.push({stats,data});
          }
          let sum=0,large=0,lit=0;for(let i=0;i<pixels[0].data.length;i++){const d=Math.abs(pixels[0].data[i]-pixels[1].data[i]);sum+=d;if(d>16)large++;if(pixels[0].data[i]>24)lit++;}
          out.push({chapter,time,meanAbsolute:sum/pixels[0].data.length,largeFraction:large/pixels[0].data.length,lit,baseline:pixels[0].stats,candidate:pixels[1].stats});
        }
      }finally{a.r.dispose();b.r.dispose();}
      return out;
    }""")
    Path('art-results').mkdir(exist_ok=True)
    Path('art-results/parity-'+engine+'.json').write_text(json.dumps(results,indent=2))
    print(json.dumps(results),flush=True)
    for result in results:
        assert result['lit']>1000,result
        # Frustum compaction can reduce submissions without removing geometry.
        assert result['candidate']['submittedTriangles']<=result['baseline']['submittedTriangles'],result
        for key in ['instances','triangles','haloPixels','pollen','groundTriangles']:
            assert result['baseline'][key]==result['candidate'][key],(key,result)
        assert result['meanAbsolute']<0.8 and result['largeFraction']<0.01,result
    browser.close()
