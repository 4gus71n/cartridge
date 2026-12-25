package com.cartridge.app.platform

/**
 * Durable per-game key/value storage, exposed to games as `window.cartridge.storage`.
 *
 * Games run in a WebView, whose localStorage/IndexedDB can be lost (origin changes,
 * WebView data resets, cache clears). This store lives in the app's own preferences
 * (Android SharedPreferences, iOS NSUserDefaults) under one namespace per game slug,
 * so a game can only see its own data.
 */
expect object GameSaveStore {
    fun get(slug: String, key: String): String?
    fun set(slug: String, key: String, value: String)
    fun remove(slug: String, key: String)
    fun keys(slug: String): List<String>
    fun clear(slug: String)
}

/** Validation + quotas shared by every platform bridge. */
object GameBridgeCore {
    const val MAX_KEY = 256
    const val MAX_VALUE = 1_000_000 // chars
    const val MAX_TOTAL = 5_000_000 // chars per game

    fun get(slug: String, key: String): String? =
        if (key.isEmpty() || key.length > MAX_KEY) null else GameSaveStore.get(slug, key)

    /** Returns false (and stores nothing) when the key/value breaks a limit. */
    fun set(slug: String, key: String, value: String): Boolean {
        if (key.isEmpty() || key.length > MAX_KEY || value.length > MAX_VALUE) return false
        val others = GameSaveStore.keys(slug).filter { it != key }
            .sumOf { (GameSaveStore.get(slug, it)?.length ?: 0) + it.length }
        if (others + key.length + value.length > MAX_TOTAL) return false
        GameSaveStore.set(slug, key, value)
        return true
    }

    fun remove(slug: String, key: String) {
        if (key.isNotEmpty() && key.length <= MAX_KEY) GameSaveStore.remove(slug, key)
    }

    fun keysJson(slug: String): String =
        GameSaveStore.keys(slug).joinToString(",", "[", "]") { "\"" + jsonEscape(it) + "\"" }

    private fun jsonEscape(s: String) = buildString {
        s.forEach { c ->
            when {
                c == '"' -> append("\\\"")
                c == '\\' -> append("\\\\")
                c < ' ' -> append("\\u" + c.code.toString(16).padStart(4, '0'))
                else -> append(c)
            }
        }
    }
}

/** Name of the native object the platform injects (Android addJavascriptInterface). */
const val GAME_BRIDGE_NATIVE = "CartridgeNative"

/**
 * Runs at document start, before any game script:
 * - defines `window.cartridge` = { available, version, platform, storage: {getItem,
 *   setItem, removeItem, keys, clear} } on top of the native object;
 * - mirrors localStorage into it ("ls:" keys);
 * - mirrors every IndexedDB database the game opens ("idb:<name>" keys, one JSON
 *   snapshot per database, binary data as base64): Godot's user:// (IDBFS "/userfs"),
 *   Emscripten, Unity, plain IndexedDB games.
 *
 * The app's copy is the source of truth: at start it overwrites the WebView's copy.
 * Every game shares one WebView origin (http://127.0.0.1:<port> on Android,
 * cartridge://games on iOS), so the WebView copy may hold another game's data under
 * the same key or database name (all Godot games use "/userfs"), or nothing at all
 * after a WebView reset, eviction or port change.
 * A write the app refuses (quota) drops the app's copy, so a stale copy never wins.
 * `window.__cartridgeFlush()` snapshots IndexedDB now (the host calls it on close).
 * Explicit storage keys and mirrored keys live in separate prefixes.
 */
