import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Delete, RotateCcw } from 'lucide-react';
import { evaluateSafeArithmetic } from '../../data/conceptGames.ts';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';

interface RecipeRound {
  title: string;
  prompt: string;
  vars: Record<string, number>;
  target: number;
  tokens: string[];
  minVars: number;
  hint: string;
  explanation: string;
}

const ROUNDS: RecipeRound[] = [
  {
    title: 'Round 1 · Cafe order',
    prompt: 'Build an expression using tea and cake that equals 11.',
    vars: { tea: 3, cake: 5 },
    target: 11,
    tokens: ['tea', 'cake', '2', '+', '*'],
    minVars: 2,
    hint: 'Try doubling tea first, then adding cake.',
    explanation: 'Python runs * before +, so tea * 2 (6) + cake (5) = 11.',
  },
  {
    title: 'Round 2 · Double the bundle',
    prompt: 'Make the expression equal 18 using both pen and pad.',
    vars: { pen: 2, pad: 7 },
    target: 18,
    tokens: ['pen', 'pad', '2', '+', '*', '(', ')'],
    minVars: 2,
    hint: 'Wrap the addition inside parentheses before multiplying.',
    explanation: 'Parentheses force addition first: (2 + 7) * 2 = 18.',
  },
  {
    title: 'Round 3 · Apply discount',
    prompt: 'Hit 14 using price, count, and off.',
    vars: { price: 6, count: 3, off: 4 },
    target: 14,
    tokens: ['price', 'count', 'off', '*', '-', '+'],
    minVars: 3,
    hint: 'Multiply price and count first, then subtract the discount.',
    explanation: 'Reusing variable names keeps totals accurate when prices change.',
  },
  {
    title: 'Round 4 · Team score',
    prompt: 'Make the expression hit exactly 20 using both win and bonus.',
    vars: { win: 5, bonus: 3 },
    target: 20,
    tokens: ['win', 'bonus', '2', '4', '+', '*', '-', '(', ')'],
    minVars: 2,
    hint: 'Combine win and bonus first, then multiply by 2 and add 4 (or subtract to land on 20).',
    explanation: 'Different expressions using both variables can evaluate to 20 — e.g. (win + bonus) * 2 + 4.',
  },
];

export const RecipeBuilderGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [expr, setExpr] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const live = evaluateSafeArithmetic(expr, round.vars);
  const usedVarCount = new Set(expr.filter((t) => t in round.vars)).size;

  const pushToken = (tok: string) => {
    if (solved) return;
    setExpr((prev) => [...prev, tok]);
    setFeedback(null);
  };

  const popToken = () => {
    if (solved) return;
    setExpr((prev) => prev.slice(0, -1));
    setFeedback(null);
  };

  const clearExpr = () => {
    if (solved) return;
    setExpr([]);
    setFeedback(null);
  };

  const checkRecipe = () => {
    setAttempts((a) => a + 1);
    if (live.value === null) {
      setFeedback(live.error ?? 'Add a valid expression first.');
      setMistakes((m) => m + 1);
      onSound?.('miss');
      return;
    }
    if (usedVarCount < round.minVars) {
      setFeedback(`Use at least ${round.minVars} different variable names from the list above. Hint: ${round.hint}`);
      setMistakes((m) => m + 1);
      onSound?.('miss');
      return;
    }
    if (live.value === round.target) {
      setSolved(true);
      setFeedback(null);
      onSound?.('pass');
    } else {
      setFeedback(`Your expression gives ${live.value}, not ${round.target}. Try adjusting the order or adding parentheses.`);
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
    setExpr([]);
    setSolved(false);
    setFeedback(null);
  };

  const progressPct = Math.round(((roundIdx + (solved ? 1 : 0)) / ROUNDS.length) * 100);
  const distancePct =
    live.value === null
      ? 0
      : Math.max(0, Math.min(100, Math.round((Math.min(live.value, round.target) / Math.max(Math.abs(live.value), round.target, 1)) * 100)));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#745000] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill percent={progressPct} tone="butter" label="Recipe Builder progress" size="sm" />

      <div className="rounded-[24px] bg-[#FFF8DC] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DFBA4D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#2B2623] max-w-[46ch]">{round.prompt}</p>
          <div className="px-4 py-2 rounded-[16px] bg-white border-[1.5px] border-[#EAC760] text-center shrink-0">
            <div className="text-[10px] font-extrabold text-[#745000] uppercase tracking-wide">Target</div>
            <div className="font-display text-2xl font-semibold text-[#2B2623] tabular-nums">
              {round.target}
            </div>
          </div>
        </div>

        {/* Ingredients Row */}
        <div className="flex flex-wrap gap-2">
          {Object.entries(round.vars).map(([k, v]) => (
            <span
              key={k}
              className="px-3 py-1 rounded-full bg-white border border-[#F2D377] font-mono text-xs font-bold text-[#5C4400]"
            >
              {k} = {v}
            </span>
          ))}
        </div>

        {/* Expression Crafting Bar */}
        <div className="rounded-[18px] bg-[#192130] border-[1.5px] border-[#2C374C] px-4 py-3.5 min-h-[60px] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-base font-semibold">
            {expr.length === 0 ? (
              <span className="text-[#9AA5B4] text-sm">Tap tiles below to craft your expression…</span>
            ) : (
              expr.map((tok, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-[10px] bg-[#2C374C] text-[#FFE89E]"
                >
                  {tok}
                </span>
              ))
            )}
          </div>
          <div className="font-mono text-sm font-bold whitespace-nowrap">
            {live.value !== null ? (
              <span className={live.value === round.target ? 'text-[#86E3B7]' : 'text-[#CFE0FF]'}>
                = {live.value}
              </span>
            ) : (
              <span className="text-[#9AA5B4]">= ?</span>
            )}
          </div>
        </div>

        {/* Live closeness bar */}
        <div className="h-2 rounded-full bg-white/80 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              live.value === round.target ? 'bg-[#41B883]' : 'bg-[#F0C14B]'
            }`}
            style={{ width: `${live.value === round.target ? 100 : distancePct}%` }}
          />
        </div>

        {/* Tile Palette */}
        <div className="flex flex-wrap gap-2">
          {round.tokens.map((tok) => {
            const isVar = tok in round.vars;
            return (
              <button
                key={tok}
                type="button"
                onClick={() => pushToken(tok)}
                disabled={solved}
                className={`font-mono text-sm font-bold px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-b-[3px] min-h-[44px] active:translate-y-[1px] disabled:opacity-55 ${
                  isVar
                    ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                    : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623]'
                }`}
              >
                {tok}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="rounded-[18px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-4 py-3 text-sm font-bold text-[#9E3F1A] animate-cantoon-pop">
          {feedback}
        </div>
      )}

      {solved ? (
        <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-cantoon-pop">
          <div className="flex items-start gap-2.5 text-[#176642]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-semibold">
              Exact match <code className="font-mono font-bold">{expr.join(' ')} = {round.target}</code> — {round.explanation}
            </div>
          </div>
          <button
            type="button"
            onClick={nextRound}
            className="cantoon-btn-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
          >
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next round'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={popToken}
              disabled={expr.length === 0}
              className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[42px] disabled:opacity-45"
            >
              <Delete className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={clearExpr}
              disabled={expr.length === 0}
              className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[42px] disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
          <button
            type="button"
            onClick={checkRecipe}
            disabled={expr.length === 0}
            className="cantoon-btn-primary px-6 py-3 text-sm min-h-[46px] disabled:opacity-45"
          >
            Check total
          </button>
        </div>
      )}
    </div>
  );
};
