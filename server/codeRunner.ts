import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  ExecutionResult,
  RuntimeInfo,
  SupportedLanguage,
  TestCase,
  TestResult,
} from '../src/types/cantoon.ts';

const MAX_CODE_CHARS = 20_000;
const MAX_STDIN_CHARS = 4_000;
const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 5_000;
const RUN_TIMEOUT_MS = 2_500;
const MAX_TESTS = 12;

const SAFE_ENV_BASE: NodeJS.ProcessEnv = {
  PATH: '/usr/local/bin:/usr/bin:/bin',
  LANG: 'C.UTF-8',
  LC_ALL: 'C.UTF-8',
  PYTHONDONTWRITEBYTECODE: '1',
  PYTHONUNBUFFERED: '1',
};

const ALL_LANGUAGES: { id: SupportedLanguage; label: string; extension: string; binary?: string; versionArgs?: string[] }[] = [
  { id: 'python', label: 'Python', extension: 'py', binary: 'python3', versionArgs: ['--version'] },
  { id: 'javascript', label: 'JavaScript', extension: 'js', binary: 'node', versionArgs: ['--version'] },
  { id: 'c', label: 'C', extension: 'c', binary: 'gcc', versionArgs: ['--version'] },
  { id: 'cpp', label: 'C++', extension: 'cpp', binary: 'g++', versionArgs: ['--version'] },
  { id: 'java', label: 'Java', extension: 'java' },
  { id: 'go', label: 'Go', extension: 'go' },
  { id: 'rust', label: 'Rust', extension: 'rs' },
];

const SAFE_PY_MODULES = new Set([
  'math',
  'random',
  'statistics',
  'collections',
  'itertools',
  'functools',
  'string',
  're',
  'json',
  'datetime',
  'decimal',
  'fractions',
  'heapq',
  'bisect',
  'typing',
  'copy',
  'operator',
  'textwrap',
  'unicodedata',
  'enum',
  'dataclasses',
  'abc',
  'numbers',
]);

const BLOCKED_PY_ATTRS = new Set([
  '__subclasses__',
  '__bases__',
  '__base__',
  '__mro__',
  '__globals__',
  '__code__',
  '__closure__',
  '__builtins__',
  '__import__',
  '__loader__',
  '__spec__',
  '__dict__',
  '__getattribute__',
  '__setattr__',
  '__delattr__',
  'gi_frame',
  'gi_code',
  'cr_frame',
  'cr_code',
  'ag_frame',
  'ag_code',
  'f_globals',
  'f_locals',
  'f_builtins',
  'f_code',
  'f_back',
]);

const BLOCKED_PY_CALLS = new Set([
  'open',
  'eval',
  'exec',
  'compile',
  '__import__',
  'breakpoint',
  'help',
  'exit',
  'quit',
]);

const rateLimitStore = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 45;

export function checkExecutionRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = rateLimitStore.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateLimitStore.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateLimitStore.set(ip, recent);
  if (rateLimitStore.size > 500) {
    for (const [key, list] of rateLimitStore.entries()) {
      const alive = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (alive.length === 0) rateLimitStore.delete(key);
      else rateLimitStore.set(key, alive);
    }
  }
  return true;
}

interface RawSpawnResult {
  stdout: string;
  stderr: string;
  code: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  truncated: boolean;
}

function runSubprocess(
  command: string,
  args: string[],
  options: { cwd: string; stdin?: string; timeoutMs: number; maxOutputBytes?: number },
): Promise<RawSpawnResult> {
  const maxBytes = options.maxOutputBytes ?? MAX_OUTPUT_BYTES;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      shell: false,
      env: { ...SAFE_ENV_BASE, HOME: options.cwd },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutLen = 0;
    let stderrLen = 0;
    let timedOut = false;
    let truncated = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, options.timeoutMs);

    const finish = (res: RawSpawnResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutLen + chunk.length > maxBytes) {
        truncated = true;
        const remain = Math.max(0, maxBytes - stdoutLen);
        if (remain > 0) stdoutChunks.push(chunk.subarray(0, remain));
        stdoutLen = maxBytes;
        child.kill('SIGKILL');
        return;
      }
      stdoutChunks.push(chunk);
      stdoutLen += chunk.length;
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrLen + chunk.length > maxBytes) {
        truncated = true;
        const remain = Math.max(0, maxBytes - stderrLen);
        if (remain > 0) stderrChunks.push(chunk.subarray(0, remain));
        stderrLen = maxBytes;
        child.kill('SIGKILL');
        return;
      }
      stderrChunks.push(chunk);
      stderrLen += chunk.length;
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code, signal) => {
      finish({
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        code,
        signal,
        timedOut,
        truncated,
      });
    });

    if (options.stdin !== undefined && options.stdin.length > 0) {
      child.stdin.write(options.stdin);
      if (!options.stdin.endsWith('\n')) child.stdin.write('\n');
    }
    child.stdin.end();
  });
}

