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

const GoogleMark: React.FC = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.25 14.27a7.21 7.21 0 0 1 0-4.54v-3.1H1.25a12 12 0 0 0 0 10.74l4-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.63l4 3.1c.95-2.85 3.61-4.97 6.75-4.97Z"
    />
  </svg>
);

export const AuthScreen: React.FC<{
  returnTab: NavTab;
  initialMode?: 'signin' | 'signup';
}> = ({ returnTab, initialMode = 'signup' }) => {
  const { setRoute, signInEmail, signInGoogle, signUpEmail, sendPasswordReset, user } = useLearner();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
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

  const busy = submitting || googleBusy || Boolean(successMsg);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMsg(null);
    setResetSent(false);
    setSuccessMsg(null);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    setResetSent(false);
    setGoogleBusy(true);
    try {
      await signInGoogle();
      setSuccessMsg('Signed in with Google! Taking you to your workspace…');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setInfoMsg(formatAuthError(err).message);
      } else {
        setError(formatAuthError(err).message);
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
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
      ? 'Setup complete! Continue with Google or create your cozy Cantoon account.'
      : mode === 'signin'
        ? 'Welcome back! Ready to jump right back into Python?'
        : 'No worries — we will email you a link to reset your password.';

  const bubbleTone = successMsg ? 'leaf' : mode === 'signup' ? 'sky' : mode === 'signin' ? 'sun' : 'peach';

  return (
    <div className="min-h-screen flex flex-col bg-[#FCF7EE]">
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
          className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] whitespace-nowrap px-2 py-1.5 rounded-[10px] hover:bg-[#F4EDE0] transition-colors"
        >
          Skip for now
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[940px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_430px] gap-8 lg:gap-12 items-center">
          {/* Left: Friendly Welcome Stage */}
          <div className="space-y-6 text-center lg:text-left">
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
              <PipMascot
                mood={successMsg ? 'celebrate' : mode === 'reset' ? 'think' : 'wave'}
                size={92}
                ring
                className={successMsg ? 'animate-cantoon-wiggle' : 'animate-cantoon-float'}
              />
              <PipSpeechBubble direction="left" tone={bubbleTone} className="max-w-[300px] text-left">
                <p className="text-sm font-bold leading-snug">{bubbleCopy}</p>
              </PipSpeechBubble>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-[32px] sm:text-[40px] font-semibold leading-[1.12] text-[#2B2623] tracking-tight">
                {mode === 'signup'
                  ? 'Keep your coding journey safe.'
                  : mode === 'signin'
                    ? 'Sign in to Cantoon.'
                    : 'Reset your password.'}
              </h1>
              <p className="text-[15px] font-semibold text-[#5C554E] leading-relaxed max-w-[44ch] mx-auto lg:mx-0">
                Save your Unit 1 lessons, all 8 concept mini-games, daily goal, and skill map across devices.
              </p>
            </div>

            <div className="hidden sm:grid grid-cols-3 gap-3 max-w-[460px] mx-auto lg:mx-0">
              <div className="rounded-[20px] bg-[#EAF9F1] border-[1.5px] border-b-[3px] border-[#8CD9B2] border-b-[#69C598] p-3.5 text-left">
                <ShieldCheck className="w-4 h-4 text-[#176642]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#176642]">Cloud synced</div>
                <div className="text-[11px] font-semibold text-[#176642]/80">Always backed up</div>
              </div>
              <div className="rounded-[20px] bg-[#ECF6FF] border-[1.5px] border-b-[3px] border-[#9ED0F7] border-b-[#78BCEF] p-3.5 text-left">
                <Gamepad2 className="w-4 h-4 text-[#165482]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#165482]">8 mini-games</div>
                <div className="text-[11px] font-semibold text-[#165482]/80">Unit 1 mastery</div>
              </div>
              <div className="rounded-[20px] bg-[#FFF8DC] border-[1.5px] border-b-[3px] border-[#F2D377] border-b-[#DFBA4D] p-3.5 text-left">
                <Sparkles className="w-4 h-4 text-[#745000]" aria-hidden="true" />
                <div className="mt-1.5 text-xs font-extrabold text-[#745000]">Private &amp; calm</div>
                <div className="text-[11px] font-semibold text-[#745000]/80">No spam ever</div>
              </div>
            </div>
          </div>

          {/* Right: Custom Cantoon Auth Card */}
          <section className="cantoon-card p-6 sm:p-7 space-y-5 w-full shadow-[0_8px_28px_rgba(43,38,35,0.06)]">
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

            {/* Continue with Google */}
            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full h-[50px] px-4 rounded-[16px] bg-white hover:bg-[#FFFDF9] active:translate-y-[1px] border-[1.5px] border-b-[3px] border-[#E2D7C6] border-b-[#CFC0AB] text-[#2B2623] text-sm font-extrabold inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60"
                >
                  <GoogleMark />
                  <span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
                </button>

                <div className="relative flex items-center gap-3" aria-hidden="true">
                  <div className="h-[1.5px] flex-1 bg-[#F1E9DC]" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A8F82]">
                    or with email
                  </span>
                  <div className="h-[1.5px] flex-1 bg-[#F1E9DC]" />
                </div>
              </>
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
                      disabled={busy}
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
                    disabled={busy}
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
                      disabled={busy}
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

              {infoMsg && (
                <div
                  role="status"
                  className="rounded-[14px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] px-3.5 py-2.5 text-xs font-bold text-[#745000] leading-relaxed animate-cantoon-pop"
                >
                  {infoMsg}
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
                disabled={busy}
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

            <div className="pt-3 border-t border-[#F4EDE0] flex flex-col items-center gap-2 text-center">
              {mode !== 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
                  className="text-xs font-bold text-[#2558E5] hover:underline"
                >
                  {mode === 'signup'
                    ? 'Already have an account? Sign in'
                    : 'New to Cantoon? Create an account'}
                </button>
              )}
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
