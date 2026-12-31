import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Leaf,
  Lock,
  LogIn,
  LogOut,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS } from '../../data/curriculum.ts';
import { calculateBadges } from '../../engine/mastery.ts';
import { MasteryIndicator, PipMascot } from '../shared/Primitives.tsx';

export const ProfileScreen: React.FC = () => {
  const {
    user,
    emailVerified,
    syncStatus,
    syncError,
    snapshot,
    totalXp,
    setRoute,
    signIn,
    resendVerification,
    refreshVerificationStatus,
    signOutUser,
    changeDailyGoal,
    updatePreferences,
    exportHistoryJson,
    resetAllProgress,
  } = useLearner();

  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const badges = calculateBadges(snapshot);
  const selectedConcept = CONCEPTS.find((c) => c.id === selectedConceptId);
  const selectedProgress = selectedConceptId ? snapshot.concepts[selectedConceptId] : undefined;

  const handleExport = () => {
    const json = exportHistoryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cantoon-learning-history.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-8">
      {/* Warm Profile Card */}
      <section className="cantoon-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <PipMascot mood={badges.some((b) => b.earned) ? 'celebrate' : 'wave'} size={76} ring />
          <div>
            <h1 className="font-display text-[26px] sm:text-[30px] font-semibold text-[#2B2623]">
              {user?.displayName || 'Your Profile'}
            </h1>
            <p className="mt-0.5 text-sm font-bold text-[#766D64] tabular-nums inline-flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#D5AE3C] fill-[#FFE38A]" aria-hidden="true" />
              <span>
                {totalXp} evidence XP · {badges.filter((b) => b.earned).length}/{badges.length} verified badges
              </span>
            </p>
          </div>
        </div>

        {user ? (
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="text-right">
              <div className="text-xs font-extrabold text-[#2B2623]">
                {syncStatus === 'saving'
                  ? 'Saving…'
                  : syncStatus === 'synced'
                    ? 'Synced to account'
                    : syncStatus === 'error'
                      ? 'Saved locally'
                      : 'Local session'}
              </div>
              <div className="text-[11px] font-semibold text-[#766D64]">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => signIn()}
            className="cantoon-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[44px] self-start sm:self-auto"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Sign in to sync</span>
          </button>
        )}
      </section>

      {user && !emailVerified && (
        <div className="rounded-[18px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-extrabold text-[#745000]">
              Verify your email to turn on cloud sync
            </div>
            <p className="text-xs font-semibold text-[#745000]/90">
              {verifyMessage ?? 'We sent a verification link to your inbox. Your progress stays saved on this device until then.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                try {
                  await resendVerification();
                  setVerifyMessage('Verification email sent! Check your inbox.');
                } catch {
                  setVerifyMessage('Could not resend right now. Wait a moment and try again.');
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="cantoon-btn-soft px-3.5 py-2 text-xs min-h-[38px] disabled:opacity-60"
            >
              Resend link
            </button>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                try {
                  const ok = await refreshVerificationStatus();
                  setVerifyMessage(ok ? 'Verified! Cloud sync is now active.' : 'Still waiting on verification — click the link in your email first.');
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="cantoon-btn-primary px-3.5 py-2 text-xs min-h-[38px] disabled:opacity-60"
            >
              I’ve verified
            </button>
          </div>
        </div>
      )}

      {syncError && !(user && !emailVerified) && (
        <div className="rounded-[16px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] px-4 py-3 text-xs font-bold text-[#745000]">
          {syncError}
        </div>
      )}

      {/* Concept Skill Map */}
      <section data-tour="profile-skill-map" className="space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#2B2623]">Concept skill map</h2>
          <p className="text-xs font-semibold text-[#766D64]">
            Tap any concept to inspect its evidence history and jump to targeted practice.
          </p>
        </div>

        {(['py-unit-1', 'py-unit-2'] as const).map((unitId) => {
          const unitConcepts = CONCEPTS.filter((c) => c.unitId === unitId);
          return (
            <div key={unitId} className="space-y-2.5">
              <div className="text-xs font-extrabold text-[#766D64] uppercase tracking-wide">
                {unitId === 'py-unit-1' ? 'Python Unit 1 · Foundations' : 'Python Unit 2 · Lists, dicts & summaries'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {unitConcepts.map((c) => {
                  const state = snapshot.concepts[c.id]?.state ?? 'not-started';
                  const tileClass =
                    state === 'mastered'
                      ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598] text-[#176642]'
                      : state === 'practising'
                        ? 'bg-[#ECF6FF] border-[#9ED0F7] border-b-[#78BCEF] text-[#165482]'
                        : state === 'getting-comfortable'
                          ? 'bg-[#FFF8DC] border-[#F2D377] border-b-[#DFBA4D] text-[#745000]'
                          : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD] text-[#766D64]';

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedConceptId((cur) => (cur === c.id ? null : c.id))
                      }
                      className={`p-3.5 rounded-[18px] border-[1.5px] border-b-[3px] text-left space-y-2 transition-all active:translate-y-[1px] min-h-[90px] flex flex-col justify-between ${tileClass} ${
                        selectedConceptId === c.id ? 'ring-4 ring-[#ECF6FF]' : ''
                      }`}
                    >
                      <span className="font-display text-sm font-semibold leading-snug">{c.shortTitle}</span>
                      <MasteryIndicator state={state} compact />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {selectedConcept && (
          <div className="cantoon-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-cantoon-pop">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#2B2623]">{selectedConcept.title}</h3>
              <p className="text-xs font-semibold text-[#5C554E]">{selectedConcept.description}</p>
              <p className="text-xs font-semibold text-[#766D64] tabular-nums">
                Unassisted Produce passes: {selectedProgress?.producePasses ?? 0} · Bug fixes: {selectedProgress?.unassistedBugFixes ?? 0}
                {selectedProgress?.nextReviewDate ? ` · Next review: ${selectedProgress.nextReviewDate}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRoute({
                  view: 'practice-session',
                  mode: 'concept',
                  conceptId: selectedConcept.id,
                  returnTab: 'profile',
                })
              }
              className="cantoon-btn-primary px-5 py-2.5 text-xs whitespace-nowrap min-h-[42px] shrink-0"
            >
              Practice this concept
            </button>
          </div>
        )}
      </section>

      {/* Verified Badges */}
      <section data-tour="profile-badges" className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2B2623]">Verified milestones & badges</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-[20px] border-[1.5px] border-b-[3px] p-4 flex items-start gap-3 ${
                b.earned
                  ? 'bg-[#EAF9F1] border-[#8CD9B2] border-b-[#69C598]'
                  : 'bg-white border-[#EAE1D3] border-b-[#DDD0BD]'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 border ${
                  b.earned
                    ? 'bg-[#FFE89E] border-[#EAC760] text-[#5C3D00]'
                    : 'bg-[#FCF7EE] border-[#EAE1D3] text-[#9A8F82]'
                }`}
              >
                {b.earned ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className={`font-display text-base font-semibold ${b.earned ? 'text-[#176642]' : 'text-[#5C554E]'}`}>
                  {b.title}
                </div>
                <p className="text-xs font-semibold text-[#766D64] mt-0.5">{b.rule}</p>
                <p className="text-[11px] font-bold text-[#5C554E] mt-1 tabular-nums">
                  {b.earnedDetail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Preferences Panel */}
      <section data-tour="profile-preferences" className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2B2623]">Preferences</h2>
        <div className="cantoon-card divide-y-[1.5px] divide-[#F1E9DC]">
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold text-[#2B2623]">Daily goal</div>
              <p className="text-xs font-semibold text-[#766D64] mt-0.5">
                {snapshot.preferences.pendingDailyGoalMinutes
                  ? `Changing to ${snapshot.preferences.pendingDailyGoalMinutes} min starting ${snapshot.preferences.pendingGoalEffectiveDate}.`
                  : 'Mid-day edits apply starting tomorrow.'}
              </p>
            </div>
            <div className="inline-flex p-1 rounded-[13px] bg-[#F4EDE0] gap-1 self-start">
              {([5, 10, 15, 20] as const).map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => changeDailyGoal(min)}
                  className={`px-3.5 py-1.5 rounded-[10px] text-xs font-bold tabular-nums transition-colors ${
                    snapshot.preferences.dailyGoalMinutes === min
                      ? 'bg-white text-[#176642] border border-[#8CD9B2]'
                      : 'text-[#766D64] hover:text-[#2B2623] border border-transparent'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-extrabold text-[#2B2623] inline-flex items-center gap-1.5">
                <Leaf className="w-4 h-4 text-[#1F7A52]" aria-hidden="true" />
                <span>Optional streak</span>
              </div>
              <p className="text-xs font-semibold text-[#766D64] max-w-[46ch]">
                Off by default. Counts days you hit your active-minute goal, with 1 automatic grace day per week.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={snapshot.preferences.streakEnabled}
              aria-label="Toggle optional streak counter"
              onClick={() =>
                updatePreferences({ streakEnabled: !snapshot.preferences.streakEnabled })
              }
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 border-[1.5px] ${
                snapshot.preferences.streakEnabled
                  ? 'bg-[#41B883] border-[#1F7A52]'
                  : 'bg-[#E2D7C6] border-[#D1C2AC]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm ${
                  snapshot.preferences.streakEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="text-sm font-extrabold text-[#2B2623]">Code editor</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-bold">
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#5C554E]">Font size</span>
                <select
                  value={snapshot.preferences.editorFontSize}
                  onChange={(e) =>
                    updatePreferences({ editorFontSize: Number(e.target.value) })
                  }
                  className="px-3 py-1.5 rounded-[10px] border-[1.5px] border-[#E2D7C6] bg-white text-[#2B2623] font-bold"
                >
                  {[13, 14, 15, 16, 18].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between gap-2">
                <span className="text-[#5C554E]">Tab size</span>
                <select
                  value={snapshot.preferences.editorTabSize}
                  onChange={(e) =>
                    updatePreferences({ editorTabSize: Number(e.target.value) === 2 ? 2 : 4 })
                  }
                  className="px-3 py-1.5 rounded-[10px] border-[1.5px] border-[#E2D7C6] bg-white text-[#2B2623] font-bold"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#5C554E]">Line numbers</span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.editorLineNumbers}
                  onChange={(e) => updatePreferences({ editorLineNumbers: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#5C554E]">Dark editor well</span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.editorDarkWell}
                  onChange={(e) => updatePreferences({ editorDarkWell: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
              </label>
            </div>
          </div>

          <div className="p-5 space-y-3 text-xs font-bold">
            <div className="text-sm font-extrabold text-[#2B2623]">Accessibility & sound</div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapshot.preferences.reduceMotion}
                  onChange={(e) => updatePreferences({ reduceMotion: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
                <span className="text-[#5C554E]">Reduce motion</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapshot.preferences.soundEnabled}
                  onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
                <span className="text-[#5C554E]">Subtle sound effects (off by default)</span>
              </label>
            </div>
          </div>

          <div className="p-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="cantoon-btn-soft inline-flex items-center gap-2 px-4 py-2 text-xs min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export history (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[14px] border-[1.5px] border-b-[3px] border-[#F2B696] border-b-[#E09973] bg-[#FFF1E8] hover:bg-[#FFE3D3] text-xs font-bold text-[#9E3F1A] min-h-[40px]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset progress</span>
            </button>
          </div>
        </div>
      </section>

      {/* Auditable XP Ledger */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2B2623]">Learning history & XP ledger</h2>
        <div className="cantoon-card overflow-hidden">
          {snapshot.xpLedger.length === 0 ? (
            <div className="p-5 flex items-center gap-4">
              <PipMascot mood="wave" size={56} decorative />
              <p className="text-sm font-semibold text-[#766D64]">
                No completed events yet. Your verified exercises and project milestones will appear here honestly.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1E9DC]">
              {snapshot.xpLedger.slice(0, 12).map((entry) => (
                <div
                  key={entry.eventId}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#2B2623] truncate">{entry.label}</div>
                    <div className="font-semibold text-[#766D64]">
                      Credit {entry.creditMultiplier}× · {new Date(entry.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <span className="font-display text-sm font-semibold text-[#176642] tabular-nums whitespace-nowrap">
                    +{entry.amount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2623]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm reset progress"
        >
          <div className="w-full max-w-[420px] cantoon-floating p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#2B2623]">Reset all progress?</h2>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                aria-label="Cancel reset"
                className="p-2 rounded-[10px] hover:bg-[#F4EDE0]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm font-semibold text-[#5C554E]">
              This clears your lessons, mastery states, project drafts, and XP history locally and on your signed-in account.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="cantoon-btn-soft px-4 py-2 text-xs min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmResetOpen(false);
                  await resetAllProgress();
                }}
                className="px-4 py-2 rounded-[14px] bg-[#9E3F1A] border-[1.5px] border-b-[3px] border-[#7A3015] text-white text-xs font-bold min-h-[40px]"
              >
                Yes, reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
