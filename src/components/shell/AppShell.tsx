import React from 'react';
import {
  Home,
  Compass,
  Repeat,
  FolderGit2,
  UserCircle2,
  LogIn,
  HelpCircle,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { TRACKS } from '../../data/curriculum.ts';
import { shouldAutoShowTour } from '../../engine/trailGuide.ts';
import { BrandMark } from '../shared/Primitives.tsx';
import { SpotlightTour } from './SpotlightTour.tsx';
import type { NavTab } from '../../types/cantoon.ts';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeBg: string;
  badgeColor: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    badgeBg: 'bg-[#ECF6FF]',
    badgeColor: 'text-[#165482]',
    activeBg: 'bg-[#ECF6FF]',
    activeBorder: 'border-[#9ED0F7]',
    activeText: 'text-[#165482]',
  },
  {
    id: 'learn',
    label: 'Learn',
    icon: Compass,
    badgeBg: 'bg-[#EAF9F1]',
    badgeColor: 'text-[#176642]',
    activeBg: 'bg-[#EAF9F1]',
    activeBorder: 'border-[#8CD9B2]',
    activeText: 'text-[#176642]',
  },
  {
    id: 'practice',
    label: 'Practice',
    icon: Repeat,
    badgeBg: 'bg-[#FFF8DC]',
    badgeColor: 'text-[#745000]',
    activeBg: 'bg-[#FFF8DC]',
    activeBorder: 'border-[#F2D377]',
    activeText: 'text-[#745000]',
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: FolderGit2,
    badgeBg: 'bg-[#FFF1E8]',
    badgeColor: 'text-[#9E3F1A]',
    activeBg: 'bg-[#FFF1E8]',
    activeBorder: 'border-[#F2B696]',
    activeText: 'text-[#9E3F1A]',
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: UserCircle2,
    badgeBg: 'bg-[#F4EDE0]',
    badgeColor: 'text-[#5C554E]',
    activeBg: 'bg-[#F4EDE0]',
    activeBorder: 'border-[#DDD0BD]',
    activeText: 'text-[#2B2623]',
  },
];

