import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { createEmptySnapshot } from '../engine/mastery.ts';
import { normalizeJourneyState } from '../engine/trailGuide.ts';
import type {
  ConceptProgressRecord,
  DailyMinutesRecord,
  ExperiencePrior,
  GoalId,
  LearnerStateSnapshot,
  LearningEventRecord,
  LessonProgressRecord,
  MasteryState,
  ProjectMilestoneRecord,
  UnitSkipRecord,
  XpLedgerEntry,
} from '../types/cantoon.ts';

// ── Blueprint-synced validation constants ─────────────────────────
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const VALID_GOALS = new Set<GoalId>(['scratch', 'web', 'data', 'app', 'systems']);
const VALID_EXPERIENCE = new Set<ExperiencePrior>(['brand-new', 'basics', 'small-things', 'other-lang']);
const VALID_MASTERY = new Set<MasteryState>(['not-started', 'getting-comfortable', 'practising', 'mastered']);
const VALID_GOAL_MINUTES = new Set([5, 10, 15, 20]);
const VALID_EVENT_TYPES = new Set<LearningEventRecord['eventType']>([
  'exercise_attempted',
  'hint_opened',
  'refresher_shown',
  'spaced_review_completed',
  'unit_skip_attempted',
  'project_milestone_checked',
  'xp_ledger_written',
  'system_timeout',
]);

export function sanitizeId(raw: string, maxLen = 80): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned.length > 0 && SAFE_ID_PATTERN.test(cleaned) ? cleaned : 'item';
}

function clampStr(raw: unknown, maxLen: number, fallback = ''): string {
  return (typeof raw === 'string' ? raw : fallback).slice(0, maxLen);
}

function clampOptionalStr(raw: unknown, maxLen: number): string | null {
  if (raw === null || raw === undefined) return null;
  return typeof raw === 'string' ? raw.slice(0, maxLen) : null;
}

function clampInt(raw: unknown, min: number, max: number, fallback = min): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : fallback;
  return Math.max(min, Math.min(max, n));
}

function clampNum(raw: unknown, min: number, max: number, fallback = min): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeGoalMinutes(raw: unknown, fallback: 5 | 10 | 15 | 20 = 10): 5 | 10 | 15 | 20 {
  const n = typeof raw === 'number' ? Math.round(raw) : fallback;
  return VALID_GOAL_MINUTES.has(n) ? (n as 5 | 10 | 15 | 20) : fallback;
}

function sanitizeMetadata(raw: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw).slice(0, 16);
  const out: Record<string, unknown> = {};
  for (const [k, v] of entries) {
    const key = k.slice(0, 40);
    if (typeof v === 'string') out[key] = v.slice(0, 160);
    else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
    else if (typeof v === 'boolean' || v === null) out[key] = v;
    else out[key] = String(v).slice(0, 160);
  }
  return out;
}

function projectDocKey(projectId: string, milestoneId: string): string {
  return sanitizeId(`${projectId}__${milestoneId}`, 128);
}

// ── Profile Hydration (one-time bounded reads) ────────────────────
export interface LoadedFirestoreState {
  exists: boolean;
  snapshot: LearnerStateSnapshot;
  createdAtMap: Record<string, unknown>;
}

