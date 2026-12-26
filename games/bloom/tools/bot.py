"""Play Bloom for real in headless Chromium: find words up to the BLOOM rank (streak), a pangram, bad words,
reload to check saves, ES text, a short phone. --poster rewrites poster.png (720x1280).

Usage: backend/.venv/bin/python games/bloom/tools/bot.py <out_dir> [--poster]   (run tools/build.sh first)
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


st = lambda pg: pg.evaluate("window.__bloom()")


def word(pg, w, tap=False):
    if tap:  # through the petals, like a player
        for ch in w:
            pg.locator(f".petal[data-ch='{ch}']").dispatch_event("pointerdown")
        pg.click("#enter")
    else:
        pg.keyboard.type(w); pg.keyboard.press("Enter")
    pg.wait_for_timeout(60)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = open_page(b)
    pg.click("#playDaily")
    s = st(pg); P = s["p"]
    ans = sorted(s["answers"], key=len)
    word(pg, ans[0], tap=True)
    assert st(pg)["found"] == [ans[0]], st(pg)
    word(pg, "zzzz"); pg.wait_for_timeout(100)
    pg.screenshot(path=str(out / "1-reject.png"))
    pg.wait_for_timeout(400)
    word(pg, ans[0]); pg.wait_for_timeout(400)
    assert len(st(pg)["found"]) == 1, "duplicate rejected"
    pg.reload(); pg.wait_for_timeout(400); pg.click("#playDaily")
    assert st(pg)["found"] == [ans[0]], "progress restored"
    pang = next(w for w in s["answers"] if len(set(w)) == 7)
    word(pg, pang); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / "2-pangram.png"))
    for w in ans[1:]:
        if st(pg)["rank"] >= 4:
            break
        if w != pang:
            word(pg, w)
    pg.wait_for_timeout(1000)
    s = st(pg)
    assert s["rank"] >= 4 and s["stats"]["streak"] == 1, s
    pg.screenshot(path=str(out / "3-bloom-rank.png"))
    pg.click("#foundBtn"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(out / "4-found.png"))
    pg.click("#found .close-btn"); pg.click("#home"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(out / "5-menu.png"))
    pg.click("#playPractice"); pg.wait_for_timeout(200)
    for w in st(pg)["answers"]:
        word(pg, w)
    pg.wait_for_timeout(2200)
    s = st(pg); assert len(s["found"]) == len(s["answers"])
    pg.screenshot(path=str(out / "6-practice-all.png"))
    ctx.close()

    ctx, pg = open_page(b, "es-ES")
    pg.screenshot(path=str(out / "7-es-menu.png"))
    pg.click("#showHelp"); pg.wait_for_timeout(200); pg.screenshot(path=str(out / "8-es-help.png"))
    pg.click("#help .close-btn"); pg.click("#playDaily"); word(pg, "q"); pg.wait_for_timeout(100)
    pg.screenshot(path=str(out / "9-es-game.png"))
    ctx.close()

    ctx, pg = open_page(b, "en-US", 360, 640)
    pg.click("#playDaily"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(out / "10-small.png"))
    ctx.close()

    if "--poster" in sys.argv:
        ctx, pg = open_page(b, "en-US", 360, 640)
        pg.click("#playPractice"); pg.wait_for_timeout(200)
        s = st(pg)
        for w in sorted(s["answers"], key=len, reverse=True)[3:12]:
            word(pg, w)
        pg.wait_for_timeout(2500)
        part = sorted(s["answers"], key=len)[-1][:4]
        for ch in part:
            pg.locator(f".petal[data-ch='{ch}']").dispatch_event("pointerdown")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(ROOT / "poster.png"))
        ctx.close()
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
