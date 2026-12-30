import type {
  ExecutionAdapter,
  ExecutionResult,
  RuntimeInfo,
  SupportedLanguage,
  TestCase,
  TestResult,
} from '../types/cantoon.ts';

export type PyValue =
  | number
  | string
  | boolean
  | null
  | PyValue[]
  | { __dict: true; entries: Map<string, PyValue> };

function isPyDict(v: PyValue): v is { __dict: true; entries: Map<string, PyValue> } {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && '__dict' in v;
}

function makePyDict(pairs: [string, PyValue][] = []): PyValue {
  const entries = new Map<string, PyValue>();
  for (const [k, v] of pairs) entries.set(k, v);
  return { __dict: true, entries };
}

function formatPyRepr(v: PyValue): string {
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null) return 'None';
  if (typeof v === 'string') return `'${v}'`;
  if (Array.isArray(v)) return `[${v.map(formatPyRepr).join(', ')}]`;
  if (isPyDict(v)) {
    const parts: string[] = [];
    v.entries.forEach((val, key) => parts.push(`'${key}': ${formatPyRepr(val)}`));
    return `{${parts.join(', ')}}`;
  }
  return String(v);
}

function formatPyPrint(v: PyValue): string {
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null) return 'None';
  if (Array.isArray(v) || isPyDict(v)) return formatPyRepr(v);
  return String(v);
}

function isPyTruthy(v: PyValue): boolean {
  if (v === null || v === false) return false;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (isPyDict(v)) return v.entries.size > 0;
  return Boolean(v);
}

interface Env {
  vars: Map<string, PyValue>;
  funcs: Map<string, { params: string[]; body: LineItem[] }>;
}

interface LineItem {
  num: number;
  indent: number;
  raw: string;
  text: string;
}

class PySyntaxError extends Error {
  line: number;
  plainMessage: string;
  rawError: string;
  constructor(line: number, plainMessage: string, rawError: string) {
    super(plainMessage);
    this.line = line;
    this.plainMessage = plainMessage;
    this.rawError = rawError;
  }
}

class ReturnSignal {
  value: PyValue;
  constructor(value: PyValue) {
    this.value = value;
  }
}

function splitTopLevel(expr: string, delimiter: string): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quote: string | null = null;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      current += ch;
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    if (ch === delimiter && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0 || expr.endsWith(delimiter)) {
    parts.push(current.trim());
  }
  return parts;
}

function stripInlineComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote && line[i - 1] !== '\\') quote = null;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '#') return line.slice(0, i);
    }
  }
  return line;
}

function checkMissingCommaInCall(argsRaw: string, lineNum: number) {
  let quote: string | null = null;
  let depth = 0;
  let justClosedQuote = false;
  for (let i = 0; i < argsRaw.length; i++) {
    const ch = argsRaw[i];
    if (quote) {
      if (ch === quote && argsRaw[i - 1] !== '\\') {
        quote = null;
        justClosedQuote = true;
      }
      continue;
    }
    if (ch === ' ' || ch === '\t') continue;
    if (justClosedQuote && depth === 0) {
      if (ch !== ',' && ch !== '+' && ch !== ')' && ch !== '.' && ch !== ']') {
        throw new PySyntaxError(
          lineNum,
          'Missing comma inside print(). Put a comma between the text in quotes and the variable next to it.',
          `SyntaxError: invalid syntax. Perhaps you forgot a comma? (line ${lineNum})`,
        );
      }
      justClosedQuote = false;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
  }
  if (quote) {
    throw new PySyntaxError(
      lineNum,
      `Unclosed quote on line ${lineNum}. Add a matching ${quote} at the end of the text.`,
      `SyntaxError: unterminated string literal (line ${lineNum})`,
    );
  }
}

function isWrappedBy(expr: string, open: string, close: string): boolean {
  if (!expr.startsWith(open) || !expr.endsWith(close)) return false;
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < expr.length - 1; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) depth--;
    if (depth === 0) return false;
  }
  return true;
}

function findTopLevelOp(expr: string, op: string): number {
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quote: string | null = null;
  for (let i = 0; i <= expr.length - op.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0 && expr.slice(i, i + op.length) === op) {
      if (op === '<' && expr[i + 1] === '=') continue;
      if (op === '>' && expr[i + 1] === '=') continue;
      if (op === '=' && expr[i + 1] === '=') continue;
      if (op === ' in ' || op === ' not in ') {
        return i;
      }
      return i;
    }
  }
  return -1;
}

