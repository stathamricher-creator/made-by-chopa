"""Exercise real preview with CSP enforced; never bypass CSP here.
Legacy render probes use Playwright's eval-based polling and run in separate
bypass contexts. This test instead uses locator-based observations."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
OUT=Path('test-results');OUT.mkdir(exist_ok=True)
URL='http://127.0.0.1:8080/preview/'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',permissions=['clipboard-read','clipboard-write'])
    page=ctx.new_page()
    errors=[];blocked=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:blocked.append(msg.text) if msg.type=='error' and ('Content Security Policy' in msg.text or 'Refused to' in msg.text) else None)
    page.on('request',lambda req:requests.append((req.method,req.url)))
    page.goto(URL,wait_until='load')
    page.locator('html[data-garden-ready=true]').wait_for(state='attached',timeout=30000)
    assert page.locator('.hero h1').is_visible()
    assert not [url for _,url in requests if '/lab/' in url or '/assets/cases/' in url],requests
    assert page.locator('#garden-floor img').evaluate('i=>i.decode().then(()=>i.naturalWidth>0)')
    assert page.locator('meta[http-equiv="Content-Security-Policy"]').count()==1
    assert page.locator('.chopa-cover').count()==1
    projects={'account':('БУХ-ИННОВАЦИЯ','buh-innovacia','db3ac17f91a7028d2d6d2e296a993584bd930f0a'),'nails':('ATELIER NOIR','krdnails-','12a28032e8e7844293435f3519d02a5e1c613fea'),'chopa':('MADE BY CHOPA','made-by-chopa','b3e3db69aa3d2da61d8ccda08885f6c55c1664dd')}
    live={'account':'https://stathamricher-creator.github.io/buh-innovacia/','nails':'https://stathamricher-creator.github.io/krdnails-/#booking','chopa':'https://stathamricher-creator.github.io/made-by-chopa/review/0.80/preview/'}
    for key,(title,repo,sha) in projects.items():
        page.locator(f'[data-project={key}]').click()
        assert page.locator('#modal-title').inner_text()==title
        assert page.locator('dialog .case-story article').count()==2
        assert page.locator('dialog .case-feature-list span').count()==3
        links=page.locator('dialog .case-links a')
        assert links.count()==3
        assert links.nth(0).get_attribute('href')==live[key]
        base='https://github.com/stathamricher-creator/'+repo
        assert links.nth(1).get_attribute('href')==base
        assert links.nth(2).get_attribute('href')==base+'/tree/'+sha
        assert all({'noopener','noreferrer'}.issubset(set(links.nth(i).get_attribute('rel').split())) for i in [0,1,2])
        for device in ('mobile','desktop'):
            if device=='desktop':
                page.locator('.case-formats [aria-controls=shot-desktop]').click()
            shot=page.locator('#shot-'+device+' img')
            shot.wait_for(state='visible')
            assert shot.evaluate('i=>i.decode().then(()=>i.naturalWidth>0)')
            assert page.locator('#shot-'+device+' img').get_attribute('src').endswith(device+'.jpg')
        if key=='chopa':page.screenshot(path=str(OUT/'csp-case-chopa.png'))
        page.locator('dialog .close').click()
    row=page.locator('#services details').first
    row.locator('summary').click()
    row.locator('.service-visual').wait_for(state='visible')
    row.locator('summary').click()
    page.locator('.format-picker').click()
    choices=page.locator('.format-list button')
    assert choices.count()==5
    assert choices.first.locator('svg').evaluate("e=>getComputedStyle(e).fill==='none'")
    choices.nth(3).click()
    assert page.locator('#modal-title').inner_text()=='3D и анимация'
    page.locator('.format-back').click()
    choices.nth(2).click()
    page.locator('.format-actions .pill').click()
    assert page.locator('select[name=service]').input_value()=='Веб-сервис'
    page.keyboard.press('Escape')
    page.locator('.format-picker:focus').wait_for()
    page.locator('#brief').click()
    assert page.locator('select[name=service]').input_value()=='Веб-сервис'
    page.locator('#brief-form input[name=name]').fill('QA private')
    page.locator('#brief-form input[name=contact]').fill('qa@example.invalid')
    page.locator('#brief-form textarea[name=idea]').fill('<img src="https://invalid.example/test">')
    page.locator('#brief-form button[type=submit]').click()
    page.locator('#status').filter(has_text='Бриф скопирован.').wait_for(timeout=10000)
    assert page.locator('.brief-handoff a').get_attribute('href')=='https://t.me/CH0PAA'
    message=page.evaluate('navigator.clipboard.readText()')
    assert all(x in message for x in ('Веб-сервис','QA private','qa@example.invalid','<img src='))
    assert 'QA' not in page.url and 'example' not in page.url
    assert page.locator('#status img').count()==0
    page.screenshot(path=str(OUT/'csp-private-brief.png'))
    page.locator('dialog .close').click()
    assert not errors,errors
    assert not blocked,blocked
    assert all(method=='GET' and urlparse(url).hostname=='127.0.0.1' for method,url in requests),requests
    print('CSP enforced: all three cases and pinned links, service accordion, local brief, no external request or runtime/CSP error passed',flush=True)
    ctx.close()
    browser.close()
