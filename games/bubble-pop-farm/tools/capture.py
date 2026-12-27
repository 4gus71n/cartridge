"""Poster: boot the web build at 360x640 @2x (720x1280), pop bubbles, shoot the moment animals land.
Usage: backend/.venv/bin/python games/bubble-pop-farm/tools/capture.py <out.png>"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

web = pathlib.Path(__file__).resolve().parents[1] / "export" / "web"
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(web)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
    pg.wait_for_timeout(2500)
    # pop the n bubbles nearest the middle of the screen (argv[3], default 2)
    pts = pg.evaluate("""n => { const w = bpfWorld, P = innerWidth / w.w;
      return w.bubbles.slice().sort((a, b) => Math.abs(a.y - w.h * .45) - Math.abs(b.y - w.h * .45)).slice(0, n).map(b => [b.x * P, b.y * P]); }""",
                      int(sys.argv[3]) if len(sys.argv) > 3 else 2)
    for x, y in pts:
        pg.mouse.click(x, y); pg.wait_for_timeout(60)
    pg.wait_for_timeout(int(sys.argv[2]) if len(sys.argv) > 2 else 1100)
    pg.screenshot(path=sys.argv[1])
    b.close()
srv.shutdown()
