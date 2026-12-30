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

test('Output comparison ignores capitalization (hello/HELLO, total: 6/Total: 6)', async () => {
  const res1 = await previewExecutionAdapter.run('python', 'total = 6\nprint("total:", total)', [
    { id: 'c1', label: 'Prints Total: 6', expected: 'Total: 6' },
  ]);
  assert.equal(res1.kind, 'ok');

  const res2 = await previewExecutionAdapter.run('python', 'print("HELLO")', [
    { id: 'c2', label: 'Prints hello', expected: 'hello' },
  ]);
  assert.equal(res2.kind, 'ok');

  const res3 = await previewExecutionAdapter.run('python', 'print("hello")', [
    { id: 'c3', label: 'Prints HELLO', expected: 'HELLO' },
  ]);
  assert.equal(res3.kind, 'ok');

  const resWrong = await previewExecutionAdapter.run('python', 'print("goodbye")', [
    { id: 'c4', label: 'Prints hello', expected: 'hello' },
  ]);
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

