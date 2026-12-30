// Shared pure helpers for Cantoon Concept Mini-Games.
// Keeps option shuffling, star scoring, mistake-aware credit, and midway resume in one place.

export function shuffleWithSeed<T>(items: readonly T[], seedInput: string | number): T[] {
  const arr = [...items];
  let seed = 2166136261;
  const str = String(seedInput);
  for (let i = 0; i < str.length; i++) {
    seed ^= str.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function calculateGameStars(mistakes: number): 1 | 2 | 3 {
  if (mistakes <= 0) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}

export function gameCreditMultiplier(mistakes: number): 1 | 0.5 | 0.25 {
  if (mistakes <= 0) return 1;
  if (mistakes <= 2) return 0.5;
  return 0.25;
}

export function gameHintTierLabel(mistakes: number): 'none' | 'nudge' | 'targeted' {
  if (mistakes <= 0) return 'none';
  if (mistakes <= 2) return 'nudge';
  return 'targeted';
}

const PROGRESS_KEY_PREFIX = 'cantoon.game.progress.';

export function saveGameProgress<T>(gameId: string, state: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PROGRESS_KEY_PREFIX}${gameId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGameProgress<T>(gameId: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PROGRESS_KEY_PREFIX}${gameId}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearGameProgress(gameId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${PROGRESS_KEY_PREFIX}${gameId}`);
  } catch {
    // Ignore storage errors
  }
}

// ── Shared pure evaluators for round unit testing ─────────────────

export type BridgeGate = 'raw' | 'int' | 'str';

export interface BridgeRoundDef {
  id: string;
  title: string;
  prompt: string;
  rawInput: string;
  secondInput?: string;
  machineLabel: string;
  targetOutput: string;
  acceptedGate1: BridgeGate[];
  acceptedGate2?: BridgeGate[];
  simulate: (g1: BridgeGate, g2?: BridgeGate) => { out: string; ok: boolean; err?: boolean };
  explanation: string;
}

/**
 * Normalize a Bridge Converter gate when the input arrives from input() (already a str).
 * Treating 'raw' and 'str' identically on string inputs matches real Python behavior.
 */
function effectiveTypeForStringInput(g: BridgeGate): 'int' | 'str' {
  return g === 'int' ? 'int' : 'str';
}

export const BRIDGE_ROUNDS: BridgeRoundDef[] = [
  {
    id: 'bc-1',
    title: 'Round 1 · Double the input',
    prompt: 'input() always delivers text. Add the right gate so the machine outputs 14.',
    rawInput: '"7"',
    machineLabel: 'x * 2',
    targetOutput: '14',
    acceptedGate1: ['int'],
    simulate: (g1) => {
      if (effectiveTypeForStringInput(g1) === 'int') return { out: '14', ok: true };
      return { out: '"77" (repeated text!)', ok: false };
    },
    explanation: 'Without int(), multiplying text "7" by 2 repeats it into "77".',
  },
  {
    id: 'bc-2',
    title: 'Round 2 · Add two user numbers',
    prompt: 'Both inputs arrive as strings. Wire both gates so the adder outputs 11.',
    rawInput: '"5"',
    secondInput: '"6"',
    machineLabel: 'a + b',
    targetOutput: '11',
    acceptedGate1: ['int'],
    acceptedGate2: ['int'],
    simulate: (g1, g2 = 'raw') => {
      const t1 = effectiveTypeForStringInput(g1);
      const t2 = effectiveTypeForStringInput(g2);
      if (t1 === 'int' && t2 === 'int') return { out: '11', ok: true };
      if (t1 !== t2) return { out: 'TypeError: cannot add str and int!', ok: false, err: true };
      return { out: '"56" (glued text!)', ok: false };
    },
    explanation: 'Both sides of + must be int to do numeric addition instead of joining strings.',
  },
  {
    id: 'bc-3',
    title: 'Round 3 · Build a friendly badge',
    prompt: 'Join a text label with a score number 9. Pick the gate that prevents TypeError.',
    rawInput: '9',
    machineLabel: '"Pts: " + s',
    targetOutput: '"Pts: 9"',
    acceptedGate1: ['str'],
    simulate: (g1) => {
      if (g1 === 'str') return { out: '"Pts: 9"', ok: true };
      return { out: 'TypeError: can only concatenate str!', ok: false, err: true };
    },
    explanation: 'Use str() when joining a number onto a text string with +.',
  },
  {
    id: 'bc-4',
    title: 'Round 4 · Keep the name clean',
    prompt: 'A player types their name. Which gate leaves it as text with no crash?',
    rawInput: '"Ada"',
    machineLabel: '"Hi, " + name',
    targetOutput: '"Hi, Ada"',
    acceptedGate1: ['raw', 'str'],
    simulate: (g1) => {
      if (effectiveTypeForStringInput(g1) === 'int') {
        return { out: 'ValueError: cannot convert "Ada" to int!', ok: false, err: true };
      }
      return { out: '"Hi, Ada"', ok: true };
    },
    explanation: 'input() already returns text, so keeping it as-is or calling str() both safely produce "Hi, Ada" — int() crashes with ValueError.',
  },
];
