# Test de stres: lățimi de telefon/tabletă/laptop × mărimi de text × toate paginile (+ foaia de adăugare)
import sys, json
from playwright.sync_api import sync_playwright
BASE = "http://localhost:4173"
ROUTES = ["/", "/tranzactii", "/recurente", "/obiective", "/raport", "/bon", "/comun"]
VIEWPORTS = [(320,568),(360,740),(375,667),(390,844),(414,896),(430,932),(667,375),(844,390),(768,1024),(1024,768),(1280,800)]
SCALES = [1.0, 1.3, 1.6, 2.0]   # 16px → 32px text de bază (iOS „Text mai mare” până la mărimi de accesibilitate)
JS = """() => {
  const vw = document.documentElement.clientWidth, out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden') continue;
    const fixed = st.position === 'fixed' || el.closest('.bottomnav,.sheet-backdrop');
    const txt = (el.innerText || el.value || '').trim().replace(/\\s+/g,' ').slice(0, 40);
    const id = el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : '') + ' "' + txt + '"';
    if (!fixed && (r.right > vw + 1 || r.left < -1)) { out.push(['offscreen', Math.round(r.left), Math.round(r.right), id]); continue; }
    if (fixed && (r.right > vw + 1 || r.left < -1) && !el.closest('.sheet-backdrop')) { out.push(['offscreen-fixed', Math.round(r.right), id]); continue; }
    // text tăiat pe verticală (literele nu încap în buton/câmp)
    if (el.children.length === 0 && txt && st.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 2 && !['TEXTAREA','SELECT'].includes(el.tagName)) out.push(['clipped-v', el.scrollHeight, el.clientHeight, id]);
    // text care iese din cutie pe orizontală fără „…”
    if (el.children.length === 0 && txt && st.overflowX === 'visible' && st.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && !['INPUT','SELECT','TEXTAREA'].includes(el.tagName)) {
      const pr = el.parentElement.getBoundingClientRect();
      if (el.scrollWidth > pr.width + 2) out.push(['text-overflow', el.scrollWidth, Math.round(pr.width), id]);
    }
  }
  return { docW: document.documentElement.scrollWidth, vw, issues: out.slice(0, 8), n: out.length };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    total, bad = 0, []
    for (w, h) in VIEWPORTS:
        for sc in SCALES:
            ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 900, has_touch=w < 900, device_scale_factor=2 if w < 900 else 1)
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
            css = f"html{{font-size:{16*sc}px !important}}"
            for r in ROUTES:
                pg.goto(BASE + r); pg.add_style_tag(content=css); pg.wait_for_timeout(250)
                res = pg.evaluate(JS); total += 1
                if res["n"] or res["docW"] > res["vw"] or errs:
                    bad.append((w, h, sc, r, res["docW"], res["issues"], list(errs)))
                errs.clear()
            if w < 760:
                pg.goto(BASE + "/"); pg.add_style_tag(content=css); pg.wait_for_timeout(250)
                pg.click("button.fab"); pg.wait_for_timeout(200)
                pg.locator(".sheet input.field").fill("80 piese bicicleta pentru tura de weekend"); pg.keyboard.press("Enter"); pg.wait_for_timeout(250)
                res = pg.evaluate(JS); total += 1
                if res["n"]: bad.append((w, h, sc, 'sheet', res["docW"], res["issues"], []))
            ctx.close()
    for x in bad: print(x)
    print(f"\nVERIFICATE: {total} combinații · CU PROBLEME: {len(bad)}")
