import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FlaskConical } from 'lucide-react';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface MachineRound {
  title: string;
  fnName: string;
  testInputs: number[];
  compute: (x: number) => number;
  options: { id: string; code: string }[];
  correctId: string;
  hiddenCheck: number;
  explanation: string;
}

const ROUNDS: MachineRound[] = [
  {
    title: 'Round 1 · Unknown box A',
    fnName: 'mystery(x)',
    testInputs: [1, 2, 4, 5],
    compute: (x) => x * 3,
    options: [
      { id: 'plus2', code: 'return x + 2' },
      { id: 'times3', code: 'return x * 3' },
      { id: 'sq', code: 'return x * x' },
    ],
    correctId: 'times3',
    hiddenCheck: 7,
    explanation: 'Every input comes back multiplied by 3 — so mystery(7) returns 21.',
  },
  {
    title: 'Round 2 · Unknown box B',
    fnName: 'spark(x)',
    testInputs: [0, 2, 3, 5],
    compute: (x) => x * 2 + 1,
    options: [
      { id: 'd', code: 'return x * 2' },
      { id: 'dp1', code: 'return x * 2 + 1' },
      { id: 'p3', code: 'return x + 3' },
    ],
    correctId: 'dp1',
    hiddenCheck: 6,
    explanation: 'Notice 0 → 1, 2 → 5, 5 → 11: double the input and add 1!',
  },
  {
    title: 'Round 3 · Unknown box C',
    fnName: 'shift(x)',
    testInputs: [10, 6, 4, 15],
    compute: (x) => x - 4,
    options: [
      { id: 'm4', code: 'return x - 4' },
      { id: 'd2', code: 'return x // 2' },
      { id: 'm2', code: 'return x - 2' },
    ],
    correctId: 'm4',
    hiddenCheck: 9,
    explanation: 'Each output is always 4 less than the input — return x - 4 fits every sample.',
  },
];

export const MysteryMachineGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [samples, setSamples] = useState<{ input: number; output: number }[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledOptions = shuffleWithSeed(round.options, `mystery-${roundIdx}`);
  const needsMoreSamples = samples.length < 2;

  const feedInput = (val: number) => {
    const out = round.compute(val);
    setSamples((prev) =>
      prev.some((s) => s.input === val) ? prev : [...prev, { input: val, output: out }],
    );
  };

  const pickRule = (id: string) => {
    if (status === 'right') return;
    setAttempts((a) => a + 1);
    setPicked(id);
    if (id === round.correctId) {
      setStatus('right');
      onSound?.('pass');
    } else {
      setStatus('wrong');
      setMistakes((m) => m + 1);
      onSound?.('miss');
    }
  };

  const nextRound = () => {
    if (roundIdx + 1 >= ROUNDS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    setRoundIdx((i) => i + 1);
    setSamples([]);
    setPicked(null);
    setStatus('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#9E3F1A] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>

      <ProgressPill
        percent={Math.round(((roundIdx + (status === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="peach"
        label="Mystery Machine progress"
        size="sm"
      />

      {/* Black-Box Testing Lab */}
      <div className="rounded-[24px] bg-[#FFF1E8] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 font-mono text-sm font-bold text-[#9E3F1A]">
            <FlaskConical className="w-4 h-4" aria-hidden="true" />
            <span>def {round.fnName}:</span>
          </div>
          <span className="text-xs font-bold text-[#9E3F1A]">Tap inputs to test the box</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {round.testInputs.map((n) => {
            const tested = samples.some((s) => s.input === n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => feedInput(n)}
                className={`font-mono text-sm font-bold px-4 py-2 rounded-[14px] border-[1.5px] border-b-[3px] min-h-[42px] active:translate-y-[1px] ${
                  tested
                    ? 'bg-[#2558E5] border-[#1D49C4] border-b-[#153796] text-white'
                    : 'bg-white border-[#F2B696] border-b-[#E09973] text-[#2B2623]'
                }`}
              >
                Try x = {n}
              </button>
            );
          })}
        </div>

        {/* Input -> Output Observation Console */}
        <div className="rounded-[18px] bg-[#192130] border-[1.5px] border-[#2C374C] p-4 min-h-[82px] font-mono text-sm">
          {samples.length === 0 ? (
            <span className="text-[#9AA5B4]">Feed a sample number above to see what it returns…</span>
          ) : (
            <div className="flex flex-wrap gap-2">
              {samples.map((s) => (
                <span
                  key={s.input}
                  className="px-3 py-1.5 rounded-[10px] bg-[#2C374C] text-[#86E3B7] font-bold animate-cantoon-pop"
                >
                  ({s.input}) → {s.output}
                </span>
              ))}
              {status === 'right' && (
                <span className="px-3 py-1.5 rounded-[10px] bg-[#176642] text-white font-bold">
                  verified ({round.hiddenCheck}) → {round.compute(round.hiddenCheck)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Return Rule Picker */}
      <div className="space-y-2.5">
        <p className="text-sm font-bold text-[#2B2623]">
          Which <code className="font-mono">return</code> line is hiding inside the machine?{' '}
          {needsMoreSamples && (
            <span className="text-xs font-semibold text-[#9E3F1A]">
              (Test {2 - samples.length} more sample{2 - samples.length === 1 ? '' : 's'} first)
            </span>
          )}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {shuffledOptions.map((opt) => {
            const isRight = status === 'right' && opt.id === round.correctId;
            const isWrong = status === 'wrong' && picked === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={status === 'right' || needsMoreSamples}
                onClick={() => pickRule(opt.id)}
                className={`rounded-[18px] border-[1.5px] border-b-[4px] px-4 py-3.5 font-mono text-sm font-bold min-h-[54px] transition-all active:translate-y-[1px] disabled:opacity-55 ${
                  isRight
                    ? 'bg-[#EAF9F1] border-[#41B883] border-b-[#1F7A52] text-[#176642]'
                    : isWrong
                      ? 'bg-[#FFF1E8] border-[#E07A52] border-b-[#C25C36] text-[#9E3F1A]'
                      : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:border-[#F2B696]'
                }`}
              >
                {opt.code}
              </button>
            );
          })}
        </div>
      </div>

      {status === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          Test one more input above and compare every input → output pair!
        </div>
      )}

      {status === 'right' && (
        <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-cantoon-pop">
          <div className="flex items-start gap-2.5 text-[#176642]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <p className="text-sm font-semibold">{round.explanation}</p>
          </div>
          <button
            type="button"
            onClick={nextRound}
            className="cantoon-btn-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
          >
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next machine'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
