import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gamepad2,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { getConceptGame } from '../../data/conceptGames.ts';
import { getConceptById, getLessonById } from '../../data/curriculum.ts';
import { fetchAvailableRuntimes, sandboxExecutionAdapter } from '../../engine/executionAdapter.ts';
import { hintCreditMultiplierForMaxTier } from '../../engine/mastery.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { ExecutionResult, HintItem, NavTab } from '../../types/cantoon.ts';
import { PipMascot, PipSpeechBubble, ProgressPill, ReadOnlyCodeBlock, renderHighlightedLine } from '../shared/Primitives.tsx';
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

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [discoverAlt, setDiscoverAlt] = useState(false);
  const [printMode, setPrintMode] = useState<'word' | 'var' | 'both'>('word');
  const [inputStage, setInputStage] = useState<'raw' | 'oops' | 'int'>('raw');
  const [sampleInput, setSampleInput] = useState<'7' | '5' | '12'>('7');
  const [branchGuess, setBranchGuess] = useState<2 | 7 | 9>(2);
  const [loopMode, setLoopMode] = useState<'for' | 'while'>('for');
  const [loopStep, setLoopStep] = useState<number>(0);
  const [fnInput, setFnInput] = useState<3 | 5 | 8>(5);
  const [fnMode, setFnMode] = useState<'return' | 'print'>('return');
  const [placedTokenIds, setPlacedTokenIds] = useState<string[]>([]);
  const [codeValue, setCodeValue] = useState('');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runtimeLabel, setRuntimeLabel] = useState<string | undefined>(undefined);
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

  const safeStepIdx = lesson ? Math.min(stepIdx, Math.max(0, lesson.steps.length - 1)) : 0;
  const step = lesson?.steps[safeStepIdx];

  useEffect(() => {
    if (!step) return;
    setSelectedOption(null);
    setDiscoverAlt(false);
    setPrintMode('word');
    setInputStage('raw');
    setSampleInput('7');
    setBranchGuess(2);
    setLoopMode('for');
    setLoopStep(0);
    setFnInput(5);
    setFnMode('return');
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
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="cantoon-card p-6 text-center space-y-3">
          <PipMascot mood="think" size={76} className="mx-auto" />
          <p className="text-sm font-semibold text-[#5C554E]">Lesson not found.</p>
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="cantoon-btn-primary px-5 py-2.5 text-sm"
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
      const cap = updated.state === 'mastered' ? 'Mastered' : `${updated.producePasses} / 2 Produce checks toward Mastered`;
      setMasteryNote(`Passed unassisted · ${cap}`);
    } else {
      setMasteryNote(`Credit ${multiplier}× · State: ${updated.state.replace('-', ' ')}`);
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
      const firstMismatchIdx = placedTokenIds.findIndex((id, i) => id !== correct[i]);
      const actualMsg =
        placedTokenIds.length < correct.length
          ? `${placedTokenIds.length} of ${correct.length} lines placed — move the remaining lines from the bank.`
          : firstMismatchIdx >= 0
            ? `Check line ${firstMismatchIdx + 1}: that line belongs in a different spot.`
            : 'One or more lines are out of order.';
      setExecResult({
        kind: 'logic-mismatch',
        mode: 'preview',
        inputLabel: 'Order check',
        expected: `All ${correct.length} lines in the right order for "${step.title}"`,
        actual: actualMsg,
      });
      logMissedStep('arrange-mismatch');
    }
  };

  const handleRunCode = async () => {
    setIsRunning(true);
    setOutputUnread(true);
    const result = await sandboxExecutionAdapter.run('python', codeValue, activeTests);
    setExecResult(result);
    setIsRunning(false);
    setMobilePane('output');

    if (result.kind === 'timeout' || result.kind === 'system-error') {
      recordEvent('system_timeout', step.conceptId, { kind: result.kind });
      return;
    }

    if (result.kind === 'ok') {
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
    const isLast = safeStepIdx === lesson.steps.length - 1;
    markLessonStep(lesson.id, safeStepIdx + 1, isLast, 0.7);
    if (isLast) {
      setCompletedSummary(true);
    } else {
      setUseAltVariant(false);
      setStepIdx((i) => Math.min(lesson.steps.length - 1, i + 1));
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
    const matchingGames = Array.from(
      new Map(
        lesson.conceptIds
          .map((cid) => getConceptGame(cid))
          .filter((g): g is NonNullable<typeof g> => Boolean(g))
          .map((g) => [g.gameId, g]),
      ).values(),
    );

    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[540px] cantoon-card p-7 sm:p-9 text-center space-y-6 animate-cantoon-pop">
          <div className="mx-auto w-fit rounded-[28px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] p-3">
            <PipMascot mood="celebrate" size={112} decorative className="animate-cantoon-float" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFE89E] text-[#745000] text-xs font-bold">
              Lesson complete
            </span>
            <h1 className="font-display text-[28px] sm:text-[32px] font-semibold text-[#2B2623]">
              {lesson.title}
            </h1>
            <p className="text-sm font-semibold text-[#5C554E] leading-relaxed max-w-[40ch] mx-auto">
              Your mastery map and spaced reviews are updated. Unassisted Write and Debug passes move concepts toward Mastered after a 24-hour check.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-[16px] bg-[#FFF8DC] border border-[#F2D377] p-3">
              <div className="font-display text-lg font-semibold text-[#745000] tabular-nums">
                {lesson.steps.length}
              </div>
              <div className="text-[11px] font-bold text-[#745000]/80">Steps</div>
            </div>
            <div className="rounded-[16px] bg-[#ECF6FF] border border-[#9ED0F7] p-3">
              <div className="font-display text-lg font-semibold text-[#165482] tabular-nums">
                ~{lesson.estimatedMinutes}m
              </div>
              <div className="text-[11px] font-bold text-[#165482]/80">Time</div>
            </div>
            <div className="rounded-[16px] bg-[#EAF9F1] border border-[#8CD9B2] p-3">
              <div className="font-display text-lg font-semibold text-[#176642]">
                Saved
              </div>
              <div className="text-[11px] font-bold text-[#176642]/80">Reviews set</div>
            </div>
          </div>

          {matchingGames.length > 0 && (
            <div className="text-left space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#5C554E]">
                <Gamepad2 className="w-4 h-4 text-[#165482]" aria-hidden="true" />
                <span>Optional mini-game practice for this lesson</span>
              </div>
              <div className="space-y-2">
                {matchingGames.map((g) => (
                  <div
                    key={g.gameId}
                    className="rounded-[16px] bg-[#FCF7EE] border-[1.5px] border-[#EAE1D3] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-sm font-semibold text-[#2B2623]">
                          {g.title}
                        </span>
                        <span className="text-[11px] font-bold text-[#766D64]">
                          {g.mechanicLabel} · ~{g.estimatedMinutes}m
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#5C554E] mt-0.5 leading-snug">
                        Reinforce what you just practiced: {g.tagline}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRoute({
                          view: 'concept-game',
                          conceptId: g.conceptId,
                          returnTab,
                        })
                      }
                      className="cantoon-btn-soft px-3.5 py-2 text-xs whitespace-nowrap shrink-0 self-start sm:self-center text-[#165482]"
                    >
                      Play {g.title}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!user && (
            <div className="rounded-[18px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] p-4 text-left space-y-2.5">
              <p className="font-display text-base font-semibold text-[#165482]">
                Keep this progress across devices
              </p>
              <p className="text-xs font-semibold text-[#5C554E]">
                Optional: sign in to your Cantoon account to save your mastery map and history.
              </p>
              <button
                type="button"
                onClick={() => signIn()}
                className="cantoon-btn-primary px-4 py-2 text-xs"
              >
                Sign in to save
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="cantoon-btn-mint w-full py-3.5 px-6 text-[15px] min-h-[48px]"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  const isCodeMode = step.mode === 'modify' || step.mode === 'write' || step.mode === 'debug';
  const progressPct = Math.round(((safeStepIdx + 1) / lesson.steps.length) * 100);
  const concept = getConceptById(step.conceptId);
  const errorLine = execResult?.kind === 'syntax-error' ? execResult.line : null;
  const stepTypeLabel =
    step.kind === 'hook'
      ? 'Warm-up'
      : step.kind === 'discover'
        ? 'Discover'
        : step.mode
          ? step.mode.charAt(0).toUpperCase() + step.mode.slice(1)
          : 'Practice';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Focused Warm Lesson Header */}
      <header className="h-14 sm:h-16 px-3 sm:px-6 bg-[#FFFDF9] border-b-[1.5px] border-[#EAE1D3] flex items-center justify-between gap-3 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => {
            markLessonStep(lesson.id, safeStepIdx, false, 0.2);
            setRoute({ view: 'app', tab: returnTab });
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[12px] text-xs sm:text-sm font-bold text-[#5C554E] hover:bg-[#F4EDE0] min-h-[40px] whitespace-nowrap"
          aria-label="Save and exit lesson"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Save & exit</span>
        </button>

        <div className="flex-1 max-w-[560px] flex items-center gap-3 min-w-0">
          <span className="hidden md:inline text-xs font-bold text-[#766D64] whitespace-nowrap shrink-0">
            {lesson.title}
          </span>
          <ProgressPill
            percent={progressPct}
            tone="mint"
            label={`Lesson progress: step ${safeStepIdx + 1} of ${lesson.steps.length}`}
            size="md"
          />
          <span className="text-xs font-bold text-[#5C554E] tabular-nums whitespace-nowrap shrink-0">
            {safeStepIdx + 1}/{lesson.steps.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          aria-label="Lesson help"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[12px] text-xs font-bold text-[#5C554E] hover:bg-[#F4EDE0] min-h-[40px]"
        >
          <HelpCircle className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Help</span>
        </button>
      </header>

      {/* Mobile Segmented Switcher for Code Steps */}
      {isCodeMode && (
        <div className="lg:hidden sticky top-14 sm:top-16 z-20 bg-[#FFFDF9] border-b-[1.5px] border-[#EAE1D3] px-3 py-2">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[#F4EDE0]" role="tablist" aria-label="Workspace view">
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
                className={`py-2 rounded-[9px] text-xs font-bold capitalize transition-colors ${
                  mobilePane === pane
                    ? 'bg-white text-[#2B2623] border border-[#E2D7C6]'
                    : 'text-[#766D64]'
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
        <main className="flex-1 flex flex-col items-center px-4 py-8 sm:py-11">
          <div className="w-full max-w-[660px] space-y-5 animate-cantoon-pop" key={step.id}>
            {/* Small friendly Pip cue above non-code step */}
            <div className="flex items-center gap-3">
              <PipMascot
                mood={stepPassed ? 'celebrate' : step.kind === 'discover' ? 'think' : 'wave'}
                size={60}
                decorative
              />
              <PipSpeechBubble
                direction="left"
                tone={stepPassed ? 'leaf' : step.mode === 'arrange' ? 'sun' : 'sky'}
                className="text-xs sm:text-sm"
              >
                {stepPassed
                  ? 'You got it! Ready for the next step?'
                  : step.discoverPrintMode
                    ? 'Tap all three modes to see quotes vs variables in action.'
                    : step.discoverBranchMode
                      ? 'Test different guesses to see which branch wins first.'
                      : step.discoverLoopMode
                        ? 'Step through the loop to watch the counter and stop check.'
                        : step.discoverFunctionMode
                          ? 'Compare return vs print to see what leaves the function.'
                          : step.kind === 'discover'
                            ? 'Try swapping the value to watch what happens.'
                            : step.mode === 'arrange'
                              ? 'Snap the lines in order from top to bottom.'
                              : 'Take a guess — mistakes help it stick.'}
              </PipSpeechBubble>
            </div>

            <div className="cantoon-card p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs font-bold text-[#165482]">
                  Step {safeStepIdx + 1} · {stepTypeLabel}
                </p>
                <h1 className="font-display mt-1.5 text-[24px] sm:text-[26px] font-semibold text-[#2B2623]">
                  {step.title}
                </h1>
                <p className="mt-2 text-[15px] font-semibold text-[#5C554E] leading-relaxed">{activePrompt}</p>
              </div>

              {/* DISCOVER Interactive Box Analogy */}
              {step.kind === 'discover' && step.discoverModel && (
                <div className="space-y-4">
                  <div className="rounded-[20px] bg-[#FCF7EE] border-[1.5px] border-[#EAE1D3] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-b-[3px] border-[#9ED0F7] border-b-[#78BCEF] px-5 py-3 text-center">
                        <div className="text-[11px] font-mono font-semibold text-[#165482]">
                          {step.discoverModel.label}
                        </div>
                        <div className="text-2xl font-mono font-bold text-[#2B2623] tabular-nums">
                          {discoverAlt ? step.discoverModel.altValue : step.discoverModel.initialValue}
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-[#766D64]" aria-hidden="true" />
                      <div className="rounded-[16px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] px-5 py-3 text-center">
                        <div className="text-[11px] font-mono font-semibold text-[#176642]">
                          total
                        </div>
                        <div className="text-2xl font-mono font-bold text-[#176642] tabular-nums">
                          {Number(discoverAlt ? step.discoverModel.altValue : step.discoverModel.initialValue) * 2}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiscoverAlt((d) => !d)}
                      className="cantoon-btn-butter inline-flex items-center gap-2 px-4 py-2.5 text-xs whitespace-nowrap min-h-[42px]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Swap {step.discoverModel.label} to {discoverAlt ? step.discoverModel.initialValue : step.discoverModel.altValue}</span>
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-[#766D64]">{step.discoverModel.caption}</p>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                  >
                    <span>Got it, continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* DISCOVER Interactive print(): Words vs Variables vs Both */}
              {step.kind === 'discover' && step.discoverPrintMode && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="tablist" aria-label="Try print styles">
                    {[
                      { id: 'word' as const, label: '1. Print a word', badge: 'Uses quotes " "' },
                      { id: 'var' as const, label: '2. Print a variable', badge: 'No quotes' },
                      { id: 'both' as const, label: '3. Print both', badge: 'Comma , joins' },
                    ].map((tab) => {
                      const active = printMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setPrintMode(tab.id)}
                          className={`rounded-[16px] border-[1.5px] border-b-[3px] px-3.5 py-3 text-left transition-all ${
                            active
                              ? 'bg-[#FFF8DC] border-[#EAC760] border-b-[#D5AE3C] text-[#5C3D00]'
                              : 'bg-[#FCF7EE] border-[#EAE1D3] border-b-[#DDD0BD] text-[#5C554E] hover:bg-white'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{tab.label}</div>
                          <div className="text-[11px] font-semibold opacity-80 mt-0.5">{tab.badge}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[20px] bg-[#192130] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] p-5 space-y-3">
                    <div className="font-mono text-sm leading-relaxed text-[#E9EEF5]">
                      <div>
                        <span className="text-[#E9EEF5]">total = </span>
                        <span className="text-[#FFB191]">6</span>
                      </div>
                      <div>
                        <span className="text-[#D6BCFA]">print</span>
                        <span>(</span>
                        {printMode === 'word' && <span className="text-[#86E3B7]">"total"</span>}
                        {printMode === 'var' && <span className="text-[#CFE0FF]">total</span>}
                        {printMode === 'both' && (
                          <>
                            <span className="text-[#86E3B7]">"Total:"</span>
                            <span className="text-[#FFE89E] font-bold">, </span>
                            <span className="text-[#CFE0FF]">total</span>
                          </>
                        )}
                        <span>)</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#2C374C] flex items-center justify-between gap-3 flex-wrap">
                      <span className="text-[11px] font-mono font-semibold text-[#9AA5B4]">
                        Output on screen:
                      </span>
                      <span className="px-3.5 py-1.5 rounded-[12px] bg-[#176642] text-[#EAF9F1] font-mono text-base font-bold animate-cantoon-pop" key={printMode}>
                        {printMode === 'word' ? 'total' : printMode === 'var' ? '6' : 'Total: 6'}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] px-4 py-3 text-xs sm:text-sm font-semibold text-[#165482] leading-relaxed">
                    {printMode === 'word' && (
                      <>Putting <strong>quotes</strong> around <code className="font-mono font-bold">"total"</code> prints the exact word — Python does not open the box.</>
                    )}
                    {printMode === 'var' && (
                      <>Leaving off the quotes tells Python: <strong>open the variable box</strong> and print the value inside (<code className="font-mono font-bold">6</code>).</>
                    )}
                    {printMode === 'both' && (
                      <>A <strong>comma</strong> lets you print a quoted label AND a variable together — Python adds one space automatically. Watch capitalization carefully: Python output is case-sensitive.</>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                  >
                    <span>Got it, continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* DISCOVER Interactive raw = input() & num = int(raw) Explorer */}
              {step.kind === 'discover' && step.discoverInputMode && (() => {
                const n = Number(sampleInput);
                const snippetLines =
                  inputStage === 'raw'
                    ? ['raw = input()', 'print(raw)']
                    : inputStage === 'oops'
                      ? ['raw = input()', 'print(raw * 2)']
                      : ['raw = input()', 'num = int(raw)', 'print(num * 2)'];
                const outValue =
                  inputStage === 'raw'
                    ? `"${sampleInput}"`
                    : inputStage === 'oops'
                      ? `"${sampleInput}${sampleInput}"`
                      : String(n * 2);
                const typeBadge =
                  inputStage === 'int' ? 'int (number)' : 'str (text)';
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#5C554E]">Try typing:</span>
                      {(['7', '5', '12'] as const).map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSampleInput(val)}
                          className={`px-3.5 py-1.5 rounded-[12px] border-[1.5px] border-b-[2px] font-mono text-xs font-bold transition-colors ${
                            sampleInput === val
                              ? 'bg-[#2558E5] border-[#1D49C4] border-b-[#153796] text-white'
                              : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:bg-[#ECF6FF]'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="tablist" aria-label="Explore input conversion steps">
                      {[
                        { id: 'raw' as const, label: '1. raw = input()', badge: 'Always returns text' },
                        { id: 'oops' as const, label: '2. raw * 2', badge: 'Text repeats!' },
                        { id: 'int' as const, label: '3. num = int(raw)', badge: 'Real math works' },
                      ].map((tab) => {
                        const active = inputStage === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setInputStage(tab.id)}
                            className={`rounded-[16px] border-[1.5px] border-b-[3px] px-3.5 py-3 text-left transition-all ${
                              active
                                ? 'bg-[#FFF8DC] border-[#EAC760] border-b-[#D5AE3C] text-[#5C3D00]'
                                : 'bg-[#FCF7EE] border-[#EAE1D3] border-b-[#DDD0BD] text-[#5C554E] hover:bg-white'
                            }`}
                          >
                            <div className="font-mono text-xs font-extrabold">{tab.label}</div>
                            <div className="text-[11px] font-semibold opacity-80 mt-0.5">{tab.badge}</div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-[20px] bg-[#192130] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] p-5 space-y-3">
                      <div className="font-mono text-sm">
                        {snippetLines.map((ln, idx) => renderHighlightedLine(ln, idx, true))}
                      </div>

                      <div className="pt-3 border-t border-[#2C374C] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="text-[#9AA5B4]">box holds:</span>
                          <span className="px-2.5 py-1 rounded-[10px] bg-[#2C374C] text-[#CFE0FF] font-bold">
                            {inputStage === 'int' ? `num = ${n}` : `raw = "${sampleInput}"`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              inputStage === 'int'
                                ? 'bg-[#176642] text-[#EAF9F1]'
                                : 'bg-[#7A3015] text-[#FFF1E8]'
                            }`}
                          >
                            {typeBadge}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-[#9AA5B4]">Output:</span>
                          <span
                            key={`${inputStage}-${sampleInput}`}
                            className={`px-3.5 py-1.5 rounded-[12px] font-mono text-base font-bold animate-cantoon-pop ${
                              inputStage === 'oops'
                                ? 'bg-[#7A3015] text-[#FFF1E8]'
                                : 'bg-[#176642] text-[#EAF9F1]'
                            }`}
                          >
                            {outValue}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] px-4 py-3 text-xs sm:text-sm font-semibold text-[#165482] leading-relaxed">
                      {inputStage === 'raw' && (
                        <>Even when you type digits like <code className="font-mono font-bold">{sampleInput}</code>, Python’s <code className="font-mono font-bold">input()</code> ALWAYS hands back text in quotes (<code className="font-mono font-bold">"{sampleInput}"</code>).</>
                      )}
                      {inputStage === 'oops' && (
                        <>Uh-oh! Multiplying text <code className="font-mono font-bold">"{sampleInput}"</code> by 2 glues two copies together into <code className="font-mono font-bold">"{sampleInput}{sampleInput}"</code> instead of doubling the number.</>
                      )}
                      {inputStage === 'int' && (
                        <>That’s what <code className="font-mono font-bold">num = int(raw)</code> fixes! It unwraps the quotes so <code className="font-mono font-bold">num</code> is the real number <code className="font-mono font-bold">{n}</code> — now <code className="font-mono font-bold">num * 2</code> prints <code className="font-mono font-bold">{n * 2}</code>!</>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                    >
                      <span>Got it, let me try</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })()}

              {/* DISCOVER Interactive if / elif / else Branch Explorer */}
              {step.kind === 'discover' && step.discoverBranchMode && (() => {
                const secret = 7;
                const branch = branchGuess < secret ? 'if' : branchGuess > secret ? 'elif' : 'else';
                const rows = [
                  {
                    id: 'if' as const,
                    cond: `if guess < ${secret}:`,
                    action: 'print("higher")',
                    status: branchGuess < secret ? 'True — runs!' : 'False',
                    active: branch === 'if',
                  },
                  {
                    id: 'elif' as const,
                    cond: `elif guess > ${secret}:`,
                    action: 'print("lower")',
                    status:
                      branch === 'if'
                        ? 'Skipped'
                        : branchGuess > secret
                          ? 'True — runs!'
                          : 'False',
                    active: branch === 'elif',
                  },
                  {
                    id: 'else' as const,
                    cond: 'else:',
                    action: 'print("correct")',
                    status: branch === 'else' ? 'Runs as fallback!' : 'Skipped',
                    active: branch === 'else',
                  },
                ];
                const outText = branch === 'if' ? 'higher' : branch === 'elif' ? 'lower' : 'correct';
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#5C554E]">Pick guess:</span>
                      {([2, 7, 9] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setBranchGuess(g)}
                          className={`px-3.5 py-1.5 rounded-[12px] border-[1.5px] border-b-[2px] font-mono text-xs font-bold transition-colors ${
                            branchGuess === g
                              ? 'bg-[#2558E5] border-[#1D49C4] border-b-[#153796] text-white'
                              : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:bg-[#ECF6FF]'
                          }`}
                        >
                          guess = {g}
                        </button>
                      ))}
                    </div>

                    <div className="rounded-[20px] bg-[#192130] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] p-4 sm:p-5 space-y-2.5">
                      <div className="font-mono text-xs text-[#9AA5B4]">
                        secret = {secret} &nbsp;|&nbsp; guess = {branchGuess}
                      </div>
                      <div className="space-y-1.5">
                        {rows.map((r) => (
                          <div
                            key={r.id}
                            className={`rounded-[12px] px-3 py-2 flex flex-wrap items-center justify-between gap-2 border ${
                              r.active
                                ? 'bg-[#176642]/35 border-[#86E3B7]/70'
                                : 'bg-[#222C3F]/70 border-transparent opacity-65'
                            }`}
                          >
                            <div className="font-mono text-xs sm:text-sm text-[#E9EEF5]">
                              <div>{renderHighlightedLine(r.cond, 0, true)}</div>
                              <div className="pl-4">{renderHighlightedLine(r.action, 1, true)}</div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                r.active
                                  ? 'bg-[#176642] text-[#EAF9F1]'
                                  : r.status === 'Skipped'
                                    ? 'bg-[#2C374C] text-[#9AA5B4]'
                                    : 'bg-[#7A3015] text-[#FFF1E8]'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2.5 border-t border-[#2C374C] flex items-center justify-between gap-3">
                        <span className="text-[11px] font-mono text-[#9AA5B4]">Output on screen:</span>
                        <span
                          key={branchGuess}
                          className="px-3.5 py-1.5 rounded-[12px] bg-[#176642] text-[#EAF9F1] font-mono text-sm font-bold animate-cantoon-pop"
                        >
                          {outText}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] px-4 py-3 text-xs sm:text-sm font-semibold text-[#165482] leading-relaxed">
                      Python checks <code className="font-mono font-bold">if</code>, then{' '}
                      <code className="font-mono font-bold">elif</code>, then{' '}
                      <code className="font-mono font-bold">else</code> from top to bottom. Only the{' '}
                      <strong>first True</strong> branch runs — everything below it is skipped.
                    </div>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                    >
                      <span>Got it, let me try</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })()}

              {/* DISCOVER Interactive for vs while Loop Stepper */}
              {step.kind === 'discover' && step.discoverLoopMode && (() => {
                const maxTurns = 3;
                const currentCount = loopStep;
                const total = loopStep === 0 ? 0 : (loopStep * (loopStep + 1)) / 2;
                const isDone = loopStep >= maxTurns;
                const codeLines =
                  loopMode === 'for'
                    ? ['total = 0', 'for i in range(1, 4):', '    total = total + i', 'print(total)']
                    : [
                        'count = 1',
                        'total = 0',
                        'while count <= 3:',
                        '    total = total + count',
                        '    count = count + 1',
                        'print(total)',
                      ];
                const nextCheckVal = loopStep + 1;
                const whileCheckLabel = isDone
                  ? `count = ${nextCheckVal} → ${nextCheckVal} <= 3 is False (stop)`
                  : `count = ${nextCheckVal} → ${nextCheckVal} <= 3 is True (run)`;
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="tablist" aria-label="Compare for and while loops">
                      {[
                        { id: 'for' as const, label: 'for i in range(1, 4)', badge: 'Fixed count (stops before 4)' },
                        { id: 'while' as const, label: 'while count <= 3', badge: 'Runs while condition is True' },
                      ].map((tab) => {
                        const active = loopMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                              setLoopMode(tab.id);
                              setLoopStep(0);
                            }}
                            className={`rounded-[16px] border-[1.5px] border-b-[3px] px-3.5 py-3 text-left transition-all ${
                              active
                                ? 'bg-[#FFF8DC] border-[#EAC760] border-b-[#D5AE3C] text-[#5C3D00]'
                                : 'bg-[#FCF7EE] border-[#EAE1D3] border-b-[#DDD0BD] text-[#5C554E] hover:bg-white'
                            }`}
                          >
                            <div className="font-mono text-xs font-extrabold">{tab.label}</div>
                            <div className="text-[11px] font-semibold opacity-80 mt-0.5">{tab.badge}</div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-[20px] bg-[#192130] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] p-4 sm:p-5 space-y-3">
                      <div className="font-mono text-xs sm:text-sm space-y-0.5">
                        {codeLines.map((ln, idx) => renderHighlightedLine(ln, idx, true))}
                      </div>

                      <div className="pt-3 border-t border-[#2C374C] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="px-2.5 py-1 rounded-[10px] bg-[#2C374C] text-[#CFE0FF] font-bold tabular-nums">
                            {loopMode === 'for' ? 'i' : 'count'} = {loopStep === 0 ? 'ready' : currentCount}
                          </span>
                          <span className="px-2.5 py-1 rounded-[10px] bg-[#176642] text-[#EAF9F1] font-bold tabular-nums">
                            total = {total}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isDone ? 'bg-[#7A3015] text-[#FFF1E8]' : 'bg-[#2C374C] text-[#FFE89E]'
                          }`}
                        >
                          {loopMode === 'for'
                            ? isDone
                              ? 'range(1, 4) finished → prints 6'
                              : `Turn ${loopStep + 1} of 3 ready`
                            : whileCheckLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setLoopStep((s) => Math.min(maxTurns, s + 1))}
                        disabled={isDone}
                        className="cantoon-btn-butter inline-flex items-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50 min-h-[42px]"
                      >
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isDone ? 'Loop stopped' : `Run turn ${loopStep + 1}`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoopStep(0)}
                        className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs min-h-[42px]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset loop</span>
                      </button>
                    </div>

                    <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] px-4 py-3 text-xs sm:text-sm font-semibold text-[#165482] leading-relaxed">
                      {loopMode === 'for' ? (
                        <>
                          Use <code className="font-mono font-bold">for</code> when you know how many turns you need.{' '}
                          <code className="font-mono font-bold">range(1, 4)</code> visits 1, 2, 3 and stops before 4.
                        </>
                      ) : (
                        <>
                          Use <code className="font-mono font-bold">while</code> when you loop until a condition flips to{' '}
                          <code className="font-mono font-bold">False</code>. Always update{' '}
                          <code className="font-mono font-bold">count</code> inside the loop so it cannot run forever!
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                    >
                      <span>Got it, let me try</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })()}

              {/* DISCOVER Interactive Function: return vs print() */}
              {step.kind === 'discover' && step.discoverFunctionMode && (() => {
                const bodyLine = fnMode === 'return' ? '    return n * 2' : '    print(n * 2)';
                const codeLines = [
                  'def double(n):',
                  bodyLine,
                  `result = double(${fnInput})`,
                  'print("saved:", result)',
                ];
                const screenLines =
                  fnMode === 'return'
                    ? [`saved: ${fnInput * 2}`]
                    : [String(fnInput * 2), 'saved: None'];
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#5C554E]">Call double(n) with:</span>
                      {([3, 5, 8] as const).map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setFnInput(val)}
                          className={`px-3.5 py-1.5 rounded-[12px] border-[1.5px] border-b-[2px] font-mono text-xs font-bold transition-colors ${
                            fnInput === val
                              ? 'bg-[#2558E5] border-[#1D49C4] border-b-[#153796] text-white'
                              : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:bg-[#ECF6FF]'
                          }`}
                        >
                          n = {val}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="tablist" aria-label="Compare return and print">
                      {[
                        { id: 'return' as const, label: 'return n * 2', badge: 'Hands the value back' },
                        { id: 'print' as const, label: 'print(n * 2)', badge: 'Shows text, returns None' },
                      ].map((tab) => {
                        const active = fnMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFnMode(tab.id)}
                            className={`rounded-[16px] border-[1.5px] border-b-[3px] px-3.5 py-3 text-left transition-all ${
                              active
                                ? 'bg-[#FFF8DC] border-[#EAC760] border-b-[#D5AE3C] text-[#5C3D00]'
                                : 'bg-[#FCF7EE] border-[#EAE1D3] border-b-[#DDD0BD] text-[#5C554E] hover:bg-white'
                            }`}
                          >
                            <div className="font-mono text-xs font-extrabold">{tab.label}</div>
                            <div className="text-[11px] font-semibold opacity-80 mt-0.5">{tab.badge}</div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-[20px] bg-[#192130] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] p-4 sm:p-5 space-y-3">
                      <div className="font-mono text-xs sm:text-sm space-y-0.5">
                        {codeLines.map((ln, idx) => renderHighlightedLine(ln, idx, true))}
                      </div>
                      <div className="pt-3 border-t border-[#2C374C] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                        <div className="rounded-[12px] bg-[#222C3F] p-2.5 space-y-1">
                          <div className="text-[#9AA5B4]">Stored in result:</div>
                          <div
                            key={`res-${fnMode}-${fnInput}`}
                            className={`text-sm font-bold animate-cantoon-pop ${
                              fnMode === 'return' ? 'text-[#86E3B7]' : 'text-[#FFB191]'
                            }`}
                          >
                            {fnMode === 'return' ? String(fnInput * 2) : 'None'}
                          </div>
                        </div>
                        <div className="rounded-[12px] bg-[#222C3F] p-2.5 space-y-1">
                          <div className="text-[#9AA5B4]">Printed on screen:</div>
                          <div key={`scr-${fnMode}-${fnInput}`} className="text-sm font-bold text-[#CFE0FF] animate-cantoon-pop">
                            {screenLines.join('  |  ')}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[16px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] px-4 py-3 text-xs sm:text-sm font-semibold text-[#165482] leading-relaxed">
                      {fnMode === 'return' ? (
                        <>
                          <code className="font-mono font-bold">return</code> sends{' '}
                          <code className="font-mono font-bold">{fnInput * 2}</code> back to the caller, so{' '}
                          <code className="font-mono font-bold">result</code> can store and reuse it later.
                        </>
                      ) : (
                        <>
                          <code className="font-mono font-bold">print()</code> only writes to the screen — nothing is handed back, so{' '}
                          <code className="font-mono font-bold">result</code> becomes <code className="font-mono font-bold">None</code>.
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[46px]"
                    >
                      <span>Got it, let me try</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })()}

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
                          className={`px-4 py-3.5 rounded-[16px] border-[1.5px] border-b-[3px] text-left font-mono text-sm font-semibold transition-all min-h-[54px] flex items-center justify-between gap-2 active:translate-y-[1px] ${
                            picked
                              ? isRight
                                ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                                : 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                              : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:bg-[#ECF6FF] hover:border-[#9ED0F7]'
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
                      className={`rounded-[18px] border-[1.5px] p-4 text-sm leading-relaxed space-y-2 animate-cantoon-pop ${
                        selectedOption === activeCorrectOptionId
                          ? 'bg-[#EAF9F1] border-[#8CD9B2] text-[#176642]'
                          : 'bg-[#FFF1E8] border-[#F2B696] text-[#9E3F1A]'
                      }`}
                    >
                      <p className="font-display text-base font-semibold">
                        {selectedOption === activeCorrectOptionId ? 'Nice!' : 'Let us look closer'}
                      </p>
                      <p className="font-semibold">
                        {randomizedOptions.find((o) => o.id === selectedOption)?.feedback ?? activeExplanation}
                      </p>
                      {selectedOption === activeCorrectOptionId && masteryNote && (
                        <p className="text-xs font-bold text-[#1F7A52]">{masteryNote}</p>
                      )}
                      {selectedOption === activeCorrectOptionId && (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          className="cantoon-btn-mint mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[44px]"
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
                      className="cantoon-btn-primary px-6 py-3 text-sm disabled:opacity-50 min-h-[46px]"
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

            {attemptCount >= 2 && step.alternateVariant && !stepPassed && (
              <button
                type="button"
                onClick={() => setUseAltVariant((v) => !v)}
                className="cantoon-btn-soft inline-flex items-center gap-2 px-4 py-2 text-xs text-[#165482]"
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
          <section
            className={`${mobilePane === 'task' ? 'flex' : 'hidden'} lg:flex flex-col p-4 sm:p-6 lg:p-8 space-y-5 overflow-y-auto lg:border-r-[1.5px] lg:border-[#EAE1D3] lg:min-w-[340px]`}
            style={{ flexBasis: `${splitPct}%` }}
          >
            <div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECF6FF] border border-[#9ED0F7] text-[#165482] text-[11px] font-bold">
                Step {safeStepIdx + 1} · {stepTypeLabel}
              </span>
              <h1 className="font-display mt-2 text-[24px] font-semibold text-[#2B2623]">
                {step.title}
              </h1>
              <p className="mt-2 text-[15px] font-semibold text-[#5C554E] leading-relaxed">{activePrompt}</p>
            </div>

            {step.tip && (
              <div className="rounded-[18px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] p-3.5 text-xs font-semibold text-[#165482]">
                {step.tip}
              </div>
            )}

            {attemptCount >= 2 && step.alternateVariant && !stepPassed && (
              <button
                type="button"
                onClick={() => setUseAltVariant((v) => !v)}
                className="cantoon-btn-soft inline-flex items-center gap-2 self-start px-3.5 py-2 text-xs text-[#165482]"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{useAltVariant ? 'Return to original prompt' : 'Try a fresh example'}</span>
              </button>
            )}

            {attemptCount >= 4 && !stepPassed && concept?.prerequisiteConceptId && (
              <div className="rounded-[18px] bg-[#F4EDE0] border-[1.5px] border-[#E2D7C6] p-4 space-y-2">
                <p className="text-xs font-bold text-[#2B2623]">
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
                  className="text-xs font-bold text-[#2558E5] hover:underline"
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

          {/* Draggable divider */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize task and editor panes"
            onMouseDown={() => {
              dragActiveRef.current = true;
            }}
            className="hidden lg:block w-1.5 cursor-col-resize hover:bg-[#9ED0F7]/50 transition-colors shrink-0"
          />

          {/* Right Editor + Output Pane */}
          <section className="flex-1 flex flex-col p-4 sm:p-6 gap-4 min-w-0">
            <div className={`${mobilePane === 'code' ? 'block' : 'hidden'} lg:hidden rounded-[14px] bg-white border-[1.5px] border-[#EAE1D3] px-3.5 py-2.5 text-xs font-semibold text-[#5C554E]`}>
              <span className="font-bold text-[#2B2623]">{step.title}:</span> {activePrompt}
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
                mode={execResult?.mode === 'preview' ? 'preview' : 'sandbox'}
                runtimeLabel={runtimeLabel}
                describedById="lesson-output-console"
              />
            </div>

            <div className={`${mobilePane === 'output' ? 'block' : 'hidden'} lg:block space-y-4`}>
              <OutputPanel result={execResult} isRunning={isRunning} id="lesson-output-console" />

              {step.whyCheck && execResult?.kind === 'ok' && (
                <div className="cantoon-card p-4 sm:p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-[#2B2623]">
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
                          className={`w-full text-left px-4 py-3 rounded-[14px] border-[1.5px] border-b-[3px] text-sm font-semibold transition-colors ${
                            picked
                              ? isRight
                                ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                                : 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                              : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:bg-[#ECF6FF]'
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
                continueLabel={safeStepIdx === lesson.steps.length - 1 ? 'Finish lesson' : 'Next step'}
                onRetry={() => void handleRunCode()}
              />
            </div>
          </section>
        </main>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2623]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace shortcuts and notes"
        >
          <div className="w-full max-w-[440px] cantoon-floating p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#2B2623]">Workspace help</h2>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Close help"
                className="p-2 rounded-[10px] hover:bg-[#F4EDE0]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-2 text-sm font-semibold text-[#5C554E]">
              <li><strong className="text-[#2B2623]">Ctrl/Cmd + Enter</strong> runs your code immediately.</li>
              <li><strong className="text-[#2B2623]">Tab</strong> inserts spaces matching your editor setting.</li>
              <li><strong className="text-[#2B2623]">Live sandbox</strong> runs real Python in an isolated runner (and falls back locally if offline).</li>
              <li><strong className="text-[#2B2623]">Hints</strong> never block progress and clearly show credit impact before reveal.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="cantoon-btn-primary w-full py-2.5 text-sm"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
