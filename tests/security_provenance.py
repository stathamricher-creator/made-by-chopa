"""Static privacy, provenance and external-link gate for preview runtime."""
import json,re
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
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
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        assert not any(k.startswith('on') for k in a), (tag,a)
        if tag=='script': assert a.get('src','').startswith(('./','../')),a
        if a.get('target')=='_blank': assert {'noopener','noreferrer'}.issubset(set(a.get('rel','').split())),a
        if tag in ('script','link','img') and (a.get('src') or a.get('href')):
            url=a.get('src') or a.get('href')
            assert not url.startswith(('http:','https:','//')),url
Page().feed(html)
for directive in ["script-src 'self'","object-src 'none'","form-action 'none'","base-uri 'none'","connect-src 'self'"]:
    assert directive in html,directive
assert 'navigator.clipboard.writeText(txt)' in app
runtime=[root/'preview'/p for p in ['boot.js','interface.js','experience.mjs','stage.mjs']]+[root/'lab'/p for p in ['cinematic-controller.mjs','field-renderer.mjs','field-frustum.mjs','field-shaders.mjs','field-layout.mjs','meadow.mjs','pollen.mjs','botanical-mesh.mjs','installation-mesh.mjs','installation-shaders.mjs','installation-renderer.mjs']]
for p in runtime:
    s=p.read_text()
    assert not re.search(r'\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\s*\(',s),p
    assert not re.search(r'\b(?:localStorage|sessionStorage|document\.cookie)\b',s),p
    assert not re.search(r'(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{24,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)',s),p
assert 'Отправка пока не подключена.' in app
print('Three pinned case manifests, local-only runtime, CSP, external-link rel and copy-only brief passed')
