import type {
  ActiveRoute,
  JourneyState,
  LearnerStateSnapshot,
  NavTab,
  ProjectDefinition,
  ProjectMilestone,
} from '../types/cantoon.ts';
import { CONCEPTS, LESSONS, PROJECTS } from '../data/curriculum.ts';
import { getConceptGame } from '../data/conceptGames.ts';

export const TOUR_VERSION = 1;
export const RETURNING_BREAK_MS = 48 * 60 * 60 * 1000;

export function createEmptyJourneyState(nowIso: string = new Date().toISOString()): JourneyState {
  return {
    lastActiveAt: nowIso,
    visitedTabs: {},
    completedTours: [],
    dismissedTours: [],
    tourVersion: TOUR_VERSION,
    lastActivitySummary: null,
  };
}

export function normalizeJourneyState(
  raw: Partial<JourneyState> | null | undefined,
  nowIso: string = new Date().toISOString(),
): JourneyState {
  const base = createEmptyJourneyState(nowIso);
  if (!raw || typeof raw !== 'object') return base;

  const sameVersion = typeof raw.tourVersion === 'number' && raw.tourVersion === TOUR_VERSION;
  const visited: JourneyState['visitedTabs'] = {};
  if (raw.visitedTabs && typeof raw.visitedTabs === 'object') {
    for (const tab of ['home', 'learn', 'practice', 'projects', 'profile'] as const) {
      const val = raw.visitedTabs[tab];
      if (typeof val === 'string' && val.length > 0 && val.length <= 40) {
        visited[tab] = val;
      }
    }
  }

  return {
    lastActiveAt:
      typeof raw.lastActiveAt === 'string' && raw.lastActiveAt.length > 0 && raw.lastActiveAt.length <= 40
        ? raw.lastActiveAt
        : base.lastActiveAt,
    visitedTabs: visited,
    completedTours:
      sameVersion && Array.isArray(raw.completedTours)
        ? raw.completedTours.filter((t): t is string => typeof t === 'string' && t.length <= 40).slice(0, 20)
        : [],
    dismissedTours:
      sameVersion && Array.isArray(raw.dismissedTours)
        ? raw.dismissedTours.filter((t): t is string => typeof t === 'string' && t.length <= 40).slice(0, 20)
        : [],
    tourVersion: TOUR_VERSION,
    lastActivitySummary:
      typeof raw.lastActivitySummary === 'string' && raw.lastActivitySummary.length > 0
        ? raw.lastActivitySummary.slice(0, 160)
        : null,
  };
}

export function isReturningAfterBreak(
  lastActiveAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastActiveAt) return false;
  const parsed = Date.parse(lastActiveAt);
  if (!Number.isFinite(parsed)) return false;
  return nowMs - parsed >= RETURNING_BREAK_MS;
}

export function shouldAutoShowTour(
  journey: JourneyState | undefined,
  tourId: NavTab,
): boolean {
  if (!journey) return true;
  if (journey.tourVersion !== TOUR_VERSION) return true;
  if (journey.completedTours.includes(tourId)) return false;
  if (journey.dismissedTours.includes(tourId)) return false;
  return true;
}

export type NextMoveKind =
  | 'resume-lesson'
  | 'resume-project'
  | 'next-milestone'
  | 'quick-review'
  | 'recommended-lesson'
  | 'suitable-project'
  | 'explore-game';

export interface NextMoveRecommendation {
  kind: NextMoveKind;
  badge: string;
  title: string;
  subtitle: string;
  why: string;
  etaLabel: string;
  ctaLabel: string;
  route: ActiveRoute;
  metaLine?: string;
}

function isMilestoneVerified(
  snapshot: LearnerStateSnapshot,
  projectId: string,
  milestone: ProjectMilestone,
): boolean {
  const rec = snapshot.projects[`${projectId}:${milestone.id}`];
  if (!rec) return false;
  return milestone.hiddenTests.length > 0
    ? Boolean(rec.visiblePassed && rec.hiddenPassed)
    : Boolean(rec.visiblePassed);
}

function hasMilestoneProgress(
  snapshot: LearnerStateSnapshot,
  projectId: string,
  milestone: ProjectMilestone,
): boolean {
  const rec = snapshot.projects[`${projectId}:${milestone.id}`];
  if (!rec) return false;
  const trimmedSaved = rec.savedCode.trim();
  const trimmedStarter = milestone.starterCode.trim();
  return Boolean(
    rec.visiblePassed ||
      rec.hiddenPassed ||
      rec.selfMarkedExplored ||
      (trimmedSaved.length > 0 && trimmedSaved !== trimmedStarter),
  );
}

