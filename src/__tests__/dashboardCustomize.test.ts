import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  return {
    ...actual,
    create: ((initializer?: unknown) => {
      const hook = (actual.create as (init?: unknown) => unknown)(initializer) as {
        (selector?: (s: unknown) => unknown): unknown;
        getState: () => unknown;
      };
      if (typeof initializer !== 'function') {
        return (init: unknown) => {
          const inner = (hook as (i: unknown) => typeof hook)(init);
          const wrapped = ((selector?: (s: unknown) => unknown) =>
            selector ? selector(inner.getState()) : inner.getState()) as typeof inner;
          return Object.assign(wrapped, inner);
        };
      }
      const wrapped = ((selector?: (s: unknown) => unknown) =>
        selector ? selector(hook.getState()) : hook.getState()) as typeof hook;
      return Object.assign(wrapped, hook);
    }) as typeof actual.create,
  };
});

import { CustomizeDashboardScreen } from '@/components/hub/CustomizeDashboardScreen';
import { HubScreen } from '@/components/hub/HubScreen';
import { computeHistoricalTDEESeries } from '@/lib/adaptiveEngine';
import {
  DEFAULT_DASHBOARD_CONFIG,
  compute7DayStepsSummary,
  computeCloserLookMacros,
  computeTapeMeasurementsSummary,
  moveListItem,
  resolveDashboardConfig,
} from '@/lib/dashboardConfig';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { useAppStore } from '@/store/useAppStore';

describe('dashboardConfig, CustomizeDashboardScreen, and real historical TDEE sparkline', () => {
  beforeEach(() => {
    const snap = build14DayDemoSnapshot();
    useAppStore.getState().hydrateFullDemoWorkspace(snap);
  });

  it('resolves dashboard config safely and guarantees at least one visible primaryFocus widget', () => {
    const resolved = resolveDashboardConfig({
      primaryFocus: [
        { id: 'weekly_nutrition', visible: false },
        { id: 'training_pulse', visible: false },
        { id: 'micronutrients', visible: false },
      ],
      insights: [{ id: 'steps_7d', visible: false }],
      nutritionBars: [{ id: 'protein', visible: true, mode: 'remaining' }],
    });
    expect(resolved.primaryFocus.some((w) => w.visible)).toBe(true);
    expect(resolved.insights).toHaveLength(DEFAULT_DASHBOARD_CONFIG.insights.length);
    expect(resolved.insights.find((c) => c.id === 'steps_7d')?.visible).toBe(false);
    expect(resolved.nutritionBars[0]).toEqual({ id: 'protein', visible: true, mode: 'remaining' });
  });

  it('reorders list items cleanly and clamps out-of-bounds moves', () => {
    expect(moveListItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveListItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveListItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveListItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  });

  it('computes 7-day steps, closer look macros, and tape measurements summaries', () => {
    const s = useAppStore.getState();
    const steps = compute7DayStepsSummary(s.dailyLogs, s.selectedDate, 9000);
    expect(steps.days).toHaveLength(7);
    expect(steps.averageSteps).toBeGreaterThan(0);
    expect(steps.stepGoal).toBe(9000);

    const macros = computeCloserLookMacros(s.dailyLogs, s.selectedDate, 4);
    expect(macros.length).toBeGreaterThan(0);
    expect(macros[0].proteinPct + macros[0].fatPct + macros[0].carbsPct).toBe(100);

    const tape = computeTapeMeasurementsSummary(s.biometrics, 'imperial');
    expect(tape.groups.map((g) => g.label)).toEqual(['Upper Body', 'Arms', 'Legs']);
    expect(tape.groups[0].latestText).toContain('in');
  });

  it('computes real historical TDEE points rather than synthetic linear offsets', () => {
    const s = useAppStore.getState();
    const series = computeHistoricalTDEESeries({
      userDoc: s.userDoc!,
      dailyLogs: s.dailyLogs,
      biometrics: s.biometrics,
      endDateKey: s.selectedDate,
      windowDays: 14,
    });
    expect(series).toHaveLength(14);
    const last7 = series.slice(-7).map((p) => p.estimatedTDEE);
    const diffs = last7.slice(1).map((v, i) => v - last7[i]);
    const isExactSyntheticStepOf4 = diffs.every((d) => d === 4);
    expect(isExactSyntheticStepOf4).toBe(false);
  });

  it('renders CustomizeDashboardScreen and toggles HubScreen insight cards via dashboardConfig', () => {
    const customHtml = renderToStaticMarkup(
      React.createElement(CustomizeDashboardScreen, { onBack: () => {} })
    );
    expect(customHtml).toContain('>Customize dashboard</h1>');
    expect(customHtml).toContain('Primary Focus');
    expect(customHtml).toContain('Insights &amp; Analytics');
    expect(customHtml).toContain('Nutrition');

    const defaultHub = renderToStaticMarkup(
      React.createElement(HubScreen, {
        onQuickAction: () => {},
        onOpenAnalytics: () => {},
        onOpenProfile: () => {},
        onOpenCustomize: () => {},
      })
    );
    expect(defaultHub).toContain('7-Day Steps');
    expect(defaultHub).toContain('Closer Look at Your Macros');
    expect(defaultHub).toContain('Tape Measurements');

    const cur = useAppStore.getState().userDoc!;
    useAppStore.getState().saveUserDocument({
      ...cur,
      dashboardConfig: {
        ...DEFAULT_DASHBOARD_CONFIG,
        insights: DEFAULT_DASHBOARD_CONFIG.insights.map((c) =>
          c.id === 'steps_7d' ? { ...c, visible: false } : c
        ),
      },
    });

    const hiddenHub = renderToStaticMarkup(
      React.createElement(HubScreen, {
        onQuickAction: () => {},
        onOpenAnalytics: () => {},
        onOpenProfile: () => {},
        onOpenCustomize: () => {},
      })
    );
    expect(hiddenHub).not.toContain('7-Day Steps');
  });
});
