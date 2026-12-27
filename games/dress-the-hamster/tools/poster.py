"""Capture poster.png (720x1280): the real web build at 360x640 @2x with a staged outfit + gallery photo.
Usage: backend/.venv/bin/python games/dress-the-hamster/tools/poster.py"""
import functools, http.server, json, pathlib, threading, time
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
web = root / "export" / "web"
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(web)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
outfit = {"hat": "party", "glasses": "heart", "scarf": "blue", "boots": "red", "cape": "purple", "bg": "farm"}
state = {"outfit": outfit, "photos": [{**outfit, "bg": "space", "hat": "crown", "glasses": "sun"}]}
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page.add_init_script(f"localStorage.setItem('dress-the-hamster.state', {json.dumps(json.dumps(state))})")
    page.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
    time.sleep(1.6)  # the boot wave finishes, idle pose
    page.screenshot(path=str(root / "poster.png"))
    b.close()
srv.shutdown()
print("poster.png written")
