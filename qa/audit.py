import sys, json
from playwright.sync_api import sync_playwright
BASE = "http://localhost:4173"
routes = ["/", "/tranzactii", "/recurente", "/obiective", "/raport", "/bon", "/comun"]
widths = [int(w) for w in (sys.argv[1] if len(sys.argv) > 1 else "320,360,390,430,768,1024,1280").split(",")]
JS = """() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    const st = getComputedStyle(el);
    if (st.position === 'fixed') continue;
    const id = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '') + ' "' + (el.textContent || '').trim().slice(0, 40) + '"';
    if (r.right > vw + 1 || r.left < -1) out.push(['offscreen', Math.round(r.left), Math.round(r.right), id]);
    else if (el.scrollWidth > el.clientWidth + 1 && st.overflowX === 'visible' && el.children.length === 0) out.push(['textoverflow', el.scrollWidth, el.clientWidth, id]);
  }
  return { docW: document.documentElement.scrollWidth, vw, issues: out.slice(0, 12) };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    bad = 0
    for w in widths:
        ctx = b.new_context(viewport={"width": w, "height": 900}, device_scale_factor=1)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        for r in routes:
            pg.goto(BASE + r); pg.wait_for_timeout(500)
            res = pg.evaluate(JS)
            if res["issues"] or res["docW"] > res["vw"] or errs:
                bad += 1
                print(f"\n== {w}px {r} docW={res['docW']} vw={res['vw']} errs={errs}")
                for i in res["issues"]: print("  ", i)
            if w in (320, 360, 768, 1280): pg.screenshot(path=f"/home/claude/qa/{w}{r.replace('/','_') or '_home'}.png", full_page=True)
            errs.clear()
        if w <= 430:
            pg.goto(BASE + "/"); pg.wait_for_timeout(400)
            pg.click("button.fab"); pg.wait_for_timeout(300)
            pg.locator(".sheet input.field").fill("80 piese bicicleta"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
            res = pg.evaluate(JS)
            if res["issues"]: print(f"\n== {w}px sheet", *res["issues"], sep="\n  ")
            if w == 360: pg.screenshot(path="/home/claude/qa/360_sheet.png")
        ctx.close()
    print("\nDONE, problem pages:", bad)
