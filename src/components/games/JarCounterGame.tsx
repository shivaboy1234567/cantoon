import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Package } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface JarRound {
  title: string;
  prompt: string;
  code: string;
  options: { id: string; label: string }[];
  correctId: string;
  explanation: string;
}

const ROUNDS: JarRound[] = [
  {
    title: 'Round 1 · Running total jar',
    prompt: 'What number sits inside total after all three coins are dropped in?',
    code: 'coins = [2, 5, 3]\ntotal = 0\nfor c in coins:\n    total += c\nprint(total)',
    options: [
      { id: '3', label: '3' },
      { id: '10', label: '10' },
      { id: '5', label: '5' },
    ],
    correctId: '10',
    explanation: 'total starts at 0, then adds 2 → 2, +5 → 7, +3 → 10.',
  },
  {
    title: 'Round 2 · Count matching items',
    prompt: 'Only prices >= 4 go through the gate. What does count equal at the end?',
    code: 'prices = [2, 6, 3, 5, 4]\ncount = 0\nfor p in prices:\n    if p >= 4:\n        count += 1\nprint(count)',
    options: [
      { id: '2', label: '2' },
      { id: '3', label: '3' },
      { id: '15', label: '15' },
    ],
    correctId: '3',
    explanation: '6, 5, and 4 all pass the p >= 4 gate, so count increments 3 times.',
  },
  {
    title: 'Round 3 · Spot the resetting jar bug!',
    prompt: 'This code prints 4 instead of 9. Why did the total jar keep losing old numbers?',
    code: 'nums = [2, 3, 4]\nfor n in nums:\n    total = 0\n    total += n\nprint(total)',
    options: [
      { id: 'a', label: 'total = 0 is inside the loop, so it resets every turn' },
      { id: 'b', label: '+= does not work on integers' },
      { id: 'c', label: 'print(total) must be inside quotes' },
    ],
    correctId: 'a',
    explanation: 'Always initialize total = 0 above the for loop so the jar keeps growing instead of emptying each turn.',
  },
];

export const JarCounterGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledOptions = shuffleWithSeed(round.options, `jar-${roundIdx}`);

  const handlePick = (id: string) => {
    if (feedback === 'right') return;
    setPicked(id);
    setAttempts((a) => a + 1);
    if (id === round.correctId) {
      setFeedback('right');
      onSound?.('pass');
    } else {
      setFeedback('wrong');
      setMistakes((m) => m + 1);
      onSound?.('miss');
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= ROUNDS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    setRoundIdx((r) => r + 1);
    setPicked(null);
    setFeedback('idle');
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
        percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="peach"
        label="Jar Counter progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
      <ReadOnlyCodeBlock code={round.code} fontSize={15} />

      <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 flex items-center gap-2.5 text-xs font-bold text-[#9E3F1A]">
        <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Tip: Trace the jar value after each line runs from top to bottom.</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {shuffledOptions.map((opt) => {
          const isPicked = picked === opt.id;
          const isRight = feedback === 'right' && opt.id === round.correctId;
          const isWrong = feedback === 'wrong' && isPicked;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handlePick(opt.id)}
              className={`w-full text-left px-4 py-3 rounded-[14px] border-[1.5px] border-b-[3px] text-sm font-bold transition-all ${
                isRight
                  ? 'bg-[#E3F7EC] border-[#78CFA2] border-b-[#47B07D] text-[#176642]'
                  : isWrong
                    ? 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                    : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:border-[#F2B696]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 text-sm font-semibold text-[#9E3F1A]">
          Not quite — check where total/count is set to 0 and whether the loop uses += 1 (count) or += item (sum).
        </div>
      )}

      {feedback === 'right' && (
        <div className="rounded-[14px] bg-[#E3F7EC] border-[1.5px] border-[#78CFA2] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm font-semibold text-[#176642]">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{round.explanation}</span>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="cantoon-btn-primary px-5 py-2.5 text-sm inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>{roundIdx + 1 === ROUNDS.length ? 'Finish game' : 'Next jar'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
