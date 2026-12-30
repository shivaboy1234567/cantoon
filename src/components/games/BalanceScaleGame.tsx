import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import { shuffleWithSeed } from './gameEngine.ts';

type CmpOp = '<' | '>' | '==' | '!=' | '<=' | '>=';

interface ScaleRound {
  leftExpr: string;
  leftVal: number;
  rightExpr: string;
  rightVal: number;
  wantBool: boolean;
  allowedOps: CmpOp[];
  explanation: string;
}

const ROUNDS: ScaleRound[] = [
  {
    leftExpr: '3 + 4',
    leftVal: 7,
    rightExpr: '7',
    rightVal: 7,
    wantBool: true,
    allowedOps: ['<', '>', '==', '!='],
    explanation: '3 + 4 equals 7, so == evaluates to True (the scale sits level!).',
  },
  {
    leftExpr: '10',
    leftVal: 10,
    rightExpr: '2 * 6',
    rightVal: 12,
    wantBool: true,
    allowedOps: ['<', '>', '==', '!='],
    explanation: '10 is smaller than 12, so 10 < 2 * 6 is True.',
  },
  {
    leftExpr: '8',
    leftVal: 8,
    rightExpr: '8',
    rightVal: 8,
    wantBool: false,
    allowedOps: ['==', '!=', '<=', '>='],
    explanation: 'To make the statement False when both sides are 8, pick != ("not equal").',
  },
  {
    leftExpr: '5 * 3',
    leftVal: 15,
    rightExpr: '12',
    rightVal: 12,
    wantBool: true,
    allowedOps: ['<', '>', '==', '<='],
    explanation: '15 is greater than 12, so 5 * 3 > 12 is True.',
  },
  {
    leftExpr: '9',
    leftVal: 9,
    rightExpr: '9',
    rightVal: 9,
    wantBool: true,
    allowedOps: ['<', '>', '!=', '<='],
    explanation: '<= means "less than OR equal to", so 9 <= 9 is True.',
  },
];

function evalCmp(a: number, op: CmpOp, b: number): boolean {
  switch (op) {
    case '<': return a < b;
    case '>': return a > b;
    case '==': return a === b;
    case '!=': return a !== b;
    case '<=': return a <= b;
    case '>=': return a >= b;
  }
}

