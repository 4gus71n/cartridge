"""Play Rainbow Train in headless Chromium: one wrong tap, then solve trains of every kind (balloon, number,
letter) via the hint, screenshots of each. --poster rewrites poster.png (720x1280) mid-game.

Usage: backend/.venv/bin/python games/rainbow-train/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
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


def open_page(b, query="", w=412, h=915, locale="en-US"):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, locale=locale)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(url + query)
    pg.wait_for_function("window.__rt && window.__rt().phase === 'idle'", timeout=8000)
    return ctx, pg


st = lambda pg: pg.evaluate("window.__rt()")
tap = lambda pg, xy: (pg.mouse.click(*xy), pg.wait_for_timeout(250))


def solve(pg, shot):
    n = st(pg)["n"]
    while st(pg)["hint"]:
        s = st(pg)
        tap(pg, s["pots"][s["hint"]["pi"]]); tap(pg, s["cars"][s["hint"]["ci"]])
        if sum(st(pg)["done"]) == 1 and shot:
            pg.screenshot(path=str(out / shot))
    pg.wait_for_timeout(400)
    pg.screenshot(path=str(out / (shot.replace(".png", "-party.png") if shot else f"party-{n}.png")))
    pg.wait_for_function(f"window.__rt().n === {n + 1} && window.__rt().phase === 'idle'", timeout=8000)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b, "?n=0")
    s = st(pg); h = s["hint"]
    wrong = next(i for i in range(len(s["pots"])) if i != h["pi"])
    tap(pg, s["pots"][wrong]); tap(pg, s["cars"][h["ci"]])
    assert not st(pg)["done"][h["ci"]], "wrong pot must not paint"
    pg.screenshot(path=str(out / "1-wrong.png"))
    solve(pg, "2-balloon.png")
    assert st(pg)["mode"] == "number"
    solve(pg, "3-number.png")
    assert st(pg)["mode"] == "letter"
    solve(pg, "4-letter.png")
    ctx.close()
    for n in (4, 7, 8):                       # 4-wagon trains of each kind, bigger pools
        ctx, pg = open_page(b, f"?n={n}", w=360, h=740)
        solve(pg, f"5-n{n}.png")
        ctx.close()
    if "--poster" in sys.argv:
        ctx, pg = open_page(b, "?n=4", w=360, h=640)
        s = st(pg)
        for _ in range(2):
            s = st(pg); tap(pg, s["pots"][s["hint"]["pi"]]); tap(pg, s["cars"][s["hint"]["ci"]])
        s = st(pg); tap(pg, s["pots"][s["hint"]["pi"]])
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(ROOT / "poster.png"))
        ctx.close()
    b.close()
srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
