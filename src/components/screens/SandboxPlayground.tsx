import React, { useEffect, useState } from 'react';
import { Terminal } from 'lucide-react';
import { fetchAvailableRuntimes, sandboxExecutionAdapter } from '../../engine/executionAdapter.ts';
import type { ExecutionResult, RuntimeInfo, SupportedLanguage } from '../../types/cantoon.ts';
import { CodeEditor } from '../lesson/CodeEditor.tsx';
import { OutputPanel } from '../lesson/LessonPanels.tsx';

const STARTER_BY_LANG: Record<SupportedLanguage, { filename: string; code: string; stdin: string }> = {
  python: {
    filename: 'main.py',
    stdin: '7',
    code: 'raw = input()\nnum = int(raw)\nprint(f"Double of {num} is {num * 2}")\n',
  },
  javascript: {
    filename: 'main.js',
    stdin: '7',
    code: 'const raw = input();\nconst num = Number(raw);\nconsole.log(`Double of ${num} is ${num * 2}`);\n',
  },
  c: {
    filename: 'main.c',
    stdin: '7',
    code: '#include <stdio.h>\n\nint main(void) {\n    int num = 0;\n    if (scanf("%d", &num) == 1) {\n        printf("Double of %d is %d\\n", num, num * 2);\n    }\n    return 0;\n}\n',
  },
  cpp: {
    filename: 'main.cpp',
    stdin: '7',
    code: '#include <iostream>\n\nint main() {\n    int num = 0;\n    if (std::cin >> num) {\n        std::cout << "Double of " << num << " is " << (num * 2) << "\\n";\n    }\n    return 0;\n}\n',
  },
  java: {
    filename: 'Main.java',
    stdin: '7',
    code: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java");\n    }\n}\n',
  },
  go: {
    filename: 'main.go',
    stdin: '',
    code: 'package main\nimport "fmt"\nfunc main() { fmt.Println("Hello from Go") }\n',
  },
  rust: {
    filename: 'main.rs',
    stdin: '',
    code: 'fn main() {\n    println!("Hello from Rust");\n}\n',
  },
};

export const SandboxPlayground: React.FC<{
  fontSize: number;
  tabSize: 2 | 4;
  showLineNumbers: boolean;
  darkWell: boolean;
}> = ({ fontSize, tabSize, showLineNumbers, darkWell }) => {
  const [runtimes, setRuntimes] = useState<RuntimeInfo[]>([]);
  const [language, setLanguage] = useState<SupportedLanguage>('python');
  const [codeMap, setCodeMap] = useState<Record<SupportedLanguage, string>>(() =>
    Object.fromEntries(
      (Object.keys(STARTER_BY_LANG) as SupportedLanguage[]).map((k) => [k, STARTER_BY_LANG[k].code]),
    ) as Record<SupportedLanguage, string>,
  );
  const [stdin, setStdin] = useState(STARTER_BY_LANG.python.stdin);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAvailableRuntimes().then((list) => {
      if (!cancelled) setRuntimes(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeRt = runtimes.find((r) => r.language === language);
  const isAvailable = activeRt ? activeRt.status !== 'unavailable' : language === 'python';

  const handleSelectLanguage = (next: SupportedLanguage) => {
    setLanguage(next);
    setStdin(STARTER_BY_LANG[next].stdin);
    setResult(null);
  };

  const handleRun = async () => {
    setRunning(true);
    const res = await sandboxExecutionAdapter.run(language, codeMap[language], undefined, stdin);
    setResult(res);
    setRunning(false);
  };

  const displayLanguages = runtimes.length > 0
    ? runtimes
    : (['python', 'javascript', 'c', 'cpp'] as SupportedLanguage[]).map((lang) => ({
        language: lang,
        label: lang === 'cpp' ? 'C++' : lang.toUpperCase(),
        status: 'live-local' as const,
        version: '',
        extension: STARTER_BY_LANG[lang].filename.split('.')[1] ?? lang,
      }));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#2B2623] flex items-center gap-2">
            <Terminal className="w-5 h-5 text-[#165482]" aria-hidden="true" />
            <span>Multi-language sandbox</span>
          </h2>
          <p className="text-sm font-semibold text-[#5C554E] mt-1">
            Run real code across every language installed on this server.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose language">
          {displayLanguages.map((rt) => {
            const active = rt.language === language;
            const live = rt.status !== 'unavailable';
            return (
              <button
                key={rt.language}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={!live}
                onClick={() => handleSelectLanguage(rt.language)}
                title={live ? rt.version : `${rt.label} requires CODE_RUNNER_URL`}
                className={`px-3 py-1.5 rounded-[12px] border-[1.5px] border-b-[2px] text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#2558E5] border-[#1A42B5] border-b-[#13328A] text-white'
                    : live
                      ? 'bg-white border-[#E2D7C6] border-b-[#CFC0A9] text-[#2B2623] hover:bg-[#ECF6FF]'
                      : 'bg-[#F4EDE0] border-[#E2D7C6] text-[#9A8F82] cursor-not-allowed'
                }`}
              >
                {rt.label}
                {!live ? ' · Off' : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-4 items-start">
        <CodeEditor
          filename={STARTER_BY_LANG[language].filename}
          value={codeMap[language]}
          onChange={(val) => setCodeMap((prev) => ({ ...prev, [language]: val }))}
          onRun={() => void handleRun()}
          onReset={() => {
            setCodeMap((prev) => ({ ...prev, [language]: STARTER_BY_LANG[language].code }));
            setResult(null);
          }}
          runLabel={isAvailable ? `Run ${activeRt?.label ?? language}` : 'Unavailable'}
          errorLine={result?.kind === 'syntax-error' ? result.line : null}
          fontSize={fontSize}
          tabSize={tabSize}
          showLineNumbers={showLineNumbers}
          darkWell={darkWell}
          isRunning={running}
          mode={result?.mode === 'preview' ? 'preview' : 'sandbox'}
          runtimeLabel={activeRt?.status !== 'unavailable' ? activeRt?.version : undefined}
        />

        <div className="space-y-3">
          <div className="cantoon-card p-3.5 space-y-2">
            <label htmlFor="sandbox-stdin" className="block text-xs font-extrabold text-[#2B2623]">
              Program input (stdin)
            </label>
            <textarea
              id="sandbox-stdin"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              rows={3}
              placeholder="One line per input() call"
              className="w-full rounded-[12px] border-[1.5px] border-[#EAE1D3] bg-[#FFFDF9] px-3 py-2 font-mono text-xs text-[#2B2623] focus:outline-none focus:border-[#2558E5]"
            />
          </div>
          <OutputPanel result={result} isRunning={running} />
          {result?.kind === 'syntax-error' && (
            <div className="rounded-[16px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] p-3 text-xs font-semibold text-[#9E3F1A] space-y-1">
              <div className="font-bold">Line {result.line}</div>
              <div>{result.plainMessage}</div>
            </div>
          )}
          {result?.kind === 'timeout' || result?.kind === 'system-error' ? (
            <div className="rounded-[16px] bg-[#F4EDE0] border-[1.5px] border-[#E2D7C6] p-3 text-xs font-semibold text-[#5C554E]">
              {result.message}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};
