import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Lock,
  Play,
  RotateCcw,
  Globe,
  BarChart3,
  Smartphone,
  Cpu,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { getConceptGame, getConceptGamesByUnit } from '../../data/conceptGames.ts';
import { LESSONS, TRACKS, UNITS } from '../../data/curriculum.ts';
import { getUnitMasterySummary } from '../../engine/mastery.ts';
import { PipMascot, TrackIcon } from '../shared/Primitives.tsx';
import { GameCardGrid } from '../games/GameCardGrid.tsx';
import type { GoalId } from '../../types/cantoon.ts';

const GOAL_FILTERS: { id: 'all' | GoalId; label: string; icon?: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'All routes' },
  { id: 'web', label: 'Web Dev', icon: Globe },
  { id: 'data', label: 'Data', icon: BarChart3 },
  { id: 'app', label: 'App Dev', icon: Smartphone },
  { id: 'systems', label: 'Systems', icon: Cpu },
];

// Gentle curved stepping-stone path offsets (original soft Cantoon wave)
const NODE_OFFSETS = [0, -56, -84, -28, 56, 78, 22];

export const LearnScreen: React.FC<{ initialSubTab?: 'path' | 'explore' }> = ({
  initialSubTab = 'path',
}) => {
  const { snapshot, setRoute } = useLearner();
  const [subTab, setSubTab] = useState<'path' | 'explore'>(initialSubTab);
  const [goalFilter, setGoalFilter] = useState<'all' | GoalId>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const unit1Skipped = Boolean(snapshot.unitSkips['py-unit-1']?.passed);

  const filteredTracks =
    goalFilter === 'all'
      ? TRACKS
      : TRACKS.filter((t) => t.goals.includes(goalFilter));

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-6">
      {/* Header + Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-semibold text-[#2B2623]">Learn</h1>
          <p className="mt-0.5 text-sm font-semibold text-[#766D64]">
            Follow your stepping-stone pathway or explore future language tracks.
          </p>
        </div>

        <div
          data-tour="learn-switcher"
          className="inline-flex items-center p-1 rounded-[16px] bg-[#F4EDE0] border-[1.5px] border-[#EAE1D3] self-start gap-1"
          role="tablist"
          aria-label="Learn view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'path'}
            onClick={() => setSubTab('path')}
            className={`px-4 py-2 rounded-[12px] text-xs font-bold transition-all whitespace-nowrap min-h-[38px] ${
              subTab === 'path'
                ? 'bg-white text-[#176642] border border-[#8CD9B2]'
                : 'text-[#766D64] hover:text-[#2B2623] border border-transparent'
            }`}
          >
            My Path
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'explore'}
            onClick={() => setSubTab('explore')}
            className={`px-4 py-2 rounded-[12px] text-xs font-bold transition-all whitespace-nowrap min-h-[38px] ${
              subTab === 'explore'
                ? 'bg-white text-[#165482] border border-[#9ED0F7]'
                : 'text-[#766D64] hover:text-[#2B2623] border border-transparent'
            }`}
          >
            Explore Tracks
          </button>
        </div>
      </div>

      {subTab === 'path' ? (
        <div className="space-y-10">
          {UNITS.map((unit, uIdx) => {
            const isUnit1 = unit.id === 'py-unit-1';
            const unitSummary = getUnitMasterySummary(snapshot.concepts, unit.id);
            const unitLessons = LESSONS.filter((l) => l.unitId === unit.id);
            const firstUndone = unitLessons.find((l) => !snapshot.lessons[l.id]?.completed);

            const bannerClass =
              uIdx === 0
                ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                : 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]';

            return (
              <section key={unit.id} className="space-y-7">
                {/* Warm Pastel Unit Banner */}
                <div
                  data-tour={uIdx === 0 ? 'learn-unit-path' : undefined}
                  className={`rounded-[26px] border-[1.5px] border-b-[4px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${bannerClass}`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-xs font-bold opacity-90 tabular-nums">
                      Unit {uIdx + 1} · {unit.estimatedMinutesRange} · {unitSummary.practisingOrHigher}/{unitSummary.total} concepts Practising+
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-[#2B2623]">{unit.title}</h2>
                    <ul className="space-y-1 text-xs sm:text-sm font-semibold text-[#5C554E] max-w-[54ch]">
                      {unit.outcomes.map((outcome) => (
                        <li key={outcome} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                              uIdx === 0 ? 'bg-[#176642]/65' : 'bg-[#9E3F1A]/65'
                            }`}
                          />
                          <span>{outcome}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isUnit1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRoute({
                          view: 'placement',
                          purpose: 'unit-skip',
                          unitId: unit.id,
                          returnTab: 'learn',
                        })
                      }
                      className="cantoon-btn-soft px-4 py-2.5 text-xs whitespace-nowrap min-h-[42px] shrink-0 self-start sm:self-center"
                    >
                      {unit1Skipped ? 'Retake mastery check' : 'Skip with check'}
                    </button>
                  )}
                </div>

                {/* Original Playful Squircle Stepping-Stone Pathway */}
                {unitLessons.length > 0 ? (
                  <div className="relative py-4 flex flex-col items-center">
                    {/* Small expressive Pip companion on desktop */}
                    <div className="hidden md:flex flex-col items-center absolute right-4 lg:right-10 top-[26%] pointer-events-none select-none">
                      <PipMascot
                        mood={unitSummary.practisingOrHigher > 0 ? 'celebrate' : 'wave'}
                        size={96}
                        ring
                        decorative
                      />
                      <span className="mt-2 px-3 py-1 rounded-full bg-white border-[1.5px] border-[#EAE1D3] text-xs font-bold text-[#5C554E]">
                        One step at a time
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-7 w-full max-w-[440px]">
                      {unitLessons.map((lesson, idx) => {
                        const done = Boolean(snapshot.lessons[lesson.id]?.completed);
                        const prereqDone =
                          !lesson.prerequisiteLessonId ||
                          Boolean(snapshot.lessons[lesson.prerequisiteLessonId]?.completed) ||
                          unit1Skipped;
                        const isRecommended = !done && firstUndone?.id === lesson.id;
                        const needsReview = lesson.conceptIds.some(
                          (cid) => snapshot.concepts[cid]?.recommendedReview,
                        );
                        const isLocked = !done && !prereqDone && !isRecommended;
                        const isSelected = selectedLessonId === lesson.id;
                        const offset = NODE_OFFSETS[idx % NODE_OFFSETS.length];

                        const nodeColorClass = done
                          ? 'bg-[#FFE89E] border-[#EAC760] border-b-[#D5AE3C] text-[#5C3D00]'
                          : needsReview
                            ? 'bg-[#FFDCC9] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                            : isRecommended
                              ? 'bg-[#2558E5] border-[#1D49C4] border-b-[#153796] text-white'
                              : isLocked
                                ? 'bg-[#F4EDE0] border-[#E2D7C6] border-b-[#D1C2AC] text-[#8A7F74]'
                                : 'bg-[#CBE8FF] border-[#9ED0F7] border-b-[#78BCEF] text-[#165482]';

                        const nodeRingClass = isRecommended
                          ? 'ring-[7px] ring-[#EAF0FF]'
                          : isSelected
                            ? 'ring-[6px] ring-[#ECF6FF]'
                            : '';

                        return (
                          <div
                            key={lesson.id}
                            className="relative flex flex-col items-center w-full"
                          >
                            <div
                              className="relative flex flex-col items-center"
                              style={{ transform: `translateX(${offset}px)` }}
                            >
                              {isRecommended && !isSelected && (
                                <div className="mb-2 animate-cantoon-float">
                                  <div className="relative px-3 py-1 rounded-[12px] bg-white border-[1.5px] border-[#EAE1D3] border-b-[2px] border-b-[#DDD0BD] text-[#2558E5] text-[11px] font-extrabold whitespace-nowrap">
                                    Up next
                                    <span
                                      aria-hidden="true"
                                      className="block absolute left-1/2 -translate-x-1/2 -bottom-[5px] w-2 h-2 bg-white border-r-[1.5px] border-b-[1.5px] border-[#EAE1D3] rotate-45"
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Squircle Stepping Stone */}
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedLessonId((cur) =>
                                    cur === lesson.id ? null : lesson.id,
                                  )
                                }
                                aria-expanded={isSelected}
                                aria-label={`Lesson ${lesson.order}: ${lesson.title}${done ? ', completed' : isRecommended ? ', recommended next' : isLocked ? ', locked' : ''}`}
                                className={`duo-path-node w-[72px] h-[68px] rounded-[24px] border-[1.5px] border-b-[5px] flex items-center justify-center cursor-pointer ${nodeColorClass} ${nodeRingClass}`}
                              >
                                {done ? (
                                  <Check className="w-7 h-7 stroke-[3]" aria-hidden="true" />
                                ) : needsReview ? (
                                  <RotateCcw className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
                                ) : isRecommended ? (
                                  <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                                ) : isLocked ? (
                                  <Lock className="w-5 h-5 stroke-[2.2]" aria-hidden="true" />
                                ) : (
                                  <span className="font-display text-xl font-semibold tabular-nums">
                                    {lesson.order}
                                  </span>
                                )}
                              </button>

                              <span className="mt-2 px-2.5 py-0.5 rounded-full bg-[#FCF7EE]/95 text-[12px] font-bold text-[#2B2623] text-center max-w-[175px] leading-tight">
                                {lesson.order}. {lesson.title}
                              </span>
                            </div>

                            {/* Warm Popover Card */}
                            {isSelected && (
                              <div
                                className={`mt-4 w-full max-w-[340px] rounded-[22px] p-5 border-[1.5px] border-b-[4px] animate-cantoon-pop space-y-3 z-10 ${
                                  done
                                    ? 'bg-[#FFF8DC] border-[#F2D377] border-b-[#DFBA4D] text-[#745000]'
                                    : 'bg-white border-[#9ED0F7] border-b-[#78BCEF] text-[#2B2623]'
                                }`}
                              >
                                <div>
                                  <div className="text-[11px] font-bold opacity-80 tabular-nums">
                                    Lesson {lesson.order} · ~{lesson.estimatedMinutes} min
                                  </div>
                                  <h3 className="font-display text-lg font-semibold mt-0.5">
                                    {lesson.title}
                                  </h3>
                                  <p className="text-sm font-semibold text-[#5C554E] mt-1 leading-snug">
                                    {lesson.subtitle}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRoute({
                                      view: 'lesson',
                                      lessonId: lesson.id,
                                      returnTab: 'learn',
                                    })
                                  }
                                  className="cantoon-btn-primary w-full py-2.5 px-5 text-sm inline-flex items-center justify-center gap-2 min-h-[44px]"
                                >
                                  <span>{done ? 'Review lesson' : 'Start lesson'}</span>
                                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                                {(() => {
                                  const linkedGames = Array.from(
                                    new Map(
                                      lesson.conceptIds
                                        .map((cid) => getConceptGame(cid))
                                        .filter((g): g is NonNullable<typeof g> => Boolean(g))
                                        .map((g) => [g.gameId, g]),
                                    ).values(),
                                  );
                                  if (linkedGames.length === 0) return null;
                                  return (
                                    <div className="pt-2 border-t border-black/10 space-y-1.5">
                                      {linkedGames.map((g) => (
                                        <button
                                          key={g.gameId}
                                          type="button"
                                          onClick={() =>
                                            setRoute({
                                              view: 'concept-game',
                                              conceptId: g.conceptId,
                                              returnTab: 'learn',
                                            })
                                          }
                                          className="w-full py-2 px-3 rounded-[12px] bg-[#FCF7EE] hover:bg-[#ECF6FF] border border-[#EAE1D3] text-[#165482] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                          <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                          <span>
                                            Practice game: {g.title} (~{g.estimatedMinutes}m)
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[24px] border-[1.5px] border-dashed border-[#DDD0BD] bg-white/80 p-6 flex items-center gap-4">
                    <PipMascot mood="think" size={68} decorative />
                    <div>
                      <div className="font-display text-lg font-semibold text-[#2B2623]">Unit 2 unlocks next</div>
                      <p className="text-sm font-semibold text-[#766D64]">
                        Finish Python Unit 1 first — new lessons are coming right after.
                      </p>
                    </div>
                  </div>
                )}

                {(() => {
                  const gameUnitId = unit.id === 'py-unit-2' ? 'py-unit-2' : 'py-unit-1';
                  const totalGameMinutes = getConceptGamesByUnit(gameUnitId).reduce(
                    (sum, g) => sum + g.estimatedMinutes,
                    0,
                  );
                  return (
                    <div
                      data-tour={uIdx === 0 ? 'learn-mini-games' : undefined}
                      className="pt-4 space-y-3 border-t-[1.5px] border-dashed border-[#DDD0BD]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-xl font-semibold text-[#2B2623]">
                              Unit {uIdx + 1} Concept Mini-Games
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F4EDE0] border border-[#E2D7C6] text-[#5C554E] text-[11px] font-bold tabular-nums">
                              Optional practice · ~{totalGameMinutes} min total
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#766D64] mt-0.5">
                            A dedicated interactive game for every single concept in Unit {uIdx + 1}.
                          </p>
                        </div>
                      </div>
                      <GameCardGrid
                        unitId={gameUnitId}
                        returnTab="learn"
                        compact
                      />
                    </div>
                  );
                })()}
              </section>
            );
          })}
        </div>
      ) : (
        /* Explore Tracks Catalogue */
        <div className="space-y-8">
          <p className="text-sm font-semibold text-[#766D64]">
            Suggested progression, not a ranking of difficulty. Pick the route that fits your goal.
          </p>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#2B2623]">Browse by language</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll languages left"
                  className="cantoon-btn-soft w-9 h-9 flex items-center justify-center rounded-full"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll languages right"
                  className="cantoon-btn-soft w-9 h-9 flex items-center justify-center rounded-full"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div ref={stripRef} className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
              {TRACKS.map((track) => {
                const statusWord =
                  track.status === 'available' ? 'Ready' : track.status === 'preview' ? 'Preview' : 'Soon';
                const statusColor =
                  track.status === 'available'
                    ? 'text-[#176642]'
                    : track.status === 'preview'
                      ? 'text-[#9A6700]'
                      : 'text-[#766D64]';
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      if (track.status === 'available') setSubTab('path');
                    }}
                    className={`min-w-[110px] px-3 py-4 rounded-[20px] border-[1.5px] border-b-[3px] bg-white flex flex-col items-center gap-2 shrink-0 transition-all active:translate-y-[1px] ${
                      track.status === 'available'
                        ? 'border-[#8CD9B2] border-b-[#69C598] hover:bg-[#EAF9F1]'
                        : 'border-[#EAE1D3] border-b-[#DDD0BD] hover:bg-[#FCF7EE]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-[13px] bg-[#FCF7EE] border border-[#EAE1D3] flex items-center justify-center text-[#2B2623]">
                      <TrackIcon languageKey={track.languageKey} className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-extrabold text-[#2B2623] whitespace-nowrap">
                      {track.languageLabel}
                    </span>
                    <span className={`text-[11px] font-bold ${statusColor}`}>{statusWord}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#2B2623]">Browse by goal</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {GOAL_FILTERS.map((g) => {
                const Icon = g.icon;
                const active = goalFilter === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoalFilter(g.id)}
                    aria-pressed={active}
                    className={`px-3 py-3 rounded-[16px] border-[1.5px] border-b-[3px] flex items-center justify-center gap-2 text-xs font-bold transition-all min-h-[46px] active:translate-y-[1px] ${
                      active
                        ? 'bg-[#ECF6FF] border-[#9ED0F7] border-b-[#78BCEF] text-[#165482]'
                        : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD] text-[#5C554E] hover:bg-[#FCF7EE]'
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    <span className="whitespace-nowrap">{g.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#2B2623]">
              {goalFilter === 'all' ? 'Recommended tracks' : 'Matching tracks'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTracks.map((track) => {
                const capClass =
                  track.capTone === 'primary-soft'
                    ? 'bg-[#ECF6FF] text-[#165482]'
                    : track.capTone === 'mint'
                      ? 'bg-[#EAF9F1] text-[#176642]'
                      : track.capTone === 'lemon'
                        ? 'bg-[#FFF8DC] text-[#745000]'
                        : 'bg-[#FFF1E8] text-[#9E3F1A]';

                return (
                  <article key={track.id} className="cantoon-card overflow-hidden flex flex-col">
                    <div className={`h-24 flex items-center justify-center ${capClass}`}>
                      <TrackIcon languageKey={track.languageKey} className="w-9 h-9" />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-bold text-[#766D64]">{track.shortMeta}</p>
                        <h3 className="font-display mt-1 text-lg font-semibold text-[#2B2623]">{track.title}</h3>
                        <p className="mt-1.5 text-xs font-semibold text-[#766D64]">
                          {track.coreTopics.join(' · ')}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#EAE1D3] flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#5C554E]">
                          {track.conceptCountLabel}
                        </span>
                        {track.status === 'available' ? (
                          <button
                            type="button"
                            onClick={() => setSubTab('path')}
                            className="cantoon-btn-mint px-3 py-1.5 text-xs"
                          >
                            Open
                          </button>
                        ) : track.status === 'preview' ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#FFF8DC] border border-[#F2D377] text-[#745000] text-xs font-bold">
                            Preview
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-[#F4EDE0] border border-[#E2D7C6] text-[#766D64] text-xs font-bold">
                            Coming soon
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="rounded-[26px] bg-[#ECF6FF] border-[1.5px] border-b-[4px] border-[#9ED0F7] border-b-[#78BCEF] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <PipMascot mood="code" size={68} ring decorative className="hidden sm:inline-flex" />
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#165482]">Already know some code?</h2>
                <p className="mt-1 text-sm font-semibold text-[#3C5870]">
                  Take an optional 3-minute check to jump straight to your real starting unit.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({
                  view: 'placement',
                  purpose: 'unit-skip',
                  unitId: 'py-unit-1',
                  returnTab: 'learn',
                })
              }
              className="cantoon-btn-primary px-6 py-3 text-sm whitespace-nowrap min-h-[46px] shrink-0"
            >
              Start placement check
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
