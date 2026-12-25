"""Stage mid-career states in the web build and screenshot them (poster + look review).

Usage: backend/.venv/bin/python games/root-access/tools/capture.py <export_dir> <out_dir> [--poster]
Builds a save with Logic in the page, reloads, then drives the UI by selector.
"""
import functools, http.server, json, threading, sys
from playwright.sync_api import sync_playwright

root, out = sys.argv[1], sys.argv[2]
poster = '--poster' in sys.argv
H = http.server.SimpleHTTPRequestHandler
H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/index.html"

STAGE = """() => {
  const L = Logic, s = L.newGame(20261225, 'NULLBYTE');
  s.mail.forEach(m => m.read = true);
  s.board = []; s.story.stage = 1; s.rating = 52; s.money = 18450; s.time = 3 * 1440 + 22 * 60 + 17;
  Object.assign(s.rig, { cpu: 2, mem: 3, modem: 2, storage: 3 });
  Object.assign(s.tools, { keysmith: 3, unravel: 2, breach: 1, damper: 1 });
  for (const x of Object.values(s.servers)) if (!x.hidden) x.known = true;
  L.refreshBoard(s, L.rng(9));
  L.storyCheck(s); s.story.stage = 3; L.storyCheck(s);
  const halv = s.board.find(c => c.story === 's1'); L.accept(s, halv.id);
  const tr = L.genContract(s, L.rng(4), 'trace', 4); s.board.push(tr); L.accept(s, tr.id);
  s.mail.slice(0, 1).forEach(m => m.read = false);
  return L.serialize(s);
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    W, H_ = (360, 640) if poster else (412, 915)
    ctx = b.new_context(viewport={"width": W, "height": H_}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto(url); pg.wait_for_timeout(300)
    save = pg.evaluate(STAGE); pg.close()  # closing saves the fresh game, so stage the save on a new page
    ctx.add_init_script("localStorage.setItem('root-access.save', " + json.dumps(save) + ")")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.goto(url); pg.wait_for_timeout(600)
    def tap(sel, wait=350):
        loc = pg.locator(sel).first
        loc.scroll_into_view_if_needed()
        bb = loc.bounding_box()
        pg.touchscreen.tap(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2); pg.wait_for_timeout(wait)
    shot = lambda n: pg.screenshot(path=f"{out}/{n}.png")
    tap('#bootb')
    if not poster:
        tap('[data-app=jobs]'); tap('[data-act=job]'); shot('a-board')
        tap('[data-app=shop]'); shot('b-shop')
        tap('[data-app=rig]'); shot('c-rig')
        tap('[data-app=mail]'); tap('[data-act=mail]'); shot('d-mail')
    tap('[data-app=map]')
    for rid in ['relay_gull', 'relay_wren', 'relay_heron', 'relay_moth']:
        tap(f'[data-act=pick][data-id={rid}]', 150)
    tap('[data-act=pick][data-id=halvane]', 150)
    if not poster: shot('e-chain')
    tap('[data-act=connect]', 500)
    tap('[data-act=crack]', 200); tap('[data-act=damp]', 200)
    pg.wait_for_timeout(9000)
    if not poster: shot('f-host-trace')
    tap('[data-app=map]', 200)
    pg.wait_for_timeout(75000 if poster else 2000)
    shot('poster' if poster else 'g-map-trace')
    if not poster:
        pg.wait_for_timeout(40000); shot('h-late-trace')
        pg.wait_for_timeout(25000)
        shot('i-alarm')
        pg.wait_for_timeout(60000); shot('j-traced')
    b.close()
print("errors:", errs or "none")
