import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  LayoutDashboard,
  Plus,
  Timer,
  User,
  Utensils,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TopTelemetryStrip } from '@/components/layout/TopTelemetryStrip';
import type { NavTab } from '@/types';

export interface AppShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { id: 'hub', label: 'Command Hub', shortLabel: 'Hub', icon: LayoutDashboard },
  { id: 'nutrition', label: 'Nutrition & Micros', shortLabel: 'Nutrition', icon: Utensils },
  { id: 'fitness', label: 'Fitness & Strength', shortLabel: 'Fitness', icon: Dumbbell },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'profile', label: 'Profile & Lab', shortLabel: 'Profile', icon: User },
];

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openQuickDock = useAppStore((s) => s.openQuickDock);
  const restTimerRunning = useAppStore((s) => s.restTimerRunning);
  const restTimerSeconds = useAppStore((s) => s.restTimerSeconds);
  const tickRestTimer = useAppStore((s) => s.tickRestTimer);
  const stopRestTimer = useAppStore((s) => s.stopRestTimer);
  const activeWorkout = useAppStore((s) => s.activeWorkout);

  const [railCollapsed, setRailCollapsed] = useState(false);

  // Global 1-second interval for active rest timer
  useEffect(() => {
    if (!restTimerRunning) return;
    const id = window.setInterval(() => {
      tickRestTimer();
    }, 1000);
    return () => window.clearInterval(id);
  }, [restTimerRunning, tickRestTimer]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-dvh bg-[#050507] text-[#F3F4F6] flex">
      {/* Desktop Collapsible Left Rail (>= 1024px) */}
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-dvh shrink-0 bg-[#0A0C10] border-r border-white/[0.07] transition-all duration-200 ${
          railCollapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#00D2FF]/15 border border-[#00D2FF]/35 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5 text-[#00D2FF]" />
            </div>
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="text-[14px] font-bold tracking-tight text-[#F9FAFB] truncate">
                  OBSIDIAN OS
                </div>
                <div className="text-[10px] font-mono-telemetry text-[#6B7280] uppercase">
                  Telemetry v1.0
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setRailCollapsed((c) => !c)}
            aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-7 h-7 rounded-lg bg-[#161920] hover:bg-[#1F232D] flex items-center justify-center text-[#8E95A2] hover:text-white cursor-pointer"
          >
            {railCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Desktop Quick Capture CTA */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => openQuickDock(null)}
            className={`w-full h-11 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[13px] flex items-center justify-center gap-2 transition-all cyan-action-glow cursor-pointer`}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            {!railCollapsed && <span>Quick Capture</span>}
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1F232D] text-[#F9FAFB] border border-white/[0.08]'
                    : 'text-[#8E95A2] hover:text-[#E5E7EB] hover:bg-[#161920]/70 border border-transparent'
                } ${railCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className="w-[18px] h-[18px] shrink-0"
                  style={{ color: active ? '#00D2FF' : undefined }}
                />
                {!railCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Live Workout / Rest Timer Banner in Rail */}
        {(activeWorkout || restTimerRunning) && !railCollapsed && (
          <div className="p-3 m-3 rounded-xl bg-[#161920] border border-[#818CF8]/40 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono-telemetry text-[#818CF8]">
              <span>LIVE SESSION</span>
              {restTimerRunning && <span>REST {formatTimer(restTimerSeconds)}</span>}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('fitness')}
              className="w-full py-1.5 rounded-lg bg-[#818CF8]/20 hover:bg-[#818CF8]/30 text-[#E5E7EB] text-[12px] font-medium cursor-pointer"
            >
              Return to Workout
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopTelemetryStrip />

        {/* Floating Rest Timer Pill on Mobile */}
        {restTimerRunning && (
          <div className="fixed right-4 bottom-24 lg:bottom-6 z-40 obsidian-glass border border-[#818CF8]/50 rounded-full px-3.5 py-2 shadow-xl flex items-center gap-2.5">
            <Timer className="w-4 h-4 text-[#818CF8]" />
            <span className="font-mono-telemetry text-[13px] font-semibold text-[#F9FAFB]">
              {formatTimer(restTimerSeconds)}
            </span>
            <button
              type="button"
              onClick={stopRestTimer}
              className="text-[11px] text-[#8E95A2] hover:text-white cursor-pointer"
            >
              Skip
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-4 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Frosted-Glass Bottom Tab Bar (< 1024px) */}
      <nav
        aria-label="Primary Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 obsidian-glass border-t border-white/[0.08] pb-safe"
      >
        <div className="max-w-lg mx-auto px-2 pt-1.5 pb-1 grid grid-cols-5 items-center relative">
          {/* Left 2 tabs: Hub, Nutrition */}
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center py-1.5 min-h-[48px] gap-1 cursor-pointer"
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#00D2FF]' : 'text-[#6B7280]'}`} />
                <span className={`text-[10px] font-medium ${active ? 'text-[#F9FAFB]' : 'text-[#6B7280]'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {/* Center Slot: Fitness + Floating Cyan '+' Quick Action above */}
          <div className="flex flex-col items-center justify-center relative">
            <button
              type="button"
              onClick={() => openQuickDock(null)}
              aria-label="Open Quick Capture Dock"
              className="-mt-8 mb-1 w-12 h-12 rounded-full bg-[#00D2FF] text-[#050507] flex items-center justify-center cyan-action-glow active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-6 h-6 stroke-[2.6]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fitness')}
              className="text-[10px] font-medium cursor-pointer pb-1"
            >
              <span className={activeTab === 'fitness' ? 'text-[#00D2FF]' : 'text-[#6B7280]'}>
                Fitness
              </span>
            </button>
          </div>

          {/* Right 2 tabs: Analytics, Profile */}
          {NAV_ITEMS.slice(3, 5).map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center py-1.5 min-h-[48px] gap-1 cursor-pointer"
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#00D2FF]' : 'text-[#6B7280]'}`} />
                <span className={`text-[10px] font-medium ${active ? 'text-[#F9FAFB]' : 'text-[#6B7280]'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
