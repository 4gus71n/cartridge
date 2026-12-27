/* A small Python subset interpreter for drone scripts. No deps, runs in the browser and in node.
 *
 *   const prog = Py.compile(src)            // throws Py.PyError (SyntaxError) with .line
 *   Py.run(prog, { builtins, onOp, out })   // builtins: name → JS fn(args, kwargs); onOp(line) per statement
 *
 * Supported: int/float/str/bool/None, list, tuple, dict, set, f-strings, if/elif/else, while, for (+ else-less),
 * break/continue/pass, def (defaults), return, global, nonlocal-free closures, list/dict/set comprehensions,
 * a if c else b, lambda, chained comparisons, in / not in / is, slices, common list/str/dict methods,
 * import random (seeded). Not supported: classes, try/except, with, generators, *args, decorators.
 */
(function (root) {
  'use strict';

  class PyError extends Error {
    constructor(type, msg, line) { super(`${type}: ${msg}`); this.type = type; this.msg = msg; this.line = line; }
  }
  const err = (type, msg, line) => { throw new PyError(type, msg, line); };

  // ---------------------------------------------------------------- tokenizer
  const OPS = ['**=', '//=', '**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '->',
    '+', '-', '*', '/', '%', '<', '>', '=', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';'];
  const KW = new Set(['if', 'elif', 'else', 'while', 'for', 'in', 'def', 'return', 'break', 'continue', 'pass',
    'and', 'or', 'not', 'is', 'True', 'False', 'None', 'global', 'lambda', 'import', 'from', 'del']);

  function tokenize(src) {
    const toks = [], indents = [0];
    const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    let depth = 0;
    for (let ln = 0; ln < lines.length; ln++) {
      const line = lines[ln], L = ln + 1;
      let i = 0;
      if (depth === 0) {
        while (line[i] === ' ') i++;
        if (i >= line.length || line[i] === '#') continue; // blank / comment line
        const top = indents[indents.length - 1];
        if (i > top) { indents.push(i); toks.push({ t: 'INDENT', line: L }); }
        while (i < indents[indents.length - 1]) {
          indents.pop(); toks.push({ t: 'DEDENT', line: L });
          if (i > indents[indents.length - 1]) err('IndentationError', 'unindent does not match any outer indentation level', L);
        }
      }
      while (i < line.length) {
        const c = line[i];
        if (c === ' ') { i++; continue; }
        if (c === '#') break;
        if (c === '\\' && i === line.length - 1) { i++; continue; }
        // strings (optional f prefix)
        let fstr = false, j = i;
        if ((c === 'f' || c === 'F') && (line[i + 1] === '"' || line[i + 1] === "'")) { fstr = true; j = i + 1; }
        const q = line[j];
        if (q === '"' || q === "'") {
          let k = j + 1, s = '';
          while (k < line.length && line[k] !== q) {
            if (line[k] === '\\' && k + 1 < line.length) {
              const e = line[++k];
              s += e === 'n' ? '\n' : e === 't' ? '\t' : e === '0' ? '\0' : e;
            } else s += line[k];
            k++;
          }
          if (k >= line.length) err('SyntaxError', 'unterminated string literal', L);
          toks.push({ t: fstr ? 'FSTR' : 'STR', v: s, line: L });
          i = k + 1; continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(line[i + 1] || ''))) {
          const m = /^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?/.exec(line.slice(i).replace(/_/g, ''));
          const raw = line.slice(i).match(/^[\d_]*\.?[\d_]*([eE][+-]?\d+)?/)[0];
          toks.push({ t: 'NUM', v: Number(m[0]), float: /[.eE]/.test(m[0]), line: L });
          i += raw.length; continue;
        }
        if (/[A-Za-z_]/.test(c)) {
          const w = /^[A-Za-z_]\w*/.exec(line.slice(i))[0];
          toks.push({ t: KW.has(w) ? w : 'NAME', v: w, line: L });
          i += w.length; continue;
        }
        const op = OPS.find(o => line.startsWith(o, i));
        if (!op) err('SyntaxError', `invalid character '${c}'`, L);
        if ('([{'.includes(op)) depth++;
        if (')]}'.includes(op)) depth = Math.max(0, depth - 1);
        toks.push({ t: op, line: L });
        i += op.length;
      }
      if (depth === 0 && toks.length && toks[toks.length - 1].t !== 'NEWLINE' && toks[toks.length - 1].t !== 'INDENT' && toks[toks.length - 1].t !== 'DEDENT')
        toks.push({ t: 'NEWLINE', line: L });
    }
    if (depth) err('SyntaxError', "'(' was never closed", lines.length);
    if (toks.length && toks[toks.length - 1].t !== 'NEWLINE') toks.push({ t: 'NEWLINE', line: lines.length });
    while (indents.length > 1) { indents.pop(); toks.push({ t: 'DEDENT', line: lines.length }); }
    toks.push({ t: 'EOF', line: lines.length });
    return toks;
  }

  // ---------------------------------------------------------------- parser
  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = (o = 0) => toks[p + o];
    const at = t => toks[p].t === t;
    const next = () => toks[p++];
    const eat = t => (at(t) ? next() : null);
    const want = (t, what) => {
      if (at(t)) return next();
      const k = toks[p];
      err('SyntaxError', what || `expected '${t}'` + (k.t === 'NEWLINE' ? ' before end of line' : ''), k.line);
    };

    function block() {
      if (!eat('NEWLINE')) return simpleLine();
      if (!at('INDENT')) err('IndentationError', 'expected an indented block', peek().line);
      next();
      const body = [];
      while (!at('DEDENT') && !at('EOF')) body.push(...statement());
      eat('DEDENT');
      return body;
    }
    function simpleLine() {
      const out = [simple()];
      while (eat(';')) { if (at('NEWLINE')) break; out.push(simple()); }
      want('NEWLINE');
      return out;
    }
    function statement() {
      const k = peek(), line = k.line;
      if (k.t === 'if') {
        next();
        const node = { k: 'if', line, test: expr(), body: null, orelse: [] };
        want(':'); node.body = block();
        let tail = node;
        while (at('elif')) {
          const l2 = next().line;
          const n2 = { k: 'if', line: l2, test: expr(), body: null, orelse: [] };
          want(':'); n2.body = block();
          tail.orelse = [n2]; tail = n2;
        }
        if (eat('else')) { want(':'); tail.orelse = block(); }
        return [node];
      }
      if (k.t === 'while') { next(); const test = expr(); want(':'); return [{ k: 'while', line, test, body: block() }]; }
      if (k.t === 'for') {
        next(); const target = targetList(); want('in'); const iter = exprList(); want(':');
        return [{ k: 'for', line, target, iter, body: block() }];
      }
      if (k.t === 'def') {
        next(); const name = want('NAME', 'expected function name').v; want('(');
        const params = [];
        while (!at(')')) {
          const pn = want('NAME', 'expected parameter name').v;
          params.push({ name: pn, def: eat('=') ? expr() : null });
          if (!eat(',')) break;
        }
        want(')');
        if (eat('->')) expr();
        want(':');
        return [{ k: 'def', line, name, params, body: block() }];
      }
      if (k.t === 'else' || k.t === 'elif') err('SyntaxError', `'${k.t}' without a matching 'if'`, line);
      if (k.t === 'INDENT') err('IndentationError', 'unexpected indent', line);
      return simpleLine();
    }
    function simple() {
      const k = peek(), line = k.line;
      switch (k.t) {
        case 'pass': next(); return { k: 'pass', line };
        case 'break': next(); return { k: 'break', line };
        case 'continue': next(); return { k: 'continue', line };
        case 'return': next(); return { k: 'return', line, value: at('NEWLINE') || at(';') ? null : exprList() };
        case 'global': {
          next(); const names = [want('NAME').v];
          while (eat(',')) names.push(want('NAME').v);
          return { k: 'global', line, names };
        }
        case 'import': {
          next(); const name = want('NAME').v;
          return { k: 'import', line, name };
        }
        case 'from': {
          next(); const name = want('NAME').v; want('import');
          const names = [];
          if (eat('*')) names.push('*'); else { names.push(want('NAME').v); while (eat(',')) names.push(want('NAME').v); }
          return { k: 'import', line, name, names };
        }
        case 'del': { next(); return { k: 'del', line, target: expr() }; }
      }
      const e = exprList();
      if (at('=')) {
        const targets = [e];
        let value;
        while (eat('=')) { value = exprList(); targets.push(value); }
        targets.pop();
        targets.forEach(t => checkTarget(t, line));
        return { k: 'assign', line, targets, value };
      }
      const aug = ['+=', '-=', '*=', '/=', '//=', '%=', '**='].find(o => at(o));
      if (aug) { next(); checkTarget(e, line); return { k: 'aug', line, op: aug.slice(0, -1), target: e, value: exprList() }; }
      return { k: 'expr', line, e };
    }
    function checkTarget(t, line) {
      if (t.k === 'name' || t.k === 'index' || t.k === 'attr') return;
      if (t.k === 'tuple' || t.k === 'list') { t.items.forEach(x => checkTarget(x, line)); return; }
      err('SyntaxError', 'cannot assign to expression', line);
    }
    function targetList() {
      const line = peek().line, first = postfix();
      if (!at(',')) return first;
      const items = [first];
      while (eat(',')) { if (at('in')) break; items.push(postfix()); }
      return { k: 'tuple', line, items };
    }
    function exprList() {
      const line = peek().line, first = expr();
      if (!at(',')) return first;
      const items = [first];
      while (eat(',')) { if (at('NEWLINE') || at('=') || at(')') || at(';')) break; items.push(expr()); }
      return { k: 'tuple', line, items };
    }
    function expr() {
      if (at('lambda')) {
        const line = next().line, params = [];
        while (!at(':')) { params.push({ name: want('NAME').v, def: null }); if (!eat(',')) break; }
        want(':');
        return { k: 'lambda', line, params, body: expr() };
      }
      const e = orExpr();
      if (at('if') ) {
        const line = next().line; const test = orExpr(); want('else', "expected 'else' after 'if' expression");
        return { k: 'ifexp', line, test, body: e, orelse: expr() };
      }
      return e;
    }
    function orExpr() {
      let a = andExpr();
      while (at('or')) { const line = next().line; a = { k: 'or', line, a, b: andExpr() }; }
      return a;
    }
    function andExpr() {
      let a = notExpr();
      while (at('and')) { const line = next().line; a = { k: 'and', line, a, b: notExpr() }; }
      return a;
    }
    function notExpr() {
      if (at('not')) { const line = next().line; return { k: 'not', line, a: notExpr() }; }
      return compare();
    }
    function compare() {
      const line = peek().line, first = arith();
      const ops = [], rest = [];
      for (;;) {
        let op = null;
        if (['<', '>', '==', '!=', '<=', '>='].includes(peek().t)) op = next().t;
        else if (at('in')) { next(); op = 'in'; }
        else if (at('not') && peek(1).t === 'in') { p += 2; op = 'not in'; }
        else if (at('is')) { next(); op = eat('not') ? 'is not' : 'is'; }
        if (!op) break;
        ops.push(op); rest.push(arith());
      }
      return ops.length ? { k: 'cmp', line, first, ops, rest } : first;
    }
    function arith() {
      let a = term();
      while (at('+') || at('-')) { const t = next(); a = { k: 'bin', line: t.line, op: t.t, a, b: term() }; }
      return a;
    }
    function term() {
      let a = unary();
      while (at('*') || at('/') || at('//') || at('%')) { const t = next(); a = { k: 'bin', line: t.line, op: t.t, a, b: unary() }; }
      return a;
    }
    function unary() {
      if (at('-') || at('+')) { const t = next(); return { k: 'unary', line: t.line, op: t.t, a: unary() }; }
      return power();
    }
    function power() {
      const a = postfix();
      if (at('**')) { const t = next(); return { k: 'bin', line: t.line, op: '**', a, b: unary() }; }
      return a;
    }
    function postfix() {
      let e = atom();
      for (;;) {
        if (at('(')) {
          const line = next().line, args = [], kwargs = [];
          while (!at(')')) {
            if (at('NAME') && peek(1).t === '=') { const n = next().v; next(); kwargs.push([n, expr()]); }
            else {
              const a = expr();
              if (at('for')) { args.push(comprehension('gen', a, null, line)); break; }
              args.push(a);
            }
            if (!eat(',')) break;
          }
          want(')', "'(' was never closed");
          e = { k: 'call', line, fn: e, args, kwargs };
        } else if (at('[')) {
          const line = next().line;
          let idx;
          if (at(':') || peek().t !== ']') idx = sliceOrExpr(); else err('SyntaxError', 'invalid syntax', line);
          want(']');
          e = { k: 'index', line, obj: e, idx };
        } else if (at('.')) {
          const line = next().line;
          e = { k: 'attr', line, obj: e, name: want('NAME', 'expected attribute name').v };
        } else return e;
      }
    }
    function sliceOrExpr() {
      const line = peek().line;
      const part = () => (at(':') || at(']') ? null : expr());
      const lo = part();
      if (!at(':')) return lo;
      next();
      const hi = part();
      let step = null;
      if (eat(':')) step = part();
      return { k: 'slice', line, lo, hi, step };
    }
    function comprehension(kind, elt, val, line) {
      const gens = [];
      while (eat('for')) {
        const target = targetList(); want('in'); const iter = orExpr();
        const ifs = [];
        while (at('if')) { next(); ifs.push(orExpr()); }
        gens.push({ target, iter, ifs });
      }
      return { k: 'comp', line, kind, elt, val, gens };
    }
    function atom() {
      const t = next(), line = t.line;
      switch (t.t) {
        case 'NUM': return { k: 'const', line, v: t.float ? new PyFloat(t.v) : t.v };
        case 'STR': {
          let s = t.v;
          while (at('STR')) s += next().v;
          return { k: 'const', line, v: s };
        }
        case 'FSTR': return fstring(t.v, line);
        case 'True': return { k: 'const', line, v: true };
        case 'False': return { k: 'const', line, v: false };
        case 'None': return { k: 'const', line, v: null };
        case 'NAME': return { k: 'name', line, id: t.v };
        case '(': {
          if (eat(')')) return { k: 'tuple', line, items: [] };
          const first = expr();
          if (at('for')) { const c = comprehension('gen', first, null, line); want(')'); return c; }
          if (eat(')')) return first;
          const items = [first];
          while (eat(',')) { if (at(')')) break; items.push(expr()); }
          want(')', "'(' was never closed");
          return { k: 'tuple', line, items };
        }
        case '[': {
          const items = [];
          if (eat(']')) return { k: 'list', line, items };
          const first = expr();
          if (at('for')) { const c = comprehension('list', first, null, line); want(']'); return c; }
          items.push(first);
          while (eat(',')) { if (at(']')) break; items.push(expr()); }
          want(']', "'[' was never closed");
          return { k: 'list', line, items };
        }
        case '{': {
          if (eat('}')) return { k: 'dict', line, keys: [], vals: [] };
          const first = expr();
          if (eat(':')) {
            const v = expr();
            if (at('for')) { const c = comprehension('dict', first, v, line); want('}'); return c; }
            const keys = [first], vals = [v];
            while (eat(',')) { if (at('}')) break; keys.push(expr()); want(':'); vals.push(expr()); }
            want('}', "'{' was never closed");
            return { k: 'dict', line, keys, vals };
          }
          if (at('for')) { const c = comprehension('set', first, null, line); want('}'); return c; }
          const items = [first];
          while (eat(',')) { if (at('}')) break; items.push(expr()); }
          want('}');
          return { k: 'set', line, items };
        }
      }
      if (t.t === 'NEWLINE' || t.t === 'EOF') err('SyntaxError', 'invalid syntax (unexpected end of line)', line);
      if (t.t === 'INDENT') err('IndentationError', 'unexpected indent', line);
      err('SyntaxError', `invalid syntax near '${t.v || t.t}'`, line);
    }
    function fstring(s, line) {
      const parts = [];
      let i = 0, lit = '';
      while (i < s.length) {
        if (s[i] === '{' && s[i + 1] === '{') { lit += '{'; i += 2; continue; }
        if (s[i] === '}' && s[i + 1] === '}') { lit += '}'; i += 2; continue; }
        if (s[i] === '{') {
          const end = s.indexOf('}', i);
          if (end < 0) err('SyntaxError', "f-string: expecting '}'", line);
          if (lit) parts.push({ k: 'const', line, v: lit });
          lit = '';
          const inner = parse(s.slice(i + 1, end).split(':')[0]);
          if (inner.length !== 1 || inner[0].k !== 'expr') err('SyntaxError', 'f-string: invalid expression', line);
          const e = inner[0].e;
          (function fix(n) { if (n && typeof n === 'object') { if (n.line) n.line = line; Object.values(n).forEach(fix); } })(e);
          parts.push({ k: 'call', line, fn: { k: 'name', line, id: 'str' }, args: [e], kwargs: [] });
          i = end + 1; continue;
        }
        lit += s[i++];
      }
      if (lit || !parts.length) parts.push({ k: 'const', line, v: lit });
      return { k: 'fstr', line, parts };
    }

    const body = [];
    while (!at('EOF')) {
      if (eat('NEWLINE')) continue;
      body.push(...statement());
    }
    return body;
  }

  // ---------------------------------------------------------------- values
  class PyFloat { constructor(v) { this.v = v; } } // only marks float literals at parse time
  const tup = a => Object.freeze(a);
  const isTuple = v => Array.isArray(v) && Object.isFrozen(v);
  const isList = v => Array.isArray(v) && !Object.isFrozen(v);
  class PyDict { constructor() { this.m = new Map(); } }
  class PySet { constructor() { this.m = new Map(); } }
  class PyFunc { constructor(name, params, body, scope, expr) { Object.assign(this, { name, params, body, scope, expr }); } }
  class PyModule { constructor(name, attrs) { this.name = name; this.attrs = attrs; } }
  class Bound { constructor(self, name, fn) { this.self = self; this.name = name; this.fn = fn; } }

  function typeName(v) {
    if (v === null || v === undefined) return 'NoneType';
    if (typeof v === 'boolean') return 'bool';
    if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float'; // ponytail: 3.0 reports int, box floats if it matters
    if (typeof v === 'string') return 'str';
    if (isTuple(v)) return 'tuple';
    if (Array.isArray(v)) return 'list';
    if (v instanceof PyDict) return 'dict';
    if (v instanceof PySet) return 'set';
    if (v instanceof PyFunc || typeof v === 'function' || v instanceof Bound) return 'function';
    if (v instanceof PyModule) return 'module';
    return 'object';
  }

  function hashKey(v, line) {
    if (v === null) return 'N';
    if (typeof v === 'boolean') return 'n' + (+v);
    if (typeof v === 'number') return 'n' + v;
    if (typeof v === 'string') return 's' + v;
    if (isTuple(v)) return 't(' + v.map(x => hashKey(x, line)).join(',') + ')';
    err('TypeError', `unhashable type: '${typeName(v)}'`, line);
  }
  function truthy(v) {
    if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof PyDict || v instanceof PySet) return v.m.size > 0;
    return true;
  }
  function eq(a, b) {
    if (a === b) return true;
    if (typeof a === 'boolean' || typeof b === 'boolean') return +a === +b && typeof (+a) === 'number' && (typeof a !== 'string' && typeof b !== 'string');
    if (Array.isArray(a) && Array.isArray(b)) return isTuple(a) === isTuple(b) && a.length === b.length && a.every((x, i) => eq(x, b[i]));
    if (a instanceof PyDict && b instanceof PyDict) {
      if (a.m.size !== b.m.size) return false;
      for (const [k, [, v]] of a.m) { const o = b.m.get(k); if (!o || !eq(v, o[1])) return false; }
      return true;
    }
    if (a instanceof PySet && b instanceof PySet) return a.m.size === b.m.size && [...a.m.keys()].every(k => b.m.has(k));
    return false;
  }
  function repr(v) {
    if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
    return str(v);
  }
  function num(v) {
    if (Number.isInteger(v)) return String(v);
    if (!isFinite(v)) return v > 0 ? 'inf' : v < 0 ? '-inf' : 'nan';
    return String(+v.toPrecision(15));
  }
  function str(v) {
    if (v === null || v === undefined) return 'None';
    if (v === true) return 'True';
    if (v === false) return 'False';
    if (typeof v === 'number') return num(v);
    if (typeof v === 'string') return v;
    if (isTuple(v)) return '(' + v.map(repr).join(', ') + (v.length === 1 ? ',)' : ')');
    if (Array.isArray(v)) return '[' + v.map(repr).join(', ') + ']';
    if (v instanceof PyDict) return '{' + [...v.m.values()].map(([k, x]) => repr(k) + ': ' + repr(x)).join(', ') + '}';
    if (v instanceof PySet) return v.m.size ? '{' + [...v.m.values()].map(repr).join(', ') + '}' : 'set()';
    if (v instanceof PyFunc) return `<function ${v.name}>`;
    if (v instanceof PyModule) return `<module '${v.name}'>`;
    return '<built-in function>';
  }

  // ---------------------------------------------------------------- interpreter
  const BREAK = { s: 'break' }, CONTINUE = { s: 'continue' };
  class Ret { constructor(v) { this.v = v; } }

  class Scope {
    constructor(parent, globals) { this.vars = new Map(); this.parent = parent; this.globals = globals || this; this.declGlobal = new Set(); }
    get(name, line, builtins) {
      if (this.declGlobal.has(name)) return this.globals.get(name, line, builtins);
      for (let s = this; s; s = s.parent) if (s.vars.has(name)) return s.vars.get(name);
      if (this.globals.vars.has(name)) return this.globals.vars.get(name);
      if (builtins.has(name)) return builtins.get(name);
      err('NameError', `name '${name}' is not defined`, line);
    }
    set(name, v) {
      if (this.declGlobal.has(name)) this.globals.vars.set(name, v); else this.vars.set(name, v);
    }
  }

  function iterate(v, line) {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return [...v];
    if (v instanceof PyDict) return [...v.m.values()].map(([k]) => k);
    if (v instanceof PySet) return [...v.m.values()];
    err('TypeError', `'${typeName(v)}' object is not iterable`, line);
  }
  function index(seq, i, line) {
    if (typeof i === 'boolean') i = +i;
    if (typeof i !== 'number' || !Number.isInteger(i)) err('TypeError', `indices must be integers, not ${typeName(i)}`, line);
    const n = seq.length, j = i < 0 ? i + n : i;
    if (j < 0 || j >= n) err('IndexError', `${typeof seq === 'string' ? 'string' : typeName(seq)} index out of range`, line);
    return j;
  }
  function slice(seq, lo, hi, step, line) {
    step = step === null ? 1 : step;
    if (step === 0) err('ValueError', 'slice step cannot be zero', line);
    const n = seq.length;
    const norm = (v, d) => (v === null ? d : v < 0 ? Math.max(v + n, step < 0 ? -1 : 0) : Math.min(v, step < 0 ? n - 1 : n));
    const a = norm(lo, step > 0 ? 0 : n - 1), b = norm(hi, step > 0 ? n : -1);
    const out = [];
    for (let i = a; step > 0 ? i < b : i > b; i += step) out.push(typeof seq === 'string' ? seq[i] : seq[i]);
    if (typeof seq === 'string') return out.join('');
    return isTuple(seq) ? tup(out) : out;
  }
  function cmpLt(a, b, line) {
    const ta = typeof a, tb = typeof b;
    if ((ta === 'number' || ta === 'boolean') && (tb === 'number' || tb === 'boolean')) return a < b;
    if (ta === 'string' && tb === 'string') return a < b;
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.min(a.length, b.length); i++) if (!eq(a[i], b[i])) return cmpLt(a[i], b[i], line);
      return a.length < b.length;
    }
    err('TypeError', `'<' not supported between '${typeName(a)}' and '${typeName(b)}'`, line);
  }
  function contains(c, v, line) {
    if (typeof c === 'string') { if (typeof v !== 'string') err('TypeError', "'in <string>' requires string as left operand", line); return c.includes(v); }
    if (Array.isArray(c)) return c.some(x => eq(x, v));
    if (c instanceof PyDict || c instanceof PySet) return c.m.has(hashKey(v, line));
    err('TypeError', `argument of type '${typeName(c)}' is not iterable`, line);
  }
  function binop(op, a, b, line) {
    const na = typeof a === 'number' || typeof a === 'boolean', nb = typeof b === 'number' || typeof b === 'boolean';
    if (na && nb) {
      a = +a; b = +b;
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': if (b === 0) err('ZeroDivisionError', 'division by zero', line); return a / b;
        case '//': if (b === 0) err('ZeroDivisionError', 'integer division or modulo by zero', line); return Math.floor(a / b);
        case '%': if (b === 0) err('ZeroDivisionError', 'integer modulo by zero', line); return ((a % b) + b) % b;
        case '**': return a ** b;
      }
    }
    if (op === '+') {
      if (typeof a === 'string' && typeof b === 'string') return a + b;
      if (isList(a) && isList(b)) return a.concat(b);
      if (isTuple(a) && isTuple(b)) return tup(a.concat(b));
      if (typeof a === 'string' || typeof b === 'string')
        err('TypeError', `can only concatenate str (not "${typeName(typeof a === 'string' ? b : a)}") to str. Tip: use str(x)`, line);
    }
    if (op === '*') {
      const [s, n] = nb ? [a, b] : na ? [b, a] : [null, null];
      if (s !== null && Number.isInteger(+n)) {
        if (typeof s === 'string') return s.repeat(Math.max(0, n));
        if (Array.isArray(s)) { const o = []; for (let i = 0; i < n; i++) o.push(...s); return isTuple(s) ? tup(o) : o; }
      }
    }
    if (op === '%' && typeof a === 'string') return a; // ponytail: no printf formatting; use f-strings
    err('TypeError', `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`, line);
  }

  function run(prog, opts = {}) {
    const builtins = new Map(Object.entries(Object.assign({}, makeBuiltins(opts), opts.builtins || {})));
    const out = opts.out || (() => {});
    const onOp = opts.onOp || (() => {});
    const maxDepth = opts.maxDepth || 60;
    let depth = 0;
    const globals = new Scope(null);
    const modules = { random: new PyModule('random', makeRandom(opts.seed || 1)), math: new PyModule('math', makeMath()) };

    function call(fn, args, kwargs, line) {
      if (fn instanceof Bound) return fn.fn(args, line);
      if (typeof fn === 'function') {
        const r = fn(args, kwargs || {}, line);
        return r === undefined ? null : r;
      }
      if (fn instanceof PyFunc) {
        const ps = fn.params;
        if (args.length > ps.length) err('TypeError', `${fn.name}() takes ${ps.length} arguments but ${args.length} were given`, line);
        const scope = new Scope(fn.scope, globals);
        ps.forEach((prm, i) => {
          let v;
          if (i < args.length) v = args[i];
          else if (kwargs && prm.name in kwargs) v = kwargs[prm.name];
          else if (prm.def) v = prm.defv;
          else err('TypeError', `${fn.name}() missing argument '${prm.name}'`, line);
          scope.vars.set(prm.name, v);
        });
        if (++depth > maxDepth) { depth = 0; err('RecursionError', 'maximum recursion depth exceeded', line); }
        try {
          if (fn.expr) return evaluate(fn.body, scope);
          const r = execBlock(fn.body, scope);
          return r instanceof Ret ? r.v : null;
        } finally { depth--; }
      }
      err('TypeError', `'${typeName(fn)}' object is not callable`, line);
    }

    function assign(t, v, scope, line) {
      switch (t.k) {
        case 'name': scope.set(t.id, v); return;
        case 'tuple': case 'list': {
          const items = iterate(v, line);
          if (items.length !== t.items.length) err('ValueError', `expected ${t.items.length} values to unpack, got ${items.length}`, line);
          t.items.forEach((x, i) => assign(x, items[i], scope, line));
          return;
        }
        case 'index': {
          const o = evaluate(t.obj, scope), i = evaluate(t.idx, scope);
          if (isList(o)) { o[index(o, i, line)] = v; return; }
          if (o instanceof PyDict) { o.m.set(hashKey(i, line), [i, v]); return; }
          err('TypeError', `'${typeName(o)}' object does not support item assignment`, line);
        }
      }
      err('SyntaxError', 'cannot assign', line);
    }

    function execBlock(body, scope) {
      for (const s of body) {
        const r = exec(s, scope);
        if (r) return r;
      }
      return null;
    }
    function exec(s, scope) {
      onOp(s.line);
      switch (s.k) {
        case 'expr': evaluate(s.e, scope); return null;
        case 'assign': { const v = evaluate(s.value, scope); s.targets.forEach(t => assign(t, v, scope, s.line)); return null; }
        case 'aug': {
          const cur = evaluate(s.target, scope), v = evaluate(s.value, scope);
          let r;
          if (s.op === '+' && isList(cur)) { cur.push(...iterate(v, s.line)); r = cur; } else r = binop(s.op, cur, v, s.line);
          assign(s.target, r, scope, s.line);
          return null;
        }
        case 'if': return truthy(evaluate(s.test, scope)) ? execBlock(s.body, scope) : execBlock(s.orelse, scope);
        case 'while':
          while (truthy(evaluate(s.test, scope))) {
            const r = execBlock(s.body, scope);
            if (r === BREAK) break;
            if (r instanceof Ret) return r;
            onOp(s.line);
          }
          return null;
        case 'for': {
          const items = iterate(evaluate(s.iter, scope), s.line).slice();
          for (const it of items) {
            assign(s.target, it, scope, s.line);
            const r = execBlock(s.body, scope);
            if (r === BREAK) break;
            if (r instanceof Ret) return r;
            onOp(s.line);
          }
          return null;
        }
        case 'def': {
          s.params.forEach(prm => { if (prm.def) prm.defv = evaluate(prm.def, scope); });
          scope.set(s.name, new PyFunc(s.name, s.params, s.body, scope === globals ? null : scope));
          return null;
        }
        case 'return': return new Ret(s.value ? evaluate(s.value, scope) : null);
        case 'break': return BREAK;
        case 'continue': return CONTINUE;
        case 'pass': return null;
        case 'global': s.names.forEach(n => scope.declGlobal.add(n)); return null;
        case 'import': {
          const m = modules[s.name];
          if (!m) err('ModuleNotFoundError', `No module named '${s.name}'`, s.line);
          if (!s.names) scope.set(s.name, m);
          else for (const n of s.names) {
            if (n === '*') Object.entries(m.attrs).forEach(([k, v]) => scope.set(k, v));
            else if (n in m.attrs) scope.set(n, m.attrs[n]);
            else err('ImportError', `cannot import name '${n}'`, s.line);
          }
          return null;
        }
        case 'del': {
          const t = s.target;
          if (t.k === 'index') {
            const o = evaluate(t.obj, scope), i = evaluate(t.idx, scope);
            if (isList(o)) { o.splice(index(o, i, s.line), 1); return null; }
            if (o instanceof PyDict) { const k = hashKey(i, s.line); if (!o.m.delete(k)) err('KeyError', repr(i), s.line); return null; }
          }
          if (t.k === 'name') { scope.vars.delete(t.id); return null; }
          err('SyntaxError', 'cannot delete', s.line);
        }
      }
      err('SyntaxError', 'unknown statement', s.line);
    }

    function evaluate(e, scope) {
      switch (e.k) {
        case 'const': return e.v instanceof PyFloat ? e.v.v : e.v;
        case 'name': return scope.get(e.id, e.line, builtins);
        case 'tuple': return tup(e.items.map(x => evaluate(x, scope)));
        case 'list': return e.items.map(x => evaluate(x, scope));
        case 'set': { const s = new PySet(); e.items.forEach(x => { const v = evaluate(x, scope); s.m.set(hashKey(v, e.line), v); }); return s; }
        case 'dict': {
          const d = new PyDict();
          e.keys.forEach((k, i) => { const kv = evaluate(k, scope); d.m.set(hashKey(kv, e.line), [kv, evaluate(e.vals[i], scope)]); });
          return d;
        }
        case 'fstr': return e.parts.map(x => evaluate(x, scope)).join('');
        case 'or': { const a = evaluate(e.a, scope); return truthy(a) ? a : evaluate(e.b, scope); }
        case 'and': { const a = evaluate(e.a, scope); return truthy(a) ? evaluate(e.b, scope) : a; }
        case 'not': return !truthy(evaluate(e.a, scope));
        case 'ifexp': return truthy(evaluate(e.test, scope)) ? evaluate(e.body, scope) : evaluate(e.orelse, scope);
        case 'unary': {
          const v = evaluate(e.a, scope);
          if (typeof v !== 'number' && typeof v !== 'boolean') err('TypeError', `bad operand type for unary ${e.op}: '${typeName(v)}'`, e.line);
          return e.op === '-' ? -v : +v;
        }
        case 'bin': return binop(e.op, evaluate(e.a, scope), evaluate(e.b, scope), e.line);
        case 'cmp': {
          let a = evaluate(e.first, scope);
          for (let i = 0; i < e.ops.length; i++) {
            const b = evaluate(e.rest[i], scope);
            let ok;
            switch (e.ops[i]) {
              case '==': ok = eq(a, b); break;
              case '!=': ok = !eq(a, b); break;
              case '<': ok = cmpLt(a, b, e.line); break;
              case '>': ok = cmpLt(b, a, e.line); break;
              case '<=': ok = !cmpLt(b, a, e.line); break;
              case '>=': ok = !cmpLt(a, b, e.line); break;
              case 'in': ok = contains(b, a, e.line); break;
              case 'not in': ok = !contains(b, a, e.line); break;
              case 'is': ok = a === b || (a === null && b === null); break;
              case 'is not': ok = !(a === b || (a === null && b === null)); break;
            }
            if (!ok) return false;
            a = b;
          }
          return true;
        }
        case 'call': {
          const fn = evaluate(e.fn, scope);
          const args = e.args.map(x => evaluate(x, scope));
          let kwargs = null;
          if (e.kwargs.length) { kwargs = {}; e.kwargs.forEach(([k, v]) => { kwargs[k] = evaluate(v, scope); }); }
          return call(fn, args, kwargs, e.line);
        }
        case 'index': {
          const o = evaluate(e.obj, scope);
          if (e.idx.k === 'slice') {
            if (typeof o !== 'string' && !Array.isArray(o)) err('TypeError', `'${typeName(o)}' object is not subscriptable`, e.line);
            const g = x => (x ? evaluate(x, scope) : null);
            return slice(o, g(e.idx.lo), g(e.idx.hi), g(e.idx.step), e.line);
          }
          const i = evaluate(e.idx, scope);
          if (typeof o === 'string' || Array.isArray(o)) return o[index(o, i, e.line)];
          if (o instanceof PyDict) {
            const r = o.m.get(hashKey(i, e.line));
            if (!r) err('KeyError', repr(i), e.line);
            return r[1];
          }
          err('TypeError', `'${typeName(o)}' object is not subscriptable`, e.line);
        }
        case 'attr': {
          const o = evaluate(e.obj, scope);
          if (o instanceof PyModule) {
            if (!(e.name in o.attrs)) err('AttributeError', `module '${o.name}' has no attribute '${e.name}'`, e.line);
            return o.attrs[e.name];
          }
          const m = method(o, e.name, e.line);
          return new Bound(o, e.name, m);
        }
        case 'lambda': {
          e.params.forEach(prm => { prm.defv = null; });
          return new PyFunc('<lambda>', e.params, e.body, scope === globals ? null : scope, true);
        }
        case 'comp': {
          const inner = new Scope(scope === globals ? null : scope, globals);
          // comprehension variables live in their own scope, reads fall through to the enclosing one
          inner.parent = scope;
          const res = [];
          const loop = gi => {
            if (gi === e.gens.length) {
              res.push(e.kind === 'dict' ? [evaluate(e.elt, inner), evaluate(e.val, inner)] : evaluate(e.elt, inner));
              return;
            }
            const g = e.gens[gi];
            for (const it of iterate(evaluate(g.iter, inner), e.line).slice()) {
              onOp(e.line);
              assign(g.target, it, inner, e.line);
              if (g.ifs.every(c => truthy(evaluate(c, inner)))) loop(gi + 1);
            }
          };
          loop(0);
          if (e.kind === 'list' || e.kind === 'gen') return res;
          if (e.kind === 'set') { const s = new PySet(); res.forEach(v => s.m.set(hashKey(v, e.line), v)); return s; }
          const d = new PyDict(); res.forEach(([k, v]) => d.m.set(hashKey(k, e.line), [k, v])); return d;
        }
      }
      err('SyntaxError', 'unknown expression', e.line);
    }

    // Method table for built-in types. Each returns fn(args, line).
    function method(o, name, line) {
      const bad = () => err('AttributeError', `'${typeName(o)}' object has no attribute '${name}'`, line);
      const arity = (args, lo, hi) => { if (args.length < lo || args.length > hi) err('TypeError', `${name}() takes ${lo === hi ? lo : lo + '-' + hi} arguments (${args.length} given)`, line); };
      if (isList(o)) {
        const M = {
          append: a => { arity(a, 1, 1); o.push(a[0]); return null; },
          extend: a => { arity(a, 1, 1); o.push(...iterate(a[0], line)); return null; },
          insert: a => { arity(a, 2, 2); let i = a[0]; if (i < 0) i = Math.max(0, i + o.length); o.splice(Math.min(i, o.length), 0, a[1]); return null; },
          pop: a => {
            arity(a, 0, 1);
            if (!o.length) err('IndexError', 'pop from empty list', line);
            return o.splice(a.length ? index(o, a[0], line) : o.length - 1, 1)[0];
          },
          remove: a => { arity(a, 1, 1); const i = o.findIndex(x => eq(x, a[0])); if (i < 0) err('ValueError', 'list.remove(x): x not in list', line); o.splice(i, 1); return null; },
          index: a => { arity(a, 1, 1); const i = o.findIndex(x => eq(x, a[0])); if (i < 0) err('ValueError', `${repr(a[0])} is not in list`, line); return i; },
          count: a => { arity(a, 1, 1); return o.filter(x => eq(x, a[0])).length; },
          reverse: a => { arity(a, 0, 0); o.reverse(); return null; },
          sort: a => { arity(a, 0, 0); o.sort((x, y) => (cmpLt(x, y, line) ? -1 : cmpLt(y, x, line) ? 1 : 0)); return null; },
          copy: a => { arity(a, 0, 0); return o.slice(); },
          clear: a => { arity(a, 0, 0); o.length = 0; return null; },
        };
        return M[name] || bad();
      }
      if (isTuple(o)) {
        const M = {
          index: a => { const i = o.findIndex(x => eq(x, a[0])); if (i < 0) err('ValueError', 'tuple.index(x): x not in tuple', line); return i; },
          count: a => o.filter(x => eq(x, a[0])).length,
        };
        return M[name] || bad();
      }
      if (typeof o === 'string') {
        const S = a => { a.forEach(x => { if (typeof x !== 'string') err('TypeError', `must be str, not ${typeName(x)}`, line); }); };
        const M = {
          upper: () => o.toUpperCase(), lower: () => o.toLowerCase(),
          strip: () => o.trim(), lstrip: () => o.replace(/^\s+/, ''), rstrip: () => o.replace(/\s+$/, ''),
          split: a => (a.length && a[0] !== null ? (S(a), o.split(a[0])) : o.split(/\s+/).filter(Boolean)),
          join: a => { const items = iterate(a[0], line); S(items); return items.join(o); },
          startswith: a => { S(a); return o.startsWith(a[0]); }, endswith: a => { S(a); return o.endsWith(a[0]); },
          replace: a => { S(a); return o.split(a[0]).join(a[1]); },
          find: a => { S(a); return o.indexOf(a[0]); }, count: a => { S(a); return o.split(a[0]).length - 1; },
          isdigit: () => /^\d+$/.test(o),
        };
        return M[name] || bad();
      }
      if (o instanceof PyDict) {
        const M = {
          get: a => { const r = o.m.get(hashKey(a[0], line)); return r ? r[1] : (a.length > 1 ? a[1] : null); },
          keys: () => [...o.m.values()].map(r => r[0]),
          values: () => [...o.m.values()].map(r => r[1]),
          items: () => [...o.m.values()].map(r => tup([r[0], r[1]])),
          pop: a => {
            const k = hashKey(a[0], line), r = o.m.get(k);
            if (!r) { if (a.length > 1) return a[1]; err('KeyError', repr(a[0]), line); }
            o.m.delete(k); return r[1];
          },
          setdefault: a => { const k = hashKey(a[0], line); if (!o.m.has(k)) o.m.set(k, [a[0], a.length > 1 ? a[1] : null]); return o.m.get(k)[1]; },
          clear: () => { o.m.clear(); return null; },
          copy: () => { const d = new PyDict(); o.m.forEach((v, k) => d.m.set(k, v.slice())); return d; },
        };
        return M[name] || bad();
      }
      if (o instanceof PySet) {
        const M = {
          add: a => { o.m.set(hashKey(a[0], line), a[0]); return null; },
          remove: a => { if (!o.m.delete(hashKey(a[0], line))) err('KeyError', repr(a[0]), line); return null; },
          discard: a => { o.m.delete(hashKey(a[0], line)); return null; },
          clear: () => { o.m.clear(); return null; },
          copy: () => { const s = new PySet(); o.m.forEach((v, k) => s.m.set(k, v)); return s; },
        };
        return M[name] || bad();
      }
      return bad();
    }

    function makeBuiltins() {
      const one = (name, a, line) => { if (a.length !== 1) err('TypeError', `${name}() takes exactly one argument (${a.length} given)`, line); return a[0]; };
      const keyed = (items, key, line) => (key ? items.map(x => [call(key, [x], null, line), x]) : items.map(x => [x, x]));
      const sortBy = (items, key, rev, line) => {
        const k = keyed(items, key, line);
        k.sort((a, b) => (cmpLt(a[0], b[0], line) ? -1 : cmpLt(b[0], a[0], line) ? 1 : 0));
        if (rev) k.reverse();
        return k.map(x => x[1]);
      };
      const extreme = (name, sign) => (a, kw, line) => {
        const items = a.length === 1 ? iterate(a[0], line) : a;
        if (!items.length) err('ValueError', `${name}() arg is an empty sequence`, line);
        const k = keyed(items, kw.key, line);
        let best = k[0];
        for (const x of k) if (sign < 0 ? cmpLt(x[0], best[0], line) : cmpLt(best[0], x[0], line)) best = x;
        return best[1];
      };
      return {
        print: (a, kw) => { out(a.map(str).join(kw.sep !== undefined ? kw.sep : ' ')); return null; },
        len: (a, kw, line) => {
          const v = one('len', a, line);
          if (typeof v === 'string' || Array.isArray(v)) return v.length;
          if (v instanceof PyDict || v instanceof PySet) return v.m.size;
          err('TypeError', `object of type '${typeName(v)}' has no len()`, line);
        },
        range: (a, kw, line) => {
          a.forEach(x => { if (!Number.isInteger(+x)) err('TypeError', `'${typeName(x)}' object cannot be interpreted as an integer`, line); });
          const [lo, hi, st] = a.length === 1 ? [0, a[0], 1] : [a[0], a[1], a.length > 2 ? a[2] : 1];
          if (st === 0) err('ValueError', 'range() arg 3 must not be zero', line);
          const o = [];
          for (let i = lo; st > 0 ? i < hi : i > hi; i += st) { o.push(i); if (o.length > 100000) err('MemoryError', 'range too big', line); }
          return o;
        },
        abs: (a, kw, line) => Math.abs(one('abs', a, line)),
        min: extreme('min', -1), max: extreme('max', 1),
        sum: (a, kw, line) => iterate(a[0], line).reduce((s, x) => binop('+', s, x, line), a.length > 1 ? a[1] : 0),
        round: (a) => (a.length > 1 ? Math.round(a[0] * 10 ** a[1]) / 10 ** a[1] : Math.round(a[0])),
        str: (a) => (a.length ? str(a[0]) : ''),
        repr: (a) => repr(a[0]),
        int: (a, kw, line) => {
          const v = a.length ? a[0] : 0;
          if (typeof v === 'string') { if (!/^\s*[-+]?\d+\s*$/.test(v)) err('ValueError', `invalid literal for int(): ${repr(v)}`, line); return parseInt(v, 10); }
          if (typeof v === 'number' || typeof v === 'boolean') return Math.trunc(+v);
          err('TypeError', `int() argument must be a string or a number, not '${typeName(v)}'`, line);
        },
        float: (a, kw, line) => { const v = Number(a.length ? a[0] : 0); if (Number.isNaN(v)) err('ValueError', 'could not convert to float', line); return v; },
        bool: (a) => truthy(a[0]),
        list: (a, kw, line) => (a.length ? iterate(a[0], line).slice() : []),
        tuple: (a, kw, line) => tup(a.length ? iterate(a[0], line).slice() : []),
        set: (a, kw, line) => { const s = new PySet(); if (a.length) iterate(a[0], line).forEach(v => s.m.set(hashKey(v, line), v)); return s; },
        dict: (a, kw, line) => {
          const d = new PyDict();
          if (a.length) {
            if (a[0] instanceof PyDict) a[0].m.forEach((v, k) => d.m.set(k, v.slice()));
            else iterate(a[0], line).forEach(p => { const [k, v] = iterate(p, line); d.m.set(hashKey(k, line), [k, v]); });
          }
          Object.entries(kw).forEach(([k, v]) => d.m.set(hashKey(k, line), [k, v]));
          return d;
        },
        sorted: (a, kw, line) => sortBy(iterate(a[0], line).slice(), kw.key, truthy(kw.reverse), line),
        reversed: (a, kw, line) => iterate(a[0], line).slice().reverse(),
        enumerate: (a, kw, line) => iterate(a[0], line).map((v, i) => tup([i + (a[1] || 0), v])),
        zip: (a, kw, line) => {
          const ls = a.map(x => iterate(x, line)), n = ls.length ? Math.min(...ls.map(l => l.length)) : 0;
          return Array.from({ length: n }, (_, i) => tup(ls.map(l => l[i])));
        },
        any: (a, kw, line) => iterate(a[0], line).some(truthy),
        all: (a, kw, line) => iterate(a[0], line).every(truthy),
        type: (a) => typeName(a[0]),
        isinstance: () => err('NotImplementedError', 'isinstance is not available on drones'),
      };
    }

    try {
      const r = execBlock(prog, globals);
      if (r === BREAK || r === CONTINUE) err('SyntaxError', `'${r.s}' outside loop`, 0);
      if (r instanceof Ret) err('SyntaxError', "'return' outside function", 0);
    } catch (e) {
      if (e instanceof RangeError) throw new PyError('RecursionError', 'maximum recursion depth exceeded', 0);
      throw e;
    }
    return globals;
  }

  function makeRandom(seed) {
    let s = seed >>> 0 || 1;
    const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    return {
      random: () => rnd(),
      randint: (a) => a[0] + Math.floor(rnd() * (a[1] - a[0] + 1)),
      choice: (a, kw, line) => { const l = iterate(a[0], line); if (!l.length) err('IndexError', 'cannot choose from an empty sequence', line); return l[Math.floor(rnd() * l.length)]; },
      shuffle: (a) => { const l = a[0]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return null; },
    };
  }
  function makeMath() {
    return {
      sqrt: a => Math.sqrt(a[0]), floor: a => Math.floor(a[0]), ceil: a => Math.ceil(a[0]),
      hypot: a => Math.hypot(...a), pi: Math.PI, inf: Infinity,
    };
  }

  function compile(src) { return parse(src); }

  const Py = { compile, run, PyError, str, repr, tup, PyDict, PySet, isTuple, truthy, eq };
  root.Py = Py;
  if (typeof module !== 'undefined') module.exports = Py;
})(typeof window !== 'undefined' ? window : globalThis);
