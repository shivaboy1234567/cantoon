import test from 'node:test';
import assert from 'node:assert/strict';
import { previewExecutionAdapter, runPythonPreview } from './executionAdapter.ts';
import {
  applyExerciseOutcome,
  appendIdempotentXp,
  createEmptyPreferences,
  evaluateStreakOnGoalMet,
  getDueReviewQueue,
  getOrInitConcept,
  hintCreditMultiplierForMaxTier,
  MAX_DAILY_REVIEW_QUEUE,
  updateDailyGoal,
} from './mastery.ts';

test('Python preview runner handles variables, arithmetic, and print()', () => {
  const result = runPythonPreview('price = 3\ntotal = price * 2\nprint(total)');
  assert.ok('stdout' in result);
  assert.equal(result.stdout, '6');
});

test('Python preview runner catches missing comma inside print("Total:" total)', () => {
  const result = runPythonPreview('total = 6\nprint("Total:" total)');
  assert.ok('syntaxError' in result);
  assert.equal(result.syntaxError.line, 2);
  assert.match(result.syntaxError.plainMessage, /comma/i);
});

test('Output comparison is exact case-sensitive by default with explicit caseInsensitive opt-in', async () => {
  const { executeCodeInSandbox } = await import('../../server/codeRunner.ts');

  // Default: case-sensitive in BOTH preview and live Python
  const strictFailPreview = await previewExecutionAdapter.run('python', 'print("HELLO")', [
    { id: 'c1', label: 'Prints hello', expected: 'hello' },
  ]);
  assert.equal(strictFailPreview.kind, 'logic-mismatch');

  const strictFailLive = await executeCodeInSandbox({
    language: 'python',
    code: 'print("HELLO")',
    tests: [{ id: 'c1', label: 'Prints hello', expected: 'hello' }],
  });
  assert.equal(strictFailLive.kind, 'logic-mismatch');

  const strictFailLabel = await executeCodeInSandbox({
    language: 'python',
    code: 'total = 6\nprint("total:", total)',
    tests: [{ id: 'c2', label: 'Prints Total: 6', expected: 'Total: 6' }],
  });
  assert.equal(strictFailLabel.kind, 'logic-mismatch');

  // Explicit opt-in: caseInsensitive: true passes in BOTH
  const optInPreview = await previewExecutionAdapter.run('python', 'total = 6\nprint("total:", total)', [
    { id: 'c3', label: 'Prints Total: 6 (any case)', expected: 'Total: 6', caseInsensitive: true },
  ]);
  assert.equal(optInPreview.kind, 'ok');

  const optInLive = await executeCodeInSandbox({
    language: 'python',
    code: 'total = 6\nprint("total:", total)',
    tests: [{ id: 'c3', label: 'Prints Total: 6 (any case)', expected: 'Total: 6', caseInsensitive: true }],
  });
  assert.equal(optInLive.kind, 'ok');

  const resWrong = await executeCodeInSandbox({
    language: 'python',
    code: 'print("goodbye")',
    tests: [{ id: 'c4', label: 'Prints hello', expected: 'hello', caseInsensitive: true }],
  });
  assert.equal(resWrong.kind, 'logic-mismatch');
});

test('Python preview runner runs Number Guessing Game M4 visible + hidden tests', async () => {
  const code = `secret = 7
attempts = 1
guess = int(input())
while guess != secret:
    if guess < secret:
        print("higher")
    else:
        print("lower")
    attempts = attempts + 1
    guess = int(input())
print("correct")
print(attempts)`;

  const res = await previewExecutionAdapter.run('python', code, [
    { id: 'v1', label: '3, 9, 7', input: '3\n9\n7', expected: 'higher\nlower\ncorrect\n3' },
    { id: 'h1', label: '7', input: '7', expected: 'correct\n1', hidden: true },
  ]);
  assert.equal(res.kind, 'ok');
  assert.equal(res.mode, 'preview');
  assert.equal(res.testResults.every((t) => t.passed), true);
});

