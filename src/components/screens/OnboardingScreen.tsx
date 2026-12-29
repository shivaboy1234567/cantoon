import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Globe,
  BarChart3,
  Smartphone,
  Cpu,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { ONBOARDING_HOOK_STEP } from '../../data/curriculum.ts';
import type { ExperiencePrior, GoalId } from '../../types/cantoon.ts';
import { BrandMark, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';

const GOAL_OPTIONS: { id: GoalId; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'scratch', label: 'Start from scratch', desc: 'Calm fundamentals with Python Unit 1.', icon: Compass },
  { id: 'web', label: 'Web Developer', desc: 'Build pages, UI interactions, and APIs.', icon: Globe },
  { id: 'data', label: 'Data Explorer', desc: 'Analyze tables, charts, and SQL queries.', icon: BarChart3 },
  { id: 'app', label: 'App Developer', desc: 'Create everyday tools and mobile flows.', icon: Smartphone },
  { id: 'systems', label: 'Game / Systems', desc: 'Understand memory, speed, and logic.', icon: Cpu },
];

const EXP_OPTIONS: { id: ExperiencePrior; label: string; desc: string }[] = [
  { id: 'brand-new', label: 'Brand new', desc: 'Never written a line of code before.' },
  { id: 'basics', label: 'Know a few basics', desc: 'Seen variables, print(), or simple loops.' },
  { id: 'small-things', label: 'Built small things', desc: 'Written scripts or tiny exercises before.' },
  { id: 'other-lang', label: 'Comfortable in another language', desc: 'Want a fast refresher in Python syntax.' },
];

