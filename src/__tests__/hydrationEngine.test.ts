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

import { HydrationCard } from '@/components/nutrition/HydrationCard';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import {
  DEFAULT_WATER_TARGET_ML,
  computeHydrationProgress,
  getHydrationPresets,
  getHydrationStepMl,
  parseCustomWaterAmountToMl,
  resolveDailyWaterTargetMl,
} from '@/lib/hydrationEngine';
import { useAppStore } from '@/store/useAppStore';
import { flOzToMl, mlToFlOz, waterUnitLabel } from '@/utils/units';

describe('hydrationEngine and HydrationCard', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
  });

  it('converts fl oz and ml cleanly and exposes unit labels', () => {
    expect(mlToFlOz(flOzToMl(16))).toBe(16);
    expect(mlToFlOz(flOzToMl(8))).toBe(8);
    expect(waterUnitLabel('imperial')).toBe('fl oz');
    expect(waterUnitLabel('metric')).toBe('ml');
  });

  it('resolves water target with priority: profile.waterTargetMl > hydrationBaseline > weight > default', () => {
    const base = build14DaySampleWorkspace().userDoc!;

    expect(
      resolveDailyWaterTargetMl({
        profile: { ...base.profile, waterTargetMl: 3400 },
        onboardingAnswers: { hydrationBaseline: '2500' },
      })
    ).toBe(3400);

    expect(
      resolveDailyWaterTargetMl({
        profile: { ...base.profile, waterTargetMl: undefined },
        onboardingAnswers: { hydrationBaseline: '3200' },
      })
    ).toBe(3200);

    expect(
      resolveDailyWaterTargetMl({
        profile: { ...base.profile, waterTargetMl: undefined, currentWeightKg: 80 },
        onboardingAnswers: {},
      })
    ).toBe(2800);

    expect(
      resolveDailyWaterTargetMl({
        profile: { ...base.profile, waterTargetMl: undefined, currentWeightKg: 0 },
        onboardingAnswers: {},
      })
    ).toBe(DEFAULT_WATER_TARGET_ML);
  });

  it('returns unit-aware presets and step sizes', () => {
    const imp = getHydrationPresets('imperial');
    expect(imp.map((p) => p.label)).toEqual(['+8 fl oz', '+16 fl oz', '+24 fl oz']);
    expect(getHydrationStepMl('imperial')).toBe(flOzToMl(8));

    const met = getHydrationPresets('metric');
    expect(met.map((p) => p.label)).toEqual(['+250 ml', '+500 ml', '+750 ml']);
    expect(getHydrationStepMl('metric')).toBe(250);
  });

  it('computes adherence-neutral progress and clamps pct at 100%', () => {
    expect(computeHydrationProgress(1250, 2500)).toEqual({
      currentMl: 1250,
      targetMl: 2500,
      remainingMl: 1250,
      pct: 50,
    });
    expect(computeHydrationProgress(-100, 2500)).toEqual({
      currentMl: 0,
      targetMl: 2500,
      remainingMl: 2500,
      pct: 0,
    });
    expect(computeHydrationProgress(3100, 2500)).toEqual({
      currentMl: 3100,
      targetMl: 2500,
      remainingMl: 0,
      pct: 100,
    });
  });

  it('parses custom hydration amounts accurately for both unit systems', () => {
    expect(parseCustomWaterAmountToMl(0, 'imperial')).toBe(0);
    expect(parseCustomWaterAmountToMl(-10, 'metric')).toBe(0);
    expect(parseCustomWaterAmountToMl(Number.NaN, 'metric')).toBe(0);
    expect(parseCustomWaterAmountToMl(12, 'imperial')).toBe(flOzToMl(12));
    expect(parseCustomWaterAmountToMl(330, 'metric')).toBe(330);
  });

  it('renders HydrationCard in imperial (fl oz) and metric (ml) without hardcoded +250ml in imperial', () => {
    const imperialHtml = renderToStaticMarkup(React.createElement(HydrationCard));
    expect(imperialHtml).toContain('aria-label="Water"');
    expect(imperialHtml).toContain('fl oz');
    expect(imperialHtml).toContain('+8 fl oz');
    expect(imperialHtml).not.toContain('+250ml');

    const cur = useAppStore.getState().userDoc!;
    useAppStore.getState().saveUserDocument({
      ...cur,
      profile: { ...cur.profile, unitSystem: 'metric' },
    });
    const metricHtml = renderToStaticMarkup(React.createElement(HydrationCard));
    expect(metricHtml).toContain('ml');
    expect(metricHtml).toContain('+250 ml');
  });
});
