import React, { useState } from 'react';
import { ArrowDown, ArrowRight, CheckCircle2, GitBranch } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';

interface TrackBranch {
  id: string;
  guardLabel: string;
  stationLabel: string;
}

interface SwitchRound {
  title: string;
  inputBadge: string;
  code: string;
  branches: TrackBranch[];
  correctBranchId: string;
  checks: { expr: string; result: boolean }[];
  explanation: string;
}

const ROUNDS: SwitchRound[] = [
  {
    title: 'Round 1 · Weather jacket rule',
    inputBadge: 'temp = 12',
    code: 'temp = 12\nif temp >= 20:\n    print("T-shirt")\nelse:\n    print("Jacket")',
    branches: [
      { id: 'if', guardLabel: 'if temp >= 20', stationLabel: '"T-shirt"' },
      { id: 'else', guardLabel: 'else', stationLabel: '"Jacket"' },
    ],
    correctBranchId: 'else',
    checks: [{ expr: '12 >= 20', result: false }],
    explanation: '12 >= 20 is False, so Python skips the if track and takes else → "Jacket".',
  },
  {
    title: 'Round 2 · First match wins in elif',
    inputBadge: 'score = 84',
    code: 'score = 84\nif score >= 90:\n    print("Gold")\nelif score >= 75:\n    print("Silver")\nelse:\n    print("Bronze")',
    branches: [
      { id: 'if', guardLabel: 'if score >= 90', stationLabel: '"Gold"' },
      { id: 'elif', guardLabel: 'elif score >= 75', stationLabel: '"Silver"' },
      { id: 'else', guardLabel: 'else', stationLabel: '"Bronze"' },
    ],
    correctBranchId: 'elif',
    checks: [
      { expr: '84 >= 90', result: false },
      { expr: '84 >= 75', result: true },
    ],
    explanation: '84 >= 90 is False, then 84 >= 75 is True — Python stops right there and prints "Silver".',
  },
  {
    title: 'Round 3 · Tricky boundary ==',
    inputBadge: 'guess = 7',
    code: 'secret = 7\nguess = 7\nif guess < secret:\n    print("higher")\nelif guess > secret:\n    print("lower")\nelse:\n    print("correct")',
    branches: [
      { id: 'low', guardLabel: 'if guess < 7', stationLabel: '"higher"' },
      { id: 'high', guardLabel: 'elif guess > 7', stationLabel: '"lower"' },
      { id: 'eq', guardLabel: 'else', stationLabel: '"correct"' },
    ],
    correctBranchId: 'eq',
    checks: [
      { expr: '7 < 7', result: false },
      { expr: '7 > 7', result: false },
    ],
    explanation: 'Neither < nor > is True when guess equals secret, so it rolls into else → "correct".',
  },
  {
    title: 'Round 4 · Order matters!',
    inputBadge: 'n = 15',
    code: 'n = 15\nif n > 5:\n    print("A")\nelif n > 10:\n    print("B")\nelse:\n    print("C")',
    branches: [
      { id: 'a', guardLabel: 'if n > 5', stationLabel: '"A"' },
      { id: 'b', guardLabel: 'elif n > 10', stationLabel: '"B"' },
      { id: 'c', guardLabel: 'else', stationLabel: '"C"' },
    ],
    correctBranchId: 'a',
    checks: [{ expr: '15 > 5', result: true }],
    explanation: 'Even though 15 > 10 is also true, Python takes the VERY FIRST true branch (n > 5) and prints "A"!',
  },
];

export const PathSwitcherGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];

  const routeTo = (id: string) => {
    if (status === 'right') return;
    setAttempts((a) => a + 1);
    setPicked(id);
    if (id === round.correctBranchId) {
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
    setPicked(null);
    setStatus('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#176642] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>

      <ProgressPill
        percent={Math.round(((roundIdx + (status === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="mint"
        label="Path Switcher progress"
        size="sm"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-2.5">
          <ReadOnlyCodeBlock code={round.code} fontSize={14} />
          <p className="text-xs font-semibold text-[#766D64]">
            Click the output station track that the glowing token rolls into.
          </p>
        </div>

        {/* Track Router Diagram */}
        <div className="rounded-[24px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] p-4 space-y-3 flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#2558E5] text-white font-mono text-xs font-bold shadow-[0_3px_0_#153796]">
            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{round.inputBadge}</span>
          </div>
          <ArrowDown className="w-4 h-4 text-[#176642]" aria-hidden="true" />

          <div className="w-full space-y-2.5">
            {round.branches.map((br) => {
              const isRight = status === 'right' && br.id === round.correctBranchId;
              const isWrong = status === 'wrong' && picked === br.id;
              return (
                <button
                  key={br.id}
                  type="button"
                  disabled={status === 'right'}
                  onClick={() => routeTo(br.id)}
                  className={`w-full rounded-[16px] border-[2px] border-b-[4px] px-4 py-3 flex items-center justify-between gap-2 text-left transition-all active:translate-y-[1px] ${
                    isRight
                      ? 'bg-white border-[#41B883] border-b-[#1F7A52] text-[#176642]'
                      : isWrong
                        ? 'bg-[#FFF1E8] border-[#E07A52] border-b-[#C25C36] text-[#9E3F1A]'
                        : 'bg-white border-[#C6F0DA] border-b-[#8CD9B2] text-[#2B2623] hover:border-[#2558E5]'
                  }`}
                >
                  <span className="font-mono text-xs font-bold">{br.guardLabel}</span>
                  <span
                    className={`font-mono text-sm font-bold px-2.5 py-1 rounded-[10px] ${
                      isRight
                        ? 'bg-[#EAF9F1] text-[#176642]'
                        : isWrong
                          ? 'bg-white text-[#9E3F1A]'
                          : 'bg-[#F4EDE0] text-[#2B2623]'
                    }`}
                  >
                    {br.stationLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {status === 'right' && (
            <div className="w-full pt-2 border-t border-[#8CD9B2]/60 flex flex-wrap gap-1.5">
              {round.checks.map((c, i) => (
                <span
                  key={i}
                  className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-bold ${
                    c.result
                      ? 'bg-[#176642] text-white'
                      : 'bg-white text-[#766D64] border border-[#C6F0DA]'
                  }`}
                >
                  {c.expr} → {c.result ? 'True' : 'False'}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {status === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          Not that track! Remember Python checks top to bottom and stops at the first True condition.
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
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next junction'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
