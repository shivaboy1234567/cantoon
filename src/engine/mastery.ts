import type {
  BadgeStatus,
  ConceptProgressRecord,
  ExerciseMode,
  LearnerPreferences,
  LearnerStateSnapshot,
  MasteryState,
} from '../types/cantoon.ts';
import { CONCEPTS, PROJECTS } from '../data/curriculum.ts';
import { createEmptyJourneyState } from './trailGuide.ts';

export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 16] as const;
export const MAX_DAILY_REVIEW_QUEUE = 15;
export const MASTERED_SEPARATION_MS = 24 * 60 * 60 * 1000;

export function todayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayIsoDate(dt);
}

export function isoWeekKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createEmptyPreferences(): LearnerPreferences {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    onboardingCompleted: false,
    selectedGoal: 'scratch',
    experiencePrior: 'brand-new',
    activeTrackId: 'python-beginner',
    dailyGoalMinutes: 10,
    pendingDailyGoalMinutes: null,
    pendingGoalEffectiveDate: null,
    streakEnabled: false,
    streakDays: 0,
    graceDayUsedWeek: null,
    lastGoalMetDate: null,
    editorFontSize: 14,
    editorTabSize: 4,
    editorLineNumbers: true,
    editorDarkWell: false,
    reduceMotion: Boolean(prefersReducedMotion),
    soundEnabled: false,
  };
}

export function createEmptySnapshot(): LearnerStateSnapshot {
  return {
    preferences: createEmptyPreferences(),
    concepts: {},
    lessons: {},
    xpLedger: [],
    dailyMinutes: {},
    projects: {},
    events: [],
    unitSkips: {},
    journey: createEmptyJourneyState(),
  };
}

export function applyPendingDailyGoal(prefs: LearnerPreferences, today: string): LearnerPreferences {
  if (
    prefs.pendingDailyGoalMinutes !== null &&
    prefs.pendingGoalEffectiveDate &&
    today >= prefs.pendingGoalEffectiveDate
  ) {
    return {
      ...prefs,
      dailyGoalMinutes: prefs.pendingDailyGoalMinutes,
      pendingDailyGoalMinutes: null,
      pendingGoalEffectiveDate: null,
    };
  }
  return prefs;
}

/**
 * Editing daily goal mid-day applies tomorrow so goals & streaks can't be gamed.
 */
export function updateDailyGoal(
  prefs: LearnerPreferences,
  newMinutes: 5 | 10 | 15 | 20,
  todayMinutesPracticed: number,
  today: string,
): LearnerPreferences {
  if (newMinutes === prefs.dailyGoalMinutes && prefs.pendingDailyGoalMinutes === null) {
    return prefs;
  }
  if (todayMinutesPracticed <= 0) {
    return {
      ...prefs,
      dailyGoalMinutes: newMinutes,
      pendingDailyGoalMinutes: null,
      pendingGoalEffectiveDate: null,
    };
  }
  return {
    ...prefs,
    pendingDailyGoalMinutes: newMinutes,
    pendingGoalEffectiveDate: addDaysIsoDate(today, 1),
  };
}

export function getOrInitConcept(
  concepts: Record<string, ConceptProgressRecord>,
  conceptId: string,
): ConceptProgressRecord {
  return (
    concepts[conceptId] ?? {
      conceptId,
      state: 'not-started',
      predictPasses: 0,
      arrangePasses: 0,
      modifyPasses: 0,
      producePasses: 0,
      firstProducePassAt: null,
      lastProducePassAt: null,
      consecutiveMisses: 0,
      totalAttempts: 0,
      unassistedBugFixes: 0,
      reviewIntervalIndex: 0,
      nextReviewDate: null,
      recommendedReview: false,
    }
  );
}

export function hintCreditMultiplierForMaxTier(
  maxTier: 'none' | 'nudge' | 'targeted' | 'worked-example' | 'solution',
): 1 | 0.5 | 0.25 | 0 {
  switch (maxTier) {
    case 'none':
      return 1;
    case 'nudge':
      return 0.5;
    case 'targeted':
      return 0.25;
    case 'worked-example':
      return 0.25;
    case 'solution':
      return 0;
  }
}

export function computeMasteryState(record: ConceptProgressRecord): MasteryState {
  const hasAnyPass =
    record.predictPasses > 0 ||
    record.arrangePasses > 0 ||
    record.modifyPasses > 0 ||
    record.producePasses > 0;

  if (!hasAnyPass) return 'not-started';

  const modeCount =
    (record.predictPasses > 0 ? 1 : 0) +
    (record.arrangePasses > 0 ? 1 : 0) +
    (record.modifyPasses > 0 ? 1 : 0) +
    (record.producePasses > 0 ? 1 : 0);

  // Mastered requires 2 unassisted produce passes separated by >= 24h
  if (
    record.producePasses >= 2 &&
    record.firstProducePassAt &&
    record.lastProducePassAt
  ) {
    const delta =
      new Date(record.lastProducePassAt).getTime() -
      new Date(record.firstProducePassAt).getTime();
    if (delta >= MASTERED_SEPARATION_MS) {
      return 'mastered';
    }
  }

  // Predict alone can only reach Getting comfortable
  if (record.predictPasses > 0 && modeCount === 1) {
    return 'getting-comfortable';
  }

  // Practising requires either produce pass or 2+ distinct modes
  if (record.producePasses >= 1 || modeCount >= 2 || record.arrangePasses > 0 && record.modifyPasses > 0) {
    return 'practising';
  }

  return 'getting-comfortable';
}

