import React, { useState } from 'react';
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

export type PipMood = 'wave' | 'code' | 'celebrate' | 'think' | 'encourage';

const MASCOT_SRC = '/assets/aistudio/image_58fb5bfb.png';

const PIP_ASSETS: Record<PipMood, { src: string; alt: string }> = {
  wave: {
    src: MASCOT_SRC,
    alt: 'Pip, the Cantoon coding folder mascot',
  },
  code: {
    src: MASCOT_SRC,
    alt: 'Pip, the Cantoon coding folder mascot',
  },
  celebrate: {
    src: MASCOT_SRC,
    alt: 'Pip, the Cantoon coding folder mascot celebrating',
  },
  think: {
    src: MASCOT_SRC,
    alt: 'Pip, the Cantoon coding folder mascot thinking',
  },
  encourage: {
    src: MASCOT_SRC,
    alt: 'Pip, the Cantoon coding folder mascot encouraging you',
  },
};

export const PipMascot: React.FC<{
  mood?: PipMood;
  size?: number;
  className?: string;
  decorative?: boolean;
  ring?: boolean;
}> = ({ mood = 'wave', size = 84, className = '', decorative = false, ring = false }) => {
  const [failed, setFailed] = useState(false);
  const asset = PIP_ASSETS[mood];

  return (
    <div
      className={`shrink-0 inline-flex items-center justify-center overflow-hidden bg-white ${
        ring
          ? 'rounded-[24px] border-[1.5px] border-[#EAE1D3] p-1.5 shadow-[0_2px_8px_rgba(43,38,35,0.06)]'
          : 'rounded-[20px] border border-[#EAE1D3]/80 p-1 shadow-[0_2px_6px_rgba(43,38,35,0.04)]'
      } ${className}`}
      style={{ width: size, height: size }}
    >
      {failed ? (
        <div
          className="w-full h-full rounded-[16px] bg-[#FFF8DC] flex items-center justify-center text-[#745000] font-display font-semibold"
          aria-hidden={decorative}
        >
          Pip
        </div>
      ) : (
        <img
          src={asset.src}
          alt={decorative ? '' : asset.alt}
          aria-hidden={decorative || undefined}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain translate-y-[7%] scale-[1.1] select-none"
          draggable={false}
        />
      )}
    </div>
  );
};

export const PipSpeechBubble: React.FC<{
  children: React.ReactNode;
  direction?: 'left' | 'bottom';
  tone?: 'white' | 'sky' | 'sun' | 'leaf' | 'peach';
  className?: string;
}> = ({ children, direction = 'left', tone = 'white', className = '' }) => {
  const toneStyles: Record<string, { box: string; tail: string }> = {
    white: {
      box: 'bg-white border-[1.5px] border-[#EAE1D3] border-b-[3px] border-b-[#DDD0BD] text-[#2B2623]',
      tail: 'bg-white border-l-[1.5px] border-b-[1.5px] border-[#EAE1D3]',
    },
    sky: {
      box: 'bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] border-b-[3px] border-b-[#78BCEF] text-[#165482]',
      tail: 'bg-[#ECF6FF] border-l-[1.5px] border-b-[1.5px] border-[#9ED0F7]',
    },
    sun: {
      box: 'bg-[#FFF8DC] border-[1.5px] border-[#F2D377] border-b-[3px] border-b-[#DFBA4D] text-[#745000]',
      tail: 'bg-[#FFF8DC] border-l-[1.5px] border-b-[1.5px] border-[#F2D377]',
    },
    leaf: {
      box: 'bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] border-b-[3px] border-b-[#69C598] text-[#176642]',
      tail: 'bg-[#EAF9F1] border-l-[1.5px] border-b-[1.5px] border-[#8CD9B2]',
    },
    peach: {
      box: 'bg-[#FFF1E8] border-[1.5px] border-[#F2B696] border-b-[3px] border-b-[#E09973] text-[#9E3F1A]',
      tail: 'bg-[#FFF1E8] border-l-[1.5px] border-b-[1.5px] border-[#F2B696]',
    },
  };
  const cfg = toneStyles[tone];

  return (
    <div className={`relative rounded-[20px] px-4 py-3 text-sm font-semibold leading-snug ${cfg.box} ${className}`}>
      {direction === 'left' && (
        <span
          aria-hidden="true"
          className={`hidden sm:block absolute -left-[6px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 ${cfg.tail}`}
        />
      )}
      {direction === 'bottom' && (
        <span
          aria-hidden="true"
          className={`block absolute left-1/2 -translate-x-1/2 -bottom-[6px] w-2.5 h-2.5 -rotate-45 ${cfg.tail}`}
        />
      )}
      {children}
    </div>
  );
};

