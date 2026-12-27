"""Plays real levels through the wheel + lever (drag the wheel to the matching bubble, pull the lever down),
screenshots each step, fails on JS errors. Also writes poster.png with --poster.
Usage: backend/.venv/bin/python games/salvador-bubbles/tools/play.py <out_dir> [--level N] [--poster]"""
import functools, http.server, math, pathlib, sys, threading
from playwright.sync_api import sync_playwright

game = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
level = int(sys.argv[sys.argv.index("--level") + 1]) if "--level" in sys.argv else 1
poster = "--poster" in sys.argv
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
    type("H", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(game / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.add_init_script("Math.random = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();")
    page.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?level={level}")
    page.wait_for_timeout(2500)
    shot = 0
    for _ in range(20):
        st = page.evaluate("__sb()")
        if not st["bubbles"]:
            break
        P = st["P"]
        target = next((x for x in st["bubbles"] if x["k"] == st["ball"]), None)
        if not target:
            page.wait_for_timeout(500); continue
        px_, py = st["pivot"]
        want = max(-1.25, min(1.25, math.atan2(target["x"] - px_, py - target["y"])))
        wx, wy = st["wheel"]
        dx = (want - st["angle"]) / 0.028 * P
        page.mouse.move(wx * P, wy * P); page.mouse.down()
        for i in range(1, 9): page.mouse.move(wx * P + dx * i / 8, wy * P)
        page.mouse.up(); page.wait_for_timeout(250)
        lx, ly = st["lever"]
        page.mouse.move(lx * P + 10, ly * P); page.mouse.down()
        for i in range(1, 9): page.mouse.move(lx * P + 10, ly * P + 60 * i / 8)
        if poster:
            page.wait_for_timeout(30); page.screenshot(path=str(game / "poster.png")); page.mouse.up(); break
        page.wait_for_timeout(120); shot += 1
        page.screenshot(path=str(out / f"shot-{shot}.png"))
        page.mouse.up(); page.wait_for_timeout(1300)
    if not poster:
        page.wait_for_timeout(300); page.screenshot(path=str(out / "party.png"))
        page.wait_for_timeout(3500); page.screenshot(path=str(out / "next-level.png"))
        left = page.evaluate("__sb().bubbles.length")
        print("next level bubbles:", left)
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
