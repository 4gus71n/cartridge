"""Stage screens of the web build: capture.py <out_dir> [level] [locale] [W H].
Writes intro/play/hint/win PNGs and prints Pip's tap position (viewport fractions) for smoke.json.
poster: capture.py <out> 7 en-US 360 640  ->  <out>/2-play.png is 720x1280."""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright

web = pathlib.Path(__file__).resolve().parents[1] / "export" / "web"
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
level = int(sys.argv[2]) if len(sys.argv) > 2 else 1
locale = sys.argv[3] if len(sys.argv) > 3 else "en-US"
W, H = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (412, 915)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(web)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2, has_touch=True, is_mobile=True, locale=locale)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.add_init_script(f"localStorage.setItem('find-the-clown.level', '{level}'); localStorage.setItem('juice.muted', '1')")
    pg.goto(url); pg.wait_for_timeout(700)
    pg.screenshot(path=str(out / "1-intro.png"))
    pg.click("#play"); pg.wait_for_timeout(500)
    pg.screenshot(path=str(out / "2-play.png"))
    pip = pg.evaluate("window.__pip")
    print("pip", json.dumps(pip))
    pg.click("#hint"); pg.wait_for_timeout(400); pg.screenshot(path=str(out / "3-hint.png"))
    pg.click("#hint"); pg.wait_for_timeout(400); pg.screenshot(path=str(out / "4-hint2.png"))
    pg.touchscreen.tap(pip["fx"] * W, pip["fy"] * H); pg.wait_for_timeout(500)
    pg.screenshot(path=str(out / "5-found.png"))
    pg.wait_for_timeout(1300); pg.screenshot(path=str(out / "6-win.png"))
    pg.click("#next"); pg.wait_for_timeout(500); pg.screenshot(path=str(out / "7-next.png"))
    print("next pip", json.dumps(pg.evaluate("window.__pip")))
    b.close()
srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
