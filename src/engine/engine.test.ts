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