export function getRecommendedProjectTarget(snapshot: LearnerStateSnapshot): {
  project: ProjectDefinition;
  milestone: ProjectMilestone;
  isNew: boolean;
} {
  const unit1Lessons = LESSONS.filter((l) => l.unitId === 'py-unit-1');
  const unit1Done =
    unit1Lessons.every((l) => Boolean(snapshot.lessons[l.id]?.completed)) ||
    Boolean(snapshot.unitSkips['py-unit-1']?.passed);

  // Prefer a project with active progress first
  for (const proj of PROJECTS) {
    const firstUnverified = proj.milestones.find((m) => !isMilestoneVerified(snapshot, proj.id, m));
    if (!firstUnverified) continue;
    const anyProgress = proj.milestones.some((m) => hasMilestoneProgress(snapshot, proj.id, m));
    if (anyProgress) {
      return { project: proj, milestone: firstUnverified, isNew: false };
    }
  }

  // Otherwise pick the best-suited unverified project based on completed lessons
  const preferredOrder = unit1Done
    ? PROJECTS
    : [...PROJECTS].sort((a, b) => {
        const aScore = a.id === 'number-guessing-game' ? 0 : 1;
        const bScore = b.id === 'number-guessing-game' ? 0 : 1;
        return aScore - bScore;
      });

  for (const proj of preferredOrder) {
    const firstUnverified = proj.milestones.find((m) => !isMilestoneVerified(snapshot, proj.id, m));
    if (firstUnverified) {
      return { project: proj, milestone: firstUnverified, isNew: true };
    }
  }

  return {
    project: PROJECTS[0],
    milestone: PROJECTS[0].milestones[0],
    isNew: false,
  };
}

/**
 * Pure Next Move recommendation engine following the exact 7-tier priority:
 * 1. Lesson unfinished -> Resume lesson
 * 2. Project in progress (draft/partial work on an unverified milestone) -> Resume milestone
 * 3. Previous milestone verified (next milestone untouched) -> Open next milestone
 * 4. No active work, reviews due -> Quick review
 * 5. Prerequisite / core lesson incomplete -> Recommended lesson
 * 6. Core lessons complete -> Suitable project
 * 7. Everything caught up -> Explore a concept game or sandbox
 */
