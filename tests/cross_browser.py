"""Real CSP route across Chromium, Firefox and WebKit; software renderer is not a physical device."""
import sys,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
engine=sys.argv[1]
OUT=Path('cross-browser-results');OUT.mkdir(exist_ok=True)
URL='http://127.0.0.1:8085/preview/'
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True,**({'args':['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} if engine=='chromium' else {}))
    report=[]
    for width,height in [(390,844),(844,390),(320,680),(1440,810)]:
        ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
        page=ctx.new_page();errors=[];external=[];blocked=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:blocked.append(m.text) if m.type=='error' and ('Content Security Policy' in m.text or 'Refused to' in m.text) else None)
        page.on('request',lambda r:external.append(r.url) if urlparse(r.url).hostname not in ('127.0.0.1',None) else None)
        page.goto(URL,wait_until='load')
        page.locator('html[data-renderer=canvas2d],html[data-renderer=webgl2],html[data-renderer=poster]').wait_for(state='attached',timeout=30000)
        assert page.locator('.hero h1').is_visible()
        assert page.locator('main#main-content').count()==1
        assert not page.locator('#home .round').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.screenshot(path=str(OUT/f'{engine}-{width}x{height}-home.png'))
        for key,title in [('account','БУХ-ИННОВАЦИЯ'),('nails','ATELIER NOIR'),('chopa','MADE BY CHOPA')]:
            trigger=page.locator(f'[data-project={key}]')
            trigger.click()
            page.locator('dialog[open] #modal-title').wait_for(state='visible',timeout=10000)
            assert page.locator('#modal-title').inner_text()==title
            assert page.locator('dialog .case-detail img').count()==2
            first,other=('mobile','desktop') if width<=600 else ('desktop','mobile')
            assert page.locator('#shot-'+first+' img').is_visible()
            page.locator('.case-formats [aria-controls=shot-'+other+']').click()
            assert page.locator('#shot-'+other+' img').is_visible()
            deadline=time.monotonic()+15
            while not page.evaluate("[...document.querySelectorAll('dialog .case-detail img')].every(i=>i.complete&&i.naturalWidth>0)"):
                assert time.monotonic()<deadline,'Case image decode timeout'
                page.wait_for_timeout(100)
            page.keyboard.press('Escape')
            page.locator('dialog').wait_for(state='hidden')
        row=page.locator('#services details').first
        row.locator('summary').click()
        row.locator('.service-visual').wait_for(state='visible')
        row.locator('summary').click()
        page.locator('#process').scroll_into_view_if_needed()
        assert page.locator('#process .step').count()==4
        page.locator('#brief').click()
        page.locator('#brief-form input[name=name]').fill('QA')
        page.locator('#brief-form input[name=contact]').fill('qa@example.invalid')
        page.locator('#brief-form textarea[name=idea]').fill('Local test')
        page.locator('#brief-form button[type=submit]').click()
        # Browser clipboard permission varies. Both explicit copy and local fallback are valid.
        page.get_by_text('Бриф скопирован.',exact=True).or_(page.get_by_text('Скопируйте текст вручную:',exact=False)).wait_for(timeout=15000)
        page.locator('dialog .close').click()
        page.locator('footer').scroll_into_view_if_needed()
        assert page.locator('footer .footer-nav a').count()==3
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.screenshot(path=str(OUT/f'{engine}-{width}x{height}-finale.png'))
        assert not errors,errors
        assert not blocked,blocked
        assert not external,external
        report.append({'viewport':[width,height],'renderer':page.locator('html').get_attribute('data-renderer'),'route':'passed','mode':'reduced-motion'})
        ctx.close()
    # Default motion-enabled route: verify a working live renderer or record
    # a real fallback, not an assumed WebGL result from an emulated device.
    ctx=browser.new_context(viewport={'width':390,'height':844})
    page=ctx.new_page();errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(URL,wait_until='load')
    page.locator('html[data-renderer=canvas2d],html[data-renderer=webgl2],html[data-renderer=poster]').wait_for(state='attached',timeout=30000)
    renderer=page.locator('html').get_attribute('data-renderer')
    if renderer!='poster':
        page.locator('html[data-garden-ready=true]').wait_for(state='attached',timeout=30000)
    page.screenshot(path=str(OUT/f'{engine}-live-home.png'))
    page.locator('#works').scroll_into_view_if_needed()
    assert page.evaluate('scrollY>0 && Math.abs(document.querySelector("#garden").getBoundingClientRect().top)<2')
    trigger=page.locator('[data-project=chopa]')
    trigger.scroll_into_view_if_needed()
    # Wait for the scroll-linked card to settle before a real click.
    deadline=time.monotonic()+15
    while not page.locator('.chopa-project').evaluate("e=>Number(e.dataset.layerOpen)>.75"):
        assert time.monotonic()<deadline,'Card reveal did not settle'
        page.wait_for_timeout(100)
    trigger.click()
    page.locator('dialog[open] #modal-title').wait_for(state='visible')
    assert page.locator('#modal-title').inner_text()=='MADE BY CHOPA'
    page.locator('dialog .close').click()
    page.locator('#contact').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT/f'{engine}-live-finale.png'))
    assert not errors,errors
    report.append({'viewport':[390,844],'renderer':renderer,'route':'passed','mode':'default-motion'})
    ctx.close()
    (OUT/f'{engine}.json').write_text(json.dumps(report,indent=2))
    print(engine,report,flush=True)
    browser.close()
