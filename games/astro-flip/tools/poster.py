"""Capture poster.png (720x1280): real build, staged mid-game multiball state.
Usage: backend/.venv/bin/python games/astro-flip/tools/poster.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

game = pathlib.Path(__file__).resolve().parent.parent
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    http.server.SimpleHTTPRequestHandler, directory=str(game / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
STAGE = """() => {
  const A = window.__astro; A.start();
  const s = A.s; s.events.length = 0;
  s.score = 184250; s.mult = 3; s.ball = 2; s.multiball = true;
  s.lanes = [true, false, true]; s.targets = [true, true, false, true, false];
  s.balls = [{x: 47, y: 74, vx: 0, vy: 0}, {x: 86, y: 132, vx: 0, vy: 0}, {x: 30, y: 168, vx: 0, vy: 0}];
  s.left = true; s.flippers[0].ang = -0.5; s.over = true; A.multiball(); // freeze physics for the shot
}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
    pg.wait_for_timeout(800)
    pg.evaluate(STAGE)
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(game / "poster.png"))
    b.close()
srv.shutdown()
print("poster.png written")