export function computeNextMove(
  snapshot: LearnerStateSnapshot,
  dueReviewCount: number,
): NextMoveRecommendation {
  const unit1Skipped = Boolean(snapshot.unitSkips['py-unit-1']?.passed);

  // 1. Lesson unfinished (started step > 0 and not yet completed)
  const unfinishedLesson = LESSONS.find((lesson) => {
    const rec = snapshot.lessons[lesson.id];
    return Boolean(rec && !rec.completed && rec.currentStepIndex > 0);
  });
  if (unfinishedLesson) {
    const stepNum = Math.min(
      (snapshot.lessons[unfinishedLesson.id]?.currentStepIndex ?? 0) + 1,
      unfinishedLesson.steps.length,
    );
    const unitLabel = unfinishedLesson.unitId === 'py-unit-2' ? 'Python Unit 2' : 'Python Unit 1';
    return {
      kind: 'resume-lesson',
      badge: 'Pick up where you left off',
      title: unfinishedLesson.title,
      subtitle: unfinishedLesson.subtitle,
      why: `You left off on step ${stepNum} of ${unfinishedLesson.steps.length}.`,
      etaLabel: `${unitLabel} · ~${Math.max(2, unfinishedLesson.estimatedMinutes - 1)} min left`,
      ctaLabel: 'Resume lesson',
      metaLine: unfinishedLesson.modes.map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(' · '),
      route: { view: 'lesson', lessonId: unfinishedLesson.id, returnTab: 'home' },
    };
  }

  // 2. Project in progress (an unverified milestone has saved edits or partial check)
  for (const proj of PROJECTS) {
    const activeIncomplete = proj.milestones.find(
      (m) => !isMilestoneVerified(snapshot, proj.id, m) && hasMilestoneProgress(snapshot, proj.id, m),
    );
    if (activeIncomplete) {
      const doneCount = proj.milestones.filter((m) => isMilestoneVerified(snapshot, proj.id, m)).length;
      return {
        kind: 'resume-project',
        badge: 'Project in progress',
        title: `${proj.title} · ${activeIncomplete.label}`,
        subtitle: activeIncomplete.title,
        why: `You already started ${activeIncomplete.label} (${doneCount}/${proj.milestones.length} verified).`,
        etaLabel: `${proj.difficultyLabel} · ~5 min`,
        ctaLabel: `Resume ${activeIncomplete.label}`,
        metaLine: activeIncomplete.scaffoldingLevel,
        route: { view: 'app', tab: 'projects', selectedProjectId: proj.id },
      };
    }
  }

  // 3. Previous milestone verified -> Open next milestone
  for (const proj of PROJECTS) {
    const hasVerified = proj.milestones.some((m) => isMilestoneVerified(snapshot, proj.id, m));
    const nextUnverified = proj.milestones.find((m) => !isMilestoneVerified(snapshot, proj.id, m));
    if (hasVerified && nextUnverified) {
      const doneCount = proj.milestones.filter((m) => isMilestoneVerified(snapshot, proj.id, m)).length;
      return {
        kind: 'next-milestone',
        badge: 'Next checkpoint ready',
        title: `${proj.title} · ${nextUnverified.label}`,
        subtitle: nextUnverified.title,
        why: `${doneCount} of ${proj.milestones.length} milestones verified — keep the momentum going.`,
        etaLabel: `${proj.difficultyLabel} · ~5 min`,
        ctaLabel: `Open ${nextUnverified.label}`,
        metaLine: nextUnverified.scaffoldingLevel,
        route: { view: 'app', tab: 'projects', selectedProjectId: proj.id },
      };
    }
  }

  // 4. No active work, reviews due -> Quick review
  if (dueReviewCount > 0) {
    return {
      kind: 'quick-review',
      badge: 'Quick review due',
      title: `Refresh ${dueReviewCount} concept${dueReviewCount === 1 ? '' : 's'}`,
      subtitle: 'Short spaced-review checks lock earlier ideas into long-term memory.',
      why: 'No lesson or project is mid-flight, so clearing due reviews first pays off most.',
      etaLabel: `Spaced review · ~${Math.max(2, dueReviewCount)} min`,
      ctaLabel: 'Start quick review',
      metaLine: 'Predict · Debug · Write',
      route: { view: 'practice-session', mode: 'mixed', returnTab: 'home' },
    };
  }

  // 5. Prerequisite / core lesson incomplete -> Recommended lesson
  const nextLesson = LESSONS.find((lesson) => {
    if (snapshot.lessons[lesson.id]?.completed) return false;
    if (unit1Skipped && lesson.unitId === 'py-unit-1') return false;
    return true;
  });
  if (nextLesson) {
    const isBrandNew =
      LESSONS.every((l) => !snapshot.lessons[l.id]?.completed) &&
      Object.keys(snapshot.concepts).length === 0;
    const unitLabel = nextLesson.unitId === 'py-unit-2' ? 'Python Unit 2' : 'Python Unit 1';
    return {
      kind: 'recommended-lesson',
      badge: isBrandNew ? 'Recommended first step' : 'Next lesson',
      title: isBrandNew ? `Lesson 1: ${nextLesson.title}` : nextLesson.title,
      subtitle: nextLesson.subtitle,
      why: nextLesson.whyRecommended,
      etaLabel: `${unitLabel} · ~${nextLesson.estimatedMinutes} min`,
      ctaLabel: isBrandNew ? 'Start Lesson 1' : 'Start lesson',
      metaLine: nextLesson.modes.map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(' · '),
      route: { view: 'lesson', lessonId: nextLesson.id, returnTab: 'home' },
    };
  }

  // 6. Core lessons complete -> Suitable project
  const suitableProject = PROJECTS.find((proj) =>
    proj.milestones.some((m) => !isMilestoneVerified(snapshot, proj.id, m)),
  );
  if (suitableProject) {
    const firstOpen = suitableProject.milestones.find(
      (m) => !isMilestoneVerified(snapshot, suitableProject.id, m),
    )!;
    return {
      kind: 'suitable-project',
      badge: 'Ready to build',
      title: suitableProject.title,
      subtitle: suitableProject.subtitle,
      why: 'You finished the core lessons — put them together in a real verified build.',
      etaLabel: `${suitableProject.difficultyLabel} · ${suitableProject.durationRange}`,
      ctaLabel: 'Open project',
      metaLine: `Starts with ${firstOpen.label}: ${firstOpen.title}`,
      route: { view: 'app', tab: 'projects', selectedProjectId: suitableProject.id },
    };
  }

  // 7. Everything caught up -> Explore a concept game or sandbox
  const unplayedConcept =
    CONCEPTS.find((c) => {
      const game = getConceptGame(c.id);
      return game && !snapshot.xpLedger.some((e) => e.eventId === `game-${game.gameId}`);
    }) ?? CONCEPTS[0];
  const game = getConceptGame(unplayedConcept.id);
  return {
    kind: 'explore-game',
    badge: 'All caught up',
    title: game ? `Play ${game.title}` : 'Explore the coding sandbox',
    subtitle: game
      ? game.tagline
      : 'Experiment freely with Python and other languages in Projects.',
    why: 'All current lessons and project milestones are complete. Keep tinkering at your own pace.',
    etaLabel: game ? `Concept game · ~${game.estimatedMinutes} min` : 'Sandbox · anytime',
    ctaLabel: game ? 'Play game' : 'Open sandbox',
    metaLine: 'Optional exploration',
    route: game
      ? { view: 'concept-game', conceptId: unplayedConcept.id, returnTab: 'home' }
      : { view: 'app', tab: 'projects' },
  };
}

