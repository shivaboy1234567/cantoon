import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Leaf,
  Lock,
  LogIn,
  LogOut,
  Trash2,
  X,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS } from '../../data/curriculum.ts';
import { calculateBadges } from '../../engine/mastery.ts';
import { MasteryIndicator } from '../shared/Primitives.tsx';

export const ProfileScreen: React.FC = () => {
  const {
    user,
    syncStatus,
    syncError,
    snapshot,
    totalXp,
    setRoute,
    signIn,
    signOutUser,
    changeDailyGoal,
    updatePreferences,
    exportHistoryJson,
    resetAllProgress,
  } = useLearner();

  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-8">
      {/* Header & Account */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.015em] text-[#172033]">Profile</h1>
          <p className="mt-1 text-sm text-[#667085] tabular-nums">
            {totalXp} evidence XP · {badges.filter((b) => b.earned).length} of {badges.length} verified badges
          </p>
        </div>

        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-semibold text-[#172033]">
                {user.displayName || user.email}
              </div>
              <div className="text-xs text-[#667085]">
                {syncStatus === 'saving'
                  ? 'Saving…'
                  : syncStatus === 'synced'
                    ? 'Synced to your account'
                    : syncStatus === 'error'
                      ? 'Saved locally'
                      : 'Local session'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#E6EAF0] bg-white hover:bg-[#F3F6FA] text-xs font-semibold text-[#475467] min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void signIn()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-sm font-semibold min-h-[44px] self-start"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Sign in to sync</span>
          </button>
        )}
      </section>

      {syncError && (
        <div className="rounded-[14px] bg-[#FFF8D6] border border-[#F0D97C] px-4 py-3 text-xs text-[#5C4400]">
          {syncError}
        </div>
      )}

      {/* Concept Skill Map (Unit 1 — 8 tiles) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#172033]">Concept skill map · Python Unit 1</h2>
          <p className="text-xs text-[#667085]">
            Tap any concept to inspect its evidence history and jump to targeted practice.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CONCEPTS.map((c) => {
            const state = snapshot.concepts[c.id]?.state ?? 'not-started';
            const tileClass =
              state === 'mastered'
                ? 'bg-[#BDEFD9] border-[#8AD6B6] text-[#115E42]'
                : state === 'practising'
                  ? 'bg-[#EAF0FF] border-[#C7D7FE] text-[#1D49C4]'
                  : state === 'getting-comfortable'
                    ? 'bg-[#FFF8D6] border-[#F0D97C] text-[#5C4400]'
                    : 'bg-white border-dashed border-[#CBD5E1] text-[#667085]';

            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setSelectedConceptId((cur) => (cur === c.id ? null : c.id))
                }
                className={`p-3.5 rounded-[14px] border text-left space-y-2 transition-colors min-h-[88px] flex flex-col justify-between ${tileClass} ${
                  selectedConceptId === c.id ? 'ring-2 ring-[#2558E5]' : ''
                }`}
              >
                <span className="text-xs font-bold leading-snug">{c.shortTitle}</span>
                <MasteryIndicator state={state} compact />
              </button>
            );
          })}
        </div>

        {selectedConcept && (
          <div className="cantoon-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#172033]">{selectedConcept.title}</h3>
              <p className="text-xs text-[#475467]">{selectedConcept.description}</p>
              <p className="text-xs text-[#667085] tabular-nums">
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
              className="px-4 py-2.5 rounded-[12px] bg-[#2558E5] hover:bg-[#1D49C4] text-white text-xs font-semibold whitespace-nowrap min-h-[40px] shrink-0"
            >
              Practice this concept
            </button>
          </div>
        )}
      </section>

      {/* Verified Milestones & Badges */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#172033]">Verified milestones & badges</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-[16px] border p-4 flex items-start gap-3 ${
                b.earned
                  ? 'bg-[#E8F9F1] border-[#BDEFD9]'
                  : 'bg-white border-[#E6EAF0]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  b.earned
                    ? 'bg-[#BDEFD9] text-[#115E42]'
                    : 'bg-[#F3F6FA] text-[#8491A6]'
                }`}
              >
                {b.earned ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className={`text-sm font-bold ${b.earned ? 'text-[#115E42]' : 'text-[#475467]'}`}>
                  {b.title}
                </div>
                <p className="text-xs text-[#667085] mt-0.5">{b.rule}</p>
                <p className="text-[11px] font-semibold text-[#475467] mt-1 tabular-nums">
                  {b.earnedDetail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Preferences Panel */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#172033]">Preferences</h2>
        <div className="cantoon-card divide-y divide-[#E6EAF0]">
          {/* Daily Goal */}
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#172033]">Daily goal</div>
              <p className="text-xs text-[#667085] mt-0.5">
                {snapshot.preferences.pendingDailyGoalMinutes
                  ? `Changing to ${snapshot.preferences.pendingDailyGoalMinutes} min starting ${snapshot.preferences.pendingGoalEffectiveDate}.`
                  : 'Mid-day edits apply starting tomorrow.'}
              </p>
            </div>
            <div className="inline-flex p-1 rounded-[10px] bg-[#F3F6FA] gap-1 self-start">
              {([5, 10, 15, 20] as const).map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => changeDailyGoal(min)}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold tabular-nums transition-colors ${
                    snapshot.preferences.dailyGoalMinutes === min
                      ? 'bg-white text-[#1D49C4] shadow-[0_1px_2px_rgba(23,32,51,0.06)]'
                      : 'text-[#667085] hover:text-[#172033]'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          </div>

          {/* Opt-in Streak Toggle (OFF by default) */}
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-[#172033] inline-flex items-center gap-1.5">
                <Leaf className="w-4 h-4 text-[#146C4B]" aria-hidden="true" />
                <span>Optional streak</span>
              </div>
              <p className="text-xs text-[#667085] max-w-[46ch]">
                Off by default. Counts days you hit your active-minute goal, with 1 automatic grace day per week. Missing a day never shames you.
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
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                snapshot.preferences.streakEnabled ? 'bg-[#146C4B]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                  snapshot.preferences.streakEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Editor Settings */}
          <div className="p-5 space-y-4">
            <div className="text-sm font-semibold text-[#172033]">Code editor</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#475467]">Font size</span>
                <select
                  value={snapshot.preferences.editorFontSize}
                  onChange={(e) =>
                    updatePreferences({ editorFontSize: Number(e.target.value) })
                  }
                  className="px-2.5 py-1.5 rounded-[8px] border border-[#8491A6] bg-white text-[#172033] font-semibold"
                >
                  {[13, 14, 15, 16, 18].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between gap-2">
                <span className="text-[#475467]">Tab size</span>
                <select
                  value={snapshot.preferences.editorTabSize}
                  onChange={(e) =>
                    updatePreferences({ editorTabSize: Number(e.target.value) === 2 ? 2 : 4 })
                  }
                  className="px-2.5 py-1.5 rounded-[8px] border border-[#8491A6] bg-white text-[#172033] font-semibold"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#475467]">Line numbers</span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.editorLineNumbers}
                  onChange={(e) => updatePreferences({ editorLineNumbers: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#475467]">Dark editor well</span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.editorDarkWell}
                  onChange={(e) => updatePreferences({ editorDarkWell: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
              </label>
            </div>
          </div>

          {/* Accessibility & Motion */}
          <div className="p-5 space-y-3 text-xs">
            <div className="text-sm font-semibold text-[#172033]">Accessibility & sound</div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapshot.preferences.reduceMotion}
                  onChange={(e) => updatePreferences({ reduceMotion: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
                <span className="text-[#475467]">Reduce motion</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapshot.preferences.soundEnabled}
                  onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#2558E5]"
                />
                <span className="text-[#475467]">Subtle sound effects (off by default)</span>
              </label>
            </div>
          </div>

          {/* Data & Privacy */}
          <div className="p-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#E6EAF0] bg-white hover:bg-[#F3F6FA] text-xs font-semibold text-[#172033] min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export history (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#FECDCA] bg-[#FEF3F2] hover:bg-[#FEE4E2] text-xs font-semibold text-[#B42318] min-h-[40px]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset progress</span>
            </button>
          </div>
        </div>
      </section>

      {/* Auditable XP Ledger Log */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#172033]">Learning history & XP ledger</h2>
        <div className="cantoon-card overflow-hidden">
          {snapshot.xpLedger.length === 0 ? (
            <p className="p-5 text-sm text-[#667085]">
              No completed events yet. Your verified exercises and project milestones will appear here honestly.
            </p>
          ) : (
            <div className="divide-y divide-[#E6EAF0]">
              {snapshot.xpLedger.slice(0, 12).map((entry) => (
                <div
                  key={entry.eventId}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#172033] truncate">{entry.label}</div>
                    <div className="text-[#667085]">
                      Credit {entry.creditMultiplier}× · {new Date(entry.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <span className="font-bold text-[#146C4B] tabular-nums whitespace-nowrap">
                    +{entry.amount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Calm Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#172033]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm reset progress"
        >
          <div className="w-full max-w-[420px] cantoon-floating rounded-[20px] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#172033]">Reset all progress?</h2>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                aria-label="Cancel reset"
                className="p-2 rounded-[8px] hover:bg-[#F3F6FA]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm text-[#475467]">
              This clears your lessons, mastery states, project drafts, and XP history locally and on your signed-in account.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-[10px] border border-[#E6EAF0] text-xs font-semibold text-[#475467]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmResetOpen(false);
                  await resetAllProgress();
                }}
                className="px-4 py-2 rounded-[10px] bg-[#B42318] text-white text-xs font-semibold"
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