const val GAME_BRIDGE_JS = """
(function () {
  if (window.cartridge && window.cartridge.__ready) return;
  var N = window.CartridgeNative;
  if (!N) return;
  function keys(prefix) {
    try { return JSON.parse(N.keys()).filter(function (k) { return k.indexOf(prefix) === 0; })
      .map(function (k) { return k.slice(prefix.length); }); } catch (e) { return []; }
  }
  function put(k, v) { if (N.setItem(k, v)) return true; N.removeItem(k); return false; }
  var storage = {
    getItem: function (k) { var v = N.getItem('kv:' + String(k)); return v === undefined ? null : v; },
    setItem: function (k, v) { return put('kv:' + String(k), String(v)); },
    removeItem: function (k) { N.removeItem('kv:' + String(k)); },
    keys: function () { return keys('kv:'); },
    clear: function () { keys('kv:').forEach(function (k) { N.removeItem('kv:' + k); }); }
  };
  window.cartridge = { __ready: true, available: true, version: 2, platform: N.platform(), storage: storage };
  try {
    var ls = window.localStorage, P = Storage.prototype;
    var set = P.setItem, rem = P.removeItem, clr = P.clear;
    keys('ls:').forEach(function (k) {
      var v = N.getItem('ls:' + k);
      if (v != null && ls.getItem(k) !== v) set.call(ls, k, v);
    });
    P.setItem = function (k, v) { set.call(this, k, v); if (this === ls) put('ls:' + String(k), String(v)); };
    P.removeItem = function (k) { rem.call(this, k); if (this === ls) N.removeItem('ls:' + String(k)); };
    P.clear = function () { clr.call(this); if (this === ls) keys('ls:').forEach(function (k) { N.removeItem('ls:' + k); }); };
  } catch (e) { console.log('cartridge localStorage mirror off: ' + e); }
  try { mirrorIndexedDB(); } catch (e) { console.log('cartridge IndexedDB mirror off: ' + e); }
  try { window.dispatchEvent(new Event('cartridgeready')); } catch (e) {}

  function mirrorIndexedDB() {
    var idb = window.indexedDB, F = IDBFactory.prototype, D = IDBDatabase.prototype;
    var open = F.open, del = F.deleteDatabase, transaction = D.transaction;
    var opened = {}, last = {}, own = false, timer = 0;
    function b64(u) {
      var s = '';
      for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return btoa(s);
    }
    function bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    function enc(v) {
      if (v === null || typeof v !== 'object') return v;
      if (v instanceof Date) return { __t: 'Date', v: v.getTime() };
      if (v instanceof ArrayBuffer) return { __t: 'ArrayBuffer', v: b64(new Uint8Array(v)) };
      if (ArrayBuffer.isView(v)) return { __t: v.constructor.name, v: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
      if (Array.isArray(v)) return v.map(enc);
      if (typeof Blob !== 'undefined' && v instanceof Blob) throw new Error('Blob values are not mirrored');
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = enc(v[k]); });
      return '__t' in o ? { __t: 'Object', v: o } : o;
    }
    function dec(v) {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(dec);
      var t = v.__t, o = {};
      if (t === 'Date') return new Date(v.v);
      if (t === 'ArrayBuffer') return bytes(v.v).buffer;
      if (t && t !== 'Object' && typeof window[t] === 'function') return new window[t](bytes(v.v).buffer);
      var src = t === 'Object' ? v.v : v;
      Object.keys(src).forEach(function (k) { o[k] = dec(src[k]); });
      return o;
    }
    function list(names) { return Array.prototype.slice.call(names); }
    // Runs before the game's own open() of the same database. IndexedDB serves open
    // requests in order and orders overlapping transactions by creation, so the game
    // only sees the database after this write finishes.
    function restore(name) {
      var json = N.getItem('idb:' + name), snap;
      if (!json) return;
      try { snap = JSON.parse(json); } catch (e) { return; }
      last[name] = json;
      var r = open.call(idb, name, snap.v);
      r.onupgradeneeded = function () {
        var db = r.result;
        Object.keys(snap.s).forEach(function (n) {
          var d = snap.s[n];
          var st = db.objectStoreNames.contains(n) ? r.transaction.objectStore(n)
            : db.createObjectStore(n, { keyPath: d.k, autoIncrement: d.a });
          d.i.forEach(function (x) {
            if (!st.indexNames.contains(x[0])) st.createIndex(x[0], x[1], { unique: x[2], multiEntry: x[3] });
          });
        });
      };
      r.onsuccess = function () {
        var db = r.result;
        var names = Object.keys(snap.s).filter(function (n) { return db.objectStoreNames.contains(n); });
        try {
          if (names.length) {
            own = true;
            var tx = db.transaction(names, 'readwrite');
            own = false;
            names.forEach(function (n) {
              var st = tx.objectStore(n);
              st.clear();
              snap.s[n].r.forEach(function (kv) {
                if (st.keyPath === null) st.put(dec(kv[1]), dec(kv[0])); else st.put(dec(kv[1]));
              });
            });
          }
        } catch (e) { own = false; console.log('cartridge IndexedDB restore ' + name + ': ' + e); }
        db.close(); // lets the transaction finish, then frees the database for the game's upgrade
      };
      // VersionError: the WebView already has a newer schema of this database; keep it.
      r.onerror = function (e) { e.preventDefault(); };
    }
    function snapshot(name) {
      return new Promise(function (done) {
        var r = open.call(idb, name);
        r.onupgradeneeded = function () { r.transaction.abort(); }; // gone: never save an empty copy
        r.onerror = function (e) { e.preventDefault(); done(); };
        r.onsuccess = function () {
          var db = r.result, names = list(db.objectStoreNames), out = { v: db.version, s: {} }, raw = {};
          db.onversionchange = function () { db.close(); };
          if (!names.length) { db.close(); return done(); }
          own = true;
          var tx = db.transaction(names, 'readonly');
          own = false;
          names.forEach(function (n) {
            var st = tx.objectStore(n);
            out.s[n] = { k: st.keyPath, a: st.autoIncrement, i: list(st.indexNames).map(function (x) {
              var ix = st.index(x); return [x, ix.keyPath, ix.unique, ix.multiEntry];
            }) };
            raw[n] = {};
            st.getAllKeys().onsuccess = function (e) { raw[n].k = e.target.result; };
            st.getAll().onsuccess = function (e) { raw[n].v = e.target.result; };
          });
          tx.oncomplete = function () {
            db.close();
            try {
              names.forEach(function (n) {
                out.s[n].r = raw[n].k.map(function (k, i) { return [enc(k), enc(raw[n].v[i])]; });
              });
              var json = JSON.stringify(out);
              if (json !== last[name]) {
                if (put('idb:' + name, json)) last[name] = json;
                else { delete last[name]; console.log('cartridge: IndexedDB ' + name + ' is over the save quota'); }
              }
            } catch (e) { console.log('cartridge IndexedDB snapshot ' + name + ': ' + e); }
            done();
          };
          tx.onabort = function () { db.close(); done(); };
        };
      });
    }
    function flush() {
      clearTimeout(timer);
      return Promise.all(Object.keys(opened).map(snapshot));
    }
    F.open = function (name) {
      if (this === idb && !own) {
        name = String(name);
        if (!opened[name]) { opened[name] = 1; restore(name); }
      }
      return open.apply(this, arguments);
    };
    F.deleteDatabase = function (name) {
      if (this === idb) { name = String(name); N.removeItem('idb:' + name); delete last[name]; delete opened[name]; }
      return del.apply(this, arguments);
    };
    D.transaction = function (stores, mode) {
      var tx = transaction.apply(this, arguments);
      if (!own && mode === 'readwrite' && opened[this.name]) {
        tx.addEventListener('complete', function () { clearTimeout(timer); timer = setTimeout(flush, 500); });
      }
      return tx;
    };
    window.__cartridgeFlush = flush;
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);
  }
})();
"""
