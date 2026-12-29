import { eq, desc, and } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  learnerProfiles,
  conceptProgress,
  lessonProgress,
  xpLedger,
  dailyPracticeMinutes,
  projectProgress,
  learningEvents,
  unitSkips,
} from './schema.ts';
import type {
  LearnerStateSnapshot,
  LearnerPreferences,
  ConceptProgressRecord,
  LessonProgressRecord,
  ProjectMilestoneRecord,
  XpLedgerEntry,
  LearningEventRecord,
  UnitSkipRecord,
  DailyMinutesRecord,
  GoalId,
  ExperiencePrior,
  MasteryState,
} from '../types/cantoon.ts';

function sanitizeError(label: string, error: unknown): Error {
  console.error(`${label}:`, error);
  return new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const safeName = (displayName || email.split('@')[0] || 'Learner').slice(0, 80);
    const [user] = await db
      .insert(users)
      .values({ uid, email, displayName: safeName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName: safeName, updatedAt: new Date() },
      })
      .returning();

    await db
      .insert(learnerProfiles)
      .values({ userId: user.id })
      .onConflictDoNothing();

    return user;
  } catch (error) {
    throw sanitizeError('Database user upsert failed', error);
  }
}

export async function loadLearnerSnapshot(uid: string, email: string, displayName?: string): Promise<LearnerStateSnapshot> {
  try {
    const user = await getOrCreateUser(uid, email, displayName);

    const [
      profileRows,
      conceptRows,
      lessonRows,
      ledgerRows,
      dailyRows,
      projectRows,
      eventRows,
      skipRows,
    ] = await Promise.all([
      db.select().from(learnerProfiles).where(eq(learnerProfiles.userId, user.id)).limit(1),
      db.select().from(conceptProgress).where(eq(conceptProgress.userId, user.id)),
      db.select().from(lessonProgress).where(eq(lessonProgress.userId, user.id)),
      db
        .select()
        .from(xpLedger)
        .where(eq(xpLedger.userId, user.id))
        .orderBy(desc(xpLedger.createdAt))
        .limit(120),
      db
        .select()
        .from(dailyPracticeMinutes)
        .where(eq(dailyPracticeMinutes.userId, user.id))
        .limit(60),
      db.select().from(projectProgress).where(eq(projectProgress.userId, user.id)),
      db
        .select()
        .from(learningEvents)
        .where(eq(learningEvents.userId, user.id))
        .orderBy(desc(learningEvents.createdAt))
        .limit(150),
      db.select().from(unitSkips).where(eq(unitSkips.userId, user.id)),
    ]);

    const profile = profileRows[0];
    const preferences: LearnerPreferences = {
      onboardingCompleted: profile?.onboardingCompleted ?? false,
      selectedGoal: (profile?.selectedGoal as GoalId) ?? 'scratch',
      experiencePrior: (profile?.experiencePrior as ExperiencePrior) ?? 'brand-new',
      activeTrackId: profile?.activeTrackId ?? 'python-beginner',
      dailyGoalMinutes: ([5, 10, 15, 20].includes(profile?.dailyGoalMinutes ?? 10)
        ? profile?.dailyGoalMinutes
        : 10) as 5 | 10 | 15 | 20,
      pendingDailyGoalMinutes: profile?.pendingDailyGoalMinutes
        ? ([5, 10, 15, 20].includes(profile.pendingDailyGoalMinutes)
            ? (profile.pendingDailyGoalMinutes as 5 | 10 | 15 | 20)
            : null)
        : null,
      pendingGoalEffectiveDate: profile?.pendingGoalEffectiveDate ?? null,
      streakEnabled: profile?.streakEnabled ?? false,
      streakDays: profile?.streakDays ?? 0,
      graceDayUsedWeek: profile?.graceDayUsedWeek ?? null,
      lastGoalMetDate: profile?.lastGoalMetDate ?? null,
      editorFontSize: profile?.editorFontSize ?? 14,
      editorTabSize: profile?.editorTabSize === 2 ? 2 : 4,
      editorLineNumbers: profile?.editorLineNumbers ?? true,
      editorDarkWell: profile?.editorDarkWell ?? false,
      reduceMotion: profile?.reduceMotion ?? false,
      soundEnabled: profile?.soundEnabled ?? false,
    };

    const concepts: Record<string, ConceptProgressRecord> = {};
    for (const r of conceptRows) {
      concepts[r.conceptId] = {
        conceptId: r.conceptId,
        state: (r.state as MasteryState) ?? 'not-started',
        predictPasses: r.predictPasses,
        arrangePasses: r.arrangePasses,
        modifyPasses: r.modifyPasses,
        producePasses: r.producePasses,
        firstProducePassAt: r.firstProducePassAt ? r.firstProducePassAt.toISOString() : null,
        lastProducePassAt: r.lastProducePassAt ? r.lastProducePassAt.toISOString() : null,
        consecutiveMisses: r.consecutiveMisses,
        totalAttempts: r.totalAttempts,
        unassistedBugFixes: r.unassistedBugFixes,
        reviewIntervalIndex: r.reviewIntervalIndex,
        nextReviewDate: r.nextReviewDate ?? null,
        recommendedReview: r.recommendedReview,
      };
    }

    const lessons: Record<string, LessonProgressRecord> = {};
    for (const r of lessonRows) {
      lessons[r.lessonId] = {
        lessonId: r.lessonId,
        completed: r.completed,
        currentStepIndex: r.currentStepIndex,
        completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      };
    }

    const dailyMinutes: Record<string, DailyMinutesRecord> = {};
    for (const r of dailyRows) {
      dailyMinutes[r.date] = {
        date: r.date,
        minutes: r.minutes,
        goalMinutesSnapshot: r.goalMinutesSnapshot,
      };
    }

    const projects: Record<string, ProjectMilestoneRecord> = {};
    for (const r of projectRows) {
      const key = `${r.projectId}:${r.milestoneId}`;
      projects[key] = {
        projectId: r.projectId,
        milestoneId: r.milestoneId,
        visiblePassed: r.visiblePassed,
        hiddenPassed: r.hiddenPassed,
        selfMarkedExplored: r.selfMarkedExplored,
        savedCode: r.savedCode,
        verifiedAt: r.verifiedAt ? r.verifiedAt.toISOString() : null,
      };
    }

    const ledger: XpLedgerEntry[] = ledgerRows.map((r) => ({
      eventId: r.eventId,
      source: r.source,
      label: r.label,
      amount: r.amount,
      creditMultiplier: r.creditMultiplier,
      createdAt: r.createdAt.toISOString(),
    }));

    const events: LearningEventRecord[] = eventRows.map((r) => {
      let metadata: Record<string, unknown> = {};
      try {
        metadata = JSON.parse(r.metadataJson);
      } catch {
        metadata = {};
      }
      return {
        eventId: r.eventId,
        eventType: r.eventType as LearningEventRecord['eventType'],
        conceptId: r.conceptId ?? null,
        metadata,
        createdAt: r.createdAt.toISOString(),
      };
    });

    const skips: Record<string, UnitSkipRecord> = {};
    for (const r of skipRows) {
      skips[r.unitId] = {
        unitId: r.unitId,
        passed: r.passed,
        failedLaterFirstTwo: r.failedLaterFirstTwo,
        attemptedAt: r.attemptedAt.toISOString(),
      };
    }

    return {
      preferences,
      concepts,
      lessons,
      xpLedger: ledger,
      dailyMinutes,
      projects,
      events,
      unitSkips: skips,
    };
  } catch (error) {
    throw sanitizeError('Failed to load learner snapshot', error);
  }
}