export async function loadLearnerFromFirestore(uid: string): Promise<LoadedFirestoreState> {
  const safeUid = sanitizeId(uid, 128);
  const profilePath = `users/${safeUid}`;
  const empty = createEmptySnapshot();

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!profileSnap.exists()) {
    return { exists: false, snapshot: empty, createdAtMap: {} };
  }

  const p = profileSnap.data();
  const snapshot: LearnerStateSnapshot = {
    preferences: {
      onboardingCompleted: Boolean(p.onboardingCompleted),
      selectedGoal: VALID_GOALS.has(p.selectedGoal) ? p.selectedGoal : empty.preferences.selectedGoal,
      experiencePrior: VALID_EXPERIENCE.has(p.experiencePrior)
        ? p.experiencePrior
        : empty.preferences.experiencePrior,
      activeTrackId: clampStr(p.activeTrackId, 80, 'python-beginner'),
      dailyGoalMinutes: sanitizeGoalMinutes(p.dailyGoalMinutes, 10),
      pendingDailyGoalMinutes:
        p.pendingDailyGoalMinutes === null || p.pendingDailyGoalMinutes === undefined
          ? null
          : sanitizeGoalMinutes(p.pendingDailyGoalMinutes, 10),
      pendingGoalEffectiveDate: clampOptionalStr(p.pendingGoalEffectiveDate, 20),
      streakEnabled: Boolean(p.streakEnabled),
      streakDays: clampInt(p.streakDays, 0, 10000, 0),
      graceDayUsedWeek: clampOptionalStr(p.graceDayUsedWeek, 20),
      lastGoalMetDate: clampOptionalStr(p.lastGoalMetDate, 20),
      editorFontSize: clampInt(p.editorFontSize, 13, 18, 14),
      editorTabSize: p.editorTabSize === 2 ? 2 : 4,
      editorLineNumbers: p.editorLineNumbers !== undefined ? Boolean(p.editorLineNumbers) : true,
      editorDarkWell: Boolean(p.editorDarkWell),
      reduceMotion: Boolean(p.reduceMotion),
      soundEnabled: Boolean(p.soundEnabled),
    },
    concepts: {},
    lessons: {},
    xpLedger: [],
    dailyMinutes: {},
    projects: {},
    events: [],
    unitSkips: {},
    journey: p.journey ? normalizeJourneyState(p.journey as LearnerStateSnapshot['journey']) : empty.journey,
  };

  const createdAtMap: Record<string, unknown> = {
    [profilePath]: p.createdAt,
  };

  const loadSub = async (sub: string, maxDocs: number) => {
    const subPath = `users/${safeUid}/${sub}`;
    try {
      const q = query(
        collection(db, 'users', safeUid, sub),
        where('ownerId', '==', safeUid),
        limit(maxDocs),
      );
      return await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, subPath);
    }
  };

  const [conceptsSnap, lessonsSnap, projectsSnap, xpSnap, dailySnap, skipsSnap, eventsSnap] =
    await Promise.all([
      loadSub('concepts', 50),
      loadSub('lessons', 50),
      loadSub('projects', 50),
      loadSub('xpLedger', 100),
      loadSub('dailyMinutes', 90),
      loadSub('unitSkips', 20),
      loadSub('events', 50),
    ]);

  conceptsSnap.forEach((d) => {
    const data = d.data();
    const conceptId = clampStr(data.conceptId, 80, d.id);
    snapshot.concepts[conceptId] = {
      conceptId,
      state: VALID_MASTERY.has(data.state) ? data.state : 'not-started',
      predictPasses: clampInt(data.predictPasses, 0, 100000, 0),
      arrangePasses: clampInt(data.arrangePasses, 0, 100000, 0),
      modifyPasses: clampInt(data.modifyPasses, 0, 100000, 0),
      producePasses: clampInt(data.producePasses, 0, 100000, 0),
      firstProducePassAt: clampOptionalStr(data.firstProducePassAt, 40),
      lastProducePassAt: clampOptionalStr(data.lastProducePassAt, 40),
      consecutiveMisses: clampInt(data.consecutiveMisses, 0, 100000, 0),
      totalAttempts: clampInt(data.totalAttempts, 0, 100000, 0),
      unassistedBugFixes: clampInt(data.unassistedBugFixes, 0, 100000, 0),
      reviewIntervalIndex: clampInt(data.reviewIntervalIndex, 0, 10, 0),
      nextReviewDate: clampOptionalStr(data.nextReviewDate, 20),
      recommendedReview: Boolean(data.recommendedReview),
    };
    createdAtMap[`concepts/${d.id}`] = data.createdAt;
  });

  lessonsSnap.forEach((d) => {
    const data = d.data();
    const lessonId = clampStr(data.lessonId, 80, d.id);
    snapshot.lessons[lessonId] = {
      lessonId,
      completed: Boolean(data.completed),
      currentStepIndex: clampInt(data.currentStepIndex, 0, 200, 0),
      completedAt: clampOptionalStr(data.completedAt, 40),
    };
    createdAtMap[`lessons/${d.id}`] = data.createdAt;
  });

  projectsSnap.forEach((d) => {
    const data = d.data();
    const projectId = clampStr(data.projectId, 80);
    const milestoneId = clampStr(data.milestoneId, 80);
    snapshot.projects[`${projectId}:${milestoneId}`] = {
      projectId,
      milestoneId,
      visiblePassed: Boolean(data.visiblePassed),
      hiddenPassed: Boolean(data.hiddenPassed),
      selfMarkedExplored: Boolean(data.selfMarkedExplored),
      savedCode: clampStr(data.savedCode, 12000),
      verifiedAt: clampOptionalStr(data.verifiedAt, 40),
    };
    createdAtMap[`projects/${d.id}`] = data.createdAt;
  });

  const xpItems: XpLedgerEntry[] = [];
  xpSnap.forEach((d) => {
    const data = d.data();
    xpItems.push({
      eventId: clampStr(data.eventId, 120, d.id),
      source: clampStr(data.source, 80, 'exercise'),
      label: clampStr(data.label, 160, 'Verified exercise'),
      amount: clampInt(data.amount, 0, 500, 0),
      creditMultiplier: clampNum(data.creditMultiplier, 0, 1, 1),
      createdAt: clampStr(data.createdAtIso, 40, new Date().toISOString()),
    });
  });
  snapshot.xpLedger = xpItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  dailySnap.forEach((d) => {
    const data = d.data();
    const date = clampStr(data.date, 20, d.id);
    snapshot.dailyMinutes[date] = {
      date,
      minutes: clampNum(data.minutes, 0, 1440, 0),
      goalMinutesSnapshot: sanitizeGoalMinutes(data.goalMinutesSnapshot, 10),
    };
    createdAtMap[`dailyMinutes/${d.id}`] = data.createdAt;
  });

  skipsSnap.forEach((d) => {
    const data = d.data();
    const unitId = clampStr(data.unitId, 80, d.id);
    snapshot.unitSkips[unitId] = {
      unitId,
      passed: Boolean(data.passed),
      failedLaterFirstTwo: Boolean(data.failedLaterFirstTwo),
      attemptedAt: clampStr(data.attemptedAt, 40, new Date().toISOString()),
    };
    createdAtMap[`unitSkips/${d.id}`] = data.createdAt;
  });

  const eventItems: LearningEventRecord[] = [];
  eventsSnap.forEach((d) => {
    const data = d.data();
    const evType = VALID_EVENT_TYPES.has(data.eventType) ? data.eventType : 'exercise_attempted';
    eventItems.push({
      eventId: clampStr(data.eventId, 120, d.id),
      eventType: evType,
      conceptId: clampOptionalStr(data.conceptId, 80),
      metadata:
        data.metadata && typeof data.metadata === 'object'
          ? (data.metadata as Record<string, unknown>)
          : {},
      createdAt: clampStr(data.createdAtIso, 40, new Date().toISOString()),
    });
  });
  snapshot.events = eventItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { exists: true, snapshot, createdAtMap };
}

