"""Screenshots of states the tap-only smoke can't reach (boss, inn, treasure, win, lose, Spanish), plus the poster.

Usage: backend/.venv/bin/python games/brainsword/tools/shots.py <out_dir>   (after tools/build.sh)
Each scene seeds localStorage with a save made by web/logic.js, presses Continue and acts.
"""
import functools, http.server, json, pathlib, subprocess, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)

# node builds a run, walks it to the wanted node and returns the save JSON + the right answer slot
MAKE = r"""
const L = require('./web/logic.js'), B = L.loadBank(require('./web/questions.js'));
const [realm, node, fight, hp, mhp, gold] = JSON.parse(process.argv[1]);
const s = L.newRun(31337);
while (s.realm < realm || s.node < node) L.advance(s);
s.gold = gold; s.hp = hp; s.score = 4210; s.lvl = 1 + realm * 2; s.maxHp = 60 + 10 * (s.lvl - 1); s.items = {potion: 2, fifty: 1, skip: 1};
if (fight) { const n = L.currentNode(s); L.startFight(s, B, n.doors ? n.doors[0] : null, []); if (mhp) s.fight.mhp = mhp; }
console.log(JSON.stringify({ save: s, right: s.fight ? s.fight.q.order.indexOf(0) : -1 }));
"""
def make(realm, node, fight=False, hp=60, mhp=0, gold=40):
    out = subprocess.check_output(["node", "-e", MAKE, json.dumps([realm, node, fight, hp, mhp, gold])], cwd=ROOT, text=True)
    return json.loads(out)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(ROOT / "export/web")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/index.html"

errors = []
def scene(p, name, save, locale="en-US", act=None, wait=900):
    page = p.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=2, has_touch=True, is_mobile=True, locale=locale)
    page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"{name}: {m.text}"))
    page.add_init_script(f"localStorage.setItem('brainsword.run', {json.dumps(json.dumps(save['save']))}); localStorage.setItem('juice.muted', '1');")
    page.goto(URL); page.wait_for_timeout(700)
    page.locator("#menu button").first.click(); page.wait_for_timeout(700)
    if act: act(page, save)
    page.wait_for_timeout(wait)
    page.screenshot(path=str(OUT / f"{name}.png"))
    page.close()

def go(page, _): page.locator("#go").click(); page.wait_for_timeout(900)
def boss_intro(page, _): go(page, _)
def answer(slot):
    def f(page, save):
        page.locator("#answers button").nth(save["right"] if slot == "right" else (save["right"] + 1) % 4).click()
    return f

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    scene(b, "a-boss-intro", make(2, 5), act=boss_intro)
    scene(b, "b-boss-fight", make(2, 5, fight=True, hp=55, mhp=70), wait=1200)
    scene(b, "b-boss-fight-es", make(3, 5, fight=True, hp=40), locale="es-ES", wait=1200)
    scene(b, "c-hit", make(1, 0, fight=True, hp=50), act=answer("right"), wait=260)
    scene(b, "d-hurt", make(1, 2, fight=True, hp=50), act=answer("wrong"), wait=320)
    sv = make(0, 0); sv["save"]["map"][0][1] = {"type": "inn"}; sv["save"]["node"] = 1
    scene(b, "e-inn", sv, act=go)
    scene(b, "e-inn-es", sv, locale="es-ES", act=go)
    sv = make(0, 0); sv["save"]["map"][0][1] = {"type": "treasure"}; sv["save"]["node"] = 1
    scene(b, "f-treasure", sv, act=go, wait=400)
    scene(b, "g-map-realm3", make(2, 3))
    scene(b, "h-defeat", make(1, 2, fight=True, hp=1), act=answer("wrong"), wait=2200)
    scene(b, "i-victory", make(3, 5, fight=True, mhp=1), act=answer("right"), wait=2600)
    scene(b, "j-doors-es", make(1, 0), locale="es-ES", act=go)
    # poster: boss fight right after a crit
    scene(b, "poster", make(1, 5, fight=True, hp=46, mhp=120), act=answer("right"), wait=560)
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
