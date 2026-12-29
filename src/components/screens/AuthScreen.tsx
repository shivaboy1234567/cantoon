import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Gamepad2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { formatAuthError } from '../../lib/firebase.ts';
import type { NavTab } from '../../types/cantoon.ts';
import { BrandMark, PipMascot, PipSpeechBubble } from '../shared/Primitives.tsx';

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthScreen: React.FC<{
  returnTab: NavTab;
  initialMode?: 'signin' | 'signup';
}> = ({ returnTab, initialMode = 'signup' }) => {
  const { setRoute, signInEmail, signUpEmail, sendPasswordReset, user } = useLearner();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        setRoute({ view: 'app', tab: returnTab });
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [user, returnTab, setRoute]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setResetSent(false);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendPasswordReset(trimmedEmail);
        setResetSent(true);
      } catch (err) {
        setError(formatAuthError(err).message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please enter a short name so Pip knows what to call you.');
      return;
    }

    if (password.length < 6) {
      setError('Please enter a password with at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpEmail(name, trimmedEmail, password);
        setSuccessMsg('Account created! Taking you to your workspace…');
      } else {
        await signInEmail(trimmedEmail, password);
        setSuccessMsg('Welcome back! Loading your progress…');
      }
    } catch (err) {
      setError(formatAuthError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const bubbleCopy = successMsg
    ? successMsg
    : mode === 'signup'
      ? 'Setup complete! Save your plan with a cozy Cantoon account.'
      : mode === 'signin'
        ? 'Welcome back! Ready to jump right back into Python?'
        : 'No worries — we will email you a link to reset your password.';

  const bubbleTone = successMsg ? 'leaf' : mode === 'signup' ? 'sky' : mode === 'signin' ? 'sun' : 'peach';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Minimal Warm Header */}
      <header className="h-[68px] px-4 sm:px-8 flex items-center justify-between gap-4 border-b-[1.5px] border-[#EAE1D3] bg-[#FFFDF9] sticky top-0 z-20">
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandMark size={32} />
          <span className="font-display text-[19px] font-semibold text-[#2B2623] whitespace-nowrap">
            Cantoon
          </span>
        </div>

        <button
          type="button"
          onClick={() => setRoute({ view: 'app', tab: returnTab })}
          className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] whitespace-nowrap"
        >
          Skip for now
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-8 lg:gap-12 items-center">
          {/* Left: Friendly Welcome Stage */}
          <div className="space-y-6 text-center lg:text-left">
            <div className="flex flex-col sm:flex-row lg:flex-col items-center lg:items-start gap-4">
              <PipMascot
                mood={successMsg ? 'celebrate' : mode === 'reset' ? 'think' : 'wave'}
                size={96}
                ring
                className={successMsg ? 'animate-cantoon-wiggle' : 'animate-cantoon-float'}
              />
              <PipSpeechBubble direction="left" tone={bubbleTone} className="max-w-[380px]">
                <p className="text-sm font-bold leading-snug">{bubbleCopy}</p>
              </PipSpeechBubble>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-[30px] sm:text-[38px] font-semibold leading-tight text-[#2B2623]">
                {mode === 'signup'
                  ? 'Keep your coding journey safe.'
                  : mode === 'signin'
                    ? 'Sign in to Cantoon.'
                    : 'Reset your password.'}
              </h1>
              <p className="text-[15px] font-semibold text-[#5C554E] leading-relaxed max-w-[44ch] mx-auto lg:mx-0">
                One custom Cantoon account saves your Unit 1 lessons, all 8 concept mini-games, daily goal, and skill map.
              </p>
            </div>

            <div className="hidden sm:grid grid-cols-3 gap-3 max-w-[460px] mx-auto lg:mx-0">
              <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] p-3 text-left">
                <ShieldCheck className="w-4 h-4 text-[#176642]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#176642]">Cloud synced</div>
              </div>
              <div className="rounded-[18px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] p-3 text-left">
                <Gamepad2 className="w-4 h-4 text-[#165482]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#165482]">8 mini-games</div>
              </div>
              <div className="rounded-[18px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] p-3 text-left">
                <Sparkles className="w-4 h-4 text-[#745000]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#745000]">Private &amp; calm</div>
              </div>
            </div>
          </div>

          {/* Right: Custom Cantoon Auth Card */}
          <section className="cantoon-card p-6 sm:p-7 space-y-5 w-full">
            {mode !== 'reset' ? (
              <div
                className="grid grid-cols-2 p-1 rounded-[16px] bg-[#F4EDE0] border-[1.5px] border-[#EAE1D3] gap-1"
                role="tablist"
                aria-label="Account mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`py-2.5 rounded-[12px] text-xs font-extrabold transition-all min-h-[40px] ${
                    mode === 'signup'
                      ? 'bg-white text-[#2B2623] border border-[#EAE1D3] shadow-[0_1px_4px_rgba(43,38,35,0.06)]'
                      : 'text-[#766D64] hover:text-[#2B2623]'
                  }`}
                >
                  Create account
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  onClick={() => switchMode('signin')}
                  className={`py-2.5 rounded-[12px] text-xs font-extrabold transition-all min-h-[40px] ${
                    mode === 'signin'
                      ? 'bg-white text-[#2B2623] border border-[#EAE1D3] shadow-[0_1px_4px_rgba(43,38,35,0.06)]'
                      : 'text-[#766D64] hover:text-[#2B2623]'
                  }`}
                >
                  Sign in
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2558E5] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to sign in</span>
              </button>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-extrabold text-[#2B2623]">
                    Your name
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="w-4 h-4 text-[#8A7F74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Maya"
                      disabled={submitting || Boolean(successMsg)}
                      className="w-full h-12 pl-10 pr-4 rounded-[14px] bg-[#FCF7EE] border-[1.5px] border-[#E2D7C6] focus:bg-white focus:border-[#2558E5] text-sm font-semibold text-[#2B2623] placeholder:text-[#A69B8E] transition-colors"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-extrabold text-[#2B2623]">
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#8A7F74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={submitting || Boolean(successMsg)}
                    className="w-full h-12 pl-10 pr-4 rounded-[14px] bg-[#FCF7EE] border-[1.5px] border-[#E2D7C6] focus:bg-white focus:border-[#2558E5] text-sm font-semibold text-[#2B2623] placeholder:text-[#A69B8E] transition-colors"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="auth-password" className="block text-xs font-extrabold text-[#2B2623]">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-[11px] font-bold text-[#2558E5] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#8A7F74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                      disabled={submitting || Boolean(successMsg)}
                      className="w-full h-12 pl-10 pr-11 rounded-[14px] bg-[#FCF7EE] border-[1.5px] border-[#E2D7C6] focus:bg-white focus:border-[#2558E5] text-sm font-semibold text-[#2B2623] placeholder:text-[#A69B8E] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-[8px] text-[#766D64] hover:text-[#2B2623] hover:bg-[#F4EDE0]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-[14px] bg-[#FFF1E8] border-[1.5px] border-[#F2B696] px-3.5 py-2.5 text-xs font-bold text-[#9E3F1A] leading-relaxed animate-cantoon-pop"
                >
                  {error}
                </div>
              )}

              {resetSent && (
                <div
                  role="status"
                  className="rounded-[14px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-3.5 py-2.5 text-xs font-bold text-[#176642] flex items-start gap-2 animate-cantoon-pop"
                >
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Reset link sent! Check your inbox for an email from Cantoon.</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="rounded-[14px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] px-3.5 py-2.5 text-xs font-bold text-[#176642] flex items-center gap-2 animate-cantoon-pop"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || Boolean(successMsg)}
                className="cantoon-btn-primary w-full py-3.5 px-5 text-[15px] inline-flex items-center justify-center gap-2 min-h-[50px] disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Please wait…'
                    : mode === 'signup'
                      ? 'Create account & start'
                      : mode === 'signin'
                        ? 'Sign in'
                        : 'Send reset link'}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            </form>

            <div className="pt-3 border-t border-[#F4EDE0] text-center">
              <button
                type="button"
                onClick={() => setRoute({ view: 'app', tab: returnTab })}
                className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] transition-colors"
              >
                Continue as guest (saved on this device)
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
