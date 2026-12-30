import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Scissors } from 'lucide-react';
import { ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

interface TrimmerRound {
  title: string;
  prompt: string;
  rawInput: string;
  codePreview: string;
  options: { id: string; label: string; resultPreview: string }[];
  correctId: string;
  explanation: string;
}

const ROUNDS: TrimmerRound[] = [
  {
    title: 'Round 1 · Trim messy outer spaces',
    prompt: 'Which method cleans the extra spaces off the start and end of this order?',
    rawInput: '"   latte   "',
    codePreview: 'raw = "   latte   "\nclean = raw._____\nprint(clean)',
    options: [
      { id: 'strip', label: '.strip()', resultPreview: '"latte"' },
      { id: 'split', label: '.split(",")', resultPreview: '["   latte   "]' },
      { id: 'upper', label: '.upper()', resultPreview: '"   LATTE   "' },
    ],
    correctId: 'strip',
    explanation: '.strip() shaves off leading and trailing spaces without touching letters in the middle.',
  },
  {
    title: 'Round 2 · Split CSV into a list',
    prompt: 'Turn this comma-separated order line into a real Python list of 3 items.',
    rawInput: '"tea,bun,pie"',
    codePreview: 'line = "tea,bun,pie"\nitems = line._____\nprint(len(items))',
    options: [
      { id: 'lower', label: '.lower()', resultPreview: '"tea,bun,pie"' },
      { id: 'split', label: '.split(",")', resultPreview: '["tea", "bun", "pie"]' },
      { id: 'strip', label: '.strip()', resultPreview: '"tea,bun,pie"' },
    ],
    correctId: 'split',
    explanation: '.split(",") slices the string everywhere it sees a comma and hands back a 3-item list.',
  },
  {
    title: 'Round 3 · Chain two tools together',
    prompt: 'Clean spaces AND unify capitals in one line so it matches dictionary keys.',
    rawInput: '"  TeA  "',
    codePreview: 'order = "  TeA  "\nkey = order._____\nprint(key)',
    options: [
      { id: 'both', label: '.strip().lower()', resultPreview: '"tea"' },
      { id: 'onlylower', label: '.lower()', resultPreview: '"  tea  "' },
      { id: 'onlyupper', label: '.upper()', resultPreview: '"  TEA  "' },
    ],
    correctId: 'both',
    explanation: 'Chaining .strip().lower() removes extra spaces first and then turns all letters lowercase.',
  },
];

export const TextTrimmerGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const shuffledOptions = shuffleWithSeed(round.options, `trim-${roundIdx}`);
  const pickedOption = round.options.find((o) => o.id === picked);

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
        <span className="text-xs font-extrabold text-[#176642] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill
        percent={Math.round(((roundIdx + (feedback === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="mint"
        label="Text Trimmer progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>
      <ReadOnlyCodeBlock code={round.codePreview} fontSize={15} />

      <div className="rounded-[18px] bg-[#E3F7EC] border-[1.5px] border-[#9CDCB9] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold text-[#176642] uppercase tracking-wide">Input text</div>
          <code className="font-mono text-sm font-bold text-[#2B2623]">{round.rawInput}</code>
        </div>
        <Scissors className="w-5 h-5 text-[#176642] shrink-0" aria-hidden="true" />
        <div>
          <div className="text-[11px] font-bold text-[#176642] uppercase tracking-wide">Target result</div>
          <code className="font-mono text-sm font-bold text-[#2B2623]">
            {round.options.find((o) => o.id === round.correctId)?.resultPreview}
          </code>
        </div>
      </div>

      {feedback !== 'idle' && pickedOption && (
        <div
          className={`rounded-[14px] border-[1.5px] px-4 py-2.5 text-xs font-mono font-bold ${
            feedback === 'right'
              ? 'bg-[#E3F7EC] border-[#78CFA2] text-[#176642]'
              : 'bg-[#FFF1E8] border-[#F2B696] text-[#9E3F1A]'
          }`}
        >
          Your choice {pickedOption.label} produces → {pickedOption.resultPreview}
        </div>
      )}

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
                    : 'bg-white border-[#E2D7C6] border-b-[#CFC1AD] text-[#2B2623] hover:border-[#78CFA2]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedback === 'wrong' && (
        <div className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3.5 text-sm font-semibold text-[#9E3F1A]">
          Look at the preview result above — that tool did not give the clean value we needed yet. Try another!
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
            <span>{roundIdx + 1 === ROUNDS.length ? 'Finish game' : 'Next slice'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
