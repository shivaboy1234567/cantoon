import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  Leaf,
  Repeat,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS, LESSONS, PROJECTS } from '../../data/curriculum.ts';
import { calculateBadges } from '../../engine/mastery.ts';
import { MasteryIndicator } from '../shared/Primitives.tsx';

export const HomeScreen: React.FC = () => {
  const {
    user,
    snapshot,
    todayMinutes,
    dueReviews,
    totalXp,
    setRoute,
    signIn,
    showSavePromptBanner,
    dismissSavePromptBanner,
  } = useLearner();

  const nextLesson =
    LESSONS.find((l) => !snapshot.lessons[l.id]?.completed) ?? LESSONS[LESSONS.length - 1];
  const completedCount = LESSONS.filter((l) => snapshot.lessons[l.id]?.completed).length;
  const isBrandNew = completedCount === 0 && Object.keys(snapshot.concepts).length === 0;

  const dailyGoal = snapshot.preferences.dailyGoalMinutes;
  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoal) * 100));
  const goalMet = todayMinutes >= dailyGoal;

  const needsReviewBanner = Object.values(snapshot.concepts).some((c) => c.recommendedReview);

  const guessingGame = PROJECTS[0];
  const verifiedMilestones = guessingGame.milestones.filter((m) => {
    const rec = snapshot.projects[`${guessingGame.id}:${m.id}`];
    return rec?.visiblePassed && rec?.hiddenPassed;
  }).length;
  const projectUnlocked = completedCount >= 1 || snapshot.unitSkips['py-unit-1']?.passed;
  const badges = calculateBadges(snapshot);
  const earnedBadgeCount = badges.filter((b) => b.earned).length;

  const greetingName = user?.displayName ? user.displayName.split(' ')[0] : null;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6 lg:gap-8 items-start">
        {/* Primary Zone */}
        <div className="space-y-6 min-w-0">
          {/* Header */}
          <div>
            <h1 className="text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
              {greetingName ? `${timeGreeting}, ${greetingName}` : isBrandNew ? 'Welcome to Cantoon' : timeGreeting}
            </h1>
            <p className="mt-1 text-sm text-[#667085]">
              Python Beginner · Unit 1 · Lesson {nextLesson.order} of {LESSONS.length}
            </p>
          </div>

          {/* Gentle dismissible Save Progress banner AFTER Lesson 1 */}
          {showSavePromptBanner && (
            <div className="rounded-[16px] bg-[#EAF0FF] border border-[#C7D7FE] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1D49C4]">Save your Lesson 1 progress</p>
                <p className="text-xs text-[#475467] mt-0.5">
                  Sign in with Google to keep your mastery map synced across devices.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="px-3.5 py-2 rounded-[10px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-xs font-semibold whitespace-nowrap min-h-[38px]"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={dismissSavePromptBanner}
                  aria-label="Dismiss sign-in suggestion"
                  className="p-2 rounded-[8px] text-[#475467] hover:bg-white"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Optional gentle Recommended Review Banner (only if skipped unit missed first 2 items) */}
          {needsReviewBanner && (
            <div className="rounded-[16px] bg-[#FFF8D6] border border-[#F0D97C] p-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <RotateCcw className="w-5 h-5 text-[#7A5900] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#5C4400]">Recommended review</p>
                  <p className="text-xs text-[#5C4400] mt-0.5">
                    A quick 3-minute refresher on a skipped concept can help lock it in.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'home' })
                }
                className="px-3.5 py-2 rounded-[10px] bg-white border border-[#E6D17B] text-[#5C4400] text-xs font-semibold whitespace-nowrap min-h-[38px] shrink-0"
              >
                Open review
              </button>
            </div>
          )}

          {/* Hero ContinueLearningCard */}
          <section className="cantoon-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FFE16B] text-[#5C4400] text-xs font-semibold">
                {isBrandNew ? 'Recommended first step' : 'Recommended next'}
              </span>
              <span className="text-xs text-[#667085] tabular-nums">
                ~{nextLesson.estimatedMinutes} min
              </span>
            </div>

            <div>
              <h2 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
                {isBrandNew ? `Lesson 1: ${nextLesson.title}` : nextLesson.title}
              </h2>
              <p className="mt-2 text-[15px] text-[#475467] leading-relaxed max-w-[54ch]">
                {nextLesson.subtitle}
              </p>
            </div>

            {/* Unboxed mode metadata */}
            <div className="text-xs font-medium text-[#667085]">
              {nextLesson.modes
                .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                .join(' · ')}
            </div>

            <div className="pt-1 border-t border-[#E6EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#475467] max-w-[38ch]">
                <span className="font-semibold text-[#172033]">Why:</span>{' '}
                {nextLesson.whyRecommended}
              </p>
              <button
                type="button"
                onClick={() =>
                  setRoute({ view: 'lesson', lessonId: nextLesson.id, returnTab: 'home' })
                }
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] active:bg-[#173BA3] text-white text-sm font-semibold transition-colors whitespace-nowrap min-h-[46px] shrink-0"
              >
                <span>{isBrandNew ? 'Start Python Lesson 1' : 'Continue lesson'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Compact Unit 1 Concept Snapshot */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#172033]">Concepts in Unit 1</h2>
              <button
                type="button"
                onClick={() => setRoute({ view: 'app', tab: 'profile' })}
                className="text-xs font-semibold text-[#2558E5] hover:text-[#1D49C4] hover:underline"
              >
                Full skill map
              </button>
            </div>

            <div className="cantoon-card divide-y divide-[#E6EAF0] overflow-hidden">
              {CONCEPTS.slice(0, 5).map((concept) => {
                const state = snapshot.concepts[concept.id]?.state ?? 'not-started';
                return (
                  <button
                    key={concept.id}
                    type="button"
                    onClick={() =>
                      setRoute({
                        view: 'practice-session',
                        mode: 'concept',
                        conceptId: concept.id,
                        returnTab: 'home',
                      })
                    }
                    className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] transition-colors min-h-[52px]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#172033] truncate">
                        {concept.title}
                      </div>
                      <div className="text-xs text-[#667085] truncate">{concept.description}</div>
                    </div>
                    <MasteryIndicator state={state} compact />
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Helper Column (280px on Desktop, stacks cleanly below on Tablet/Mobile) */}
        <aside className="space-y-4">
          {/* Daily Mission Card (Minutes, NOT XP) */}
          <div className="cantoon-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#172033]">Daily mission</h2>
              <button
                type="button"
                onClick={() => setRoute({ view: 'app', tab: 'profile' })}
                className="text-xs font-semibold text-[#2558E5] hover:underline"
              >
                Edit goal
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="text-2xl font-bold text-[#172033]">
                {todayMinutes.toFixed(todayMinutes % 1 === 0 ? 0 : 1)} / {dailyGoal}
              </span>
              <span className="text-xs font-medium text-[#667085]">active minutes</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#E6EAF0] overflow-hidden" role="progressbar" aria-valuenow={goalPct} aria-valuemin={0} aria-valuemax={100} aria-label="Daily practice minutes progress">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  goalMet ? 'bg-[#146C4B]' : 'bg-[#2558E5]'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>
            {goalMet ? (
              <p className="text-xs font-medium text-[#115E42] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Daily goal reached — stop whenever you like.</span>
              </p>
            ) : snapshot.preferences.pendingDailyGoalMinutes ? (
              <p className="text-xs text-[#667085]">
                New goal ({snapshot.preferences.pendingDailyGoalMinutes} min) applies tomorrow.
              </p>
            ) : (
              <p className="text-xs text-[#667085]">
                Active practice counts toward your daily habit.
              </p>
            )}
          </div>

          {/* Review Ready Card */}
          <div className="cantoon-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172033]">
              <Repeat className="w-4 h-4 text-[#2558E5]" aria-hidden="true" />
              <h2>Review ready</h2>
            </div>
            {dueReviews.length > 0 ? (
              <>
                <p className="text-sm text-[#475467] tabular-nums">
                  {dueReviews.length} concept{dueReviews.length === 1 ? '' : 's'} due today (capped at 15).
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'home' })
                  }
                  className="w-full py-2.5 px-4 rounded-[12px] border border-[#2558E5] text-[#1D49C4] hover:bg-[#EAF0FF] text-xs font-semibold transition-colors min-h-[40px]"
                >
                  Start {Math.max(2, dueReviews.length)}-min review
                </button>
              </>
            ) : (
              <p className="text-xs text-[#667085] leading-relaxed">
                {isBrandNew
                  ? 'Reviews appear after your first completed exercise.'
                  : 'All caught up today. Next spaced review opens tomorrow.'}
              </p>
            )}
          </div>

          {/* Active Project Milestone Card */}
          <div className="cantoon-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172033]">
              <FolderGit2 className="w-4 h-4 text-[#146C4B]" aria-hidden="true" />
              <h2>Active project</h2>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#172033]">{guessingGame.title}</div>
              <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
                {projectUnlocked
                  ? `${verifiedMilestones} of ${guessingGame.milestones.length} milestones verified`
                  : 'Unlocks after Lesson 1'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({ view: 'app', tab: 'projects', selectedProjectId: guessingGame.id })
              }
              className="w-full py-2.5 px-4 rounded-[12px] border border-[#E6EAF0] bg-[#F8FAFC] hover:bg-[#EAF0FF] hover:border-[#2558E5] text-[#172033] text-xs font-semibold transition-colors min-h-[40px]"
            >
              {projectUnlocked ? 'Open project' : 'Preview project'}
            </button>
          </div>

          {/* Quiet secondary progress footer */}
          <div className="px-2 py-2 space-y-1.5 text-xs text-[#667085]">
            <div className="flex items-center justify-between tabular-nums">
              <span>Evidence XP</span>
              <span className="font-semibold text-[#475467]">{totalXp} XP</span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#146C4B]" aria-hidden="true" />
                <span>Verified badges</span>
              </span>
              <span className="font-semibold text-[#475467]">
                {earnedBadgeCount} / {badges.length}
              </span>
            </div>
            {snapshot.preferences.streakEnabled && (
              <div className="flex items-center justify-between tabular-nums pt-1 border-t border-[#E6EAF0]">
                <span className="inline-flex items-center gap-1.5 text-[#115E42]">
                  <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Streak (grace day on)</span>
                </span>
                <span className="font-semibold text-[#115E42]">
                  {snapshot.preferences.streakDays} d
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
