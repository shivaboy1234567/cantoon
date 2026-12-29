import React from 'react';
import { ArrowRight, Bug, CheckCircle2, Code2, Repeat, Shuffle } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS } from '../../data/curriculum.ts';
import { todayIsoDate } from '../../engine/mastery.ts';
import { MasteryIndicator } from '../shared/Primitives.tsx';

export const PracticeScreen: React.FC = () => {
  const { snapshot, dueReviews, setRoute } = useLearner();
  const today = todayIsoDate();

  const sortedConcepts = [...CONCEPTS].sort((a, b) => {
    const order = { 'getting-comfortable': 0, practising: 1, 'not-started': 2, mastered: 3 };
    const sa = snapshot.concepts[a.id]?.state ?? 'not-started';
    const sb = snapshot.concepts[b.id]?.state ?? 'not-started';
    return order[sa] - order[sb];
  });

  const formatReviewLabel = (conceptId: string) => {
    const nextDate = snapshot.concepts[conceptId]?.nextReviewDate;
    if (!nextDate) return 'Ready anytime';
    if (nextDate <= today) return 'Due today';
    const diff = Math.round(
      (new Date(nextDate).getTime() - new Date(today).getTime()) / (24 * 60 * 60 * 1000),
    );
    return diff === 1 ? 'In 1 day' : `In ${diff} days`;
  };

  return (
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.015em] text-[#172033]">Practice</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Reinforce concepts before they fade and drill weak spots in calm 3–5 minute sets.
        </p>
      </div>

      {/* Top Review Queue Card */}
      <section className="cantoon-card p-6 sm:p-7 space-y-4">
        {dueReviews.length > 0 ? (
          <>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D49C4]">
              <Repeat className="w-4 h-4" aria-hidden="true" />
              <span>Spaced review queue</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#172033] tabular-nums">
                {dueReviews.length} concept{dueReviews.length === 1 ? '' : 's'} due today · ~{Math.max(2, dueReviews.length)} min
              </h2>
              <p className="mt-1.5 text-sm text-[#475467]">
                Intervals: 1, 3, 7, then 16 days. Returning after a break? We cap the queue at 15 items so it stays calm.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'practice' })
              }
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[46px]"
            >
              <span>Start mixed review</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#E8F9F1] text-[#146C4B] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033]">
                You are all caught up on scheduled reviews
              </h2>
              <p className="mt-1 text-sm text-[#475467]">
                Intervals follow 1, 3, 7, and 16 days. Pick any concept or mode shortcut below to practice ahead.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 3 Mode Shortcuts */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#2558E5] transition-colors space-y-2"
        >
          <Shuffle className="w-5 h-5 text-[#2558E5]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#172033]">Quick 5-min mix</div>
          <p className="text-xs text-[#667085]">Predict, debug, and short Write recall.</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'debug', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#2558E5] transition-colors space-y-2"
        >
          <Bug className="w-5 h-5 text-[#B53D24]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#172033]">Debugging drills</div>
          <p className="text-xs text-[#667085]">Unassisted fixes count toward Bug hunter.</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'write', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#2558E5] transition-colors space-y-2"
        >
          <Code2 className="w-5 h-5 text-[#146C4B]" aria-hidden="true" />
          <div className="text-sm font-bold text-[#172033]">Write warm-up</div>
          <p className="text-xs text-[#667085]">Short syntax recall from scratch.</p>
        </button>
      </section>

      {/* Target a Concept Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#172033]">Target a concept</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sortedConcepts.map((c) => {
            const state = snapshot.concepts[c.id]?.state ?? 'not-started';
            const reviewText = formatReviewLabel(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setRoute({
                    view: 'practice-session',
                    mode: 'concept',
                    conceptId: c.id,
                    returnTab: 'practice',
                  })
                }
                className="cantoon-card p-4 text-left hover:border-[#2558E5] transition-colors flex flex-col justify-between gap-3 min-h-[112px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#172033]">{c.title}</h3>
                    <span className="text-[11px] font-medium text-[#667085] whitespace-nowrap">
                      {reviewText}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#667085] leading-relaxed">{c.description}</p>
                </div>
                <MasteryIndicator state={state} compact />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