function findLastTopLevelAddSub(expr: string): number {
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quote: string | null = null;
  let last = -1;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0 && (ch === '+' || ch === '-') && i > 0) {
      const prev = expr.slice(0, i).trim();
      const prevChar = prev[prev.length - 1];
      if (prevChar && !['+', '-', '*', '/', '=', '(', '[', '{', ',', '<', '>', '!'].includes(prevChar)) {
        last = i;
      }
    }
  }
  return last;
}

function findLastTopLevelMulDiv(expr: string): number {
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quote: string | null = null;
  let last = -1;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0 && (ch === '*' || ch === '/')) {
      last = i;
    }
  }
  return last;
}

function findLastTopLevelDot(expr: string): number {
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quote: string | null = null;
  let last = -1;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0 && ch === '.') {
      // Avoid matching decimal numbers like 3.5
      const next = expr[i + 1];
      if (next && /[a-zA-Z_]/.test(next)) last = i;
    }
  }
  return last;
}

function findMatchingTopLevelBracket(expr: string): { target: string; indexExpr: string } | null {
  if (!expr.endsWith(']')) return null;
  let depth = 0;
  let quote: string | null = null;
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ']') depth++;
    else if (ch === '[') {
      depth--;
      if (depth === 0) {
        if (i === 0) return null; // list literal, not indexing
        return {
          target: expr.slice(0, i).trim(),
          indexExpr: expr.slice(i + 1, -1).trim(),
        };
      }
    }
  }
  return null;
}

function pyEqual(a: PyValue, b: PyValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, idx) => pyEqual(v, b[idx]));
  }
  return a === b;
}

