"""Play Echo for real in headless Chromium: clear rounds in every mode, miss on purpose, screenshot.
Also captures poster.png (720x1280) mid-playback with a pad lit.

Usage: backend/.venv/bin/python games/echo/tools/bot.py <out_dir> [--poster]
Run tools/build.sh first. Fails on JS errors.
"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
poster = "--poster" in sys.argv

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    type("H", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(ROOT / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/index.html"
errors = []


def page_for(p, locale, w, h):
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, locale=locale)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(url); pg.wait_for_timeout(600)
    return b, pg


def state(pg):
    return pg.evaluate("window.__echo()")


def play_rounds(pg, mode, n, tag, shots=()):
    pg.click(f"#modes button:nth-child({['classic', 'reverse', 'chaos', 'daily'].index(mode) + 1})")
    while state(pg)["score"] < n:
        s = state(pg)
        if s["phase"] == "shuffle" and f"{tag}-shuffle" not in done_shots:
            pg.wait_for_timeout(300); pg.screenshot(path=str(out / f"{tag}-shuffle.png")); done_shots.add(f"{tag}-shuffle")
        if s["phase"] == "input":
            if s["round"] in shots and f"{tag}-turn" not in done_shots:
                pg.screenshot(path=str(out / f"{tag}-turn.png")); done_shots.add(f"{tag}-turn")
            pg.touchscreen.tap(*s["next"]); pg.wait_for_timeout(60)
        else:
            pg.wait_for_timeout(40)
    assert state(pg)["score"] == n, state(pg)


def miss(pg, tag):
    while state(pg)["phase"] != "input":
        pg.wait_for_timeout(40)
    nx = state(pg)["next"]
    vw = pg.viewport_size["width"]
    pg.touchscreen.tap(vw - nx[0], nx[1])  # mirror slot: always a different pad
    pg.wait_for_timeout(500); pg.screenshot(path=str(out / f"{tag}-reveal.png"))
    pg.wait_for_selector("#over:not([hidden])", timeout=5000)
    pg.wait_for_timeout(300); pg.screenshot(path=str(out / f"{tag}-over.png"))


done_shots = set()
with sync_playwright() as p:
    if poster:
        b, pg = page_for(p, "en-US", 360, 640)
        play_rounds(pg, "classic", 6, "poster")
        # third step of round 7's playback, while its pad is lit
        pg.wait_for_function("() => { const s = window.__echo(); return s.round === 7 && s.lit }")
        pg.wait_for_function("() => !window.__echo().lit"); pg.wait_for_function("() => window.__echo().lit")
        pg.wait_for_function("() => !window.__echo().lit"); pg.wait_for_function("() => window.__echo().lit")
        pg.wait_for_timeout(60)
        pg.screenshot(path=str(ROOT / "poster.png"))
        b.close()
    else:
        b, pg = page_for(p, "en-US", 412, 915)
        play_rounds(pg, "classic", 5, "classic", shots=(3,))
        pg.wait_for_timeout(250); pg.screenshot(path=str(out / "classic-milestone.png"))
        miss(pg, "classic")
        assert pg.evaluate("JSON.parse(localStorage.getItem('echo.bests')).classic") == 5
        pg.click("#toMenu"); pg.wait_for_timeout(300); pg.screenshot(path=str(out / "menu-after.png"))
        play_rounds(pg, "reverse", 3, "reverse", shots=(3,)); miss(pg, "reverse"); pg.click("#toMenu")
        play_rounds(pg, "chaos", 5, "chaos", shots=(5,)); miss(pg, "chaos"); pg.click("#toMenu")
        play_rounds(pg, "daily", 2, "daily"); miss(pg, "daily")
        bests = pg.evaluate("JSON.parse(localStorage.getItem('echo.bests'))")
        assert bests["reverse"] == 3 and bests["chaos"] == 5 and bests["daily"]["score"] == 2, bests
        b.close()
        b, pg = page_for(p, "es-ES", 360, 640)
        pg.screenshot(path=str(out / "es-menu.png"))
        play_rounds(pg, "reverse", 2, "es-reverse", shots=(3,)); miss(pg, "es")
        b.close()
srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
