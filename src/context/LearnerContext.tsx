import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  logOut,
  resendVerificationEmail,
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase.ts';
import {
  loadLearnerFromFirestore,
  resetLearnerInFirestore,
  sanitizeId,
  syncLearnerToFirestore,
} from '../lib/firestoreSync.ts';
import type {
  ActiveRoute,
  ConceptProgressRecord,
  ExerciseMode,
  ExperiencePrior,
  GoalId,
  LearnerPreferences,
  LearnerStateSnapshot,
  LearningEventRecord,
  MasteryState,
  NavTab,
} from '../types/cantoon.ts';
import {
  applyExerciseOutcome,
  applyPendingDailyGoal,
  appendIdempotentXp,
  createEmptySnapshot,
  evaluateStreakOnGoalMet,
  getDueReviewQueue,
  getOrInitConcept,
  todayIsoDate,
  updateDailyGoal,
} from '../engine/mastery.ts';
import {
  TOUR_VERSION,
  computeNextMove,
  formatLastActivityLabel,
  isReturningAfterBreak,
  normalizeJourneyState,
  type NextMoveRecommendation,
} from '../engine/trailGuide.ts';
import { CONCEPTS, LESSONS, getProjectById } from '../data/curriculum.ts';

const STORAGE_KEY = 'cantoon_v02_state';

function loadLocalSnapshot(): LearnerStateSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySnapshot();
    const parsed = JSON.parse(raw) as Partial<LearnerStateSnapshot>;
    const empty = createEmptySnapshot();
    const today = todayIsoDate();
    const prefs = applyPendingDailyGoal(
      { ...empty.preferences, ...(parsed.preferences ?? {}) },
      today,
    );
    return {
      preferences: prefs,
      concepts: parsed.concepts ?? {},
      lessons: parsed.lessons ?? {},
      xpLedger: parsed.xpLedger ?? [],
      dailyMinutes: parsed.dailyMinutes ?? {},
      projects: parsed.projects ?? {},
      events: parsed.events ?? [],
      unitSkips: parsed.unitSkips ?? {},
      journey: normalizeJourneyState(parsed.journey),
    };
  } catch {
    return createEmptySnapshot();
  }
}

