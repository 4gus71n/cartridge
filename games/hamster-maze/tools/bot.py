"""Play Hamster Home for real in headless Chromium: tap the furthest visible tile on the way home, 3 levels,
check the win screen, one tap straight home, save on reload and the ES build. --poster rewrites poster.png (720x1280) mid-game.

Usage: backend/.venv/bin/python games/hamster-maze/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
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


def open_page(b, locale="en-US", w=412, h=915, scale=2, level=None):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=True, is_mobile=True, locale=locale)
    if level:
        ctx.add_init_script(f"localStorage.setItem('hamster-maze.level', '{level}')")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(url); pg.wait_for_timeout(500)
    return ctx, pg


def st(pg):
    return pg.evaluate("window.__hm()")


def tap_tile(pg, x, y):
    left, top, k, cx, cy, ts = st(pg)["client"]
    pg.mouse.click(left + ((x + 0.5) * ts - cx) * k, top + ((y + 0.5) * ts - cy) * k)


def wait_idle(pg):
    pg.wait_for_function("window.__hm().idle || window.__hm().won", timeout=30000)


def hop(pg):
    """One tap: the furthest on-screen tile on the way home."""
    s = st(pg)
    _, _, _, cx, cy, ts = s["client"]; vw, vh = s["view"]
    seen = lambda p: cx <= p["x"] * ts and (p["x"] + 1) * ts <= cx + vw and cy <= p["y"] * ts and (p["y"] + 1) * ts <= cy + vh
    tip = next((p for p in reversed(s["route"]) if seen(p)), None)
    assert tip, {k: s[k] for k in ("pos", "route", "client", "view", "level", "won")}
    tap_tile(pg, tip["x"], tip["y"]); pg.wait_for_timeout(60); wait_idle(pg)


def play_level(pg, shot=None):
    lv = st(pg)["level"]
    for _ in range(200):
        if st(pg)["won"]:
            break
        hop(pg)
    assert st(pg)["won"] and st(pg)["level"] == lv + 1, st(pg)
    pg.wait_for_selector("#win:not([hidden])", timeout=4000); pg.wait_for_timeout(300)
    if shot:
        pg.screenshot(path=str(out / shot))
    pg.click("#next"); pg.wait_for_timeout(300)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b)
    pg.screenshot(path=str(out / "1-level1.png"))
    s = st(pg)
    tap_tile(pg, s["exit"]["x"], s["exit"]["y"])       # one tap on home walks the whole way
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(out / "2-walking-home.png"))
    wait_idle(pg)
    assert st(pg)["won"], "one tap on home must get there"
    pg.wait_for_selector("#win:not([hidden])", timeout=4000); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / "3-level1-won.png"))
    pg.click("#next"); pg.wait_for_timeout(300)
    play_level(pg)
    r = st(pg)["route"]; tap_tile(pg, r[len(r) // 2]["x"], r[len(r) // 2]["y"]); pg.wait_for_timeout(60); wait_idle(pg)
    pg.screenshot(path=str(out / "4-level3-mid.png"))
    seeds = st(pg)["total"]
    pg.reload(); pg.wait_for_timeout(500)
    s = st(pg)
    assert s["level"] == 3 and s["total"] == seeds, s
    play_level(pg, "5-level3-won.png")
    ctx.close()

    ctx, pg = open_page(b, level=12)                    # a big maze: the camera scrolls
    hop(pg)
    pg.screenshot(path=str(out / "6-level12.png"))
    ctx.close()

    ctx, pg = open_page(b, "es-ES")
    play_level(pg, "7-es-won.png")
    ctx.close()

    if "--poster" in sys.argv:
        ctx, pg = open_page(b, w=360, h=640, level=2)
        s = st(pg)
        tip = s["route"][4]
        tap_tile(pg, tip["x"], tip["y"])   # mid-walk, destination marker showing
        pg.wait_for_timeout(330)
        pg.screenshot(path=str(ROOT / "poster.png"))
        ctx.close()
    b.close()

srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
