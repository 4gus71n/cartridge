"""Plays Closing Time start to finish in headless Chromium with real taps (verb buttons, inventory slots, scene
hotspots, dialog options, keypad), screenshots every room and the ending, and writes the poster.
Usage: backend/.venv/bin/python games/closing-time/tools/bot.py <export_dir> <out_dir> [es] [--poster]"""
import http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

web, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
lang = "es" if "es" in sys.argv[3:] else "en"
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None, "__init__": lambda s, *a, **k: http.server.SimpleHTTPRequestHandler.__init__(s, *a, directory=str(web), **k)}))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?lang={lang}")
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(800)
    ev = pg.evaluate
    shot = lambda n: pg.screenshot(path=str(out / f"{n}.png"))
    shot("00-title")
    pg.click("#bNew"); pg.wait_for_timeout(600)
    verbs = ev("Object.keys(__ct.L.VERBS)")

    def idle():
        for _ in range(100):
            if not ev("__ct.walking"): return
            pg.wait_for_timeout(100)
        raise SystemExit("still walking")

    def tap_spot(hid):
        r = ev(f"__ct.L.ROOMS[__ct.s.room].hotspots.find(h => h.id === '{hid}').r")
        x, y = ev(f"__ct.tap({r[0] + r[2] / 2}, {r[1] + r[3] / 2})")
        pg.mouse.click(x, y); pg.wait_for_timeout(120); idle(); pg.wait_for_timeout(150)

    def do(verb, hid, item=None, expect=None):
        if verb: pg.locator("#verbs button").nth(verbs.index(verb)).click()
        if item: pg.click(f"#inv [data-item={item}]")
        tap_spot(hid)
        if expect: assert ev(expect), f"{verb} {hid} {item}: expected {expect}"

    def go(hid, room):
        tap_spot(hid); pg.wait_for_timeout(300)
        assert ev("__ct.s.room") == room, f"not in {room}"

    do("take", "chair", expect="__ct.s.flags.quarter"); shot("01-relax")
    do("take", "rack", expect="__ct.s.flags.bracelet")
    go("toAtrium", "atrium"); shot("02-atrium")
    go("toFood", "food"); shot("03-food-dancing")
    do("use", "radio", expect="__ct.s.flags.unplugged")
    do("talk", "rosa", expect="!document.getElementById('dialog').hidden"); shot("04-dialog")
    for i in range(3):  # out, bernie, arcade: always the first three options in order
        pg.locator("#dialog button").first.click(); pg.wait_for_timeout(200)
    shot("05-dialog-more")
    pg.locator("#dialog button").last.click(); pg.wait_for_timeout(200)
    assert ev("__ct.s.flags.askedArcade"), "no earring quest"
    do("take", "stand", expect="__ct.s.flags.pretzel")
    go("toAtrium", "atrium"); go("toArcade", "arcade"); shot("06-arcade-dark")
    do(None, "change", "quarter", expect="__ct.s.inv.includes('token')")
    do(None, "claw", "token", expect="__ct.s.flags.yoyo")
    pg.click("#inv [data-item=yoyo]"); pg.click("#inv [data-item=bracelet]"); pg.wait_for_timeout(200)
    assert ev("__ct.s.inv.includes('magyoyo')"), "combine failed"
    shot("07-inventory")
    go("toAtrium", "atrium")
    do(None, "fountain", "magyoyo", expect="__ct.s.flags.earring")
    go("toFood", "food")
    do("give", "rosa", "earring", expect="__ct.s.flags.key"); shot("08-rosa-key")
    go("toAtrium", "atrium"); go("toArcade", "arcade")
    do(None, "breaker", "key", expect="__ct.s.flags.power"); pg.wait_for_timeout(400)
    do("look", "goose", expect="__ct.s.flags.codeSeen"); shot("09-arcade-lit")
    if "--poster" in sys.argv:
        ev("__ct.skip()")
    go("toAtrium", "atrium")
    do("use", "keypad", expect="!document.getElementById('keypad').hidden")
    for k in "9999":
        pg.click(f"#keys [data-key='{k}']")
    pg.wait_for_timeout(500); assert not ev("__ct.s.flags.officeOpen")
    for k in ev("__ct.L.CODE"):
        pg.click(f"#keys [data-key='{k}']")
    pg.wait_for_timeout(500); assert ev("__ct.s.flags.officeOpen"), "code rejected"
    shot("10-atrium-open")
    go("office", "office"); shot("11-office")
    do("take", "bernie", expect="!__ct.s.flags.keycard")
    do("give", "bernie", "pretzel", expect="__ct.s.flags.keycard"); shot("12-keycard")
    go("toAtrium", "atrium"); go("toFood", "food")
    if "--poster" in sys.argv:
        pg.wait_for_timeout(400)
        pg.screenshot(path=str(out / "poster-raw.png"))
    do(None, "dock", "keycard", expect="__ct.s.won")
    for _ in range(40):
        if ev("!document.getElementById('end').hidden"): break
        ev("__ct.skip()"); pg.wait_for_timeout(150)
    pg.wait_for_timeout(500); shot("13-end")
    assert ev("!document.getElementById('end').hidden"), "no ending"
    print("moves:", ev("__ct.s.moves"))
    b.close()
srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