// ── Diff-Only Batched Sync ────────────────────────────────────────
function jsonEq(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sanitizeJourneyPayload(journey: LearnerStateSnapshot['journey']) {
  const j = normalizeJourneyState(journey);
  return {
    lastActiveAt: clampStr(j.lastActiveAt, 40, new Date().toISOString()),
    visitedTabs: j.visitedTabs,
    completedTours: j.completedTours.slice(0, 20),
    dismissedTours: j.dismissedTours.slice(0, 20),
    tourVersion: clampInt(j.tourVersion, 0, 100, 1),
    lastActivitySummary: clampOptionalStr(j.lastActivitySummary ?? null, 160),
  };
}

function buildProfileWritePayload(
  safeUid: string,
  displayName: string,
  prefs: LearnerStateSnapshot['preferences'],
  journey?: LearnerStateSnapshot['journey'],
  existingCreatedAt?: unknown,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    ownerId: safeUid,
    displayName: clampStr(displayName, 80, 'Learner'),
    onboardingCompleted: Boolean(prefs.onboardingCompleted),
    selectedGoal: VALID_GOALS.has(prefs.selectedGoal) ? prefs.selectedGoal : 'scratch',
    experiencePrior: VALID_EXPERIENCE.has(prefs.experiencePrior) ? prefs.experiencePrior : 'brand-new',
    activeTrackId: clampStr(prefs.activeTrackId, 80, 'python-beginner'),
    dailyGoalMinutes: sanitizeGoalMinutes(prefs.dailyGoalMinutes, 10),
    pendingDailyGoalMinutes:
      prefs.pendingDailyGoalMinutes === null ? null : sanitizeGoalMinutes(prefs.pendingDailyGoalMinutes, 10),
    pendingGoalEffectiveDate: clampOptionalStr(prefs.pendingGoalEffectiveDate, 20),
    streakEnabled: Boolean(prefs.streakEnabled),
    streakDays: clampInt(prefs.streakDays, 0, 10000, 0),
    graceDayUsedWeek: clampOptionalStr(prefs.graceDayUsedWeek, 20),
    lastGoalMetDate: clampOptionalStr(prefs.lastGoalMetDate, 20),
    editorFontSize: clampInt(prefs.editorFontSize, 13, 18, 14),
    editorTabSize: prefs.editorTabSize === 2 ? 2 : 4,
    editorLineNumbers: Boolean(prefs.editorLineNumbers),
    editorDarkWell: Boolean(prefs.editorDarkWell),
    reduceMotion: Boolean(prefs.reduceMotion),
    soundEnabled: Boolean(prefs.soundEnabled),
    journey: sanitizeJourneyPayload(journey),
    updatedAt: serverTimestamp(),
  };
  if (existingCreatedAt !== undefined) {
    base.createdAt = existingCreatedAt;
  } else {
    base.createdAt = serverTimestamp();
  }
  return base;
}