export const BrandMark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <div
    className="shrink-0 rounded-[12px] bg-white border-[1.5px] border-[#F2D377] border-b-[3px] border-b-[#DFBA4D] flex items-center justify-center overflow-hidden p-[2px]"
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <img
      src={MASCOT_SRC}
      alt=""
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain translate-y-[7%] scale-[1.12] select-none"
      draggable={false}
    />
  </div>
);

export const ProgressPill: React.FC<{
  percent: number;
  tone?: 'mint' | 'sky' | 'butter' | 'peach';
  label: string;
  size?: 'sm' | 'md';
}> = ({ percent, tone = 'mint', label, size = 'md' }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillMap = {
    mint: 'bg-[#41B883]',
    sky: 'bg-[#56ADEF]',
    butter: 'bg-[#F0C14B]',
    peach: 'bg-[#EE9068]',
  };
  return (
    <div
      className={`${size === 'sm' ? 'h-2.5' : 'h-3.5'} w-full rounded-full bg-[#F1E9DC] p-[2px] overflow-hidden`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 duo-progress-fill ${fillMap[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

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
      textClass: 'text-[#766D64]',
      bgClass: 'bg-[#F4EDE0] border border-[#E2D7C6]',
      icon: <Circle className="w-3.5 h-3.5 text-[#9A8F82] shrink-0" aria-hidden="true" />,
    },
    'getting-comfortable': {
      label: 'Getting comfortable',
      textClass: 'text-[#745000]',
      bgClass: 'bg-[#FFF8DC] border border-[#F2D377]',
      icon: <CircleDot className="w-3.5 h-3.5 text-[#B48100] shrink-0" aria-hidden="true" />,
    },
    practising: {
      label: 'Practising',
      textClass: 'text-[#165482]',
      bgClass: 'bg-[#ECF6FF] border border-[#9ED0F7]',
      icon: <Layers className="w-3.5 h-3.5 text-[#165482] shrink-0" aria-hidden="true" />,
    },
    mastered: {
      label: 'Mastered',
      textClass: 'text-[#176642]',
      bgClass: 'bg-[#EAF9F1] border border-[#8CD9B2]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#1F7A52] shrink-0" aria-hidden="true" />,
    },
  };
  const cfg = map[state];
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${cfg.textClass}`}>
        {cfg.icon}
        <span>{cfg.label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${cfg.bgClass} ${cfg.textClass}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
};

export const ExecutionModeBanner: React.FC<{
  mode: 'sandbox' | 'preview';
  runtimeLabel?: string;
}> = ({ mode, runtimeLabel }) => {
  if (mode === 'sandbox') {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF9F1] border border-[#8CD9B2] text-[#176642] text-xs font-bold whitespace-nowrap"
        title="Executes real code inside an isolated server sandbox"
      >
        <Terminal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{runtimeLabel ? `${runtimeLabel} · Live` : 'Live sandbox'}</span>
      </div>
    );
  }
  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF8DC] border border-[#F2D377] text-[#745000] text-xs font-bold whitespace-nowrap"
      title="Fallback check running locally in your browser"
    >
      <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Preview Mode · fallback</span>
    </div>
  );
};

export const VerificationBadge: React.FC<{
  status: 'verified' | 'in-progress' | 'unverified-exploration' | 'locked';
  label?: string;
}> = ({ status, label }) => {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF9F1] border border-[#8CD9B2] text-[#176642] text-xs font-bold whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'Verified'}</span>
      </span>
    );
  }
  if (status === 'in-progress') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECF6FF] border border-[#9ED0F7] text-[#165482] text-xs font-bold whitespace-nowrap">
        <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'In progress'}</span>
      </span>
    );
  }
  if (status === 'unverified-exploration') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4EDE0] border border-[#E2D7C6] text-[#5C554E] text-xs font-bold whitespace-nowrap">
        <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? 'Self-marked (unverified)'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4EDE0] border border-[#E2D7C6] text-[#766D64] text-xs font-bold whitespace-nowrap">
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

const PY_BUILTINS = new Set([
  'print',
  'int',
  'str',
  'float',
  'bool',
  'len',
  'input',
  'range',
  'sum',
  'min',
  'max',
  'abs',
  'round',
  'list',
  'dict',
  'sorted',
]);

const PY_TOKEN_REGEX =
  /("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|\b\d+(?:\.\d+)?\b|\.[a-zA-Z_]\w*|\b[a-zA-Z_]\w*\b|[=<>!+\-*/%]+|[:(),\[\]{}]+|\s+|.)/g;

export function renderHighlightedLine(
  line: string,
  lineIdx: number,
  dark: boolean,
  isErrorLine = false,
  isPython = true,
) {
  const commentIdx = (() => {
    let quote: string | null = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) {
        if (ch === quote && line[i - 1] !== '\\') quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (isPython && ch === '#') return i;
        else if (!isPython && ch === '/' && line[i + 1] === '/') return i;
      }
    }
    return -1;
  })();

  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.match(PY_TOKEN_REGEX) ?? [];

  return (
    <div
      key={lineIdx}
      className={`leading-[23px] whitespace-pre min-h-[23px] ${
        isErrorLine
          ? dark
            ? 'bg-[#7A3015]/35 -mx-3.5 px-3.5'
            : 'bg-[#FFF1E8] -mx-3.5 px-3.5'
          : ''
      }`}
    >
      {tokens.map((tok, i) => {
        if (tok.startsWith('"') || tok.startsWith("'")) {
          return (
            <span key={i} className={dark ? 'text-[#86E3B7]' : 'text-[#176642]'}>
              {tok}
            </span>
          );
        }
        if (PY_KEYWORDS.has(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#97C4FF]' : 'text-[#1D49C4]'}>
              {tok}
            </span>
          );
        }
        if (PY_BUILTINS.has(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#D6BCFA]' : 'text-[#6A36B5]'}>
              {tok}
            </span>
          );
        }
        if (tok.startsWith('.') && tok.length > 1) {
          return (
            <span key={i} className={dark ? 'text-[#7CD4F8]' : 'text-[#0E6A8F]'}>
              {tok}
            </span>
          );
        }
        if (/^\d/.test(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#FFB191]' : 'text-[#B54708]'}>
              {tok}
            </span>
          );
        }
        if (/^[=<>!+\-*/%]+$/.test(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#FFD18A]' : 'text-[#9E3F1A]'}>
              {tok}
            </span>
          );
        }
        if (/^[:(),\[\]{}]+$/.test(tok)) {
          return (
            <span key={i} className={dark ? 'text-[#B8C4D4]' : 'text-[#6B6259]'}>
              {tok}
            </span>
          );
        }
        return (
          <span key={i} className={dark ? 'text-[#E9EEF5]' : 'text-[#2B2623]'}>
            {tok}
          </span>
        );
      })}
      {commentPart && (
        <span className={dark ? 'text-[#9AA5B4] italic' : 'text-[#766D64] italic'}>
          {commentPart}
        </span>
      )}
      {tokens.length === 0 && !commentPart ? '\u200b' : null}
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
      className={`rounded-[18px] border-[1.5px] overflow-x-auto font-mono ${
        dark
          ? 'bg-[#192130] border-[#2C374C] text-[#E9EEF5]'
          : 'bg-[#FBF8F3] border-[#E2D7C6] text-[#2B2623]'
      }`}
      style={{ fontSize: `${fontSize}px` }}
    >
      <div className="p-4 flex gap-3 min-w-0">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className={`select-none text-right tabular-nums shrink-0 ${
              dark ? 'text-[#8C98A9]' : 'text-[#8A7F74]'
            }`}
          >
            {lines.map((_, idx) => (
              <div key={idx} className="leading-[23px]">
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