function evalExpr(
  rawExpr: string,
  env: Env,
  inputs: string[],
  inputCursor: { idx: number },
  lineNum: number,
): PyValue {
  const expr = rawExpr.trim();
  if (!expr) {
    throw new PySyntaxError(
      lineNum,
      `Line ${lineNum} looks unfinished. Check if a value is missing after = or return.`,
      `SyntaxError: invalid syntax (line ${lineNum})`,
    );
  }

  // Exact string literal
  if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
    const q = expr[0];
    let innerValid = true;
    for (let i = 1; i < expr.length - 1; i++) {
      if (expr[i] === q && expr[i - 1] !== '\\') {
        innerValid = false;
        break;
      }
    }
    if (innerValid) return expr.slice(1, -1);
  }

  // Boolean / None
  if (expr === 'True') return true;
  if (expr === 'False') return false;
  if (expr === 'None') return null;

  // Numeric literal
  if (/^-?\d+(\.\d+)?$/.test(expr)) {
    return Number(expr);
  }

  // List literal: [a, b, c]
  if (isWrappedBy(expr, '[', ']')) {
    const inner = expr.slice(1, -1).trim();
    if (!inner) return [];
    const items = splitTopLevel(inner, ',').filter((s) => s.length > 0);
    return items.map((item) => evalExpr(item, env, inputs, inputCursor, lineNum));
  }

  // Dict literal: {"a": 1, "b": 2}
  if (isWrappedBy(expr, '{', '}')) {
    const inner = expr.slice(1, -1).trim();
    if (!inner) return makePyDict();
    const parts = splitTopLevel(inner, ',').filter((s) => s.length > 0);
    const pairs: [string, PyValue][] = [];
    for (const part of parts) {
      const colonParts = splitTopLevel(part, ':');
      if (colonParts.length !== 2) {
        throw new PySyntaxError(
          lineNum,
          `Dictionary entries need a colon like "tea": 3 (line ${lineNum}).`,
          `SyntaxError: invalid dictionary syntax (line ${lineNum})`,
        );
      }
      const kVal = evalExpr(colonParts[0], env, inputs, inputCursor, lineNum);
      const vVal = evalExpr(colonParts[1], env, inputs, inputCursor, lineNum);
      pairs.push([String(kVal), vVal]);
    }
    return makePyDict(pairs);
  }

  // Parenthesized expression
  if (isWrappedBy(expr, '(', ')')) {
    return evalExpr(expr.slice(1, -1), env, inputs, inputCursor, lineNum);
  }

  // Comparisons and membership (top-level)
  const cmpOps = [' not in ', ' in ', '==', '!=', '<=', '>=', '<', '>'];
  for (const op of cmpOps) {
    const idx = findTopLevelOp(expr, op);
    if (idx !== -1) {
      const left = evalExpr(expr.slice(0, idx), env, inputs, inputCursor, lineNum);
      const right = evalExpr(expr.slice(idx + op.length), env, inputs, inputCursor, lineNum);
      switch (op) {
        case ' in ':
          if (Array.isArray(right)) return right.some((item) => pyEqual(item, left));
          if (isPyDict(right)) return right.entries.has(String(left));
          if (typeof right === 'string') return right.includes(String(left));
          return false;
        case ' not in ':
          if (Array.isArray(right)) return !right.some((item) => pyEqual(item, left));
          if (isPyDict(right)) return !right.entries.has(String(left));
          if (typeof right === 'string') return !right.includes(String(left));
          return true;
        case '==': return pyEqual(left, right);
        case '!=': return !pyEqual(left, right);
        case '<=': return Number(left) <= Number(right);
        case '>=': return Number(left) >= Number(right);
        case '<': return Number(left) < Number(right);
        case '>': return Number(left) > Number(right);
      }
    }
  }

  // Addition / subtraction (right-most top-level for left-associativity)
  const addIdx = findLastTopLevelAddSub(expr);
  if (addIdx !== -1) {
    const op = expr[addIdx];
    const left = evalExpr(expr.slice(0, addIdx), env, inputs, inputCursor, lineNum);
    const right = evalExpr(expr.slice(addIdx + 1), env, inputs, inputCursor, lineNum);
    if (op === '+') {
      if (typeof left === 'string' && typeof right === 'string') return left + right;
      if (typeof left === 'number' && typeof right === 'number') return left + right;
      if (Array.isArray(left) && Array.isArray(right)) return [...left, ...right];
      throw new PySyntaxError(
        lineNum,
        `Cannot mix text (${String(left)}) and number (${String(right)}) with +. Convert with int() or use a comma inside print().`,
        `TypeError: can only concatenate str (not "int") to str (line ${lineNum})`,
      );
    }
    return Number(left) - Number(right);
  }

  // Multiplication / division
  const mulIdx = findLastTopLevelMulDiv(expr);
  if (mulIdx !== -1) {
    const op = expr[mulIdx];
    const left = evalExpr(expr.slice(0, mulIdx), env, inputs, inputCursor, lineNum);
    const right = evalExpr(expr.slice(mulIdx + 1), env, inputs, inputCursor, lineNum);
    if (op === '*') {
      if (typeof left === 'string' && typeof right === 'number') {
        const count = Math.max(0, Math.trunc(right));
        if (left.length * count > 1000) {
          throw new PySyntaxError(
            lineNum,
            'This text repetition is larger than the Preview Mode limit (1,000 characters). Run with the live Python runner instead.',
            'RuntimeError: string repeat limit exceeded in Preview Mode',
          );
        }
        return left.repeat(count);
      }
      return Number(left) * Number(right);
    }
    return Number(left) / Number(right);
  }

  // Method calls: obj.method(args)
  const dotIdx = findLastTopLevelDot(expr);
  if (dotIdx !== -1) {
    const receiverRaw = expr.slice(0, dotIdx).trim();
    const rest = expr.slice(dotIdx + 1).trim();
    const mMatch = rest.match(/^([a-zA-Z_]\w*)\(([\s\S]*)\)$/);
    if (mMatch) {
      const method = mMatch[1];
      const argsRaw = mMatch[2].trim();
      const args = argsRaw ? splitTopLevel(argsRaw, ',') : [];
      const target = evalExpr(receiverRaw, env, inputs, inputCursor, lineNum);

      if (typeof target === 'string') {
        if (method === 'strip') return target.trim();
        if (method === 'lower') return target.toLowerCase();
        if (method === 'upper') return target.toUpperCase();
        if (method === 'split') {
          if (args.length === 0) {
            return target.trim() ? target.trim().split(/\s+/) : [];
          }
          const sep = String(evalExpr(args[0], env, inputs, inputCursor, lineNum));
          return target.split(sep);
        }
      }

      if (Array.isArray(target)) {
        if (method === 'append') {
          const val = args[0] !== undefined ? evalExpr(args[0], env, inputs, inputCursor, lineNum) : null;
          target.push(val);
          return null;
        }
        if (method === 'pop') {
          if (target.length === 0) {
            throw new PySyntaxError(
              lineNum,
              'Cannot pop() from an empty list.',
              `IndexError: pop from empty list (line ${lineNum})`,
            );
          }
          return target.pop() ?? null;
        }
      }

      if (isPyDict(target)) {
        if (method === 'get') {
          const key = String(evalExpr(args[0] ?? '""', env, inputs, inputCursor, lineNum));
          if (target.entries.has(key)) return target.entries.get(key) ?? null;
          return args[1] !== undefined ? evalExpr(args[1], env, inputs, inputCursor, lineNum) : null;
        }
        if (method === 'keys') return Array.from(target.entries.keys());
        if (method === 'values') return Array.from(target.entries.values());
      }

      throw new PySyntaxError(
        lineNum,
        `Method .${method}() is not supported on this value (line ${lineNum}).`,
        `AttributeError: object has no attribute '${method}' (line ${lineNum})`,
      );
    }
  }

  // Indexing: items[0], prices["tea"]
  const indexMatch = findMatchingTopLevelBracket(expr);
  if (indexMatch) {
    const target = evalExpr(indexMatch.target, env, inputs, inputCursor, lineNum);
    const keyVal = evalExpr(indexMatch.indexExpr, env, inputs, inputCursor, lineNum);
    if (Array.isArray(target)) {
      let idx = Number(keyVal);
      if (idx < 0) idx = target.length + idx;
      if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) {
        throw new PySyntaxError(
          lineNum,
          `Index ${String(keyVal)} is out of range. Remember list positions start at 0 and stop at len(list) - 1.`,
          `IndexError: list index out of range (line ${lineNum})`,
        );
      }
      return target[idx];
    }
    if (isPyDict(target)) {
      const k = String(keyVal);
      if (!target.entries.has(k)) {
        throw new PySyntaxError(
          lineNum,
          `Key "${k}" was not found in the dictionary. Check spelling or use .get("${k}", 0).`,
          `KeyError: '${k}' (line ${lineNum})`,
        );
      }
      return target.entries.get(k) ?? null;
    }
    if (typeof target === 'string') {
      let idx = Number(keyVal);
      if (idx < 0) idx = target.length + idx;
      if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) {
        throw new PySyntaxError(
          lineNum,
          `String index ${String(keyVal)} is out of range.`,
          `IndexError: string index out of range (line ${lineNum})`,
        );
      }
      return target[idx];
    }
  }

  // Function calls
  const callMatch = expr.match(/^([a-zA-Z_]\w*)\(([\s\S]*)\)$/);
  if (callMatch) {
    const fnName = callMatch[1];
    const argsRaw = callMatch[2].trim();
    const args = argsRaw ? splitTopLevel(argsRaw, ',') : [];

    if (fnName === 'input') {
      if (inputCursor.idx >= inputs.length) {
        if (inputs.length > 0) {
          throw new PySyntaxError(
            lineNum,
            'You already read the test input on an earlier line! Remove this extra input() call and reuse the variable you already have (like num).',
            `EOFError: EOF when reading a line (line ${lineNum})`,
          );
        }
        throw new PySyntaxError(
          lineNum,
          'Your code called input(), but no test input was provided for this run.',
          `EOFError: EOF when reading a line (line ${lineNum})`,
        );
      }
      const val = inputs[inputCursor.idx];
      inputCursor.idx++;
      return val;
    }
    if (fnName === 'int') {
      const val = evalExpr(args[0] ?? '0', env, inputs, inputCursor, lineNum);
      if (typeof val === 'boolean') return val ? 1 : 0;
      if (typeof val === 'number') {
        if (!Number.isFinite(val)) {
          throw new PySyntaxError(
            lineNum,
            `int() could not convert "${String(val)}" into a whole number.`,
            `ValueError: cannot convert float ${String(val)} to integer`,
          );
        }
        return Math.trunc(val);
      }
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!/^[+-]?\d+$/.test(trimmed)) {
          throw new PySyntaxError(
            lineNum,
            `int() could not convert "${val}" into a whole number.`,
            `ValueError: invalid literal for int() with base 10: '${val}'`,
          );
        }
        return Number(trimmed);
      }
      throw new PySyntaxError(
        lineNum,
        `int() could not convert "${formatPyRepr(val)}" into a whole number.`,
        `TypeError: int() argument must be a string, a bytes-like object or a real number (line ${lineNum})`,
      );
    }
    if (fnName === 'str') {
      const val = evalExpr(args[0] ?? '', env, inputs, inputCursor, lineNum);
      return formatPyPrint(val);
    }
    if (fnName === 'len') {
      const val = evalExpr(args[0] ?? '', env, inputs, inputCursor, lineNum);
      if (Array.isArray(val)) return val.length;
      if (isPyDict(val)) return val.entries.size;
      return String(val ?? '').length;
    }
    if (fnName === 'sum') {
      const val = evalExpr(args[0] ?? '[]', env, inputs, inputCursor, lineNum);
      if (!Array.isArray(val)) {
        throw new PySyntaxError(
          lineNum,
          'sum() expects a list of numbers like sum([2, 4, 6]).',
          `TypeError: sum() expected list (line ${lineNum})`,
        );
      }
      return val.reduce<number>((acc, item) => acc + Number(item), 0);
    }
    const userFn = env.funcs.get(fnName);
    if (userFn) {
      const localVars = new Map(env.vars);
      userFn.params.forEach((param, i) => {
        localVars.set(param, args[i] !== undefined ? evalExpr(args[i], env, inputs, inputCursor, lineNum) : null);
      });
      const localEnv: Env = { vars: localVars, funcs: env.funcs };
      try {
        execBlock(userFn.body, localEnv, [], inputs, inputCursor, { steps: 0 });
      } catch (sig) {
        if (sig instanceof ReturnSignal) return sig.value;
        throw sig;
      }
      return null;
    }
    throw new PySyntaxError(
      lineNum,
      `Unknown function "${fnName}". Check the spelling or make sure it is defined earlier.`,
      `NameError: name '${fnName}' is not defined (line ${lineNum})`,
    );
  }

  // Variable lookup
  if (/^[a-zA-Z_]\w*$/.test(expr)) {
    if (env.vars.has(expr)) {
      return env.vars.get(expr) ?? null;
    }
    throw new PySyntaxError(
      lineNum,
      `"${expr}" has not been defined yet. Assign a value to ${expr} on an earlier line.`,
      `NameError: name '${expr}' is not defined (line ${lineNum})`,
    );
  }

  throw new PySyntaxError(
    lineNum,
    `Could not understand "${expr}" on line ${lineNum}. Check quotes, parentheses, and spacing.`,
    `SyntaxError: invalid syntax (line ${lineNum})`,
  );
}

