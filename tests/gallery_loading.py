"""Measure only WebGL case requests in a clean browser context, then visit all three works."""
import argparse
import os
from playwright.sync_api import sync_playwright

STUDY = """async base=>{
 const L=await import(base+'/lab/field-layout.mjs');
 const {createRenderer}=await import(base+'/lab/field-renderer.mjs');
 const canvas=document.createElement('canvas');
 canvas.width=144;canvas.height=256;
 const renderer=createRenderer(canvas,[],null);
 const tick=()=>new Promise(requestAnimationFrame);
 const files=()=>performance.getEntriesByType('resource')
   .filter(e=>e.name.includes('/assets/cases/'))
   .map(e=>[e.name.split('/').pop(),e.encodedBodySize]);
 const report=[];
 try{
  for(let n=0;!renderer.warmCases(1);n++){
   if(n>300)throw Error('First case did not load');
   await tick();
  }
  report.push(files());
  for(const id of [0,1,2,0]){
   const camera=L.exhibitCamera(L.meadowCamera(144,256,0,0,1,6,false,true),id,1);
   const options={bloom:0,contact:0,boards:{chapter:1,rise:1,exhibit:id}};
   for(let n=0;;n++){
    const stats=renderer.draw(camera,6,'hybrid',options);
    if(stats.boardsFailed||n>300)throw Error('Unready case '+id);
    if(stats.exhibitTextureReady&&stats.boardTriangles)break;
    await tick();
   }
   report.push(files());
  }
 }finally{renderer.dispose()}
 return report;
}"""

def study(browser, url):
    page = browser.new_page()
    page.route('**/__cases__', lambda route: route.fulfill(content_type='text/html', body='<title>Cases</title>'))
    page.goto(url.rstrip('/')+'/__cases__')
    report = page.evaluate(STUDY,url.rstrip('/'))
    page.close()
    print(url, 'warm, visible, return', [(len(f),sum(size for _, size in f)) for f in report])
    return report

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--baseline')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
        previous = study(browser,args.baseline) if args.baseline else None
        report = study(browser,args.url)
        browser.close()
    assert {name for name,_ in report[0]}=={'account-desktop.jpg','account-mobile.jpg'}
    assert len(report[-1])==len(dict(report[-1]))==6
    assert all(size>5000 for _,size in report[-1])
    if previous:
        assert sorted(previous[-1])==sorted(report[-1])
        print('Deferred case payload (bytes)',sum(x[1] for x in previous[0])-sum(x[1] for x in report[0]))
