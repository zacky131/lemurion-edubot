/**
 * A tiny, safe, Python-flavoured robot language for Code It. No eval, no access to the page:
 * the program is tokenised, parsed into a tree and walked by a generator that yields every time
 * the robot has to do something that takes time (drive, turn, wait, move a joint).
 *
 *   # comment
 *   x = 0.5
 *   repeat 4:            for i in range(4):
 *       forward(x)           print(i)
 *       turn(90)
 *   while distance() > 0.3:
 *       forward(0.1)
 *   if distance() < 0.5:
 *       turn(-90)
 *   elif heading() > 0:
 *       turn(10)
 *   else:
 *       stop()
 *
 * Expressions: numbers, "strings", True/False, variables, + - * / %, comparisons, and/or/not,
 * function calls. Errors carry a code + line so the UI can explain them in the reader's language.
 */
export type Value = number | string | boolean;

export class ScriptError extends Error {
  constructor(public code: ErrCode, public line: number, public detail = '') { super(`${code}@${line}:${detail}`); }
}
export type ErrCode = 'syntax' | 'indent' | 'block' | 'unknown' | 'args' | 'var' | 'type' | 'loop' | 'zero' | 'host';

type Tok = { t: 'num' | 'str' | 'name' | 'op'; v: string };
type Expr =
  | { k: 'lit'; v: Value }
  | { k: 'var'; name: string }
  | { k: 'call'; name: string; args: Expr[] }
  | { k: 'un'; op: string; e: Expr }
  | { k: 'bin'; op: string; a: Expr; b: Expr };
type Stmt =
  | { k: 'expr'; e: Expr; line: number }
  | { k: 'set'; name: string; e: Expr; line: number }
  | { k: 'repeat'; n: Expr; body: Stmt[]; line: number }
  | { k: 'for'; name: string; n: Expr; body: Stmt[]; line: number }
  | { k: 'while'; c: Expr; body: Stmt[]; line: number }
  | { k: 'if'; c: Expr; body: Stmt[]; els: Stmt[] | null; line: number };

const KEYWORDS = new Set(['repeat', 'while', 'if', 'elif', 'else', 'for', 'in', 'range', 'and', 'or', 'not', 'True', 'False']);

