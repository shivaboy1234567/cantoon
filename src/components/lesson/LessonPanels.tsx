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
import { ReadOnlyCodeBlock } from '../shared/Primitives.tsx';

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
    <div className="rounded-[16px] border border-[#E6EAF0] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F8FAFC] transition-colors min-h-[44px]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Lightbulb className="w-4 h-4 text-[#7A5900] shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-[#172033]">
            Hints ({revealedCount} / {hints.length} used)
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-[#E6EAF0] pt-3">
          <p className="text-xs text-[#667085]">
            Hints never block progress. Credit impact is shown calmly before each reveal.
          </p>
          {hints.map((hint, idx) => {
            const isRevealed = idx < revealedCount;
            const isNext = idx === revealedCount;
            const isLockedByAttempt = Boolean(hint.requiresPriorAttempt && !hasAttempted);
            const creditLabel =
              hint.creditMultiplier === 0 ? '0× mastery credit · schedules review' : `${hint.creditMultiplier}× mastery credit`;

            return (
              <div
                key={hint.tier}
                className={`rounded-[12px] border p-3 ${
                  isRevealed
                    ? 'bg-[#FFF8D6] border-[#F0D97C]'
                    : 'bg-[#F8FAFC] border-[#E6EAF0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[#172033]">
                    Tier {idx + 1} · {hint.title}
                  </span>
                  <span className="text-xs text-[#7A5900] font-medium tabular-nums">
                    {creditLabel}
                  </span>
                </div>

                {isRevealed ? (
                  <p className="mt-2 text-sm text-[#5C4400] leading-relaxed">{hint.body}</p>
                ) : isNext ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {isLockedByAttempt ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#667085]">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Make 1 attempt first to unlock solution</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevealNext(hint.tier)}
                        className="px-3.5 py-2 rounded-[10px] border border-[#8491A6] bg-white hover:bg-[#FFF8D6] text-xs font-semibold text-[#172033] transition-colors min-h-[38px]"
                      >
                        Reveal {hint.title.toLowerCase()}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-[#667085]">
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

/* ---- OutputPanel (Dark Slate #101828 Console) ---- */
export const OutputPanel: React.FC<{
  result: ExecutionResult | null;
  isRunning?: boolean;
  id?: string;
}> = ({ result, isRunning = false, id }) => {
  return (
    <div
      id={id}
      aria-live="polite"
      className="rounded-[20px] border border-[#1E293B] bg-[#101828] text-[#E6EAF0] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#1E293B]">
        <span className="text-xs font-mono font-semibold text-[#CBD5E1]">
          Output console
        </span>
        <span className="text-xs text-[#98A2B3]">
          {isRunning
            ? 'Running…'
            : result
              ? result.mode === 'preview'
                ? 'Preview Mode check'
                : 'Sandboxed Python'
              : 'Idle'}
        </span>
      </div>

      <div className="p-4 font-mono text-sm min-h-[82px]">
        {isRunning && <p className="text-[#CBD5E1]">Checking your code…</p>}
        {!isRunning && !result && (
          <p className="text-[#98A2B3]">Click Run & Check to see program output here.</p>
        )}
        {!isRunning && result?.kind === 'ok' && (
          <pre className="whitespace-pre-wrap break-words text-[#E6EAF0] m-0">
            {result.stdout ? `> ${result.stdout.replace(/\n/g, '\n> ')}` : '> (no printed output)'}
          </pre>
        )}
        {!isRunning && result?.kind === 'logic-mismatch' && (
          <pre className="whitespace-pre-wrap break-words text-[#FF8A70] m-0">
            {result.stdout ? `> ${result.stdout.replace(/\n/g, '\n> ')}` : '> (no printed output)'}
          </pre>
        )}
        {!isRunning && result?.kind === 'syntax-error' && (
          <p className="text-[#FF8A70] m-0">
            Stopped on line {result.line}: {result.plainMessage}
          </p>
        )}
        {!isRunning && (result?.kind === 'timeout' || result?.kind === 'system-error') && (
          <p className="text-[#CBD5E1] m-0">{result.message}</p>
        )}
      </div>

      {/* Test checklist if present */}
      {!isRunning &&
        result &&
        (result.kind === 'ok' || result.kind === 'logic-mismatch') &&
        result.testResults &&
        result.testResults.length > 0 && (
          <div className="px-4 pb-3.5 pt-2 border-t border-[#1E293B] flex flex-wrap gap-2">
            {result.testResults.map((tr) => (
              <span
                key={tr.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-sans font-semibold ${
                  tr.passed
                    ? 'bg-[#115E42] text-[#E8F9F1]'
                    : 'bg-[#542318] text-[#FFE4DE]'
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

/* ---- FeedbackPanel (Calm, honest, never hue-only) ---- */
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
      <div className="rounded-[16px] bg-[#E8F9F1] border border-[#BDEFD9] p-4 sm:p-5 text-[#115E42]">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-[#146C4B]" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-[#115E42]">Passed</h3>
            <p className="mt-1 text-sm text-[#115E42] leading-relaxed">{passedMessage}</p>
            {masteryNote && (
              <p className="mt-2 text-xs font-semibold text-[#146C4B]">{masteryNote}</p>
            )}
            {onContinue && (
              <button
                type="button"
                onClick={onContinue}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#115E42] hover:bg-[#0D4A33] text-white text-sm font-semibold transition-colors min-h-[44px]"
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
      <div className="rounded-[16px] bg-[#FEF3F2] border border-[#FECDCA] p-4 sm:p-5 text-[#B42318]">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold">Syntax issue on line {result.line}</h3>
            <p className="mt-1 text-sm leading-relaxed">{result.plainMessage}</p>
            <button
              type="button"
              onClick={() => setShowRaw((s) => !s)}
              className="mt-2.5 text-xs font-semibold underline underline-offset-2 text-[#B42318]"
            >
              {showRaw ? 'Hide raw error' : 'Show raw error'}
            </button>
            {showRaw && (
              <pre className="mt-2 p-2.5 rounded-[10px] bg-white border border-[#FECDCA] font-mono text-xs text-[#475467] overflow-x-auto">
                {result.rawError}
              </pre>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (result.kind === 'logic-mismatch') {
    return (
      <div className="rounded-[16px] bg-[#FFF1EE] border border-[#FCD6CC] p-4 sm:p-5 text-[#A6361F]">
        <div className="flex items-start gap-3">
          <Search className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold">Output did not match yet</h3>
            {result.inputLabel && (
              <p className="mt-1 text-xs font-medium text-[#A6361F]">{result.inputLabel}</p>
            )}
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-[10px] bg-white border border-[#FCD6CC] p-2.5">
                <div className="text-xs font-semibold text-[#667085]">Expected</div>
                <div className="mt-1 font-mono text-sm text-[#172033] whitespace-pre-wrap">
                  {result.expected}
                </div>
              </div>
              <div className="rounded-[10px] bg-white border border-[#FCD6CC] p-2.5">
                <div className="text-xs font-semibold text-[#667085]">Your output</div>
                <div className="mt-1 font-mono text-sm text-[#A6361F] whitespace-pre-wrap">
                  {result.actual}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[16px] bg-[#F3F6FA] border border-[#E6EAF0] p-4 text-[#475467]">
      <div className="flex items-start gap-3">
        <CloudOff className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[#172033]">Runner paused</h3>
          <p className="mt-1 text-sm">
            Our runner took too long — this is not counted as a mistake on your side.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 px-4 py-2 rounded-[10px] border border-[#8491A6] bg-white text-xs font-semibold text-[#172033]"
            >
              Retry run
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---- 60-Second RefresherCard (After 3 misses) ---- */
export const RefresherCard: React.FC<{
  refresher: NonNullable<ExerciseStep['refresher']>;
  onDismiss: () => void;
}> = ({ refresher, onDismiss }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const isRight = picked === refresher.correctQuickId;

  return (
    <div className="rounded-[18px] bg-[#FFF8D6] border border-[#F0D97C] p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#5C4400]">
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold">{refresher.title}</h3>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold text-[#7A5900] hover:underline"
        >
          Close
        </button>
      </div>
      <p className="text-sm text-[#5C4400] leading-relaxed">{refresher.summary}</p>
      <ReadOnlyCodeBlock code={refresher.exampleCode} showLineNumbers={false} fontSize={13} />
      <div className="pt-1">
        <p className="text-xs font-semibold text-[#5C4400] mb-2">{refresher.quickQuestion}</p>
        <div className="flex flex-wrap gap-2">
          {refresher.quickOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPicked(opt.id)}
              className={`px-3.5 py-2 rounded-[10px] border font-mono text-xs font-semibold transition-colors min-h-[40px] ${
                picked === opt.id
                  ? opt.id === refresher.correctQuickId
                    ? 'bg-[#E8F9F1] border-[#146C4B] text-[#115E42]'
                    : 'bg-[#FFF1EE] border-[#A6361F] text-[#A6361F]'
                  : 'bg-white border-[#E6EAF0] text-[#172033] hover:bg-[#EAF0FF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {picked && (
          <p className="mt-2 text-xs font-medium text-[#5C4400]">
            {isRight ? 'Nice — try the main exercise again whenever you are ready.' : 'Try the other option — remember = puts a value into a name.'}
          </p>
        )}
      </div>
    </div>
  );
};
