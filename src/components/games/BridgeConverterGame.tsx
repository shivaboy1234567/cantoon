import React, { useState } from 'react';
import { ArrowDown, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ProgressPill } from '../shared/Primitives.tsx';
import type { GameComponentProps } from './LabelShelfGame.tsx';

type Gate = 'raw' | 'int' | 'str';

interface PipeRound {
  title: string;
  prompt: string;
  rawInput: string;
  secondInput?: string;
  machineLabel: string;
  targetOutput: string;
  expectedGate1: Gate;
  expectedGate2?: Gate;
  simulate: (g1: Gate, g2?: Gate) => { out: string; ok: boolean; err?: boolean };
  explanation: string;
}

const ROUNDS: PipeRound[] = [
  {
    title: 'Round 1 · Double the input',
    prompt: 'input() always delivers text. Add the right gate so the machine outputs 14.',
    rawInput: '"7"',
    machineLabel: 'x * 2',
    targetOutput: '14',
    expectedGate1: 'int',
    simulate: (g1) => {
      if (g1 === 'int') return { out: '14', ok: true };
      return { out: '"77" (repeated text!)', ok: false };
    },
    explanation: 'Without int(), multiplying text "7" by 2 repeats it into "77".',
  },
  {
    title: 'Round 2 · Add two user numbers',
    prompt: 'Both inputs arrive as strings. Wire both gates so the adder outputs 11.',
    rawInput: '"5"',
    secondInput: '"6"',
    machineLabel: 'a + b',
    targetOutput: '11',
    expectedGate1: 'int',
    expectedGate2: 'int',
    simulate: (g1, g2) => {
      if (g1 === 'int' && g2 === 'int') return { out: '11', ok: true };
      if (g1 !== g2) return { out: 'TypeError: cannot add str and int!', ok: false, err: true };
      return { out: '"56" (glued text!)', ok: false };
    },
    explanation: 'Both sides of + must be int to do numeric addition instead of joining strings.',
  },
  {
    title: 'Round 3 · Build a friendly badge',
    prompt: 'Join a text label with a score number 9. Pick the gate that prevents TypeError.',
    rawInput: '9',
    machineLabel: '"Pts: " + s',
    targetOutput: '"Pts: 9"',
    expectedGate1: 'str',
    simulate: (g1) => {
      if (g1 === 'str') return { out: '"Pts: 9"', ok: true };
      return { out: 'TypeError: can only concatenate str!', ok: false, err: true };
    },
    explanation: 'Use str() when joining a number onto a text string with +.',
  },
  {
    title: 'Round 4 · Keep the name clean',
    prompt: 'A player types their name. Which gate leaves it as text with no crash?',
    rawInput: '"Ada"',
    machineLabel: '"Hi, " + name',
    targetOutput: '"Hi, Ada"',
    expectedGate1: 'raw',
    simulate: (g1) => {
      if (g1 === 'int') return { out: 'ValueError: cannot convert "Ada" to int!', ok: false, err: true };
      return { out: '"Hi, Ada"', ok: true };
    },
    explanation: 'input() already returns text — wrapping a name in int() crashes with ValueError.',
  },
];

const GATE_OPTIONS: { id: Gate; label: string }[] = [
  { id: 'raw', label: 'Keep as-is' },
  { id: 'int', label: 'int( )' },
  { id: 'str', label: 'str( )' },
];

export const BridgeConverterGame: React.FC<GameComponentProps> = ({ onComplete, onSound }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [gate1, setGate1] = useState<Gate>('raw');
  const [gate2, setGate2] = useState<Gate>('raw');
  const [solved, setSolved] = useState(false);
  const [checked, setChecked] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  const round = ROUNDS[roundIdx];
  const sim = round.simulate(gate1, gate2);

  const handleTest = () => {
    setAttempts((a) => a + 1);
    setChecked(true);
    const gateMatches =
      gate1 === round.expectedGate1 &&
      (!round.expectedGate2 || gate2 === round.expectedGate2);
    if (sim.ok && gateMatches) {
      setSolved(true);
      onSound?.('pass');
    } else {
      setMistakes((m) => m + 1);
      onSound?.('miss');
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= ROUNDS.length) {
      onComplete({ attempts, firstTry: mistakes === 0, mistakes });
      return;
    }
    setRoundIdx((i) => i + 1);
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
          {roundIdx + 1} / {ROUNDS.length}
        </span>
      </div>
      <ProgressPill
        percent={Math.round(((roundIdx + (solved ? 1 : 0)) / ROUNDS.length) * 100)}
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
            <span>{roundIdx + 1 >= ROUNDS.length ? 'Finish game' : 'Next pipe'}</span>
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
