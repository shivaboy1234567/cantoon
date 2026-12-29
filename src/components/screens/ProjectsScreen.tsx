import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { PROJECTS, getProjectById } from '../../data/curriculum.ts';
import { previewExecutionAdapter } from '../../engine/executionAdapter.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult } from '../../types/cantoon.ts';
import { VerificationBadge } from '../shared/Primitives.tsx';
import { CodeEditor } from '../lesson/CodeEditor.tsx';
import { FeedbackPanel, OutputPanel } from '../lesson/LessonPanels.tsx';

export const ProjectsScreen: React.FC<{ initialProjectId?: string | null }> = ({
  initialProjectId = null,
}) => {
  const { snapshot, saveProjectMilestone } = useLearner();
  const [activeProjectId, setActiveProjectId] = useState<string | null>(initialProjectId);
  const [activeMilestoneId, setActiveMilestoneId] = useState<string>('m1');
  const [resultMap, setResultMap] = useState<Record<string, ExecutionResult | null>>({});
  const [running, setRunning] = useState(false);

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
      const exec = await previewExecutionAdapter.run('python', code, tests);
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-sm font-semibold text-[#475467] hover:bg-white border border-transparent hover:border-[#E6EAF0]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>All projects</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-[#172033]">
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
          <div className="space-y-3">
            <p className="text-sm text-[#475467] leading-relaxed">{activeProject.subtitle}</p>

            {activeProject.milestones.map((m) => {
              const r = snapshot.projects[`${activeProject.id}:${m.id}`];
              const mVerified =
                m.hiddenTests.length > 0 ? r?.visiblePassed && r?.hiddenPassed : r?.visiblePassed;
              const isOpen = milestone.id === m.id;
              return (
                <div
                  key={m.id}
                  className={`rounded-[16px] border bg-white overflow-hidden ${
                    isOpen ? 'border-[#2558E5]' : 'border-[#E6EAF0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveMilestoneId(m.id)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          mVerified
                            ? 'bg-[#BDEFD9] text-[#115E42]'
                            : isOpen
                              ? 'bg-[#2558E5] text-white'
                              : 'bg-[#F3F6FA] text-[#475467]'
                        }`}
                      >
                        {mVerified ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : m.label}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#172033] truncate">
                          {m.title}
                        </div>
                        <div className="text-[11px] text-[#667085]">{m.scaffoldingLevel}</div>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#667085]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#667085]" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-[#E6EAF0] space-y-3 text-sm text-[#475467]">
                      <p className="leading-relaxed">{m.prompt}</p>
                      <div className="rounded-[12px] bg-[#FFF8D6] px-3 py-2 text-xs text-[#5C4400]">
                        <strong>Hint:</strong> {m.hint}
                      </div>
                      {m.hiddenTests.length > 0 && (
                        <div className="flex items-center gap-2 text-xs text-[#667085]">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Also checked against {m.hiddenTests.length} hidden variant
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
                className="w-full py-2.5 px-4 rounded-[12px] border border-[#E6EAF0] bg-white hover:bg-[#F3F6FA] text-xs font-semibold text-[#475467] inline-flex items-center justify-center gap-2"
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

          {/* Right: Editor & Verification Console */}
          <div className="space-y-4 min-w-0">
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
            />
            <OutputPanel result={result} isRunning={running} />
            <FeedbackPanel
              result={result}
              passedMessage={
                milestone.hiddenTests.length > 0
                  ? `${milestone.label} verified — all visible and hidden test variants passed.`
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
    );
  }

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.015em] text-[#172033]">Projects</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Apply concepts in real mini-builds where scaffolding fades milestone by milestone.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PROJECTS.map((proj) => {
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

          return (
            <article key={proj.id} className="cantoon-card p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[#667085]">
                    {proj.difficultyLabel} · {proj.durationRange}
                  </span>
                  <VerificationBadge status={badgeStatus} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#172033]">{proj.title}</h2>
                  <p className="mt-1.5 text-sm text-[#475467] leading-relaxed">{proj.subtitle}</p>
                </div>
                <div className="text-xs text-[#667085] tabular-nums">
                  {verifiedCount} / {proj.milestones.length} milestones verified
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveProjectId(proj.id);
                  setActiveMilestoneId(proj.milestones[0].id);
                }}
                className="w-full py-2.5 px-4 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[44px]"
              >
                {verifiedCount > 0 ? 'Continue project' : 'Open project'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
