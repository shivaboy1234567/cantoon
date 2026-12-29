import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authFetch,
  logOut,
  resetPasswordWithEmail,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/firebase.ts';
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
import { CONCEPTS } from '../data/curriculum.ts';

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
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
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
}

const LearnerContext = createContext<LearnerContextValue | null>(null);

export const LearnerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<LearnerStateSnapshot>(() => loadLocalSnapshot());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'saving' | 'synced' | 'error'>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [dismissedSavePrompt, setDismissedSavePrompt] = useState(false);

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

  // Firebase Auth listener & Cloud SQL hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        hasHydratedRemoteRef.current = false;
        setSyncStatus('local');
        setSyncError(null);
        return;
      }

      setSyncStatus('saving');
      try {
        const res = await authFetch('/api/learner/state');
        if (!res.ok) throw new Error('Failed to load cloud state');
        const remote = (await res.json()) as LearnerStateSnapshot;
        const today = todayIsoDate();
        remote.preferences = applyPendingDailyGoal(remote.preferences, today);

        const remoteHasProgress =
          remote.preferences.onboardingCompleted ||
          remote.xpLedger.length > 0 ||
          Object.keys(remote.concepts).length > 0 ||
          Object.keys(remote.lessons).length > 0;

        setSnapshot((local) => {
          const localHasProgress =
            local.preferences.onboardingCompleted ||
            local.xpLedger.length > 0 ||
            Object.keys(local.concepts).length > 0;

          if (!remoteHasProgress && localHasProgress) {
            // Upload local guest progress once to newly signed-in account
            void authFetch('/api/learner/state', {
              method: 'PUT',
              body: JSON.stringify(local),
            }).catch(() => {});
            return local;
          }
          if (remoteHasProgress) {
            return remote;
          }
          return local;
        });

        hasHydratedRemoteRef.current = true;
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        console.error('Cloud hydration error:', err);
        setSyncStatus('error');
        setSyncError('Progress saved locally. Cloud sync will retry on your next change.');
      }
    });
    return () => unsub();
  }, []);

  // Debounced Cloud SQL sync whenever snapshot changes for authenticated user
  useEffect(() => {
    if (!user || !hasHydratedRemoteRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    setSyncStatus('saving');
    syncTimerRef.current = setTimeout(async () => {
      try {
        const res = await authFetch('/api/learner/state', {
          method: 'PUT',
          body: JSON.stringify(snapshot),
        });
        if (!res.ok) throw new Error('Sync request failed');
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        console.error('Cloud sync error:', err);
        setSyncStatus('error');
        setSyncError('Could not reach cloud save right now. Changes are kept locally.');
      }
    }, 1000);
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [snapshot, user]);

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
    }): ConceptProgressRecord => {
      let updatedConcept = getOrInitConcept(snapshot.concepts, opts.conceptId);
      setSnapshot((prev) => {
        const current = getOrInitConcept(prev.concepts, opts.conceptId);
        const nextConcept = applyExerciseOutcome(current, {
          mode: opts.mode,
          passed: opts.passed,
          hintMultiplier: opts.hintMultiplier,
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
      setSnapshot((prev) => {
        const existing = prev.lessons[lessonId] ?? {
          lessonId,
          completed: false,
          currentStepIndex: 0,
          completedAt: null,
        };
        const isDone = existing.completed || completed;
        const nextSnap: LearnerStateSnapshot = {
          ...prev,
          lessons: {
            ...prev.lessons,
            [lessonId]: {
              lessonId,
              completed: isDone,
              currentStepIndex: Math.max(existing.currentStepIndex, stepIndex),
              completedAt: completed && !existing.completedAt ? new Date().toISOString() : existing.completedAt,
            },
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

        const nextSnap: LearnerStateSnapshot = {
          ...prev,
          projects: { ...prev.projects, [key]: nextRecord },
          xpLedger: nextLedger,
          events: event ? [event, ...prev.events].slice(0, 150) : prev.events,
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
    if (user) {
      try {
        await authFetch('/api/learner/reset', { method: 'POST' });
        setSyncStatus('synced');
      } catch (err) {
        console.error('Cloud reset error:', err);
      }
    }
    setRoute({ view: 'onboarding' });
  }, [user]);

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

  const signUpEmail = useCallback(async (name: string, email: string, password: string) => {
    await signUpWithEmail(name, email, password);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await resetPasswordWithEmail(email);
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
  }, []);

  const today = todayIsoDate();
  const todayMinutes = Math.round((snapshot.dailyMinutes[today]?.minutes ?? 0) * 10) / 10;
  const dueReviews = getDueReviewQueue(snapshot.concepts, today);
  const totalXp = snapshot.xpLedger.reduce((sum, entry) => sum + entry.amount, 0);
  const lesson1Done = Boolean(snapshot.lessons['py-u1-l1']?.completed);
  const showSavePromptBanner = !user && lesson1Done && !dismissedSavePrompt;

  return (
    <LearnerContext.Provider
      value={{
        user,
        authReady,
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
        signUpEmail,
        sendPasswordReset,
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
