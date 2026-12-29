import type { ExerciseMode } from '../types/cantoon.ts';

export type GameTone = 'mint' | 'sky' | 'butter' | 'peach';

export interface ConceptGameMeta {
  unitId: 'py-unit-1' | 'py-unit-2';
  conceptId: string;
  gameId: string;
  title: string;
  tagline: string;
  mechanicLabel: string;
  estimatedMinutes: number;
  tone: GameTone;
  exerciseMode: ExerciseMode;
  xpBase: number;
  iconKey:
    | 'boxes'
    | 'layers'
    | 'calculator'
    | 'cable'
    | 'scale'
    | 'split'
    | 'repeat'
    | 'cog'
    | 'train'
    | 'scan'
    | 'key'
    | 'jar'
    | 'scissors';
}

export const CONCEPT_GAMES: ConceptGameMeta[] = [
  {
    unitId: 'py-unit-1',
    conceptId: 'names-values',
    gameId: 'label-shelf',
    title: 'Label Shelf',
    tagline: 'Trace assignments and move value jars between labeled memory boxes.',
    mechanicLabel: 'Memory boxes',
    estimatedMinutes: 2,
    tone: 'mint',
    exerciseMode: 'arrange',
    xpBase: 25,
    iconKey: 'boxes',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'print-types',
    gameId: 'type-sorter',
    title: 'Type Sorter',
    tagline: 'Sort incoming Python values into int, float, str, and bool trays.',
    mechanicLabel: 'Live sorting',
    estimatedMinutes: 2,
    tone: 'sky',
    exerciseMode: 'predict',
    xpBase: 25,
    iconKey: 'layers',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'expressions',
    gameId: 'recipe-builder',
    title: 'Recipe Builder',
    tagline: 'Snap variables and operators together to hit each exact target total.',
    mechanicLabel: 'Expression craft',
    estimatedMinutes: 3,
    tone: 'butter',
    exerciseMode: 'modify',
    xpBase: 30,
    iconKey: 'calculator',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'input-convert',
    gameId: 'bridge-converter',
    title: 'Bridge Converter',
    tagline: 'Wire int() and str() gates inside the input pipe so nothing crashes.',
    mechanicLabel: 'Pipe gates',
    estimatedMinutes: 2,
    tone: 'peach',
    exerciseMode: 'debug',
    xpBase: 30,
    iconKey: 'cable',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'comparisons',
    gameId: 'balance-scale',
    title: 'Balance Scale',
    tagline: 'Pick the true operator (<, >, ==, !=) to tip each Python scale.',
    mechanicLabel: 'Tilt scale',
    estimatedMinutes: 2,
    tone: 'sky',
    exerciseMode: 'predict',
    xpBase: 25,
    iconKey: 'scale',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'conditions',
    gameId: 'path-switcher',
    title: 'Path Switcher',
    tagline: 'Route live inputs down the exact if / elif / else track Python takes.',
    mechanicLabel: 'Track router',
    estimatedMinutes: 3,
    tone: 'mint',
    exerciseMode: 'predict',
    xpBase: 30,
    iconKey: 'split',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'loops',
    gameId: 'step-machine',
    title: 'Step Machine',
    tagline: 'Hop through range() and while loops while counting the accumulator jar.',
    mechanicLabel: 'Loop stepper',
    estimatedMinutes: 3,
    tone: 'butter',
    exerciseMode: 'modify',
    xpBase: 30,
    iconKey: 'repeat',
  },
  {
    unitId: 'py-unit-1',
    conceptId: 'functions',
    gameId: 'black-box-machine',
    title: 'Mystery Machine',
    tagline: 'Feed numbers into def functions, inspect outputs, and wire the rule.',
    mechanicLabel: 'Input lab',
    estimatedMinutes: 3,
    tone: 'peach',
    exerciseMode: 'write',
    xpBase: 35,
    iconKey: 'cog',
  },
  // ── Unit 2 Specialized Games ────────────────────────────────────
  {
    unitId: 'py-unit-2',
    conceptId: 'lists',
    gameId: 'index-train',
    title: 'Index Train',
    tagline: 'Tap the exact train car ([0], [1], [-1]) and append new passengers.',
    mechanicLabel: 'Zero-based cars',
    estimatedMinutes: 2,
    tone: 'mint',
    exerciseMode: 'predict',
    xpBase: 25,
    iconKey: 'train',
  },
  {
    unitId: 'py-unit-2',
    conceptId: 'list-loops',
    gameId: 'conveyor-loop',
    title: 'Conveyor Loop',
    tagline: 'Step Python’s loop scanner item by item and predict each output line.',
    mechanicLabel: 'Belt stepper',
    estimatedMinutes: 2,
    tone: 'sky',
    exerciseMode: 'arrange',
    xpBase: 25,
    iconKey: 'scan',
  },
  {
    unitId: 'py-unit-2',
    conceptId: 'dictionaries',
    gameId: 'key-locker',
    title: 'Key Locker',
    tagline: 'Unlock the right value using key names and add new key-value pairs.',
    mechanicLabel: 'Key lookup',
    estimatedMinutes: 3,
    tone: 'butter',
    exerciseMode: 'modify',
    xpBase: 30,
    iconKey: 'key',
  },
  {
    unitId: 'py-unit-2',
    conceptId: 'accumulators',
    gameId: 'jar-counter',
    title: 'Jar Counter',
    tagline: 'Drop matching values into total and count jars as a loop runs.',
    mechanicLabel: 'Running totals',
    estimatedMinutes: 3,
    tone: 'peach',
    exerciseMode: 'debug',
    xpBase: 30,
    iconKey: 'jar',
  },
  {
    unitId: 'py-unit-2',
    conceptId: 'string-tools',
    gameId: 'text-trimmer',
    title: 'Text Trimmer',
    tagline: 'Strip spaces, lowercase labels, and split CSV lines into clean lists.',
    mechanicLabel: 'Text slicer',
    estimatedMinutes: 2,
    tone: 'mint',
    exerciseMode: 'write',
    xpBase: 30,
    iconKey: 'scissors',
  },
];

