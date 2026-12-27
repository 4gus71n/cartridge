"""Poster: 720x1280 shot of a real number level, Salvador pulling the lever with a dice ball in flight.
Usage: backend/.venv/bin/python games/salvador-bubbles/tools/capture_poster.py  (after tools/build.sh)"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

game = pathlib.Path(__file__).resolve().parent.parent
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    http.server.SimpleHTTPRequestHandler, directory=str(game / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    page.add_init_script("Math.random = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();")
    page.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?level=7")
    page.wait_for_timeout(2200)
    page.mouse.click(260, 600)  # by the lever: fires at a matching bubble
    page.wait_for_timeout(100)
    page.screenshot(path=str(game / "poster.png"))
    b.close()
print("poster.png written")