test('Hardcoded output fails hidden test variant', async () => {
  const hardcoded = 'print("higher")\nprint("lower")\nprint("correct")\nprint(3)';
  const res = await previewExecutionAdapter.run('python', hardcoded, [
    { id: 'v1', label: '3, 9, 7', input: '3\n9\n7', expected: 'higher\nlower\ncorrect\n3' },
    { id: 'h1', label: '7', input: '7', expected: 'correct\n1', hidden: true },
  ]);
  assert.equal(res.kind, 'logic-mismatch');
});

test('Mastery progression requires Produce passes separated by 24h for Mastered', () => {
  const day1 = new Date('2026-12-01T10:00:00Z');
  const sameDay = new Date('2026-12-01T14:00:00Z');
  const day2 = new Date('2026-12-02T11:00:00Z');

  let rec = getOrInitConcept({}, 'names-values');
  // Predict alone only reaches getting-comfortable
  rec = applyExerciseOutcome(rec, { mode: 'predict', passed: true, hintMultiplier: 1, now: day1 });
  assert.equal(rec.state, 'getting-comfortable');

  // First unassisted Write pass moves to practising
  rec = applyExerciseOutcome(rec, { mode: 'write', passed: true, hintMultiplier: 1, now: day1 });
  assert.equal(rec.state, 'practising');

  // Second pass same day stays practising
  rec = applyExerciseOutcome(rec, { mode: 'debug', passed: true, hintMultiplier: 1, now: sameDay });
  assert.equal(rec.state, 'practising');

  // Pass >= 24h later locks Mastered
  rec = applyExerciseOutcome(rec, { mode: 'write', passed: true, hintMultiplier: 1, now: day2 });
  assert.equal(rec.state, 'mastered');
});

test('Hint credit multipliers match Cantoon v0.2 spec', () => {
  assert.equal(hintCreditMultiplierForMaxTier('none'), 1);
  assert.equal(hintCreditMultiplierForMaxTier('nudge'), 0.5);
  assert.equal(hintCreditMultiplierForMaxTier('targeted'), 0.25);
  assert.equal(hintCreditMultiplierForMaxTier('worked-example'), 0.25);
  assert.equal(hintCreditMultiplierForMaxTier('solution'), 0);
});

test('Review queue caps calmly at 15 items after a long break', () => {
  const concepts: Record<string, ReturnType<typeof getOrInitConcept>> = {};
  for (let i = 0; i < 25; i++) {
    concepts[`c-${i}`] = {
      ...getOrInitConcept({}, `c-${i}`),
      state: 'practising',
      nextReviewDate: '2026-11-01',
    };
  }
  const due = getDueReviewQueue(concepts, '2026-12-29');
  assert.equal(due.length, MAX_DAILY_REVIEW_QUEUE);
});

test('Mid-day daily goal edit defers until tomorrow', () => {
  const prefs = createEmptyPreferences();
  const updated = updateDailyGoal(prefs, 5, 4, '2026-12-29');
  assert.equal(updated.dailyGoalMinutes, 10);
  assert.equal(updated.pendingDailyGoalMinutes, 5);
  assert.equal(updated.pendingGoalEffectiveDate, '2026-12-30');
});

test('Opt-in streak grants 1 automatic grace day per week', () => {
  const prefs = {
    ...createEmptyPreferences(),
    streakEnabled: true,
    streakDays: 3,
    lastGoalMetDate: '2026-12-27',
    graceDayUsedWeek: null,
  };
  // Missed 2026-12-28 (1 day gap), met 2026-12-29
  const afterGrace = evaluateStreakOnGoalMet(prefs, '2026-12-29');
  assert.equal(afterGrace.streakDays, 4);
  assert.ok(afterGrace.graceDayUsedWeek);
});

