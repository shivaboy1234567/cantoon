import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Footprints } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface LoopRound {
  title: string;
  code: string;
  stones: number[];
  stepDeltas: number[];
  startTotal: number;
  question: string;
  choices: number[];
  answer: number;
  explanation: string;
}

const ROUNDS: LoopRound[] = [
  {
    title: 'Round 1 · Loop trace',
    code: 'total = 0\nfor n in range(1, 4):\n    total = total + n\nprint(total)',
    stones: [1, 2, 3],
    stepDeltas: [1, 2, 3],
    startTotal: 0,
    question: 'After the loop finishes, what does print(total) output?',
    choices: [4, 6, 10],
    answer: 6,
    explanation: 'range(1, 4) yields 1, 2, and 3 (stops before 4). 0 + 1 + 2 + 3 = 6.',
  },
  {
    title: 'Round 2 · Stepped range',
    code: 'count = 0\nfor i in range(0, 6, 2):\n    count = count + 1\nprint(count)',
    stones: [0, 2, 4],
    stepDeltas: [1, 1, 1],
    startTotal: 0,
    question: 'How many times does the loop run?',
    choices: [2, 3, 4],
    answer: 3,
    explanation: 'range(0, 6, 2) steps through 0, 2, and 4 — that is 3 hops total.',
  },
  {
    title: 'Round 3 · Countdown loop',
    code: 'fuel = 6\nhops = 0\nwhile fuel > 0:\n    fuel = fuel - 2\n    hops = hops + 1\nprint(hops)',
    stones: [6, 4, 2],
    stepDeltas: [1, 1, 1],
    startTotal: 0,
    question: 'How many hops before fuel hits 0?',
    choices: [2, 3, 6],
    answer: 3,
    explanation: 'fuel drops 6 → 4 → 2 → 0, taking 3 loop iterations before fuel > 0 becomes False.',
  },
];

export const StepMachineGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [stepCursor, setStepCursor] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledChoices = shuffleWithSeed(round.choices, `step-${roundIdx}`);
  const revealStones = status === 'right' || stepCursor > 0;
  const runningTotal =
    round.startTotal +
    round.stepDeltas.slice(0, stepCursor).reduce((sum, d) => sum + d, 0);

  const handleStep = () => {
    if (stepCursor < round.stones.length) {
      setStepCursor((s) => s + 1);
    }
  };

  const pickAnswer = (val: number) => {
    if (status === 'right') return;
    setAttempts((a) => a + 1);
    setPicked(val);
    if (val === round.answer) {
      setStepCursor(round.stones.length);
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
    setStepCursor(0);
    setPicked(null);
    setStatus('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#745000] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>

      <ProgressPill
        percent={Math.round(((roundIdx + (status === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="butter"
        label="Step Machine progress"
        size="sm"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <ReadOnlyCodeBlock code={round.code} fontSize={14} />

        {/* Stepping-Stone Loop Track */}
        <div className="rounded-[24px] bg-[#FFF8DC] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DFBA4D] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#745000]">Hop tracker</span>
            <span className="px-3 py-1 rounded-full bg-white border border-[#F2D377] font-mono text-xs font-bold text-[#5C4400] tabular-nums">
              jar = {runningTotal}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3 py-2 min-h-[82px]">
            {revealStones ? (
              round.stones.slice(0, stepCursor).map((stone, i) => {
                const current = i === stepCursor - 1;
                return (
                  <div
                    key={i}
                    className={`w-16 h-16 rounded-[18px] border-[2px] border-b-[4px] flex flex-col items-center justify-center font-mono transition-all bg-[#EAF9F1] border-[#41B883] border-b-[#1F7A52] text-[#176642] ${
                      current ? '-translate-y-1' : ''
                    }`}
                  >
                    <span className="text-[10px] font-bold opacity-75">step {i + 1}</span>
                    <span className="text-lg font-bold tabular-nums">{stone}</span>
                  </div>
                );
              })
            ) : (
              <div className="px-4 py-3 rounded-[16px] bg-white/80 border-[1.5px] border-dashed border-[#DFBA4D] text-xs font-bold text-[#745000] text-center">
                Stones stay hidden until you predict or step the loop
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleStep}
            disabled={status !== 'right' && stepCursor >= round.stones.length}
            className="cantoon-btn-butter w-full py-2.5 text-xs inline-flex items-center justify-center gap-2 min-h-[42px] disabled:opacity-50"
          >
            <Footprints className="w-4 h-4" aria-hidden="true" />
            <span>
              {stepCursor >= round.stones.length
                ? 'Loop finished!'
                : stepCursor === 0
                  ? 'Reveal first step (or answer below)'
                  : 'Hop next step'}
            </span>
          </button>
        </div>
      </div>

      {/* Answer Picker */}
      <div className="space-y-2.5">
        <p className="text-sm font-bold text-[#2B2623]">{round.question}</p>
        <div className="grid grid-cols-3 gap-3">
          {shuffledChoices.map((c) => {
            const isRight = status === 'right' && c === round.answer;
            const isWrong = status === 'wrong' && picked === c;
            return (
              <button
                key={c}
                type="button"
                disabled={status === 'right'}
                onClick={() => pickAnswer(c)}
                className={`rounded-[18px] border-[1.5px] border-b-[4px] py-3.5 font-mono text-xl font-bold min-h-[54px] transition-all active:translate-y-[1px] ${
                  isRight
                    ? 'bg-[#EAF9F1] border-[#41B883] border-b-[#1F7A52] text-[#176642]'
                    : isWrong
                      ? 'bg-[#FFF1E8] border-[#E07A52] border-b-[#C25C36] text-[#9E3F1A]'
                      : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:border-[#F2D377]'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {status === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          Tap the Hop button above to watch each iteration count up, then pick again!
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
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next loop'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
