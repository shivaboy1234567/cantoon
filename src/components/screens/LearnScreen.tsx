import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Lock,
  Play,
  RotateCcw,
  Globe,
  BarChart3,
  Smartphone,
  Cpu,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { LESSONS, TRACKS, UNITS } from '../../data/curriculum.ts';
import { getUnit1MasterySummary } from '../../engine/mastery.ts';
import { TrackIcon } from '../shared/Primitives.tsx';
import type { GoalId } from '../../types/cantoon.ts';

const GOAL_FILTERS: { id: 'all' | GoalId; label: string; icon?: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'All routes' },
  { id: 'web', label: 'Web Dev', icon: Globe },
  { id: 'data', label: 'Data', icon: BarChart3 },
  { id: 'app', label: 'App Dev', icon: Smartphone },
  { id: 'systems', label: 'Systems', icon: Cpu },
];

export const LearnScreen: React.FC<{ initialSubTab?: 'path' | 'explore' }> = ({
  initialSubTab = 'path',
}) => {
  const { snapshot, setRoute } = useLearner();
  const [subTab, setSubTab] = useState<'path' | 'explore'>(initialSubTab);
  const [goalFilter, setGoalFilter] = useState<'all' | GoalId>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const unit1Summary = getUnit1MasterySummary(snapshot.concepts);
  const unit1Skipped = Boolean(snapshot.unitSkips['py-unit-1']?.passed);

  const filteredTracks =
    goalFilter === 'all'
      ? TRACKS
      : TRACKS.filter((t) => t.goals.includes(goalFilter));

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-6">
      {/* Header + Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.015em] text-[#172033]">Learn</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Follow your calm step-by-step path or explore future language tracks.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 rounded-[12px] bg-[#E6EAF0]/70 self-start"
          role="tablist"
          aria-label="Learn view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'path'}
            onClick={() => setSubTab('path')}
            className={`px-4 py-2 rounded-[9px] text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
              subTab === 'path'
                ? 'bg-white text-[#172033] shadow-[0_1px_2px_rgba(23,32,51,0.06)]'
                : 'text-[#475467] hover:text-[#172033]'
            }`}
          >
            My Path
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'explore'}
            onClick={() => setSubTab('explore')}
            className={`px-4 py-2 rounded-[9px] text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
              subTab === 'explore'
                ? 'bg-white text-[#172033] shadow-[0_1px_2px_rgba(23,32,51,0.06)]'
                : 'text-[#475467] hover:text-[#172033]'
            }`}
          >
            Explore Tracks
          </button>
        </div>
      </div>

      {subTab === 'path' ? (
        <div className="space-y-8">
          {/* Unit 1 Card & Staggered Path Nodes */}
          {UNITS.map((unit) => {
            const isUnit1 = unit.id === 'py-unit-1';
            const unitLessons = LESSONS.filter((l) => l.unitId === unit.id);

            return (
              <section key={unit.id} className="space-y-5">
                <div className="cantoon-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#667085] tabular-nums">
                      <span className="font-semibold text-[#1D49C4]">Python Beginner</span>
                      <span aria-hidden="true">·</span>
                      <span>{unit.estimatedMinutesRange}</span>
                      {isUnit1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {unit1Summary.practisingOrHigher} / {unit1Summary.total} concepts Practising+
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-[#172033]">{unit.title}</h2>
                    <ul className="space-y-1 text-sm text-[#475467]">
                      {unit.outcomes.map((out, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#8491A6] shrink-0" aria-hidden="true" />
                          <span>{out}</span>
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
                      className="px-4 py-2.5 rounded-[12px] border border-[#8491A6] bg-white hover:bg-[#F3F6FA] text-xs font-semibold text-[#172033] whitespace-nowrap min-h-[42px] shrink-0 self-start"
                    >
                      {unit1Skipped ? 'Retake mastery check' : 'Skip with mastery check'}
                    </button>
                  )}
                </div>

                {/* Vertical Nodes */}
                {unitLessons.length > 0 ? (
                  <div className="relative pl-6 sm:pl-10 space-y-3">
                    {/* Spine */}
                    <div
                      aria-hidden="true"
                      className="absolute left-[59px] sm:left-[75px] top-8 bottom-8 w-[2px] bg-[#E6EAF0]"
                    />

                    {unitLessons.map((lesson, idx) => {
                      const done = Boolean(snapshot.lessons[lesson.id]?.completed);
                      const prereqDone =
                        !lesson.prerequisiteLessonId ||
                        Boolean(snapshot.lessons[lesson.prerequisiteLessonId]?.completed) ||
                        unit1Skipped;
                      const firstUndone = unitLessons.find(
                        (l) => !snapshot.lessons[l.id]?.completed,
                      );
                      const isRecommended = !done && firstUndone?.id === lesson.id;
                      const needsReview = lesson.conceptIds.some(
                        (cid) => snapshot.concepts[cid]?.recommendedReview,
                      );
                      const isLocked = !done && !prereqDone && !isRecommended;
                      const isSelected = selectedLessonId === lesson.id;

                      const nodeStateLabel = done
                        ? 'Done'
                        : needsReview
                          ? 'Review'
                          : isRecommended
                            ? 'Next'
                            : isLocked
                              ? `Requires Lesson ${idx}`
                              : 'Ready';

                      return (
                        <div key={lesson.id} className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedLessonId((cur) =>
                                cur === lesson.id ? null : lesson.id,
                              )
                            }
                            aria-expanded={isSelected}
                            className={`w-full flex items-center justify-between gap-4 p-4 rounded-[18px] border text-left transition-colors min-h-[72px] ${
                              isSelected
                                ? 'bg-white border-[#2558E5] shadow-[0_4px_12px_rgba(37,88,229,0.08)]'
                                : 'bg-white border-[#E6EAF0] hover:border-[#8491A6]'
                            }`}
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <div
                                className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-semibold text-sm ${
                                  done
                                    ? 'bg-[#BDEFD9] text-[#115E42]'
                                    : needsReview
                                      ? 'bg-[#FFF8D6] text-[#5C4400]'
                                      : isRecommended
                                        ? 'bg-[#2558E5] text-white ring-4 ring-[#EAF0FF]'
                                        : isLocked
                                          ? 'bg-[#F3F6FA] text-[#667085]'
                                          : 'bg-white border-2 border-[#2558E5] text-[#1D49C4]'
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                                ) : needsReview ? (
                                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                ) : isRecommended ? (
                                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                                ) : isLocked ? (
                                  <Lock className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <Circle className="w-4 h-4" aria-hidden="true" />
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#172033] truncate">
                                  {lesson.order}. {lesson.title}
                                </div>
                                <div className="text-xs text-[#667085] mt-0.5 tabular-nums truncate">
                                  ~{lesson.estimatedMinutes} min · {lesson.modes.join(', ')}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 ${
                                done
                                  ? 'bg-[#E8F9F1] text-[#115E42]'
                                  : needsReview
                                    ? 'bg-[#FFF8D6] text-[#5C4400]'
                                    : isRecommended
                                      ? 'bg-[#EAF0FF] text-[#1D49C4]'
                                      : isLocked
                                        ? 'bg-[#F3F6FA] text-[#667085]'
                                        : 'bg-[#F8FAFC] text-[#1D49C4]'
                              }`}
                            >
                              {nodeStateLabel}
                            </span>
                          </button>

                          {isSelected && (
                            <div className="mt-2 ml-4 sm:ml-14 p-4 rounded-[16px] bg-[#F3F6FA] border border-[#E6EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="space-y-1">
                                <p className="text-sm text-[#475467]">{lesson.subtitle}</p>
                                <p className="text-xs text-[#667085]">
                                  Concepts: {lesson.conceptIds.join(', ')}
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
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-xs font-semibold whitespace-nowrap min-h-[42px] shrink-0"
                              >
                                <span>{done ? 'Review lesson' : 'Start lesson'}</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-[18px] border border-dashed border-[#CBD5E1] bg-white p-5 text-sm text-[#667085]">
                    Unit 2 lessons are coming soon once Python Unit 1 is mastered.
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* Explore Tracks Catalogue (Adapted cleanly from Reference Card Grammar) */
        <div className="space-y-8">
          <p className="text-xs text-[#667085]">
            Suggested progression, not a ranking of language difficulty. Pick the route that fits your goal.
          </p>

          {/* Browse by language horizontal strip */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#172033]">Browse by language</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll languages left"
                  className="w-8 h-8 rounded-full border border-[#E6EAF0] bg-white hover:bg-[#F3F6FA] flex items-center justify-center text-[#475467]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll languages right"
                  className="w-8 h-8 rounded-full border border-[#E6EAF0] bg-white hover:bg-[#F3F6FA] flex items-center justify-center text-[#475467]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={stripRef}
              className="flex gap-3 overflow-x-auto no-scrollbar pb-1"
            >
              {TRACKS.map((track) => {
                const statusWord =
                  track.status === 'available'
                    ? 'Ready'
                    : track.status === 'preview'
                      ? 'Preview'
                      : 'Soon';
                const statusColor =
                  track.status === 'available'
                    ? 'text-[#146C4B]'
                    : track.status === 'preview'
                      ? 'text-[#7A5900]'
                      : 'text-[#667085]';
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      if (track.status === 'available') {
                        setSubTab('path');
                      }
                    }}
                    className={`min-w-[104px] px-3 py-4 rounded-[16px] border bg-white flex flex-col items-center gap-2 shrink-0 transition-colors ${
                      track.status === 'available'
                        ? 'border-[#2558E5] hover:bg-[#EAF0FF]'
                        : 'border-[#E6EAF0] hover:border-[#8491A6]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-[12px] bg-[#F3F6FA] flex items-center justify-center text-[#172033]">
                      <TrackIcon languageKey={track.languageKey} className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-[#172033] whitespace-nowrap">
                      {track.languageLabel}
                    </span>
                    <span className={`text-[11px] font-medium ${statusColor}`}>{statusWord}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Browse by goal 4-col outlined cards */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#172033]">Browse by goal</h2>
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
                    className={`px-3 py-3 rounded-[14px] border flex items-center justify-center gap-2 text-xs font-semibold transition-colors min-h-[48px] ${
                      active
                        ? 'bg-[#EAF0FF] border-[#2558E5] text-[#1D49C4] ring-1 ring-[#2558E5]'
                        : 'bg-white border-[#E6EAF0] text-[#475467] hover:border-[#8491A6]'
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    <span className="whitespace-nowrap">{g.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Color-Capped Track Cards */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#172033]">
              {goalFilter === 'all' ? 'Recommended tracks' : 'Matching tracks'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTracks.map((track) => {
                const capClass =
                  track.capTone === 'primary-soft'
                    ? 'bg-[#EAF0FF] text-[#1D49C4]'
                    : track.capTone === 'mint'
                      ? 'bg-[#BDEFD9] text-[#115E42]'
                      : track.capTone === 'lemon'
                        ? 'bg-[#FFE16B] text-[#5C4400]'
                        : 'bg-[#FFF1EE] text-[#A6361F]';

                return (
                  <article
                    key={track.id}
                    className="rounded-[20px] border border-[#E6EAF0] bg-white overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(23,32,51,0.04)]"
                  >
                    <div className={`h-24 flex items-center justify-center ${capClass}`}>
                      <TrackIcon languageKey={track.languageKey} className="w-9 h-9" />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-semibold text-[#667085]">{track.shortMeta}</p>
                        <h3 className="mt-1 text-base font-bold text-[#172033]">{track.title}</h3>
                        <p className="mt-1.5 text-xs text-[#667085]">
                          {track.coreTopics.join(' · ')}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#E6EAF0] flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#475467]">
                          {track.conceptCountLabel}
                        </span>
                        {track.status === 'available' ? (
                          <button
                            type="button"
                            onClick={() => setSubTab('path')}
                            className="px-2.5 py-1 rounded-full bg-[#E8F9F1] text-[#115E42] text-xs font-semibold hover:bg-[#BDEFD9] transition-colors"
                          >
                            Open track
                          </button>
                        ) : track.status === 'preview' ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#FFF8D6] text-[#5C4400] text-xs font-semibold">
                            Preview
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-[#F3F6FA] text-[#667085] text-xs font-semibold">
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

          {/* High-Contrast Placement Banner Card */}
          <section className="rounded-[20px] bg-[#2558E5] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <h2 className="text-xl font-bold tracking-[-0.01em]">Already know some code?</h2>
              <p className="mt-1 text-sm text-[#EAF0FF]">
                Take an optional 3-minute check to jump straight to your real starting unit.
              </p>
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
              className="px-5 py-3 rounded-full bg-white text-[#1D49C4] hover:bg-[#EAF0FF] text-sm font-semibold whitespace-nowrap min-h-[44px] shrink-0"
            >
              Start placement check
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