export const AppShell: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, children }) => {
  const {
    dueReviews,
    snapshot,
    user,
    signIn,
    setRoute,
    startTour,
    markTabVisited,
    returningAfterBreak,
    activeTourId,
  } = useLearner();
  const activeTrack = TRACKS.find((t) => t.id === snapshot.preferences.activeTrackId) ?? TRACKS[0];

  // Auto-offer contextual tour once per section on first visit.
  // Combine rather than stack on Home when Welcome Back banner is shown.
  React.useEffect(() => {
    const alreadyVisited = Boolean(snapshot.journey?.visitedTabs?.[activeTab]);
    markTabVisited(activeTab);

    if (activeTourId) return;
    if (alreadyVisited) return;
    if (activeTab === 'home' && returningAfterBreak) return;
    if (!shouldAutoShowTour(snapshot.journey, activeTab)) return;

    const timer = setTimeout(() => {
      startTour(activeTab);
    }, 350);
    return () => clearTimeout(timer);
    // Intentionally keyed on activeTab so closing/dismissing doesn't immediately re-open on the same visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  return (
    <div className="min-h-screen flex text-[#2B2623]">
      {/* Desktop Left Rail (>= 1024px) & Tablet Icon Rail (768–1023px) */}
      <aside className="hidden md:flex md:flex-col md:w-[82px] lg:w-[244px] shrink-0 bg-[#FFFDF9] border-r-[1.5px] border-[#EAE1D3] sticky top-0 h-screen justify-between">
        <div>
          {/* Cantoon Wordmark */}
          <div className="h-[72px] px-4 lg:px-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="inline-flex items-center gap-2.5 focus-visible:rounded-[12px]"
              aria-label="Cantoon home"
            >
              <BrandMark size={36} />
              <span className="hidden lg:inline font-display text-[21px] font-semibold tracking-[-0.01em] text-[#2B2623] whitespace-nowrap">
                Cantoon
              </span>
            </button>
          </div>

          {/* Primary Nav */}
          <nav aria-label="Main navigation" className="px-2.5 lg:px-3.5 pt-2 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showBadge = item.id === 'practice' && dueReviews.length > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={showBadge ? `${item.label}, ${dueReviews.length} due` : item.label}
                  className={`w-full flex items-center justify-center lg:justify-between gap-3 px-2.5 py-2 rounded-[16px] text-[14px] font-bold transition-colors min-h-[48px] border-[1.5px] ${
                    isActive
                      ? `${item.activeBg} ${item.activeBorder} ${item.activeText}`
                      : 'border-transparent text-[#5C554E] hover:bg-[#F7F1E6] hover:text-[#2B2623]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-[11px] flex items-center justify-center shrink-0 ${item.badgeBg} ${item.badgeColor}`}
                    >
                      <Icon className="w-[17px] h-[17px]" aria-hidden="true" />
                    </span>
                    <span className="hidden lg:inline whitespace-nowrap">{item.label}</span>
                  </span>
                  {showBadge && (
                    <span className="hidden lg:inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#FFE38A] border border-[#EAC760] text-[#4D3500] text-[11px] font-extrabold tabular-nums">
                      {dueReviews.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active track & Account footer */}
        <div className="p-3 lg:p-4 border-t-[1.5px] border-[#EAE1D3] space-y-3">
          <div className="hidden lg:block rounded-[16px] bg-[#FCF7EE] border-[1.5px] border-[#EAE1D3] p-3">
            <div className="text-[11px] font-bold text-[#766D64]">Active track</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#2B2623] truncate">
              {activeTrack.title}
            </div>
            <button
              type="button"
              onClick={() => setRoute({ view: 'app', tab: 'learn', learnSubTab: 'explore' })}
              className="mt-1 text-xs font-bold text-[#2558E5] hover:underline"
            >
              Switch track
            </button>
          </div>

          <button
            type="button"
            onClick={() => startTour(activeTab)}
            aria-label="Show me around this section"
            title="Show me around"
            data-tour-trigger="true"
            className="w-full flex items-center justify-center lg:justify-start gap-2.5 px-3 py-2 rounded-[14px] text-xs font-bold text-[#5C554E] bg-[#FCF7EE] hover:bg-[#ECF6FF] hover:text-[#165482] border-[1.5px] border-[#EAE1D3] transition-colors min-h-[40px]"
          >
            <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline whitespace-nowrap">Show me around</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="w-full flex items-center justify-center lg:justify-start gap-2.5 p-2 rounded-[14px] hover:bg-[#F7F1E6] transition-colors"
            >
              <div className="w-8 h-8 rounded-[11px] bg-[#CBE8FF] border border-[#9ED0F7] text-[#165482] flex items-center justify-center text-xs font-extrabold shrink-0">
                {(user.displayName || user.email || 'L')[0].toUpperCase()}
              </div>
              <div className="hidden lg:block min-w-0 text-left">
                <div className="text-xs font-extrabold text-[#2B2623] truncate">
                  {user.displayName || 'Learner'}
                </div>
                <div className="text-[11px] font-semibold text-[#766D64] truncate">Cloud saved</div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signIn()}
              aria-label="Sign in to Cantoon"
              className="cantoon-btn-soft w-full flex items-center justify-center lg:justify-start gap-2 px-3 py-2 text-xs min-h-[42px]"
            >
              <LogIn className="w-4 h-4 text-[#2558E5] shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline whitespace-nowrap">Sign in to save</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-[84px] md:pb-10">
        {/* Compact mobile utility bar with Show me around */}
        <div className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#FCF7EE]/95 backdrop-blur-sm border-b border-[#EAE1D3] flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="inline-flex items-center gap-2"
            aria-label="Cantoon home"
          >
            <BrandMark size={28} />
            <span className="font-display text-[17px] font-semibold text-[#2B2623]">Cantoon</span>
          </button>
          <button
            type="button"
            onClick={() => startTour(activeTab)}
            aria-label="Show me around this section"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border-[1.5px] border-[#EAE1D3] text-[11px] font-bold text-[#5C554E] hover:bg-[#ECF6FF] hover:text-[#165482] min-h-[34px]"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Guide</span>
          </button>
        </div>
        {children}
      </main>

      {/* Mobile Bottom Fixed Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 h-[66px] bg-[#FFFDF9] border-t-[1.5px] border-[#EAE1D3] grid grid-cols-5 z-40"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const showBadge = item.id === 'practice' && dueReviews.length > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-bold transition-colors"
            >
              <span
                className={`w-9 h-7 rounded-[10px] flex items-center justify-center transition-colors ${
                  isActive
                    ? `${item.activeBg} ${item.activeText} border-[1.5px] ${item.activeBorder}`
                    : 'text-[#766D64]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" aria-hidden="true" />
              </span>
              <span className={isActive ? item.activeText : 'text-[#766D64]'}>{item.label}</span>
              {showBadge && (
                <span className="absolute top-1 right-[20%] min-w-[16px] h-4 px-1 rounded-full bg-[#FFE38A] border border-[#EAC760] text-[#4D3500] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                  {dueReviews.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pip's Trail Guide Spotlight Tour */}
      <SpotlightTour />
    </div>
  );
};