export function applyExerciseOutcome(
  current: ConceptProgressRecord,
  opts: {
    mode: ExerciseMode;
    passed: boolean;
    hintMultiplier: 1 | 0.5 | 0.25 | 0;
    fromGame?: boolean;
    now?: Date;
  },
): ConceptProgressRecord {
  const now = opts.now ?? new Date();
  const today = todayIsoDate(now);
  const next: ConceptProgressRecord = {
    ...current,
    totalAttempts: current.totalAttempts + 1,
  };

  if (!opts.passed) {
    next.consecutiveMisses = current.consecutiveMisses + 1;
    // Schedule quick review tomorrow if struggling
    next.nextReviewDate = addDaysIsoDate(today, 1);
    next.reviewIntervalIndex = 0;
    return next;
  }

  next.consecutiveMisses = 0;
  next.recommendedReview = false;

  // Solution revealed gives 0 mastery credit and auto-schedules review tomorrow
  if (opts.hintMultiplier === 0) {
    next.nextReviewDate = addDaysIsoDate(today, 1);
    next.reviewIntervalIndex = 0;
    return next;
  }

  if (opts.fromGame) {
    // Concept mini-games reinforce understanding but can never substitute for typed code
    // or promote a concept to "mastered" on their own.
    if (opts.hintMultiplier === 1) {
      next.predictPasses += 1;
    } else if (next.predictPasses === 0 && next.arrangePasses === 0 && next.modifyPasses === 0 && next.producePasses === 0) {
      next.predictPasses += 1;
    }
    const intervalIdx = Math.min(next.reviewIntervalIndex, REVIEW_INTERVALS_DAYS.length - 1);
    next.nextReviewDate = addDaysIsoDate(today, REVIEW_INTERVALS_DAYS[intervalIdx]);
    next.reviewIntervalIndex = Math.min(intervalIdx + 1, REVIEW_INTERVALS_DAYS.length - 1);
    // Preserve existing mastered status if already earned via real typed code,
    // otherwise cap at getting-comfortable/practising via computeMasteryState.
    const computed = computeMasteryState(next);
    next.state = current.state === 'mastered' ? 'mastered' : computed === 'mastered' ? 'practising' : computed;
    return next;
  }

  const isUnassisted = opts.hintMultiplier === 1;
  if (opts.mode === 'predict') next.predictPasses += 1;
  if (opts.mode === 'arrange') next.arrangePasses += 1;
  if (opts.mode === 'modify') next.modifyPasses += 1;
  if (opts.mode === 'write' || opts.mode === 'debug') {
    if (isUnassisted) {
      next.producePasses += 1;
      if (!next.firstProducePassAt) next.firstProducePassAt = now.toISOString();
      next.lastProducePassAt = now.toISOString();
      if (opts.mode === 'debug') {
        next.unassistedBugFixes += 1;
      }
    } else {
      next.modifyPasses += 1;
    }
  }

  const intervalIdx = Math.min(next.reviewIntervalIndex, REVIEW_INTERVALS_DAYS.length - 1);
  next.nextReviewDate = addDaysIsoDate(today, REVIEW_INTERVALS_DAYS[intervalIdx]);
  next.reviewIntervalIndex = Math.min(intervalIdx + 1, REVIEW_INTERVALS_DAYS.length - 1);
  next.state = computeMasteryState(next);

  return next;
}

export function getDueReviewQueue(
  concepts: Record<string, ConceptProgressRecord>,
  today: string = todayIsoDate(),
): ConceptProgressRecord[] {
  const due = Object.values(concepts).filter(
    (c) => c.nextReviewDate !== null && c.nextReviewDate <= today,
  );
  // Prioritize recommendedReview, then getting-comfortable, then earliest due date
  due.sort((a, b) => {
    if (a.recommendedReview !== b.recommendedReview) return a.recommendedReview ? -1 : 1;
    if (a.state === 'getting-comfortable' && b.state !== 'getting-comfortable') return -1;
    if (b.state === 'getting-comfortable' && a.state !== 'getting-comfortable') return 1;
    return (a.nextReviewDate ?? '').localeCompare(b.nextReviewDate ?? '');
  });
  return due.slice(0, MAX_DAILY_REVIEW_QUEUE);
}

/**
 * Updates streak only when opted in; grants 1 automatic grace day per ISO week.
 */
