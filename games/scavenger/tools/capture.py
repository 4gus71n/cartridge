"""Poster + extra screenshots from staged saves. Usage: backend/.venv/bin/python tools/capture.py <out_dir> [es]"""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
locale = 'es-ES' if len(sys.argv) > 2 else 'en-US'
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root / 'export/web')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/index.html'
SAVE = {"v": 1, "seed": 777, "day": 9, "food": 4, "scrap": 7, "circuit": 3, "up": {"battery": 2, "cargo": 1},
        "mods": ["scan", "nav", "lock", "gun"], "decor": ["plant", "poster", "radio", "teddy", "lamp"], "slots": [1, None, 2, 0, 3, 4],
        "code": None, "ran": True, "log": ["Day 8: Silent Lab · Back home · +4"]}
SMART = '''# scan, grab the closest loot, shoot bots in the way
def go(tx, ty):
    for d in path_to(tx, ty):
        if look(d) == "bot":
            shoot(d)
        move(d)

for kind, x, y in scan():
    if kind != "bot" and cargo() < capacity():
        go(x, y)
        pick()
hx, hy = home()
go(hx, hy)
'''
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 360, 'height': 640}, device_scale_factor=2, has_touch=True, locale=locale)
    pg.goto(url)
    SAVE['code'] = SMART
    pg.evaluate(f"localStorage.setItem('scavenger.save', JSON.stringify({json.dumps(SAVE)}))")
    pg.reload(); pg.wait_for_timeout(800)
    pg.screenshot(path=str(out / 'bunker.png'))
    pg.evaluate("window.__scavenger.startRun({tier: 3, seed: 4242, name: 7})")
    pg.wait_for_timeout(2600)
    pg.screenshot(path=str(out / 'poster.png'))
    pg.evaluate("window.__scavenger.show('codeScr')"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / 'code-smart.png'))
    pg.evaluate("window.__scavenger.show('manual')"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / 'manual.png'))
    b.close()
print('ok', out)
