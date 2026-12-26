"""Play Seek for real in headless Chromium: find every word of the daily (drags + tap-tap), wrong drags,
reload mid-puzzle, ES grid, short phone. --poster rewrites poster.png (720x1280).

Usage: backend/.venv/bin/python games/seek/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    type("H", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(ROOT / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/index.html"
errors = []


def open_page(b, locale="en-US", w=412, h=915):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, locale=locale)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(url); pg.wait_for_timeout(500)
    return ctx, pg


st = lambda pg: pg.evaluate("window.__seek()")


def drag(pg, a, b, steps=8):
    pg.mouse.move(*a); pg.mouse.down()
    for i in range(1, steps + 1):
        pg.mouse.move(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
    pg.mouse.up(); pg.wait_for_timeout(80)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b)
    pg.click("#playDaily"); pg.wait_for_timeout(200)
    ws = st(pg)["words"]
    drag(pg, ws[0]["from"], ws[0]["to"])
    assert st(pg)["found"] == [ws[0]["w"]], st(pg)
    drag(pg, ws[1]["to"], ws[1]["from"])                      # backwards drag
    pg.touchscreen.tap(*ws[2]["from"]); pg.wait_for_timeout(80)  # tap first, then last letter
    pg.touchscreen.tap(*ws[2]["to"]); pg.wait_for_timeout(80)
    assert len(st(pg)["found"]) == 3, st(pg)["found"]
    a = ws[3]["from"]; drag(pg, a, (a[0] + 1, a[1] + 40))   # a wrong line
    pg.wait_for_timeout(100); pg.screenshot(path=str(out / "1-mid.png"))
    pg.reload(); pg.wait_for_timeout(400); pg.click("#playDaily"); pg.wait_for_timeout(200)
    assert len(st(pg)["found"]) == 3, "progress restored"
    pg.click("#hint"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / "2-hint.png"))
    for w in st(pg)["words"][3:]:
        drag(pg, w["from"], w["to"])
    pg.wait_for_timeout(300); pg.screenshot(path=str(out / "3-all-found.png"))
    pg.wait_for_selector("#over:not([hidden])", timeout=4000); pg.wait_for_timeout(200)
    s = st(pg); assert s["phase"] == "won" and s["stats"]["streak"] == 1 and s["stats"]["bestTime"] > 0, s
    pg.screenshot(path=str(out / "4-over.png"))
    pg.click("#over .to-menu"); pg.wait_for_timeout(200); pg.screenshot(path=str(out / "5-menu.png"))
    ctx.close()

    ctx, pg = open_page(b, "es-ES")
    pg.screenshot(path=str(out / "6-es-menu.png"))
    pg.click("#playDaily"); pg.wait_for_timeout(200)
    ws = st(pg)["words"]
    for w in ws[:4]:
        drag(pg, w["from"], w["to"])
    pg.screenshot(path=str(out / "7-es-grid.png"))
    ctx.close()

    ctx, pg = open_page(b, "en-US", 360, 640)
    pg.click("#playPractice"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(out / "8-small.png"))
    ctx.close()

    if "--poster" in sys.argv:
        ctx, pg = open_page(b, "en-US", 360, 640)
        pg.click("#playDaily"); pg.wait_for_timeout(200)
        ws = st(pg)["words"]
        for w in ws[:5]:
            drag(pg, w["from"], w["to"])
        w = ws[5]; pg.mouse.move(*w["from"]); pg.mouse.down()
        pg.mouse.move((w["from"][0] + w["to"][0]) / 2, (w["from"][1] + w["to"][1]) / 2, steps=5)
        pg.wait_for_timeout(1200)
        pg.screenshot(path=str(ROOT / "poster.png"))
        pg.mouse.up(); ctx.close()
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
