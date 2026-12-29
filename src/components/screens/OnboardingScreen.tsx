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
import { BrandMark, PipMascot, PipSpeechBubble, ProgressPill, ReadOnlyCodeBlock } from '../shared/Primitives.tsx';

const GOAL_OPTIONS: {
  id: GoalId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  tileBg: string;
  tileText: string;
}[] = [
  { id: 'scratch', label: 'Start from scratch', desc: 'Friendly fundamentals with Python Unit 1.', icon: Compass, tileBg: 'bg-[#EAF9F1]', tileText: 'text-[#176642]' },
  { id: 'web', label: 'Web Developer', desc: 'Build pages, UI interactions, and APIs.', icon: Globe, tileBg: 'bg-[#ECF6FF]', tileText: 'text-[#165482]' },
  { id: 'data', label: 'Data Explorer', desc: 'Explore tables, charts, and SQL queries.', icon: BarChart3, tileBg: 'bg-[#FFF8DC]', tileText: 'text-[#745000]' },
  { id: 'app', label: 'App Developer', desc: 'Create everyday tools and mobile flows.', icon: Smartphone, tileBg: 'bg-[#F4EDE0]', tileText: 'text-[#5C554E]' },
  { id: 'systems', label: 'Game / Systems', desc: 'Understand speed, loops, and logic.', icon: Cpu, tileBg: 'bg-[#FFF1E8]', tileText: 'text-[#9E3F1A]' },
];

const EXP_OPTIONS: { id: ExperiencePrior; label: string; desc: string }[] = [
  { id: 'brand-new', label: 'Brand new', desc: 'Never written a line of code before.' },
  { id: 'basics', label: 'Know a few basics', desc: 'Seen variables, print(), or simple loops.' },
  { id: 'small-things', label: 'Built small things', desc: 'Written scripts or tiny exercises before.' },
  { id: 'other-lang', label: 'Know another language', desc: 'Want a crisp, quick Python warm-up.' },
];

