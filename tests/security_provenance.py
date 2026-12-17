"""Static privacy, provenance and external-link gate for preview runtime."""
import json,re
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
root=Path(__file__).resolve().parents[1]
html=(root/'preview/index.html').read_text()
app=(root/'preview/interface.js').read_text()
manifest=json.loads((root/'preview/assets/cases/manifest.json').read_text())
assert len(manifest)==3
assert {x['id'] for x in manifest}=={'account','nails','chopa'}
for m in manifest:
    assert re.fullmatch(r'[0-9a-f]{40}',m['commit'])
    assert m['repository'] in app and m['commit'] in app
    for name in m['images'].values():
        assert (root/'preview/assets/cases'/name).stat().st_size>5000
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.preloads=[]
        self.entries=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        assert not any(k.startswith('on') for k in a), (tag,a)
        if tag=='script':
            assert a.get('src','').startswith(('./','../')),a
            if a.get('type')=='module':
                self.entries.append(urljoin('/preview/',a['src']))
        if tag=='link' and a.get('rel')=='modulepreload':
            self.preloads.append(urljoin('/preview/',a['href']))
        if a.get('target')=='_blank': assert {'noopener','noreferrer'}.issubset(set(a.get('rel','').split())),a
        if tag in ('script','link','img') and (a.get('src') or a.get('href')):
            url=a.get('src') or a.get('href')
            assert not url.startswith(('http:','https:','//')),url
page=Page()
page.feed(html)
# Keep cache keys on resource hints and imports in sync across patch releases.
pending=page.entries.copy()
used=set()
while pending:
    url=pending.pop()
    if url in used:
        continue
    used.add(url)
    module=(root/urlparse(url).path.lstrip('/')).read_text()
    pending.extend(urljoin(url,src) for src in re.findall(r"import\(['\"]([.][^'\"]+)['\"]\)",module))
    pending.extend(urljoin(url,src) for src in re.findall(r"from ['\"]([.][^'\"]+)['\"]",module))
assert not set(page.preloads)-used, 'unused module preload'
assert len(page.preloads)==len(set(page.preloads)), 'duplicate module preload'

for directive in ["script-src 'self'","object-src 'none'","form-action 'none'","base-uri 'none'","connect-src 'self'"]:
    assert directive in html,directive
assert 'navigator.clipboard.writeText(txt)' in app
runtime=[root/'preview'/p for p in ['boot.js','scene.mjs','interface.js','experience.mjs','stage.mjs']]+[root/'lab'/p for p in ['cinematic-controller.mjs','field-renderer.mjs','field-frustum.mjs','field-shaders.mjs','field-layout.mjs','meadow.mjs','pollen.mjs','botanical-mesh.mjs','installation-mesh.mjs','installation-shaders.mjs','installation-renderer.mjs']]
for p in runtime:
    s=p.read_text()
    assert not re.search(r'\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\s*\(',s),p
    assert not re.search(r'\b(?:localStorage|sessionStorage|document\.cookie)\b',s),p
    assert not re.search(r'(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{24,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)',s),p
assert 'https://t.me/CH0PAA' in html and 'https://t.me/CH0PAA?' not in html
assert 'chat.href=telegram.href' in app
assert 'Сайт ничего не отправляет автоматически.' in app
assert 'navigator.share({text:txt})' in app
print('Three pinned case manifests, local-only runtime, CSP, external-link rel and local brief with user-controlled handoff passed')
