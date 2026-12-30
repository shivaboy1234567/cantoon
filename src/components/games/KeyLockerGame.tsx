import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface LockerRound {
  title: string;
  prompt: string;
  code: string;
  lockers: { key: string; val: string }[];
  options: { id: string; label: string }[];
  correctId: string;
  explanation: string;
}

const ROUNDS: LockerRound[] = [
  {
    title: 'Round 1 · Unlock by key name',
    prompt: 'Tap the locker value that this line pulls out of the dictionary.',
    code: 'prices = {"tea": 3, "bun": 2, "pie": 5}\nprint(prices["bun"])',
    lockers: [
      { key: '"tea"', val: '3' },
      { key: '"bun"', val: '2' },
      { key: '"pie"', val: '5' },
    ],
    options: [
      { id: '3', label: '3' },
      { id: '2', label: '2' },
      { id: '5', label: '5' },
    ],
    correctId: '2',
    explanation: 'Dictionaries look up values by their key name inside square brackets: "bun" unlocks 2.',
  },
  {
    title: 'Round 2 · Safe lookup with .get()',
    prompt: '"soup" is not in the menu yet. Which line safely returns 0 instead of crashing?',
    code: 'menu = {"tea": 3, "bun": 2}\n# print price or 0 if missing',
    lockers: [
      { key: '"tea"', val: '3' },
      { key: '"bun"', val: '2' },
    ],
    options: [
      { id: 'a', label: 'menu["soup"]' },
      { id: 'b', label: 'menu.get("soup", 0)' },
      { id: 'c', label: 'menu.soup()' },
    ],
    correctId: 'b',
    explanation: '.get("soup", 0) checks for the key and returns the fallback 0 when it is missing — no KeyError!',
  },
  {
    title: 'Round 3 · Add a new key pair',
    prompt: 'After this assignment runs, how many keys live in stock?',
    code: 'stock = {"pen": 4, "ink": 2}\nstock["pad"] = 7\nprint(len(stock))',
    lockers: [
      { key: '"pen"', val: '4' },
      { key: '"ink"', val: '2' },
      { key: '"pad"', val: '7 (new!)' },
    ],
    options: [
      { id: '2', label: '2' },
      { id: '3', label: '3' },
      { id: '7', label: '7' },
    ],
    correctId: '3',
    explanation: 'Assigning stock["pad"] = 7 inserts a brand-new key-value pair, so len(stock) is now 3.',
  },
];

export const KeyLockerGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledOptions = shuffleWithSeed(round.options, `locker-${roundIdx}`);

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
        <span className="text-xs font-extrabold text-[#745000] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill
        percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="butter"
        label="Key Locker progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
      <ReadOnlyCodeBlock code={round.code} fontSize={15} />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {round.lockers.map((locker) => (
          <div
            key={locker.key}
            className="rounded-[16px] bg-[#FFF8DC] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DEC05B] p-3 text-center"
          >
            <div className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#745000]">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locker.key}</span>
            </div>
            <div className="mt-1 font-mono text-base font-bold text-[#2B2623]">
              {feedback === 'right' ? locker.val.replace(' (new!)', '') : 'locked'}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {shuffledOptions.map((opt) => {
          const isPicked = picked === opt.id;
          const isRight = feedback === 'right' && opt.id === round.correctId;
          const isWrong = feedback === 'wrong' && isPicked;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handlePick(opt.id)}
              className={`px-4 py-3 rounded-[14px] border-[1.5px] border-b-[3px] font-mono text-sm font-bold transition-all ${
                isRight
                  ? 'bg-[#E3F7EC] border-[#78CFA2] border-b-[#47B07D] text-[#176642]'
                  : isWrong
                    ? 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                    : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:border-[#EAC760]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 text-sm font-semibold text-[#9E3F1A]">
          Check the key names on the yellow lockers above — dictionaries match by key string, never by slot number.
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
            <span>{roundIdx + 1 === ROUNDS.length ? 'Finish game' : 'Next locker'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
