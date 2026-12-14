"""Browser editorial audit: all five sections, safe width, footer and type tokens."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
OUT=Path('test-results');OUT.mkdir(exist_ok=True)
URL='http://127.0.0.1:8080/preview/'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    records=[]
    for width,height in [(320,680),(390,844),(844,390),(1440,810)]:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        page.goto(URL,wait_until='load')
        page.locator('html[data-renderer=canvas2d],html[data-renderer=poster],html[data-renderer=webgl2]').wait_for(state='attached')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        for section in ['home','works','services','process','contact']:
            loc=page.locator('#'+section)
            loc.scroll_into_view_if_needed()
            head=loc.locator('h1,h2').first
            assert head.is_visible()
            metrics=head.evaluate("e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect();return {text:e.textContent,font:s.fontFamily,size:parseFloat(s.fontSize),width:b.width,scroll:e.scrollWidth,client:e.clientWidth}}")
            assert 'system-ui' in metrics['font'] and metrics['size']>=24,metrics
            assert metrics['scroll']<=metrics['client']+3,metrics
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            page.screenshot(path=str(OUT/f'editorial-{width}-{section}.png'))
            records.append({'viewport':[width,height],'section':section,**metrics})
        for name in ['works','services','process']:
            link=page.locator('footer .footer-nav a[href="#'+name+'"]')
            link.click()
            assert page.evaluate('location.hash')=='#'+name
        page.locator('#brief').click()
        assert page.locator('#brief-form').is_visible()
        page.keyboard.press('Escape')
        page.locator('dialog').wait_for(state='hidden')
        page.locator('footer .to-top').click()
        assert page.evaluate('location.hash')=='#home'
        page.close()
    (OUT/'editorial-audit.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
    print('All five sections, system typography and footer/CTA routes passed at four viewport sizes.',flush=True)
    browser.close()