test('XP ledger stays idempotent when offline events re-sync', () => {
  const entry = {
    eventId: 'evt-1',
    source: 'lesson',
    label: 'Lesson 1 Write step',
    amount: 20,
    creditMultiplier: 1,
    createdAt: '2026-12-29T10:00:00Z',
  };
  const first = appendIdempotentXp([], entry);
  const second = appendIdempotentXp(first, entry);
  assert.equal(second.length, 1);
});

test('Every Unit 1 concept has a unique specialized mini-game', async () => {
  const { CONCEPTS } = await import('../data/curriculum.ts');
  const { CONCEPT_GAMES } = await import('../data/conceptGames.ts');
  const gameIds = new Set(CONCEPT_GAMES.map((g) => g.gameId));
  assert.equal(gameIds.size, CONCEPT_GAMES.length);
  for (const concept of CONCEPTS) {
    assert.ok(
      CONCEPT_GAMES.some((g) => g.conceptId === concept.id),
      `Missing specialized game for concept ${concept.id}`,
    );
  }
});

test('Safe arithmetic evaluator respects precedence, parentheses, and rejects bad syntax', async () => {
  const { evaluateSafeArithmetic } = await import('../data/conceptGames.ts');
  assert.equal(evaluateSafeArithmetic(['tea', '*', '2', '+', 'cake'], { tea: 3, cake: 5 }).value, 11);
  assert.equal(evaluateSafeArithmetic(['(', 'pen', '+', 'pad', ')', '*', '2'], { pen: 2, pad: 7 }).value, 18);
  assert.equal(evaluateSafeArithmetic(['tea', '+'], { tea: 3 }).value, null);
  assert.ok(evaluateSafeArithmetic(['(', 'tea'], { tea: 3 }).error);
});

test('Unit 2 Python preview handles lists, dicts, string tools, and Cafe Order Summary M1–M3', async () => {
  const listRes = runPythonPreview('items = ["tea", "bun"]\nitems.append("pie")\nprint(items[0], items[-1], len(items))');
  assert.ok('stdout' in listRes);
  assert.equal(listRes.stdout, 'tea pie 3');

  const keyErr = runPythonPreview('menu = {"tea": 3}\nprint(menu["coffee"])');
  assert.ok('syntaxError' in keyErr);
  assert.match(keyErr.syntaxError.plainMessage, /KeyError|key|menu/i);

  const dictGet = runPythonPreview('menu = {"tea": 3}\nprint(menu.get("coffee", 0))');
  assert.ok('stdout' in dictGet);
  assert.equal(dictGet.stdout, '0');

  const strTools = runPythonPreview('raw = "  TeA  "\nprint(raw.strip().lower())');
  assert.ok('stdout' in strTools);
  assert.equal(strTools.stdout, 'tea');

  const { PROJECTS } = await import('../data/curriculum.ts');
  const cafe = PROJECTS.find((p) => p.id === 'cafe-order-summary');
  assert.ok(cafe, 'Missing cafe-order-summary project');
  for (const m of cafe.milestones) {
    const tests = [...m.visibleTests, ...m.hiddenTests];
    const exec = await previewExecutionAdapter.run('python', m.solutionCode, tests);
    assert.equal(exec.kind, 'ok', `Milestone ${m.id} solution failed: ${JSON.stringify(exec)}`);
    assert.equal(exec.testResults.every((t) => t.passed), true);
  }
});

test('Bridge Converter rounds match real Python semantics (rounds 2 & 4 fixed)', async () => {
  const { BRIDGE_ROUNDS } = await import('../components/games/gameEngine.ts');
  const gates = ['raw', 'int', 'str'] as const;

  // Round 2: mixing raw and str on string inputs must produce glued text, NOT TypeError
  const r2 = BRIDGE_ROUNDS[1];
  const mixRawStr = r2.simulate('raw', 'str');
  assert.equal(mixRawStr.err, undefined);
  assert.match(mixRawStr.out, /56/);
  assert.equal(r2.simulate('str', 'raw').err, undefined);
  assert.equal(r2.simulate('int', 'raw').err, true);
  assert.equal(r2.simulate('int', 'int').ok, true);

  // Round 4: both raw and str are accepted and produce "Hi, Ada"
  const r4 = BRIDGE_ROUNDS[3];
  for (const g of gates) {
    const res = r4.simulate(g);
    const accepted = r4.acceptedGate1.includes(g);
    assert.equal(res.ok, accepted, `Round 4 gate ${g} mismatch`);
  }
  assert.equal(r4.acceptedGate1.includes('raw'), true);
  assert.equal(r4.acceptedGate1.includes('str'), true);
  assert.equal(r4.acceptedGate1.includes('int'), false);
});

