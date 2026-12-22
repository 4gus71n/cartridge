// node --test games/_shared/juice.test.js — runs without a DOM.
const test = require('node:test');
const assert = require('node:assert');

const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
const Juice = require('./juice.js');

test('easings start at 0 and end at 1', () => {
  for (const [name, f] of Object.entries(Juice.ease)) {
    assert.ok(Math.abs(f(0)) < 1e-9, name + '(0)');
    assert.ok(Math.abs(f(1) - 1) < 1e-9, name + '(1)');
  }
});

test('every sfx preset plays through a fake AudioContext, unknown names throw', () => {
  const calls = [];
  const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0); } };
  const node = () => ({ gain: param, frequency: param, connect() {}, start: t => calls.push(t), stop() {} });
  globalThis.window = { AudioContext: class {
    constructor() { this.sampleRate = 8000; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); }
  } };
  for (const name of Juice.SFX) Juice.sfx(name);
  assert.ok(calls.length >= Juice.SFX.length);
  assert.throws(() => Juice.sfx('nope'));
});

test('mute persists and silences sfx + haptics', () => {
  let buzz = 0;
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: () => { buzz++; return true; } }, configurable: true });
  Juice.haptic('success');
  assert.strictEqual(buzz, 1);
  Juice.setMuted(true);
  assert.strictEqual(mem['juice.muted'], '1');
  assert.strictEqual(Juice.muted, true);
  Juice.haptic();
  assert.strictEqual(buzz, 1);
  Juice.setMuted(false);
});

test('tween reaches the end value and resolves', async () => {
  let now = 0;
  globalThis.performance = { now: () => now };
  globalThis.requestAnimationFrame = cb => setImmediate(() => { now += 16; cb(now); });
  let last;
  await Juice.tween(100, v => { last = v; });
  assert.strictEqual(last, 1);
});
