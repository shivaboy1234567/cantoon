import React from 'react';
import { ArrowRight, Bug, Code2, Gamepad2, Repeat, Shuffle } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS } from '../../data/curriculum.ts';
import { getConceptGame } from '../../data/conceptGames.ts';
import { todayIsoDate } from '../../engine/mastery.ts';
import { MasteryIndicator, PipMascot, PipSpeechBubble } from '../shared/Primitives.tsx';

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
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <PipMascot mood={dueReviews.length > 0 ? 'think' : 'celebrate'} size={76} ring />
        <div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-semibold text-[#2B2623]">Practice</h1>
          <PipSpeechBubble direction="left" tone={dueReviews.length > 0 ? 'sun' : 'leaf'} className="mt-1.5 inline-block">
            {dueReviews.length > 0
              ? `${dueReviews.length} review${dueReviews.length === 1 ? '' : 's'} ready for a gentle warm-up.`
              : 'All caught up — pick any drill below whenever you want.'}
          </PipSpeechBubble>
        </div>
      </div>

      {/* Top Review Queue Card */}
      <section data-tour="practice-review-queue" className="cantoon-card p-6 sm:p-7 space-y-4">
        {dueReviews.length > 0 ? (
          <>
            <div className="flex items-center gap-2 text-xs font-bold text-[#745000]">
              <Repeat className="w-4 h-4" aria-hidden="true" />
              <span>Spaced review queue</span>
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2B2623] tabular-nums">
                {dueReviews.length} concept{dueReviews.length === 1 ? '' : 's'} due today · ~{Math.max(2, dueReviews.length)} min
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#5C554E]">
                Intervals follow 1, 3, 7, and 16 days. Returning after a break? Queues cap at 15 items.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'practice' })
              }
              className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
            >
              <span>Start mixed review</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#176642]">
                All scheduled reviews complete
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#5C554E]">
                Practice ahead with a short mix, debugging drill, or targeted concept card below.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'practice' })
              }
              className="cantoon-btn-soft px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
            >
              Practice ahead
            </button>
          </div>
        )}
      </section>

      {/* 3 Pastel Drill Shortcuts */}
      <section data-tour="practice-quick-drills" className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'mixed', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#9ED0F7] transition-colors active:translate-y-[1px] space-y-2.5"
        >
          <span className="w-10 h-10 rounded-[13px] bg-[#ECF6FF] border border-[#CBE8FF] text-[#165482] flex items-center justify-center">
            <Shuffle className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="font-display text-lg font-semibold text-[#2B2623]">Quick 5-min mix</div>
          <p className="text-xs font-semibold text-[#766D64]">Predict, debug, and short Write recall.</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'debug', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#F2B696] transition-colors active:translate-y-[1px] space-y-2.5"
        >
          <span className="w-10 h-10 rounded-[13px] bg-[#FFF1E8] border border-[#FFDCC9] text-[#9E3F1A] flex items-center justify-center">
            <Bug className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="font-display text-lg font-semibold text-[#2B2623]">Debugging drills</div>
          <p className="text-xs font-semibold text-[#766D64]">Unassisted fixes count toward Bug hunter.</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setRoute({ view: 'practice-session', mode: 'write', returnTab: 'practice' })
          }
          className="cantoon-card p-5 text-left hover:border-[#8CD9B2] transition-colors active:translate-y-[1px] space-y-2.5"
        >
          <span className="w-10 h-10 rounded-[13px] bg-[#EAF9F1] border border-[#C6F0DA] text-[#176642] flex items-center justify-center">
            <Code2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="font-display text-lg font-semibold text-[#2B2623]">Write warm-up</div>
          <p className="text-xs font-semibold text-[#766D64]">Short syntax recall from scratch.</p>
        </button>
      </section>

      {/* Target a Concept Grid */}
      <section data-tour="practice-concepts" className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2B2623]">Target a concept</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sortedConcepts.map((c) => {
            const state = snapshot.concepts[c.id]?.state ?? 'not-started';
            const reviewText = formatReviewLabel(c.id);
            const game = getConceptGame(c.id);
            return (
              <div
                key={c.id}
                className="cantoon-card p-4 flex flex-col justify-between gap-3 min-h-[126px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#2B2623]">{c.title}</h3>
                    <span className="text-[11px] font-bold text-[#766D64] whitespace-nowrap">
                      {reviewText}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#766D64] leading-relaxed">{c.description}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F4EDE0]">
                  <MasteryIndicator state={state} compact />
                  <div className="flex items-center gap-1.5">
                    {game && (
                      <button
                        type="button"
                        onClick={() =>
                          setRoute({
                            view: 'concept-game',
                            conceptId: c.id,
                            returnTab: 'practice',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-[#FFF8DC] border border-[#F2D377] text-[11px] font-extrabold text-[#745000] hover:bg-[#FFF1BC] transition-colors min-h-[32px]"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{game.title}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRoute({
                          view: 'practice-session',
                          mode: 'concept',
                          conceptId: c.id,
                          returnTab: 'practice',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-[#ECF6FF] border border-[#9ED0F7] text-[11px] font-extrabold text-[#165482] hover:bg-[#DCEEFF] transition-colors min-h-[32px]"
                    >
                      <span>Drill</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
