"""Checks GAME_BRIDGE_JS (composeApp/.../GameBridge.kt) in headless Chromium.

A fake window.CartridgeNative (a dict, like the app's SharedPreferences/NSUserDefaults)
survives between browser contexts; a new context is a wiped WebView.
Run: backend/.venv/bin/python tools/test_game_bridge.py
"""
import json
import pathlib
import re

from playwright.sync_api import sync_playwright

KT = pathlib.Path(__file__).resolve().parent.parent / \
    "composeApp/src/commonMain/kotlin/com/cartridge/app/platform/GameBridge.kt"
BRIDGE = re.search(r'const val GAME_BRIDGE_JS = """(.*?)"""', KT.read_text(), re.S).group(1)
ORIGIN = "http://127.0.0.1:47123"  # fulfilled by page.route, no server

# Native fake: sync get/set over a dict seeded per context; setItem refuses values > 2000 chars (quota).
NATIVE = """
window.__store = %s;
window.CartridgeNative = {
  getItem: function (k) { return k in __store ? __store[k] : null; },
  setItem: function (k, v) { if (v.length > 2000) return false; __store[k] = v; return true; },
  removeItem: function (k) { delete __store[k]; },
  keys: function () { return JSON.stringify(Object.keys(__store)); },
  platform: function () { return 'test'; }
};
"""

# Emscripten IDBFS-like database, as Godot's user:// stores it.
GAME = """
<script>
window.openDb = function (version, upgrade) {
  return new Promise(function (ok, ko) {
    var r = indexedDB.open('/userfs', version || window.V || 21);
    r.onupgradeneeded = function (e) {
      var db = r.result;
      if (!db.objectStoreNames.contains('FILE_DATA'))
        db.createObjectStore('FILE_DATA').createIndex('timestamp', 'timestamp', { unique: false });
      if (!db.objectStoreNames.contains('runs'))
        db.createObjectStore('runs', { keyPath: 'id', autoIncrement: true });
      if (upgrade) upgrade(db);
    };
    r.onsuccess = function () { ok(r.result); };
    r.onerror = function () { ko(r.error); };
  });
};
window.tx = function (db, stores, mode, fn) {
  return new Promise(function (ok, ko) {
    var t = db.transaction(stores, mode), out = {};
    fn(t, out);
    t.oncomplete = function () { ok(out); };
    t.onerror = function () { ko(t.error); };
  });
};
window.writeSave = function (bytes, note) {
  return openDb().then(function (db) {
    return tx(db, ['FILE_DATA', 'runs'], 'readwrite', function (t) {
      t.objectStore('FILE_DATA').put({ timestamp: new Date(1700000000000), mode: 33206,
        contents: new Uint8Array(bytes) }, '/userfs/settings.cfg');
      t.objectStore('runs').put({ note: note, __t: 'not a tag' });
    }).then(function () { db.close(); });
  });
};
window.readSave = function (version, upgrade) {
  return openDb(version, upgrade).then(function (db) {
    return tx(db, ['FILE_DATA', 'runs'], 'readonly', function (t, out) {
      t.objectStore('FILE_DATA').get('/userfs/settings.cfg').onsuccess = function (e) { out.f = e.target.result; };
      t.objectStore('runs').getAll().onsuccess = function (e) { out.runs = e.target.result; };
    }).then(function (out) {
      db.close();
      var f = out.f;
      return f ? { bytes: Array.from(f.contents), isU8: f.contents instanceof Uint8Array,
        date: f.timestamp instanceof Date && f.timestamp.getTime(), mode: f.mode, runs: out.runs,
        stores: Array.from(db.objectStoreNames) } : null;
    });
  });
};
</script>
"""


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()

        def page_with(store, bridge=True):
            ctx = browser.new_context()
            ctx.route(ORIGIN + "/**", lambda r: r.fulfill(body=GAME, content_type="text/html"))
            if bridge:
                ctx.add_init_script(NATIVE % json.dumps(store))
                ctx.add_init_script(BRIDGE)
            page = ctx.new_page()
            page.goto(ORIGIN + "/games/x/index.html")
            return ctx, page

        def wiped(store):  # same app store, fresh WebView storage
            return page_with(store)

        # 1. A write is snapshotted automatically (debounced) and restored into a wiped WebView.
        store = {}
        ctx, page = page_with(store)
        page.evaluate("writeSave([1, 2, 255, 0], 'first')")
        page.wait_for_timeout(1200)
        store = page.evaluate("__store")
        assert "idb:/userfs" in store, store.keys()
        ctx.close()
        ctx, page = wiped(store)
        got = page.evaluate("readSave()")
        assert got and got["bytes"] == [1, 2, 255, 0] and got["isU8"], got
        assert got["date"] == 1700000000000 and got["mode"] == 33206, got
        assert got["runs"] == [{"note": "first", "__t": "not a tag", "id": 1}], got["runs"]
        ctx.close()

        # 2. The app's copy wins over another game's data in the shared origin.
        ctx = browser.new_context()
        ctx.route(ORIGIN + "/**", lambda r: r.fulfill(body=GAME, content_type="text/html"))
        other = ctx.new_page()
        other.goto(ORIGIN + "/games/other/index.html")
        other.evaluate("writeSave([9, 9], 'other game')")
        other.evaluate("localStorage.setItem('best', 'other')")
        other.close()
        ctx.add_init_script(NATIVE % json.dumps({**store, "ls:best": "mine"}))
        ctx.add_init_script(BRIDGE)
        page = ctx.new_page()
        page.goto(ORIGIN + "/games/x/index.html")
        got = page.evaluate("readSave()")
        assert got["bytes"] == [1, 2, 255, 0], got
        assert page.evaluate("localStorage.getItem('best')") == "mine"

        # 3. Schema upgrade after a restore keeps the data (game v2 adds a store).
        got = page.evaluate("readSave(22, function (db) { db.createObjectStore('extra'); })")
        assert got["bytes"] == [1, 2, 255, 0] and "extra" in got["stores"], got
        page.evaluate("__cartridgeFlush()")
        assert json.loads(page.evaluate("__store")["idb:/userfs"])["v"] == 22
        page.evaluate("window.V = 22")

        # 4. A write over quota drops the app's copy, so a stale copy can't win later.
        page.evaluate("localStorage.setItem('best', 'x'.repeat(3000))")
        assert "ls:best" not in page.evaluate("__store")
        page.evaluate("writeSave(new Array(3000).fill(7), 'big')")
        page.evaluate("__cartridgeFlush()")
        assert "idb:/userfs" not in page.evaluate("__store")
        assert page.evaluate("cartridge.storage.setItem('k', 'y'.repeat(3000))") is False
        assert page.evaluate("cartridge.storage.getItem('k')") is None

        # 5. deleteDatabase drops the snapshot too.
        page.evaluate("writeSave([5], 'small')")
        page.evaluate("__cartridgeFlush()")
        assert "idb:/userfs" in page.evaluate("__store")
        page.evaluate("new Promise(function (ok) { indexedDB.deleteDatabase('/userfs').onsuccess = ok; })")
        assert "idb:/userfs" not in page.evaluate("__store")
        ctx.close()

        # 6. Without the native object (plain browser) nothing is defined and games still work.
        ctx, page = page_with({}, bridge=False)
        page.evaluate("writeSave([3], 'plain')")
        assert page.evaluate("readSave()")["bytes"] == [3]
        assert page.evaluate("typeof window.cartridge") == "undefined"
        ctx.close()

        browser.close()
    print("game bridge: all checks passed")


if __name__ == "__main__":
    run()
