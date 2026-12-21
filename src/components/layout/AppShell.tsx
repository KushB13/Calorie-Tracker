import React, { useEffect } from 'react';
import {
  Apple,
  Barcode,
  Dumbbell,
  LayoutGrid,
  Plus,
  Search,
  Timer,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { BuddyRoamer } from '@/components/buddy/BuddyRoamer';
import type { NavTab } from '@/types';
import type { QuickActionType } from '@/components/layout/QuickActionDock';

export interface AppShellProps {
  children: React.ReactNode;
  onQuickAction: (action: QuickActionType) => void;
  onOpenBuddyChat?: () => void;
  hideSearchPillBar?: boolean;
  hideBuddyRoamer?: boolean;
  showStrategyBadge?: boolean;
}

/** MacroFactor 3-dot Strategy icon (Screenshots 21, 29, 30) */
const StrategyNodesIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle
      cx="12"
      cy="6.5"
      r="2.6"
      fill={active ? '#FFFFFF' : 'none'}
      stroke={active ? '#FFFFFF' : '#8E8E8E'}
      strokeWidth="1.9"
    />
    <circle
      cx="7"
      cy="16.5"
      r="2.6"
      fill={active ? '#FFFFFF' : 'none'}
      stroke={active ? '#FFFFFF' : '#8E8E8E'}
      strokeWidth="1.9"
    />
    <circle
      cx="17"
      cy="16.5"
      r="2.6"
      fill={active ? '#FFFFFF' : 'none'}
      stroke={active ? '#FFFFFF' : '#8E8E8E'}
      strokeWidth="1.9"
    />
  </svg>
);

/**
 * Mobile-First MacroFactor AppShell (identical on Mobile and centered 430px Web frame):
 * - Floating persistent "Search for a food [Barcode]" pill
 * - Subtle roaming 2D pixel buddy perched along the dock ledge (click to open Buddy Chat)
 * - Exact 5-slot bottom navigation bar: Dashboard | Food Log | [White +] | Fitness | Strategy
 */