function collectBlock(lines: LineItem[], startIndex: number, parentIndent: number): { block: LineItem[]; nextIndex: number } {
  const block: LineItem[] = [];
  let i = startIndex;
  while (i < lines.length) {
    if (lines[i].indent > parentIndent) {
      block.push(lines[i]);
      i++;
    } else {
      break;
    }
  }
  return { block, nextIndex: i };
}

function execBlock(
  lines: LineItem[],
  env: Env,
  stdout: string[],
  inputs: string[],
  inputCursor: { idx: number },
  guard: { steps: number },
) {
  let i = 0;
  while (i < lines.length) {
    guard.steps++;
    if (guard.steps > 500) {
      throw new PySyntaxError(
        lines[i].num,
        'This loop ran too many times without stopping. Check your while condition and make sure the input or counter updates.',
        'RuntimeError: loop guard exceeded in Preview Mode',
      );
    }

    const line = lines[i];
    const t = line.text;

    // Function definition
    const defMatch = t.match(/^def\s+([a-zA-Z_]\w*)\(([^)]*)\):$/);
    if (defMatch) {
      const fnName = defMatch[1];
      const params = defMatch[2].split(',').map((p) => p.trim()).filter(Boolean);
      const { block, nextIndex } = collectBlock(lines, i + 1, line.indent);
      env.funcs.set(fnName, { params, body: block });
      i = nextIndex;
      continue;
    }

    // return
    if (t.startsWith('return')) {
      const expr = t.slice('return'.length).trim();
      const val = expr ? evalExpr(expr, env, inputs, inputCursor, line.num) : null;
      throw new ReturnSignal(val);
    }

    // print(...)
    const printMatch = t.match(/^print\(([\s\S]*)\)$/);
    if (printMatch) {
      const argsRaw = printMatch[1];
      checkMissingCommaInCall(argsRaw, line.num);
      const args = argsRaw.trim() ? splitTopLevel(argsRaw, ',') : [];
      const rendered = args.map((a) => formatPyPrint(evalExpr(a, env, inputs, inputCursor, line.num)));
      stdout.push(rendered.join(' '));
      i++;
      continue;
    }

    if (t.startsWith('print(') && !t.endsWith(')')) {
      throw new PySyntaxError(
        line.num,
        `Missing closing parenthesis ) on line ${line.num}.`,
        `SyntaxError: '(' was never closed (line ${line.num})`,
      );
    }

    // if / elif / else
    if (t.startsWith('if ')) {
      if (!t.endsWith(':')) {
        throw new PySyntaxError(
          line.num,
          `Missing colon : at the end of the if line (line ${line.num}).`,
          `SyntaxError: expected ':' (line ${line.num})`,
        );
      }
      const branches: { cond: string | null; block: LineItem[] }[] = [];
      const ifCond = t.slice(3, -1).trim();
      const first = collectBlock(lines, i + 1, line.indent);
      branches.push({ cond: ifCond, block: first.block });
      i = first.nextIndex;

      while (i < lines.length && lines[i].indent === line.indent) {
        const nt = lines[i].text;
        if (nt.startsWith('elif ')) {
          if (!nt.endsWith(':')) {
            throw new PySyntaxError(
              lines[i].num,
              `Missing colon : at the end of elif (line ${lines[i].num}).`,
              `SyntaxError: expected ':' (line ${lines[i].num})`,
            );
          }
          const cond = nt.slice(5, -1).trim();
          const b = collectBlock(lines, i + 1, line.indent);
          branches.push({ cond, block: b.block });
          i = b.nextIndex;
        } else if (nt === 'else:') {
          const b = collectBlock(lines, i + 1, line.indent);
          branches.push({ cond: null, block: b.block });
          i = b.nextIndex;
          break;
        } else {
          break;
        }
      }

      for (const br of branches) {
        if (br.cond === null || isPyTruthy(evalExpr(br.cond, env, inputs, inputCursor, line.num))) {
          execBlock(br.block, env, stdout, inputs, inputCursor, guard);
          break;
        }
      }
      continue;
    }

    // while
    if (t.startsWith('while ')) {
      if (!t.endsWith(':')) {
        throw new PySyntaxError(
          line.num,
          `Missing colon : at the end of while (line ${line.num}).`,
          `SyntaxError: expected ':' (line ${line.num})`,
        );
      }
      const cond = t.slice(6, -1).trim();
      const { block, nextIndex } = collectBlock(lines, i + 1, line.indent);
      while (isPyTruthy(evalExpr(cond, env, inputs, inputCursor, line.num))) {
        guard.steps++;
        if (guard.steps > 500) {
          throw new PySyntaxError(
            line.num,
            'This while loop kept running without reaching its stop condition.',
            'RuntimeError: loop guard exceeded in Preview Mode',
          );
        }
        execBlock(block, env, stdout, inputs, inputCursor, guard);
      }
      i = nextIndex;
      continue;
    }

    // for x in range(...)
    const forRangeMatch = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\):$/);
    if (forRangeMatch) {
      const varName = forRangeMatch[1];
      const rangeArgs = splitTopLevel(forRangeMatch[2], ',').map((a) =>
        Number(evalExpr(a, env, inputs, inputCursor, line.num)),
      );
      const start = rangeArgs.length === 1 ? 0 : rangeArgs[0];
      const stop = rangeArgs.length === 1 ? rangeArgs[0] : rangeArgs[1];
      const step = rangeArgs.length >= 3 ? rangeArgs[2] : 1;
      const { block, nextIndex } = collectBlock(lines, i + 1, line.indent);
      for (let v = start; step > 0 ? v < stop : v > stop; v += step) {
        guard.steps++;
        if (guard.steps > 500) {
          throw new PySyntaxError(
            line.num,
            'This for loop ran too many times without stopping (Preview Mode limit: 500 steps).',
            'RuntimeError: loop guard exceeded in Preview Mode',
          );
        }
        env.vars.set(varName, v);
        execBlock(block, env, stdout, inputs, inputCursor, guard);
      }
      i = nextIndex;
      continue;
    }

    // for x in <iterable> (lists, dicts, strings)
    const forIterMatch = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+([\s\S]+):$/);
    if (forIterMatch) {
      const varName = forIterMatch[1];
      const iterVal = evalExpr(forIterMatch[2], env, inputs, inputCursor, line.num);
      const { block, nextIndex } = collectBlock(lines, i + 1, line.indent);
      let items: PyValue[] = [];
      if (Array.isArray(iterVal)) items = iterVal;
      else if (isPyDict(iterVal)) items = Array.from(iterVal.entries.keys());
      else if (typeof iterVal === 'string') items = iterVal.split('');
      else {
        throw new PySyntaxError(
          line.num,
          `Cannot loop over ${formatPyRepr(iterVal)}. Use a list, dictionary, string, or range().`,
          `TypeError: object is not iterable (line ${line.num})`,
        );
      }
      for (const item of items) {
        guard.steps++;
        if (guard.steps > 500) {
          throw new PySyntaxError(
            line.num,
            'This for loop ran too many times without stopping (Preview Mode limit: 500 steps).',
            'RuntimeError: loop guard exceeded in Preview Mode',
          );
        }
        env.vars.set(varName, item);
        execBlock(block, env, stdout, inputs, inputCursor, guard);
      }
      i = nextIndex;
      continue;
    }

    // Index assignment: items[0] = val or prices["tea"] = 4
    const indexAssignMatch = t.match(/^([a-zA-Z_]\w*)\[([\s\S]+?)\]\s*=\s*(?!=)([\s\S]*)$/);
    if (indexAssignMatch) {
      const varName = indexAssignMatch[1];
      const target = env.vars.get(varName);
      if (target === undefined) {
        throw new PySyntaxError(
          line.num,
          `"${varName}" has not been defined yet.`,
          `NameError: name '${varName}' is not defined (line ${line.num})`,
        );
      }
      const keyVal = evalExpr(indexAssignMatch[2], env, inputs, inputCursor, line.num);
      const rhsVal = evalExpr(indexAssignMatch[3], env, inputs, inputCursor, line.num);
      if (Array.isArray(target)) {
        let idx = Number(keyVal);
        if (idx < 0) idx = target.length + idx;
        if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) {
          throw new PySyntaxError(
            line.num,
            `Index ${String(keyVal)} is out of range for ${varName}.`,
            `IndexError: list assignment index out of range (line ${line.num})`,
          );
        }
        target[idx] = rhsVal;
      } else if (isPyDict(target)) {
        target.entries.set(String(keyVal), rhsVal);
      } else {
        throw new PySyntaxError(
          line.num,
          `Cannot assign by index on "${varName}".`,
          `TypeError: object does not support item assignment (line ${line.num})`,
        );
      }
      i++;
      continue;
    }

    // Augmented assignment: total += x or count -= 1
    const augMatch = t.match(/^([a-zA-Z_]\w*)\s*(\+=|-=)\s*([\s\S]*)$/);
    if (augMatch) {
      const varName = augMatch[1];
      if (!env.vars.has(varName)) {
        throw new PySyntaxError(
          line.num,
          `"${varName}" needs a starting value (like ${varName} = 0) before using ${augMatch[2]}.`,
          `NameError: name '${varName}' is not defined (line ${line.num})`,
        );
      }
      const current = Number(env.vars.get(varName));
      const delta = Number(evalExpr(augMatch[3], env, inputs, inputCursor, line.num));
      env.vars.set(varName, augMatch[2] === '+=' ? current + delta : current - delta);
      i++;
      continue;
    }

    // Assignment: var = expr (not ==)
    const assignMatch = t.match(/^([a-zA-Z_]\w*)\s*=\s*(?!=)([\s\S]*)$/);
    if (assignMatch) {
      const varName = assignMatch[1];
      const rhs = assignMatch[2].trim();
      if (!rhs) {
        throw new PySyntaxError(
          line.num,
          `Missing value after "=" on line ${line.num}. Write a value or expression to store in ${varName}.`,
          `SyntaxError: invalid syntax (line ${line.num})`,
        );
      }
      const val = evalExpr(rhs, env, inputs, inputCursor, line.num);
      env.vars.set(varName, val);
      i++;
      continue;
    }

    // Standalone method call statement, e.g. items.append("cake")
    if (/^[a-zA-Z_]\w*\.[a-zA-Z_]\w*\([\s\S]*\)$/.test(t)) {
      evalExpr(t, env, inputs, inputCursor, line.num);
      i++;
      continue;
    }

    throw new PySyntaxError(
      line.num,
      `Could not parse line ${line.num}: "${t}". Check spelling, colons, quotes, or parentheses.`,
      `SyntaxError: invalid syntax (line ${line.num})`,
    );
  }
}