export function evaluateStreakOnGoalMet(
  prefs: LearnerPreferences,
  today: string,
): LearnerPreferences {
  if (!prefs.streakEnabled) return prefs;
  if (prefs.lastGoalMetDate === today) return prefs;

  const yesterday = addDaysIsoDate(today, -1);
  const twoDaysAgo = addDaysIsoDate(today, -2);
  const week = isoWeekKey(today);

  if (!prefs.lastGoalMetDate) {
    return { ...prefs, streakDays: 1, lastGoalMetDate: today };
  }
  if (prefs.lastGoalMetDate === yesterday) {
    return { ...prefs, streakDays: prefs.streakDays + 1, lastGoalMetDate: today };
  }
  if (prefs.lastGoalMetDate === twoDaysAgo && prefs.graceDayUsedWeek !== week) {
    return {
      ...prefs,
      streakDays: prefs.streakDays + 1,
      graceDayUsedWeek: week,
      lastGoalMetDate: today,
    };
  }
  return { ...prefs, streakDays: 1, lastGoalMetDate: today };
}

export function calculateBadges(snapshot: LearnerStateSnapshot): BadgeStatus[] {
  const conceptsList = Object.values(snapshot.concepts);
  const hasProducePass = conceptsList.some((c) => c.producePasses >= 1);
  const totalBugFixes = conceptsList.reduce((sum, c) => sum + c.unassistedBugFixes, 0);
  const unit1Lessons = ['py-u1-l1', 'py-u1-l2', 'py-u1-l3', 'py-u1-l4', 'py-u1-l5', 'py-u1-l6'];
  const unit1Completed = unit1Lessons.every((id) => snapshot.lessons[id]?.completed);

  const guessingProject = PROJECTS.find((p) => p.id === 'number-guessing-game');
  const allMilestonesVerified = Boolean(
    guessingProject &&
      guessingProject.milestones.every((m) => {
        const rec = snapshot.projects[`${guessingProject.id}:${m.id}`];
        return rec?.visiblePassed && rec?.hiddenPassed;
      }),
  );

  const unit2Lessons = ['py-u2-l1', 'py-u2-l2', 'py-u2-l3', 'py-u2-l4', 'py-u2-l5'];
  const unit2Completed = unit2Lessons.every((id) => snapshot.lessons[id]?.completed);

  return [
    {
      id: 'first-program',
      title: 'First working program',
      rule: 'Pass a Write or Debug step unassisted',
      earned: hasProducePass,
      earnedDetail: hasProducePass ? 'Verified from unassisted Produce step' : 'Not earned yet',
    },
    {
      id: 'unit-1-complete',
      title: 'Unit 1 complete',
      rule: 'Finish all 6 Python Unit 1 lessons',
      earned: unit1Completed,
      earnedDetail: `${unit1Lessons.filter((id) => snapshot.lessons[id]?.completed).length} / 6 lessons done`,
    },
    {
      id: 'unit-2-complete',
      title: 'Unit 2 complete',
      rule: 'Finish all 5 Python Unit 2 lessons',
      earned: unit2Completed,
      earnedDetail: `${unit2Lessons.filter((id) => snapshot.lessons[id]?.completed).length} / 5 lessons done`,
    },
    {
      id: 'project-verified',
      title: 'Project verified',
      rule: 'Pass all visible and hidden tests in Number Guessing Game',
      earned: allMilestonesVerified,
      earnedDetail: allMilestonesVerified
        ? 'All visible & hidden checks verified'
        : `${
            guessingProject
              ? guessingProject.milestones.filter(
                  (m) =>
                    snapshot.projects[`${guessingProject.id}:${m.id}`]?.visiblePassed &&
                    snapshot.projects[`${guessingProject.id}:${m.id}`]?.hiddenPassed,
                ).length
              : 0
          } / 4 milestones verified`,
    },
    {
      id: 'bug-hunter',
      title: 'Bug hunter',
      rule: 'Fix 5 bugs unassisted',
      earned: totalBugFixes >= 5,
      earnedDetail: `${totalBugFixes} / 5 unassisted bug fixes`,
    },
  ];
}

export function getUnitMasterySummary(
  concepts: Record<string, ConceptProgressRecord>,
  unitId: string,
) {
  const unitConcepts = CONCEPTS.filter((c) => c.unitId === unitId);
  const total = unitConcepts.length;
  const practisingOrHigher = unitConcepts.filter((c) => {
    const state = concepts[c.id]?.state ?? 'not-started';
    return state === 'practising' || state === 'mastered';
  }).length;
  return { total, practisingOrHigher };
}

export function getUnit1MasterySummary(concepts: Record<string, ConceptProgressRecord>) {
  return getUnitMasterySummary(concepts, 'py-unit-1');
}

export function appendIdempotentXp(
  ledger: LearnerStateSnapshot['xpLedger'],
  entry: LearnerStateSnapshot['xpLedger'][number],
): LearnerStateSnapshot['xpLedger'] {
  if (ledger.some((item) => item.eventId === entry.eventId)) {
    return ledger;
  }
  return [entry, ...ledger].slice(0, 150);
}
