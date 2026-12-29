import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { LESSONS, PLACEMENT_ITEMS, UNITS } from '../../data/curriculum.ts';
import { previewExecutionAdapter } from '../../engine/executionAdapter.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult, ExerciseStep, NavTab } from '../../types/cantoon.ts';
import { ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import { CodeEditor } from '../lesson/CodeEditor.tsx';
import { FeedbackPanel, OutputPanel } from '../lesson/LessonPanels.tsx';

export const PracticeSessionView: React.FC<{
  kind: 'practice' | 'placement';
  mode?: 'mixed' | 'debug' | 'write' | 'concept';
  conceptId?: string;
  unitId?: string;
  returnTab: NavTab;
}> = ({ kind, mode = 'mixed', conceptId, unitId, returnTab }) => {
  const {
    snapshot,
    setRoute,
    recordExerciseAttempt,
    recordEvent,
    recordUnitSkipResult,
  } = useLearner();

  const items = useMemo<ExerciseStep[]>(() => {
    if (kind === 'placement') return PLACEMENT_ITEMS;
    const allExercises = LESSONS.flatMap((l) =>
      l.steps.filter((s) => s.kind === 'exercise' && (s.mode === 'predict' || s.mode === 'write' || s.mode === 'debug')),
    );
    if (mode === 'concept' && conceptId) {
      const matched = allExercises.filter((s) => s.conceptId === conceptId);
      return matched.length > 0 ? matched.slice(0, 3) : allExercises.slice(0, 2);
    }
    if (mode === 'debug') return allExercises.filter((s) => s.mode === 'debug').slice(0, 3);
    if (mode === 'write') return allExercises.filter((s) => s.mode === 'write').slice(0, 3);
    return allExercises.slice(0, 4);
  }, [kind, mode, conceptId]);

  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [code, setCode] = useState(items[0]?.starterCode ?? '');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const item = items[idx];

  const advance = (wasCorrect: boolean) => {
    const nextCorrect = correctCount + (wasCorrect ? 1 : 0);
    setCorrectCount(nextCorrect);

    if (idx === items.length - 1) {
      if (kind === 'placement') {
        const passed = nextCorrect >= Math.ceil(items.length * 0.75);
        const targetUnit = UNITS.find((u) => u.id === (unitId ?? 'py-unit-1'));
        recordUnitSkipResult(unitId ?? 'py-unit-1', passed, targetUnit?.conceptIds ?? []);
      } else {
        recordEvent('spaced_review_completed', conceptId ?? null, {
          passed: nextCorrect >= 1,
          intervalDays: 1,
        });
      }
      setDone(true);
      return;
    }

    const nextIdx = idx + 1;
    setIdx(nextIdx);
    setPicked(null);
    setExecResult(null);
    setCode(items[nextIdx]?.starterCode ?? '');
  };

  const handlePredict = (optId: string) => {
    if (!item) return;
    setPicked(optId);
    const ok = optId === item.correctOptionId;
    playSoftFeedbackSound(ok ? 'pass' : 'miss', snapshot.preferences.soundEnabled);
    if (kind === 'practice') {
      recordExerciseAttempt({
        conceptId: item.conceptId,
        mode: 'predict',
        passed: ok,
        hintTierMax: 'none',
        hintMultiplier: ok ? 1 : 0,
        isFirstTry: true,
        timeToFirstActionMs: 1200,
        outcomeKind: ok ? 'ok' : 'wrong-option',
        xpLabel: `Practice review · ${item.title}`,
        xpBase: 10,
      });
    }
  };

  const handleRun = async () => {
    if (!item) return;
    setIsRunning(true);
    const res = await previewExecutionAdapter.run('python', code, item.tests);
    setExecResult(res);
    setIsRunning(false);
    const ok = res.kind === 'ok';
    playSoftFeedbackSound(ok ? 'pass' : 'miss', snapshot.preferences.soundEnabled);
    if (kind === 'practice' && res.kind !== 'timeout' && res.kind !== 'system-error') {
      recordExerciseAttempt({
        conceptId: item.conceptId,
        mode: item.mode ?? 'write',
        passed: ok,
        hintTierMax: 'none',
        hintMultiplier: ok ? 1 : 0,
        isFirstTry: true,
        timeToFirstActionMs: 1500,
        outcomeKind: res.kind,
        xpLabel: `Practice · ${item.title}`,
        xpBase: 15,
      });
    }
  };

  if (done || !item) {
    const passedPlacement = kind === 'placement' && correctCount >= Math.ceil(items.length * 0.75);
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-[500px] cantoon-card p-6 sm:p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#BDEFD9] text-[#115E42] flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#172033]">
              {kind === 'placement'
                ? passedPlacement
                  ? 'Unit 1 verified at Practising'
                  : 'Lesson 1 is the best starting spot'
                : 'Session complete'}
            </h1>
            <p className="mt-2 text-sm text-[#475467] tabular-nums">
              {correctCount} of {items.length} checked cleanly.
              {kind === 'placement' && passedPlacement
                ? ' Verified skip grants Practising credit — complete spaced checks later to reach Mastered.'
                : kind === 'placement'
                  ? ' No worries at all — Python Unit 1 takes about 35 minutes at a calm pace.'
                  : ' Every reviewed item showed why the right approach works.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="w-full py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[46px]"
          >
            Back to {returnTab.charAt(0).toUpperCase() + returnTab.slice(1)}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="h-14 sm:h-16 px-4 sm:px-6 bg-white border-b border-[#E6EAF0] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setRoute({ view: 'app', tab: returnTab })}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475467] hover:text-[#172033]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Exit</span>
        </button>
        <span className="text-xs font-semibold text-[#475467] tabular-nums">
          {kind === 'placement' ? 'Placement check' : 'Practice'} · {idx + 1} / {items.length}
        </span>
        <div className="w-12" aria-hidden="true" />
      </header>

      <main className="flex-1 flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-[680px] space-y-5">
          <div className="cantoon-card p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#2558E5]">{item.mode?.toUpperCase()}</p>
              <h1 className="mt-1 text-[22px] font-bold text-[#172033]">{item.title}</h1>
              <p className="mt-2 text-[15px] text-[#475467]">{item.prompt}</p>
            </div>

            {item.mode === 'predict' ? (
              <div className="space-y-4">
                {item.readOnlySnippet && <ReadOnlyCodeBlock code={item.readOnlySnippet} />}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {item.options?.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handlePredict(opt.id)}
                      className={`px-4 py-3 rounded-[12px] border text-left font-mono text-sm font-semibold min-h-[48px] ${
                        picked === opt.id
                          ? opt.id === item.correctOptionId
                            ? 'bg-[#E8F9F1] border-[#146C4B] text-[#115E42]'
                            : 'bg-[#FFF1EE] border-[#A6361F] text-[#A6361F]'
                          : 'bg-white border-[#E6EAF0] text-[#172033] hover:border-[#2558E5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {picked && (
                  <div className="rounded-[14px] bg-[#F3F6FA] p-4 space-y-3">
                    <p className="text-sm text-[#172033]">
                      <strong>Why:</strong> {item.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={() => advance(picked === item.correctOptionId)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#2558E5] text-white text-sm font-semibold min-h-[44px]"
                    >
                      <span>{idx === items.length - 1 ? 'See summary' : 'Next'}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <CodeEditor
                  value={code}
                  onChange={setCode}
                  onRun={() => void handleRun()}
                  onReset={() => {
                    setCode(item.starterCode ?? '');
                    setExecResult(null);
                  }}
                  isRunning={isRunning}
                  fontSize={snapshot.preferences.editorFontSize}
                  tabSize={snapshot.preferences.editorTabSize}
                  showLineNumbers={snapshot.preferences.editorLineNumbers}
                  darkWell={snapshot.preferences.editorDarkWell}
                />
                <OutputPanel result={execResult} isRunning={isRunning} />
                <FeedbackPanel
                  result={execResult}
                  passedMessage={item.explanation}
                  onContinue={() => advance(true)}
                  continueLabel={idx === items.length - 1 ? 'See summary' : 'Next'}
                />
                {execResult && execResult.kind !== 'ok' && kind === 'placement' && (
                  <button
                    type="button"
                    onClick={() => advance(false)}
                    className="text-xs font-semibold text-[#475467] underline"
                  >
                    Skip this placement item
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
