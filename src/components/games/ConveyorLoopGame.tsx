import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ScanSearch } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface ConveyorRound {
  title: string;
  prompt: string;
  code: string;
  items: string[];
  options: { id: string; label: string; detail?: string }[];
  correctId: string;
  explanation: string;
}

const ROUNDS: ConveyorRound[] = [
  {
    title: 'Round 1 · One pass per item',
    prompt: 'Follow the loop scanner over each item. What gets printed in total?',
    code: 'pets = ["cat", "dog", "owl"]\nfor pet in pets:\n    print(pet)',
    items: ['"cat"', '"dog"', '"owl"'],
    options: [
      { id: 'a', label: 'cat, dog, owl (one on each line)' },
      { id: 'b', label: 'pet, pet, pet' },
      { id: 'c', label: '0, 1, 2' },
    ],
    correctId: 'a',
    explanation: 'The variable pet holds the actual item value on each pass — not the word "pet" and not the index number.',
  },
  {
    title: 'Round 2 · Double each number',
    prompt: 'What is the last number printed when the belt stops?',
    code: 'nums = [2, 5, 4]\nfor n in nums:\n    print(n * 2)',
    items: ['2', '5', '4'],
    options: [
      { id: 'a', label: '4' },
      { id: 'b', label: '8' },
      { id: 'c', label: '10' },
    ],
    correctId: 'b',
    explanation: 'The loop prints 4, then 10, then 4 * 2 = 8 on the final pass.',
  },
  {
    title: 'Round 3 · Pick the right loop header',
    prompt: 'Which line correctly visits every cup in the list cups?',
    code: 'cups = [3, 6, 9]\n_____\n    print(cup)',
    items: ['3', '6', '9'],
    options: [
      { id: 'a', label: 'for cup in cups:' },
      { id: 'b', label: 'for cups in cup:' },
      { id: 'c', label: 'for cup in range(cups):' },
    ],
    correctId: 'a',
    explanation: 'Put the single-item nickname first (cup), then in, then the list name (cups), ending with a colon.',
  },
];

export const ConveyorLoopGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledOptions = shuffleWithSeed(round.options, `conveyor-${roundIdx}`);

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
    setStepIdx(0);
    setPicked(null);
    setFeedback('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#165482] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill
        percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="sky"
        label="Conveyor Loop progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
      <ReadOnlyCodeBlock code={round.code} fontSize={15} />

      <div className="rounded-[20px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#165482]">
            <ScanSearch className="w-4 h-4" aria-hidden="true" />
            <span>Interactive belt scanner</span>
          </span>
          <button
            type="button"
            onClick={() => setStepIdx((s) => (s + 1) % round.items.length)}
            className="px-3 py-1.5 rounded-[10px] bg-white border-[1.5px] border-b-[2px] border-[#9ED0F7] text-xs font-bold text-[#165482] hover:bg-[#F7FBFF]"
          >
            Step next item
          </button>
        </div>
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          {round.items.map((item, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`px-4 py-2.5 rounded-[14px] border-[1.5px] border-b-[3px] font-mono text-sm font-bold transition-all shrink-0 ${
                  active
                    ? 'bg-[#FFE89E] border-[#EAC760] border-b-[#CEAA43] text-[#5C3D00]'
                    : 'bg-white border-[#C8E1F6] border-b-[#9ED0F7] text-[#2B2623]'
                }`}
              >
                {active ? `scan → ${item}` : item}
              </button>
            );
          })}
        </div>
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
              className={`w-full text-left px-4 py-3 rounded-[14px] border-[1.5px] border-b-[3px] font-mono text-sm font-bold transition-all ${
                isRight
                  ? 'bg-[#E3F7EC] border-[#78CFA2] border-b-[#47B07D] text-[#176642]'
                  : isWrong
                    ? 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                    : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:border-[#9ED0F7]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 text-sm font-semibold text-[#9E3F1A]">
          Tap “Step next item” above to watch which value enters the loop variable each turn, then try again.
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
            <span>{roundIdx + 1 === ROUNDS.length ? 'Finish game' : 'Next belt'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
