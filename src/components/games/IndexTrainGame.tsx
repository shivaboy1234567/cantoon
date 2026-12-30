import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, TrainFront } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';

interface TrainRound {
  title: string;
  prompt: string;
  code: string;
  cars: string[];
  correctIdx: number;
  explanation: string;
}

const ROUNDS: TrainRound[] = [
  {
    title: 'Round 1 · Zero-based start',
    prompt: 'Tap the train car that Python prints for this line.',
    code: 'snacks = ["tea", "bun", "jam", "pie"]\nprint(snacks[0])',
    cars: ['"tea"', '"bun"', '"jam"', '"pie"'],
    correctIdx: 0,
    explanation: 'Python starts counting list slots at 0, so snacks[0] is the very first car: "tea".',
  },
  {
    title: 'Round 2 · Negative index from the back',
    prompt: 'Negative indexes count backward from the end. Which car does Python pick?',
    code: 'stops = ["park", "cafe", "hall", "pier"]\nprint(stops[-1])',
    cars: ['"park"', '"cafe"', '"hall"', '"pier"'],
    correctIdx: 3,
    explanation: 'stops[-1] always grabs the last car in the list — "pier" — without needing len().',
  },
  {
    title: 'Round 3 · After .append()',
    prompt: 'We appended "fig" onto the end of the train. Tap the car at index [2].',
    code: 'fruit = ["nut", "oat"]\nfruit.append("fig")\nprint(fruit[2])',
    cars: ['"nut"', '"oat"', '"fig"'],
    correctIdx: 2,
    explanation: '.append("fig") adds a new car at the end. Index 0 is "nut", 1 is "oat", and 2 is "fig".',
  },
];

export const IndexTrainGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];

  const handlePick = (idx: number) => {
    if (feedback === 'right') return;
    setSelected(idx);
    setAttempts((a) => a + 1);
    if (idx === round.correctIdx) {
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
    setSelected(null);
    setFeedback('idle');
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
        percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="mint"
        label="Index Train progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
      <ReadOnlyCodeBlock code={round.code} fontSize={15} />

      <div className="rounded-[20px] bg-[#FAF4EA] border-[1.5px] border-[#E7DCCB] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#5C554E]">
          <TrainFront className="w-4 h-4 text-[#176642]" aria-hidden="true" />
          <span>Tap a car to inspect what lives at that slot</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {round.cars.map((car, idx) => {
            const isPicked = selected === idx;
            const isRight = feedback === 'right' && idx === round.correctIdx;
            const isWrong = feedback === 'wrong' && isPicked;
            return (
              <div key={car} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePick(idx)}
                  className={`min-w-[88px] px-4 py-3.5 rounded-[16px] border-[1.5px] border-b-[4px] transition-all text-center ${
                    isRight
                      ? 'bg-[#E3F7EC] border-[#78CFA2] border-b-[#47B07D] text-[#176642]'
                      : isWrong
                        ? 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                        : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:border-[#78CFA2]'
                  }`}
                >
                  <div className="font-mono text-sm font-bold">{car}</div>
                  {feedback === 'right' ? (
                    <div className="mt-1 text-[11px] font-bold text-[#766D64] tabular-nums">
                      [{idx}] · [{idx - round.cars.length}]
                    </div>
                  ) : (
                    <div className="mt-1 text-[11px] font-bold text-[#9A8F82]">car ?</div>
                  )}
                </button>
                {idx < round.cars.length - 1 && (
                  <span className="h-[3px] w-3 rounded-full bg-[#CFC1AD] shrink-0" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 text-sm font-semibold text-[#9E3F1A]">
          Not quite — remember Python counts from index 0 on the left, and -1 from the right. Try another car!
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
            <span>{roundIdx + 1 === ROUNDS.length ? 'Finish game' : 'Next train'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