function tokenize(src: string, line: number): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (c === '#') break;
    const num = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (num) { out.push({ t: 'num', v: num[1] }); i += num[1].length; continue; }
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (name) { out.push({ t: 'name', v: name[0] }); i += name[0].length; continue; }
    if (c === '"' || c === "'") {
      const end = src.indexOf(c, i + 1);
      if (end < 0) throw new ScriptError('syntax', line, c);
      out.push({ t: 'str', v: src.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    const op = /^(==|!=|<=|>=|[-+*/%()<>=,:])/.exec(src.slice(i));
    if (op) { out.push({ t: 'op', v: op[1] }); i += op[1].length; continue; }
    throw new ScriptError('syntax', line, c);
  }
  return out;
}

/** Expression parser over one line's tokens (precedence climbing). */
class ExprParser {
  i = 0;
  constructor(private toks: Tok[], private line: number) {}
  peek(v?: string) { const t = this.toks[this.i]; return v === undefined ? t : t && t.v === v ? t : undefined; }
  take(v?: string) {
    const t = this.toks[this.i];
    if (!t || (v !== undefined && t.v !== v)) throw new ScriptError('syntax', this.line, v ?? '');
    this.i++;
    return t;
  }
  done() { return this.i >= this.toks.length; }
  expr(): Expr { return this.or(); }
  or(): Expr { let a = this.and(); while (this.peek('or')) { this.i++; a = { k: 'bin', op: 'or', a, b: this.and() }; } return a; }
  and(): Expr { let a = this.not(); while (this.peek('and')) { this.i++; a = { k: 'bin', op: 'and', a, b: this.not() }; } return a; }
  not(): Expr { if (this.peek('not')) { this.i++; return { k: 'un', op: 'not', e: this.not() }; } return this.cmp(); }
  cmp(): Expr {
    let a = this.add();
    while (true) {
      const t = this.peek();
      if (!t || t.t !== 'op' || !['==', '!=', '<', '>', '<=', '>='].includes(t.v)) return a;
      this.i++;
      a = { k: 'bin', op: t.v, a, b: this.add() };
    }
  }
  add(): Expr {
    let a = this.mul();
    while (this.peek('+') || this.peek('-')) { const op = this.take().v; a = { k: 'bin', op, a, b: this.mul() }; }
    return a;
  }
  mul(): Expr {
    let a = this.unary();
    while (this.peek('*') || this.peek('/') || this.peek('%')) { const op = this.take().v; a = { k: 'bin', op, a, b: this.unary() }; }
    return a;
  }
  unary(): Expr {
    if (this.peek('-')) { this.i++; return { k: 'un', op: '-', e: this.unary() }; }
    if (this.peek('+')) { this.i++; return this.unary(); }
    return this.atom();
  }
  atom(): Expr {
    const t = this.take();
    if (t.t === 'num') return { k: 'lit', v: Number(t.v) };
    if (t.t === 'str') return { k: 'lit', v: t.v };
    if (t.v === '(') { const e = this.expr(); this.take(')'); return e; }
    if (t.t === 'name') {
      if (t.v === 'True' || t.v === 'False') return { k: 'lit', v: t.v === 'True' };
      if (KEYWORDS.has(t.v)) throw new ScriptError('syntax', this.line, t.v);
      if (this.peek('(')) {
        this.i++;
        const args: Expr[] = [];
        if (!this.peek(')')) {
          args.push(this.expr());
          while (this.peek(',')) { this.i++; args.push(this.expr()); }
        }
        this.take(')');
        return { k: 'call', name: t.v, args };
      }
      return { k: 'var', name: t.v };
    }
    throw new ScriptError('syntax', this.line, t.v);
  }
}

interface Line { n: number; indent: number; toks: Tok[] }

export function parse(src: string): Stmt[] {
  const lines: Line[] = [];
  src.replace(/\r/g, '').split('\n').forEach((raw, idx) => {
    const text = raw.replace(/\t/g, '    ');
    const toks = tokenize(text, idx + 1);
    if (toks.length) lines.push({ n: idx + 1, indent: text.length - text.trimStart().length, toks });
  });
  let pos = 0;

  function block(indent: number): Stmt[] {
    const out: Stmt[] = [];
    while (pos < lines.length) {
      const ln = lines[pos];
      if (ln.indent < indent) break;
      if (ln.indent > indent) throw new ScriptError('indent', ln.n);
      out.push(stmt(ln, indent));
    }
    return out;
  }

  function body(ln: Line, indent: number) {
    const next = lines[pos];
    if (!next || next.indent <= indent) throw new ScriptError('block', ln.n);
    return block(next.indent);
  }

  function header(ln: Line, from: number) {
    const last = ln.toks[ln.toks.length - 1];
    if (!last || last.v !== ':') throw new ScriptError('syntax', ln.n, ':');
    const p = new ExprParser(ln.toks.slice(from, -1), ln.n);
    return p;
  }

  function cond(ln: Line, from: number) {
    const p = header(ln, from);
    const e = p.expr();
    if (!p.done()) throw new ScriptError('syntax', ln.n, p.peek()!.v);
    return e;
  }

  function ifChain(ln: Line, indent: number): Stmt {
    const c = cond(ln, 1);
    pos++;
    const b = body(ln, indent);
    let els: Stmt[] | null = null;
    const nx = lines[pos];
    if (nx && nx.indent === indent && nx.toks[0].v === 'elif') els = [ifChain(nx, indent)];
    else if (nx && nx.indent === indent && nx.toks[0].v === 'else') {
      if (nx.toks.length !== 2 || nx.toks[1].v !== ':') throw new ScriptError('syntax', nx.n, ':');
      pos++;
      els = body(nx, indent);
    }
    return { k: 'if', c, body: b, els, line: ln.n };
  }

  function stmt(ln: Line, indent: number): Stmt {
    const first = ln.toks[0].v;
    if (first === 'if') return ifChain(ln, indent);
    if (first === 'elif' || first === 'else') throw new ScriptError('syntax', ln.n, first);
    if (first === 'while') { const c = cond(ln, 1); pos++; return { k: 'while', c, body: body(ln, indent), line: ln.n }; }
    if (first === 'repeat') { const n = cond(ln, 1); pos++; return { k: 'repeat', n, body: body(ln, indent), line: ln.n }; }
    if (first === 'for') {
      // for NAME in range(EXPR):
      const t = ln.toks;
      if (t.length < 7 || t[1].t !== 'name' || t[2].v !== 'in' || t[3].v !== 'range' || t[4].v !== '(' || t[t.length - 2].v !== ')')
        throw new ScriptError('syntax', ln.n, 'for');
      const p = new ExprParser(t.slice(5, -2), ln.n);
      const n = p.expr();
      if (!p.done()) throw new ScriptError('syntax', ln.n, p.peek()!.v);
      pos++;
      return { k: 'for', name: t[1].v, n, body: body(ln, indent), line: ln.n };
    }
    pos++;
    if (ln.toks.length >= 2 && ln.toks[0].t === 'name' && ln.toks[1].v === '=' && !KEYWORDS.has(first)) {
      const p = new ExprParser(ln.toks.slice(2), ln.n);
      const e = p.expr();
      if (!p.done()) throw new ScriptError('syntax', ln.n, p.peek()!.v);
      return { k: 'set', name: first, e, line: ln.n };
    }
    const p = new ExprParser(ln.toks, ln.n);
    const e = p.expr();
    if (!p.done()) throw new ScriptError('syntax', ln.n, p.peek()!.v);
    return { k: 'expr', e, line: ln.n };
  }

  const prog = block(0);
  if (pos < lines.length) throw new ScriptError('indent', lines[pos].n);
  return prog;
}

// ---------------------------------------------------------------- runtime

/** What a host function returns: a value now, or an action the robot needs time for. */
export type HostResult = { value: Value } | { action: unknown };
export interface Host {
  /** Number of arguments accepted for `name`, or undefined if it does not exist. */
  arity(name: string): [number, number] | undefined;
  call(name: string, args: Value[], line: number): HostResult;
}
export type Yielded = { line: number; action: unknown } | { line: number; print: string };

const MAX_STEPS_WITHOUT_ACTION = 20000;

export function* run(prog: Stmt[], host: Host): Generator<Yielded, void, void> {
  const vars = new Map<string, Value>();
  let steps = 0;
  const tick = (line: number) => { if (++steps > MAX_STEPS_WITHOUT_ACTION) throw new ScriptError('loop', line); };

  const num = (v: Value, line: number) => {
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    throw new ScriptError('type', line, String(v));
  };
  const truthy = (v: Value) => (typeof v === 'string' ? v.length > 0 : Boolean(v));

  // evaluation may need to yield (a call to forward() inside an expression), so it is a generator too
  function* ev(e: Expr, line: number): Generator<Yielded, Value, void> {
    tick(line);
    switch (e.k) {
      case 'lit': return e.v;
      case 'var':
        if (!vars.has(e.name)) throw new ScriptError(host.arity(e.name) ? 'args' : 'var', line, e.name);
        return vars.get(e.name)!;
      case 'un': {
        const v = yield* ev(e.e, line);
        return e.op === 'not' ? !truthy(v) : -num(v, line);
      }
      case 'bin': {
        if (e.op === 'and') { const a = yield* ev(e.a, line); return truthy(a) ? yield* ev(e.b, line) : a; }
        if (e.op === 'or') { const a = yield* ev(e.a, line); return truthy(a) ? a : yield* ev(e.b, line); }
        const a = yield* ev(e.a, line), b = yield* ev(e.b, line);
        if (e.op === '+' && (typeof a === 'string' || typeof b === 'string')) return String(a) + String(b);
        if (e.op === '==') return a === b;
        if (e.op === '!=') return a !== b;
        const x = num(a, line), y = num(b, line);
        switch (e.op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/': if (y === 0) throw new ScriptError('zero', line); return x / y;
          case '%': if (y === 0) throw new ScriptError('zero', line); return ((x % y) + y) % y;
          case '<': return x < y;
          case '>': return x > y;
          case '<=': return x <= y;
          case '>=': return x >= y;
        }
        throw new ScriptError('syntax', line, e.op);
      }
      case 'call': {
        const args: Value[] = [];
        for (const a of e.args) args.push(yield* ev(a, line));
        if (e.name === 'print') {
          yield { line, print: args.map((a) => (typeof a === 'number' ? fmtNum(a) : String(a))).join(' ') };
          steps = 0;
          return 0;
        }
        if (e.name === 'abs' || e.name === 'round') {
          if (args.length !== 1) throw new ScriptError('args', line, e.name);
          const v = num(args[0], line);
          return e.name === 'abs' ? Math.abs(v) : Math.round(v * 100) / 100;
        }
        const ar = host.arity(e.name);
        if (!ar) throw new ScriptError('unknown', line, e.name);
        if (args.length < ar[0] || args.length > ar[1]) throw new ScriptError('args', line, e.name);
        const r = host.call(e.name, args, line);
        if ('action' in r) {
          yield { line, action: r.action };
          steps = 0;
          return 0;
        }
        return r.value;
      }
    }
  }

  function* exec(list: Stmt[]): Generator<Yielded, void, void> {
    for (const s of list) {
      tick(s.line);
      switch (s.k) {
        case 'expr': yield* ev(s.e, s.line); break;
        case 'set': vars.set(s.name, yield* ev(s.e, s.line)); break;
        case 'repeat': {
          const n = Math.floor(num(yield* ev(s.n, s.line), s.line));
          for (let i = 0; i < n; i++) yield* exec(s.body);
          break;
        }
        case 'for': {
          const n = Math.floor(num(yield* ev(s.n, s.line), s.line));
          for (let i = 0; i < n; i++) { vars.set(s.name, i); yield* exec(s.body); }
          break;
        }
        case 'while':
          while (truthy(yield* ev(s.c, s.line))) yield* exec(s.body);
          break;
        case 'if':
          if (truthy(yield* ev(s.c, s.line))) yield* exec(s.body);
          else if (s.els) yield* exec(s.els);
          break;
      }
    }
  }

  yield* exec(prog);
}

export const fmtNum = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));
