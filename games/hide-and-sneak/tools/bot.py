"""Plays Hide & Sneak in headless Chromium with real taps: walks the cop to the robber's hiding spot 5 times
(he must jump out each time, so Found goes up), taps an empty spot once, then saves screenshots.
Usage: backend/.venv/bin/python games/hide-and-sneak/tools/bot.py <export_dir> <out_dir>"""
import http.server, pathlib, sys, threading, functools
from playwright.sync_api import sync_playwright

web, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None, "__init__": lambda s, *a, **k: http.server.SimpleHTTPRequestHandler.__init__(s, *a, directory=str(web), **k)}))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1500)

    def tap_tile(x, y):
        r = pg.evaluate("(() => { const r = document.getElementById('c').getBoundingClientRect(); return [r.left, r.top, r.width / 128]; })()")
        pg.mouse.click(r[0] + (x + 0.5) * 8 * r[2], r[1] + (y + 0.5) * 8 * r[2])

    def wait_hidden():
        for _ in range(100):
            if pg.evaluate("__hs().state") == "hidden": return
            pg.wait_for_timeout(100)
        raise SystemExit("robber never hid")

    for i in range(5):
        wait_hidden(); s = pg.evaluate("__hs()")
        if i == 1: pg.screenshot(path=str(out / "poster-src.png"))
        tap_tile(s["furn"]["x"], s["furn"]["y"])
        for _ in range(120):
            if pg.evaluate("__hs().found") == i + 1: break
            pg.wait_for_timeout(100)
        else: raise SystemExit(f"round {i}: cop reached the spot but the robber stayed hidden")
        pg.wait_for_timeout(150); pg.screenshot(path=str(out / f"flush-{i}.png"))
    wait_hidden(); s = pg.evaluate("__hs()")
    empty = next(f for f in [(2, 1), (14, 1), (12, 9), (8, 26)] if not (s["furn"]["x"] <= f[0] < s["furn"]["x"] + s["furn"]["w"] and s["furn"]["y"] <= f[1] < s["furn"]["y"] + s["furn"]["h"]))
    tap_tile(*empty); pg.wait_for_timeout(3500); pg.screenshot(path=str(out / "empty-search.png"))
    found = pg.evaluate("__hs().found"); pg.reload(); pg.wait_for_timeout(800)
    assert pg.evaluate("__hs().found") == found == pg.evaluate("+localStorage.getItem('hide-and-sneak.found')"), "found not saved"
    pg.goto(pg.url.split("?")[0] + "?lang=es"); pg.wait_for_timeout(1200); pg.screenshot(path=str(out / "es.png"))
    b.close()
srv.shutdown()
print("errors:", errors or "none"); print("found:", found)
sys.exit(1 if errors else 0)