const DAILY_OPTIONS: (5 | 10 | 15 | 20)[] = [5, 10, 15, 20];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, setRoute } = useLearner();
  const [step, setStep] = useState(0);
  const [hookChoice, setHookChoice] = useState<string | null>(null);
  const [goal, setGoal] = useState<GoalId>('scratch');
  const [experience, setExperience] = useState<ExperiencePrior>('brand-new');
  const [dailyGoal, setDailyGoal] = useState<5 | 10 | 15 | 20>(10);

  const selectedHookOption = ONBOARDING_HOOK_STEP.options?.find((o) => o.id === hookChoice);
  const hookCorrect = selectedHookOption?.id === ONBOARDING_HOOK_STEP.correctOptionId;
  const progressPct = ((step + 1) / 5) * 100;

  const recommendedReason =
    goal === 'data'
      ? 'Python is a clear, approachable starting point for data scripts before moving on to SQL.'
      : goal === 'web'
        ? 'Starting with Python Unit 1 builds core logic fast, then Web Foundations follows right after.'
        : goal === 'systems'
          ? 'Core variables, conditions, and loops transfer cleanly to C, Go, and Rust later.'
          : 'Python Beginner covers 8 core concepts with short Write and Debug exercises from day one.';

  const handleFinish = () => {
    completeOnboarding({
      goal,
      experience,
      dailyGoal,
      activeTrackId: 'python-beginner',
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Warm minimal top bar */}
      <header className="h-[68px] px-4 sm:px-8 flex items-center justify-between gap-4 border-b-[1.5px] border-[#EAE1D3] bg-[#FFFDF9] sticky top-0 z-20">
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandMark size={32} />
          <span className="font-display text-[19px] font-semibold text-[#2B2623] whitespace-nowrap">
            Cantoon
          </span>
        </div>

        <div className="flex-1 max-w-[260px]">
          <ProgressPill
            percent={progressPct}
            tone="mint"
            label={`Onboarding step ${step + 1} of 5`}
            size="sm"
          />
        </div>

        <button
          type="button"
          onClick={handleFinish}
          className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] whitespace-nowrap px-3 py-2 rounded-[12px] hover:bg-[#F4EDE0]"
        >
          Skip setup
        </button>
      </header>

      {/* Main welcoming stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[590px] animate-cantoon-pop" key={step}>
          {step === 0 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-4 justify-center sm:justify-start">
                <PipMascot
                  mood={hookChoice ? (hookCorrect ? 'celebrate' : 'encourage') : 'wave'}
                  size={88}
                  ring
                />
                <PipSpeechBubble
                  direction="left"
                  tone={hookChoice ? (hookCorrect ? 'leaf' : 'peach') : 'sky'}
                  className="max-w-[420px] text-center sm:text-left"
                >
                  <p className="font-display text-[16px] font-semibold">
                    {hookChoice
                      ? hookCorrect
                        ? 'Nice read — you got it right away.'
                        : 'Good try — peek at why below.'
                      : 'Hi, I am Pip. Want to try one tiny Python puzzle?'}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold opacity-85">
                    {hookChoice ? 'Ready to personalize your path?' : 'No sign-up wall. Takes about 30 seconds.'}
                  </p>
                </PipSpeechBubble>
              </div>

              <div className="cantoon-card p-6 sm:p-8 space-y-5">
                <div>
                  <h1 className="font-display text-[26px] sm:text-[30px] font-semibold leading-[1.18] text-[#2B2623]" style={{ textWrap: 'balance' }}>
                    Learn a concept, use it immediately.
                  </h1>
                  <p className="mt-2 text-[15px] font-semibold text-[#5C554E] leading-relaxed">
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
                        className={`px-4 py-3.5 rounded-[16px] border-[1.5px] border-b-[3px] text-left font-mono text-base font-semibold transition-all min-h-[54px] flex items-center justify-between active:translate-y-[1px] ${
                          selected
                            ? isCorrect
                              ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                              : 'bg-[#FFF1E8] border-[#F2B696] border-b-[#E09973] text-[#9E3F1A]'
                            : 'bg-white border-[#E2D7C6] border-b-[#D1C2AC] text-[#2B2623] hover:bg-[#ECF6FF] hover:border-[#9ED0F7]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-[#1F7A52] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedHookOption && (
                  <div
                    className={`rounded-[16px] border-[1.5px] p-4 text-sm leading-relaxed animate-cantoon-pop ${
                      hookCorrect
                        ? 'bg-[#EAF9F1] border-[#8CD9B2] text-[#176642]'
                        : 'bg-[#FFF1E8] border-[#F2B696] text-[#9E3F1A]'
                    }`}
                  >
                    <p className="font-display text-base font-semibold">
                      {hookCorrect ? 'Exactly right.' : 'Close — here is why:'}
                    </p>
                    <p className="mt-1 font-semibold">{selectedHookOption.feedback}</p>
                  </div>
                )}

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm min-h-[48px]"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <PipMascot mood="think" size={76} ring />
                <PipSpeechBubble direction="left" tone="white" className="flex-1">
                  <p className="font-display text-lg font-semibold text-[#2B2623]">
                    What do you want to make or learn?
                  </p>
                </PipSpeechBubble>
              </div>

              <div className="cantoon-card p-5 sm:p-7 space-y-4">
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
                        className={`w-full flex items-center justify-between gap-3 p-4 rounded-[18px] border-[1.5px] border-b-[3px] text-left transition-all min-h-[62px] active:translate-y-[1px] ${
                          active
                            ? 'bg-[#ECF6FF] border-[#9ED0F7] border-b-[#78BCEF]'
                            : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD] hover:bg-[#FCF7EE]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 ${opt.tileBg} ${opt.tileText}`}>
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[15px] font-extrabold text-[#2B2623]">{opt.label}</div>
                            <div className="text-xs font-semibold text-[#766D64]">{opt.desc}</div>
                          </div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-[#165482] shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="cantoon-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 text-sm min-h-[46px]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm min-h-[48px]"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <PipMascot mood="encourage" size={76} ring />
                <PipSpeechBubble direction="left" tone="white" className="flex-1">
                  <p className="font-display text-lg font-semibold text-[#2B2623]">
                    How comfortable are you with code?
                  </p>
                  <p className="text-xs font-semibold text-[#766D64] mt-0.5">
                    Strictly a starting suggestion — nothing gets locked away.
                  </p>
                </PipSpeechBubble>
              </div>

              <div className="cantoon-card p-5 sm:p-7 space-y-4">
                <div className="space-y-2.5">
                  {EXP_OPTIONS.map((opt) => {
                    const active = experience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExperience(opt.id)}
                        aria-pressed={active}
                        className={`w-full flex items-center justify-between gap-3 p-4 rounded-[18px] border-[1.5px] border-b-[3px] text-left transition-all min-h-[60px] active:translate-y-[1px] ${
                          active
                            ? 'bg-[#ECF6FF] border-[#9ED0F7] border-b-[#78BCEF]'
                            : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD] hover:bg-[#FCF7EE]'
                        }`}
                      >
                        <div>
                          <div className="text-[15px] font-extrabold text-[#2B2623]">{opt.label}</div>
                          <div className="text-xs font-semibold text-[#766D64]">{opt.desc}</div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-[#165482] shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="cantoon-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 text-sm min-h-[46px]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm min-h-[48px]"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <PipMascot mood="code" size={80} ring />
                <PipSpeechBubble direction="left" tone="sky" className="flex-1">
                  <p className="font-display text-lg font-semibold">
                    Want to verify your starting spot?
                  </p>
                  <p className="text-xs font-semibold opacity-85 mt-0.5">
                    4 short items (~3 min) including one real Write step.
                  </p>
                </PipSpeechBubble>
              </div>

              <div className="cantoon-card p-6 sm:p-7 space-y-5">
                <div className="rounded-[20px] bg-[#ECF6FF] border-[1.5px] border-b-[3px] border-[#9ED0F7] border-b-[#78BCEF] p-5 space-y-3">
                  <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#165482]">
                    <Sparkles className="w-5 h-5 text-[#165482]" aria-hidden="true" />
                    <span>Optional placement check</span>
                  </div>
                  <p className="text-sm font-semibold text-[#3C5870] leading-relaxed">
                    Passing grants Practising credit for Unit 1 basics. Prefer starting from the beginning? Lesson 1 takes about 5 minutes.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      completeOnboarding({
                        goal,
                        experience,
                        dailyGoal,
                        activeTrackId: 'python-beginner',
                        skipAuthPrompt: true,
                      });
                      setRoute({ view: 'placement', purpose: 'onboarding', unitId: 'py-unit-1', returnTab: 'home' });
                    }}
                    className="cantoon-btn-butter px-5 py-2.5 text-sm min-h-[44px]"
                  >
                    Take 3-minute placement check
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="cantoon-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 text-sm min-h-[46px]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="cantoon-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm min-h-[48px]"
                  >
                    <span>Start at Lesson 1</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <PipMascot mood="celebrate" size={82} ring />
                <PipSpeechBubble direction="left" tone="sun" className="flex-1">
                  <p className="font-display text-lg font-semibold">
                    Pick a comfortable daily goal
                  </p>
                  <p className="text-xs font-semibold opacity-85 mt-0.5">
                    We count active practice minutes — mid-day changes apply tomorrow.
                  </p>
                </PipSpeechBubble>
              </div>

              <div className="cantoon-card p-6 sm:p-7 space-y-5">
                <div className="grid grid-cols-4 gap-2.5">
                  {DAILY_OPTIONS.map((min) => {
                    const active = dailyGoal === min;
                    return (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setDailyGoal(min)}
                        aria-pressed={active}
                        className={`flex flex-col items-center justify-center py-4 rounded-[18px] border-[1.5px] border-b-[3px] font-extrabold transition-all min-h-[76px] active:translate-y-[1px] ${
                          active
                            ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                            : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD] text-[#2B2623] hover:bg-[#FCF7EE]'
                        }`}
                      >
                        <span className="font-display text-2xl font-semibold tabular-nums">{min}</span>
                        <span className="text-[11px] font-bold opacity-80">min/day</span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-[18px] bg-[#FCF7EE] border-[1.5px] border-[#EAE1D3] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#165482]">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    <span>Recommended starting track</span>
                  </div>
                  <div className="font-display text-lg font-semibold text-[#2B2623]">
                    Python Beginner · Unit 1
                  </div>
                  <p className="text-sm font-semibold text-[#5C554E] leading-relaxed">{recommendedReason}</p>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="cantoon-btn-soft inline-flex items-center gap-1.5 px-4 py-2.5 text-sm min-h-[46px]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="cantoon-btn-mint inline-flex items-center gap-2 px-7 py-3 text-sm min-h-[48px]"
                  >
                    <span>Start learning</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