export function formatLastActivityLabel(snapshot: LearnerStateSnapshot): string {
  if (snapshot.journey?.lastActivitySummary) {
    return snapshot.journey.lastActivitySummary;
  }
  const unfinished = LESSONS.find((l) => {
    const rec = snapshot.lessons[l.id];
    return Boolean(rec && !rec.completed && rec.currentStepIndex > 0);
  });
  if (unfinished) {
    return `Lesson ${unfinished.order} · ${unfinished.title}`;
  }
  const activeProject = PROJECTS.find((p) =>
    p.milestones.some((m) => hasMilestoneProgress(snapshot, p.id, m)),
  );
  if (activeProject) {
    const count = activeProject.milestones.filter((m) =>
      isMilestoneVerified(snapshot, activeProject.id, m),
    ).length;
    return `${activeProject.title} (${count}/${activeProject.milestones.length} verified)`;
  }
  const lastCompleted = [...LESSONS]
    .filter((l) => snapshot.lessons[l.id]?.completed)
    .sort((a, b) =>
      (snapshot.lessons[b.id]?.completedAt ?? '').localeCompare(
        snapshot.lessons[a.id]?.completedAt ?? '',
      ),
    )[0];
  if (lastCompleted) {
    return `Lesson ${lastCompleted.order} · ${lastCompleted.title}`;
  }
  return 'Getting started in Python Unit 1';
}

export interface TourStep {
  id: string;
  target: string;
  title: string;
  body: string;
  label: string;
  mood: 'wave' | 'code' | 'think' | 'celebrate';
  requiresProjectOpen?: boolean;
  requiresProjectOverview?: boolean;
}

export interface TourContext {
  recommendedProjectTitle?: string;
  recommendedMilestoneLabel?: string;
  recommendedLessonTitle?: string;
  isFirstProjectVisit?: boolean;
}