export async function syncLearnerSnapshot(
  uid: string,
  email: string,
  snapshot: LearnerStateSnapshot,
  displayName?: string,
) {
  try {
    const user = await getOrCreateUser(uid, email, displayName);
    const p = snapshot.preferences;

    await db
      .insert(learnerProfiles)
      .values({
        userId: user.id,
        onboardingCompleted: p.onboardingCompleted,
        selectedGoal: p.selectedGoal,
        experiencePrior: p.experiencePrior,
        activeTrackId: p.activeTrackId,
        dailyGoalMinutes: p.dailyGoalMinutes,
        pendingDailyGoalMinutes: p.pendingDailyGoalMinutes,
        pendingGoalEffectiveDate: p.pendingGoalEffectiveDate,
        streakEnabled: p.streakEnabled,
        streakDays: p.streakDays,
        graceDayUsedWeek: p.graceDayUsedWeek,
        lastGoalMetDate: p.lastGoalMetDate,
        editorFontSize: p.editorFontSize,
        editorTabSize: p.editorTabSize,
        editorLineNumbers: p.editorLineNumbers,
        editorDarkWell: p.editorDarkWell,
        reduceMotion: p.reduceMotion,
        soundEnabled: p.soundEnabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: learnerProfiles.userId,
        set: {
          onboardingCompleted: p.onboardingCompleted,
          selectedGoal: p.selectedGoal,
          experiencePrior: p.experiencePrior,
          activeTrackId: p.activeTrackId,
          dailyGoalMinutes: p.dailyGoalMinutes,
          pendingDailyGoalMinutes: p.pendingDailyGoalMinutes,
          pendingGoalEffectiveDate: p.pendingGoalEffectiveDate,
          streakEnabled: p.streakEnabled,
          streakDays: p.streakDays,
          graceDayUsedWeek: p.graceDayUsedWeek,
          lastGoalMetDate: p.lastGoalMetDate,
          editorFontSize: p.editorFontSize,
          editorTabSize: p.editorTabSize,
          editorLineNumbers: p.editorLineNumbers,
          editorDarkWell: p.editorDarkWell,
          reduceMotion: p.reduceMotion,
          soundEnabled: p.soundEnabled,
          updatedAt: new Date(),
        },
      });

    for (const c of Object.values(snapshot.concepts)) {
      await db
        .insert(conceptProgress)
        .values({
          userId: user.id,
          conceptId: c.conceptId,
          state: c.state,
          predictPasses: c.predictPasses,
          arrangePasses: c.arrangePasses,
          modifyPasses: c.modifyPasses,
          producePasses: c.producePasses,
          firstProducePassAt: c.firstProducePassAt ? new Date(c.firstProducePassAt) : null,
          lastProducePassAt: c.lastProducePassAt ? new Date(c.lastProducePassAt) : null,
          consecutiveMisses: c.consecutiveMisses,
          totalAttempts: c.totalAttempts,
          unassistedBugFixes: c.unassistedBugFixes,
          reviewIntervalIndex: c.reviewIntervalIndex,
          nextReviewDate: c.nextReviewDate,
          recommendedReview: c.recommendedReview,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [conceptProgress.userId, conceptProgress.conceptId],
          set: {
            state: c.state,
            predictPasses: c.predictPasses,
            arrangePasses: c.arrangePasses,
            modifyPasses: c.modifyPasses,
            producePasses: c.producePasses,
            firstProducePassAt: c.firstProducePassAt ? new Date(c.firstProducePassAt) : null,
            lastProducePassAt: c.lastProducePassAt ? new Date(c.lastProducePassAt) : null,
            consecutiveMisses: c.consecutiveMisses,
            totalAttempts: c.totalAttempts,
            unassistedBugFixes: c.unassistedBugFixes,
            reviewIntervalIndex: c.reviewIntervalIndex,
            nextReviewDate: c.nextReviewDate,
            recommendedReview: c.recommendedReview,
            updatedAt: new Date(),
          },
        });
    }

    for (const l of Object.values(snapshot.lessons)) {
      await db
        .insert(lessonProgress)
        .values({
          userId: user.id,
          lessonId: l.lessonId,
          completed: l.completed,
          currentStepIndex: l.currentStepIndex,
          completedAt: l.completedAt ? new Date(l.completedAt) : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [lessonProgress.userId, lessonProgress.lessonId],
          set: {
            completed: l.completed,
            currentStepIndex: l.currentStepIndex,
            completedAt: l.completedAt ? new Date(l.completedAt) : null,
            updatedAt: new Date(),
          },
        });
    }

    for (const entry of snapshot.xpLedger) {
      await db
        .insert(xpLedger)
        .values({
          userId: user.id,
          eventId: entry.eventId,
          source: entry.source,
          label: entry.label,
          amount: entry.amount,
          creditMultiplier: entry.creditMultiplier,
          createdAt: entry.createdAt ? new Date(entry.createdAt) : new Date(),
        })
        .onConflictDoNothing({ target: xpLedger.eventId });
    }

    for (const d of Object.values(snapshot.dailyMinutes)) {
      await db
        .insert(dailyPracticeMinutes)
        .values({
          userId: user.id,
          date: d.date,
          minutes: d.minutes,
          goalMinutesSnapshot: d.goalMinutesSnapshot,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [dailyPracticeMinutes.userId, dailyPracticeMinutes.date],
          set: {
            minutes: d.minutes,
            goalMinutesSnapshot: d.goalMinutesSnapshot,
            updatedAt: new Date(),
          },
        });
    }

    for (const pm of Object.values(snapshot.projects)) {
      await db
        .insert(projectProgress)
        .values({
          userId: user.id,
          projectId: pm.projectId,
          milestoneId: pm.milestoneId,
          visiblePassed: pm.visiblePassed,
          hiddenPassed: pm.hiddenPassed,
          selfMarkedExplored: pm.selfMarkedExplored,
          savedCode: pm.savedCode.slice(0, 12000),
          verifiedAt: pm.verifiedAt ? new Date(pm.verifiedAt) : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [projectProgress.userId, projectProgress.projectId, projectProgress.milestoneId],
          set: {
            visiblePassed: pm.visiblePassed,
            hiddenPassed: pm.hiddenPassed,
            selfMarkedExplored: pm.selfMarkedExplored,
            savedCode: pm.savedCode.slice(0, 12000),
            verifiedAt: pm.verifiedAt ? new Date(pm.verifiedAt) : null,
            updatedAt: new Date(),
          },
        });
    }

    for (const ev of snapshot.events.slice(0, 100)) {
      await db
        .insert(learningEvents)
        .values({
          userId: user.id,
          eventId: ev.eventId,
          eventType: ev.eventType,
          conceptId: ev.conceptId,
          metadataJson: JSON.stringify(ev.metadata ?? {}).slice(0, 2000),
          createdAt: ev.createdAt ? new Date(ev.createdAt) : new Date(),
        })
        .onConflictDoNothing({ target: learningEvents.eventId });
    }

    for (const sk of Object.values(snapshot.unitSkips)) {
      await db
        .insert(unitSkips)
        .values({
          userId: user.id,
          unitId: sk.unitId,
          passed: sk.passed,
          failedLaterFirstTwo: sk.failedLaterFirstTwo,
          attemptedAt: sk.attemptedAt ? new Date(sk.attemptedAt) : new Date(),
        })
        .onConflictDoUpdate({
          target: [unitSkips.userId, unitSkips.unitId],
          set: {
            passed: sk.passed,
            failedLaterFirstTwo: sk.failedLaterFirstTwo,
            attemptedAt: sk.attemptedAt ? new Date(sk.attemptedAt) : new Date(),
          },
        });
    }

    return { ok: true };
  } catch (error) {
    throw sanitizeError('Failed to sync learner state', error);
  }
}

export async function resetLearnerProgress(uid: string) {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return { ok: true };

    await Promise.all([
      db.delete(conceptProgress).where(eq(conceptProgress.userId, user.id)),
      db.delete(lessonProgress).where(eq(lessonProgress.userId, user.id)),
      db.delete(xpLedger).where(eq(xpLedger.userId, user.id)),
      db.delete(dailyPracticeMinutes).where(eq(dailyPracticeMinutes.userId, user.id)),
      db.delete(projectProgress).where(eq(projectProgress.userId, user.id)),
      db.delete(learningEvents).where(eq(learningEvents.userId, user.id)),
      db.delete(unitSkips).where(eq(unitSkips.userId, user.id)),
      db
        .update(learnerProfiles)
        .set({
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
          updatedAt: new Date(),
        })
        .where(and(eq(learnerProfiles.userId, user.id))),
    ]);

    return { ok: true };
  } catch (error) {
    throw sanitizeError('Failed to reset learner progress', error);
  }
}
