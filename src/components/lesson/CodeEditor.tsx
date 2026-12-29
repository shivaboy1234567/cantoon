import React, { useRef } from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { ExecutionModeBanner } from '../shared/Primitives.tsx';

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
  mode = 'preview',
  describedById,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lines = value.split('\n');
  const lineCount = Math.max(lines.length, 5);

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
    <div className="flex flex-col rounded-[20px] border border-[#E6EAF0] bg-white overflow-hidden shadow-[0_1px_2px_rgba(23,32,51,0.04)]">
      {/* Editor Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E6EAF0] bg-[#F8FAFC]">
        <span className="font-mono text-xs font-semibold text-[#475467] whitespace-nowrap truncate">
          {filename}
        </span>
        <ExecutionModeBanner mode={mode} />
      </div>

      {/* Editor Body */}
      <div
        className={`relative flex min-h-[168px] ${
          darkWell ? 'bg-[#101828] text-[#E6EAF0]' : 'bg-white text-[#172033]'
        }`}
      >
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className={`select-none py-3.5 px-3 text-right font-mono tabular-nums border-r shrink-0 ${
              darkWell
                ? 'bg-[#0C1220] border-[#1E293B] text-[#98A2B3]'
                : 'bg-[#F8FAFC] border-[#E6EAF0] text-[#5E687D]'
            }`}
            style={{ fontSize: `${Math.max(13, fontSize - 1)}px`, lineHeight: '22px' }}
          >
            {Array.from({ length: lineCount }, (_, idx) => {
              const ln = idx + 1;
              const isErr = errorLine === ln;
              return (
                <div
                  key={ln}
                  className={
                    isErr
                      ? 'bg-[#FEF3F2] text-[#B42318] font-semibold -mx-3 px-3'
                      : ''
                  }
                >
                  {ln}
                </div>
              );
            })}
          </div>
        )}
        <textarea
          ref={textareaRef}
          aria-label={`Code editor for ${filename}`}
          aria-describedby={describedById}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={lineCount}
          className={`flex-1 w-full min-w-0 p-3.5 font-mono resize-y border-0 bg-transparent focus:outline-none leading-[22px] ${
            darkWell ? 'text-[#E6EAF0] caret-[#93B4FF]' : 'text-[#172033] caret-[#2558E5]'
          }`}
          style={{ fontSize: `${Math.max(13, fontSize)}px` }}
        />
      </div>

      {/* Mobile quick-keys row */}
      {showMobileToolbar && (
        <div
          className="flex md:hidden items-center justify-between gap-1 px-2.5 py-2 border-t border-[#E6EAF0] bg-[#F8FAFC]"
          role="toolbar"
          aria-label="Quick Python symbols"
        >
          {QUICK_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => insertAtCursor(key)}
              className="flex-1 min-w-[32px] h-[36px] px-1 rounded-[10px] border border-[#E6EAF0] bg-white text-[#172033] font-mono text-xs font-semibold whitespace-nowrap hover:bg-[#EAF0FF] active:translate-y-px"
            >
              {key}
            </button>
          ))}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-[#E6EAF0] bg-white">
        <div className="flex items-center gap-3">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-semibold text-[#475467] hover:bg-[#F3F6FA] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <span className="hidden sm:inline text-xs text-[#667085] whitespace-nowrap">
            Ctrl/Cmd + Enter to run
          </span>
        </div>

        <button
          type="button"
          onClick={onRun}
          disabled={isRunning}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] active:bg-[#173BA3] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px]"
        >
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          <span>{isRunning ? 'Checking…' : runLabel}</span>
        </button>
      </div>
    </div>
  );
};
