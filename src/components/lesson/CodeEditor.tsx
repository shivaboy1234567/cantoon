import React, { useRef } from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { ExecutionModeBanner, renderHighlightedLine } from '../shared/Primitives.tsx';

interface CodeEditorProps {
  filename?: string;
  value: string;
  onChange: (val: string) => void;
  onRun: () => void;
  onReset?: () => void;
  errorLine?: number | null;
  fontSize?: number;
  tabSize?: 2 | 4;
  showLineNumbers?: boolean;
  darkWell?: boolean;
  isRunning?: boolean;
  showMobileToolbar?: boolean;
  runLabel?: string;
  mode?: 'preview' | 'sandbox';
  runtimeLabel?: string;
  describedById?: string;
}

const QUICK_KEYS = ['Tab', '=', '(', ')', '"', ':', '#', '_'];

export const CodeEditor: React.FC<CodeEditorProps> = ({
  filename = 'main.py',
  value,
  onChange,
  onRun,
  onReset,
  errorLine = null,
  fontSize = 14,
  tabSize = 4,
  showLineNumbers = true,
  darkWell = false,
  isRunning = false,
  showMobileToolbar = true,
  runLabel = 'Run & Check',
  mode = 'sandbox',
  runtimeLabel,
  describedById,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const lines = value.split('\n');
  const lineCount = Math.max(lines.length, 5);

  const syncScroll = () => {
    const ta = textareaRef.current;
    const hi = highlightRef.current;
    if (!ta || !hi) return;
    hi.scrollTop = ta.scrollTop;
    hi.scrollLeft = ta.scrollLeft;
  };

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    const textToInsert = snippet === 'Tab' ? ' '.repeat(tabSize) : snippet;
    if (!el) {
      onChange(value + textToInsert);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = value.slice(0, start) + textToInsert + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + textToInsert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      insertAtCursor('Tab');
    }
  };

  return (
    <div className="cantoon-card flex flex-col overflow-hidden">
      {/* Clean professional editor header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b-[1.5px] border-[#EAE1D3] bg-[#FBF8F3]">
        <span className="font-mono text-xs font-semibold text-[#5C554E] whitespace-nowrap truncate">
          {filename}
        </span>
        <ExecutionModeBanner mode={mode} runtimeLabel={runtimeLabel} />
      </div>

      {/* Crisp, highly readable editor body */}
      <div
        className={`relative flex min-h-[172px] ${
          darkWell ? 'bg-[#192130] text-[#E9EEF5]' : 'bg-white text-[#2B2623]'
        }`}
      >
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className={`select-none py-3.5 px-3 text-right font-mono tabular-nums border-r shrink-0 ${
              darkWell
                ? 'bg-[#131A27] border-[#2C374C] text-[#8C98A9]'
                : 'bg-[#FBF8F3] border-[#EAE1D3] text-[#8A7F74]'
            }`}
            style={{ fontSize: `${Math.max(13, fontSize - 1)}px`, lineHeight: '23px' }}
          >
            {Array.from({ length: lineCount }, (_, idx) => {
              const ln = idx + 1;
              const isErr = errorLine === ln;
              return (
                <div
                  key={ln}
                  className={
                    isErr
                      ? 'bg-[#FFF1E8] text-[#9E3F1A] font-semibold -mx-3 px-3'
                      : ''
                  }
                >
                  {ln}
                </div>
              );
            })}
          </div>
        )}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            ref={highlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 p-3.5 font-mono overflow-hidden"
            style={{ fontSize: `${Math.max(13, fontSize)}px`, lineHeight: '23px' }}
          >
            {lines.map((line, idx) =>
              renderHighlightedLine(
                line,
                idx,
                darkWell,
                errorLine === idx + 1,
                filename.toLowerCase().endsWith('.py'),
              ),
            )}
          </div>
          <textarea
            ref={textareaRef}
            aria-label={`Code editor for ${filename}`}
            aria-describedby={describedById}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            rows={lineCount}
            className={`relative z-10 w-full h-full min-w-0 p-3.5 font-mono resize-y border-0 bg-transparent text-transparent whitespace-pre overflow-x-auto focus:outline-none leading-[23px] ${
              darkWell
                ? 'caret-[#97C4FF] selection:bg-[#97C4FF]/30'
                : 'caret-[#2558E5] selection:bg-[#9ED0F7]/45'
            }`}
            style={{ fontSize: `${Math.max(13, fontSize)}px` }}
          />
        </div>
      </div>

      {/* Mobile quick-keys row */}
      {showMobileToolbar && (
        <div
          className="flex md:hidden items-center justify-between gap-1 px-2.5 py-2 border-t-[1.5px] border-[#EAE1D3] bg-[#FBF8F3]"
          role="toolbar"
          aria-label="Quick Python symbols"
        >
          {QUICK_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => insertAtCursor(key)}
              className="flex-1 min-w-[32px] h-[36px] px-1 rounded-[10px] border-[1.5px] border-b-[2px] border-[#E2D7C6] bg-white text-[#2B2623] font-mono text-xs font-semibold whitespace-nowrap hover:bg-[#ECF6FF] active:translate-y-px"
            >
              {key}
            </button>
          ))}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t-[1.5px] border-[#EAE1D3] bg-[#FFFDF9]">
        <div className="flex items-center gap-3">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-bold text-[#5C554E] hover:bg-[#F4EDE0] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <span className="hidden sm:inline text-xs font-semibold text-[#766D64] whitespace-nowrap">
            Ctrl/Cmd + Enter to run
          </span>
        </div>

        <button
          type="button"
          onClick={onRun}
          disabled={isRunning}
          className="cantoon-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-60 whitespace-nowrap min-h-[44px]"
        >
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          <span>{isRunning ? 'Checking…' : runLabel}</span>
        </button>
      </div>
    </div>
  );
};
