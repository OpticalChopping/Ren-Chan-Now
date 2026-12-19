/* 安全的 Python 风格条件表达式求值器（用于选项出现条件与调试）
 * 支持：整数/小数/字符串、True/False/None、变量、算术 + - * / %、
 *       比较 == != > < >= <=、and/or/not、括号。不执行任意代码。 */

export type ExprValue = number | string | boolean | null | undefined;

type Token =
  | { type: 'num'; value: number }
  | { type: 'str'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'eof' };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[0-9._]/.test(src[j])) j++;
      const raw = src.slice(i, j).replace(/_/g, '');
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error(`无效数字：${raw}`);
      tokens.push({ type: 'num', value });
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      let value = '';
      while (j < src.length && src[j] !== quote) {
        if (src[j] === '\\' && j + 1 < src.length) {
          j++;
          value += src[j] === 'n' ? '\n' : src[j];
        } else value += src[j];
        j++;
      }
      if (j >= src.length) throw new Error('字符串未闭合');
      tokens.push({ type: 'str', value });
      i = j + 1;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      tokens.push({ type: 'ident', value: src.slice(i, j) });
      i = j;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['==', '!=', '>=', '<=', '//', '**'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/%()<>,.:'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`无法识别的字符：${ch}`);
  }
  tokens.push({ type: 'eof' });
  return tokens;
}

function truthy(v: ExprValue): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  return Boolean(v);
}

function toNumber(v: ExprValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null || v === undefined) return 0;
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error(`无法将 ${String(v)} 作为数字`);
  return n;
}

class Parser {
  private pos = 0;
  constructor(private tokens: Token[], private scope: Record<string, ExprValue>) {}

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private next(): Token {
    return this.tokens[this.pos++];
  }

  private isOp(...ops: string[]): boolean {
    const t = this.peek();
    return t.type === 'op' && ops.includes(t.value);
  }

  private isKeyword(word: string): boolean {
    const t = this.peek();
    return t.type === 'ident' && t.value === word;
  }

  private expectOp(op: string): void {
    const t = this.next();
    if (t.type !== 'op' || t.value !== op) throw new Error(`期望 ${op}`);
  }

  private eatKeyword(word: string): boolean {
    if (this.isKeyword(word)) {
      this.pos++;
      return true;
    }
    return false;
  }

  parse(): ExprValue {
    const v = this.parseOr();
    if (this.peek().type !== 'eof') throw new Error('表达式末尾存在多余内容');
    return v;
  }

  private parseOr(): ExprValue {
    let left = this.parseAnd();
    while (this.eatKeyword('or')) {
      const right = this.parseAnd();
      left = truthy(left) ? left : right;
    }
    return left;
  }

  private parseAnd(): ExprValue {
    let left = this.parseNot();
    while (this.eatKeyword('and')) {
      const right = this.parseNot();
      left = truthy(left) ? right : left;
    }
    return left;
  }

  private parseNot(): ExprValue {
    if (this.eatKeyword('not')) return !truthy(this.parseNot());
    return this.parseCompare();
  }

  private parseCompare(): ExprValue {
    let left = this.parseAdd();
    for (;;) {
      let op: string | null = null;
      if (this.isOp('==', '!=', '>=', '<=', '>', '<')) {
        op = (this.next() as { value: string }).value;
      } else if (this.isKeyword('in')) {
        this.pos++;
        op = 'in';
      } else if (this.isKeyword('not') && this.tokens[this.pos + 1]?.type === 'ident' && (this.tokens[this.pos + 1] as { value: string }).value === 'in') {
        this.pos += 2;
        op = 'not in';
      }
      if (!op) break;
      const right = this.parseAdd();
      left = compare(left, op, right);
    }
    return left;
  }

