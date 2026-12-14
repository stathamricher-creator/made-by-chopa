"""Metadata and system-font provenance, no bundled third-party typeface."""
from pathlib import Path
from html.parser import HTMLParser
import re
root=Path(__file__).resolve().parents[1]
html=(root/'preview/index.html').read_text()
css=(root/'preview/experience.css').read_text()
class Page(HTMLParser):
    def __init__(self):super().__init__();self.meta={};self.icon=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta':self.meta[a.get('property',a.get('name',''))]=a.get('content','')
        if tag=='link' and a.get('rel')=='icon':self.icon=a['href']
p=Page();p.feed(html)
for key in ['description','og:title','og:description','og:type','og:locale','og:url','og:image','og:image:width','og:image:height','og:image:alt','twitter:card','twitter:image','robots']:
    assert p.meta.get(key),key
assert p.meta['robots']=='noindex, nofollow'
assert p.meta['og:image'].startswith(p.meta['og:url'])
image=p.meta['og:image'].removeprefix(p.meta['og:url'])
assert (root/'preview'/image).stat().st_size>5000
assert p.meta['twitter:image']==p.meta['og:image']
assert (root/'preview'/p.icon).is_file()
assert not re.search(r'@font-face',html+css)
assert not list((root/'preview').rglob('*.woff*'))
assert '--type-ui:system-ui' in css and 'font-optical-sizing:auto' in css
print('Preview metadata, genuine social image, favicon and platform-only font stack passed.')
