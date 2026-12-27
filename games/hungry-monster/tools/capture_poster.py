"""Poster: 720x1280 shot of a real 'both' round with a food held near the open mouth.
Usage: backend/.venv/bin/python games/hungry-monster/tools/capture_poster.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

game = pathlib.Path(__file__).resolve().parent.parent
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    http.server.SimpleHTTPRequestHandler, directory=str(game / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2)
    page.add_init_script("Math.random = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();")
    page.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?fed=16")
    page.wait_for_timeout(1200)
    page.mouse.move(45, 557); page.mouse.down()  # first food on the blanket
    for i in range(1, 11):
        page.mouse.move(45 + (150 - 45) * i / 10, 557 + (420 - 557) * i / 10)
    page.wait_for_timeout(500)
    page.screenshot(path=str(game / "poster.png"))
    b.close()
print("poster.png written")