export function runPythonPreview(
  code: string,
  inputStr = '',
): { stdout: string; vars: Map<string, PyValue> } | { syntaxError: PySyntaxError } {
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  const parsed: LineItem[] = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const cleaned = stripInlineComment(rawLines[idx]);
    if (!cleaned.trim()) continue;
    const indent = cleaned.search(/\S/);
    parsed.push({
      num: idx + 1,
      indent: indent < 0 ? 0 : indent,
      raw: rawLines[idx],
      text: cleaned.trim(),
    });
  }

  const env: Env = { vars: new Map(), funcs: new Map() };
  const stdout: string[] = [];
  const inputs = inputStr ? inputStr.split('\n') : [];
  const inputCursor = { idx: 0 };

  try {
    execBlock(parsed, env, stdout, inputs, inputCursor, { steps: 0 });
    return { stdout: stdout.join('\n'), vars: env.vars };
  } catch (err) {
    if (err instanceof PySyntaxError) {
      return { syntaxError: err };
    }
    return {
      syntaxError: new PySyntaxError(
        1,
        'Something went wrong running this snippet.',
        err instanceof Error ? err.message : String(err),
      ),
    };
  }
}

export const previewExecutionAdapter: ExecutionAdapter = {
  mode: 'preview',
  async run(_language, code, tests?: TestCase[]): Promise<ExecutionResult> {
    const started = performance.now();

    if (!tests || tests.length === 0) {
      const outcome = runPythonPreview(code);
      if ('syntaxError' in outcome) {
        return {
          kind: 'syntax-error',
          mode: 'preview',
          line: outcome.syntaxError.line,
          plainMessage: outcome.syntaxError.plainMessage,
          rawError: outcome.syntaxError.rawError,
        };
      }
      return {
        kind: 'ok',
        mode: 'preview',
        stdout: outcome.stdout,
        testResults: [],
        durationMs: Math.round(performance.now() - started),
      };
    }

    const results: TestResult[] = [];
    let firstVisibleStdout = '';
    let firstMismatch: { inputLabel?: string; expected: string; actual: string } | null = null;

    for (const tc of tests) {
      const outcome = runPythonPreview(code, tc.input ?? '');
      if ('syntaxError' in outcome) {
        return {
          kind: 'syntax-error',
          mode: 'preview',
          line: outcome.syntaxError.line,
          plainMessage: outcome.syntaxError.plainMessage,
          rawError: outcome.syntaxError.rawError,
        };
      }
      if (!tc.hidden && firstVisibleStdout === '') {
        firstVisibleStdout = outcome.stdout;
      }
      const actualNorm = outcome.stdout.trim();
      const expectedNorm = tc.expected.trim();
      let passed = tc.caseInsensitive
        ? actualNorm.toLowerCase() === expectedNorm.toLowerCase()
        : actualNorm === expectedNorm;
      let failureActual = actualNorm || '(no output)';

      if (passed && tc.checkVar) {
        if (!outcome.vars.has(tc.checkVar.name)) {
          passed = false;
          failureActual = `Variable "${tc.checkVar.name}" was not defined.`;
        } else if (tc.checkVar.equals !== undefined && outcome.vars.get(tc.checkVar.name) !== tc.checkVar.equals) {
          passed = false;
          failureActual = `Expected ${tc.checkVar.name} = ${formatPyRepr(tc.checkVar.equals)}, got ${formatPyRepr(outcome.vars.get(tc.checkVar.name) ?? null)}.`;
        }
      }

      results.push({
        id: tc.id,
        label: tc.label,
        passed,
        hidden: tc.hidden,
        input: tc.input,
        expected: expectedNorm,
        actual: passed ? actualNorm : failureActual,
      });
      if (!passed && !firstMismatch) {
        firstMismatch = {
          inputLabel: tc.input ? `Input: ${tc.input.replace(/\n/g, ', ')}` : tc.label,
          expected: expectedNorm,
          actual: failureActual,
        };
      }
    }

    if (firstMismatch) {
      return {
        kind: 'logic-mismatch',
        mode: 'preview',
        inputLabel: firstMismatch.inputLabel,
        expected: firstMismatch.expected,
        actual: firstMismatch.actual,
        stdout: firstVisibleStdout,
        testResults: results,
      };
    }

    return {
      kind: 'ok',
      mode: 'preview',
      stdout: firstVisibleStdout,
      testResults: results,
      durationMs: Math.round(performance.now() - started),
    };
  },
};

