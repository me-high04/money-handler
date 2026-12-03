# Matricea de testare din checklist: ecrane × mărimi de text × pagini × scenarii de date, + interacțiuni.
import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:4173"
ROUTES = ["/", "/tranzactii", "/recurente", "/comun", "/obiective", "/raport", "/bon", "/setari"]
VIEWPORTS = [  # (nume, lățime, înălțime, dpr)
    ("iPhone SE 320×568", 320, 568, 2), ("Android 360×740", 360, 740, 3), ("iPhone 390×844", 390, 844, 3),
    ("Pro Max 430×932", 430, 932, 3), ("telefon orizontal 740×360", 740, 360, 3), ("iPad 820×1180", 820, 1180, 2),
    ("iPad orizontal 1180×820", 1180, 820, 2), ("laptop 1366×768", 1366, 768, 1), ("desktop 1920×1080", 1920, 1080, 1),
    ("monitor mare 2560×1440", 2560, 1440, 1), ("laptop cu zoom 200% (683×384)", 683, 384, 2),
]
SCALES = [1.0, 1.5, 2.0]
SCENARIOS = ["normal", "huge", "empty", "error", "slow"]

CHECK = """() => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, out = [];
  // ascuns intenționat de un părinte cu overflow:hidden (ex. „…”), iar părintele e în ecran → nu e problemă
  const clippedOk = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|clip)/.test(s.overflowX)) { const pr = p.getBoundingClientRect(); return pr.right <= vw + 1 && pr.left >= -1; } } return false; };
  const scrollers = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p !== document.documentElement && p !== document.body) return true; } return false; };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const st = getComputedStyle(el); if (st.visibility === 'hidden' || st.display === 'none') continue;
    const txt = (el.innerText || el.value || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
    const id = el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.') : '') + ' "' + txt + '"';
    if ((r.right > vw + 1 || r.left < -1) && !scrollers(el) && !clippedOk(el)) { out.push(['b:în afara ecranului', Math.round(r.left), Math.round(r.right), id]); continue; }
    if (el.children.length === 0 && txt && st.overflowX === 'visible' && st.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && !['INPUT','SELECT','TEXTAREA'].includes(el.tagName)) {
      const pr = el.parentElement.getBoundingClientRect();
      if (el.scrollWidth > pr.width + 2) out.push(['c:text ieșit din cutie', el.scrollWidth, Math.round(pr.width), id]);
    }
    if (el.children.length === 0 && txt && st.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 2 && !['TEXTAREA','SELECT'].includes(el.tagName) && !el.closest('.dialog-body')) out.push(['c:text tăiat vertical', el.scrollHeight, el.clientHeight, id]);
  }
  // cuvinte rupte literă cu literă (cuvinte obișnuite ≤ 14 caractere; un IBAN sau un link lung au voie să se rupă)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let broken = 0;
  for (let node = walker.nextNode(); node && broken < 6; node = walker.nextNode()) {
    const pe = node.parentElement; if (!pe || pe.closest('.dialog-x, input, textarea, select')) continue;
    const ps = getComputedStyle(pe); if (ps.display === 'none' || ps.visibility === 'hidden' || ps.textOverflow === 'ellipsis') continue;
    const re = /\\S+/g; let m;
    while ((m = re.exec(node.data))) {
      if (m[0].length < 3 || m[0].length > 14) continue;
      const rg = document.createRange(); rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length);
      const tops = new Set([...rg.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top)));
      if (tops.size > 1) { out.push(['c:cuvânt rupt pe litere', m[0], tops.size + ' rânduri', pe.tagName.toLowerCase() + '.' + (pe.className || '')]); broken++; break; }
    }
  }
  // fereastra: butonul principal trebuie să fie vizibil
  const dlg = document.querySelector('.dialog');
  if (dlg) { const btn = dlg.querySelector('.btn'); if (btn) { const r = btn.getBoundingClientRect(); if (r.bottom > vh + 1 || r.top < 0) out.push(['dialog: butonul principal nu se vede', Math.round(r.top), Math.round(r.bottom), vh]); } }
  return { docW: document.documentElement.scrollWidth, vw, n: out.length, issues: out.slice(0, 6) };
}"""

