import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAvailableRuntimes, executeCodeInSandbox } from './codeRunner.ts';

test('detectAvailableRuntimes reports real local Python, JS, C, and C++ versions', async () => {
  const runtimes = await detectAvailableRuntimes(true);
  const byLang = new Map(runtimes.map((r) => [r.language, r]));
  assert.equal(byLang.get('python')?.status, 'live-local');
  assert.match(byLang.get('python')?.version ?? '', /Python 3\./);
  assert.equal(byLang.get('javascript')?.status, 'live-local');
  assert.match(byLang.get('javascript')?.version ?? '', /Node\.js \d+\./);
  assert.equal(byLang.get('c')?.status, 'live-local');
  assert.match(byLang.get('c')?.version ?? '', /GCC \d+\./);
  assert.equal(byLang.get('cpp')?.status, 'live-local');
  assert.match(byLang.get('cpp')?.version ?? '', /G\+\+ \d+\./);
});

test('real Python runs modern syntax (f-strings, comprehensions, enumerate, float, round)', async () => {
  const code = `items = ["tea", "cake", "pie"]
nums = [x * x for x in range(1, 5)]
total = round(sum(nums) + 0.5, 1)
print(f"{len(items)}:{total}:{','.join(f'{i}={v}' for i, v in enumerate(items))}")`;
  const res = await executeCodeInSandbox({ language: 'python', code });
  assert.equal(res.kind, 'ok');
  if (res.kind === 'ok') {
    assert.equal(res.mode, 'sandbox');
    assert.equal(res.stdout, '3:30.5:0=tea,1=cake,2=pie');
  }
});

test('real Python passes Lesson 3 solution and catches duplicate input() EOFError with friendly hint', async () => {
  const good = 'raw = input()\nnum = int(raw)\nprint(num * 2)';
  const okRes = await executeCodeInSandbox({
    language: 'python',
    code: good,
    tests: [
      { id: 'v1', label: 'input 7 -> 14', input: '7', expected: '14' },
      { id: 'h1', label: 'input 12 -> 24', input: '12', expected: '24', hidden: true },
    ],
  });
  assert.equal(okRes.kind, 'ok');
  assert.equal(okRes.mode, 'sandbox');

  const dup = 'raw = input()\nnum = int(raw)\nnum = int(input("enter a number"))\nprint(num * 2)';
  const errRes = await executeCodeInSandbox({
    language: 'python',
    code: dup,
    tests: [{ id: 'v1', label: 'input 7 -> 14', input: '7', expected: '14' }],
  });
  assert.equal(errRes.kind, 'syntax-error');
  if (errRes.kind === 'syntax-error') {
    assert.equal(errRes.line, 3);
    assert.match(errRes.plainMessage, /already read the test input/i);
    assert.match(errRes.rawError, /EOFError/i);
  }
});

test('real Python accepts input("prompt") in checked exercises while keeping prompt output in free-run mode', async () => {
  const studentCode = '#raw = input()\n#num = int(raw)\n# TODO: write print(...) below to double num\nnum = int(input("enter a num"))\nprint(num * 2)';
  const checkedRes = await executeCodeInSandbox({
    language: 'python',
    code: studentCode,
    tests: [
      { id: 'v1', label: 'input 7 -> 14', input: '7', expected: '14' },
      { id: 'h1', label: 'input 12 -> 24', input: '12', expected: '24', hidden: true },
    ],
  });
  assert.equal(checkedRes.kind, 'ok');

  const freeRunRes = await executeCodeInSandbox({
    language: 'python',
    code: studentCode,
    stdin: '7',
  });
  assert.equal(freeRunRes.kind, 'ok');
  if (freeRunRes.kind === 'ok') {
    assert.equal(freeRunRes.stdout, 'enter a num14');
  }
});

test('real Python blocks dangerous imports, open(), and dunder escape attributes', async () => {
  for (const dangerous of [
    'import os\nprint(os.listdir("."))',
    'import subprocess\nsubprocess.run(["id"])',
    'print(open("/etc/passwd").read())',
    'print(getattr(object, "__subclasses__")())',
  ]) {
    const res = await executeCodeInSandbox({ language: 'python', code: dangerous });
    assert.equal(res.kind, 'syntax-error', `Expected block for: ${dangerous}`);
  }
});

test('real Python stops infinite loops cleanly with timeout result', async () => {
  const res = await executeCodeInSandbox({ language: 'python', code: 'while True:\n    pass' });
  assert.equal(res.kind, 'timeout');
});

test('real JavaScript (Node 22 sandbox) runs code with input() and blocks process/require', async () => {
  const res = await executeCodeInSandbox({
    language: 'javascript',
    code: 'const n = Number(input());\nconsole.log(`Double: ${n * 2}`);',
    tests: [{ id: 'j1', label: '7 -> Double: 14', input: '7', expected: 'Double: 14' }],
  });
  assert.equal(res.kind, 'ok');

  const blocked = await executeCodeInSandbox({
    language: 'javascript',
    code: 'console.log(process.env);',
  });
  assert.equal(blocked.kind, 'syntax-error');

  const noEval = await executeCodeInSandbox({
    language: 'javascript',
    code: 'const f = this.constructor.constructor("return 1"); console.log(f());',
  });
  assert.equal(noEval.kind, 'syntax-error');
});

test('real C (GCC) and C++ (G++) compile, run stdin/stdout, and report syntax error lines', async () => {
  const cRes = await executeCodeInSandbox({
    language: 'c',
    code: '#include <stdio.h>\nint main(void) { int n; scanf("%d", &n); printf("%d\\n", n * 3); return 0; }',
    tests: [{ id: 'c1', label: '5 -> 15', input: '5', expected: '15' }],
  });
  assert.equal(cRes.kind, 'ok');

  const cppRes = await executeCodeInSandbox({
    language: 'cpp',
    code: '#include <iostream>\nint main() { int n; std::cin >> n; std::cout << n * 4 << "\\n"; }',
    tests: [{ id: 'cpp1', label: '6 -> 24', input: '6', expected: '24' }],
  });
  assert.equal(cppRes.kind, 'ok');

  const cppErr = await executeCodeInSandbox({
    language: 'cpp',
    code: '#include <iostream>\nint main() {\n    std::cout << "hi"\n    return 0;\n}',
  });
  assert.equal(cppErr.kind, 'syntax-error');
  if (cppErr.kind === 'syntax-error') {
    assert.ok(cppErr.line >= 3);
  }
});

test('real Python reports empty string actual (not "(no output)") when nothing is printed', async () => {
  const res = await executeCodeInSandbox({
    language: 'python',
    code: 'x = 1',
    tests: [{ id: 'empty-1', label: 'Expects Next: 7', expected: 'Next: 7' }],
  });
  assert.equal(res.kind, 'logic-mismatch');
  if (res.kind === 'logic-mismatch') {
    assert.ok(res.testResults && res.testResults.length > 0);
    assert.equal(res.testResults[0].actual, '');
    assert.equal(res.testResults[0].expected, 'Next: 7');
  }
});

