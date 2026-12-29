import React from 'react';
import {
  Home,
  Compass,
  Repeat,
  FolderGit2,
  UserCircle2,
  LogIn,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { TRACKS } from '../../data/curriculum.ts';
import { BrandMark } from '../shared/Primitives.tsx';
import type { NavTab } from '../../types/cantoon.ts';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'learn', label: 'Learn', icon: Compass },
  { id: 'practice', label: 'Practice', icon: Repeat },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

export const AppShell: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, children }) => {
  const { dueReviews, snapshot, user, signIn, setRoute } = useLearner();
  const activeTrack = TRACKS.find((t) => t.id === snapshot.preferences.activeTrackId) ?? TRACKS[0];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#172033]">
      {/* Desktop Left Rail (>= 1024px) & Tablet Icon Rail (768–1023px) */}
      <aside className="hidden md:flex md:flex-col md:w-[76px] lg:w-[236px] shrink-0 bg-white border-r border-[#E6EAF0] sticky top-0 h-screen justify-between">
        <div>
          {/* Brand */}
          <div className="h-16 px-4 lg:px-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="inline-flex items-center gap-2.5 focus-visible:rounded-[8px]"
              aria-label="Cantoon home"
            >
              <BrandMark size={26} />
              <span className="hidden lg:inline text-[17px] font-bold tracking-[-0.02em] text-[#172033] whitespace-nowrap">
                Cantoon
              </span>
            </button>
          </div>

          {/* Primary Nav */}
          <nav aria-label="Main navigation" className="px-2.5 lg:px-3 pt-2 space-y-1">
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
                  className={`w-full flex items-center justify-center lg:justify-between gap-3 px-3 py-2.5 rounded-[12px] text-sm font-semibold transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[#EAF0FF] text-[#1D49C4]'
                      : 'text-[#475467] hover:bg-[#F3F6FA] hover:text-[#172033]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline whitespace-nowrap">{item.label}</span>
                  </span>
                  {showBadge && (
                    <span className="hidden lg:inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#FFE16B] text-[#5C4400] text-[11px] font-bold tabular-nums">
                      {dueReviews.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active track & Account footer */}
        <div className="p-3 lg:p-4 border-t border-[#E6EAF0] space-y-3">
          <div className="hidden lg:block">
            <div className="text-[11px] font-semibold text-[#667085]">Active track</div>
            <div className="mt-0.5 text-sm font-semibold text-[#172033] truncate">
              {activeTrack.title}
            </div>
            <button
              type="button"
              onClick={() => setRoute({ view: 'app', tab: 'learn', learnSubTab: 'explore' })}
              className="mt-1 text-xs font-semibold text-[#2558E5] hover:text-[#1D49C4] hover:underline"
            >
              Switch track
            </button>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="w-full flex items-center justify-center lg:justify-start gap-2.5 p-2 rounded-[12px] hover:bg-[#F3F6FA] transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-[#EAF0FF] text-[#1D49C4] flex items-center justify-center text-xs font-bold shrink-0">
                {(user.displayName || user.email || 'L')[0].toUpperCase()}
              </div>
              <div className="hidden lg:block min-w-0 text-left">
                <div className="text-xs font-semibold text-[#172033] truncate">
                  {user.displayName || 'Learner'}
                </div>
                <div className="text-[11px] text-[#667085] truncate">Cloud saved</div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              aria-label="Sign in with Google"
              className="w-full flex items-center justify-center lg:justify-start gap-2 px-3 py-2 rounded-[12px] border border-[#E6EAF0] bg-[#F8FAFC] hover:bg-[#EAF0FF] text-xs font-semibold text-[#172033] transition-colors min-h-[40px]"
            >
              <LogIn className="w-4 h-4 text-[#2558E5] shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline whitespace-nowrap">Sign in to save</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-[80px] md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Fixed Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 h-[64px] bg-white border-t border-[#E6EAF0] grid grid-cols-5 z-40"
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
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors ${
                isActive ? 'text-[#2558E5]' : 'text-[#667085]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
              {showBadge && (
                <span className="absolute top-1.5 right-[22%] min-w-[16px] h-4 px-1 rounded-full bg-[#FFE16B] text-[#5C4400] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {dueReviews.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