export function getTourSteps(tourId: NavTab, ctx: TourContext = {}): TourStep[] {
  switch (tourId) {
    case 'projects': {
      const projName = ctx.recommendedProjectTitle ?? 'Number Guessing Game';
      const milestoneName = ctx.recommendedMilestoneLabel ?? 'M1';
      return [
        {
          id: 'projects-step-1',
          target: 'projects-cards',
          label: 'Discover',
          title: 'Choose a project',
          body: `These are your builds. Each one combines things you've learned into something bigger. Based on your progress, ${projName} is a great place to start.`,
          mood: 'wave',
          requiresProjectOverview: true,
        },
        {
          id: 'projects-step-2',
          target: 'projects-milestones',
          label: 'Structure',
          title: 'Understand milestones',
          body: `Big projects are split into smaller checkpoints. Start with ${milestoneName}, or freely explore any other checkpoint anytime — scaffolding gently fades as you go.`,
          mood: 'think',
          requiresProjectOpen: true,
        },
        {
          id: 'projects-step-3',
          target: 'projects-task',
          label: 'Guidance',
          title: 'Understand the task',
          body: 'Read what you are building first. Hints live right inside each checkpoint, and I link a recommended lesson whenever it helps before you jump in.',
          mood: 'wave',
          requiresProjectOpen: true,
        },
        {
          id: 'projects-step-4',
          target: 'projects-editor',
          label: 'Workspace',
          title: 'Write your code',
          body: 'This is your editor. Your code saves automatically as you type, and Reset puts the starter file back if you want a fresh start.',
          mood: 'code',
          requiresProjectOpen: true,
        },
        {
          id: 'projects-step-5',
          target: 'projects-verify-output',
          label: 'Feedback',
          title: 'Check your work',
          body: 'Press Verify milestone right above to run visible and hidden checks. Read the output console and feedback here to see what passed or what to adjust next.',
          mood: 'celebrate',
          requiresProjectOpen: true,
        },
      ];
    }
    case 'home':
      return [
        {
          id: 'home-step-1',
          target: 'home-next-move',
          label: 'Launchpad',
          title: 'Your next move',
          body: 'Instead of guessing what to do next, this card highlights the single best step based on your unfinished lessons, builds, and reviews.',
          mood: 'wave',
        },
        {
          id: 'home-step-2',
          target: 'home-daily-mission',
          label: 'Rhythm',
          title: 'Daily habit & reviews',
          body: 'Active practice counts toward your gentle daily goal. Spaced reviews appear below whenever a concept is ready for a quick refresh.',
          mood: 'think',
        },
        {
          id: 'home-step-3',
          target: 'home-active-project',
          label: 'Build',
          title: 'Projects & concept games',
          body: 'Open your active mini-project here or pick a quick concept game to build intuition between lessons.',
          mood: 'code',
        },
      ];
    case 'learn':
      return [
        {
          id: 'learn-step-1',
          target: 'learn-switcher',
          label: 'Navigate',
          title: 'My Path & Explore Tracks',
          body: 'Follow your active stepping-stone path here, or switch to Explore Tracks to preview upcoming languages and goals.',
          mood: 'wave',
        },
        {
          id: 'learn-step-2',
          target: 'learn-unit-path',
          label: 'Lessons',
          title: 'Follow the stepping stones',
          body: 'Each short lesson blends predicting, arranging, modifying, and writing real code. Already know Unit 1? Use the optional check to skip ahead.',
          mood: 'code',
        },
        {
          id: 'learn-step-3',
          target: 'learn-mini-games',
          label: 'Optional',
          title: 'Concept mini-games',
          body: 'Every concept has a dedicated mini-game for extra intuition. They are optional and never replace real coded checks.',
          mood: 'celebrate',
        },
      ];
    case 'practice':
      return [
        {
          id: 'practice-step-1',
          target: 'practice-review-queue',
          label: 'Memory',
          title: 'Spaced review queue',
          body: 'Reviews return on a calm 1, 3, 7, and 16-day schedule — capped at 15 items so coming back never feels overwhelming.',
          mood: 'wave',
        },
        {
          id: 'practice-step-2',
          target: 'practice-quick-drills',
          label: 'Warm-up',
          title: 'Quick drill shortcuts',
          body: 'Start a 5-minute mix, practice debugging errors, or run short writing warm-ups from scratch.',
          mood: 'code',
        },
        {
          id: 'practice-step-3',
          target: 'practice-concepts',
          label: 'Focus',
          title: 'Target a concept',
          body: 'Jump straight into a focused drill or matching interactive game for any single concept.',
          mood: 'think',
        },
      ];
    case 'profile':
      return [
        {
          id: 'profile-step-1',
          target: 'profile-skill-map',
          label: 'Progress',
          title: 'Your skill map',
          body: 'Tap any concept to inspect your real evidence history — from Getting comfortable all the way to Mastered.',
          mood: 'wave',
        },
        {
          id: 'profile-step-2',
          target: 'profile-badges',
          label: 'Milestones',
          title: 'Verified badges',
          body: 'Badges come strictly from verified lessons, unassisted bug fixes, and passing hidden tests.',
          mood: 'celebrate',
        },
        {
          id: 'profile-step-3',
          target: 'profile-preferences',
          label: 'Settings',
          title: 'Preferences & saving',
          body: 'Tune your daily goal, editor style, and motion settings, or export your full learning history anytime.',
          mood: 'think',
        },
      ];
  }
}