const DAILY_OPTIONS: (5 | 10 | 15 | 20)[] = [5, 10, 15, 20];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, setRoute } = useLearner();
  const [step, setStep] = useState(0); // 0..4
  const [hookChoice, setHookChoice] = useState<string | null>(null);
  const [goal, setGoal] = useState<GoalId>('scratch');
  const [experience, setExperience] = useState<ExperiencePrior>('brand-new');
  const [dailyGoal, setDailyGoal] = useState<5 | 10 | 15 | 20>(10);

  const selectedHookOption = ONBOARDING_HOOK_STEP.options?.find((o) => o.id === hookChoice);
  const progressPct = ((step + 1) / 5) * 100;

  const recommendedReason =
    goal === 'data'
      ? 'Python is the clearest starting point for data scripts before moving to SQL.'
      : goal === 'web'
        ? 'Starting with Python Unit 1 builds core logic fast, then Web Foundations follows right after.'
        : goal === 'systems'
          ? 'Core variables, conditions, and loops transfer directly to C, Go, and Rust later.'
          : 'Python Beginner covers 8 core concepts with short Write and Debug steps from day one.';

  const handleFinish = () => {
    completeOnboarding({
      goal,
      experience,
      dailyGoal,
      activeTrackId: 'python-beginner',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Minimal focused top bar */}
      <header className="h-16 px-4 sm:px-8 flex items-center justify-between gap-4 border-b border-[#E6EAF0] bg-white">
        <div className="flex items-center gap-2.5">
          <BrandMark size={24} />
          <span className="text-[17px] font-bold tracking-[-0.02em] text-[#172033]">
            Cantoon
          </span>
        </div>

        <div className="flex-1 max-w-[220px] h-2 rounded-full bg-[#E6EAF0] overflow-hidden" aria-label={`Onboarding step ${step + 1} of 5`}>
          <div
            className="h-full bg-[#2558E5] rounded-full transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <button
          type="button"
          onClick={handleFinish}
          className="text-xs font-semibold text-[#475467] hover:text-[#172033] whitespace-nowrap px-2 py-1"
        >
          Skip setup
        </button>
      </header>

      {/* Main centered column */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[560px]">
          {step === 0 && (
            <div className="cantoon-card p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#2558E5]">Try first · 30 seconds</p>
                <h1 className="mt-2 text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.2] text-[#172033]" style={{ textWrap: 'balance' }}>
                  Learn a concept, use it immediately.
                </h1>
                <p className="mt-2 text-[15px] text-[#475467] leading-relaxed">
                  {ONBOARDING_HOOK_STEP.prompt}
                </p>
              </div>

              <ReadOnlyCodeBlock code={ONBOARDING_HOOK_STEP.readOnlySnippet ?? ''} />

              <div className="grid grid-cols-2 gap-3">
                {ONBOARDING_HOOK_STEP.options?.map((opt) => {
                  const selected = hookChoice === opt.id;
                  const isCorrect = opt.id === ONBOARDING_HOOK_STEP.correctOptionId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setHookChoice(opt.id)}
                      className={`px-4 py-3.5 rounded-[12px] border text-left font-mono text-base font-semibold transition-colors min-h-[52px] flex items-center justify-between ${
                        selected
                          ? isCorrect
                            ? 'bg-[#E8F9F1] border-[#146C4B] text-[#115E42]'
                            : 'bg-[#FFF1EE] border-[#A6361F] text-[#A6361F]'
                          : 'bg-white border-[#E6EAF0] text-[#172033] hover:border-[#2558E5] hover:bg-[#EAF0FF]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-[#146C4B] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedHookOption && (
                <div
                  className={`rounded-[14px] p-4 text-sm leading-relaxed ${
                    selectedHookOption.id === ONBOARDING_HOOK_STEP.correctOptionId
                      ? 'bg-[#E8F9F1] text-[#115E42]'
                      : 'bg-[#FFF1EE] text-[#A6361F]'
                  }`}
                >
                  <p className="font-semibold">
                    {selectedHookOption.id === ONBOARDING_HOOK_STEP.correctOptionId
                      ? 'Exactly right.'
                      : 'Close — here is why:'}
                  </p>
                  <p className="mt-1">{selectedHookOption.feedback}</p>
                </div>
              )}

              <div className="flex items-center justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="cantoon-card p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#667085]">Step 2 of 5</p>
                <h1 className="mt-1 text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
                  What do you want to make or learn?
                </h1>
              </div>

              <div className="space-y-2.5">
                {GOAL_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = goal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGoal(opt.id)}
                      aria-pressed={active}
                      className={`w-full flex items-center justify-between gap-3 p-4 rounded-[14px] border text-left transition-colors min-h-[60px] ${
                        active
                          ? 'bg-[#EAF0FF] border-[#2558E5] ring-1 ring-[#2558E5]'
                          : 'bg-white border-[#E6EAF0] hover:border-[#8491A6]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${active ? 'bg-white text-[#1D49C4]' : 'bg-[#F3F6FA] text-[#475467]'}`}>
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#172033]">{opt.label}</div>
                          <div className="text-xs text-[#667085]">{opt.desc}</div>
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-[#2558E5] shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] text-sm font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[44px]"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="cantoon-card p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#667085]">Step 3 of 5</p>
                <h1 className="mt-1 text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
                  How comfortable are you with code?
                </h1>
                <p className="mt-1.5 text-sm text-[#475467]">
                  Used strictly as a calm starting suggestion — never locks content away permanently.
                </p>
              </div>

              <div className="space-y-2.5">
                {EXP_OPTIONS.map((opt) => {
                  const active = experience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExperience(opt.id)}
                      aria-pressed={active}
                      className={`w-full flex items-center justify-between gap-3 p-4 rounded-[14px] border text-left transition-colors min-h-[60px] ${
                        active
                          ? 'bg-[#EAF0FF] border-[#2558E5] ring-1 ring-[#2558E5]'
                          : 'bg-white border-[#E6EAF0] hover:border-[#8491A6]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#172033]">{opt.label}</div>
                        <div className="text-xs text-[#667085]">{opt.desc}</div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-[#2558E5] shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] text-sm font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[44px]"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="cantoon-card p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#667085]">Step 4 of 5 · Optional</p>
                <h1 className="mt-1 text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
                  Want to verify your starting spot?
                </h1>
                <p className="mt-1.5 text-sm text-[#475467]">
                  A short 4-item check including one Write step can mark Python Unit 1 basics as Practising right away.
                </p>
              </div>

              <div className="rounded-[16px] bg-[#2558E5] text-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Optional placement check (~3 min)</span>
                </div>
                <p className="text-sm text-[#EAF0FF] leading-relaxed">
                  Passing grants Practising credit (never silent skipping). If you prefer starting fresh, Lesson 1 takes about 5 minutes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    completeOnboarding({
                      goal,
                      experience,
                      dailyGoal,
                      activeTrackId: 'python-beginner',
                    });
                    setRoute({ view: 'placement', purpose: 'onboarding', unitId: 'py-unit-1', returnTab: 'home' });
                  }}
                  className="px-5 py-2.5 rounded-[12px] bg-white text-[#1D49C4] hover:bg-[#EAF0FF] text-sm font-semibold transition-colors min-h-[44px]"
                >
                  Take 3-minute placement check
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] text-sm font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] border border-[#8491A6] bg-white hover:bg-[#F3F6FA] text-[#172033] text-sm font-semibold min-h-[44px]"
                >
                  <span>Start at Lesson 1 instead</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="cantoon-card p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#667085]">Step 5 of 5</p>
                <h1 className="mt-1 text-[26px] font-bold tracking-[-0.015em] text-[#172033]">
                  Pick a calm daily goal
                </h1>
                <p className="mt-1.5 text-sm text-[#475467]">
                  Cantoon tracks active practice minutes rather than XP farming. Changes mid-day apply tomorrow.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {DAILY_OPTIONS.map((min) => {
                  const active = dailyGoal === min;
                  return (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setDailyGoal(min)}
                      aria-pressed={active}
                      className={`flex flex-col items-center justify-center py-3.5 rounded-[12px] border font-semibold transition-colors min-h-[60px] ${
                        active
                          ? 'bg-[#EAF0FF] border-[#2558E5] text-[#1D49C4] ring-1 ring-[#2558E5]'
                          : 'bg-white border-[#E6EAF0] text-[#172033] hover:border-[#8491A6]'
                      }`}
                    >
                      <span className="text-lg tabular-nums">{min}</span>
                      <span className="text-[11px] font-medium text-[#667085]">min/day</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[16px] bg-[#F3F6FA] border border-[#E6EAF0] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D49C4]">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Recommended starting track</span>
                </div>
                <div className="text-base font-bold text-[#172033]">
                  Python Beginner · Unit 1
                </div>
                <p className="text-sm text-[#475467] leading-relaxed">{recommendedReason}</p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] text-sm font-semibold text-[#475467] hover:bg-[#F3F6FA] min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[44px]"
                >
                  <span>Start learning</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
