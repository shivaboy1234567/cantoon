import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RETURNING_BREAK_MS,
  TOUR_VERSION,
  computeNextMove,
  createEmptyJourneyState,
  formatLastActivityLabel,
  getTourSteps,
  isReturningAfterBreak,
  normalizeJourneyState,
  shouldAutoShowTour,
} from './trailGuide.ts';
import { createEmptySnapshot } from './mastery.ts';
import { LESSONS, PROJECTS } from '../data/curriculum.ts';

test('isReturningAfterBreak triggers strictly at 48+ hours', () => {
  const now = Date.parse('2026-12-31T12:00:00.000Z');
  const fortySevenHoursAgo = new Date(now - (RETURNING_BREAK_MS - 60_000)).toISOString();
  const fortyEightHoursAgo = new Date(now - RETURNING_BREAK_MS).toISOString();
  const threeDaysAgo = new Date(now - 72 * 60 * 60 * 1000).toISOString();

  assert.equal(isReturningAfterBreak(undefined, now), false);
  assert.equal(isReturningAfterBreak('not-a-date', now), false);
  assert.equal(isReturningAfterBreak(fortySevenHoursAgo, now), false);
  assert.equal(isReturningAfterBreak(fortyEightHoursAgo, now), true);
  assert.equal(isReturningAfterBreak(threeDaysAgo, now), true);
});

test('shouldAutoShowTour respects completion, dismissal, and version bumps', () => {
  const fresh = createEmptyJourneyState('2026-12-31T12:00:00.000Z');
  assert.equal(shouldAutoShowTour(fresh, 'projects'), true);

  const completed = { ...fresh, completedTours: ['projects'] };
  assert.equal(shouldAutoShowTour(completed, 'projects'), false);
  assert.equal(shouldAutoShowTour(completed, 'home'), true);

  const dismissed = { ...fresh, dismissedTours: ['learn'] };
  assert.equal(shouldAutoShowTour(dismissed, 'learn'), false);

  const staleVersion = normalizeJourneyState({
    ...completed,
    tourVersion: TOUR_VERSION - 1,
  });
  assert.equal(shouldAutoShowTour(staleVersion, 'projects'), true);
});

test('computeNextMove priority 1: unfinished lesson wins over project & reviews', () => {
  const snap = createEmptySnapshot();
  snap.lessons['py-u1-l2'] = {
    lessonId: 'py-u1-l2',
    completed: false,
    currentStepIndex: 2,
    completedAt: null,
  };
  snap.projects['number-guessing-game:m1'] = {
    projectId: 'number-guessing-game',
    milestoneId: 'm1',
    visiblePassed: false,
    hiddenPassed: false,
    selfMarkedExplored: false,
    savedCode: 'secret = 7\nprint("Guess a number:")',
    verifiedAt: null,
  };

  const move = computeNextMove(snap, 4);
  assert.equal(move.kind, 'resume-lesson');
  assert.deepEqual(move.route, { view: 'lesson', lessonId: 'py-u1-l2', returnTab: 'home' });
});

test('computeNextMove priority 2: in-progress project beats verified next milestone and reviews', () => {
  const snap = createEmptySnapshot();
  snap.projects['number-guessing-game:m1'] = {
    projectId: 'number-guessing-game',
    milestoneId: 'm1',
    visiblePassed: true,
    hiddenPassed: false,
    selfMarkedExplored: false,
    savedCode: 'print("Guess a number:")',
    verifiedAt: null,
  };

  const move = computeNextMove(snap, 3);
  assert.equal(move.kind, 'resume-project');
  assert.equal(move.ctaLabel, 'Resume M1');
});

test('computeNextMove priority 3: verified previous milestone opens next milestone', () => {
  const snap = createEmptySnapshot();
  snap.projects['number-guessing-game:m1'] = {
    projectId: 'number-guessing-game',
    milestoneId: 'm1',
    visiblePassed: true,
    hiddenPassed: true,
    selfMarkedExplored: false,
    savedCode: 'secret = 7\nprint("Guess a number:")',
    verifiedAt: '2026-12-30T10:00:00.000Z',
  };

  const move = computeNextMove(snap, 2);
  assert.equal(move.kind, 'next-milestone');
  assert.equal(move.ctaLabel, 'Open M2');
});

test('computeNextMove priority 4: due reviews when no active lesson or project', () => {
  const snap = createEmptySnapshot();
  const move = computeNextMove(snap, 3);
  assert.equal(move.kind, 'quick-review');
  assert.equal(move.route.view, 'practice-session');
});

test('computeNextMove priority 5: incomplete core lesson for brand new learner', () => {
  const snap = createEmptySnapshot();
  const move = computeNextMove(snap, 0);
  assert.equal(move.kind, 'recommended-lesson');
  assert.equal(move.ctaLabel, 'Start Lesson 1');
});

test('computeNextMove priority 6: suitable project when all lessons complete', () => {
  const snap = createEmptySnapshot();
  for (const lesson of LESSONS) {
    snap.lessons[lesson.id] = {
      lessonId: lesson.id,
      completed: true,
      currentStepIndex: lesson.steps.length - 1,
      completedAt: '2026-12-30T10:00:00.000Z',
    };
  }

  const move = computeNextMove(snap, 0);
  assert.equal(move.kind, 'suitable-project');
  assert.equal(move.route.view, 'app');
  if (move.route.view === 'app') {
    assert.equal(move.route.tab, 'projects');
  }
});

test('computeNextMove priority 7: explore concept game when everything caught up', () => {
  const snap = createEmptySnapshot();
  for (const lesson of LESSONS) {
    snap.lessons[lesson.id] = {
      lessonId: lesson.id,
      completed: true,
      currentStepIndex: lesson.steps.length - 1,
      completedAt: '2026-12-30T10:00:00.000Z',
    };
  }
  for (const proj of PROJECTS) {
    for (const m of proj.milestones) {
      snap.projects[`${proj.id}:${m.id}`] = {
        projectId: proj.id,
        milestoneId: m.id,
        visiblePassed: true,
        hiddenPassed: true,
        selfMarkedExplored: false,
        savedCode: m.solutionCode,
        verifiedAt: '2026-12-30T10:00:00.000Z',
      };
    }
  }

  const move = computeNextMove(snap, 0);
  assert.equal(move.kind, 'explore-game');
});

test('getTourSteps gives 5 honest steps for Projects and 3 for other sections', () => {
  const projectSteps = getTourSteps('projects', {
    recommendedProjectTitle: 'Number Guessing Game',
    recommendedMilestoneLabel: 'M1',
  });
  assert.equal(projectSteps.length, 5);
  assert.equal(projectSteps[0].requiresProjectOverview, true);
  assert.equal(projectSteps[1].requiresProjectOpen, true);
  assert.ok(!projectSteps.some((s) => /locked/i.test(s.body)));

  for (const tab of ['home', 'learn', 'practice', 'profile'] as const) {
    assert.equal(getTourSteps(tab).length, 3);
  }
});

test('formatLastActivityLabel produces clean human-readable fallback', () => {
  const snap = createEmptySnapshot();
  assert.equal(formatLastActivityLabel(snap), 'Getting started in Python Unit 1');

  snap.lessons['py-u1-l1'] = {
    lessonId: 'py-u1-l1',
    completed: false,
    currentStepIndex: 3,
    completedAt: null,
  };
  assert.ok(formatLastActivityLabel(snap).startsWith('Lesson 1'));
});