export async function syncLearnerToFirestore(opts: {
  uid: string;
  email: string | null;
  displayName: string;
  prevSnapshot: LearnerStateSnapshot | null;
  nextSnapshot: LearnerStateSnapshot;
  createdAtMap: Record<string, unknown>;
  writtenXpIds: Set<string>;
  writtenEventIds: Set<string>;
}): Promise<void> {
  const safeUid = sanitizeId(opts.uid, 128);
  const profilePath = `users/${safeUid}`;
  const prev = opts.prevSnapshot;
  const next = opts.nextSnapshot;

  // 1. Ensure parent /users/{uid} exists BEFORE writing any subcollection docs (Master Gate).
  const profileExistsInDb = opts.createdAtMap[profilePath] !== undefined;
  const prefsChanged =
    !prev || !jsonEq(prev.preferences, next.preferences) || !jsonEq(prev.journey, next.journey);

  if (!profileExistsInDb) {
    try {
      await setDoc(
        doc(db, 'users', safeUid),
        buildProfileWritePayload(safeUid, opts.displayName, next.preferences, next.journey),
      );
      const refreshed = await getDoc(doc(db, 'users', safeUid));
      if (refreshed.exists()) {
        opts.createdAtMap[profilePath] = refreshed.data().createdAt;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }

    // Store isolated PII email document under /users/{uid}/private/info
    const trimmedEmail = (opts.email ?? '').trim().slice(0, 254);
    if (trimmedEmail && EMAIL_PATTERN.test(trimmedEmail)) {
      const piiPath = `users/${safeUid}/private/info`;
      try {
        await setDoc(doc(db, 'users', safeUid, 'private', 'info'), {
          ownerId: safeUid,
          email: trimmedEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, piiPath);
      }
    }
  } else if (prefsChanged) {
    const updateData = buildProfileWritePayload(
      safeUid,
      opts.displayName,
      next.preferences,
      next.journey,
      opts.createdAtMap[profilePath],
    );
    delete updateData.ownerId;
    delete updateData.createdAt;
    try {
      await updateDoc(doc(db, 'users', safeUid), updateData as Record<string, FieldValue | string | number | boolean | null | Record<string, unknown>>);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  }

  // 2. Collect changed subcollection mutations into bounded batches.
  type PendingOp = {
    path: string;
    run: (batch: ReturnType<typeof writeBatch>) => void;
    onSuccess?: () => void;
  };
  const ops: PendingOp[] = [];

  for (const [cid, record] of Object.entries(next.concepts)) {
    const safeCid = sanitizeId(cid, 80);
    if (prev && jsonEq(prev.concepts[cid], record)) continue;
    const ref = doc(db, 'users', safeUid, 'concepts', safeCid);
    const cacheKey = `concepts/${safeCid}`;
    const hasCreatedAt = opts.createdAtMap[cacheKey] !== undefined;
    const payload = buildConceptPayload(safeUid, safeCid, record);
    ops.push({
      path: `users/${safeUid}/${cacheKey}`,
      run: (batch) => {
        if (hasCreatedAt) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, { ...payload, ownerId: safeUid, conceptId: safeCid, createdAt: serverTimestamp() });
        }
      },
      onSuccess: () => {
        if (!hasCreatedAt) opts.createdAtMap[cacheKey] = true;
      },
    });
  }

  for (const [lid, record] of Object.entries(next.lessons)) {
    const safeLid = sanitizeId(lid, 80);
    if (prev && jsonEq(prev.lessons[lid], record)) continue;
    const ref = doc(db, 'users', safeUid, 'lessons', safeLid);
    const cacheKey = `lessons/${safeLid}`;
    const hasCreatedAt = opts.createdAtMap[cacheKey] !== undefined;
    const payload = buildLessonPayload(record);
    ops.push({
      path: `users/${safeUid}/${cacheKey}`,
      run: (batch) => {
        if (hasCreatedAt) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, { ...payload, ownerId: safeUid, lessonId: safeLid, createdAt: serverTimestamp() });
        }
      },
      onSuccess: () => {
        if (!hasCreatedAt) opts.createdAtMap[cacheKey] = true;
      },
    });
  }

  for (const [key, record] of Object.entries(next.projects)) {
    if (prev && jsonEq(prev.projects[key], record)) continue;
    const docId = projectDocKey(record.projectId, record.milestoneId);
    const ref = doc(db, 'users', safeUid, 'projects', docId);
    const cacheKey = `projects/${docId}`;
    const hasCreatedAt = opts.createdAtMap[cacheKey] !== undefined;
    const payload = buildProjectPayload(record);
    ops.push({
      path: `users/${safeUid}/${cacheKey}`,
      run: (batch) => {
        if (hasCreatedAt) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, {
            ...payload,
            ownerId: safeUid,
            projectId: sanitizeId(record.projectId, 80),
            milestoneId: sanitizeId(record.milestoneId, 80),
            createdAt: serverTimestamp(),
          });
        }
      },
      onSuccess: () => {
        if (!hasCreatedAt) opts.createdAtMap[cacheKey] = true;
      },
    });
  }

  for (const [dateKey, record] of Object.entries(next.dailyMinutes)) {
    if (!DATE_PATTERN.test(dateKey)) continue;
    if (prev && jsonEq(prev.dailyMinutes[dateKey], record)) continue;
    const ref = doc(db, 'users', safeUid, 'dailyMinutes', dateKey);
    const cacheKey = `dailyMinutes/${dateKey}`;
    const hasCreatedAt = opts.createdAtMap[cacheKey] !== undefined;
    const payload = buildDailyPayload(record);
    ops.push({
      path: `users/${safeUid}/${cacheKey}`,
      run: (batch) => {
        if (hasCreatedAt) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, { ...payload, ownerId: safeUid, date: dateKey, createdAt: serverTimestamp() });
        }
      },
      onSuccess: () => {
        if (!hasCreatedAt) opts.createdAtMap[cacheKey] = true;
      },
    });
  }

  for (const [uidKey, record] of Object.entries(next.unitSkips)) {
    const safeUnitId = sanitizeId(uidKey, 80);
    if (prev && jsonEq(prev.unitSkips[uidKey], record)) continue;
    const ref = doc(db, 'users', safeUid, 'unitSkips', safeUnitId);
    const cacheKey = `unitSkips/${safeUnitId}`;
    const hasCreatedAt = opts.createdAtMap[cacheKey] !== undefined;
    const payload = buildUnitSkipPayload(record);
    ops.push({
      path: `users/${safeUid}/${cacheKey}`,
      run: (batch) => {
        if (hasCreatedAt) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, { ...payload, ownerId: safeUid, unitId: safeUnitId, createdAt: serverTimestamp() });
        }
      },
      onSuccess: () => {
        if (!hasCreatedAt) opts.createdAtMap[cacheKey] = true;
      },
    });
  }

  // Append-only XP ledger entries (newest entries only, never updated).
  for (const entry of next.xpLedger.slice(0, 50)) {
    const safeEid = sanitizeId(entry.eventId, 120);
    if (opts.writtenXpIds.has(safeEid)) continue;
    const ref = doc(db, 'users', safeUid, 'xpLedger', safeEid);
    ops.push({
      path: `users/${safeUid}/xpLedger/${safeEid}`,
      run: (batch) => {
        batch.set(ref, {
          ownerId: safeUid,
          eventId: safeEid,
          source: clampStr(entry.source, 80, 'exercise'),
          label: clampStr(entry.label, 160, 'Verified exercise'),
          amount: clampInt(entry.amount, 0, 500, 0),
          creditMultiplier: clampNum(entry.creditMultiplier, 0, 1, 1),
          createdAtIso: clampStr(entry.createdAt, 40, new Date().toISOString()),
          createdAt: serverTimestamp(),
        });
      },
      onSuccess: () => {
        opts.writtenXpIds.add(safeEid);
      },
    });
  }

  // Append-only learning events (bounded to recent 25 unsent per sync).
  let eventsAdded = 0;
  for (const ev of next.events) {
    if (eventsAdded >= 25) break;
    const safeEid = sanitizeId(ev.eventId, 120);
    if (opts.writtenEventIds.has(safeEid)) continue;
    const ref = doc(db, 'users', safeUid, 'events', safeEid);
    eventsAdded += 1;
    ops.push({
      path: `users/${safeUid}/events/${safeEid}`,
      run: (batch) => {
        batch.set(ref, {
          ownerId: safeUid,
          eventId: safeEid,
          eventType: VALID_EVENT_TYPES.has(ev.eventType) ? ev.eventType : 'exercise_attempted',
          conceptId: ev.conceptId ? sanitizeId(ev.conceptId, 80) : null,
          metadata: sanitizeMetadata(ev.metadata),
          createdAtIso: clampStr(ev.createdAt, 40, new Date().toISOString()),
          createdAt: serverTimestamp(),
        });
      },
      onSuccess: () => {
        opts.writtenEventIds.add(safeEid);
      },
    });
  }

  if (ops.length === 0) return;

  // Commit in chunks safely below Firestore's 500-write batch limit.
  const CHUNK_SIZE = 300;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) op.run(batch);
    try {
      await batch.commit();
      for (const op of chunk) op.onSuccess?.();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path ?? profilePath);
    }
  }
}