test('Game helpers compute honest stars, multipliers, and shuffle all items', async () => {
  const { calculateGameStars, gameCreditMultiplier, shuffleWithSeed } = await import(
    '../components/games/gameEngine.ts'
  );
  assert.equal(calculateGameStars(0), 3);
  assert.equal(calculateGameStars(1), 2);
  assert.equal(calculateGameStars(2), 2);
  assert.equal(calculateGameStars(3), 1);

  assert.equal(gameCreditMultiplier(0), 1);
  assert.equal(gameCreditMultiplier(1), 0.5);
  assert.equal(gameCreditMultiplier(4), 0.25);

  const items = ['a', 'b', 'c', 'd'];
  const s1 = shuffleWithSeed(items, 'seed-1');
  const s2 = shuffleWithSeed(items, 'seed-1');
  assert.deepEqual(s1, s2);
  assert.deepEqual([...s1].sort(), items);
});

test('Concept games never inflate producePasses or promote a concept to mastered', () => {
  const day1 = new Date('2026-12-01T10:00:00Z');
  const day2 = new Date('2026-12-03T10:00:00Z');

  let rec = getOrInitConcept({}, 'functions');
  rec = applyExerciseOutcome(rec, { mode: 'write', passed: true, hintMultiplier: 1, fromGame: true, now: day1 });
  rec = applyExerciseOutcome(rec, { mode: 'debug', passed: true, hintMultiplier: 1, fromGame: true, now: day2 });

  assert.equal(rec.producePasses, 0);
  assert.equal(rec.unassistedBugFixes, 0);
  assert.notEqual(rec.state, 'mastered');
});

test('Python preview gives clear hint when int(input()) is called after input was already consumed', () => {
  const code = 'raw = input()\nnum = int(raw)\nnum = int(input("enter a number"))\nprint(num * 2)';
  const res = runPythonPreview(code, '7');
  assert.ok('syntaxError' in res);
  assert.equal(res.syntaxError.line, 3);
  assert.match(res.syntaxError.plainMessage, /already read the test input/i);
});

test('Unit 1 curriculum depth, outcomes, game links, and milestone recommendations are complete', async () => {
  const { LESSONS, PROJECTS, UNITS } = await import('../data/curriculum.ts');
  const { getConceptGame } = await import('../data/conceptGames.ts');

  const unit1 = UNITS.find((u) => u.id === 'py-unit-1');
  assert.ok(unit1, 'Missing py-unit-1');
  assert.ok(
    unit1.outcomes.some((o) => /function/i.test(o)),
    'Unit 1 outcomes should mention functions',
  );
  assert.ok(
    /game/i.test(unit1.estimatedMinutesRange),
    'Unit 1 time estimate should separate core lesson time from optional game time',
  );

  const unit1Lessons = LESSONS.filter((l) => l.unitId === 'py-unit-1');
  assert.equal(unit1Lessons.length, 6);
  const lessonIds = new Set(unit1Lessons.map((l) => l.id));

  for (const lesson of unit1Lessons) {
    assert.ok(
      lesson.steps.length >= 3,
      `Lesson ${lesson.id} should have at least 3 steps, found ${lesson.steps.length}`,
    );
    const hasGame = lesson.conceptIds.some((cid) => Boolean(getConceptGame(cid)));
    assert.ok(hasGame, `Lesson ${lesson.id} has no matching concept mini-game`);
  }

  const guessProject = PROJECTS.find((p) => p.id === 'number-guessing-game');
  assert.ok(guessProject, 'Missing number-guessing-game');
  for (const m of guessProject.milestones) {
    assert.ok(m.recommendedLessonId, `Milestone ${m.id} missing recommendedLessonId`);
    assert.ok(
      lessonIds.has(m.recommendedLessonId),
      `Milestone ${m.id} references unknown lesson ${m.recommendedLessonId}`,
    );
  }

  const helperProject = PROJECTS.find((p) => p.id === 'helper-functions-lab');
  assert.ok(helperProject, 'Missing helper-functions-lab');
  assert.equal(helperProject.prerequisiteLessonId, 'py-u1-l6');
});

