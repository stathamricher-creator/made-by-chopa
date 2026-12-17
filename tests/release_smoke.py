"""Public 1.0 visitor routes at the GitHub Pages project prefix."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

url = os.environ.get('CHOPA_RELEASE_URL','http://127.0.0.1:8081/made-by-chopa/')
out = Path('release-test-results')
out.mkdir(exist_ok=True)
args = ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
executable = os.environ.get('CHOPA_CHROMIUM')
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=args, **({'executable_path': executable} if executable else {}))
    for width,height in [(320,680),(390,844),(1440,810)]:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        errors=[]; bad=[]; external=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('response',lambda r: bad.append(r.url) if r.status>=400 else None)
        page.on('request',lambda r: external.append(r.url) if urlparse(r.url).netloc not in ('',urlparse(url).netloc) else None)
        res=page.goto(url,wait_until='load')
        assert res.ok and not res.request.redirected_from and page.url==url
        assert 'MADE BY CHOPA' in page.title()
        assert page.locator('.scene-intro,.preview-mark').count()==0
        assert page.locator('link[rel=canonical]').get_attribute('href').endswith('/made-by-chopa/')
        assert page.locator('html').get_attribute('data-navigation')=='continuous'
        assert page.locator('.hero h1').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        if width<=700:
            button=page.locator('#menu-toggle')
            button.focus(); page.keyboard.press('Enter')
            assert button.get_attribute('aria-expanded')=='true'
            page.keyboard.press('Tab')
            assert page.evaluate('document.activeElement.closest("#site-nav")!==null')
            page.keyboard.press('Escape')
            assert button.get_attribute('aria-expanded')=='false'
            assert page.evaluate('document.activeElement.id')=='menu-toggle'
        for key in ['account','nails','chopa']:
            page.locator('[data-project='+key+']').click()
            page.locator('dialog[open] h2').wait_for()
            for shot in ['desktop','mobile']:
                page.locator('.case-formats [aria-controls=shot-'+shot+']').click()
                page.wait_for_function("(id)=>{const i=document.querySelector('#shot-'+id+' img');return i?.complete&&i.naturalWidth>0}",arg=shot)
            page.keyboard.press('Escape')
        detail=page.locator('#services details').first
        detail.locator('summary').click()
        link=detail.locator('.service-detail-copy a')
        link.click()
        page.locator('#brief-form').wait_for()
        assert detail.evaluate('(e)=>e.open')
        assert page.locator('#brief-form select').input_value()
        assert page.locator('#brief-form .brief-handoff a').get_attribute('href')=='https://t.me/CH0PAA'
        page.locator('#brief-form textarea').fill('Локальный тест. Не отправлять.')
        with page.expect_download() as downloaded:
            page.locator('#brief-form [value=download]').click()
        data=Path(downloaded.value.path()).read_text()
        assert 'Локальный тест. Не отправлять.' in data
        page.keyboard.press('Escape')
        assert link.evaluate('(e)=>e===document.activeElement&&e.closest("details").open')
        assert page.locator('#process .step').count()==4
        assert not errors,errors
        assert not bad,bad
        assert not external,external
        print(width,'case images, brief/download, focus, no remote requests: OK',flush=True)
        page.close()
    page=browser.new_page(java_script_enabled=False,viewport={'width':390,'height':844})
    assert page.goto(url).ok
    assert page.locator('.hero h1').is_visible()
    case=page.locator('#works [data-gallery=account]')
    case.scroll_into_view_if_needed()
    case.locator('noscript img').first.wait_for()
    assert case.locator('noscript img').first.evaluate('i=>i.complete&&i.naturalWidth>0')
    assert case.locator('.case-source').get_attribute('href').endswith('buh-innovacia/')
    assert page.locator('#contact .telegram-link').get_attribute('href')=='https://t.me/CH0PAA'
    assert page.goto(url+'archive/0.19/').ok and page.locator('.hero h1').is_visible()
    page.close()
    page=browser.new_page(viewport={'width':1200,'height':630})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    assert page.goto(url,wait_until='load').ok
    page.wait_for_function("document.documentElement.dataset.renderer==='webgl2' && document.documentElement.dataset.gardenReady==='true'",timeout=60000)
    page.mouse.click(960,116)
    page.wait_for_function("document.querySelector('.flower-constellation')?.getAnimations().length>0",timeout=6000)
    assert page.locator('.flower-constellation').evaluate(
        "async e=>{const a=e.getAnimations()[0]; if(!a)return false; await a.finished;return Number(getComputedStyle(e).opacity)===0}"
    )
    if os.environ.get('CHOPA_CAPTURE_COVER'):
        page.add_style_tag(content='#header,.hero-content,.hero-meta,.skip{visibility:hidden!important}')
        page.screenshot(path='release/1.0/preview/assets/studio.jpg',type='jpeg',quality=86,timeout=30000)
    assert not errors,errors
    print('WebGL2, one-shot constellation, and archive: OK',flush=True)
    browser.close()