function buildConceptPayload(safeUid: string, safeCid: string, r: ConceptProgressRecord) {
  void safeUid;
  void safeCid;
  return {
    state: VALID_MASTERY.has(r.state) ? r.state : 'not-started',
    predictPasses: clampInt(r.predictPasses, 0, 100000, 0),
    arrangePasses: clampInt(r.arrangePasses, 0, 100000, 0),
    modifyPasses: clampInt(r.modifyPasses, 0, 100000, 0),
    producePasses: clampInt(r.producePasses, 0, 100000, 0),
    firstProducePassAt: clampOptionalStr(r.firstProducePassAt, 40),
    lastProducePassAt: clampOptionalStr(r.lastProducePassAt, 40),
    consecutiveMisses: clampInt(r.consecutiveMisses, 0, 100000, 0),
    totalAttempts: clampInt(r.totalAttempts, 0, 100000, 0),
    unassistedBugFixes: clampInt(r.unassistedBugFixes, 0, 100000, 0),
    reviewIntervalIndex: clampInt(r.reviewIntervalIndex, 0, 10, 0),
    nextReviewDate: clampOptionalStr(r.nextReviewDate, 20),
    recommendedReview: Boolean(r.recommendedReview),
    updatedAt: serverTimestamp(),
  };
}

function buildLessonPayload(r: LessonProgressRecord) {
  return {
    completed: Boolean(r.completed),
    currentStepIndex: clampInt(r.currentStepIndex, 0, 200, 0),
    completedAt: clampOptionalStr(r.completedAt, 40),
    updatedAt: serverTimestamp(),
  };
}

