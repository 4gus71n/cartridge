"""Play Hunch for real in headless Chromium: win the daily, lose a practice game, reload to check saves, ES text.
--poster rewrites poster.png (720x1280) with a mid-game board.

Usage: backend/.venv/bin/python games/hunch/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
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
WRONG = ["crane", "pilot", "about", "fight", "query", "vowel", "toxic"]


def open_page(b, locale="en-US", w=412, h=915, scale=2):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=True, is_mobile=True, locale=locale)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(url); pg.wait_for_timeout(500)
    return ctx, pg


def st(pg):
    return pg.evaluate("window.__hunch()")


def guess(pg, word):
    for ch in word:
        pg.click(f"#kb button:text-is('{ch}')")
    pg.click("#kb button.wide >> nth=0")
    pg.wait_for_function("!window.__hunch().busy", timeout=5000)
    pg.wait_for_timeout(100)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b)
    pg.click("#playDaily")
    ans = st(pg)["answer"]
    for w in [x for x in WRONG if x != ans][:2]:
        guess(pg, w)
    pg.screenshot(path=str(out / "1-daily-mid.png"))
    pg.reload(); pg.wait_for_timeout(400); pg.click("#playDaily")
    assert len(st(pg)["guesses"]) == 2, "daily progress restored after reload"
    guess(pg, ans)
    pg.wait_for_selector("#over:not([hidden])", timeout=5000); pg.wait_for_timeout(300)
    s = st(pg)
    assert s["status"] == "won" and s["stats"]["streak"] == 1 and s["stats"]["dist"][2] == 1, s
    pg.screenshot(path=str(out / "2-daily-won.png"))
    pg.click("#again")                                   # practice: lose on purpose
    ans = st(pg)["answer"]
    for w in [x for x in WRONG if x != ans][:6]:
        guess(pg, w)
    pg.wait_for_selector("#over:not([hidden])", timeout=5000); pg.wait_for_timeout(300)
    assert st(pg)["status"] == "lost"
    pg.screenshot(path=str(out / "3-practice-lost.png"))
    pg.click("#over .to-menu"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(out / "4-menu-done.png"))
    ctx.close()

    ctx, pg = open_page(b, "es-ES")
    pg.screenshot(path=str(out / "5-es-menu.png"))
    pg.click("#showHelp"); pg.wait_for_timeout(200); pg.screenshot(path=str(out / "6-es-help.png"))
    pg.click("#help .close-btn"); pg.click("#playDaily")
    guess(pg, "crane"); guess(pg, "toxic")
    pg.screenshot(path=str(out / "7-es-board.png"))
    ctx.close()

    ctx, pg = open_page(b, "en-US", 360, 640)           # short phone
    pg.click("#playPractice"); guess(pg, "crane")
    pg.screenshot(path=str(out / "8-small.png"))
    ctx.close()

    if "--poster" in sys.argv:
        ctx, pg = open_page(b, "en-US", 360, 640, 2)
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
        pg.click("#playDaily")
        ans = st(pg)["answer"]
        for w in [x for x in ["crane", "pilot", "fight"] if x != ans]:
            guess(pg, w)
        for ch in ans[:2]:
            pg.click(f"#kb button:text-is('{ch}')")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(ROOT / "poster.png"))
        ctx.close()
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
