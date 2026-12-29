import React from 'react';
import {
  CheckCircle2,
  Circle,
  CircleDot,
  Lock,
  Bookmark,
  Terminal,
  Code2,
  Globe,
  Database,
  Braces,
  Cpu,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { MasteryState } from '../../types/cantoon.ts';

export const BrandMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect x="2" y="2" width="24" height="24" rx="8" fill="#2558E5" />
    <path
      d="M17.8 10.6C16.9 9.7 15.6 9.2 14.1 9.2C11.1 9.2 8.8 11.4 8.8 14C8.8 16.6 11.1 18.8 14.1 18.8C15.6 18.8 16.9 18.3 17.8 17.4"
      stroke="#FFFFFF"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="18.6" cy="14" r="1.9" fill="#FFE16B" />
  </svg>
);

export const MasteryIndicator: React.FC<{
  state: MasteryState;
  compact?: boolean;
}> = ({ state, compact = false }) => {
  const map: Record<
    MasteryState,
    { label: string; textClass: string; bgClass: string; icon: React.ReactNode }
  > = {
    'not-started': {
      label: 'Not started',
      textClass: 'text-[#667085]',
      bgClass: 'bg-[#F3F6FA]',
      icon: <Circle className="w-3.5 h-3.5 text-[#8491A6] shrink-0" aria-hidden="true" />,
    },
    'getting-comfortable': {
      label: 'Getting comfortable',
      textClass: 'text-[#5C4400]',
      bgClass: 'bg-[#FFF8D6]',
      icon: <CircleDot className="w-3.5 h-3.5 text-[#7A5900] shrink-0" aria-hidden="true" />,
    },
    practising: {
      label: 'Practising',
      textClass: 'text-[#1D49C4]',
      bgClass: 'bg-[#EAF0FF]',
      icon: <Layers className="w-3.5 h-3.5 text-[#1D49C4] shrink-0" aria-hidden="true" />,
    },
    mastered: {
      label: 'Mastered',
      textClass: 'text-[#115E42]',
      bgClass: 'bg-[#BDEFD9]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#115E42] shrink-0" aria-hidden="true" />,
    },
  };
  const cfg = map[state];
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.textClass}`}>
        {cfg.icon}
        <span>{cfg.label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${cfg.bgClass} ${cfg.textClass}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
};

export const ExecutionModeBanner: React.FC<{ mode: 'sandbox' | 'preview' }> = ({ mode }) => {
  if (mode === 'sandbox') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F9F1] text-[#115E42] text-xs font-semibold whitespace-nowrap">
        <Terminal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Sandboxed Python 3.12</span>
      </div>
    );
  }
  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF8D6] text-[#5C4400] text-xs font-semibold whitespace-nowrap"
      title="Runs a deterministic Python subset locally in your browser rather than a live container"
    >
      <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Preview Mode · simulated check</span>
    </div>
  );
};

export const VerificationBadge: React.FC<{
  status: 'verified' | 'in-progress' | 'unverified-exploration' | 'locked';
  label?: string;
}> = ({ status, label }) => {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F9F1] text-[#115E42] text-xs font-semibold whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'Verified'}</span>
      </span>
    );
  }
  if (status === 'in-progress') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF0FF] text-[#1D49C4] text-xs font-semibold whitespace-nowrap">
        <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'In progress'}</span>
      </span>
    );
  }
  if (status === 'unverified-exploration') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F6FA] text-[#475467] text-xs font-semibold whitespace-nowrap">
        <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'Self-marked (unverified)'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F6FA] text-[#667085] text-xs font-semibold whitespace-nowrap">
      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? 'Locked'}</span>
    </span>
  );
};

export const TrackIcon: React.FC<{ languageKey: string; className?: string }> = ({
  languageKey,
  className = 'w-6 h-6',
}) => {
  switch (languageKey) {
    case 'python':
      return <Code2 className={className} aria-hidden="true" />;
    case 'web':
      return <Globe className={className} aria-hidden="true" />;
    case 'sql':
      return <Database className={className} aria-hidden="true" />;
    case 'ts':
      return <Braces className={className} aria-hidden="true" />;
    case 'c':
      return <Cpu className={className} aria-hidden="true" />;
    case 'go':
      return <Layers className={className} aria-hidden="true" />;
    case 'rust':
      return <ShieldCheck className={className} aria-hidden="true" />;
    default:
      return <Code2 className={className} aria-hidden="true" />;
  }
};

const PY_KEYWORDS = new Set([
  'def',
  'return',
  'if',
  'elif',
  'else',
  'while',
  'for',
  'in',
  'True',
  'False',
  'None',
  'and',
  'or',
  'not',
]);

const PY_BUILTINS = new Set(['print', 'int', 'str', 'len', 'input', 'range']);

function renderHighlightedLine(line: string, lineIdx: number, dark: boolean) {
  const commentIdx = (() => {
    let quote: string | null = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) {
        if (ch === quote && line[i - 1] !== '\\') quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '#') return i;
      }
    }
    return -1;
  })();

  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.match(/("[^"]*"|'[^']*'|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b|[=<>!+\-*/:(),]+|\s+)/g) ?? [codePart];

  return (
    <div key={lineIdx} className="leading-[22px] whitespace-pre">
      {tokens.map((tok, i) => {
        if (tok.startsWith('"') || tok.startsWith("'")) {
          return (
            <span key={i} className={dark ? 'text-[#7CE4B8]' : 'text-[#146C4B]'}>
              {tok}
            </span>
          );
        }
        if (PY_KEYWORDS.has(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#93B4FF] font-medium' : 'text-[#1D49C4] font-medium'}>
              {tok}
            </span>
          );
        }
        if (PY_BUILTINS.has(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#D6B8FF]' : 'text-[#6B35C9]'}>
              {tok}
            </span>
          );
        }
        if (/^\d/.test(tok) || /^[=<>!+\-*/]+$/.test(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#FF9E88]' : 'text-[#A6361F]'}>
              {tok}
            </span>
          );
        }
        return (
          <span key={i} className={dark ? 'text-[#E6EAF0]' : 'text-[#172033]'}>
            {tok}
          </span>
        );
      })}
      {commentPart && (
        <span className={dark ? 'text-[#98A2B3] italic' : 'text-[#5E687D] italic'}>
          {commentPart}
        </span>
      )}
    </div>
  );
}

export const ReadOnlyCodeBlock: React.FC<{
  code: string;
  showLineNumbers?: boolean;
  dark?: boolean;
  fontSize?: number;
}> = ({ code, showLineNumbers = true, dark = false, fontSize = 14 }) => {
  const lines = code.split('\n');
  return (
    <div
      className={`rounded-[14px] border overflow-x-auto font-mono ${
        dark
          ? 'bg-[#101828] border-[#1E293B] text-[#E6EAF0]'
          : 'bg-[#F3F6FA] border-[#E6EAF0] text-[#172033]'
      }`}
      style={{ fontSize: `${fontSize}px` }}
    >
      <div className="p-4 flex gap-3 min-w-0">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className={`select-none text-right tabular-nums shrink-0 ${
              dark ? 'text-[#98A2B3]' : 'text-[#5E687D]'
            }`}
          >
            {lines.map((_, idx) => (
              <div key={idx} className="leading-[22px]">
                {idx + 1}
              </div>
            ))}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {lines.map((line, idx) => renderHighlightedLine(line, idx, dark))}
        </div>
      </div>
    </div>
  );
};
