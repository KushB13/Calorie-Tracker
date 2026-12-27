import React from 'react';
import {
  Apple,
  Barcode,
  Dumbbell,
  Layers,
  Plus,
  Route,
  Search,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Crest } from '@/components/strata/Ground';
import { useRestTimer, useWorkoutSession } from '@/components/layout/useWorkoutSession';
import { Toast } from '@/components/ui/Toast';
import type { NavTab } from '@/types';
import type { QuickActionType } from '@/components/layout/QuickActionDock';

export interface AppShellProps {
  children: React.ReactNode;
  onQuickAction: (action: QuickActionType) => void;
  onSelectTab: (tab: NavTab) => void;
  hideSearchPillBar?: boolean;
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
    <span className={`relative ${active ? 'mf-settle-in [--drop:3px]' : ''}`}>
      <Icon className="w-6 h-6" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
      {badge}
    </span>
    <span className={`text-[clamp(12px,0.75rem,6*var(--frame-vw))] !whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
      {label}
    </span>
  </button>
);

/**
 * App frame, the same on phones and in the centred 430px web frame: rest timer pill, the search bar
 * for food on Food and for exercises on Train, confirmations, and the 5-slot bottom bar (docs/design.md).
 */
export const AppShell: React.FC<AppShellProps> = ({
  children,
  onQuickAction,
  onSelectTab,
  hideSearchPillBar = false,
  showStrategyBadge = true,
}) => {
  const activeTab = useAppStore((s) => s.activeTab);
  const openQuickDock = useAppStore((s) => s.openQuickDock);
  const quickDockOpen = useAppStore((s) => s.quickDockOpen);
  const adjustRestTimer = useAppStore((s) => s.adjustRestTimer);
  const stopRestTimer = useAppStore((s) => s.stopRestTimer);
  const rest = useRestTimer();
  useWorkoutSession();

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // docs/design.md: the search bar sits above the nav on Food (foods) and Train (exercises) only,
  // never on screens where search isn't a main action (LL-008). A workout has its own way in.
  const trainingNow = useAppStore((s) => Boolean(s.activeWorkout || s.finishedWorkout));
  const showFoodSearch = !hideSearchPillBar && activeTab === 'nutrition';
  const showExerciseSearch = !hideSearchPillBar && activeTab === 'fitness' && !trainingNow;
  const showSearchPillBar = showFoodSearch || showExerciseSearch;

  return (
    <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
      {/* Main Scrollable Screen Content */}
      <main
        className={`flex-1 w-full bg-deep ${showSearchPillBar ? 'pb-[144px]' : 'pb-[88px]'}`}
      >
        {children}
      </main>

      <Toast
        bottom={84 + (showSearchPillBar ? 68 : 0) + (rest.running || rest.over ? 76 : 0)}
      />

      {/* Fixed Bottom Dock (Anchored cleanly to the 430px mobile shell on both Mobile & Web) */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30">
        {rest.running && (
          <div className="px-3.5 pb-4">
            <div
              role="timer"
              aria-label="Rest"
              className="relative min-h-[52px] rounded-[18px] bg-surface-3 overflow-hidden flex items-center justify-between pl-4 max-[359px]:pl-3 pr-1.5 mf-settle-in"
            >
              <span
                key={rest.drain.key}
                aria-hidden="true"
                className="absolute inset-0 origin-left bg-strength/35 mf-rest-drain"
                style={{
                  transform: `scaleX(${rest.seconds / rest.total})`,
                  animationDuration: rest.drain.animationDuration,
                  animationDelay: rest.drain.animationDelay,
                }}
              />
              <span className="relative text-[1.0625rem] font-bold text-ink whitespace-nowrap">
                Rest <span className="nums-fixed">{formatTimer(rest.seconds)}</span>
              </span>
              <span className="relative flex gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustRestTimer(-15)}
                  aria-label="15 seconds less"
                  className="mf-press mf-chip !px-3 max-[359px]:!px-2 nums"
                >
                  −15
                </button>
                <button
                  type="button"
                  onClick={() => adjustRestTimer(15)}
                  aria-label="15 seconds more"
                  className="mf-press mf-chip !px-3 max-[359px]:!px-2 nums"
                >
                  +15
                </button>
                <button type="button" onClick={stopRestTimer} className="mf-press mf-chip max-[359px]:!px-3">
                  Skip
                </button>
              </span>
            </div>
          </div>
        )}
        {/* The one beat at zero: the emptied bar fills from the bottom and turns solid */}
        <div role="status">
          {rest.over && (
            <div className="px-3.5 pb-4">
              <div className="relative min-h-[52px] rounded-[18px] bg-surface-3 overflow-hidden flex items-center justify-center">
                <span aria-hidden="true" className="absolute inset-0 bg-strength mf-solidify" />
                <span className="relative text-[1.0625rem] font-bold text-on-ink">Rest is over</span>
              </div>
            </div>
          )}
        </div>

        {/* Food search and barcode, or exercise search */}
        {showSearchPillBar && (
          <div
            className="px-3.5 pb-4 pt-2 flex items-center"
          >
            <div className="flex-1 min-h-[46px] rounded-full bg-ink text-on-ink pl-4 pr-1 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onQuickAction(showFoodSearch ? 'search_usda' : 'search_exercises')}
                aria-label={showFoodSearch ? 'Search for a food' : 'Search exercises'}
                className="flex-1 self-stretch flex items-center gap-2.5 text-left cursor-pointer"
              >
                <Search className="w-[18px] h-[18px] shrink-0" />
                <span className="text-[1rem] text-on-ink-dim">
                  Search<span className="big:hidden">{showFoodSearch ? ' for a food' : ' exercises'}</span>
                </span>
              </button>
              {showFoodSearch && (
                <button
                  type="button"
                  onClick={() => onQuickAction('scan_barcode')}
                  aria-label="Scan barcode"
                  className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-on-ink/10 cursor-pointer"
                >
                  <Barcode className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        )}

        <nav aria-label="Primary Navigation" className="relative bg-deep pb-safe">
          <Crest tone="deep" seed={5} height={12} />
          <div className="px-2 min-h-[68px] grid grid-cols-5 items-center">
            <NavButton
              label="Today"
              icon={Layers}
              active={activeTab === 'hub'}
              onClick={() => onSelectTab('hub')}
            />
            <NavButton
              label="Food"
              icon={Apple}
              active={activeTab === 'nutrition'}
              onClick={() => onSelectTab('nutrition')}
            />

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => openQuickDock(null)}
                aria-label="Log something"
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
              label="Train"
              icon={Dumbbell}
              active={activeTab === 'fitness'}
              onClick={() => onSelectTab('fitness')}
            />
            <NavButton
              label="Plan"
              icon={Route}
              active={activeTab === 'analytics'}
              onClick={() => onSelectTab('analytics')}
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
