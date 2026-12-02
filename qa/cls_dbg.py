from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.add_init_script("""window.__s=[];new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) window.__s.push({v:e.value.toFixed(3),src:e.sources.map(s=>(s.node&&s.node.nodeName)+'.'+(s.node&&s.node.className||'')+' '+JSON.stringify(s.previousRect.y)+'->'+JSON.stringify(s.currentRect.y))})}).observe({type:'layout-shift',buffered:true});""")
    for r in sys.argv[1:]:
        pg.goto("http://localhost:4173"+r); pg.wait_for_timeout(1200)
        for x in pg.evaluate("window.__s"): print(r, x)
        pg.evaluate("window.__s=[]")
    b.close()