test('All Unit 1 lesson and project solutions pass real Python execution', async () => {
  const { LESSONS, PROJECTS } = await import('../data/curriculum.ts');
  const { executeCodeInSandbox } = await import('../../server/codeRunner.ts');

  const unit1Lessons = LESSONS.filter((l) => l.unitId === 'py-unit-1');
  for (const lesson of unit1Lessons) {
    for (const step of lesson.steps) {
      if (!step.solutionCode || !step.tests || step.tests.length === 0) continue;
      const res = await executeCodeInSandbox({
        language: 'python',
        code: step.solutionCode,
        tests: step.tests,
      });
      assert.equal(
        res.kind,
        'ok',
        `Lesson ${lesson.id} step ${step.id} solution failed: ${JSON.stringify(res)}`,
      );
      assert.equal(
        res.testResults.every((t) => t.passed),
        true,
        `Lesson ${lesson.id} step ${step.id} test failed: ${JSON.stringify(res.testResults)}`,
      );
    }
  }

  for (const project of PROJECTS) {
    for (const milestone of project.milestones) {
      const tests = [...milestone.visibleTests, ...milestone.hiddenTests];
      const res = await executeCodeInSandbox({
        language: 'python',
        code: milestone.solutionCode,
        tests,
      });
      assert.equal(
        res.kind,
        'ok',
        `Project ${project.id} milestone ${milestone.id} solution failed: ${JSON.stringify(res)}`,
      );
      assert.equal(
        res.testResults.every((t) => t.passed),
        true,
        `Project ${project.id} milestone ${milestone.id} test failed: ${JSON.stringify(res.testResults)}`,
      );
    }
  }
});

test('Preview and live Python agree on int("7.9"), truthiness of []/{}, EOFError, and loop limits', async () => {
  const { executeCodeInSandbox } = await import('../../server/codeRunner.ts');

  const errorCases: { label: string; code: string; stdin?: string }[] = [
    { label: 'int("7.9") raises ValueError', code: 'print(int("7.9"))' },
    { label: 'input() with no stdin raises EOFError', code: 'x = input()\nprint(x)' },
    { label: 'input() past EOF raises EOFError', code: 'a = input()\nb = input()\nprint(a, b)', stdin: 'only-one' },
  ];

  for (const tc of errorCases) {
    const live = await executeCodeInSandbox({ language: 'python', code: tc.code, stdin: tc.stdin });
    const prev = runPythonPreview(tc.code, tc.stdin ?? '');
    assert.equal(live.kind, 'syntax-error', `Live Python should error on: ${tc.label}`);
    assert.ok('syntaxError' in prev, `Preview Python should error on: ${tc.label}`);
  }

  const outputCases: { label: string; code: string; expected: string }[] = [
    { label: 'empty list is falsy', code: 'if []:\n    print("truthy")\nelse:\n    print("falsy")', expected: 'falsy' },
    { label: 'empty dict is falsy', code: 'if {}:\n    print("truthy")\nelse:\n    print("falsy")', expected: 'falsy' },
    { label: 'non-empty list is truthy', code: 'if [1]:\n    print("truthy")\nelse:\n    print("falsy")', expected: 'truthy' },
    { label: 'non-empty dict is truthy', code: 'if {"a": 1}:\n    print("truthy")\nelse:\n    print("falsy")', expected: 'truthy' },
    { label: 'int(7.9) truncates float', code: 'print(int(7.9))', expected: '7' },
  ];

  for (const tc of outputCases) {
    const live = await executeCodeInSandbox({ language: 'python', code: tc.code });
    const prev = runPythonPreview(tc.code);
    assert.equal(live.kind, 'ok', `Live Python failed: ${tc.label}`);
    assert.ok('stdout' in prev, `Preview Python failed: ${tc.label}`);
    assert.equal(live.stdout.trim(), tc.expected, `Live mismatch on: ${tc.label}`);
    assert.equal(prev.stdout.trim(), tc.expected, `Preview mismatch on: ${tc.label}`);
  }

  // Preview for-range and for-iterable must throw on guard exceed instead of silently breaking
  const bigForRange = runPythonPreview('total = 0\nfor i in range(600):\n    total = total + 1\nprint(total)');
  assert.ok('syntaxError' in bigForRange, 'for range() exceeding guard must error, not silently break');
  assert.match(bigForRange.syntaxError.rawError, /loop guard exceeded/i);

  const bigForIter = runPythonPreview('items = "a" * 600\nfor ch in items:\n    x = ch');
  assert.ok('syntaxError' in bigForIter, 'string repeat exceeding preview limit must error, not silently clamp');

  const bigNestedIter = runPythonPreview('items = "a" * 30\nfor a in items:\n    for b in items:\n        x = a');
  assert.ok('syntaxError' in bigNestedIter, 'for iterable exceeding loop guard must error, not silently break');
  assert.match(bigNestedIter.syntaxError.rawError, /loop guard exceeded/i);
});

