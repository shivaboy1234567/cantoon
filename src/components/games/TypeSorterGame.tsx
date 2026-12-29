import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';

type PyType = 'int' | 'float' | 'str' | 'bool';

interface SortItem {
  token: string;
  answer: PyType;
  why: string;
}

const ITEMS: SortItem[] = [
  { token: '42', answer: 'int', why: 'Whole number with no quotes or decimal point.' },
  { token: '"42"', answer: 'str', why: 'Quotes always turn anything into text (str).' },
  { token: 'True', answer: 'bool', why: 'Capitalized True / False are Python booleans.' },
  { token: '3.5', answer: 'float', why: 'Decimal point makes it a floating-point number.' },
  { token: '"hello"', answer: 'str', why: 'Characters inside quotes are a string.' },
  { token: '0', answer: 'int', why: 'Zero without a decimal point is still an int.' },
  { token: '"True"', answer: 'str', why: 'Even a boolean word inside quotes becomes a str!' },
  { token: 'False', answer: 'bool', why: 'False (without quotes) is a bool value.' },
];

const TRAYS: { id: PyType; label: string; hint: string; tone: string }[] = [
  {
    id: 'int',
    label: 'int',
    hint: 'Whole number',
    tone: 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642] hover:bg-[#DCF4E8]',
  },
  {
    id: 'float',
    label: 'float',
    hint: 'Decimal',
    tone: 'bg-[#ECF6FF] border-[#9ED0F7] border-b-[#78BCEF] text-[#165482] hover:bg-[#DCEEFF]',
  },
  {
    id: 'str',
    label: 'str',
    hint: 'Quoted text',
    tone: 'bg-[#FFF8DC] border-[#F2D377] border-b-[#DFBA4D] text-[#745000] hover:bg-[#FFF1BC]',
  },
  {
    id: 'bool',
    label: 'bool',
    hint: 'True / False',
    tone: 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A] hover:bg-[#FFE3D2]',
  },
];

export const TypeSorterGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [idx, setIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [picked, setPicked] = useState<PyType | null>(null);
  const [sortedLog, setSortedLog] = useState<{ token: string; type: PyType }[]>([]);

  const item = ITEMS[idx];
  const isDone = idx >= ITEMS.length;

  const handleSort = (tray: PyType) => {
    if (status === 'right' || isDone) return;
    setAttempts((a) => a + 1);
    setPicked(tray);
    if (tray === item.answer) {
      setStatus('right');
      setCombo((c) => c + 1);
      setSortedLog((prev) => [...prev, { token: item.token, type: item.answer }]);
      onSound?.('pass');
    } else {
      setStatus('wrong');
      setCombo(0);
      setMistakes((m) => m + 1);
      onSound?.('miss');
    }
  };

  const handleNext = () => {
    if (idx + 1 >= ITEMS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    setIdx((i) => i + 1);
    setStatus('idle');
    setPicked(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2">
          <span className="text-xs font-extrabold text-[#165482] uppercase tracking-wide">
            Sort incoming token
          </span>
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF8DC] border border-[#F2D377] text-[11px] font-extrabold text-[#745000]">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              {combo} streak
            </span>
          )}
        </div>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {sortedLog.length} / {ITEMS.length}
        </span>
      </div>

      <ProgressPill
        percent={Math.round((sortedLog.length / ITEMS.length) * 100)}
        tone="sky"
        label="Type Sorter progress"
        size="sm"
      />

      {/* Conveyor Belt Token Card */}
      <div className="rounded-[24px] bg-[#192130] border-[1.5px] border-b-[4px] border-[#2C374C] border-b-[#121826] p-6 sm:p-8 flex flex-col items-center justify-center gap-3 min-h-[152px]">
        <div className="text-[11px] font-mono font-semibold text-[#9AA5B4]">
          type( ? )
        </div>
        <div
          key={idx}
          className={`px-7 py-3.5 rounded-[18px] bg-white border-[2px] border-b-[4px] font-mono text-3xl sm:text-4xl font-bold animate-cantoon-pop ${
            status === 'right'
              ? 'border-[#41B883] border-b-[#1F7A52] text-[#176642]'
              : status === 'wrong'
                ? 'border-[#E07A52] border-b-[#C25C36] text-[#9E3F1A]'
                : 'border-[#9ED0F7] border-b-[#78BCEF] text-[#2B2623]'
          }`}
        >
          {item.token}
        </div>
        <div className="text-xs font-semibold text-[#CFE0FF]">
          Which Python tray does this value belong in?
        </div>
      </div>

      {/* 4 Type Sorting Trays */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {TRAYS.map((tray) => {
          const isPickedWrong = status === 'wrong' && picked === tray.id;
          const isCorrectHighlight = status === 'right' && tray.id === item.answer;
          return (
            <button
              key={tray.id}
              type="button"
              onClick={() => handleSort(tray.id)}
              disabled={status === 'right'}
              className={`rounded-[20px] border-[1.5px] border-b-[4px] p-4 text-center transition-all active:translate-y-[2px] min-h-[92px] flex flex-col items-center justify-center gap-1 ${tray.tone} ${
                isCorrectHighlight
                  ? 'ring-3 ring-[#41B883] -translate-y-0.5'
                  : isPickedWrong
                    ? 'opacity-65'
                    : ''
              }`}
            >
              <span className="font-mono text-xl font-bold">{tray.label}</span>
              <span className="text-xs font-bold opacity-85">{tray.hint}</span>
            </button>
          );
        })}
      </div>

      {status === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          Not <code className="font-mono">{picked}</code>! Look closely for quotes or decimal points, then try again.
        </div>
      )}

      {status === 'right' && (
        <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-cantoon-pop">
          <div className="flex items-start gap-2.5 text-[#176642]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-semibold">
              <code className="font-mono font-bold">{item.token}</code> is{' '}
              <code className="font-mono font-bold">{item.answer}</code> — {item.why}
            </div>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="cantoon-btn-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
          >
            <span>{idx + 1 >= ITEMS.length ? 'Finish game' : 'Next token'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Sorted shelf mini-preview */}
      {sortedLog.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {sortedLog.map((entry, i) => (
            <span
              key={i}
              className="px-2.5 py-1 rounded-full bg-white border border-[#EAE1D3] text-[11px] font-mono font-semibold text-[#5C554E]"
            >
              {entry.token} → {entry.type}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
