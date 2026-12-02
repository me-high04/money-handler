# Cât „sare” pagina la încărcare (Cumulative Layout Shift); sub 0.1 = bun, sub 0.02 = stabil
from playwright.sync_api import sync_playwright
ROUTES = ["/", "/tranzactii", "/recurente", "/obiective", "/raport", "/bon", "/comun"]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for (w, h) in [(390, 844), (1280, 800)]:
        pg = b.new_page(viewport={"width": w, "height": h})
        pg.add_init_script("""window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});""")
        for r in ROUTES:
            pg.goto("http://localhost:4173" + r); pg.wait_for_timeout(1200)
            print(w, r, round(pg.evaluate("window.__cls"), 3))
    b.close()
