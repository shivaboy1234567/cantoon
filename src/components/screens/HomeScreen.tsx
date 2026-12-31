import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  Gamepad2,
  Leaf,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Star,
  Target,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS, LESSONS, PROJECTS } from '../../data/curriculum.ts';
import { getConceptGame } from '../../data/conceptGames.ts';
import { calculateBadges } from '../../engine/mastery.ts';
import { MasteryIndicator, PipMascot, PipSpeechBubble, ProgressPill } from '../shared/Primitives.tsx';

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
    nextMove,
    returningAfterBreak,
    lastActivityLabel,
    dismissWelcomeBack,
    startTour,
  } = useLearner();

  const nextLesson =
    LESSONS.find((l) => !snapshot.lessons[l.id]?.completed) ?? LESSONS[LESSONS.length - 1];
  const completedCount = LESSONS.filter((l) => snapshot.lessons[l.id]?.completed).length;
  const hasStartedAnyLesson = Object.values(snapshot.lessons).some(
    (l) => l.completed || l.currentStepIndex > 0,
  );
  const isBrandNew =
    !returningAfterBreak &&
    !hasStartedAnyLesson &&
    completedCount === 0 &&
    Object.keys(snapshot.concepts).length === 0;

  const dailyGoal = snapshot.preferences.dailyGoalMinutes;
  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoal) * 100));
  const goalMet = todayMinutes >= dailyGoal;

  const needsReviewBanner = Object.values(snapshot.concepts).some((c) => c.recommendedReview);

  const nextUnitId: 'py-unit-1' | 'py-unit-2' = nextLesson.unitId === 'py-unit-2' ? 'py-unit-2' : 'py-unit-1';
  const [gameUnitTab, setGameUnitTab] = useState<'py-unit-1' | 'py-unit-2'>(nextUnitId);
  const unitConcepts = CONCEPTS.filter((c) => c.unitId === gameUnitTab);

  const cafeProject = PROJECTS.find((p) => p.id === 'cafe-order-summary');
  const activeProject = nextUnitId === 'py-unit-2' && cafeProject ? cafeProject : PROJECTS[0];
  const verifiedMilestones = activeProject.milestones.filter((m) => {
    const rec = snapshot.projects[`${activeProject.id}:${m.id}`];
    return m.hiddenTests.length > 0 ? rec?.visiblePassed && rec?.hiddenPassed : rec?.visiblePassed;
  }).length;
  const projectUnlocked = completedCount >= 1 || snapshot.unitSkips['py-unit-1']?.passed;
  const badges = calculateBadges(snapshot);
  const earnedBadgeCount = badges.filter((b) => b.earned).length;

  const greetingName = user?.displayName ? user.displayName.split(' ')[0] : null;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_308px] gap-6 lg:gap-8 items-start">
        {/* Primary Learning Zone */}
        <div className="space-y-6 min-w-0">
          {/* Warm Pip Greeting */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <PipMascot
              mood={goalMet ? 'celebrate' : isBrandNew ? 'wave' : 'code'}
              size={82}
              ring
            />
            <div className="flex-1 min-w-0">
              <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.01em] text-[#2B2623]">
                {greetingName
                  ? `${timeGreeting}, ${greetingName}`
                  : returningAfterBreak
                    ? 'Welcome back'
                    : isBrandNew
                      ? 'Welcome to Cantoon'
                      : timeGreeting}
              </h1>
              <PipSpeechBubble direction="left" tone="sky" className="mt-1.5 inline-block max-w-full">
                {goalMet
                  ? 'You reached today’s goal — rest here or try one more step whenever you like.'
                  : returningAfterBreak
                    ? 'Everything is right where you left it. Jump in whenever you’re ready.'
                    : isBrandNew
                      ? 'Ready for your first 5-minute Python lesson?'
                      : `Next up: ${nextMove.title}.`}
              </PipSpeechBubble>
            </div>
          </div>

          {/* Gentle dismissible Save Progress banner AFTER Lesson 1 */}
          {showSavePromptBanner && (
            <div className="rounded-[20px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] border-b-[3px] border-b-[#78BCEF] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-[#165482]">Save your Lesson 1 progress</p>
                <p className="text-xs font-semibold text-[#3C5870] mt-0.5">
                  Sign in with your Cantoon account to keep your skill map synced across devices.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => signIn()}
                  className="cantoon-btn-primary px-4 py-2 text-xs whitespace-nowrap min-h-[40px]"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={dismissSavePromptBanner}
                  aria-label="Dismiss sign-in suggestion"
                  className="p-2 rounded-[10px] text-[#165482] hover:bg-white/70"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Optional gentle Recommended Review Banner */}
          {needsReviewBanner && (
            <div className="rounded-[20px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] border-b-[3px] border-b-[#DFBA4D] p-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <RotateCcw className="w-5 h-5 text-[#9A6700] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-display text-base font-semibold text-[#745000]">Recommended review</p>
                  <p className="text-xs font-semibold text-[#745000] mt-0.5 opacity-90">
                    A quick 3-minute refresher on a skipped concept can help lock it in.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'home' })
                }
                className="cantoon-btn-soft px-3.5 py-2 text-xs whitespace-nowrap min-h-[40px] shrink-0"
              >
                Open review
              </button>
            </div>
          )}

          {/* Welcome Back panel after 48+ hour break (calm, zero guilt, no streak pressure) */}
          {returningAfterBreak && (
            <section
              aria-label="Welcome back"
              data-welcome-back="true"
              className="rounded-[24px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] border-b-[4px] border-b-[#69C598] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-extrabold text-[#176642]">Welcome back</div>
                <p className="text-sm font-bold text-[#2B2623]">
                  Last time: <span className="font-semibold text-[#5C554E]">{lastActivityLabel}</span>
                </p>
                <p className="text-xs font-semibold text-[#3B5E4B]">
                  Pick up gently right below — no lost progress, no pressure.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissWelcomeBack();
                    startTour('home');
                  }}
                  className="text-xs font-bold text-[#165482] hover:underline pt-0.5 inline-block"
                >
                  Take a quick tour
                </button>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    dismissWelcomeBack();
                    setRoute(nextMove.route);
                  }}
                  className="cantoon-btn-mint inline-flex items-center gap-1.5 px-4 py-2.5 text-xs whitespace-nowrap min-h-[42px]"
                >
                  <span>Take me there</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={dismissWelcomeBack}
                  aria-label="Dismiss welcome back message"
                  className="p-2 rounded-[10px] text-[#176642] hover:bg-white/70"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* Cozy Hero Next Move Card (Butter + Cream warmth, single clear recommendation) */}
          <section
            data-tour="home-next-move"
            className="rounded-[28px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] border-b-[4px] border-b-[#DFBA4D] p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#F2D377] text-[#745000] text-xs font-bold">
                {nextMove.badge}
              </span>
              <span className="text-xs font-bold text-[#745000]/80 tabular-nums">
                {nextMove.etaLabel}
              </span>
            </div>

            <div>
              <h2 className="font-display text-[26px] sm:text-[30px] font-semibold leading-tight text-[#2B2623]">
                {nextMove.title}
              </h2>
              <p className="mt-2 text-[15px] font-semibold text-[#5C554E] leading-relaxed max-w-[54ch]">
                {nextMove.subtitle}
              </p>
            </div>

            {nextMove.metaLine && (
              <div className="text-xs font-bold text-[#745000]/80">
                {nextMove.metaLine}
              </div>
            )}

            <div className="pt-4 border-t-[1.5px] border-[#F2D377]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs font-semibold text-[#5C554E] max-w-[40ch]">
                <span className="font-extrabold text-[#2B2623]">Why this:</span>{' '}
                {nextMove.why}
              </p>
              <button
                type="button"
                onClick={() => setRoute(nextMove.route)}
                className="cantoon-btn-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 text-[15px] whitespace-nowrap min-h-[48px] shrink-0"
              >
                <span>{nextMove.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Warm Concept Games Grid (every Unit 1 & Unit 2 concept has its own specialized game) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-xl font-semibold text-[#2B2623]">Concept Games</h2>
                <div className="inline-flex p-0.5 rounded-[12px] bg-[#F4EDE0] border border-[#EAE1D3] gap-0.5" role="tablist" aria-label="Concept games unit">
                  {(['py-unit-1', 'py-unit-2'] as const).map((uid) => (
                    <button
                      key={uid}
                      type="button"
                      role="tab"
                      aria-selected={gameUnitTab === uid}
                      onClick={() => setGameUnitTab(uid)}
                      className={`px-2.5 py-1 rounded-[9px] text-[11px] font-bold transition-colors ${
                        gameUnitTab === uid
                          ? 'bg-white text-[#2B2623] border border-[#EAE1D3]'
                          : 'text-[#766D64] hover:text-[#2B2623] border border-transparent'
                      }`}
                    >
                      {uid === 'py-unit-1' ? 'Unit 1 (8)' : 'Unit 2 (5)'}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoute({ view: 'app', tab: 'projects' })}
                className="text-xs font-bold text-[#2558E5] hover:underline"
              >
                All games &amp; builds
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {unitConcepts.map((concept, idx) => {
                const state = snapshot.concepts[concept.id]?.state ?? 'not-started';
                const game = getConceptGame(concept.id);
                const solved = game
                  ? snapshot.xpLedger.some((e) => e.eventId === `game-${game.gameId}`)
                  : false;
                const tileAccents = [
                  'bg-[#EAF9F1] text-[#176642] border-[#C6F0DA]',
                  'bg-[#ECF6FF] text-[#165482] border-[#CBE8FF]',
                  'bg-[#FFF8DC] text-[#745000] border-[#FFE89E]',
                  'bg-[#FFF1E8] text-[#9E3F1A] border-[#FFDCC9]',
                ];
                return (
                  <button
                    key={concept.id}
                    type="button"
                    onClick={() =>
                      setRoute({
                        view: 'concept-game',
                        conceptId: concept.id,
                        returnTab: 'home',
                      })
                    }
                    className="cantoon-card p-4 flex items-center gap-3 text-left hover:border-[#9ED0F7] transition-colors active:translate-y-[1px]"
                  >
                    <div
                      className={`w-10 h-10 rounded-[13px] border flex items-center justify-center font-display text-base font-semibold shrink-0 ${tileAccents[idx % tileAccents.length]}`}
                    >
                      {solved ? (
                        <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="text-sm font-extrabold text-[#2B2623] leading-snug">
                        {concept.title}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <MasteryIndicator state={state} compact />
                        {game && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4EDE0] text-[10px] font-bold text-[#5C554E] whitespace-nowrap shrink-0">
                            <Gamepad2 className="w-3 h-3" aria-hidden="true" />
                            <span>{game.title}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Helper Column */}
        <aside className="space-y-4">
          {/* Cute Stat Pair (Mint + Sky) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[22px] bg-[#ECF6FF] border-[1.5px] border-b-[3px] border-[#9ED0F7] border-b-[#78BCEF] p-3.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[#165482]">
                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span className="text-[11px] font-bold">Evidence XP</span>
              </div>
              <div className="font-display text-2xl font-semibold text-[#165482] tabular-nums mt-0.5">
                {totalXp}
              </div>
            </div>
            <div className="rounded-[22px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] p-3.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[#176642]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[11px] font-bold">Badges</span>
              </div>
              <div className="font-display text-2xl font-semibold text-[#176642] tabular-nums mt-0.5">
                {earnedBadgeCount}/{badges.length}
              </div>
            </div>
          </div>

          {snapshot.preferences.streakEnabled && (
            <div className="rounded-[20px] bg-[#FFF1E8] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] px-4 py-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#9E3F1A]">
                <Leaf className="w-4 h-4" aria-hidden="true" />
                <span>Gentle streak (grace day on)</span>
              </span>
              <span className="font-display text-lg font-semibold text-[#9E3F1A] tabular-nums">
                {snapshot.preferences.streakDays}d
              </span>
            </div>
          )}

          {/* Daily Mission Card (Active Minutes) */}
          <div data-tour="home-daily-mission" className="cantoon-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#1F7A52]" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-[#2B2623]">Daily mission</h2>
              </div>
              <button
                type="button"
                onClick={() => setRoute({ view: 'app', tab: 'profile' })}
                className="text-xs font-bold text-[#2558E5] hover:underline"
              >
                Edit
              </button>
            </div>

            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-display text-2xl font-semibold text-[#2B2623]">
                {todayMinutes.toFixed(todayMinutes % 1 === 0 ? 0 : 1)} / {dailyGoal} min
              </span>
              <span className="text-xs font-bold text-[#766D64]">{goalPct}%</span>
            </div>

            <ProgressPill
              percent={goalPct}
              tone={goalMet ? 'mint' : 'butter'}
              label="Daily practice minutes progress"
              size="md"
            />

            {goalMet ? (
              <p className="text-xs font-bold text-[#176642] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Goal reached — stop whenever you like.</span>
              </p>
            ) : snapshot.preferences.pendingDailyGoalMinutes ? (
              <p className="text-xs font-semibold text-[#766D64]">
                New goal ({snapshot.preferences.pendingDailyGoalMinutes} min) applies tomorrow.
              </p>
            ) : (
              <p className="text-xs font-semibold text-[#766D64]">
                Active practice counts toward your daily habit.
              </p>
            )}
          </div>

          {/* Review Ready Card */}
          <div className="cantoon-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[11px] bg-[#FFF8DC] border border-[#F2D377] text-[#745000] flex items-center justify-center">
                <Repeat className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-semibold text-[#2B2623]">Review ready</h2>
            </div>
            {dueReviews.length > 0 ? (
              <>
                <p className="text-sm font-semibold text-[#5C554E] tabular-nums">
                  {dueReviews.length} concept{dueReviews.length === 1 ? '' : 's'} due today (capped at 15).
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'home' })
                  }
                  className="cantoon-btn-butter w-full py-2.5 px-4 text-xs min-h-[42px]"
                >
                  Start {Math.max(2, dueReviews.length)}-min review
                </button>
              </>
            ) : (
              <p className="text-xs font-semibold text-[#766D64] leading-relaxed">
                {isBrandNew
                  ? 'Spaced reviews appear after your first completed exercise.'
                  : 'All caught up today. Next review opens tomorrow.'}
              </p>
            )}
          </div>

          {/* Active Project Card */}
          <div data-tour="home-active-project" className="cantoon-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[11px] bg-[#FFF1E8] border border-[#F2B696] text-[#9E3F1A] flex items-center justify-center">
                <FolderGit2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-semibold text-[#2B2623]">Active project</h2>
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#2B2623]">{activeProject.title}</div>
              <p className="text-xs font-semibold text-[#766D64] mt-0.5 tabular-nums">
                {projectUnlocked
                  ? `${verifiedMilestones} of ${activeProject.milestones.length} milestones verified`
                  : 'Unlocks after Lesson 1'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({ view: 'app', tab: 'projects', selectedProjectId: activeProject.id })
              }
              className="cantoon-btn-soft w-full py-2.5 px-4 text-xs min-h-[42px]"
            >
              {projectUnlocked ? 'Open project' : 'Preview project'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