test('Number Guessing Game M1 hidden test enforces that secret == 7 exists', async () => {
  const { PROJECTS } = await import('../data/curriculum.ts');
  const { executeCodeInSandbox } = await import('../../server/codeRunner.ts');

  const guess = PROJECTS.find((p) => p.id === 'number-guessing-game');
  assert.ok(guess);
  const m1 = guess.milestones.find((m) => m.id === 'm1');
  assert.ok(m1);
  const tests = [...m1.visibleTests, ...m1.hiddenTests];

  // Missing secret MUST fail on BOTH live and preview
  const cheatCode = 'print("Guess a number:")';
  const liveCheat = await executeCodeInSandbox({ language: 'python', code: cheatCode, tests });
  const prevCheat = await previewExecutionAdapter.run('python', cheatCode, tests);
  assert.equal(liveCheat.kind, 'logic-mismatch');
  assert.equal(prevCheat.kind, 'logic-mismatch');

  // Commented-out secret MUST fail
  const commentCode = '# secret = 7\nprint("Guess a number:")';
  const liveComment = await executeCodeInSandbox({ language: 'python', code: commentCode, tests });
  assert.equal(liveComment.kind, 'logic-mismatch');

  // Wrong secret value MUST fail
  const wrongValCode = 'secret = 9\nprint("Guess a number:")';
  const liveWrong = await executeCodeInSandbox({ language: 'python', code: wrongValCode, tests });
  assert.equal(liveWrong.kind, 'logic-mismatch');

  // Computed secret == 7 MUST pass
  const goodCode = 'secret = 3 + 4\nprint("Guess a number:")';
  const liveGood = await executeCodeInSandbox({ language: 'python', code: goodCode, tests });
  const prevGood = await previewExecutionAdapter.run('python', goodCode, tests);
  assert.equal(liveGood.kind, 'ok');
  assert.equal(prevGood.kind, 'ok');
});

