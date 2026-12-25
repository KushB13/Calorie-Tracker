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

import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { computeExpenditureChanges, computeHistoricalTDEESeries } from '@/lib/adaptiveEngine';
import { aggregateTelemetrySeries, buildNutritionStackedBars } from '@/lib/analyticsEngine';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import { useAppStore } from '@/store/useAppStore';
import { getLocalDateWindow } from '@/utils/date';

describe('analyticsEngine, historical TDEE, and AnalyticsScreen sub-screens', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
  });

  it('computes historical TDEE points with valid Flux Range bounds and Expenditure changes', () => {
    const s = useAppStore.getState();
    const series = computeHistoricalTDEESeries({
      userDoc: s.userDoc!,
      dailyLogs: s.dailyLogs,
      biometrics: s.biometrics,
      endDateKey: s.selectedDate,
      windowDays: 14,
    });
    expect(series).toHaveLength(14);
    for (const pt of series) {
      expect(Number.isFinite(pt.estimatedTDEE)).toBe(true);
      expect(pt.fluxLow).toBeLessThan(pt.estimatedTDEE);
      expect(pt.fluxHigh).toBeGreaterThan(pt.estimatedTDEE);
      expect(['updating', 'holding']).toContain(pt.status);
    }

    const changes = computeExpenditureChanges(series);
    expect(changes.map((c) => c.label)).toEqual(['3-day', '7-day', '14-day']);
    expect(changes[0].sparkValues.length).toBeGreaterThan(0);
    expect(['increase', 'decrease', 'steady']).toContain(changes[0].direction);
  });

  it('aggregates telemetry series by daily, weekly, and monthly buckets', () => {
    const pts = [
      { date: '2026-12-07', label: 'Dec 7', primary: 180, secondary: 181 },
      { date: '2026-12-08', label: 'Dec 8', primary: 179, secondary: 179 },
      { date: '2026-12-14', label: 'Dec 14', primary: 178, secondary: 178 },
    ];
    expect(aggregateTelemetrySeries(pts, 'daily')).toHaveLength(3);
    const weekly = aggregateTelemetrySeries(pts, 'weekly');
    expect(weekly).toHaveLength(2);
    expect(weekly[0].primary).toBe(179.5);
    expect(weekly[1].primary).toBe(178);

    const monthly = aggregateTelemetrySeries(
      [...pts, { date: '2026-11-30', label: 'Nov 30', primary: 182 }],
      'monthly'
    );
    expect(monthly).toHaveLength(2);
    expect(monthly[0].primary).toBe(182);
    expect(monthly[1].primary).toBe(179);
  });

  it('builds stacked nutrition bar segments and averages logged days weekly', () => {
    const s = useAppStore.getState();
    const keys = getLocalDateWindow(s.selectedDate, 14);
    const daily = buildNutritionStackedBars(s.dailyLogs, keys, 'daily');
    expect(daily).toHaveLength(14);
    const last = daily[daily.length - 1];
    expect(last.carbsKcal).toBeGreaterThan(0);
    expect(last.fatKcal).toBeGreaterThan(0);
    expect(last.proteinKcal).toBeGreaterThan(0);

    const weekly = buildNutritionStackedBars(s.dailyLogs, keys, 'weekly');
    expect(weekly.length).toBeGreaterThanOrEqual(2);
    expect(weekly.length).toBeLessThanOrEqual(3);
  });

  it('renders AnalyticsScreen cleanly in all 3 sub-screen modes', () => {
    const wtHtml = renderToStaticMarkup(
      React.createElement(AnalyticsScreen, { initialView: 'weight_trend', onBack: () => {} })
    );
    expect(wtHtml).toContain('>Weight trend</h1>');

    const expHtml = renderToStaticMarkup(
      React.createElement(AnalyticsScreen, { initialView: 'expenditure', onBack: () => {} })
    );
    expect(expHtml).toContain('>Daily burn</h1>');
    expect(expHtml).toContain('How it changed');
    expect(expHtml).toContain('The lighter band shows how sure the number is.');

    const nutHtml = renderToStaticMarkup(
      React.createElement(AnalyticsScreen, { initialView: 'nutrition', onBack: () => {} })
    );
    expect(nutHtml).toContain('>Food</h1>');
    expect(nutHtml).toContain('Average day');
  });
});