function safeJoinInside(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolved = path.resolve(resolvedBase, fileName);
  if (!resolved.startsWith(resolvedBase + path.sep)) {
    throw new Error('Unsafe file path rejected.');
  }
  return resolved;
}

let cachedRuntimes: RuntimeInfo[] | null = null;
let cachedAt = 0;

function parseVersionLabel(langLabel: string, raw: string): string {
  const line = raw.split(/\r?\n/)[0]?.trim() ?? '';
  if (!line) return langLabel;
  if (langLabel === 'GCC' || langLabel === 'G++') {
    const match = line.match(/(\d+\.\d+\.\d+)/);
    return match ? `${langLabel} ${match[1]}` : langLabel;
  }
  if (langLabel === 'Python') {
    const match = line.match(/(\d+\.\d+\.\d+)/);
    return match ? `Python ${match[1]}` : line;
  }
  if (langLabel === 'Node.js') {
    const match = line.match(/(v?\d+\.\d+\.\d+)/);
    return match ? `Node.js ${match[1].replace(/^v/, '')}` : line;
  }
  return line;
}

function getValidatedRemoteRunnerUrl(): string | null {
  const raw = (process.env['CODE_RUNNER_URL'] ?? '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export async function detectAvailableRuntimes(forceRefresh = false): Promise<RuntimeInfo[]> {
  if (!forceRefresh && cachedRuntimes && Date.now() - cachedAt < 60_000) {
    return cachedRuntimes;
  }
  const remoteUrl = getValidatedRemoteRunnerUrl();
  const tmpDir = os.tmpdir();

  const results: RuntimeInfo[] = await Promise.all(
    ALL_LANGUAGES.map(async (lang): Promise<RuntimeInfo> => {
      if (lang.binary && lang.versionArgs) {
        try {
          const res = await runSubprocess(lang.binary, lang.versionArgs, {
            cwd: tmpDir,
            timeoutMs: 2_000,
          });
          if (res.code === 0) {
            const labelPrefix =
              lang.id === 'javascript'
                ? 'Node.js'
                : lang.id === 'c'
                  ? 'GCC'
                  : lang.id === 'cpp'
                    ? 'G++'
                    : lang.label;
            const version = parseVersionLabel(labelPrefix, res.stdout || res.stderr);
            return {
              language: lang.id,
              label: lang.label,
              status: 'live-local',
              version,
              extension: lang.extension,
            };
          }
        } catch {
          // Binary missing or unusable
        }
      }
      if (remoteUrl) {
        return {
          language: lang.id,
          label: lang.label,
          status: 'live-remote',
          version: `${lang.label} (remote)`,
          extension: lang.extension,
        };
      }
      return {
        language: lang.id,
        label: lang.label,
        status: 'unavailable',
        version: 'Unavailable',
        extension: lang.extension,
      };
    }),
  );

  cachedRuntimes = results;
  cachedAt = Date.now();
  return results;
}

function compareTestOutput(actualNorm: string, expectedNorm: string, caseInsensitive?: boolean): boolean {
  if (caseInsensitive) {
    return actualNorm.toLowerCase() === expectedNorm.toLowerCase();
  }
  return actualNorm === expectedNorm;
}

function buildPythonWrapper(
  sentinel: string,
  varSentinel: string,
  inputCount: number,
  suppressInputPrompt: boolean,
  checkVar?: { name: string; equals?: string | number | boolean },
): string {
  const safeMods = JSON.stringify(Array.from(SAFE_PY_MODULES));
  const blockedAttrs = JSON.stringify(Array.from(BLOCKED_PY_ATTRS));
  const blockedCalls = JSON.stringify(Array.from(BLOCKED_PY_CALLS));
  const validVarName = checkVar && /^[a-zA-Z_]\w*$/.test(checkVar.name) ? checkVar.name : null;
  const hasVarEquals = validVarName !== null && checkVar?.equals !== undefined;
  const varEqualsPyLiteral =
    !hasVarEquals
      ? 'None'
      : typeof checkVar!.equals === 'boolean'
        ? checkVar!.equals
          ? 'True'
          : 'False'
        : JSON.stringify(checkVar!.equals);

  return `import ast, builtins, json, resource, sys, traceback

_SENTINEL = ${JSON.stringify(sentinel)}
_VAR_SENTINEL = ${JSON.stringify(varSentinel)}
_CHECK_VAR_NAME = ${validVarName ? JSON.stringify(validVarName) : 'None'}
_HAS_CHECK_VAR_EQUALS = ${hasVarEquals ? 'True' : 'False'}
_CHECK_VAR_EQUALS = ${varEqualsPyLiteral}
_INPUT_COUNT = ${inputCount}
_SUPPRESS_INPUT_PROMPT = ${suppressInputPrompt ? 'True' : 'False'}
_SAFE_MODULES = set(${safeMods})
_BLOCKED_ATTRS = set(${blockedAttrs})
_BLOCKED_CALLS = set(${blockedCalls})
_ORIG_STDERR = sys.stderr

try:
    resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
except Exception:
    pass

def _emit_error(line, error_type, plain, raw):
    payload = json.dumps({
        "line": int(line) if line else 1,
        "errorType": str(error_type),
        "plain": str(plain),
        "raw": str(raw),
    })
    _ORIG_STDERR.write("\\n" + _SENTINEL + payload + "\\n")
    _ORIG_STDERR.flush()

with open("main.py", "r", encoding="utf-8") as _f:
    _SRC = _f.read()

try:
    _TREE = ast.parse(_SRC, filename="main.py")
except SyntaxError as _e:
    _msg = _e.msg or "syntax error"
    _plain = f"Syntax note: {_msg}."
    if "unterminated string" in _msg.lower():
        _plain = f"Unclosed quote on line {_e.lineno or 1}. Add a matching quote at the end of the text."
    elif "expected ':'" in _msg.lower():
        _plain = f"Missing colon : on line {_e.lineno or 1}."
    elif "indent" in type(_e).__name__.lower():
        _plain = f"Indentation issue on line {_e.lineno or 1}: {_msg}."
    elif "comma" in _msg.lower():
        _plain = f"Missing comma on line {_e.lineno or 1}. Separate items inside print(...) or lists with a comma."
    _emit_error(_e.lineno or 1, type(_e).__name__, _plain, f"{type(_e).__name__}: {_msg} (line {_e.lineno or 1})")
    sys.exit(2)

for _node in ast.walk(_TREE):
    if isinstance(_node, ast.Import):
        for _alias in _node.names:
            _root = _alias.name.split(".")[0]
            if _root not in _SAFE_MODULES:
                _emit_error(
                    _node.lineno,
                    "ImportError",
                    f"Module '{_root}' is disabled in the live learning sandbox for safety.",
                    f"ImportError: module '{_alias.name}' is not allowed in sandbox",
                )
                sys.exit(2)
    elif isinstance(_node, ast.ImportFrom):
        _root = (_node.module or "").split(".")[0]
        if not _root or _root not in _SAFE_MODULES:
            _emit_error(
                _node.lineno,
                "ImportError",
                f"Module '{_root or 'relative'}' is disabled in the live learning sandbox for safety.",
                f"ImportError: module '{_node.module}' is not allowed in sandbox",
            )
            sys.exit(2)
    elif isinstance(_node, ast.Attribute):
        if _node.attr in _BLOCKED_ATTRS:
            _emit_error(
                _node.lineno,
                "PermissionError",
                f"Access to '{_node.attr}' is disabled in the live learning sandbox.",
                f"PermissionError: attribute '{_node.attr}' is blocked in sandbox",
            )
            sys.exit(2)
    elif isinstance(_node, ast.Name):
        if _node.id in _BLOCKED_CALLS and isinstance(_node.ctx, ast.Load):
            _emit_error(
                _node.lineno,
                "PermissionError",
                f"'{_node.id}()' is disabled in the live learning sandbox for safety.",
                f"PermissionError: '{_node.id}' is blocked in sandbox",
            )
            sys.exit(2)

_ORIG_IMPORT = builtins.__import__
def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split(".")[0]
    if level != 0 or root not in _SAFE_MODULES:
        raise ImportError(f"module '{name}' is not allowed in sandbox")
    return _ORIG_IMPORT(name, globals, locals, fromlist, level)

_SAFE_BUILTINS = {}
for _k, _v in builtins.__dict__.items():
    if _k in _BLOCKED_CALLS:
        continue
    _SAFE_BUILTINS[_k] = _v
_ORIG_GETATTR = builtins.getattr
_ORIG_SETATTR = builtins.setattr
_ORIG_DELATTR = builtins.delattr
def _safe_getattr(obj, name, *default):
    if isinstance(name, str) and name in _BLOCKED_ATTRS:
        raise PermissionError(f"attribute '{name}' is blocked in sandbox")
    return _ORIG_GETATTR(obj, name, *default)
def _safe_setattr(obj, name, value):
    if isinstance(name, str) and name in _BLOCKED_ATTRS:
        raise PermissionError(f"attribute '{name}' is blocked in sandbox")
    return _ORIG_SETATTR(obj, name, value)
def _safe_delattr(obj, name):
    if isinstance(name, str) and name in _BLOCKED_ATTRS:
        raise PermissionError(f"attribute '{name}' is blocked in sandbox")
    return _ORIG_DELATTR(obj, name)
_ORIG_INPUT = builtins.input
def _safe_input(prompt=""):
    if _SUPPRESS_INPUT_PROMPT:
        return _ORIG_INPUT()
    return _ORIG_INPUT(prompt)
_SAFE_BUILTINS["__import__"] = _safe_import
_SAFE_BUILTINS["input"] = _safe_input
_SAFE_BUILTINS["getattr"] = _safe_getattr
_SAFE_BUILTINS["setattr"] = _safe_setattr
_SAFE_BUILTINS["delattr"] = _safe_delattr

_GLOBAL_ENV = {"__name__": "__main__", "__builtins__": _SAFE_BUILTINS}
_CODE = compile(_TREE, "main.py", "exec")

try:
    exec(_CODE, _GLOBAL_ENV, _GLOBAL_ENV)
except BaseException as _exc:
    if isinstance(_exc, SystemExit):
        sys.exit(_exc.code if isinstance(_exc.code, int) else 0)
    _tb = traceback.extract_tb(_exc.__traceback__)
    _line = 1
    for _frame in reversed(_tb):
        if _frame.filename == "main.py":
            _line = _frame.lineno
            break
    _etype = type(_exc).__name__
    _emsg = str(_exc)
    if _etype == "EOFError":
        if _INPUT_COUNT > 0:
            _plain = f"You already read the test input on an earlier line! Remove this extra input() call and reuse the variable you already have (like num)."
        else:
            _plain = "Your code called input(), but no test input was provided for this run."
    elif _etype == "ValueError" and "invalid literal for int()" in _emsg:
        _plain = f"int() could not convert that value into a whole number ({_emsg})."
    elif _etype == "NameError":
        _plain = f"Variable or function is not defined yet: {_emsg}."
    elif _etype == "TypeError":
        _plain = f"Type mismatch: {_emsg}."
    elif _etype == "IndexError":
        _plain = f"List or text index is out of range ({_emsg})."
    elif _etype == "KeyError":
        _plain = f"Key {_emsg} was not found in the dictionary. Check spelling or use .get()."
    elif _etype == "ZeroDivisionError":
        _plain = "Cannot divide by zero."
    elif _etype == "AttributeError":
        _plain = f"That value does not have that method or attribute ({_emsg})."
    else:
        _plain = f"{_etype}: {_emsg}"
    _emit_error(_line, _etype, _plain, f"{_etype}: {_emsg} (line {_line})")
    sys.exit(1)

if _CHECK_VAR_NAME is not None:
    if _CHECK_VAR_NAME not in _GLOBAL_ENV:
        _ORIG_STDERR.write("\\n" + _VAR_SENTINEL + json.dumps({"ok": False, "reason": f'Variable "{_CHECK_VAR_NAME}" was not defined.'}) + "\\n")
        _ORIG_STDERR.flush()
    elif _HAS_CHECK_VAR_EQUALS and _GLOBAL_ENV[_CHECK_VAR_NAME] != _CHECK_VAR_EQUALS:
        _ORIG_STDERR.write("\\n" + _VAR_SENTINEL + json.dumps({"ok": False, "reason": f'Expected {_CHECK_VAR_NAME} = {repr(_CHECK_VAR_EQUALS)}, got {repr(_GLOBAL_ENV[_CHECK_VAR_NAME])}.'}) + "\\n")
        _ORIG_STDERR.flush()
    else:
        _ORIG_STDERR.write("\\n" + _VAR_SENTINEL + json.dumps({"ok": True}) + "\\n")
        _ORIG_STDERR.flush()
`;
}

function parseSentinelError(
  stderr: string,
  sentinel: string,
): { line: number; errorType: string; plain: string; raw: string } | null {
  const idx = stderr.lastIndexOf(sentinel);
  if (idx === -1) return null;
  const after = stderr.slice(idx + sentinel.length).split('\n')[0]?.trim();
  if (!after) return null;
  try {
    const parsed = JSON.parse(after) as { line?: number; errorType?: string; plain?: string; raw?: string };
    return {
      line: typeof parsed.line === 'number' && parsed.line > 0 ? parsed.line : 1,
      errorType: typeof parsed.errorType === 'string' ? parsed.errorType : 'Error',
      plain: typeof parsed.plain === 'string' ? parsed.plain : 'Error running code.',
      raw: typeof parsed.raw === 'string' ? parsed.raw : after,
    };
  } catch {
    return null;
  }
}

function buildJsWrapper(sentinel: string, code: string, stdinStr: string): string {
  const inputLines = stdinStr.length > 0 ? stdinStr.replace(/\r\n/g, '\n').split('\n') : [];
  return `const vm = require('node:vm');
const SENTINEL = ${JSON.stringify(sentinel)};
const INPUT_LINES = ${JSON.stringify(inputLines)};
let inputIdx = 0;

function emitError(line, errorType, plain, raw) {
  process.stderr.write('\\n' + SENTINEL + JSON.stringify({ line, errorType, plain, raw }) + '\\n');
}

const formatVal = (v) => {
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v); } catch { return String(v); }
};

const sandbox = Object.create(null);
sandbox.console = {
  log: (...args) => process.stdout.write(args.map(formatVal).join(' ') + '\\n'),
  error: (...args) => process.stderr.write(args.map(formatVal).join(' ') + '\\n'),
};
sandbox.input = () => {
  if (inputIdx >= INPUT_LINES.length) return '';
  return INPUT_LINES[inputIdx++];
};
sandbox.Math = Math;
sandbox.JSON = JSON;
sandbox.Array = Array;
sandbox.Object = Object;
sandbox.String = String;
sandbox.Number = Number;
sandbox.Boolean = Boolean;
sandbox.Date = Date;
sandbox.Map = Map;
sandbox.Set = Set;
sandbox.RegExp = RegExp;
sandbox.Error = Error;
sandbox.parseInt = parseInt;
sandbox.parseFloat = parseFloat;
sandbox.isNaN = isNaN;
sandbox.isFinite = isFinite;

const context = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
try {
  const script = new vm.Script(${JSON.stringify(code)}, { filename: 'main.js' });
  script.runInContext(context, { timeout: 2000 });
} catch (err) {
  const msg = err && err.message ? err.message : String(err);
  const name = err && err.name ? err.name : 'Error';
  const stack = err && err.stack ? String(err.stack) : '';
  const m = stack.match(/main\\.js:(\\d+)/);
  const line = m ? Number(m[1]) : 1;
  emitError(line, name, name + ': ' + msg, stack || (name + ': ' + msg));
  process.exit(1);
}
`;
}

function parseCCompilerError(stderr: string, filename: string): { line: number; plain: string; raw: string } {
  const re = new RegExp(`${filename.replace('.', '\\.')}:(\\d+):(?:\\d+:)?\\s*(?:fatal )?error:\\s*(.+)`);
  const m = stderr.match(re);
  if (m) {
    return {
      line: Number(m[1]) || 1,
      plain: `Compile error on line ${m[1]}: ${m[2].trim()}`,
      raw: stderr.trim().slice(0, 1500),
    };
  }
  return {
    line: 1,
    plain: stderr.trim().split('\n')[0]?.slice(0, 220) || 'Compilation failed.',
    raw: stderr.trim().slice(0, 1500),
  };
}

function extractInputPrompts(code: string): string[] {
  const prompts: string[] = [];
  const re = /\binput\(\s*(["'])((?:\\.|(?!\1).)*)\1\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    if (m[2]) prompts.push(m[2]);
  }
  return prompts;
}

async function runRemoteSingle(
  remoteUrl: string,
  language: SupportedLanguage,
  code: string,
  stdin: string,
): Promise<{ ok: true; stdout: string } | { ok: false; kind: 'syntax-error' | 'timeout' | 'system-error'; line?: number; plain?: string; raw?: string; message?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const resp = await fetch(`${remoteUrl}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        language,
        version: '*',
        files: [{ name: `main.${language}`, content: code }],
        stdin,
      }),
    });
    if (!resp.ok) {
      return { ok: false, kind: 'system-error', message: `Remote runner returned ${resp.status}.` };
    }
    const data = (await resp.json()) as {
      compile?: { code?: number; stderr?: string; output?: string };
      run?: { code?: number; stdout?: string; stderr?: string; signal?: string | null };
    };
    if (data.compile && data.compile.code && data.compile.code !== 0) {
      const msg = (data.compile.stderr || data.compile.output || 'Compilation failed.').trim();
      return { ok: false, kind: 'syntax-error', line: 1, plain: msg.split('\n')[0] ?? msg, raw: msg };
    }
    if (data.run?.signal === 'SIGKILL') {
      return { ok: false, kind: 'timeout', message: 'Your code took too long to finish.' };
    }
    if (data.run && data.run.code && data.run.code !== 0) {
      const msg = (data.run.stderr || 'Runtime error.').trim();
      return { ok: false, kind: 'syntax-error', line: 1, plain: msg.split('\n')[0] ?? msg, raw: msg };
    }
    return { ok: true, stdout: data.run?.stdout ?? '' };
  } catch (err) {
    return {
      ok: false,
      kind: 'system-error',
      message: err instanceof Error ? err.message : 'Remote runner request failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface ExecuteRequest {
  language: SupportedLanguage;
  code: string;
  tests?: TestCase[];
  stdin?: string;
}

export async function executeCodeInSandbox(req: ExecuteRequest): Promise<ExecutionResult> {
  const started = performance.now();
  const runtimes = await detectAvailableRuntimes();
  const rt = runtimes.find((r) => r.language === req.language);
  const runtimeLabel = rt?.version ?? req.language;

  if (!rt || rt.status === 'unavailable') {
    return {
      kind: 'system-error',
      mode: 'sandbox',
      runtimeLabel,
      message: `${rt?.label ?? req.language} runner is not installed on this server yet.`,
    };
  }

  if (req.code.length > MAX_CODE_CHARS) {
    return {
      kind: 'system-error',
      mode: 'sandbox',
      runtimeLabel,
      message: `Code is too long (max ${MAX_CODE_CHARS} characters).`,
    };
  }

  const tests = (req.tests ?? []).slice(0, MAX_TESTS);
  const cases: { tc: TestCase | null; stdin: string }[] =
    tests.length > 0
      ? tests.map((tc) => ({ tc, stdin: (tc.input ?? '').slice(0, MAX_STDIN_CHARS) }))
      : [{ tc: null, stdin: (req.stdin ?? '').slice(0, MAX_STDIN_CHARS) }];

  // Remote runner path (for optional Java / Go / Rust etc.)
  if (rt.status === 'live-remote') {
    const remoteUrl = getValidatedRemoteRunnerUrl();
    if (!remoteUrl) {
      return {
        kind: 'system-error',
        mode: 'sandbox',
        runtimeLabel,
        message: 'Remote runner URL is not configured.',
      };
    }
    const testResults: TestResult[] = [];
    let firstVisibleStdout = '';
    let firstMismatch: { inputLabel?: string; expected: string; actual: string } | null = null;
    for (const c of cases) {
      const out = await runRemoteSingle(remoteUrl, req.language, req.code, c.stdin);
      if (!out.ok) {
        if (out.kind === 'syntax-error') {
          return {
            kind: 'syntax-error',
            mode: 'sandbox',
            runtimeLabel,
            line: out.line ?? 1,
            plainMessage: out.plain ?? 'Error running code.',
            rawError: out.raw ?? '',
          };
        }
        if (out.kind === 'timeout') {
          return { kind: 'timeout', mode: 'sandbox', runtimeLabel, message: out.message ?? 'Timed out.' };
        }
        return { kind: 'system-error', mode: 'sandbox', runtimeLabel, message: out.message ?? 'Runner error.' };
      }
      if (c.tc) {
        if (!c.tc.hidden && firstVisibleStdout === '') firstVisibleStdout = out.stdout.trimEnd();
        const actualNorm = out.stdout.trim();
        const expectedNorm = c.tc.expected.trim();
        const passed = compareTestOutput(actualNorm, expectedNorm, c.tc.caseInsensitive);
        testResults.push({
          id: c.tc.id,
          label: c.tc.label,
          passed,
          hidden: c.tc.hidden,
          input: c.tc.input,
          expected: expectedNorm,
          actual: actualNorm,
        });
        if (!passed && !firstMismatch) {
          firstMismatch = {
            inputLabel: c.tc.input ? `Input: ${c.tc.input.replace(/\n/g, ', ')}` : c.tc.label,
            expected: expectedNorm,
            actual: actualNorm || '(no output)',
          };
        }
      } else {
        firstVisibleStdout = out.stdout.trimEnd();
      }
    }
    if (firstMismatch) {
      return {
        kind: 'logic-mismatch',
        mode: 'sandbox',
        runtimeLabel,
        inputLabel: firstMismatch.inputLabel,
        expected: firstMismatch.expected,
        actual: firstMismatch.actual,
        stdout: firstVisibleStdout,
        testResults,
      };
    }
    return {
      kind: 'ok',
      mode: 'sandbox',
      runtimeLabel,
      stdout: firstVisibleStdout,
      testResults,
      durationMs: Math.round(performance.now() - started),
    };
  }

  // Local live execution inside isolated temp directory
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cantoon-exec-'));
  try {
    let compiledBin: string | null = null;
    if (req.language === 'c' || req.language === 'cpp') {
      const ext = req.language === 'c' ? 'c' : 'cpp';
      const srcName = `main.${ext}`;
      const srcPath = safeJoinInside(workDir, srcName);
      compiledBin = safeJoinInside(workDir, 'program');
      await fs.writeFile(srcPath, req.code, 'utf8');

      const compiler = req.language === 'c' ? 'gcc' : 'g++';
      const args =
        req.language === 'c'
          ? ['-std=c11', '-O1', '-Wall', '-o', compiledBin, srcPath, '-lm']
          : ['-std=c++20', '-O1', '-Wall', '-o', compiledBin, srcPath];

      const compRes = await runSubprocess(compiler, args, {
        cwd: workDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (compRes.timedOut) {
        return {
          kind: 'timeout',
          mode: 'sandbox',
          runtimeLabel,
          message: 'Compilation took too long and was stopped.',
        };
      }
      if (compRes.code !== 0) {
        const parsed = parseCCompilerError(compRes.stderr, srcName);
        return {
          kind: 'syntax-error',
          mode: 'sandbox',
          runtimeLabel,
          line: parsed.line,
          plainMessage: parsed.plain,
          rawError: parsed.raw,
        };
      }
    }

    const testResults: TestResult[] = [];
    let firstVisibleStdout = '';
    let firstMismatch: { inputLabel?: string; expected: string; actual: string } | null = null;
    const pyPrompts = req.language === 'python' ? extractInputPrompts(req.code) : [];

    for (const c of cases) {
      const sentinel = `__CANTOON_ERR_${crypto.randomUUID()}__`;
      const varSentinel = `__CANTOON_VAR_${crypto.randomUUID()}__`;
      let runRes: RawSpawnResult;

      if (req.language === 'python') {
        const srcPath = safeJoinInside(workDir, 'main.py');
        const wrapPath = safeJoinInside(workDir, 'runner.py');
        await fs.writeFile(srcPath, req.code, 'utf8');
        const inputCount = c.stdin ? c.stdin.replace(/\r\n/g, '\n').split('\n').length : 0;
        await fs.writeFile(
          wrapPath,
          buildPythonWrapper(sentinel, varSentinel, inputCount, c.tc !== null, c.tc?.checkVar),
          'utf8',
        );
        runRes = await runSubprocess('python3', ['-I', '-B', wrapPath], {
          cwd: workDir,
          stdin: c.stdin,
          timeoutMs: RUN_TIMEOUT_MS,
        });
      } else if (req.language === 'javascript') {
        const wrapPath = safeJoinInside(workDir, 'runner.cjs');
        await fs.writeFile(wrapPath, buildJsWrapper(sentinel, req.code, c.stdin), 'utf8');
        runRes = await runSubprocess(
          'node',
          ['--permission', `--allow-fs-read=${wrapPath}`, '--no-warnings', wrapPath],
          {
            cwd: workDir,
            timeoutMs: RUN_TIMEOUT_MS,
          },
        );
      } else {
        // C or C++ compiled binary
        runRes = await runSubprocess(compiledBin!, [], {
          cwd: workDir,
          stdin: c.stdin,
          timeoutMs: RUN_TIMEOUT_MS,
        });
      }

      if (runRes.timedOut || runRes.signal === 'SIGXCPU' || runRes.signal === 'SIGKILL') {
        return {
          kind: 'timeout',
          mode: 'sandbox',
          runtimeLabel,
          message: 'Your code ran past the 2-second limit. Check for an infinite loop or missing exit condition.',
        };
      }
      if (runRes.truncated) {
        return {
          kind: 'timeout',
          mode: 'sandbox',
          runtimeLabel,
          message: 'Your code printed more than 64 KB of output and was stopped safely.',
        };
      }

      if (req.language === 'python' || req.language === 'javascript') {
        const structured = parseSentinelError(runRes.stderr, sentinel);
        if (structured) {
          return {
            kind: 'syntax-error',
            mode: 'sandbox',
            runtimeLabel,
            line: structured.line,
            plainMessage: structured.plain,
            rawError: structured.raw,
          };
        }
      }

      if (runRes.code !== 0) {
        const errText = runRes.stderr.trim();
        return {
          kind: 'syntax-error',
          mode: 'sandbox',
          runtimeLabel,
          line: 1,
          plainMessage: errText ? errText.split('\n')[0]!.slice(0, 220) : `Program exited with code ${runRes.code}.`,
          rawError: errText || `Exit code ${runRes.code}${runRes.signal ? ` (${runRes.signal})` : ''}`,
        };
      }

      if (c.tc) {
        if (!c.tc.hidden && firstVisibleStdout === '') {
          firstVisibleStdout = runRes.stdout.trimEnd();
        }
        const actualNorm = runRes.stdout.trim();
        const expectedNorm = c.tc.expected.trim();
        let passed = compareTestOutput(actualNorm, expectedNorm, c.tc.caseInsensitive);
        let failureActual = actualNorm || '(no output)';

        if (passed && req.language === 'python' && c.tc.checkVar) {
          const idx = runRes.stderr.lastIndexOf(varSentinel);
          if (idx === -1) {
            passed = false;
            failureActual = `Variable check for "${c.tc.checkVar.name}" did not complete.`;
          } else {
            const rawVarLine = runRes.stderr.slice(idx + varSentinel.length).split('\n')[0]?.trim() ?? '';
            try {
              const parsedVar = JSON.parse(rawVarLine) as { ok?: boolean; reason?: string };
              if (!parsedVar.ok) {
                passed = false;
                failureActual = parsedVar.reason ?? `Variable "${c.tc.checkVar.name}" check failed.`;
              }
            } catch {
              passed = false;
              failureActual = `Variable check for "${c.tc.checkVar.name}" failed.`;
            }
          }
        }

        testResults.push({
          id: c.tc.id,
          label: c.tc.label,
          passed,
          hidden: c.tc.hidden,
          input: c.tc.input,
          expected: expectedNorm,
          actual: passed ? actualNorm : failureActual,
        });
        if (!passed && !firstMismatch) {
          const promptNote =
            pyPrompts.length > 0 && pyPrompts.some((p) => actualNorm.includes(p))
              ? ` (Note: input("${pyPrompts[0]}") printed prompt text before your answer — use input() with no text inside checked lessons.)`
              : '';
          firstMismatch = {
            inputLabel: (c.tc.input ? `Input: ${c.tc.input.replace(/\n/g, ', ')}` : c.tc.label) + promptNote,
            expected: expectedNorm,
            actual: failureActual,
          };
        }
      } else {
        firstVisibleStdout = runRes.stdout.trimEnd();
      }
    }

    if (firstMismatch) {
      return {
        kind: 'logic-mismatch',
        mode: 'sandbox',
        runtimeLabel,
        inputLabel: firstMismatch.inputLabel,
        expected: firstMismatch.expected,
        actual: firstMismatch.actual,
        stdout: firstVisibleStdout,
        testResults,
      };
    }

    return {
      kind: 'ok',
      mode: 'sandbox',
      runtimeLabel,
      stdout: firstVisibleStdout,
      testResults,
      durationMs: Math.round(performance.now() - started),
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
