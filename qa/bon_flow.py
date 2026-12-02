from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for w in (360, 1280):
        pg = b.new_page(viewport={"width": w, "height": 900})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        pg.goto("http://localhost:4173/bon"); pg.wait_for_timeout(500)
        pg.set_input_files("input[type=file]", "/home/claude/qa/bon-lidl.pdf"); pg.wait_for_timeout(2500)
        print(w, "items:", pg.locator(".ellipsis[style*='font-weight: 700']").all_inner_texts()[:10])
        print(w, "groups:", pg.locator("section.card.stack .legend").all_inner_texts())
        print(w, "warn:", pg.locator(".tip.warn").all_inner_texts())
        docw = pg.evaluate("document.documentElement.scrollWidth"); print(w, "docW", docw, "errs", errs)
        pg.screenshot(path=f"/home/claude/qa/bon_{w}.png", full_page=True)
        if w == 360:
            pg.locator("button:has-text('Salvează bonul')").click(); pg.wait_for_timeout(800)
            print("after save:", pg.locator(".tip.ok").all_inner_texts())
            pg.goto("http://localhost:4173/tranzactii"); pg.wait_for_timeout(600)
            print("tx:", [t for t in pg.locator(".txrow .name").all_inner_texts() if 'Lidl' in t])
    b.close()
