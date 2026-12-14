"""Capture read-only snapshots of public project checkouts. No form submits or external network."""
import json, subprocess, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path.cwd()
OUT=ROOT/"preview"/"assets"/"cases"
OUT.mkdir(parents=True,exist_ok=True)
cases=[("account","buh-innovacia","account","БУХ"),("nails","krdnails-","nails","ATELIER NOIR")]
manifest=[]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for i,(name,repo,folder,expected) in enumerate(cases):
        source=ROOT/".case-sources"/folder
        sha=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(source)))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"http://127.0.0.1:{server.server_port}"
        item={"id":name,"repository":f"stathamricher-creator/{repo}","commit":sha,"images":{},"network":"local assets only"}
        try:
            for label,w,h in [("desktop",1440,900),("mobile",390,844)]:
                page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=1,reduced_motion="reduce")
                page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
                page.goto(origin+"/",wait_until="domcontentloaded")
                page.wait_for_timeout(2000)
                title=page.title()
                assert expected in title.upper(),(name,title)
                assert page.locator("body").is_visible()
                filename=f"{name}-{label}.jpg"
                page.screenshot(path=str(OUT/filename),type="jpeg",quality=86,animations="disabled")
                assert (OUT/filename).stat().st_size>10000,(name,filename)
                item["title"]=title
                item["images"][label]=filename
                page.close()
            manifest.append(item)
        finally:
            server.shutdown()
            server.server_close()
    browser.close()
(OUT/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps(manifest,ensure_ascii=False),flush=True)
