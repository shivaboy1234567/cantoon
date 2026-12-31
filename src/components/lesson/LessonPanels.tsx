import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudOff,
  Lightbulb,
  Lock,
  Search,
  AlertTriangle,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import type { ExecutionResult, HintItem, ExerciseStep } from '../../types/cantoon.ts';
import { PipMascot, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';

/* ---- 4-Tier Progressive HintDrawer ---- */
export const HintDrawer: React.FC<{
  hints: HintItem[];
  revealedCount: number;
  hasAttempted: boolean;
  onRevealNext: (tier: HintItem['tier']) => void;
  defaultOpen?: boolean;
}> = ({ hints, revealedCount, hasAttempted, onRevealNext, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);

  if (hints.length === 0) return null;

  return (
    <div className="rounded-[22px] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DFBA4D] bg-[#FFFDF2] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FFF8DC] transition-colors min-h-[48px]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Lightbulb className="w-4 h-4 text-[#B48100] shrink-0" aria-hidden="true" />
          <span className="font-display text-base font-semibold text-[#745000]">
            Hints ({revealedCount}/{hints.length} used)
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#9A6700] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#9A6700] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t-[1.5px] border-[#F6E2A2] pt-3">
          <div className="flex items-center gap-3">
            <PipMascot mood="think" size={46} decorative />
            <p className="text-xs font-semibold text-[#745000]">
              Hints never block progress. Credit impact is shown gently before each reveal.
            </p>
          </div>
          {hints.map((hint, idx) => {
            const isRevealed = idx < revealedCount;
            const isNext = idx === revealedCount;
            const isLockedByAttempt = Boolean(hint.requiresPriorAttempt && !hasAttempted);
            const creditLabel =
              hint.creditMultiplier === 0 ? '0× credit · schedules review' : `${hint.creditMultiplier}× mastery credit`;

            return (
              <div
                key={hint.tier}
                className={`rounded-[16px] border-[1.5px] p-3 ${
                  isRevealed
                    ? 'bg-[#FFF8DC] border-[#F2D377]'
                    : 'bg-white border-[#EAE1D3]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-[#2B2623]">
                    Tier {idx + 1} · {hint.title}
                  </span>
                  <span className="text-xs text-[#9A6700] font-bold tabular-nums">
                    {creditLabel}
                  </span>
                </div>

                {isRevealed ? (
                  <p className="mt-2 text-sm font-semibold text-[#5C4400] leading-relaxed">{hint.body}</p>
                ) : isNext ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {isLockedByAttempt ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#766D64]">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Make 1 attempt first to unlock solution</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevealNext(hint.tier)}
                        className="cantoon-btn-soft px-3.5 py-2 text-xs min-h-[38px]"
                      >
                        Reveal {hint.title.toLowerCase()}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs font-semibold text-[#766D64]">
                    Open Tier {idx} first.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ---- OutputPanel (Clean Professional Slate Console) ---- */
export const OutputPanel: React.FC<{
  result: ExecutionResult | null;
  isRunning?: boolean;
  id?: string;
}> = ({ result, isRunning = false, id }) => {
  return (
    <div
      id={id}
      aria-live="polite"
      className="rounded-[22px] border-[1.5px] border-b-[3px] border-[#2C374C] border-b-[#121826] bg-[#192130] text-[#E9EEF5] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#2C374C]">
        <span className="text-xs font-mono font-semibold text-[#CFE0FF]">
          Output console
        </span>
        <span className="text-xs font-semibold text-[#9AA5B4]">
          {isRunning
            ? 'Running…'
            : result
              ? result.mode === 'preview'
                ? 'Preview Mode fallback'
                : result.runtimeLabel ?? 'Live sandbox'
              : 'Ready'}
        </span>
      </div>

      <div className="p-4 font-mono text-sm min-h-[82px]">
        {isRunning && <p className="text-[#CFE0FF]">Checking your code…</p>}
        {!isRunning && !result && (
          <p className="text-[#9AA5B4]">Run your code to see the program output here.</p>
        )}
        {!isRunning && result?.kind === 'ok' && (
          <pre className="whitespace-pre-wrap break-words text-[#86E3B7] m-0">
            {result.stdout ? `> ${result.stdout.replace(/\n/g, '\n> ')}` : '> (no printed output)'}
          </pre>
        )}
        {!isRunning && result?.kind === 'logic-mismatch' && (
          <pre className="whitespace-pre-wrap break-words text-[#FFB191] m-0">
            {result.stdout ? `> ${result.stdout.replace(/\n/g, '\n> ')}` : '> (no printed output)'}
          </pre>
        )}
        {!isRunning && result?.kind === 'syntax-error' && (
          <p className="text-[#FFB191] m-0">
            Stopped on line {result.line}: {result.plainMessage}
          </p>
        )}
        {!isRunning && (result?.kind === 'timeout' || result?.kind === 'system-error') && (
          <p className="text-[#CBD5E1] m-0">{result.message}</p>
        )}
      </div>

      {!isRunning &&
        result &&
        (result.kind === 'ok' || result.kind === 'logic-mismatch') &&
        result.testResults &&
        result.testResults.length > 0 && (
          <div className="px-4 pb-3.5 pt-2 border-t border-[#2C374C] flex flex-wrap gap-2">
            {result.testResults.map((tr) => (
              <span
                key={tr.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-sans font-bold ${
                  tr.passed
                    ? 'bg-[#176642] text-[#EAF9F1]'
                    : 'bg-[#7A3015] text-[#FFF1E8]'
                }`}
              >
                {tr.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{tr.hidden ? (tr.passed ? 'Hidden check passed' : 'Hidden check failed') : tr.label}</span>
              </span>
            ))}
          </div>
        )}
    </div>
  );
};

/* ---- FeedbackPanel (Warm & Encouraging with small Pip illustration) ---- */
export const FeedbackPanel: React.FC<{
  result: ExecutionResult | null;
  passedMessage?: string;
  masteryNote?: string;
  onContinue?: () => void;
  continueLabel?: string;
  onRetry?: () => void;
}> = ({
  result,
  passedMessage,
  masteryNote,
  onContinue,
  continueLabel = 'Continue',
  onRetry,
}) => {
  const [showRaw, setShowRaw] = useState(false);

  if (!result) return null;

  if (result.kind === 'ok') {
    return (
      <div className="rounded-[22px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] p-4 sm:p-5 text-[#176642] animate-cantoon-pop">
        <div className="flex items-start gap-3.5">
          <PipMascot mood="celebrate" size={56} decorative className="animate-cantoon-wiggle" />
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#176642]">Nicely done</h3>
            <p className="mt-1 text-sm font-semibold text-[#176642] leading-relaxed">{passedMessage}</p>
            {masteryNote && (
              <p className="mt-1.5 text-xs font-bold text-[#1F7A52]">{masteryNote}</p>
            )}
            {onContinue && (
              <button
                type="button"
                onClick={onContinue}
                className="cantoon-btn-mint mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[44px]"
              >
                <span>{continueLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (result.kind === 'syntax-error') {
    return (
      <div className="rounded-[22px] bg-[#FFF1E8] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] p-4 sm:p-5 text-[#9E3F1A] animate-cantoon-pop">
        <div className="flex items-start gap-3.5">
          <PipMascot mood="encourage" size={54} decorative />
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-base font-semibold">Syntax note on line {result.line}</h3>
            <p className="mt-1 text-sm font-semibold leading-relaxed">{result.plainMessage}</p>
            <button
              type="button"
              onClick={() => setShowRaw((s) => !s)}
              className="mt-2.5 text-xs font-bold underline underline-offset-2 text-[#9E3F1A]"
            >
              {showRaw ? 'Hide raw error' : 'Show raw error'}
            </button>
            {showRaw && (
              <pre className="mt-2 p-2.5 rounded-[12px] bg-white border-[1.5px] border-[#F2B696] font-mono text-xs text-[#5C554E] overflow-x-auto">
                {result.rawError}
              </pre>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (result.kind === 'logic-mismatch') {
    const exp = result.expected ?? '';
    const act = result.actual ?? '';
    const isVarCheckFailure =
      act.startsWith('Variable "') || /^Expected [a-zA-Z_]\w* = /.test(act);
    const isNoOutput =
      !isVarCheckFailure &&
      (act.length === 0 || act === '(no output)' || act === '(nothing printed)');
    const caseOnlyDiff =
      !isVarCheckFailure &&
      !isNoOutput &&
      exp.length > 0 &&
      exp !== act &&
      exp.toLowerCase() === act.toLowerCase();
    const spaceOnlyDiff =
      !isVarCheckFailure &&
      !isNoOutput &&
      exp.length > 0 &&
      !caseOnlyDiff &&
      exp !== act &&
      exp.replace(/\s+/g, '') === act.replace(/\s+/g, '');

    const firstDiffIdx = (() => {
      if (isVarCheckFailure || isNoOutput) return -1;
      const len = Math.max(exp.length, act.length);
      for (let i = 0; i < len; i++) {
        if ((exp[i] ?? '') !== (act[i] ?? '')) return i;
      }
      return -1;
    })();

    const renderHighlightedActual = () => {
      if (isNoOutput) {
        return <span className="italic text-[#766D64]">(nothing printed yet)</span>;
      }
      if (firstDiffIdx < 0) return act;
      return (
        <>
          {act.split('').map((ch, idx) => {
            const differs = (exp[idx] ?? '') !== ch;
            return (
              <span
                key={idx}
                className={
                  differs
                    ? 'bg-[#FFDCC9] text-[#7A2A0A] rounded-[4px] px-[1px] font-bold underline decoration-[#E07A52] decoration-2 underline-offset-2'
                    : ''
                }
              >
                {ch === ' ' && differs ? '␣' : ch}
              </span>
            );
          })}
        </>
      );
    };

    const renderHighlightedExpected = () => {
      if (firstDiffIdx < 0) return exp;
      return (
        <>
          {exp.split('').map((ch, idx) => {
            const differs = (act[idx] ?? '') !== ch;
            return (
              <span
                key={idx}
                className={
                  differs
                    ? 'bg-[#C6F0DA] text-[#176642] rounded-[4px] px-[1px] font-bold underline decoration-[#1F7A52] decoration-2 underline-offset-2'
                    : ''
                }
              >
                {ch === ' ' && differs ? '␣' : ch}
              </span>
            );
          })}
        </>
      );
    };

    return (
      <div className="rounded-[22px] bg-[#FFF1E8] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] p-4 sm:p-5 text-[#9E3F1A] animate-cantoon-pop">
        <div className="flex items-start gap-3.5">
          <PipMascot mood="encourage" size={54} decorative />
          <div className="flex-1 min-w-0 space-y-2.5">
            <div>
              <h3 className="font-display text-base font-semibold flex items-center gap-1.5">
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isVarCheckFailure
                    ? 'Check your variable setup'
                    : isNoOutput
                      ? 'No output printed yet'
                      : caseOnlyDiff
                        ? 'So close! Check capitalization'
                        : spaceOnlyDiff
                          ? 'So close! Only spacing differs'
                          : 'Almost there — compare the output'}
                </span>
              </h3>
              {result.inputLabel && (
                <p className="mt-0.5 text-xs font-bold">{result.inputLabel}</p>
              )}
            </div>

            {isNoOutput && (
              <div className="rounded-[12px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] px-3 py-2 text-xs font-bold text-[#745000] leading-relaxed">
                Your program ran without printing anything. Add a <code className="font-mono">print(...)</code> statement to show your answer.
              </div>
            )}

            {caseOnlyDiff && (
              <div className="rounded-[12px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] px-3 py-2 text-xs font-bold text-[#745000] leading-relaxed">
                Python is case-sensitive — match uppercase and lowercase letters exactly.
              </div>
            )}

            {spaceOnlyDiff && (
              <div className="rounded-[12px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] px-3 py-2 text-xs font-bold text-[#745000] leading-relaxed">
                Your words and value match! Remember <code className="font-mono">print("a", b)</code> puts one space automatically between items.
              </div>
            )}

            {isVarCheckFailure ? (
              <div className="rounded-[12px] bg-white border-[1.5px] border-[#F6CCB5] p-3 text-sm font-semibold text-[#9E3F1A] break-words">
                {act}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-[12px] bg-white border-[1.5px] border-[#F6CCB5] p-2.5 min-w-0">
                  <div className="text-xs font-bold text-[#766D64]">Expected</div>
                  <div className="mt-1 font-mono text-sm font-medium text-[#2B2623] whitespace-pre-wrap break-words">
                    {renderHighlightedExpected()}
                  </div>
                </div>
                <div className="rounded-[12px] bg-white border-[1.5px] border-[#F6CCB5] p-2.5 min-w-0">
                  <div className="text-xs font-bold text-[#766D64]">Your output</div>
                  <div className="mt-1 font-mono text-sm font-medium text-[#9E3F1A] whitespace-pre-wrap break-words">
                    {renderHighlightedActual()}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] bg-[#F4EDE0] border-[1.5px] border-[#E2D7C6] p-4 text-[#5C554E]">
      <div className="flex items-start gap-3">
        <CloudOff className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <h3 className="font-display text-base font-semibold text-[#2B2623]">Runner paused</h3>
          <p className="mt-1 text-sm font-semibold">
            {result.message || 'Our runner took too long — this never counts as a mistake on your side.'}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="cantoon-btn-soft mt-3 px-4 py-2 text-xs"
            >
              Retry run
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---- 60-Second RefresherCard ---- */
export const RefresherCard: React.FC<{
  refresher: NonNullable<ExerciseStep['refresher']>;
  onDismiss: () => void;
}> = ({ refresher, onDismiss }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const isRight = picked === refresher.correctQuickId;

  return (
    <div className="rounded-[22px] bg-[#FFF8DC] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DFBA4D] p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#745000]">
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold">{refresher.title}</h3>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-bold text-[#9A6700] hover:underline"
        >
          Close
        </button>
      </div>
      <p className="text-sm font-semibold text-[#5C4400] leading-relaxed">{refresher.summary}</p>
      <ReadOnlyCodeBlock code={refresher.exampleCode} showLineNumbers={false} fontSize={13} />
      <div className="pt-1">
        <p className="text-xs font-bold text-[#745000] mb-2">{refresher.quickQuestion}</p>
        <div className="flex flex-wrap gap-2">
          {refresher.quickOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPicked(opt.id)}
              className={`px-3.5 py-2 rounded-[12px] border-[1.5px] border-b-[3px] font-mono text-xs font-semibold transition-colors min-h-[40px] ${
                picked === opt.id
                  ? opt.id === refresher.correctQuickId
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
          <p className="mt-2 text-xs font-semibold text-[#745000]">
            {isRight ? 'Nice — return to the exercise whenever you are ready.' : 'Try the other option — remember = puts a value into a name.'}
          </p>
        )}
      </div>
    </div>
  );
};