export function getConceptGame(conceptId: string): ConceptGameMeta | undefined {
  return CONCEPT_GAMES.find((g) => g.conceptId === conceptId);
}

export function getConceptGamesByUnit(unitId: 'py-unit-1' | 'py-unit-2'): ConceptGameMeta[] {
  return CONCEPT_GAMES.filter((g) => g.unitId === unitId);
}

export function getToneClasses(tone: GameTone): {
  surface: string;
  border: string;
  text: string;
  badge: string;
  lip: string;
} {
  switch (tone) {
    case 'mint':
      return {
        surface: 'bg-[#EAF9F1]',
        border: 'border-[#8CD9B2]',
        lip: 'border-b-[#69C598]',
        text: 'text-[#176642]',
        badge: 'bg-white border-[#C6F0DA] text-[#176642]',
      };
    case 'sky':
      return {
        surface: 'bg-[#ECF6FF]',
        border: 'border-[#9ED0F7]',
        lip: 'border-b-[#78BCEF]',
        text: 'text-[#165482]',
        badge: 'bg-white border-[#CBE8FF] text-[#165482]',
      };
    case 'butter':
      return {
        surface: 'bg-[#FFF8DC]',
        border: 'border-[#F2D377]',
        lip: 'border-b-[#DFBA4D]',
        text: 'text-[#745000]',
        badge: 'bg-white border-[#FFE89E] text-[#745000]',
      };
    case 'peach':
      return {
        surface: 'bg-[#FFF1E8]',
        border: 'border-[#F2B696]',
        lip: 'border-b-[#E09973]',
        text: 'text-[#9E3F1A]',
        badge: 'bg-white border-[#FFDCC9] text-[#9E3F1A]',
      };
  }
}

/* ---- Pure evaluation helper for Recipe Builder (safe, no eval()) ---- */
export function evaluateSafeArithmetic(
  tokens: string[],
  vars: Record<string, number>,
): { value: number | null; error?: string } {
  if (tokens.length === 0) return { value: null };
  // Shunting-yard for + - * ( ) and integers/vars
  const output: number[] = [];
  const ops: string[] = [];
  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2 };
  const applyOp = (): boolean => {
    const op = ops.pop();
    if (!op) return false;
    const b = output.pop();
    const a = output.pop();
    if (a === undefined || b === undefined) return false;
    if (op === '+') output.push(a + b);
    else if (op === '-') output.push(a - b);
    else if (op === '*') output.push(a * b);
    else return false;
    return true;
  };

  let expectOperand = true;
  for (const tok of tokens) {
    if (tok === '(') {
      if (!expectOperand) return { value: null, error: 'Missing operator before (' };
      ops.push(tok);
      expectOperand = true;
    } else if (tok === ')') {
      if (expectOperand) return { value: null, error: 'Empty or incomplete parentheses' };
      while (ops.length > 0 && ops[ops.length - 1] !== '(') {
        if (!applyOp()) return { value: null, error: 'Invalid expression' };
      }
      if (ops.pop() !== '(') return { value: null, error: 'Unmatched )' };
      expectOperand = false;
    } else if (tok === '+' || tok === '-' || tok === '*') {
      if (expectOperand) return { value: null, error: 'Add a value before operator' };
      while (
        ops.length > 0 &&
        ops[ops.length - 1] !== '(' &&
        (prec[ops[ops.length - 1]] ?? 0) >= prec[tok]
      ) {
        if (!applyOp()) return { value: null, error: 'Invalid expression' };
      }
      ops.push(tok);
      expectOperand = true;
    } else if (tok in vars) {
      if (!expectOperand) return { value: null, error: 'Add an operator between values' };
      output.push(vars[tok]);
      expectOperand = false;
    } else if (/^\d+$/.test(tok)) {
      if (!expectOperand) return { value: null, error: 'Add an operator between values' };
      output.push(Number(tok));
      expectOperand = false;
    } else {
      return { value: null, error: 'Unknown token' };
    }
  }
  if (expectOperand) return { value: null, error: 'Finish the expression with a value' };
  while (ops.length > 0) {
    if (ops[ops.length - 1] === '(') return { value: null, error: 'Unclosed (' };
    if (!applyOp()) return { value: null, error: 'Invalid expression' };
  }
  return { value: output.length === 1 ? output[0] : null };
}
