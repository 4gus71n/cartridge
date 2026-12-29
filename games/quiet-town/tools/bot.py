"""Plays Quiet Town in headless Chromium with real taps: new life, walk to the fridge, take all, eat from the bag,
gather sticks/stones, build a campfire, then jumps the clock to see water/power cut, night and death. Screenshots
everything. Usage: backend/.venv/bin/python games/quiet-town/tools/bot.py <export_dir> <out_dir> [es]"""
import http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

web, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
lang = sys.argv[3] if len(sys.argv) > 3 else "en"
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None, "__init__": lambda s, *a, **k: http.server.SimpleHTTPRequestHandler.__init__(s, *a, directory=str(web), **k)}))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?lang={lang}")
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1200)
    shot = lambda n: pg.screenshot(path=str(out / f"{n}.png"))
    ev = lambda js: pg.evaluate(js)
    shot("01-intro")
    pg.click("#bNew"); pg.wait_for_timeout(500)
    ev("__qt.set(__qt.L.newGame(4242))"); pg.wait_for_timeout(300)
    shot("02-wake")

    def go(kind, nth=0):
        o = ev(f"(() => {{ const s = __qt.s; return s.objs.filter(o => o.k === '{kind}').sort((a, b) => Math.abs(a.x - s.x) + Math.abs(a.y - s.y) - Math.abs(b.x - s.x) - Math.abs(b.y - s.y))[{nth}]; }})()")
        for attempt in range(3):  # chickens can step away between reading their spot and the tap: retry
            o = ev(f"__qt.s.objs.find(o => o.id === {o['id']})")
            x, y = ev(f"__qt.tap({o['x']}, {o['y']})")
            pg.mouse.click(x, y)
            for _ in range(70):
                if ev("__qt.sheet") == "act": return o
                pg.wait_for_timeout(100)
        shot("fail"); raise SystemExit(f"never reached {kind} {o} now at {ev('[__qt.s.x, __qt.s.y, __qt.walking]')}")

    def press(text):
        pg.locator("#sheet button", has_text=text).first.click(); pg.wait_for_timeout(250)

    go("fridge"); shot("03-fridge-actions")
    press("Look" if lang == "en" else "Mirar"); shot("04-fridge-open")
    press("Take all" if lang == "en" else "Tomar todo")
    pg.click("#bBag"); pg.wait_for_timeout(300); shot("05-bag")
    pg.locator("#sheet button", has_text="Eat" if lang == "en" else "Comer").first.click(); pg.wait_for_timeout(300)
    assert ev("__qt.s.flags.ate") == 1, "eating failed"
    pg.click("#sclose")
    go("rock"); press("Take" if lang == "en" else "Juntar"); pg.click("#sclose")
    go("tree"); press("Gather" if lang == "en" else "Juntar"); shot("06-tree")
    pg.click("#sclose")
    # Top up materials and build a campfire through the UI.
    ev("__qt.L.give(__qt.s, 'stick', 5); __qt.L.give(__qt.s, 'stone', 3); __qt.L.give(__qt.s, 'lighter', 1)")
    pg.click("#bCraft"); pg.wait_for_timeout(300); shot("07-craft")
    def place(rid):
        sp = ev(f"__qt.L.placeSpots(__qt.s, '{rid}')[0]")
        x, y = ev(f"__qt.tap({sp['x']}, {sp['y']})"); pg.mouse.click(x, y); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Campfire" if lang == "en" else "Fogata").locator("button").click(); pg.wait_for_timeout(400)
    shot("08a-placing"); place("campfire")
    ev("__qt.L.give(__qt.s, 'log', 6)")
    pg.click("#bCraft"); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Log wall" if lang == "en" else "Pared de troncos").locator("button").click(); pg.wait_for_timeout(300)
    for _ in range(3): place("wall")
    assert ev("__qt.s.objs.filter(o => o.k === 'wall').length") == 3, "walls not built"
    ev("__qt.s.xp.forage = 12; __qt.L.give(__qt.s, 'stick', 4); __qt.L.give(__qt.s, 'rope', 1)")
    pg.click("#bCraft"); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Snare trap" if lang == "en" else "Trampa").locator("button").click(); pg.wait_for_timeout(300)
    place("trap")
    assert ev("__qt.s.objs.some(o => o.k === 'trap')"), "trap not built"
    ev("__qt.s.objs.find(o => o.k === 'trap').catch = 'rabbit'"); pg.wait_for_timeout(300); shot("08b-trap")
    # Chickens: walk to the park, grab one (retry if it flaps off), build a coop at home and put it in.
    ev("const s = __qt.s; const h = s.objs.find(o => o.k === 'chicken' && o.x > 28); s.x = h.x; s.y = h.y + 2; __qt.set(s)")
    for i in range(12):
        if ev("__qt.L.count(__qt.s.inv, 'chicken')"): break
        go("chicken"); shot("08c-chicken") if i == 0 else None
        btn = pg.locator("#sheet button", has_text="Grab" if lang == "en" else "Agarrar").first
        if btn.is_enabled(): btn.click(); pg.wait_for_timeout(250)
        pg.click("#sclose")
    assert ev("__qt.L.count(__qt.s.inv, 'chicken')") == 1, "no chicken caught"
    ev("const s = __qt.s; s.x = 14; s.y = 16; s.xp.carp = 12; ['log','log','log','log','nails','nails','nails','nails','stick','stick','hammer'].forEach(i => __qt.L.give(s, i, 1)); __qt.set(s)")
    pg.click("#bCraft"); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Chicken coop" if lang == "en" else "Gallinero").locator("button").click(); pg.wait_for_timeout(300)
    place("coop")
    go("coop"); press("Put" if lang == "en" else "Meter"); shot("08d-coop"); pg.click("#sclose")
    assert ev("__qt.s.objs.find(o => o.k === 'coop').hens") == 1, "hen not in coop"
    ev("['log','log','nails','nails'].forEach(i => __qt.L.give(__qt.s, i, 1))")
    pg.click("#bCraft"); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Door" if lang == "en" else "Puerta").first.locator("button").click(); pg.wait_for_timeout(300)
    place("door")
    assert ev("__qt.s.objs.some(o => o.k === 'door' && o.built)"), "door not built"
    assert ev("__qt.s.objs.filter(o => o.k === 'door' && o.open).length") >= 1, "home door never opened on the way out"
    shot("08e-door")
    # Fire: light the walls and the tree next to them, watch it spread, douse one with a bottle.
    ev("const s = __qt.s; const sp = __qt.L.placeSpots(s, 'wall').slice(0, 3); __qt.L.give(s, 'log', 6); sp.forEach(p => __qt.L.craft(s, 'wall', p)); s.objs.filter(o => o.k === 'wall').slice(0, 1).forEach(o => __qt.L.ignite(s, o, [])); __qt.L.give(s, 'water', 2); __qt.set(s)")
    pg.wait_for_timeout(2500); shot("08f-fire")
    assert ev("__qt.s.objs.some(o => o.fire)"), "nothing burning"
    go("wall"); press("Put out" if lang == "en" else "Apagar"); pg.wait_for_timeout(300)
    pg.locator("#sheet").screenshot(path=str(out / "08g-doused.png")) if pg.is_visible("#sheet") else None
    if pg.is_visible("#sheet"): pg.click("#sclose")
    # Weather: jump into a storm and a cloudy day.
    ev("const s = __qt.s, L = __qt.L; let d = 2; while (L.weatherOf(s, d).kind !== 'storm') d++; s.t = L.weatherOf(s, d).start + 20; s.hunger = s.thirst = s.health = 90; s.objs.forEach(o => { o.fire = 0; }); __qt.set(s)")
    pg.wait_for_timeout(1500); shot("08h-storm")
    assert ev("__qt.L.sky(__qt.s)") == "storm"
    assert ev("__qt.s.objs.some(o => o.k === 'campfire')"), "campfire not built"
    shot("08-campfire")
    pg.click("#bSkills"); pg.wait_for_timeout(300); shot("09-skills"); pg.click("#sclose")
    # Day 7: water off; evening with lights on.
    ev("const s = __qt.s; s.t = s.waterOff + 12 * 60; s.hunger = s.thirst = 90; __qt.set(s)"); pg.wait_for_timeout(600); shot("10-water-off-evening")
    ev("const s = __qt.s; s.x = 9; s.y = 18; __qt.set(s)"); pg.wait_for_timeout(300)
    go("sink"); shot("11-sink-dry"); pg.click("#sclose")
    # Day 14 night: power out, only the player and the fire glow.
    ev("const s = __qt.s; s.t = s.powerOff + 60 + 5 * 60; s.hunger = s.thirst = 90; __qt.set(s)"); pg.wait_for_timeout(600)
    ev("const s = __qt.s, d = __qt.L.dayOf(s.t); s.t = (d - 1) * 1440 + 23 * 60; __qt.set(s)"); pg.wait_for_timeout(600); shot("12-night-no-power")
    ev("const s = __qt.s; __qt.L.give(s, 'flashlight', 1); s.x = 14; s.y = 16; __qt.set(s)")
    pg.click("#bBag"); pg.wait_for_timeout(300)
    pg.locator("#sheet .row", has_text="Flashlight" if lang == "en" else "Linterna").locator("button", has_text="On" if lang == "en" else "Prender").click()
    pg.click("#sclose"); x, y = ev("__qt.tap(18, 16)"); pg.mouse.click(x, y); pg.wait_for_timeout(1200)
    assert ev("__qt.s.light") == 1, "flashlight not on"
    shot("12b-flashlight")
    # Starve to death.
    ev("const s = __qt.s; s.hunger = 0; s.thirst = 0; s.health = 0.1; __qt.set(s)"); pg.wait_for_timeout(4000)
    assert pg.is_visible("#dead"), "death screen missing"
    shot("13-dead")
    # Poster: day 9 afternoon, a little base in the front yard.
    pg.click("#bAgain"); pg.wait_for_timeout(300)
    ev("""(() => { const L = __qt.L, s = L.newGame(4242); s.t = 8 * 1440 + 15 * 60; s.x = 14; s.y = 16; s.face = -1;
      s.hunger = 64; s.thirst = 48; s.health = 88; s.books = ['fish', 'farm']; s.flags = { ate: 1, built_campfire: 1, shop: 1 };
      const put = (k, x, y, o = {}) => { s.objs.push({ id: s.objs.length, k, x, y, ...o }); };
      put('campfire', 13, 16); put('plot', 12, 18, { crop: 'tomato', g: 4, wet: 1 }); put('plot', 13, 18, { crop: 'carrot', g: 2 });
      put('plot', 14, 18, { crop: 'potato', g: 4, wet: 1 }); put('barrel', 15, 15, { w: 6 }); put('crate', 16, 17, { items: [] });
      s.inv = [{ id: 'water', n: 2 }, { id: 'rod', n: 1 }]; s.fog = s.fog.map((v, i) => Math.hypot(i % 48 - 14, Math.floor(i / 48) - 15) < 10 ? 1 : 0); s.objs.find(o => o.k === 'fridge').seen = 1; s.rev++; __qt.set(s); })()""")
    pg.wait_for_timeout(3000); shot("poster")
    b.close()
srv.shutdown()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