  private parseAdd(): ExprValue {
    let left = this.parseMul();
    while (this.isOp('+', '-')) {
      const op = (this.next() as { value: string }).value;
      const right = this.parseMul();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          left = `${left ?? ''}${right ?? ''}`;
        } else left = toNumber(left) + toNumber(right);
      } else left = toNumber(left) - toNumber(right);
    }
    return left;
  }

  private parseMul(): ExprValue {
    let left = this.parseUnary();
    while (this.isOp('*', '/', '%', '//')) {
      const op = (this.next() as { value: string }).value;
      const right = this.parseUnary();
      if (op === '*') left = toNumber(left) * toNumber(right);
      else if (op === '/') left = toNumber(left) / toNumber(right);
      else if (op === '//') left = Math.floor(toNumber(left) / toNumber(right));
      else left = toNumber(left) % toNumber(right);
    }
    return left;
  }

  private parseUnary(): ExprValue {
    if (this.isOp('-')) {
      this.next();
      return -toNumber(this.parseUnary());
    }
    if (this.isOp('+')) {
      this.next();
      return toNumber(this.parseUnary());
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ExprValue {
    const t = this.peek();
    if (t.type === 'num' || t.type === 'str') {
      this.pos++;
      return t.value;
    }
    if (t.type === 'ident') {
      this.pos++;
      if (t.value === 'True') return true;
      if (t.value === 'False') return false;
      if (t.value === 'None') return null;
      if (this.isOp('(')) {
        // 白名单函数：abs / min / max / len / int / float / str / bool
        this.next();
        const args: ExprValue[] = [];
        if (!this.isOp(')')) {
          args.push(this.parseOr());
          while (this.isOp(',')) {
            this.next();
            args.push(this.parseOr());
          }
        }
        this.expectOp(')');
        return callBuiltin(t.value, args);
      }
      return this.scope[t.value];
    }
    if (this.isOp('(')) {
      this.next();
      const v = this.parseOr();
      this.expectOp(')');
      return v;
    }
    throw new Error('无法解析表达式');
  }
}

function compare(left: ExprValue, op: string, right: ExprValue): boolean {
  if (op === 'in' || op === 'not in') {
    let result = false;
    if (typeof right === 'string') result = typeof left === 'string' && right.includes(left);
    else if (Array.isArray(right)) result = right.includes(left as never);
    return op === 'in' ? result : !result;
  }
  if (op === '==') return left === right || (typeof left !== typeof right && toComparable(left) === toComparable(right));
  if (op === '!=') return !(left === right || (typeof left !== typeof right && toComparable(left) === toComparable(right)));
  let a: number | string;
  let b: number | string;
  if (typeof left === 'string' && typeof right === 'string') {
    a = left;
    b = right;
  } else {
    a = toNumber(left);
    b = toNumber(right);
  }
  if (op === '>') return a > b;
  if (op === '<') return a < b;
  if (op === '>=') return a >= b;
  if (op === '<=') return a <= b;
  throw new Error(`未知比较符 ${op}`);
}

function toComparable(v: ExprValue): string | number | boolean | null | undefined {
  return v;
}

function callBuiltin(name: string, args: ExprValue[]): ExprValue {
  switch (name) {
    case 'abs':
      return Math.abs(toNumber(args[0]));
    case 'min':
      return Math.min(...args.map(toNumber));
    case 'max':
      return Math.max(...args.map(toNumber));
    case 'len':
      return typeof args[0] === 'string' ? args[0].length : 0;
    case 'int':
      return Math.trunc(toNumber(args[0]));
    case 'float':
      return toNumber(args[0]);
    case 'str':
      return String(args[0] ?? '');
    case 'bool':
      return truthy(args[0]);
    default:
      throw new Error(`不支持的函数：${name}`);
  }
}

export interface EvalResult {
  ok: boolean;
  value?: ExprValue;
  error?: string;
}

export function evaluateExpression(expr: string, scope: Record<string, ExprValue> = {}): EvalResult {
  const src = (expr || '').trim();
  if (!src) return { ok: true, value: true };
  try {
    const tokens = tokenize(src);
    const parser = new Parser(tokens, scope);
    return { ok: true, value: parser.parse() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function evaluateCondition(expr: string | undefined, scope: Record<string, ExprValue> = {}): boolean {
  if (!expr || !expr.trim()) return true;
  const r = evaluateExpression(expr, scope);
  return r.ok ? truthy(r.value) : false;
}

export function validateExpression(expr: string, scope: Record<string, ExprValue> = {}): { ok: boolean; error?: string } {
  if (!expr.trim()) return { ok: true };
  const r = evaluateExpression(expr, scope);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