test('sandboxExecutionAdapter refuses to grade exercises offline with JS preview', async () => {
  const { sandboxExecutionAdapter } = await import('./executionAdapter.ts');
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  try {
    const graded = await sandboxExecutionAdapter.run('python', 'print("hello")', [
      { id: 't1', label: 'Exact hello', expected: 'hello' },
    ]);
    assert.equal(graded.kind, 'system-error');
    assert.equal(graded.mode, 'sandbox');

    const freeRun = await sandboxExecutionAdapter.run('python', 'print("hello")');
    assert.equal(freeRun.kind, 'ok');
    assert.equal(freeRun.mode, 'preview');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('No write exercise or project milestone asks learners to read input() when starterCode already calls input()', async () => {
  const { LESSONS, PROJECTS } = await import('../data/curriculum.ts');

  const hasUncommentedInputCall = (code: string): boolean => {
    const lines = code.split(/\r?\n/);
    return lines.some((rawLine) => {
      const stripped = rawLine.trim();
      if (!stripped || stripped.startsWith('#')) return false;
      // Strip inline comment outside basic quotes
      const noComment = rawLine.replace(/(["'])(?:\\.|(?!\1).)*\1|#.*$/g, (m) =>
        m.startsWith('#') ? '' : '""',
      );
      return /\binput\s*\(/.test(noComment);
    });
  };

  const asksToReadInput = (prompt: string): boolean => {
    if (/already\s+(read|reads|loaded|holds)/i.test(prompt)) return false;
    return /\bread\b[^.]*\binput\s*\(/i.test(prompt) || /^read\b/i.test(prompt.trim());
  };

  for (const lesson of LESSONS) {
    for (const step of lesson.steps) {
      if (step.mode !== 'write' || !step.starterCode) continue;
      if (asksToReadInput(step.prompt)) {
        assert.equal(
          hasUncommentedInputCall(step.starterCode),
          false,
          `Lesson ${lesson.id} step ${step.id} asks learner to read input() while starterCode already calls input() uncommented:\n${step.starterCode}`,
        );
      }
    }
  }

  for (const project of PROJECTS) {
    for (const milestone of project.milestones) {
      if (!milestone.starterCode) continue;
      if (asksToReadInput(milestone.prompt)) {
        assert.equal(
          hasUncommentedInputCall(milestone.starterCode),
          false,
          `Project ${project.id} milestone ${milestone.id} asks learner to read input() while starterCode already calls input() uncommented:\n${milestone.starterCode}`,
        );
      }
    }
  }
});

test('l3-write-str comments out starter input() lines and accepts both starter and from-scratch solutions', async () => {
  const { LESSONS } = await import('../data/curriculum.ts');
  const { executeCodeInSandbox } = await import('../../server/codeRunner.ts');

  const l3 = LESSONS.find((l) => l.id === 'py-u1-l3');
  assert.ok(l3, 'Missing py-u1-l3');
  const step = l3.steps.find((s) => s.id === 'l3-write-str');
  assert.ok(step, 'Missing l3-write-str');
  assert.ok(step.starterCode?.includes('#level = int(input())'));
  assert.ok(step.starterCode?.includes('#next_level = level + 1'));

  const tests = step.tests ?? [];
  assert.ok(tests.length >= 2);

  // Untouched starter code prints nothing -> actual must be '' (NOT '(no output)')
  const untouchedPreview = await previewExecutionAdapter.run('python', step.starterCode!, tests);
  assert.equal(untouchedPreview.kind, 'logic-mismatch');
  assert.ok(untouchedPreview.testResults && untouchedPreview.testResults.length > 0);
  assert.equal(untouchedPreview.testResults[0].actual, '');

  const untouchedLive = await executeCodeInSandbox({
    language: 'python',
    code: step.starterCode!,
    tests,
  });
  assert.equal(untouchedLive.kind, 'logic-mismatch');
  assert.ok(untouchedLive.testResults && untouchedLive.testResults.length > 0);
  assert.equal(untouchedLive.testResults[0].actual, '');

  // From-scratch solution must pass real Python
  const scratchCode = 'n = int(input())\nprint("Next: " + str(n + 1))';
  const scratchLive = await executeCodeInSandbox({
    language: 'python',
    code: scratchCode,
    tests,
  });
  assert.equal(scratchLive.kind, 'ok');
  assert.equal(scratchLive.testResults.every((t) => t.passed), true);
});
