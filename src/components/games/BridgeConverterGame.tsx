import React, { useState } from 'react';
import { ArrowDown, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';
import {
  BRIDGE_ROUNDS,
  type BridgeGate as Gate,
  loadGameProgress,
  saveGameProgress,
} from './gameEngine.ts';

const GATE_OPTIONS: { id: Gate; label: string }[] = [
  { id: 'raw', label: 'Keep as-is' },
  { id: 'int', label: 'int( )' },
  { id: 'str', label: 'str( )' },
];

export const BridgeConverterGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const saved = loadGameProgress<{ roundIdx: number; attempts: number; mistakes: number }>('bridge-converter');
  const [roundIdx, setRoundIdx] = useState(saved && saved.roundIdx < BRIDGE_ROUNDS.length ? saved.roundIdx : 0);
  const [gate1, setGate1] = useState<Gate>('raw');
  const [gate2, setGate2] = useState<Gate>('raw');
  const [solved, setSolved] = useState(false);
  const [checked, setChecked] = useState(false);
  const [attempts, setAttempts] = useState(saved?.attempts ?? 0);
  const [mistakes, setMistakes] = useState(saved?.mistakes ?? 0);

  const round = BRIDGE_ROUNDS[roundIdx];
  const sim = round.simulate(gate1, gate2);

  const handleTest = () => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setChecked(true);
    const gateMatches =
      round.acceptedGate1.includes(gate1) &&
      (!round.acceptedGate2 || round.acceptedGate2.includes(gate2));
    if (sim.ok && gateMatches) {
      setSolved(true);
      onSound?.('pass');
      saveGameProgress('bridge-converter', { roundIdx, attempts: nextAttempts, mistakes });
    } else {
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      onSound?.('miss');
      saveGameProgress('bridge-converter', { roundIdx, attempts: nextAttempts, mistakes: nextMistakes });
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= BRIDGE_ROUNDS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    saveGameProgress('bridge-converter', { roundIdx: nextIdx, attempts, mistakes });
    setGate1('raw');
    setGate2('raw');
    setSolved(false);
    setChecked(false);
  };

  const formatAfterGate = (raw: string, g: Gate) => {
    if (g === 'int') return raw.replace(/"/g, '');
    if (g === 'str') return raw.startsWith('"') ? raw : `"${raw}"`;
    return raw;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-[#9E3F1A] uppercase tracking-wide">{round.title}</span>
        <span className="text-xs font-bold text-[#766D64] tabular-nums">
          {roundIdx + 1} / {BRIDGE_ROUNDS.length}
        </span>
      </div>
      <ProgressPill
        percent={Math.round(((roundIdx + (solved ? 1 : 0)) / BRIDGE_ROUNDS.length) * 100)}
        tone="peach"
        label="Bridge Converter progress"
        size="sm"
      />

      <p className="text-sm font-bold text-[#2B2623]">{round.prompt}</p>

      {/* Interactive Pipe Flow Diagram */}
      <div className="rounded-[24px] bg-[#FFF1E8] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] p-5 flex flex-col items-center gap-3">
        {/* Input Row */}
        <div className="flex flex-wrap items-center justify-center gap-4 w-full">
          <div className="flex flex-col items-center gap-2 min-w-[170px]">
            <div className="px-4 py-2 rounded-[14px] bg-white border-[1.5px] border-[#F2B696] font-mono text-sm font-bold text-[#2B2623]">
              input: {round.rawInput}
            </div>
            <ArrowDown className="w-4 h-4 text-[#9E3F1A]" aria-hidden="true" />
            <div className="inline-flex gap-1 p-1 rounded-[14px] bg-white border border-[#F2B696]">
              {GATE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={solved}
                  onClick={() => {
                    setGate1(opt.id);
                    setChecked(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-[10px] font-mono text-xs font-bold min-h-[36px] transition-colors ${
                    gate1 === opt.id
                      ? 'bg-[#2558E5] text-white'
                      : 'text-[#5C554E] hover:bg-[#FFF1E8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="font-mono text-xs font-bold text-[#9E3F1A]">
              flows as: {formatAfterGate(round.rawInput, gate1)}
            </span>
          </div>

          {round.secondInput && (
            <div className="flex flex-col items-center gap-2 min-w-[170px]">
              <div className="px-4 py-2 rounded-[14px] bg-white border-[1.5px] border-[#F2B696] font-mono text-sm font-bold text-[#2B2623]">
                input: {round.secondInput}
              </div>
              <ArrowDown className="w-4 h-4 text-[#9E3F1A]" aria-hidden="true" />
              <div className="inline-flex gap-1 p-1 rounded-[14px] bg-white border border-[#F2B696]">
                {GATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={solved}
                    onClick={() => {
                      setGate2(opt.id);
                      setChecked(false);
                    }}
                    className={`px-2.5 py-1.5 rounded-[10px] font-mono text-xs font-bold min-h-[36px] transition-colors ${
                      gate2 === opt.id
                        ? 'bg-[#2558E5] text-white'
                        : 'text-[#5C554E] hover:bg-[#FFF1E8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs font-bold text-[#9E3F1A]">
                flows as: {formatAfterGate(round.secondInput, gate2)}
              </span>
            </div>
          )}
        </div>

        <ArrowDown className="w-4 h-4 text-[#9E3F1A]" aria-hidden="true" />

        {/* Python Processing Machine */}
        <div className="rounded-[18px] bg-[#192130] border-[1.5px] border-[#2C374C] px-6 py-4 w-full max-w-[440px] text-center space-y-2">
          <div className="font-mono text-sm font-bold text-[#FFE89E]">{round.machineLabel}</div>
          <div className="text-xs font-semibold text-[#9AA5B4]">
            Goal output: <code className="font-mono text-[#CFE0FF]">{round.targetOutput}</code>
          </div>
          {checked && (
            <div
              className={`rounded-[12px] px-3 py-2 font-mono text-sm font-bold animate-cantoon-pop ${
                solved
                  ? 'bg-[#176642] text-[#EAF9F1]'
                  : sim.err
                    ? 'bg-[#7A3015] text-[#FFF1E8]'
                    : 'bg-[#2C374C] text-[#FFE89E]'
              }`}
            >
              Output: {sim.out}
            </div>
          )}
        </div>
      </div>

      {solved ? (
        <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-cantoon-pop">
          <div className="flex items-start gap-2.5 text-[#176642]">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <p className="text-sm font-semibold">{round.explanation}</p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="cantoon-btn-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap min-h-[44px] shrink-0"
          >
            <span>{roundIdx + 1 >= BRIDGE_ROUNDS.length ? 'Finish game' : 'Next pipe'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleTest}
            className="cantoon-btn-primary px-6 py-3 text-sm min-h-[46px]"
          >
            Send through pipe
          </button>
        </div>
      )}
    </div>
  );
};