export const BalanceScaleGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedOp, setSelectedOp] = useState<CmpOp | null>(null);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const ops = shuffleWithSeed(round.allowedOps, `scale-${roundIdx}`);
  // Keep the beam level until the player picks an operator so it never leaks the answer.
  const tiltDeg =
    selectedOp === null
      ? 0
      : round.leftVal > round.rightVal
        ? -7
        : round.leftVal < round.rightVal
          ? 7
          : 0;

  const pickOp = (op: CmpOp) => {
    if (status === 'right') return;
    setAttempts((a) => a + 1);
    setSelectedOp(op);
    const actual = evalCmp(round.leftVal, op, round.rightVal);
    if (actual === round.wantBool) {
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
    setSelectedOp(null);
    setStatus('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#165482] uppercase tracking-wide">
          Make it evaluate to{' '}
          <code
            className={`px-2 py-0.5 rounded-full font-mono ${
              round.wantBool
                ? 'bg-[#EAF9F1] text-[#176642] border border-[#8CD9B2]'
                : 'bg-[#FFF1E8] text-[#9E3F1A] border border-[#F2B696]'
            }`}
          >
            {round.wantBool ? 'True' : 'False'}
          </code>
        </span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>

      <ProgressPill
        percent={Math.round(((roundIdx + (status === 'right' ? 1 : 0)) / ROUNDS.length) * 100)}
        tone="sky"
        label="Balance Scale progress"
        size="sm"
      />

      {/* Interactive Tilt Balance Scale */}
      <div className="rounded-[24px] bg-[#ECF6FF] border-[1.5px] border-b-[3px] border-[#9ED0F7] border-b-[#78BCEF] p-6 sm:p-8 flex flex-col items-center gap-5 overflow-hidden">
        <div className="relative w-full max-w-[440px] flex flex-col items-center">
          {/* Beam */}
          <div
            className="w-full flex items-end justify-between gap-2 transition-transform duration-500 ease-out"
            style={{ transform: `rotate(${tiltDeg}deg)` }}
          >
            <div className="w-[126px] sm:w-[144px] rounded-[18px] bg-white border-[2px] border-b-[4px] border-[#9ED0F7] border-b-[#78BCEF] p-3 text-center">
              <div className="font-mono text-lg sm:text-xl font-bold text-[#2B2623]">
                {round.leftExpr}
              </div>
              {status === 'right' && (
                <div className="text-[11px] font-bold text-[#165482] mt-0.5 tabular-nums">
                  = {round.leftVal}
                </div>
              )}
            </div>

            <div className="w-14 h-14 rounded-[16px] bg-[#FFF8DC] border-[2px] border-b-[4px] border-[#EAC760] border-b-[#D5AE3C] flex items-center justify-center font-mono text-xl font-bold text-[#5C3D00] shrink-0">
              {selectedOp ?? '?'}
            </div>

            <div className="w-[126px] sm:w-[144px] rounded-[18px] bg-white border-[2px] border-b-[4px] border-[#9ED0F7] border-b-[#78BCEF] p-3 text-center">
              <div className="font-mono text-lg sm:text-xl font-bold text-[#2B2623]">
                {round.rightExpr}
              </div>
              {status === 'right' && (
                <div className="text-[11px] font-bold text-[#165482] mt-0.5 tabular-nums">
                  = {round.rightVal}
                </div>
              )}
            </div>
          </div>

          {/* Beam bar & fulcrum */}
          <div className="w-[82%] h-2 rounded-full bg-[#78BCEF] mt-2" style={{ transform: `rotate(${tiltDeg}deg)`, transition: 'transform 500ms ease-out' }} />
          <div className="w-0 h-0 border-l-[18px] border-r-[18px] border-b-[24px] border-l-transparent border-r-transparent border-b-[#56ADEF] -mt-0.5" />
          <div className="w-24 h-2.5 rounded-full bg-[#9ED0F7]" />
        </div>

        {/* Result readout */}
        <div className="text-xs font-mono font-bold px-3.5 py-1.5 rounded-full bg-white border border-[#9ED0F7] text-[#165482]">
          {round.leftExpr} {selectedOp ?? '?'} {round.rightExpr}{' '}
          {selectedOp
            ? `→ ${evalCmp(round.leftVal, selectedOp, round.rightVal) ? 'True' : 'False'}`
            : `→ must be ${round.wantBool ? 'True' : 'False'}`}
        </div>
      </div>

      {/* Operator Picker */}
      <div className="grid grid-cols-4 gap-3">
        {ops.map((op) => {
          const isWrong = status === 'wrong' && selectedOp === op;
          const isRight = status === 'right' && selectedOp === op;
          return (
            <button
              key={op}
              type="button"
              disabled={status === 'right'}
              onClick={() => pickOp(op)}
              className={`rounded-[18px] border-[1.5px] border-b-[4px] py-3.5 font-mono text-xl font-bold min-h-[56px] transition-all active:translate-y-[1px] ${
                isRight
                  ? 'bg-[#EAF9F1] border-[#41B883] border-b-[#1F7A52] text-[#176642]'
                  : isWrong
                    ? 'bg-[#FFF1E8] border-[#E07A52] border-b-[#C25C36] text-[#9E3F1A]'
                    : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:border-[#9ED0F7]'
              }`}
            >
              {op}
            </button>
          );
        })}
      </div>

      {status === 'wrong' && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          That gives{' '}
          <code className="font-mono">
            {selectedOp && evalCmp(round.leftVal, selectedOp, round.rightVal) ? 'True' : 'False'}
          </code>
          , and we want{' '}
          <code className="font-mono">{round.wantBool ? 'True' : 'False'}</code>. Try another operator!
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
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next scale'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
