import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';

export interface GameComponentProps {
  onComplete: (stats: { attempts: number; firstTry: boolean; mistakes: number }) => void;
  onSound?: (kind: 'pass' | 'miss') => void;
}

interface ShelfRound {
  title: string;
  prompt: string;
  code: string;
  boxes: string[];
  palette: string[];
  expected: Record<string, string>;
  explanation: string;
}

const ROUNDS: ShelfRound[] = [
  {
    title: 'Round 1 · Two labeled shelves',
    prompt: 'After these lines run, place the right value jar into each variable box.',
    code: 'tea = 4\ncup = tea\ntea = 9',
    boxes: ['tea', 'cup'],
    palette: ['4', '9', '13', '0'],
    expected: { tea: '9', cup: '4' },
    explanation: 'cup = tea copies the value 4 into cup. Later changing tea to 9 does not touch cup.',
  },
  {
    title: 'Round 2 · Reassign with math',
    prompt: 'Trace each line top to bottom and fill all three boxes.',
    code: 'coins = 5\nbonus = 3\ncoins = coins + bonus\nbonus = 1',
    boxes: ['coins', 'bonus'],
    palette: ['1', '3', '5', '8', '9'],
    expected: { coins: '8', bonus: '1' },
    explanation: 'coins grabs 5 + 3 = 8 before bonus is later replaced with 1.',
  },
  {
    title: 'Round 3 · Classic swap with temp',
    prompt: 'Fill in what sits in a, b, and temp at the end of the swap.',
    code: 'a = 2\nb = 7\ntemp = a\na = b\nb = temp',
    boxes: ['a', 'b', 'temp'],
    palette: ['2', '7', '9', '0'],
    expected: { a: '7', b: '2', temp: '2' },
    explanation: 'temp safely holds 2 so overwriting a with 7 does not lose the old value.',
  },
];

export const LabelShelfGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [activeBox, setActiveBox] = useState<string>(ROUNDS[0].boxes[0]);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [wrongBoxes, setWrongBoxes] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const allFilled = round.boxes.every((b) => Boolean(values[b]));

  const placeValue = (val: string) => {
    if (feedback === 'right') return;
    const next = { ...values, [activeBox]: val };
    setValues(next);
    setFeedback('idle');
    setWrongBoxes([]);
    const nextEmpty = round.boxes.find((b) => !next[b]);
    if (nextEmpty) setActiveBox(nextEmpty);
  };

  const handleCheck = () => {
    setAttempts((a) => a + 1);
    const bad = round.boxes.filter((b) => values[b] !== round.expected[b]);
    if (bad.length === 0) {
      setFeedback('right');
      setWrongBoxes([]);
      onSound?.('pass');
    } else {
      setFeedback('wrong');
      setWrongBoxes(bad);
      setMistakes((m) => m + 1);
      onSound?.('miss');
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= ROUNDS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    const nextRound = ROUNDS[roundIdx + 1];
    setRoundIdx(roundIdx + 1);
    setValues({});
    setActiveBox(nextRound.boxes[0]);
    setFeedback('idle');
    setWrongBoxes([]);
  };

  const handleReset = () => {
    setValues({});
    setActiveBox(round.boxes[0]);
    setFeedback('idle');
    setWrongBoxes([]);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#176642] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)} tone="mint" label="Label Shelf progress" size="sm" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-2.5">
          <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
          <ReadOnlyCodeBlock code={round.code} fontSize={15} />
          <p className="text-xs font-semibold text-[#766D64]">
            Tap a labeled box on the right, then tap a value jar below to snap it in.
          </p>
        </div>

        {/* Memory Boxes Shelf */}
        <div className="rounded-[22px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] p-4 space-y-3">
          <div className="text-xs font-extrabold text-[#176642]">Memory Shelf</div>
          <div className={`grid gap-3 ${round.boxes.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {round.boxes.map((boxName) => {
              const isSelected = activeBox === boxName && feedback !== 'right';
              const isWrong = wrongBoxes.includes(boxName);
              const val = values[boxName];
              return (
                <button
                  key={boxName}
                  type="button"
                  onClick={() => feedback !== 'right' && setActiveBox(boxName)}
                  className={`rounded-[18px] p-3 border-[2px] border-b-[4px] transition-all text-center min-h-[96px] flex flex-col items-center justify-between ${
                    feedback === 'right'
                      ? 'bg-white border-[#41B883] border-b-[#1F7A52]'
                      : isWrong
                        ? 'bg-[#FFF1E8] border-[#E07A52] border-b-[#C25C36]'
                        : isSelected
                          ? 'bg-[#FFF8DC] border-[#2558E5] border-b-[#153796] -translate-y-0.5'
                          : 'bg-white border-[#C6F0DA] border-b-[#8CD9B2]'
                  }`}
                >
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-[#F4EDE0] text-[#2B2623]">
                    {boxName}
                  </span>
                  <span
                    className={`font-display text-2xl font-semibold tabular-nums ${
                      val ? 'text-[#2B2623]' : 'text-[#A69B8E]'
                    }`}
                  >
                    {val ?? '?'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Value Jar Palette */}
          <div className="pt-2 border-t border-[#8CD9B2]/60 space-y-2">
            <div className="text-[11px] font-bold text-[#176642]">
              Pick value for <code className="font-mono bg-white px-1.5 py-0.5 rounded">{activeBox}</code>
            </div>
            <div className="flex flex-wrap gap-2">
              {round.palette.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => placeValue(val)}
                  disabled={feedback === 'right'}
                  className="cantoon-btn-soft font-mono text-base px-4 py-2 min-w-[54px] min-h-[44px] disabled:opacity-60"
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          Almost! Re-check <code className="font-mono">{wrongBoxes.join(', ')}</code> — follow each line from top to bottom.
        </div>
      )}

      {feedback === 'right' && (
        <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-cantoon-pop">
          <div className="flex items-start gap-2.5 text-[#176642]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-semibold leading-snug">{round.explanation}</div>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="cantoon-btn-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
          >
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next round'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {feedback !== 'right' && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleReset}
            className="cantoon-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 text-xs min-h-[42px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear boxes</span>
          </button>
          <button
            type="button"
            onClick={handleCheck}
            disabled={!allFilled}
            className="cantoon-btn-primary px-6 py-3 text-sm min-h-[46px] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Check shelf
          </button>
        </div>
      )}
    </div>
  );
};
