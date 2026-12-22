import React, { useEffect } from 'react';
import {
  Apple,
  Barcode,
  Dumbbell,
  LayoutGrid,
  Plus,
  Route,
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

const NavButton: React.FC<{
  label: string;
  icon: React.ElementType;
  active: boolean;
  onClick: () => void;
  badge?: React.ReactNode;
}> = ({ label, icon: Icon, active, onClick, badge }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`mf-press flex flex-col items-center justify-center gap-1 min-h-[52px] cursor-pointer transition-colors ${
      active ? 'text-ink' : 'text-ink-faint'
    }`}
  >
    <span className={`relative ${active ? 'mf-nav-pop' : ''}`}>
      <Icon className="w-6 h-6" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
      {badge}
    </span>
    <span className={`text-[12px] whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
      {label}
    </span>
  </button>
);

/**
 * App frame, the same on phones and in the centred 430px web frame: rest timer pill, the food
 * search bar on Food Log only, Pixel Buddy, and the 5-slot bottom bar (docs/design.md §7).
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

  const effectiveHideBuddyRoamer = hideBuddyRoamer || openModalCount > 0;
  const buddyLaneVisible = Boolean(onOpenBuddyChat) && !effectiveHideBuddyRoamer;

  const navClick = (tab: NavTab) => setActiveTab(tab);

  return (
    <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
      {/* Live Rest Timer Pill (Floating top-right inside frame when active) */}
      {restTimerRunning && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-full max-w-[400px] px-3 pointer-events-none flex justify-end">
          <div className="pointer-events-auto bg-surface-inset/95 border border-edge-strong rounded-full pl-3.5 pr-1 py-0.5 shadow-xl flex items-center gap-2 mf-bubble-in">
            <Timer className="w-3.5 h-3.5 text-carbs" />
            <span className="nums-fixed text-[12px] font-semibold text-ink">
              {formatTimer(restTimerSeconds)}
            </span>
            <button
              type="button"
              onClick={stopRestTimer}
              className="min-h-[36px] px-3 rounded-full hover:bg-surface-3 text-[12.5px] font-medium text-ink-dim hover:text-ink inline-flex items-center justify-center cursor-pointer transition-colors"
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
              ? 'pb-[200px]'
              : 'pb-[144px]'
            : buddyLaneVisible
              ? 'pb-[140px]'
              : 'pb-[88px]'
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
        {/* Food search and barcode */}
        {showSearchPillBar && (
          <div
            className={`px-3.5 pb-2.5 pt-2 flex items-center ${
              buddyLaneVisible
                ? 'bg-deep'
                : 'bg-gradient-to-t from-deep via-deep/90 to-transparent'
            }`}
          >
            <div className="flex-1 h-[46px] rounded-full bg-surface-inset border border-edge pl-4 pr-1 flex items-center justify-between gap-2 transition-colors hover:border-edge-strong">
              <button
                type="button"
                onClick={() => onQuickAction('search_usda')}
                className="flex-1 self-stretch flex items-center gap-2.5 text-left text-ink-dim hover:text-ink cursor-pointer transition-colors"
              >
                <Search className="w-[18px] h-[18px] text-ink-soft shrink-0" />
                <span className="text-[14px] text-ink-faint">Search for a food</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('scan_barcode')}
                aria-label="Scan barcode"
                className="w-10 h-10 rounded-full flex items-center justify-center text-ink-soft hover:text-ink hover:bg-surface-2 cursor-pointer transition-colors"
              >
                <Barcode className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <nav aria-label="Primary Navigation" className="bg-deep pb-safe">
          <div className="px-2 h-[68px] grid grid-cols-5 items-center">
            <NavButton
              label="Dashboard"
              icon={LayoutGrid}
              active={activeTab === 'hub'}
              onClick={() => navClick('hub')}
            />
            <NavButton
              label="Food Log"
              icon={Apple}
              active={activeTab === 'nutrition'}
              onClick={() => navClick('nutrition')}
            />

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => openQuickDock(null)}
                aria-label="Open Quick Capture Dock"
                aria-expanded={quickDockOpen}
                className="w-14 h-14 rounded-[18px] bg-accent text-on-ink flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <Plus
                  className="w-7 h-7 stroke-[2.6]"
                  style={{
                    transform: quickDockOpen ? 'rotate(45deg)' : 'rotate(0deg)',
                    transition: 'transform var(--dur-ui) var(--ease-spring-subtle)',
                  }}
                />
              </button>
            </div>

            <NavButton
              label="Fitness"
              icon={Dumbbell}
              active={activeTab === 'fitness'}
              onClick={() => navClick('fitness')}
            />
            <NavButton
              label="Strategy"
              icon={Route}
              active={activeTab === 'analytics'}
              onClick={() => navClick('analytics')}
              badge={
                showStrategyBadge && (
                  <span
                    role="img"
                    aria-label="Check-in ready"
                    className="absolute -top-0.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-fat ring-2 ring-deep"
                  />
                )
              }
            />
          </div>
        </nav>
      </div>
    </div>
  );
};