def run(b, w, h, dpr, sc, scen, results, shots):
    mobile = w < 761
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=mobile and w < 700, has_touch=mobile)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:100]))
    pg.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text[:100]))
    css = f"html{{font-size:{16*sc}px !important}}"
    pg.goto(f"{BASE}/?mock={scen}"); pg.wait_for_timeout(100)
    for r in ROUTES:
        pg.goto(BASE + r); pg.add_style_tag(content=css)
        pg.wait_for_timeout(1700 if scen == "slow" else 300)
        res = pg.evaluate(CHECK)
        bad = res["n"] or res["docW"] > res["vw"] or errs
        results.append(dict(w=w, h=h, sc=sc, scen=scen, route=r, ok=not bad, docW=res["docW"], vw=res["vw"], issues=res["issues"], errs=list(errs)))
        key = (w, sc, scen, r)
        if key in shots: pg.screenshot(path=f"/home/claude/qa/m_{w}_{int(sc*100)}_{scen}{r.replace('/', '_') or '_acasa'}.png", full_page=True)
        errs.clear()
    if mobile:
        pg.goto(BASE + "/"); pg.add_style_tag(content=css); pg.wait_for_timeout(300)
        pg.click("button.fab"); pg.wait_for_timeout(250)
        pg.locator(".dialog input.field").fill("80 piese bicicleta pentru tura de weekend din parcul Văcărești"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
        res = pg.evaluate(CHECK)
        results.append(dict(w=w, h=h, sc=sc, scen=scen, route="fereastra Adaugă", ok=not (res["n"] or errs), docW=res["docW"], vw=res["vw"], issues=res["issues"], errs=list(errs)))
        if (w, sc, scen, 'dialog') in shots: pg.screenshot(path=f"/home/claude/qa/m_{w}_{int(sc*100)}_{scen}_dialog.png")
    ctx.close()

def interactions(b):
    out = []
    def check(name, cond, extra=""): out.append((name, bool(cond), extra))
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"{BASE}/tranzactii?mock=huge"); pg.wait_for_timeout(500)
    pg.evaluate("window.scrollTo(0, 900)"); pg.wait_for_timeout(100); y0 = pg.evaluate("scrollY")
    pg.click("button.fab"); pg.wait_for_timeout(200)
    check("fereastra are role=dialog + aria-modal", pg.locator('[role=dialog][aria-modal=true]').count() == 1)
    check("focus intră în fereastră", pg.evaluate("!!document.activeElement.closest('.dialog')"))
    check("pagina din spate e blocată", pg.evaluate("getComputedStyle(document.body).position") == "fixed")
    pg.wait_for_timeout(250); check("bara de jos se retrage cât e deschisă fereastra", pg.evaluate("getComputedStyle(document.querySelector('.bottomnav')).visibility") == "hidden")
    for _ in range(12): pg.keyboard.press("Tab")
    check("Tab nu iese din fereastră", pg.evaluate("!!document.activeElement.closest('.dialog')"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
    check("Esc închide fereastra", pg.locator('.dialog').count() == 0)
    check("focusul revine pe butonul +", pg.evaluate("document.activeElement.classList.contains('fab')"))
    check("derularea paginii e păstrată după închidere", abs(pg.evaluate("scrollY") - y0) < 2, f"{y0} → {pg.evaluate('scrollY')}")
    pg.click("button.fab"); pg.wait_for_timeout(300); pg.click(".dialog-x"); pg.wait_for_timeout(350)
    check("X închide fereastra", pg.locator('.dialog').count() == 0)
    pg.click("button.fab"); pg.wait_for_timeout(300); pg.mouse.click(195, 40); pg.wait_for_timeout(350)
    check("apăsare pe fundal închide fereastra", pg.locator('.dialog').count() == 0)
    x = pg.locator(".dialog-x")
    pg.click("button.fab"); pg.wait_for_timeout(150)
    bb = pg.locator(".dialog-x").bounding_box()
    check("butonul X are minim 44×44px", bb and bb["width"] >= 44 and bb["height"] >= 44, str(bb))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
    # căutare: focusul nu se pierde la tastare
    pg.evaluate("window.scrollTo(0, 0)")
    s = pg.locator('input[aria-label="Caută"]'); s.click(); lost = False
    for ch in "produs 1":
        pg.keyboard.type(ch); pg.wait_for_timeout(60)
        if not pg.evaluate("document.activeElement.getAttribute('aria-label') === 'Caută'"): lost = True
    check("focusul rămâne în căutare cât tastezi", not lost)
    check("bara de jos se ascunde cât e tastatura deschisă", pg.evaluate("document.body.classList.contains('kbd-open')"))
    s.fill("")
    pg.locator("body").click(position={"x": 5, "y": 5}); pg.wait_for_timeout(250)
    # filtrele nu mută pagina
    pg.evaluate("window.scrollTo(0, 200)"); y1 = pg.evaluate("scrollY")
    pg.locator("button.chip", has_text="Cheltuieli").first.click(); pg.wait_for_timeout(200)
    check("apăsarea unui filtru nu mută pagina", abs(pg.evaluate("scrollY") - y1) < 2, f"{y1} → {pg.evaluate('scrollY')}")
    # navigare → sus
    pg.evaluate("window.scrollTo(0, 600)"); pg.locator(".bottomnav a", has_text="Raport").click(); pg.wait_for_timeout(300)
    check("la schimbarea paginii pornești de sus", pg.evaluate("scrollY") == 0)
    check("fără erori JS", not errs, "; ".join(errs[:2]))
    ctx.close()
    # dublu-click pe Salvează (desktop)
    ctx = b.new_context(viewport={"width": 1366, "height": 768}); pg = ctx.new_page()
    pg.goto(f"{BASE}/recurente?mock=normal"); pg.wait_for_timeout(400)
    before = pg.locator("text=următoarea").count() + pg.locator("text=oprită").count()
    f = pg.locator("aside form, .side form").first
    f.locator("input").nth(0).fill("99"); f.locator("input").nth(1).fill("Abonament test"); f.locator("input").nth(2).fill("5")
    f.locator("select").select_option(index=1)
    f.locator("button.btn:not(.sm)").last.dblclick(); pg.wait_for_timeout(500)
    after = pg.locator("text=următoarea").count() + pg.locator("text=oprită").count()
    check("dublu-click pe Salvează adaugă o singură dată", after - before == 1, f"{before} → {after}")
    ctx.close()

    # ——— UX: confirmări, anulare, modificări nesalvate, toast, glosar, offline, reduced-motion ———
    ctx = b.new_context(viewport={"width": 1366, "height": 768}); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"{BASE}/tranzactii?mock=normal"); pg.wait_for_timeout(600)
    n0 = pg.locator(".txrow").count()
    pg.locator(".txrow").nth(2).click(); pg.locator("button.chip", has_text="Șterge").click(); pg.wait_for_timeout(300)
    check("ștergerea cere confirmare în stilul aplicației (nu confirm nativ)", pg.locator("[role=alertdialog]").count() == 1)
    check("confirmarea spune exact ce se pierde", "lei" in pg.locator("[role=alertdialog]").inner_text())
    pg.locator("[role=alertdialog] button", has_text="Anulează").click(); pg.wait_for_timeout(350)
    check("Anulează nu șterge nimic", pg.locator(".txrow").count() == n0 and pg.locator("[role=alertdialog]").count() == 0)
    pg.locator("button.chip", has_text="Șterge").click(); pg.wait_for_timeout(300)
    pg.locator("[role=alertdialog] button.danger").click(); pg.wait_for_timeout(500)
    check("după ștergere apare confirmarea (toast role=status)", "ștearsă" in pg.locator(".toast-lane[role=status]").inner_text())
    check("rândul a dispărut", pg.locator(".txrow").count() == n0 - 1)
    pg.locator(".toast-act", has_text="Anulează").click(); pg.wait_for_timeout(500)
    check("„Anulează” din toast readuce tranzacția", pg.locator(".txrow").count() == n0)
    pg.goto(f"{BASE}/"); pg.wait_for_timeout(500)
    pg.locator(".hero .info-btn").first.click(); pg.wait_for_timeout(150)
    check("butonul (i) deschide explicația", pg.locator("[role=note]").count() == 1)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    check("Esc închide explicația", pg.locator("[role=note]").count() == 0)
    ctx.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(200)
    check("indicator offline vizibil", pg.locator(".offline").count() == 1)
    ctx.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(400)
    check("la revenirea conexiunii: indicatorul dispare și datele se reîncarcă", pg.locator(".offline").count() == 0 and "revenit" in pg.locator(".toast-lane[role=status]").inner_text())
    check("fără erori JS (desktop)", not errs, "; ".join(errs[:2]))
    ctx.close()

    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"{BASE}/recurente?mock=normal"); pg.wait_for_timeout(600)
    pg.locator("button", has_text="Adaugă").first.click(); pg.wait_for_timeout(350)
    check("formularul nou are focus pe primul câmp (suma)", pg.evaluate("document.activeElement.matches('.dialog input.input-big')"))
    pg.keyboard.type("150"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("modificări nesalvate: fereastra întreabă înainte să se închidă", pg.locator(".dialog-ask").count() == 1 and pg.locator(".dialog").count() == 1)
    pg.locator(".dialog-ask button", has_text="Continuă").click(); pg.wait_for_timeout(100)
    check("„Continuă editarea” păstrează ce ai scris", pg.locator(".dialog input.input-big").input_value() == "150")
    pg.locator(".dialog .btn:not(.sm)").last.click(); pg.wait_for_timeout(200)
    check("eroarea apare lângă câmp și focusul merge pe câmpul greșit", pg.locator(".field-err").count() >= 1 and pg.evaluate("!!document.activeElement.closest('.dialog') && document.activeElement.placeholder.startsWith('ex. Chirie')"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pg.locator(".dialog-ask button", has_text="Renunță").click(); pg.wait_for_timeout(400)
    check("„Renunță la ele” închide fereastra", pg.locator(".dialog").count() == 0)
    pg.goto(f"{BASE}/"); pg.wait_for_timeout(500)
    pg.click("button.fab"); pg.wait_for_timeout(300); pg.keyboard.type("45 cafea"); pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    check("după „Adaugă”: fereastra se închide și apare confirmarea cu Anulează", pg.locator(".dialog").count() == 0 and "Adăugat" in pg.locator(".toast-lane[role=status]").inner_text() and pg.locator(".toast-act").count() == 1)
    check("navigarea de jos are iconiță + etichetă + aria-current", pg.locator(".bottomnav a[aria-current=page] svg").count() == 1 and pg.locator(".bottomnav a[aria-current=page] .nav-l").inner_text() == "Acasă")
    small = pg.evaluate("""[...document.querySelectorAll('button, a, [role=button], input, select')].filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden' && !e.closest('.bottomnav') && (r.height < 43.5 && !e.matches('.txrow, .info-btn')); }).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().height)).slice(0, 5)""")
    check("ținte de atingere ≥ 44px pe Acasă", not small, str(small))
    check("fără erori JS (telefon)", not errs, "; ".join(errs[:2]))
    ctx.close()

    ctx = b.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce"); pg = ctx.new_page()
    pg.goto(f"{BASE}/?mock=normal"); pg.wait_for_timeout(400)
    check("reduced-motion: fără animații la intrarea paginii", pg.evaluate("getComputedStyle(document.querySelector('.page > *')).animationName") == "none")
    pg.click("button.fab"); pg.wait_for_timeout(80)
    check("reduced-motion: fereastra apare fără animație", pg.evaluate("getComputedStyle(document.querySelector('.dialog')).animationName") == "none")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(60)
    check("reduced-motion: fereastra se închide instant", pg.locator(".dialog").count() == 0)
    ctx.close()
    ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
    pg.goto(f"{BASE}/raport?mock=normal"); pg.wait_for_timeout(100)
    check("animații: blocurile intră eșalonat, barele cresc de la 0", pg.evaluate("getComputedStyle(document.querySelector('.page > *')).animationName") == "rise")
    ctx.close()
    # ——— funcții noi: editare, temă, export, listă comună, calendar, ce-ar fi dacă, ritm zilnic ———
    ctx = b.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"{BASE}/?mock=normal"); pg.wait_for_timeout(700)
    check("Acasă: „cât pot cheltui pe zi”", "/zi" in pg.locator(".pace").inner_text())
    check("Acasă: rezumatul săptămânii trecute", pg.locator(".week").count() == 1)
    pg.goto(f"{BASE}/tranzactii"); pg.wait_for_timeout(500)
    pg.locator(".txrow").nth(2).click(); pg.locator("button.chip", has_text="Modifică").click(); pg.wait_for_timeout(350)
    inp = pg.locator(".dialog input.input-big")
    check("editare: fereastra are suma completată", inp.input_value() != "")
    inp.fill("47"); pg.locator(".dialog .btn:not(.sm)").last.click(); pg.wait_for_timeout(500)
    check("editare: suma nouă apare în listă", pg.locator(".txrow .amt", has_text="47 lei").count() >= 1 and pg.locator(".dialog").count() == 0)
    pg.goto(f"{BASE}/raport"); pg.wait_for_timeout(700)
    pg.locator(".cal-d:not([disabled])").first.click(); pg.wait_for_timeout(150)
    check("calendar: apăsarea pe o zi arată ce s-a cheltuit", pg.locator(".cal-detail").count() == 1)
    pg.goto(f"{BASE}/obiective"); pg.wait_for_timeout(900)
    t1 = pg.locator(".tip.ok", has_text="Economisești").inner_text(); pg.locator("#wi-pct").fill("100"); pg.wait_for_timeout(100)
    check("ce-ar fi dacă: glisorul schimbă economia", pg.locator(".tip.ok", has_text="Economisești").inner_text() != t1)
    pg.goto(f"{BASE}/comun"); pg.wait_for_timeout(700)
    n0 = pg.locator("ul.shop:not(.done) li").count()
    pg.locator(".shop-add input").fill("Ouă, roșii"); pg.locator(".shop-add button").click(); pg.wait_for_timeout(400)
    check("listă comună: adaugi mai multe cu virgulă", pg.locator("ul.shop:not(.done) li").count() == n0 + 2)
    pg.locator("ul.shop:not(.done) li .shop-check").first.click(); pg.wait_for_timeout(400)
    check("listă comună: bifarea mută la „Cumpărate”", pg.locator("ul.shop:not(.done) li").count() == n0 + 1)
    pg.goto(f"{BASE}/setari"); pg.wait_for_timeout(500)
    pg.locator(".seg-3 button", has_text="Întunecat").click(); pg.wait_for_timeout(150)
    check("tema întunecată se aplică", pg.evaluate("document.documentElement.dataset.theme") == "dark")
    pg.reload(); pg.wait_for_timeout(400)
    check("tema rămâne după reîncărcare", pg.evaluate("document.documentElement.dataset.theme") == "dark")
    pg.locator(".seg-3 button", has_text="Automat").click()
    with pg.expect_download() as d: pg.locator("button", has_text="Descarcă CSV").click()
    path = d.value.path(); content = open(path, encoding="utf-8-sig").read()
    check("export CSV: fișier cu antet și diacritice", content.startswith("Data;Tip;Sumă") and "Cheltuială" in content, content[:60])
    check("fără erori JS (funcții noi)", not errs, "; ".join(errs[:2]))
    ctx.close()
    return out

if __name__ == "__main__":
    shots = {(390, 1.0, "normal", "/"), (390, 2.0, "normal", "/"), (390, 2.0, "huge", "/tranzactii"), (390, 1.0, "empty", "/"),
             (390, 1.0, "error", "/"), (1366, 1.0, "huge", "/raport"), (1920, 1.0, "normal", "/"), (740, 1.0, "normal", "/"),
             (390, 2.0, "normal", "dialog"), (320, 2.0, "huge", "/recurente"), (683, 1.0, "normal", "/obiective")}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        results = []
        for name, w, h, dpr in VIEWPORTS:
            for sc in SCALES:
                run(b, w, h, dpr, sc, "normal", results, shots)
        for w, h, dpr in [(320, 568, 2), (390, 844, 3), (1366, 768, 1)]:
            for sc in [1.0, 2.0]:
                for scen in SCENARIOS[1:]:
                    run(b, w, h, dpr, sc, scen, results, shots)
        inter = interactions(b)
        b.close()
    bad = [r for r in results if not r["ok"]]
    for r in bad: print("PROBLEMĂ", r["w"], r["h"], r["sc"], r["scen"], r["route"], "docW", r["docW"], r["issues"], r["errs"])
    print(f"\nMATRICE: {len(results)} verificări · OK: {len(results) - len(bad)} · probleme: {len(bad)}")
    for n, ok, ex in inter: print(("OK  " if ok else "NU  ") + n + (f"  ({ex})" if ex and not ok else ""))
    json.dump(dict(results=results, interactions=inter), open("/home/claude/qa/matrix.json", "w"), ensure_ascii=False)