export const AppShell: React.FC<AppShellProps> = ({
  children,
  onQuickAction,
  onOpenBuddyChat,
  hideSearchPillBar = false,
  hideBuddyRoamer = false,
  showStrategyBadge = true,
}) => {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openQuickDock = useAppStore((s) => s.openQuickDock);
  const quickDockOpen = useAppStore((s) => s.quickDockOpen);
  const openModalCount = useAppStore((s) => s.openModalCount);
  const restTimerRunning = useAppStore((s) => s.restTimerRunning);
  const restTimerSeconds = useAppStore((s) => s.restTimerSeconds);
  const tickRestTimer = useAppStore((s) => s.tickRestTimer);
  const stopRestTimer = useAppStore((s) => s.stopRestTimer);

  useEffect(() => {
    if (!restTimerRunning) return;
    const id = window.setInterval(() => tickRestTimer(), 1000);
    return () => window.clearInterval(id);
  }, [restTimerRunning, tickRestTimer]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // docs/design.md: the floating food search bar is pinned above the nav on FOOD LOG only,
  // never duplicated onto screens where food search isn't the primary action.
  const showSearchPillBar = !hideSearchPillBar && activeTab === 'nutrition';

  const isStrategyTab = activeTab === 'analytics';
  const effectiveHideBuddyRoamer = hideBuddyRoamer || openModalCount > 0;
  const buddyLaneVisible = Boolean(onOpenBuddyChat) && !effectiveHideBuddyRoamer;

  const navClick = (tab: NavTab) => setActiveTab(tab);

  return (
    <div className="mf-mobile-shell flex flex-col bg-[#181818] text-white">
      {/* Live Rest Timer Pill (Floating top-right inside frame when active) */}
      {restTimerRunning && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-full max-w-[400px] px-3 pointer-events-none flex justify-end">
          <div className="pointer-events-auto bg-[#262626]/95 border border-[#444444] rounded-full pl-3.5 pr-1 py-0.5 shadow-xl flex items-center gap-2 mf-bubble-in">
            <Timer className="w-3.5 h-3.5 text-[#50B87F]" />
            <span className="font-mono-telemetry text-[12px] font-semibold text-white">
              {formatTimer(restTimerSeconds)}
            </span>
            <button
              type="button"
              onClick={stopRestTimer}
              className="min-h-[36px] px-3 rounded-full hover:bg-[#343434] text-[12.5px] font-medium text-[#B0B0B0] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Screen Content */}
      <main
        className={`flex-1 w-full ${
          showSearchPillBar
            ? buddyLaneVisible
              ? 'pb-[196px]'
              : 'pb-[140px]'
            : buddyLaneVisible
              ? 'pb-[136px]'
              : 'pb-[84px]'
        }`}
      >
        {children}
      </main>

      {/* Subtle Roaming 2D Pixel Buddy perched cleanly above the bottom dock */}
      {onOpenBuddyChat && (
        <BuddyRoamer
          aboveSearchBar={showSearchPillBar}
          hidden={effectiveHideBuddyRoamer}
          onOpenBuddyChat={onOpenBuddyChat}
        />
      )}

      {/* Fixed Bottom Dock (Anchored cleanly to the 430px mobile shell on both Mobile & Web) */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30">
        {/* MacroFactor Floating "Search for a food [Barcode]" Pill Bar */}
        {showSearchPillBar && (
          <div
            className={`px-3.5 pb-2.5 pt-2 flex items-center ${
              buddyLaneVisible
                ? 'bg-[#121212]'
                : 'bg-gradient-to-t from-[#121212] via-[#121212]/90 to-transparent'
            }`}
          >
            <div className="flex-1 h-[46px] rounded-full bg-[#262626] border border-[#343434] pl-4 pr-1 flex items-center justify-between gap-2 transition-colors hover:border-[#444444]">
              <button
                type="button"
                onClick={() => onQuickAction('search_usda')}
                className="flex-1 self-stretch flex items-center gap-2.5 text-left text-[#B0B0B0] hover:text-white cursor-pointer transition-colors"
              >
                <Search className="w-[18px] h-[18px] text-[#DCDCDC] shrink-0" />
                <span className="text-[14px] text-[#9E9E9E]">Search for a food</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('scan_barcode')}
                aria-label="Scan barcode"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#DCDCDC] hover:text-white hover:bg-[#2B2B2B] cursor-pointer transition-colors"
              >
                <Barcode className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Exact MacroFactor 5-Slot Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="bg-[#121212]/95 backdrop-blur-lg border-t border-[#262626] pb-safe"
        >
          <div className="px-2 h-16 grid grid-cols-5 items-center">
            {/* Slot 1: Dashboard */}
            <button
              type="button"
              onClick={() => navClick('hub')}
              aria-current={activeTab === 'hub' ? 'page' : undefined}
              className="mf-press flex flex-col items-center justify-center gap-1 min-h-[46px] cursor-pointer"
            >
              <LayoutGrid
                className={`w-[22px] h-[22px] transition-transform duration-200 ${
                  activeTab === 'hub' ? 'text-white fill-white/15 scale-105' : 'text-[#8E8E8E]'
                }`}
              />
              <span
                className={`text-[12px] font-medium transition-colors ${
                  activeTab === 'hub' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                Dashboard
              </span>
            </button>

            {/* Slot 2: Food Log */}
            <button
              type="button"
              onClick={() => navClick('nutrition')}
              aria-current={activeTab === 'nutrition' ? 'page' : undefined}
              className="mf-press flex flex-col items-center justify-center gap-1 min-h-[46px] cursor-pointer"
            >
              <Apple
                className={`w-[22px] h-[22px] transition-transform duration-200 ${
                  activeTab === 'nutrition' ? 'text-white scale-105' : 'text-[#8E8E8E]'
                }`}
              />
              <span
                className={`text-[12px] font-medium transition-colors ${
                  activeTab === 'nutrition' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                Food Log
              </span>
            </button>

            {/* Slot 3: Center Pure-White Circular '+' Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => openQuickDock(null)}
                aria-label="Open Quick Capture Dock"
                aria-expanded={quickDockOpen}
                className="w-12 h-12 rounded-full bg-white text-[#121212] flex items-center justify-center shadow-lg active:scale-95 cursor-pointer"
              >
                <Plus
                  className="w-6 h-6 stroke-[2.4]"
                  style={{
                    transform: quickDockOpen ? 'rotate(45deg)' : 'rotate(0deg)',
                    transition: 'transform 200ms var(--ease-spring-subtle)',
                  }}
                />
              </button>
            </div>

            {/* Slot 4: Fitness */}
            <button
              type="button"
              onClick={() => navClick('fitness')}
              aria-current={activeTab === 'fitness' ? 'page' : undefined}
              className="mf-press flex flex-col items-center justify-center gap-1 min-h-[46px] cursor-pointer"
            >
              <Dumbbell
                className={`w-[22px] h-[22px] transition-transform duration-200 ${
                  activeTab === 'fitness' ? 'text-white scale-105' : 'text-[#8E8E8E]'
                }`}
              />
              <span
                className={`text-[12px] font-medium transition-colors ${
                  activeTab === 'fitness' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                Fitness
              </span>
            </button>

            {/* Slot 5: Strategy (with blue '!' badge just like Screenshots 29 & 30) */}
            <button
              type="button"
              onClick={() => navClick('analytics')}
              aria-current={isStrategyTab ? 'page' : undefined}
              className="mf-press relative flex flex-col items-center justify-center gap-1 min-h-[46px] cursor-pointer"
            >
              <div
                className={`relative transition-transform duration-200 ${
                  isStrategyTab ? 'scale-105' : ''
                }`}
              >
                <StrategyNodesIcon active={isStrategyTab} />
                {showStrategyBadge && (
                  <span
                    role="img"
                    aria-label="Check-in ready"
                    className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-[#5B9DF9] ring-2 ring-[#121212]"
                  />
                )}
              </div>
              <span
                className={`text-[12px] font-medium transition-colors ${
                  isStrategyTab ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                Strategy
              </span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};
