import sys
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get("BASE","http://localhost:4173")
pages=["/","/tranzactii","/recurente","/obiective","/raport","/comun","/bon"]
tag=sys.argv[1] if len(sys.argv)>1 else "after"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h,name in [(390,844,"m"),(1366,768,"d")]:
        ctx=b.new_context(viewport={"width":w,"height":h}, device_scale_factor=1, reduced_motion="reduce")
        pg=ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type=="error" and errs.append(m.text))
        pg.goto(BASE+"/?mock=normal"); pg.wait_for_timeout(300)
        for r in pages:
            pg.goto(BASE+r); pg.wait_for_timeout(700)
            pg.screenshot(path=f"/home/claude/qa/ux/{tag}_{name}{r.replace('/','_') or '_home'}.png", full_page=True)
        ctx.close()
    b.close()
print("errors:", errs[:10])