function buildProjectPayload(r: ProjectMilestoneRecord) {
  return {
    visiblePassed: Boolean(r.visiblePassed),
    hiddenPassed: Boolean(r.hiddenPassed),
    selfMarkedExplored: Boolean(r.selfMarkedExplored),
    savedCode: clampStr(r.savedCode, 12000),
    verifiedAt: clampOptionalStr(r.verifiedAt, 40),
    updatedAt: serverTimestamp(),
  };
}

function buildDailyPayload(r: DailyMinutesRecord) {
  return {
    minutes: clampNum(r.minutes, 0, 1440, 0),
    goalMinutesSnapshot: sanitizeGoalMinutes(r.goalMinutesSnapshot, 10),
    updatedAt: serverTimestamp(),
  };
}

function buildUnitSkipPayload(r: UnitSkipRecord) {
  return {
    passed: Boolean(r.passed),
    failedLaterFirstTwo: Boolean(r.failedLaterFirstTwo),
    attemptedAt: clampStr(r.attemptedAt, 40, new Date().toISOString()),
    updatedAt: serverTimestamp(),
  };
}

// ── Full Reset in Firestore ───────────────────────────────────────
export async function resetLearnerInFirestore(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid, 128);
  const subs = ['concepts', 'lessons', 'projects', 'xpLedger', 'dailyMinutes', 'unitSkips', 'events'];
  for (const sub of subs) {
    const subPath = `users/${safeUid}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', safeUid, sub), where('ownerId', '==', safeUid), limit(200)),
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, subPath);
    }
  }
}
