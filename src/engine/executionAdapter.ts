import type { ExecutionAdapter, ExecutionResult, TestCase, TestResult } from '../types/cantoon.ts';

type PyValue = number | string | boolean | null;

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
  let depth = 0;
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
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === delimiter && depth === 0) {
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
  // Detects patterns like: "Total:" total or "Hello" name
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
      if (ch !== ',' && ch !== '+' && ch !== ')') {
        throw new PySyntaxError(
          lineNum,
          'Missing comma inside print(). Put a comma between the text in quotes and the variable next to it.',
          `SyntaxError: invalid syntax. Perhaps you forgot a comma? (line ${lineNum})`,
        );
      }
      justClosedQuote = false;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
  }
  if (quote) {
    throw new PySyntaxError(
      lineNum,
      `Unclosed quote on line ${lineNum}. Add a matching ${quote} at the end of the text.`,
      `SyntaxError: unterminated string literal (line ${lineNum})`,
    );
  }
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

  // Parenthesized expression
  if (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < expr.length - 1; i++) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) {
      return evalExpr(expr.slice(1, -1), env, inputs, inputCursor, lineNum);
    }
  }

  // Comparisons (top-level)
  const cmpOps = ['==', '!=', '<=', '>=', '<', '>'];
  for (const op of cmpOps) {
    const idx = findTopLevelOp(expr, op);
    if (idx !== -1) {
      const left = evalExpr(expr.slice(0, idx), env, inputs, inputCursor, lineNum);
      const right = evalExpr(expr.slice(idx + op.length), env, inputs, inputCursor, lineNum);
      switch (op) {
        case '==': return left === right;
        case '!=': return left !== right;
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
      if (typeof left === 'string' && typeof right === 'number') return left.repeat(Math.max(0, Math.min(20, right)));
      return Number(left) * Number(right);
    }
    return Number(left) / Number(right);
  }

  // Function calls
  const callMatch = expr.match(/^([a-zA-Z_]\w*)\(([\s\S]*)\)$/);
  if (callMatch) {
    const fnName = callMatch[1];
    const argsRaw = callMatch[2].trim();
    const args = argsRaw ? splitTopLevel(argsRaw, ',') : [];

    if (fnName === 'input') {
      const val = inputs[inputCursor.idx] ?? '';
      inputCursor.idx++;
      return val;
    }
    if (fnName === 'int') {
      const val = evalExpr(args[0] ?? '0', env, inputs, inputCursor, lineNum);
      const parsed = parseInt(String(val), 10);
      if (Number.isNaN(parsed)) {
        throw new PySyntaxError(
          lineNum,
          `int() could not convert "${String(val)}" into a whole number.`,
          `ValueError: invalid literal for int() with base 10: '${String(val)}'`,
        );
      }
      return parsed;
    }
    if (fnName === 'str') {
      const val = evalExpr(args[0] ?? '', env, inputs, inputCursor, lineNum);
      return String(val ?? '');
    }
    if (fnName === 'len') {
      const val = evalExpr(args[0] ?? '', env, inputs, inputCursor, lineNum);
      return String(val ?? '').length;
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

function findTopLevelOp(expr: string, op: string): number {
  let depth = 0;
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
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && expr.slice(i, i + op.length) === op) {
      if (op === '<' && expr[i + 1] === '=') continue;
      if (op === '>' && expr[i + 1] === '=') continue;
      if (op === '=' && expr[i + 1] === '=') continue;
      return i;
    }
  }
  return -1;
}

function findLastTopLevelAddSub(expr: string): number {
  let depth = 0;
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
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && (ch === '+' || ch === '-') && i > 0) {
      const prev = expr.slice(0, i).trim();
      const prevChar = prev[prev.length - 1];
      if (prevChar && !['+', '-', '*', '/', '=', '(', '<', '>', '!'].includes(prevChar)) {
        last = i;
      }
    }
  }
  return last;
}

function findLastTopLevelMulDiv(expr: string): number {
  let depth = 0;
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
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && (ch === '*' || ch === '/')) {
      last = i;
    }
  }
  return last;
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
    if (guard.steps > 400) {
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
      const rendered = args.map((a) => {
        const val = evalExpr(a, env, inputs, inputCursor, line.num);
        if (val === true) return 'True';
        if (val === false) return 'False';
        if (val === null) return 'None';
        return String(val);
      });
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
        if (br.cond === null || Boolean(evalExpr(br.cond, env, inputs, inputCursor, line.num))) {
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
      while (Boolean(evalExpr(cond, env, inputs, inputCursor, line.num))) {
        guard.steps++;
        if (guard.steps > 400) {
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
    const forMatch = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\):$/);
    if (forMatch) {
      const varName = forMatch[1];
      const rangeArgs = splitTopLevel(forMatch[2], ',').map((a) => Number(evalExpr(a, env, inputs, inputCursor, line.num)));
      const start = rangeArgs.length === 1 ? 0 : rangeArgs[0];
      const stop = rangeArgs.length === 1 ? rangeArgs[0] : rangeArgs[1];
      const step = rangeArgs.length >= 3 ? rangeArgs[2] : 1;
      const { block, nextIndex } = collectBlock(lines, i + 1, line.indent);
      for (let v = start; step > 0 ? v < stop : v > stop; v += step) {
        guard.steps++;
        if (guard.steps > 400) break;
        env.vars.set(varName, v);
        execBlock(block, env, stdout, inputs, inputCursor, guard);
      }
      i = nextIndex;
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
          `Missing value after "=" on line ${line.num}. Write a number or expression to store in ${varName}.`,
          `SyntaxError: invalid syntax (line ${line.num})`,
        );
      }
      const val = evalExpr(rhs, env, inputs, inputCursor, line.num);
      env.vars.set(varName, val);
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

export function runPythonPreview(code: string, inputStr = ''): { stdout: string } | { syntaxError: PySyntaxError } {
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
    return { stdout: stdout.join('\n') };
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
      const passed = actualNorm === expectedNorm;
      results.push({
        id: tc.id,
        label: tc.label,
        passed,
        hidden: tc.hidden,
        input: tc.input,
        expected: expectedNorm,
        actual: actualNorm,
      });
      if (!passed && !firstMismatch) {
        firstMismatch = {
          inputLabel: tc.input ? `Input: ${tc.input.replace(/\n/g, ', ')}` : tc.label,
          expected: expectedNorm,
          actual: actualNorm || '(no output)',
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
