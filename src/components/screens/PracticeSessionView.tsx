import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { LESSONS, PLACEMENT_ITEMS, UNITS } from '../../data/curriculum.ts';
import { fetchAvailableRuntimes, sandboxExecutionAdapter } from '../../engine/executionAdapter.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult, ExerciseStep, NavTab } from '../../types/cantoon.ts';
import { PipMascot, ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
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
  const [runtimeLabel, setRuntimeLabel] = useState<string | undefined>(undefined);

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
    const res = await sandboxExecutionAdapter.run('python', code, item.tests);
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
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-[500px] cantoon-card p-7 sm:p-9 text-center space-y-5 animate-cantoon-pop">
          <div className="mx-auto w-fit rounded-[26px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] p-3">
            <PipMascot mood={kind === 'placement' && !passedPlacement ? 'encourage' : 'celebrate'} size={96} decorative />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-[#2B2623]">
              {kind === 'placement'
                ? passedPlacement
                  ? 'Unit 1 verified at Practising'
                  : 'Lesson 1 is the best starting spot'
                : 'Session complete'}
            </h1>
            <p className="mt-2 text-sm font-semibold text-[#5C554E] tabular-nums leading-relaxed">
              {correctCount} of {items.length} checked cleanly.
              {kind === 'placement' && passedPlacement
                ? ' Verified skip grants Practising credit — complete spaced checks later to reach Mastered.'
                : kind === 'placement'
                  ? ' No worries at all — Python Unit 1 takes about 35 minutes at a comfortable pace.'
                  : ' Every reviewed item showed why the right approach works.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="cantoon-btn-primary w-full py-3 text-sm min-h-[46px]"
          >
            Back to {returnTab.charAt(0).toUpperCase() + returnTab.slice(1)}
          </button>
        </div>
      </div>
    );
  }

  const pct = Math.round(((idx + 1) / items.length) * 100);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="h-14 sm:h-16 px-4 sm:px-6 bg-[#FFFDF9] border-b-[1.5px] border-[#EAE1D3] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setRoute({ view: 'app', tab: returnTab })}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5C554E] hover:text-[#2B2623]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Exit</span>
        </button>
        <div className="flex-1 max-w-[300px] flex items-center gap-2.5">
          <ProgressPill
            percent={pct}
            tone={kind === 'placement' ? 'sky' : 'butter'}
            label={`${kind === 'placement' ? 'Placement' : 'Practice'} progress`}
            size="sm"
          />
          <span className="text-xs font-bold text-[#5C554E] tabular-nums whitespace-nowrap">
            {idx + 1}/{items.length}
          </span>
        </div>
        <div className="w-12" aria-hidden="true" />
      </header>

      <main className="flex-1 flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-[680px] space-y-5 animate-cantoon-pop" key={idx}>
          <div className="cantoon-card p-6 sm:p-8 space-y-5">
            <div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF8DC] border border-[#F2D377] text-[#745000] text-[11px] font-bold capitalize">
                {item.mode}
              </span>
              <h1 className="font-display mt-2 text-[24px] font-semibold text-[#2B2623]">{item.title}</h1>
              <p className="mt-2 text-[15px] font-semibold text-[#5C554E]">{item.prompt}</p>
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
                      className={`px-4 py-3 rounded-[16px] border-[1.5px] border-b-[3px] text-left font-mono text-sm font-semibold min-h-[50px] transition-colors ${
                        picked === opt.id
                          ? opt.id === item.correctOptionId
                            ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                            : 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                          : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:bg-[#ECF6FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {picked && (
                  <div className="rounded-[18px] bg-[#FCF7EE] border-[1.5px] border-[#EAE1D3] p-4 space-y-3">
                    <p className="text-sm font-semibold text-[#2B2623]">
                      <strong>Why:</strong> {item.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={() => advance(picked === item.correctOptionId)}
                      className="cantoon-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[44px]"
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
                  mode={execResult?.mode === 'preview' ? 'preview' : 'sandbox'}
                  runtimeLabel={runtimeLabel}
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
                    className="text-xs font-bold text-[#5C554E] underline"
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
