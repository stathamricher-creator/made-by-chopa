"""Measure the live cinematic DOM at real CSS breakpoints, separate from GPU timing."""
from pathlib import Path
import os,json,sys
from playwright.sync_api import sync_playwright

checks="""()=>{
 const root=document.documentElement;
 const stats={width:innerWidth,height:innerHeight,slots:[],cases:[]};
 for(const a of document.querySelector('#home').getAnimations({subtree:true})){
  if(Number.isFinite(a.effect.getComputedTiming().endTime))a.finish()
 }
 const rect=sel=>document.querySelector(sel).getBoundingClientRect();
 const title=rect('#home h1'),eyebrow=rect('#home .eyebrow'),subtitle=rect('#home p');
 const heading=document.querySelector('#home h1');
 stats.hero={clearance:eyebrow.top-rect('#header').bottom,baseline:subtitle.bottom/innerHeight,
  start:title.left,end:title.right,height:title.height,excess:heading.scrollWidth-heading.clientWidth};
 function scope(row,ref){
  if(row.classList.contains('project'))ref.style.setProperty('--exhibit-caption','1');
  const rr=row.getBoundingClientRect(),c=ref.getBoundingClientRect(),action=ref.querySelector('.open-project,.studio-slot-action');
  const box=action.getBoundingClientRect(),title=ref.querySelector('h3');
  const top=c.top-rr.top-rr.height*(row.classList.contains('project')?.46:.50)+innerHeight*.47;
  return {top:top/innerHeight,bottom:(top+c.height)/innerHeight,left:c.left/innerWidth,right:c.right/innerWidth,
   size:[box.width,box.height],text:title.textContent,lines:Math.round(title.offsetHeight/parseFloat(getComputedStyle(title).lineHeight)),
   overflow:[...ref.querySelectorAll('h3,.studio-description,.meta,.studio-slot-index')].some(item=>{
     const box=item.getBoundingClientRect();
     return item.scrollWidth>item.clientWidth+2||box.left<c.left-1||box.right>c.right+1
   }),
   accessible:!!action.getAttribute('aria-label')&&!action.closest('[aria-hidden=true]')};
 }
 for(const row of document.querySelectorAll('[data-studio-slot]'))stats.slots.push(scope(row,row.querySelector('.studio-slot-caption')));
 for(const row of document.querySelectorAll('#works article.project'))stats.cases.push(scope(row,row.querySelector('.info')));
 stats.overflow=root.scrollWidth>innerWidth;
 return stats;
}"""
def main(url,output):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport=dict(width=390,height=844))
        # Isolate layout from variable hardware speed. No render result is
        # inferred from a breakpoint test. Real GPU paths run in luminous_art.
        page.route('**/lab/cinematic-controller.mjs*',lambda r:r.fulfill(content_type='application/javascript',body=''))
        page.goto(url)
        page.evaluate("""()=>{Object.assign(document.documentElement.dataset,
          {navigation:'continuous',renderer:'webgl2',exhibitMode:'cinematic',motion:'auto'})}""")
        results=[]
        issues=[]
        for w,h in [(320,568),(360,640),(390,844),(430,932),(600,900),(768,1024),(900,900),(667,375),(844,390),(1024,768),(1280,720),(1440,810),(1920,1080)]:
            page.set_viewport_size(dict(width=w,height=h))
            result=page.evaluate(checks)
            results.append(result)
            hero=result['hero']
            if (hero['clearance']<0 or hero['baseline']>.72 or hero['start']<0 or hero['end']>w+1
                or hero['excess']>2 or hero['height']<18):
                issues.append([w,h,'hero',hero])
            assert len(result['slots'])==9 and len(result['cases'])==3,result
            if result['overflow']:issues.append([w,h,'document wider than viewport'])
            for item in result['slots']+result['cases']:
                if w>=1024 and item['text']=='Направление' and item['lines']!=1:
                    issues.append([w,h,'unexpected word break',item])
                if (not item['accessible'] or item['overflow'] or min(item['size'])<43.9
                    or item['left']<-.003 or item['right']>1.003 or item['bottom']>1.003 or item['top']<.10):
                    issues.append([w,h,item])
        Path(output).write_text(json.dumps(results,indent=2,ensure_ascii=False))
        browser.close()
        if issues:
            for issue in issues:print(issue)
            raise AssertionError(f'{len(issues)} issues')
        print('13 hero layouts, 156 captions and labeled targets passed')
if __name__=='__main__':main(*sys.argv[1:])
