"""Play Patchwork for real in headless Chromium: solve the daily by dragging every piece home, a wrong drop,
reload mid-puzzle, a hard practice board, ES, short phone. --poster rewrites poster.png (720x1280).

Usage: backend/.venv/bin/python games/patchwork/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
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


st = lambda pg: pg.evaluate("window.__patch()")


def drag(pg, a, b, steps=6):
    pg.mouse.move(*a); pg.mouse.down()
    for i in range(1, steps + 1):
        pg.mouse.move(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
    pg.mouse.up(); pg.wait_for_timeout(30)


def place(pg, n):
    for _ in range(n):
        top = st(pg)["loose"][0]
        drag(pg, top["from"], top["to"])


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b)
    pg.click("#playDaily"); pg.wait_for_timeout(300)
    total = st(pg)["left"]
    pg.screenshot(path=str(out / "1-pile.png"))
    top = st(pg)["loose"][0]
    drag(pg, top["from"], (top["from"][0], top["from"][1] - 150))   # wrong drop: stays loose
    assert st(pg)["left"] == total
    place(pg, 6)
    assert st(pg)["left"] == total - 6, st(pg)["left"]
    pg.screenshot(path=str(out / "2-six-placed.png"))
    pg.reload(); pg.wait_for_timeout(400); pg.click("#playDaily"); pg.wait_for_timeout(300)
    assert st(pg)["left"] == total - 6, "progress restored"
    pg.click("#spread"); pg.wait_for_timeout(200); pg.screenshot(path=str(out / "3-spread.png"))
    place(pg, total - 6)
    pg.wait_for_timeout(500); pg.screenshot(path=str(out / "4-solved.png"))
    pg.wait_for_selector("#over:not([hidden])", timeout=4000); pg.wait_for_timeout(200)
    s = st(pg); assert s["phase"] == "won" and s["stats"]["streak"] == 1 and s["stats"]["bestTime"] > 0, s
    pg.screenshot(path=str(out / "5-over.png"))
    pg.click("#over .to-menu"); pg.wait_for_timeout(200)
    pg.click(".size[data-size='hard']"); pg.wait_for_timeout(300)
    assert st(pg)["left"] == 48
    pg.screenshot(path=str(out / "6-hard.png"))
    place(pg, 48); pg.wait_for_selector("#over:not([hidden])", timeout=4000)
    ctx.close()

    ctx, pg = open_page(b, "es-ES")
    pg.screenshot(path=str(out / "7-es-menu.png"))
    pg.click("#showHelp"); pg.wait_for_timeout(200); pg.screenshot(path=str(out / "8-es-help.png"))
    ctx.close()

    ctx, pg = open_page(b, "en-US", 360, 640)
    pg.click(".size[data-size='easy']"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / "9-small.png"))
    place(pg, 12); pg.wait_for_selector("#over:not([hidden])", timeout=4000)
    ctx.close()

    if "--poster" in sys.argv:  # a staged practice board: beach scene, half done, one piece in the air
        ctx, pg = open_page(b, "en-US", 360, 640)
        pg.evaluate("localStorage.setItem('patchwork.practice', JSON.stringify({kind: 0, seed: 1234, size: 'normal', pos: null, elapsed: 0}))")
        pg.reload(); pg.wait_for_timeout(400)
        pg.click(".size[data-size='normal']"); pg.wait_for_timeout(300)
        place(pg, 11)
        top = st(pg)["loose"][0]
        pg.mouse.move(*top["from"]); pg.mouse.down()
        pg.mouse.move((top["from"][0] + top["to"][0]) / 2, (top["from"][1] + top["to"][1]) / 2 + 40, steps=4)
        pg.wait_for_timeout(1200)
        pg.screenshot(path=str(ROOT / "poster.png"))
        pg.mouse.up(); ctx.close()
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
