import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  Shuffle,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { getConceptById, getLessonById } from '../../data/curriculum.ts';
import { previewExecutionAdapter } from '../../engine/executionAdapter.ts';
import { hintCreditMultiplierForMaxTier } from '../../engine/mastery.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult, HintItem, NavTab } from '../../types/cantoon.ts';
import { ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import { CodeEditor } from '../lesson/CodeEditor.tsx';
import { CodePuzzle } from '../lesson/CodePuzzle.tsx';
import { FeedbackPanel, HintDrawer, OutputPanel, RefresherCard } from '../lesson/LessonPanels.tsx';

function deterministicShuffle<T>(arr: T[], seed: string): T[] {
  const out = [...arr];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1664525 + 1013904223) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const LessonWorkspace: React.FC<{ lessonId: string; returnTab: NavTab }> = ({
  lessonId,
  returnTab,
}) => {
  const {
    snapshot,
    setRoute,
    recordExerciseAttempt,
    recordEvent,
    markLessonStep,
    user,
    signIn,
  } = useLearner();

  const lesson = getLessonById(lessonId);
  const [stepIdx, setStepIdx] = useState(0);
  const [completedSummary, setCompletedSummary] = useState(false);

  // Per-step state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [discoverAlt, setDiscoverAlt] = useState(false);
  const [placedTokenIds, setPlacedTokenIds] = useState<string[]>([]);
  const [codeValue, setCodeValue] = useState('');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [whyChoice, setWhyChoice] = useState<string | null>(null);
  const [stepPassed, setStepPassed] = useState(false);
  const [revealedHints, setRevealedHints] = useState(0);
  const [maxHintTier, setMaxHintTier] = useState<'none' | 'nudge' | 'targeted' | 'worked-example' | 'solution'>('none');
  const [attemptCount, setAttemptCount] = useState(0);
  const [useAltVariant, setUseAltVariant] = useState(false);
  const [showRefresher, setShowRefresher] = useState(false);
  const [masteryNote, setMasteryNote] = useState<string>('');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [mobilePane, setMobilePane] = useState<'task' | 'code' | 'output'>('task');
  const [outputUnread, setOutputUnread] = useState(false);
  const [splitPct, setSplitPct] = useState(40);
  const dragActiveRef = useRef(false);
  const firstActionAtRef = useRef<number>(Date.now());
  const sessionIdRef = useRef<string>(`${Date.now()}`);

  const step = lesson?.steps[stepIdx];

  // Reset per-step state whenever step changes or alt variant toggles
  useEffect(() => {
    if (!step) return;
    setSelectedOption(null);
    setDiscoverAlt(false);
    setPlacedTokenIds([]);
    setExecResult(null);
    setWhyChoice(null);
    setStepPassed(false);
    setRevealedHints(0);
    setMaxHintTier('none');
    setAttemptCount(0);
    setShowRefresher(false);
    setMasteryNote('');
    setMobilePane('task');
    setOutputUnread(false);
    firstActionAtRef.current = Date.now();
    const initialStarter =
      useAltVariant && step.alternateVariant?.starterCode
        ? step.alternateVariant.starterCode
        : step.starterCode ?? '';
    setCodeValue(initialStarter);
  }, [step?.id, useAltVariant]);

  // Esc closes help modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showHelpModal) setShowHelpModal(false);
        else if (completedSummary) setRoute({ view: 'app', tab: returnTab });
      }
      if (completedSummary && e.key === 'Enter') {
        setRoute({ view: 'app', tab: returnTab });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHelpModal, completedSummary, returnTab, setRoute]);

  const randomizedOptions = useMemo(() => {
    if (!step) return [];
    const raw =
      useAltVariant && step.alternateVariant?.options
        ? step.alternateVariant.options
        : step.options ?? [];
    if (step.mode !== 'predict') return raw;
    return deterministicShuffle(raw, `${step.id}-${sessionIdRef.current}`);
  }, [step, useAltVariant]);

  const activeCorrectOptionId =
    useAltVariant && step?.alternateVariant?.correctOptionId
      ? step.alternateVariant.correctOptionId
      : step?.correctOptionId;

  const activePrompt =
    useAltVariant && step?.alternateVariant?.prompt
      ? step.alternateVariant.prompt
      : step?.prompt ?? '';

  const activeSnippet =
    useAltVariant && step?.alternateVariant?.readOnlySnippet
      ? step.alternateVariant.readOnlySnippet
      : step?.readOnlySnippet ?? '';

  const activeTests =
    useAltVariant && step?.alternateVariant?.tests
      ? step.alternateVariant.tests
      : step?.tests ?? [];

  const activeExplanation =
    useAltVariant && step?.alternateVariant?.explanation
      ? step.alternateVariant.explanation
      : step?.explanation ?? '';

  if (!lesson || !step) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
        <div className="cantoon-card p-6 text-center space-y-3">
          <p className="text-sm text-[#475467]">Lesson not found.</p>
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="px-4 py-2 rounded-[10px] bg-[#2558E5] text-white text-sm font-semibold"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const handleRevealHint = (tier: HintItem['tier']) => {
    setRevealedHints((c) => Math.min(step.hints.length, c + 1));
    setMaxHintTier(tier);
    recordEvent('hint_opened', step.conceptId, { tier });
  };

  const logPassedStep = (outcomeKind: string) => {
    const multiplier = hintCreditMultiplierForMaxTier(maxHintTier);
    const updated = recordExerciseAttempt({
      conceptId: step.conceptId,
      mode: step.mode ?? 'predict',
      passed: true,
      hintTierMax: maxHintTier,
      hintMultiplier: multiplier,
      isFirstTry: attemptCount === 0,
      timeToFirstActionMs: Date.now() - firstActionAtRef.current,
      outcomeKind,
      xpLabel: `${lesson.title} · ${step.title}`,
      eventId: `xp-${lesson.id}-${step.id}`,
    });
    playSoftFeedbackSound('pass', snapshot.preferences.soundEnabled);
    if (multiplier === 0) {
      setMasteryNote('Solution viewed — 0× mastery credit; review scheduled tomorrow.');
    } else if (step.isProduceStep && multiplier === 1) {
      const cap = updated.state === 'mastered' ? 'Mastered!' : `${updated.producePasses} / 2 Produce checks toward Mastered`;
      setMasteryNote(`Passed unassisted · ${cap}`);
    } else {
      setMasteryNote(`Credit ${multiplier}× · Mastery state: ${updated.state.replace('-', ' ')}`);
    }
    setStepPassed(true);
  };

  const logMissedStep = (outcomeKind: string) => {
    const nextAttempts = attemptCount + 1;
    setAttemptCount(nextAttempts);
    const updated = recordExerciseAttempt({
      conceptId: step.conceptId,
      mode: step.mode ?? 'predict',
      passed: false,
      hintTierMax: maxHintTier,
      hintMultiplier: 0,
      isFirstTry: false,
      timeToFirstActionMs: Date.now() - firstActionAtRef.current,
      outcomeKind,
      xpLabel: '',
    });
    playSoftFeedbackSound('miss', snapshot.preferences.soundEnabled);
    if (updated.consecutiveMisses >= 3 && step.refresher) {
      setShowRefresher(true);
      recordEvent('refresher_shown', step.conceptId, { triggerMissCount: updated.consecutiveMisses });
    }
  };

  const handleCheckPredictOrHook = (optId: string) => {
    setSelectedOption(optId);
    if (step.kind === 'hook') {
      if (optId === activeCorrectOptionId) setStepPassed(true);
      return;
    }
    if (optId === activeCorrectOptionId) {
      logPassedStep('ok');
    } else {
      logMissedStep('wrong-option');
    }
  };

  const handleCheckArrange = () => {
    const correct = step.correctOrder ?? [];
    const ok =
      placedTokenIds.length === correct.length &&
      placedTokenIds.every((id, i) => id === correct[i]);
    if (ok) {
      setExecResult({
        kind: 'ok',
        mode: 'preview',
        stdout: placedTokenIds
          .map((id) => step.puzzleTokens?.find((t) => t.id === id)?.text ?? '')
          .join('\n'),
        testResults: [],
        durationMs: 2,
      });
      logPassedStep('ok');
    } else {
      setExecResult({
        kind: 'logic-mismatch',
        mode: 'preview',
        inputLabel: 'Order check',
        expected: 'Define price → compute total → print(total)',
        actual: placedTokenIds.length < correct.length ? 'Some lines are still in the bank.' : 'One or more lines are out of order.',
      });
      logMissedStep('arrange-mismatch');
    }
  };

  const handleRunCode = async () => {
    setIsRunning(true);
    setOutputUnread(true);
    const result = await previewExecutionAdapter.run('python', codeValue, activeTests);
    setExecResult(result);
    setIsRunning(false);
    setMobilePane('output');

    if (result.kind === 'timeout' || result.kind === 'system-error') {
      recordEvent('system_timeout', step.conceptId, { kind: result.kind });
      return;
    }

    if (result.kind === 'ok') {
      // Debug steps also require answering the brief "why it broke" check
      if (step.whyCheck && whyChoice !== step.whyCheck.correctOptionId) {
        return;
      }
      logPassedStep('ok');
    } else {
      logMissedStep(result.kind);
    }
  };

  const handleWhyPick = (id: string) => {
    setWhyChoice(id);
    if (execResult?.kind === 'ok' && id === step.whyCheck?.correctOptionId && !stepPassed) {
      logPassedStep('ok');
    }
  };

  const handleNextStep = () => {
    const isLast = stepIdx === lesson.steps.length - 1;
    markLessonStep(lesson.id, stepIdx + 1, isLast, 0.7);
    if (isLast) {
      setCompletedSummary(true);
    } else {
      setUseAltVariant(false);
      setStepIdx((i) => i + 1);
    }
  };

  const handleDividerMove = (e: MouseEvent) => {
    if (!dragActiveRef.current) return;
    const pct = Math.max(30, Math.min(55, (e.clientX / window.innerWidth) * 100));
    setSplitPct(pct);
  };

  useEffect(() => {
    const up = () => {
      dragActiveRef.current = false;
    };
    window.addEventListener('mousemove', handleDividerMove);
    window.addEventListener('mouseup', up);
    return () => {
      window.removeEventListener('mousemove', handleDividerMove);
      window.removeEventListener('mouseup', up);
    };
  }, []);

  if (completedSummary) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[520px] cantoon-card p-6 sm:p-8 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#BDEFD9] text-[#115E42] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#146C4B]">Lesson complete</p>
            <h1 className="mt-1 text-[28px] font-bold tracking-[-0.02em] text-[#172033]">
              {lesson.title}
            </h1>
            <p className="mt-2 text-sm text-[#475467] leading-relaxed">
              Your progress and scheduled reviews are updated. Unassisted Write and Debug passes move concepts toward Mastered after a 24-hour check.
            </p>
          </div>

          {!user && (
            <div className="rounded-[14px] bg-[#EAF0FF] border border-[#C7D7FE] p-4 text-left space-y-2.5">
              <p className="text-sm font-semibold text-[#1D49C4]">
                Keep this progress across devices
              </p>
              <p className="text-xs text-[#475467]">
                Optional: sign in with Google to save your mastery map and history to your account.
              </p>
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-4 py-2 rounded-[10px] bg-[#2558E5] text-white text-xs font-semibold hover:bg-[#1D49C4]"
              >
                Sign in with Google
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="w-full py-3 px-6 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[46px]"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  const isCodeMode = step.mode === 'modify' || step.mode === 'write' || step.mode === 'debug';
  const progressPct = Math.round(((stepIdx + 1) / lesson.steps.length) * 100);
  const concept = getConceptById(step.conceptId);
  const errorLine = execResult?.kind === 'syntax-error' ? execResult.line : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Focused Lesson Header */}
      <header className="h-14 sm:h-16 px-3 sm:px-6 bg-white border-b border-[#E6EAF0] flex items-center justify-between gap-3 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => {
            markLessonStep(lesson.id, stepIdx, false, 0.2);
            setRoute({ view: 'app', tab: returnTab });
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[40px] whitespace-nowrap"
          aria-label="Save and exit lesson"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Save & exit</span>
        </button>

        <div className="flex-1 max-w-[420px] flex items-center gap-3 min-w-0">
          <span className="hidden md:inline text-xs font-semibold text-[#667085] whitespace-nowrap truncate">
            {lesson.title}
          </span>
          <div className="flex-1 h-2 rounded-full bg-[#E6EAF0] overflow-hidden" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
            <div
              className="h-full bg-[#2558E5] rounded-full transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-semibold text-[#475467] tabular-nums whitespace-nowrap">
            {stepIdx + 1} / {lesson.steps.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          aria-label="Lesson help"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[40px]"
        >
          <HelpCircle className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Help</span>
        </button>
      </header>

      {/* Mobile Segmented Switcher for Code Steps */}
      {isCodeMode && (
        <div className="lg:hidden sticky top-14 sm:top-16 z-20 bg-white border-b border-[#E6EAF0] px-3 py-2">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#F3F6FA]" role="tablist" aria-label="Workspace view">
            {(['task', 'code', 'output'] as const).map((pane) => (
              <button
                key={pane}
                type="button"
                role="tab"
                aria-selected={mobilePane === pane}
                onClick={() => {
                  setMobilePane(pane);
                  if (pane === 'output') setOutputUnread(false);
                }}
                className={`py-2 rounded-[8px] text-xs font-semibold capitalize transition-colors ${
                  mobilePane === pane
                    ? 'bg-white text-[#172033] shadow-[0_1px_2px_rgba(23,32,51,0.06)]'
                    : 'text-[#667085]'
                }`}
              >
                {pane}
                {pane === 'output' && outputUnread && mobilePane !== 'output' ? ' •' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Workspace Content */}
      {!isCodeMode ? (
        /* Centered Calm Brilliant-Style Focus Canvas (Hook / Discover / Predict / Arrange) */
        <main className="flex-1 flex flex-col items-center px-4 py-8 sm:py-12">
          <div className="w-full max-w-[660px] space-y-5">
            <div className="cantoon-card p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#2558E5]">
                  Step {stepIdx + 1} · {step.kind === 'hook' ? 'Warm-up' : step.kind === 'discover' ? 'Discover' : step.mode === 'arrange' ? 'Arrange' : 'Predict'}
                </p>
                <h1 className="mt-1.5 text-[24px] font-bold tracking-[-0.015em] text-[#172033]">
                  {step.title}
                </h1>
                <p className="mt-2 text-[15px] text-[#475467] leading-relaxed">{activePrompt}</p>
              </div>

              {/* DISCOVER Interactive Box Analogy */}
              {step.kind === 'discover' && step.discoverModel && (
                <div className="space-y-4">
                  <div className="rounded-[16px] bg-[#F3F6FA] border border-[#E6EAF0] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="rounded-[14px] bg-white border-2 border-[#2558E5] px-5 py-3 text-center">
                        <div className="text-[11px] font-mono font-semibold text-[#1D49C4]">
                          {step.discoverModel.label}
                        </div>
                        <div className="text-2xl font-mono font-bold text-[#172033] tabular-nums">
                          {discoverAlt ? step.discoverModel.altValue : step.discoverModel.initialValue}
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-[#667085]" aria-hidden="true" />
                      <div className="rounded-[14px] bg-[#E8F9F1] border border-[#BDEFD9] px-5 py-3 text-center">
                        <div className="text-[11px] font-mono font-semibold text-[#146C4B]">
                          total
                        </div>
                        <div className="text-2xl font-mono font-bold text-[#115E42] tabular-nums">
                          {Number(discoverAlt ? step.discoverModel.altValue : step.discoverModel.initialValue) * 2}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiscoverAlt((d) => !d)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#2558E5] bg-white hover:bg-[#EAF0FF] text-xs font-semibold text-[#1D49C4] whitespace-nowrap min-h-[42px]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Swap {step.discoverModel.label} to {discoverAlt ? step.discoverModel.initialValue : step.discoverModel.altValue}</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#667085]">{step.discoverModel.caption}</p>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[46px]"
                  >
                    <span>Got it, continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* HOOK & PREDICT Options */}
              {(step.kind === 'hook' || step.mode === 'predict') && (
                <div className="space-y-4">
                  {activeSnippet && <ReadOnlyCodeBlock code={activeSnippet} />}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {randomizedOptions.map((opt) => {
                      const picked = selectedOption === opt.id;
                      const isRight = opt.id === activeCorrectOptionId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleCheckPredictOrHook(opt.id)}
                          className={`px-4 py-3.5 rounded-[12px] border text-left font-mono text-sm font-semibold transition-colors min-h-[52px] flex items-center justify-between gap-2 ${
                            picked
                              ? isRight
                                ? 'bg-[#E8F9F1] border-[#146C4B] text-[#115E42]'
                                : 'bg-[#FFF1EE] border-[#A6361F] text-[#A6361F]'
                              : 'bg-white border-[#E6EAF0] text-[#172033] hover:border-[#2558E5] hover:bg-[#EAF0FF]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {picked && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption && (
                    <div
                      className={`rounded-[14px] p-4 text-sm leading-relaxed space-y-2 ${
                        selectedOption === activeCorrectOptionId
                          ? 'bg-[#E8F9F1] text-[#115E42]'
                          : 'bg-[#FFF1EE] text-[#A6361F]'
                      }`}
                    >
                      <p className="font-semibold">
                        {selectedOption === activeCorrectOptionId ? 'Nice!' : 'Let us look closer'}
                      </p>
                      <p>
                        {randomizedOptions.find((o) => o.id === selectedOption)?.feedback ?? activeExplanation}
                      </p>
                      {selectedOption === activeCorrectOptionId && masteryNote && (
                        <p className="text-xs font-semibold text-[#146C4B]">{masteryNote}</p>
                      )}
                      {selectedOption === activeCorrectOptionId && (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#115E42] text-white text-sm font-semibold min-h-[44px]"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ARRANGE Code Puzzle */}
              {step.mode === 'arrange' && step.puzzleTokens && (
                <div className="space-y-4">
                  <CodePuzzle
                    tokens={step.puzzleTokens}
                    placedIds={placedTokenIds}
                    onChangeOrder={setPlacedTokenIds}
                    disabled={stepPassed}
                  />
                  {!stepPassed && (
                    <button
                      type="button"
                      onClick={handleCheckArrange}
                      disabled={placedTokenIds.length === 0}
                      className="px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] disabled:opacity-50 text-white text-sm font-semibold min-h-[46px]"
                    >
                      Check order
                    </button>
                  )}
                  <FeedbackPanel
                    result={execResult}
                    passedMessage={activeExplanation}
                    masteryNote={masteryNote}
                    onContinue={handleNextStep}
                  />
                </div>
              )}
            </div>

            {/* Struggle policy controls */}
            {attemptCount >= 2 && step.alternateVariant && !stepPassed && (
              <button
                type="button"
                onClick={() => setUseAltVariant((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EAF0FF] text-[#1D49C4] text-xs font-semibold"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{useAltVariant ? 'Back to original example' : 'Try a fresh example'}</span>
              </button>
            )}

            {showRefresher && step.refresher && (
              <RefresherCard refresher={step.refresher} onDismiss={() => setShowRefresher(false)} />
            )}

            {step.hints.length > 0 && (
              <HintDrawer
                hints={step.hints}
                revealedCount={revealedHints}
                hasAttempted={attemptCount > 0}
                onRevealNext={handleRevealHint}
              />
            )}
          </div>
        </main>
      ) : (
        /* Desktop 2-Pane Split Workspace (Modify / Write / Debug) */
        <main className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Left Narrative / Task Pane */}
          <section
            className={`${mobilePane === 'task' ? 'flex' : 'hidden'} lg:flex flex-col p-4 sm:p-6 lg:p-8 space-y-5 overflow-y-auto lg:border-r lg:border-[#E6EAF0] bg-[#F8FAFC] lg:min-w-[340px]`}
            style={{ flexBasis: `${splitPct}%` }}
          >
            <div>
              <p className="text-xs font-semibold text-[#2558E5]">
                Step {stepIdx + 1} · {step.mode?.toUpperCase()}
              </p>
              <h1 className="mt-1.5 text-[22px] font-bold tracking-[-0.015em] text-[#172033]">
                {step.title}
              </h1>
              <p className="mt-2 text-[15px] text-[#475467] leading-relaxed">{activePrompt}</p>
            </div>

            {step.tip && (
              <div className="rounded-[14px] bg-[#EAF0FF] border border-[#C7D7FE] p-3.5 text-xs text-[#1D49C4] font-medium">
                {step.tip}
              </div>
            )}

            {attemptCount >= 2 && step.alternateVariant && !stepPassed && (
              <button
                type="button"
                onClick={() => setUseAltVariant((v) => !v)}
                className="inline-flex items-center gap-2 self-start px-3.5 py-2 rounded-full bg-white border border-[#2558E5] text-[#1D49C4] text-xs font-semibold"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{useAltVariant ? 'Return to original prompt' : 'Try a fresh example'}</span>
              </button>
            )}

            {attemptCount >= 4 && !stepPassed && concept?.prerequisiteConceptId && (
              <div className="rounded-[14px] bg-[#F3F6FA] border border-[#E6EAF0] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#172033]">
                  Want a quick step back? No pressure.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setRoute({
                      view: 'practice-session',
                      mode: 'concept',
                      conceptId: concept.prerequisiteConceptId,
                      returnTab,
                    })
                  }
                  className="text-xs font-semibold text-[#2558E5] hover:underline"
                >
                  Review prerequisite: {getConceptById(concept.prerequisiteConceptId)?.title}
                </button>
              </div>
            )}

            {showRefresher && step.refresher && (
              <RefresherCard refresher={step.refresher} onDismiss={() => setShowRefresher(false)} />
            )}

            <HintDrawer
              hints={step.hints}
              revealedCount={revealedHints}
              hasAttempted={attemptCount > 0}
              onRevealNext={handleRevealHint}
            />
          </section>

          {/* Draggable divider (Desktop only) */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize task and editor panes"
            onMouseDown={() => {
              dragActiveRef.current = true;
            }}
            className="hidden lg:block w-1.5 cursor-col-resize hover:bg-[#2558E5]/20 transition-colors shrink-0"
          />

          {/* Right Editor + Output Pane */}
          <section className="flex-1 flex flex-col p-4 sm:p-6 gap-4 min-w-0 bg-[#F8FAFC]">
            {/* Pinned mini-prompt strip on mobile Code tab */}
            <div className={`${mobilePane === 'code' ? 'block' : 'hidden'} lg:hidden rounded-[12px] bg-white border border-[#E6EAF0] px-3.5 py-2.5 text-xs text-[#475467]`}>
              <span className="font-semibold text-[#172033]">{step.title}:</span> {activePrompt}
            </div>

            <div className={`${mobilePane === 'code' ? 'block' : 'hidden'} lg:block`}>
              <CodeEditor
                filename="main.py"
                value={codeValue}
                onChange={setCodeValue}
                onRun={() => void handleRunCode()}
                onReset={() => {
                  setCodeValue(step.starterCode ?? '');
                  setExecResult(null);
                }}
                errorLine={errorLine}
                fontSize={snapshot.preferences.editorFontSize}
                tabSize={snapshot.preferences.editorTabSize}
                showLineNumbers={snapshot.preferences.editorLineNumbers}
                darkWell={snapshot.preferences.editorDarkWell}
                isRunning={isRunning}
                describedById="lesson-output-console"
              />
            </div>

            <div className={`${mobilePane === 'output' ? 'block' : 'hidden'} lg:block space-y-4`}>
              <OutputPanel result={execResult} isRunning={isRunning} id="lesson-output-console" />

              {/* Debug "why it broke" check */}
              {step.whyCheck && execResult?.kind === 'ok' && (
                <div className="cantoon-card p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#172033]">
                    {step.whyCheck.prompt}
                  </h3>
                  <div className="space-y-2">
                    {step.whyCheck.options.map((opt) => {
                      const picked = whyChoice === opt.id;
                      const isRight = opt.id === step.whyCheck!.correctOptionId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleWhyPick(opt.id)}
                          className={`w-full text-left px-4 py-3 rounded-[12px] border text-sm transition-colors ${
                            picked
                              ? isRight
                                ? 'bg-[#E8F9F1] border-[#146C4B] text-[#115E42] font-semibold'
                                : 'bg-[#FFF1EE] border-[#A6361F] text-[#A6361F]'
                              : 'bg-white border-[#E6EAF0] text-[#172033] hover:border-[#2558E5]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <FeedbackPanel
                result={execResult && (!step.whyCheck || stepPassed || execResult.kind !== 'ok') ? execResult : null}
                passedMessage={activeExplanation}
                masteryNote={masteryNote}
                onContinue={handleNextStep}
                continueLabel={stepIdx === lesson.steps.length - 1 ? 'Finish lesson' : 'Next step'}
                onRetry={() => void handleRunCode()}
              />
            </div>
          </section>
        </main>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 bg-[#172033]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace shortcuts and notes"
        >
          <div className="w-full max-w-[440px] cantoon-floating rounded-[20px] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#172033]">Workspace help</h2>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Close help"
                className="p-2 rounded-[8px] hover:bg-[#F3F6FA]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-2 text-sm text-[#475467]">
              <li><strong>Ctrl/Cmd + Enter</strong> runs your code immediately.</li>
              <li><strong>Tab</strong> inserts spaces matching your editor setting.</li>
              <li><strong>Preview Mode</strong> checks a deterministic Python subset locally in your browser.</li>
              <li><strong>Hints</strong> never block progress and clearly show credit impact before reveal.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-[12px] bg-[#2558E5] text-white text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