let cachedClientRuntimes: RuntimeInfo[] | null = null;

export async function fetchAvailableRuntimes(): Promise<RuntimeInfo[]> {
  if (cachedClientRuntimes) return cachedClientRuntimes;
  try {
    const resp = await fetch('/api/runtimes');
    if (!resp.ok) return [];
    const data = (await resp.json()) as { runtimes?: RuntimeInfo[] };
    if (Array.isArray(data.runtimes)) {
      cachedClientRuntimes = data.runtimes;
      return data.runtimes;
    }
    return [];
  } catch {
    return [];
  }
}

export const sandboxExecutionAdapter: ExecutionAdapter = {
  mode: 'sandbox',
  async run(
    language: SupportedLanguage,
    code: string,
    tests?: TestCase[],
    stdin?: string,
  ): Promise<ExecutionResult> {
    try {
      const resp = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code, tests, stdin }),
      });

      const hasGradingTests = Boolean(tests && tests.length > 0);
      if (resp.status === 404 || resp.status === 502 || resp.status === 503) {
        if (language === 'python' && !hasGradingTests) {
          return previewExecutionAdapter.run('python', code, tests, stdin);
        }
        return {
          kind: 'system-error',
          mode: 'sandbox',
          message:
            hasGradingTests && language === 'python'
              ? 'The live Python checker is temporarily unavailable, so this exercise cannot be graded right now. Check your connection and retry.'
              : `The live ${language} runner is temporarily unavailable.`,
        };
      }

      const data = (await resp.json()) as ExecutionResult;
      if (!data || typeof data !== 'object' || !('kind' in data)) {
        return {
          kind: 'system-error',
          mode: 'sandbox',
          message: 'Unexpected response from code runner.',
        };
      }
      return data;
    } catch {
      const hasGradingTests = Boolean(tests && tests.length > 0);
      if (language === 'python' && !hasGradingTests) {
        return previewExecutionAdapter.run('python', code, tests, stdin);
      }
      return {
        kind: 'system-error',
        mode: 'sandbox',
        message:
          hasGradingTests && language === 'python'
            ? 'Could not reach the live Python checker, so this exercise was not graded offline. Check your connection and retry.'
            : 'Could not reach the code execution server. Check your connection and retry.',
      };
    }
  },
};

