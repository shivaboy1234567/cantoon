import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Lock,
  Rocket,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { PROJECTS, getProjectById } from '../../data/curriculum.ts';
import { fetchAvailableRuntimes, sandboxExecutionAdapter } from '../../engine/executionAdapter.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult } from '../../types/cantoon.ts';
import { PipMascot, PipSpeechBubble, VerificationBadge } from '../shared/Primitives.tsx';
import { CodeEditor } from '../lesson/CodeEditor.tsx';
import { FeedbackPanel, OutputPanel } from '../lesson/LessonPanels.tsx';
import { GameCardGrid } from '../games/GameCardGrid.tsx';
import { SandboxPlayground } from './SandboxPlayground.tsx';

export const ProjectsScreen: React.FC<{ initialProjectId?: string | null }> = ({
  initialProjectId = null,
}) => {
  const {
    snapshot,
    saveProjectMilestone,
    setRoute,
    tourProjectViewRequest,
    clearTourProjectViewRequest,
  } = useLearner();
  const [activeProjectId, setActiveProjectId] = useState<string | null>(initialProjectId);
  const [activeMilestoneId, setActiveMilestoneId] = useState<string>('m1');
  const [resultMap, setResultMap] = useState<Record<string, ExecutionResult | null>>({});
  const [running, setRunning] = useState(false);
  const [runtimeLabel, setRuntimeLabel] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!tourProjectViewRequest) return;
    if (tourProjectViewRequest.mode === 'overview') {
      setActiveProjectId(null);
    } else if (tourProjectViewRequest.mode === 'open' && tourProjectViewRequest.projectId) {
      setActiveProjectId(tourProjectViewRequest.projectId);
      if (tourProjectViewRequest.milestoneId) {
        setActiveMilestoneId(tourProjectViewRequest.milestoneId);
      }
    }
    clearTourProjectViewRequest();
  }, [tourProjectViewRequest, clearTourProjectViewRequest]);

  useEffect(() => {
    let cancelled = false;
    fetchAvailableRuntimes().then((list) => {
      if (cancelled) return;
      const py = list.find((r) => r.language === 'python' && r.status !== 'unavailable');
      if (py) setRuntimeLabel(py.version);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeProject = activeProjectId ? getProjectById(activeProjectId) : null;

  if (activeProject) {
    const milestone =
      activeProject.milestones.find((m) => m.id === activeMilestoneId) ??
      activeProject.milestones[0];
    const recKey = `${activeProject.id}:${milestone.id}`;
    const stored = snapshot.projects[recKey];
    const code = stored?.savedCode ? stored.savedCode : milestone.starterCode;
    const result = resultMap[recKey] ?? null;

    const allVerified = activeProject.milestones.every((m) => {
      const r = snapshot.projects[`${activeProject.id}:${m.id}`];
      return m.hiddenTests.length > 0 ? r?.visiblePassed && r?.hiddenPassed : r?.visiblePassed;
    });

    const handleRunMilestone = async () => {
      setRunning(true);
      const tests = [...milestone.visibleTests, ...milestone.hiddenTests];
      const exec = await sandboxExecutionAdapter.run('python', code, tests);
      setResultMap((prev) => ({ ...prev, [recKey]: exec }));
      setRunning(false);

      if (exec.kind === 'ok') {
        const visiblePassed = exec.testResults.filter((t) => !t.hidden).every((t) => t.passed);
        const hiddenPassed = exec.testResults.filter((t) => t.hidden).every((t) => t.passed);
        saveProjectMilestone({
          projectId: activeProject.id,
          milestoneId: milestone.id,
          savedCode: code,
          visiblePassed,
          hiddenPassed,
          minutesDelta: 1.5,
        });
        playSoftFeedbackSound('pass', snapshot.preferences.soundEnabled);
      } else {
        playSoftFeedbackSound('miss', snapshot.preferences.soundEnabled);
      }
    };

    const toggleExplored = () => {
      saveProjectMilestone({
        projectId: activeProject.id,
        milestoneId: milestone.id,
        selfMarkedExplored: !(stored?.selfMarkedExplored),
      });
    };

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveProjectId(null)}
              className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>All projects</span>
            </button>
            <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#2B2623]">
              {activeProject.title}
            </h1>
          </div>
          <VerificationBadge
            status={
              allVerified
                ? 'verified'
                : stored?.selfMarkedExplored
                  ? 'unverified-exploration'
                  : 'in-progress'
            }
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start">
          {/* Left: Milestone Accordion */}
          <div data-tour="projects-milestones" className="space-y-3">
            <p className="text-sm font-semibold text-[#5C554E] leading-relaxed">{activeProject.subtitle}</p>

            {activeProject.milestones.map((m) => {
              const r = snapshot.projects[`${activeProject.id}:${m.id}`];
              const mVerified =
                m.hiddenTests.length > 0 ? r?.visiblePassed && r?.hiddenPassed : r?.visiblePassed;
              const isOpen = milestone.id === m.id;
              return (
                <div
                  key={m.id}
                  className={`rounded-[20px] border-[1.5px] border-b-[3px] bg-white overflow-hidden ${
                    isOpen
                      ? 'border-[#9ED0F7] border-b-[#78BCEF]'
                      : 'border-[#EAE1D3] border-b-[#DDD0BD]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveMilestoneId(m.id)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-[11px] text-xs font-extrabold flex items-center justify-center shrink-0 border ${
                          mVerified
                            ? 'bg-[#FFE89E] border-[#EAC760] text-[#5C3D00]'
                            : isOpen
                              ? 'bg-[#ECF6FF] border-[#9ED0F7] text-[#165482]'
                              : 'bg-[#FCF7EE] border-[#EAE1D3] text-[#5C554E]'
                        }`}
                      >
                        {mVerified ? <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" /> : m.label}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-base font-semibold text-[#2B2623] truncate">
                          {m.title}
                        </div>
                        <div className="text-[11px] font-semibold text-[#766D64]">{m.scaffoldingLevel}</div>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#766D64]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#766D64]" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div
                      data-tour="projects-task"
                      className="px-4 pb-4 pt-3 border-t border-[#EAE1D3] space-y-3 text-sm text-[#5C554E]"
                    >
                      <p className="font-semibold leading-relaxed">{m.prompt}</p>
                      {m.recommendedLessonLabel && (() => {
                        const recDone =
                          !m.recommendedLessonId ||
                          Boolean(snapshot.lessons[m.recommendedLessonId]?.completed) ||
                          Boolean(snapshot.unitSkips['py-unit-1']?.passed);
                        if (recDone) {
                          return (
                            <div className="text-xs font-semibold text-[#176642]">
                              Builds on: {m.recommendedLessonLabel}
                            </div>
                          );
                        }
                        return (
                          <div className="rounded-[14px] bg-[#FFF8DC] border border-[#EAC760] px-3.5 py-2.5 text-xs font-semibold text-[#745000] space-y-2">
                            <div>
                              <strong>Recommended first:</strong> {m.recommendedLessonLabel}. You can still try this milestone now.
                            </div>
                            {m.recommendedLessonId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRoute({
                                    view: 'lesson',
                                    lessonId: m.recommendedLessonId!,
                                    returnTab: 'projects',
                                  })
                                }
                                className="inline-flex items-center gap-1 font-extrabold text-[#165482] hover:underline"
                              >
                                <span>Open lesson</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      })()}
                      <div className="rounded-[14px] bg-[#ECF6FF] border border-[#9ED0F7] px-3.5 py-2.5 text-xs font-semibold text-[#165482]">
                        <strong>Hint:</strong> {m.hint}
                      </div>
                      {m.hiddenTests.length > 0 && (
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#766D64]">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Also checked against {m.hiddenTests.length} hidden test
                            {m.hiddenTests.length === 1 ? '' : 's'} to prevent hardcoded output.
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {activeProject.openEnded && (
              <button
                type="button"
                onClick={toggleExplored}
                className="cantoon-btn-soft w-full py-2.5 px-4 text-xs inline-flex items-center justify-center gap-2"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {stored?.selfMarkedExplored
                    ? 'Remove explored mark'
                    : 'Mark as explored (unverified)'}
                </span>
              </button>
            )}
          </div>

          {/* Right: Crisp Editor & Verification Console */}
          <div className="space-y-4 min-w-0">
            <div data-tour="projects-editor">
              <CodeEditor
                filename={`${activeProject.id}_${milestone.id}.py`}
                value={code}
                onChange={(val) =>
                  saveProjectMilestone({
                    projectId: activeProject.id,
                    milestoneId: milestone.id,
                    savedCode: val,
                  })
                }
                onRun={() => void handleRunMilestone()}
                onReset={() =>
                  saveProjectMilestone({
                    projectId: activeProject.id,
                    milestoneId: milestone.id,
                    savedCode: milestone.starterCode,
                  })
                }
                runLabel="Verify milestone"
                errorLine={result?.kind === 'syntax-error' ? result.line : null}
                fontSize={snapshot.preferences.editorFontSize}
                tabSize={snapshot.preferences.editorTabSize}
                showLineNumbers={snapshot.preferences.editorLineNumbers}
                darkWell={snapshot.preferences.editorDarkWell}
                isRunning={running}
                mode={result?.mode === 'preview' ? 'preview' : 'sandbox'}
                runtimeLabel={runtimeLabel}
              />
            </div>
            <div data-tour="projects-verify-output" className="space-y-4">
              <OutputPanel result={result} isRunning={running} />
              <FeedbackPanel
                result={result}
                passedMessage={
                  milestone.hiddenTests.length > 0
                    ? `${milestone.label} verified — all visible and hidden variants passed.`
                    : `${milestone.label} passed all visible checks.`
                }
                onContinue={
                  milestone.order < activeProject.milestones.length
                    ? () => setActiveMilestoneId(activeProject.milestones[milestone.order].id)
                    : undefined
                }
                continueLabel="Next milestone"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <PipMascot mood="code" size={78} ring />
        <div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-semibold text-[#2B2623]">Projects</h1>
          <PipSpeechBubble direction="left" tone="white" className="mt-1.5 inline-block">
            Apply concepts in real mini-builds as scaffolding gently fades.
          </PipSpeechBubble>
        </div>
      </div>

      <div data-tour="projects-cards" className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {PROJECTS.map((proj, pIdx) => {
          const verifiedCount = proj.milestones.filter((m) => {
            const r = snapshot.projects[`${proj.id}:${m.id}`];
            return m.hiddenTests.length > 0 ? r?.visiblePassed && r?.hiddenPassed : r?.visiblePassed;
          }).length;
          const allVerified = verifiedCount === proj.milestones.length;
          const anyExplored = proj.milestones.some(
            (m) => snapshot.projects[`${proj.id}:${m.id}`]?.selfMarkedExplored,
          );
          const badgeStatus = allVerified
            ? 'verified'
            : anyExplored && verifiedCount === 0
              ? 'unverified-exploration'
              : 'in-progress';
          const capTone =
            pIdx % 3 === 0
              ? 'bg-[#ECF6FF] text-[#165482]'
              : pIdx % 3 === 1
                ? 'bg-[#FFF1E8] text-[#9E3F1A]'
                : 'bg-[#EAF9F1] text-[#176642]';

          return (
            <article key={proj.id} className="cantoon-card overflow-hidden flex flex-col justify-between">
              <div className={`h-24 px-6 flex items-center justify-between ${capTone}`}>
                <Rocket className="w-9 h-9" aria-hidden="true" />
                <VerificationBadge status={badgeStatus} />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#766D64]">
                    {proj.difficultyLabel} · {proj.durationRange}
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-[#2B2623]">{proj.title}</h2>
                  <p className="text-sm font-semibold text-[#5C554E] leading-relaxed">{proj.subtitle}</p>
                  {proj.prerequisiteLabel && (
                    <p className="text-xs font-semibold text-[#766D64]">
                      Recommended after: {proj.prerequisiteLabel}
                    </p>
                  )}
                  <div className="text-xs font-bold text-[#176642] tabular-nums pt-1">
                    {verifiedCount} / {proj.milestones.length} milestones verified
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    setActiveMilestoneId(proj.milestones[0].id);
                  }}
                  className="cantoon-btn-primary w-full py-3 px-5 text-sm min-h-[46px]"
                >
                  {verifiedCount > 0 ? 'Continue project' : 'Open project'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Multi-language live sandbox */}
      <div className="pt-4 border-t-[1.5px] border-dashed border-[#DDD0BD]">
        <SandboxPlayground
          fontSize={snapshot.preferences.editorFontSize}
          tabSize={snapshot.preferences.editorTabSize}
          showLineNumbers={snapshot.preferences.editorLineNumbers}
          darkWell={snapshot.preferences.editorDarkWell}
        />
      </div>

      {/* Specialized Mini-Games for Unit 1 & Unit 2 */}
      <section className="space-y-3 pt-4 border-t-[1.5px] border-dashed border-[#DDD0BD]">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#2B2623]">
            Unit 1 Concept Mini-Games
          </h2>
          <p className="text-sm font-semibold text-[#766D64]">
            Play a specialized interactive game for every Unit 1 concept — from labeled memory boxes to mystery functions.
          </p>
        </div>
        <GameCardGrid unitId="py-unit-1" returnTab="projects" />
      </section>

      <section className="space-y-3 pt-4 border-t-[1.5px] border-dashed border-[#DDD0BD]">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#2B2623]">
            Unit 2 Concept Mini-Games
          </h2>
          <p className="text-sm font-semibold text-[#766D64]">
            Master lists, loops, dictionaries, running totals, and text tools with 5 hands-on games.
          </p>
        </div>
        <GameCardGrid unitId="py-unit-2" returnTab="projects" />
      </section>
    </div>
  );
};