function makeEventId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface LearnerContextValue {
  user: User | null;
  authReady: boolean;
  emailVerified: boolean;
  syncStatus: 'local' | 'saving' | 'synced' | 'error';
  syncError: string | null;
  snapshot: LearnerStateSnapshot;
  route: ActiveRoute;
  setRoute: React.Dispatch<React.SetStateAction<ActiveRoute>>;
  dueReviews: ConceptProgressRecord[];
  todayMinutes: number;
  totalXp: number;
  signIn: () => void;
  openAuthScreen: (returnTab?: ActiveRoute extends never ? never : 'home' | 'learn' | 'practice' | 'projects' | 'profile', initialMode?: 'signin' | 'signup') => void;
  signInEmail: (email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  completeOnboarding: (opts: {
    goal: GoalId;
    experience: ExperiencePrior;
    dailyGoal: 5 | 10 | 15 | 20;
    activeTrackId?: string;
    skipAuthPrompt?: boolean;
  }) => void;
  updatePreferences: (patch: Partial<LearnerPreferences>) => void;
  changeDailyGoal: (minutes: 5 | 10 | 15 | 20) => void;
  recordExerciseAttempt: (opts: {
    conceptId: string;
    mode: ExerciseMode;
    passed: boolean;
    hintTierMax: 'none' | 'nudge' | 'targeted' | 'worked-example' | 'solution';
    hintMultiplier: 1 | 0.5 | 0.25 | 0;
    isFirstTry: boolean;
    timeToFirstActionMs: number;
    outcomeKind: string;
    xpLabel: string;
    xpBase?: number;
    eventId?: string;
    minutesDelta?: number;
    fromGame?: boolean;
  }) => ConceptProgressRecord;
  recordEvent: (
    eventType: LearningEventRecord['eventType'],
    conceptId: string | null,
    metadata?: Record<string, unknown>,
  ) => void;
  markLessonStep: (lessonId: string, stepIndex: number, completed?: boolean, minutesDelta?: number) => void;
  saveProjectMilestone: (opts: {
    projectId: string;
    milestoneId: string;
    savedCode?: string;
    visiblePassed?: boolean;
    hiddenPassed?: boolean;
    selfMarkedExplored?: boolean;
    minutesDelta?: number;
  }) => void;
  recordUnitSkipResult: (unitId: string, passed: boolean, conceptIds: string[]) => void;
  resetAllProgress: () => Promise<void>;
  exportHistoryJson: () => string;
  showSavePromptBanner: boolean;
  dismissSavePromptBanner: () => void;
  nextMove: NextMoveRecommendation;
  returningAfterBreak: boolean;
  lastActivityLabel: string;
  dismissWelcomeBack: () => void;
  activeTourId: NavTab | null;
  startTour: (tourId: NavTab) => void;
  closeTour: () => void;
  completeTour: (tourId: NavTab) => void;
  dismissTour: (tourId: NavTab) => void;
  markTabVisited: (tab: NavTab) => void;
  tourProjectViewRequest: { mode: 'overview' | 'open'; projectId?: string; milestoneId?: string; seq: number } | null;
  requestTourProjectView: (mode: 'overview' | 'open', projectId?: string, milestoneId?: string) => void;
  clearTourProjectViewRequest: () => void;
}

const LearnerContext = createContext<LearnerContextValue | null>(null);

export const LearnerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<LearnerStateSnapshot>(() => loadLocalSnapshot());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'saving' | 'synced' | 'error'>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [dismissedSavePrompt, setDismissedSavePrompt] = useState(false);
  const [activeTourId, setActiveTourId] = useState<NavTab | null>(null);
  const [tourProjectViewRequest, setTourProjectViewRequest] = useState<{
    mode: 'overview' | 'open';
    projectId?: string;
    milestoneId?: string;
    seq: number;
  } | null>(null);
  const [returningAfterBreak, setReturningAfterBreak] = useState<boolean>(() => {
    const local = loadLocalSnapshot();
    const hasHistory =
      local.preferences.onboardingCompleted &&
      (Object.keys(local.lessons).length > 0 ||
        Object.keys(local.projects).length > 0 ||
        Object.keys(local.concepts).length > 0 ||
        Object.keys(local.journey?.visitedTabs ?? {}).length > 0);
    return hasHistory && isReturningAfterBreak(local.journey?.lastActiveAt);
  });
  const capturedInitialBreakRef = useRef(false);

  const [route, setRoute] = useState<ActiveRoute>(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const autostart = params?.get('autostart') === '1';
    const local = loadLocalSnapshot();
    if (autostart || local.preferences.onboardingCompleted) {
      return { view: 'app', tab: 'home' };
    }
    return { view: 'onboarding' };
  });

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasHydratedRemoteRef = useRef(false);
  const lastSyncedSnapshotRef = useRef<LearnerStateSnapshot | null>(null);
  const createdAtMapRef = useRef<Record<string, unknown>>({});
  const writtenXpIdsRef = useRef<Set<string>>(new Set());
  const writtenEventIdsRef = useRef<Set<string>>(new Set());

  // Stamp current session's lastActiveAt once after initial break check
  useEffect(() => {
    if (capturedInitialBreakRef.current) return;
    capturedInitialBreakRef.current = true;
    const nowIso = new Date().toISOString();
    setSnapshot((prev) => ({
      ...prev,
      journey: {
        ...normalizeJourneyState(prev.journey, nowIso),
        lastActiveAt: nowIso,
      },
    }));
  }, []);

  // Persist locally immediately
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota issues
    }
  }, [snapshot]);

  // Apply reduce-motion class to root
  useEffect(() => {
    if (snapshot.preferences.reduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [snapshot.preferences.reduceMotion]);

  // Firebase Auth listener & Firestore hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerified(Boolean(nextUser?.emailVerified));
      setAuthReady(true);
      if (!nextUser) {
        hasHydratedRemoteRef.current = false;
        lastSyncedSnapshotRef.current = null;
        createdAtMapRef.current = {};
        writtenXpIdsRef.current.clear();
        writtenEventIdsRef.current.clear();
        setSyncStatus('local');
        setSyncError(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    if (!emailVerified) {
      hasHydratedRemoteRef.current = false;
      setSyncStatus('local');
      setSyncError('Verify your email address to turn on cloud sync. Your progress is safe on this device.');
      return;
    }

    let cancelled = false;
    setSyncStatus('saving');
    setSyncError(null);

    void (async () => {
      try {
        const loaded = await loadLearnerFromFirestore(user.uid);
        if (cancelled) return;

        createdAtMapRef.current = loaded.createdAtMap;
        writtenXpIdsRef.current = new Set(loaded.snapshot.xpLedger.map((e) => sanitizeId(e.eventId, 120)));
        writtenEventIdsRef.current = new Set(loaded.snapshot.events.map((e) => sanitizeId(e.eventId, 120)));

        const today = todayIsoDate();
        loaded.snapshot.preferences = applyPendingDailyGoal(loaded.snapshot.preferences, today);

        const remoteHasProgress =
          loaded.exists &&
          (loaded.snapshot.preferences.onboardingCompleted ||
            loaded.snapshot.xpLedger.length > 0 ||
            Object.keys(loaded.snapshot.concepts).length > 0 ||
            Object.keys(loaded.snapshot.lessons).length > 0);

        let initialSynced: LearnerStateSnapshot | null = remoteHasProgress ? loaded.snapshot : null;

        setSnapshot((local) => {
          const localHasProgress =
            local.preferences.onboardingCompleted ||
            local.xpLedger.length > 0 ||
            Object.keys(local.concepts).length > 0;

          if (!remoteHasProgress && localHasProgress) {
            void syncLearnerToFirestore({
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || 'Learner',
              prevSnapshot: null,
              nextSnapshot: local,
              createdAtMap: createdAtMapRef.current,
              writtenXpIds: writtenXpIdsRef.current,
              writtenEventIds: writtenEventIdsRef.current,
            })
              .then(() => {
                if (!cancelled) {
                  lastSyncedSnapshotRef.current = local;
                  setSyncStatus('synced');
                }
              })
              .catch(() => {
                if (!cancelled) {
                  setSyncStatus('error');
                  setSyncError('Progress saved locally. Cloud sync will retry on your next change.');
                }
              });
            return local;
          }

          if (remoteHasProgress) {
            initialSynced = loaded.snapshot;
            return loaded.snapshot;
          }
          return local;
        });

        lastSyncedSnapshotRef.current = initialSynced;
        hasHydratedRemoteRef.current = true;
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        if (cancelled) return;
        console.error('Firestore hydration error:', err);
        setSyncStatus('error');
        setSyncError('Progress saved locally. Cloud sync will retry on your next change.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, emailVerified]);

  // Debounced diff-only Firestore sync whenever snapshot changes for verified authenticated user
  useEffect(() => {
    if (!authReady || !user || !emailVerified || !hasHydratedRemoteRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    setSyncStatus('saving');
    syncTimerRef.current = setTimeout(async () => {
      try {
        await syncLearnerToFirestore({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || 'Learner',
          prevSnapshot: lastSyncedSnapshotRef.current,
          nextSnapshot: snapshot,
          createdAtMap: createdAtMapRef.current,
          writtenXpIds: writtenXpIdsRef.current,
          writtenEventIds: writtenEventIdsRef.current,
        });
        lastSyncedSnapshotRef.current = snapshot;
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        console.error('Firestore sync error:', err);
        setSyncStatus('error');
        setSyncError('Could not reach cloud save right now. Changes are kept locally.');
      }
    }, 1200);
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [snapshot, authReady, user, emailVerified]);

  const addMinutes = useCallback(
    (prev: LearnerStateSnapshot, delta: number): LearnerStateSnapshot => {
      if (delta <= 0) return prev;
      const today = todayIsoDate();
      const existing = prev.dailyMinutes[today] ?? {
        date: today,
        minutes: 0,
        goalMinutesSnapshot: prev.preferences.dailyGoalMinutes,
      };
      const updatedMinutes = Math.round((existing.minutes + delta) * 10) / 10;
      const nextDaily = {
        ...prev.dailyMinutes,
        [today]: { ...existing, minutes: updatedMinutes },
      };
      const nextPrefs =
        updatedMinutes >= prev.preferences.dailyGoalMinutes
          ? evaluateStreakOnGoalMet(prev.preferences, today)
          : prev.preferences;
      return { ...prev, dailyMinutes: nextDaily, preferences: nextPrefs };
    },
    [],
  );

  const recordEvent = useCallback(
    (
      eventType: LearningEventRecord['eventType'],
      conceptId: string | null,
      metadata: Record<string, unknown> = {},
    ) => {
      const event: LearningEventRecord = {
        eventId: makeEventId(eventType),
        eventType,
        conceptId,
        metadata,
        createdAt: new Date().toISOString(),
      };
      setSnapshot((prev) => ({
        ...prev,
        events: [event, ...prev.events].slice(0, 150),
      }));
    },
    [],
  );

  const completeOnboarding = useCallback(
    (opts: {
      goal: GoalId;
      experience: ExperiencePrior;
      dailyGoal: 5 | 10 | 15 | 20;
      activeTrackId?: string;
      skipAuthPrompt?: boolean;
    }) => {
      setSnapshot((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          onboardingCompleted: true,
          selectedGoal: opts.goal,
          experiencePrior: opts.experience,
          dailyGoalMinutes: opts.dailyGoal,
          activeTrackId: opts.activeTrackId ?? 'python-beginner',
        },
      }));
      if (opts.skipAuthPrompt || auth.currentUser) {
        setRoute({ view: 'app', tab: 'home' });
      } else {
        setRoute({ view: 'auth', returnTab: 'home', initialMode: 'signup' });
      }
    },
    [],
  );

  const updatePreferences = useCallback((patch: Partial<LearnerPreferences>) => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const changeDailyGoal = useCallback((minutes: 5 | 10 | 15 | 20) => {
    setSnapshot((prev) => {
      const today = todayIsoDate();
      const practiced = prev.dailyMinutes[today]?.minutes ?? 0;
      return {
        ...prev,
        preferences: updateDailyGoal(prev.preferences, minutes, practiced, today),
      };
    });
  }, []);

  const recordExerciseAttempt = useCallback(
    (opts: {
      conceptId: string;
      mode: ExerciseMode;
      passed: boolean;
      hintTierMax: 'none' | 'nudge' | 'targeted' | 'worked-example' | 'solution';
      hintMultiplier: 1 | 0.5 | 0.25 | 0;
      isFirstTry: boolean;
      timeToFirstActionMs: number;
      outcomeKind: string;
      xpLabel: string;
      xpBase?: number;
      eventId?: string;
      minutesDelta?: number;
      fromGame?: boolean;
    }): ConceptProgressRecord => {
      let updatedConcept = getOrInitConcept(snapshot.concepts, opts.conceptId);
      setSnapshot((prev) => {
        const current = getOrInitConcept(prev.concepts, opts.conceptId);
        const nextConcept = applyExerciseOutcome(current, {
          mode: opts.mode,
          passed: opts.passed,
          hintMultiplier: opts.hintMultiplier,
          fromGame: opts.fromGame,
        });
        updatedConcept = nextConcept;

        // Track gentle recommendedReview if a skipped unit fails early
        const skipEntry = prev.unitSkips['py-unit-1'];
        if (skipEntry?.passed && !opts.passed && nextConcept.totalAttempts <= 2) {
          nextConcept.recommendedReview = true;
        }

        const eventRecord: LearningEventRecord = {
          eventId: makeEventId('attempt'),
          eventType: 'exercise_attempted',
          conceptId: opts.conceptId,
          metadata: {
            mode: opts.mode,
            hintTierMax: opts.hintTierMax,
            isFirstTry: opts.isFirstTry,
            timeToFirstActionMs: opts.timeToFirstActionMs,
            outcomeKind: opts.outcomeKind,
          },
          createdAt: new Date().toISOString(),
        };

        let nextLedger = prev.xpLedger;
        if (opts.passed) {
          const base = opts.xpBase ?? (opts.mode === 'write' || opts.mode === 'debug' ? 20 : 12);
          const xpAmount = Math.round(base * opts.hintMultiplier);
          if (xpAmount > 0) {
            nextLedger = appendIdempotentXp(prev.xpLedger, {
              eventId: opts.eventId ?? makeEventId('xp'),
              source: opts.mode,
              label: opts.xpLabel,
              amount: xpAmount,
              creditMultiplier: opts.hintMultiplier,
              createdAt: new Date().toISOString(),
            });
          }
        }

        const nextSnap: LearnerStateSnapshot = {
          ...prev,
          concepts: { ...prev.concepts, [opts.conceptId]: nextConcept },
          xpLedger: nextLedger,
          events: [eventRecord, ...prev.events].slice(0, 150),
        };
        return addMinutes(nextSnap, opts.minutesDelta ?? 0.6);
      });
      return updatedConcept;
    },
    [addMinutes, snapshot.concepts],
  );

  const markLessonStep = useCallback(
    (lessonId: string, stepIndex: number, completed = false, minutesDelta = 0.5) => {
      const lessonMeta = LESSONS.find((l) => l.id === lessonId);
      const nowIso = new Date().toISOString();
      setSnapshot((prev) => {
        const existing = prev.lessons[lessonId] ?? {
          lessonId,
          completed: false,
          currentStepIndex: 0,
          completedAt: null,
        };
        const isDone = existing.completed || completed;
        const summary = lessonMeta
          ? `Lesson ${lessonMeta.order} · ${lessonMeta.title}`
          : prev.journey?.lastActivitySummary ?? null;
        const nextSnap: LearnerStateSnapshot = {
          ...prev,
          lessons: {
            ...prev.lessons,
            [lessonId]: {
              lessonId,
              completed: isDone,
              currentStepIndex: Math.max(existing.currentStepIndex, stepIndex),
              completedAt: completed && !existing.completedAt ? nowIso : existing.completedAt,
            },
          },
          journey: {
            ...normalizeJourneyState(prev.journey, nowIso),
            lastActiveAt: nowIso,
            lastActivitySummary: summary,
          },
        };
        return addMinutes(nextSnap, minutesDelta);
      });
    },
    [addMinutes],
  );

  const saveProjectMilestone = useCallback(
    (opts: {
      projectId: string;
      milestoneId: string;
      savedCode?: string;
      visiblePassed?: boolean;
      hiddenPassed?: boolean;
      selfMarkedExplored?: boolean;
      minutesDelta?: number;
    }) => {
      setSnapshot((prev) => {
        const key = `${opts.projectId}:${opts.milestoneId}`;
        const existing = prev.projects[key] ?? {
          projectId: opts.projectId,
          milestoneId: opts.milestoneId,
          visiblePassed: false,
          hiddenPassed: false,
          selfMarkedExplored: false,
          savedCode: '',
          verifiedAt: null,
        };
        const visiblePassed = opts.visiblePassed ?? existing.visiblePassed;
        const hiddenPassed = opts.hiddenPassed ?? existing.hiddenPassed;
        const isVerified = visiblePassed && hiddenPassed;

        const nextRecord = {
          ...existing,
          visiblePassed,
          hiddenPassed,
          selfMarkedExplored: opts.selfMarkedExplored ?? existing.selfMarkedExplored,
          savedCode: opts.savedCode ?? existing.savedCode,
          verifiedAt: isVerified && !existing.verifiedAt ? new Date().toISOString() : existing.verifiedAt,
        };

        let nextLedger = prev.xpLedger;
        if (isVerified && !existing.verifiedAt) {
          nextLedger = appendIdempotentXp(prev.xpLedger, {
            eventId: `xp-proj-${opts.projectId}-${opts.milestoneId}`,
            source: 'project',
            label: `Verified ${opts.milestoneId.toUpperCase()} milestone`,
            amount: 30,
            creditMultiplier: 1,
            createdAt: new Date().toISOString(),
          });
        }

        const event: LearningEventRecord | null =
          opts.visiblePassed !== undefined
            ? {
                eventId: makeEventId('proj'),
                eventType: 'project_milestone_checked',
                conceptId: null,
                metadata: {
                  projectId: opts.projectId,
                  milestoneId: opts.milestoneId,
                  visiblePassed,
                  hiddenPassed,
                },
                createdAt: new Date().toISOString(),
              }
            : null;

        const projectMeta = getProjectById(opts.projectId);
        const nowIso = new Date().toISOString();
        const nextSnap: LearnerStateSnapshot = {
          ...prev,
          projects: { ...prev.projects, [key]: nextRecord },
          xpLedger: nextLedger,
          events: event ? [event, ...prev.events].slice(0, 150) : prev.events,
          journey: {
            ...normalizeJourneyState(prev.journey, nowIso),
            lastActiveAt: nowIso,
            lastActivitySummary: projectMeta
              ? `${projectMeta.title} · ${opts.milestoneId.toUpperCase()}`
              : prev.journey?.lastActivitySummary ?? null,
          },
        };
        return addMinutes(nextSnap, opts.minutesDelta ?? 0);
      });
    },
    [addMinutes],
  );

  const recordUnitSkipResult = useCallback((unitId: string, passed: boolean, conceptIds: string[]) => {
    setSnapshot((prev) => {
      const nextConcepts = { ...prev.concepts };
      if (passed) {
        const ids = conceptIds.length > 0 ? conceptIds : CONCEPTS.map((c) => c.id);
        for (const cid of ids) {
          const cur = getOrInitConcept(nextConcepts, cid);
          // Verified skip grants Practising, NEVER Mastered
          const nextState: MasteryState = cur.state === 'mastered' ? 'mastered' : 'practising';
          nextConcepts[cid] = { ...cur, state: nextState };
        }
      }
      const event: LearningEventRecord = {
        eventId: makeEventId('skip'),
        eventType: 'unit_skip_attempted',
        conceptId: null,
        metadata: { unitId, passed, failedLaterFirstTwo: false },
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        concepts: nextConcepts,
        unitSkips: {
          ...prev.unitSkips,
          [unitId]: {
            unitId,
            passed,
            failedLaterFirstTwo: false,
            attemptedAt: new Date().toISOString(),
          },
        },
        events: [event, ...prev.events].slice(0, 150),
      };
    });
  }, []);

  const resetAllProgress = useCallback(async () => {
    const fresh = createEmptySnapshot();
    setSnapshot(fresh);
    setDismissedSavePrompt(false);
    localStorage.removeItem(STORAGE_KEY);
    if (user && emailVerified) {
      try {
        await resetLearnerInFirestore(user.uid);
        createdAtMapRef.current = createdAtMapRef.current[`users/${sanitizeId(user.uid, 128)}`]
          ? { [`users/${sanitizeId(user.uid, 128)}`]: createdAtMapRef.current[`users/${sanitizeId(user.uid, 128)}`] }
          : {};
        writtenXpIdsRef.current.clear();
        writtenEventIdsRef.current.clear();
        lastSyncedSnapshotRef.current = null;
        setSyncStatus('synced');
      } catch (err) {
        console.error('Firestore reset error:', err);
      }
    }
    setRoute({ view: 'onboarding' });
  }, [user, emailVerified]);

  const exportHistoryJson = useCallback(() => {
    return JSON.stringify(snapshot, null, 2);
  }, [snapshot]);

  const openAuthScreen = useCallback(
    (
      returnTab: 'home' | 'learn' | 'practice' | 'projects' | 'profile' = 'home',
      initialMode: 'signin' | 'signup' = 'signin',
    ) => {
      setRoute({ view: 'auth', returnTab, initialMode });
    },
    [],
  );

  const signIn = useCallback(() => {
    setRoute((prev) => {
      const returnTab =
        prev.view === 'app'
          ? prev.tab
          : prev.view === 'lesson' || prev.view === 'concept-game' || prev.view === 'practice-session' || prev.view === 'placement'
            ? prev.returnTab
            : 'home';
      return { view: 'auth', returnTab, initialMode: 'signin' };
    });
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const signInGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const signUpEmail = useCallback(async (name: string, email: string, password: string) => {
    await signUpWithEmail(name, email, password);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await resetPasswordWithEmail(email);
  }, []);

  const resendVerification = useCallback(async () => {
    await resendVerificationEmail();
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    const verified = Boolean(auth.currentUser?.emailVerified);
    setEmailVerified(verified);
    if (verified) {
      setSyncError(null);
    }
    return verified;
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
  }, []);

  const markTabVisited = useCallback((tab: NavTab) => {
    const nowIso = new Date().toISOString();
    setSnapshot((prev) => {
      const journey = normalizeJourneyState(prev.journey, nowIso);
      if (journey.visitedTabs[tab]) return prev;
      return {
        ...prev,
        journey: {
          ...journey,
          visitedTabs: { ...journey.visitedTabs, [tab]: nowIso },
        },
      };
    });
  }, []);

  const completeTour = useCallback((tourId: NavTab) => {
    const nowIso = new Date().toISOString();
    setSnapshot((prev) => {
      const journey = normalizeJourneyState(prev.journey, nowIso);
      const completed = journey.completedTours.includes(tourId)
        ? journey.completedTours
        : [...journey.completedTours, tourId];
      const dismissed = journey.dismissedTours.filter((t) => t !== tourId);
      return {
        ...prev,
        journey: {
          ...journey,
          tourVersion: TOUR_VERSION,
          completedTours: completed,
          dismissedTours: dismissed,
        },
      };
    });
    setActiveTourId(null);
  }, []);

  const dismissTour = useCallback((tourId: NavTab) => {
    const nowIso = new Date().toISOString();
    setSnapshot((prev) => {
      const journey = normalizeJourneyState(prev.journey, nowIso);
      const dismissed = journey.dismissedTours.includes(tourId)
        ? journey.dismissedTours
        : [...journey.dismissedTours, tourId];
      return {
        ...prev,
        journey: {
          ...journey,
          tourVersion: TOUR_VERSION,
          dismissedTours: dismissed,
        },
      };
    });
    setActiveTourId(null);
  }, []);

  const startTour = useCallback((tourId: NavTab) => {
    setActiveTourId(tourId);
  }, []);

  const closeTour = useCallback(() => {
    setActiveTourId(null);
  }, []);

  const requestTourProjectView = useCallback(
    (mode: 'overview' | 'open', projectId?: string, milestoneId?: string) => {
      setTourProjectViewRequest((prev) => ({
        mode,
        projectId,
        milestoneId,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [],
  );

  const clearTourProjectViewRequest = useCallback(() => {
    setTourProjectViewRequest(null);
  }, []);

  const today = todayIsoDate();
  const todayMinutes = Math.round((snapshot.dailyMinutes[today]?.minutes ?? 0) * 10) / 10;
  const dueReviews = getDueReviewQueue(snapshot.concepts, today);
  const totalXp = snapshot.xpLedger.reduce((sum, entry) => sum + entry.amount, 0);
  const lesson1Done = Boolean(snapshot.lessons['py-u1-l1']?.completed);
  const showSavePromptBanner = !user && lesson1Done && !dismissedSavePrompt;
  const nextMove = computeNextMove(snapshot, dueReviews.length);
  const lastActivityLabel = formatLastActivityLabel(snapshot);

  return (
    <LearnerContext.Provider
      value={{
        user,
        authReady,
        emailVerified,
        syncStatus,
        syncError,
        snapshot,
        route,
        setRoute,
        dueReviews,
        todayMinutes,
        totalXp,
        signIn,
        openAuthScreen,
        signInEmail,
        signInGoogle,
        signUpEmail,
        sendPasswordReset,
        resendVerification,
        refreshVerificationStatus,
        signOutUser,
        completeOnboarding,
        updatePreferences,
        changeDailyGoal,
        recordExerciseAttempt,
        recordEvent,
        markLessonStep,
        saveProjectMilestone,
        recordUnitSkipResult,
        resetAllProgress,
        exportHistoryJson,
        showSavePromptBanner,
        dismissSavePromptBanner: () => setDismissedSavePrompt(true),
        nextMove,
        returningAfterBreak,
        lastActivityLabel,
        dismissWelcomeBack: () => setReturningAfterBreak(false),
        activeTourId,
        startTour,
        closeTour,
        completeTour,
        dismissTour,
        markTabVisited,
        tourProjectViewRequest,
        requestTourProjectView,
        clearTourProjectViewRequest,
      }}
    >
      {children}
    </LearnerContext.Provider>
  );
};

export function useLearner() {
  const ctx = useContext(LearnerContext);
  if (!ctx) throw new Error('useLearner must be used inside LearnerProvider');
  return ctx;
}
