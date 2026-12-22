import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  computeNextChartIndex,
  computeNextFocusIndex,
  computeNextTabIndex,
  prefersReducedMotion,
} from '@/utils/a11y';
import { SegmentedProgressBar } from '@/components/ui/SegmentedProgressBar';
import { MacroRing } from '@/components/ui/MacroRing';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { InteractiveTelemetryChart } from '@/components/ui/InteractiveTelemetryChart';
import { NutritionStackedChart } from '@/components/analytics/NutritionStackedChart';

const SRC_ROOT = path.resolve(process.cwd(), 'src');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
}

describe('Issue #39 — Accessibility, reduced motion & keyboard navigation', () => {
  it('computes modal focus-trap wrap indices accurately', () => {
    expect(computeNextFocusIndex(0, 0, false)).toBe(-1);
    expect(computeNextFocusIndex(0, 3, false)).toBe(1);
    expect(computeNextFocusIndex(2, 3, false)).toBe(0);
    expect(computeNextFocusIndex(0, 3, true)).toBe(2);
    expect(computeNextFocusIndex(2, 3, true)).toBe(1);
    expect(computeNextFocusIndex(-1, 3, false)).toBe(0);
    expect(computeNextFocusIndex(-1, 3, true)).toBe(2);
  });

  it('computes roving tab indices for ArrowLeft, ArrowRight, Home, and End', () => {
    expect(computeNextTabIndex(0, 3, 'ArrowRight')).toBe(1);
    expect(computeNextTabIndex(2, 3, 'ArrowRight')).toBe(0);
    expect(computeNextTabIndex(0, 3, 'ArrowLeft')).toBe(2);
    expect(computeNextTabIndex(2, 3, 'ArrowLeft')).toBe(1);
    expect(computeNextTabIndex(1, 4, 'Home')).toBe(0);
    expect(computeNextTabIndex(1, 4, 'End')).toBe(3);
    expect(computeNextTabIndex(1, 4, 'Enter')).toBeNull();
  });

  it('computes keyboard chart scrub indices and clears on Escape', () => {
    expect(computeNextChartIndex(null, 5, 'ArrowLeft')).toBe(4);
    expect(computeNextChartIndex(null, 5, 'ArrowRight')).toBe(4);
    expect(computeNextChartIndex(4, 5, 'ArrowRight')).toBe(4);
    expect(computeNextChartIndex(0, 5, 'ArrowLeft')).toBe(0);
    expect(computeNextChartIndex(2, 5, 'ArrowLeft')).toBe(1);
    expect(computeNextChartIndex(2, 5, 'ArrowRight')).toBe(3);
    expect(computeNextChartIndex(2, 5, 'Home')).toBe(0);
    expect(computeNextChartIndex(2, 5, 'End')).toBe(4);
    expect(computeNextChartIndex(2, 5, 'Escape')).toBe('clear');
    expect(computeNextChartIndex(2, 5, 'KeyA')).toBeNull();
  });

  it('safely defaults prefersReducedMotion to false in non-DOM environments', () => {
    expect(prefersReducedMotion()).toBe(false);
  });

  it('pauses Tailwind animate-pulse/spin/bounce/ping under prefers-reduced-motion', () => {
    const css = readRel('index.css');
    const rmBlockIdx = css.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(rmBlockIdx).toBeGreaterThan(-1);
    const rmBlock = css.slice(rmBlockIdx);
    expect(rmBlock).toContain('.animate-pulse');
    expect(rmBlock).toContain('.animate-spin');
    expect(rmBlock).toContain('.animate-bounce');
    expect(rmBlock).toContain('.animate-ping');
    expect(rmBlock).toContain('animation: none !important');
  });

  it('renders ARIA semantics for progress bars, macro rings, segmented controls, steppers, and charts', () => {
    const barHtml = renderToStaticMarkup(
      React.createElement(SegmentedProgressBar, {
        label: 'Protein',
        value: 120,
        target: 160,
        unit: 'g',
        color: '#F5805B',
      })
    );
    expect(barHtml).toContain('role="progressbar"');
    expect(barHtml).toContain('aria-label="Protein"');
    expect(barHtml).toContain('aria-valuenow="120"');
    expect(barHtml).toContain('aria-valuemax="160"');

    const ringHtml = renderToStaticMarkup(
      React.createElement(MacroRing, {
        value: 1800,
        target: 2200,
        label: 'Remaining',
        unit: 'kcal',
      })
    );
    expect(ringHtml).toContain('role="img"');
    expect(ringHtml).toContain('aria-label="Remaining: 1800 of 2200 kcal (400 remaining)"');

    const segHtml = renderToStaticMarkup(
      React.createElement(SegmentedControl<'consumed' | 'remaining'>, {
        value: 'remaining',
        onChange: () => {},
        options: [
          { value: 'consumed', label: 'Consumed' },
          { value: 'remaining', label: 'Remaining' },
        ],
      })
    );
    expect(segHtml).toContain('role="tablist"');
    expect(segHtml).toContain('tabindex="-1"');
    expect(segHtml).toContain('tabindex="0"');

    const stepperHtml = renderToStaticMarkup(
      React.createElement(NumericKeypadStepper, {
        label: 'KCAL',
        value: 350,
        onChange: () => {},
      })
    );
    const forMatch = stepperHtml.match(/<label[^>]*for="([^"]+)"/);
    expect(forMatch).not.toBeNull();
    expect(stepperHtml).toContain(`id="${forMatch![1]}"`);

    const lineChartHtml = renderToStaticMarkup(
      React.createElement(InteractiveTelemetryChart, {
        primaryLabel: 'Weight Trend',
        data: [
          { date: '2026-12-20', label: 'Dec 20', primary: 180 },
          { date: '2026-12-21', label: 'Dec 21', primary: 179.8 },
        ],
      })
    );
    expect(lineChartHtml).toContain('role="img"');
    expect(lineChartHtml).toContain('tabindex="0"');

    const stackedChartHtml = renderToStaticMarkup(
      React.createElement(NutritionStackedChart, {
        data: [
          {
            date: '2026-12-21',
            label: 'Dec 21',
            carbsKcal: 800,
            fatKcal: 500,
            proteinKcal: 600,
            quickAddKcal: 0,
            totalKcal: 1900,
            proteinG: 150,
          },
        ],
      })
    );
    expect(stackedChartHtml).toContain('role="img"');
    expect(stackedChartHtml).toContain('tabindex="0"');
  });

  it('enforces key Issue #39 accessibility & reduced-motion component contracts', () => {
    const dial = readRel('components/ui/HorizontalRulerDial.tsx');
    expect(dial).toContain('prefersReducedMotion()');

    const sheet = readRel('components/ui/BottomSheetModal.tsx');
    expect(sheet).toContain('useModalFocusTrap');
    expect(sheet).toContain('data-testid="sheet-drag-handle"');
    expect(sheet).toContain('setPointerCapture');

    const foodLogger = readRel('components/nutrition/FoodLoggerSheet.tsx');
    expect(foodLogger).toContain('useModalFocusTrap');
    expect(foodLogger).toContain('role="tablist"');
    expect(foodLogger).toContain('role="tab"');
    const earlyReturnIdx = foodLogger.indexOf('if (!open || !userDoc) return null;');
    expect(earlyReturnIdx).toBeGreaterThan(-1);
    expect(foodLogger.slice(0, earlyReturnIdx)).toContain('useModalFocusTrap(');
    expect(foodLogger.slice(earlyReturnIdx)).not.toContain('useModalFocusTrap(');

    const profile = readRel('components/profile/ProfileLabScreen.tsx');
    expect(profile).not.toContain('className="hidden"');
    expect(profile).toContain('className="sr-only"');
    expect(profile).toContain('htmlFor="profile-goal-weight"');

    const appShell = readRel('components/layout/AppShell.tsx');
    expect(appShell).toContain("aria-current={active ? 'page' : undefined}");
    for (const tab of ['hub', 'nutrition', 'fitness', 'analytics']) {
      expect(appShell).toContain(`active={activeTab === '${tab}'}`);
    }
    expect(appShell).toContain('role="img"');

    const auth = readRel('components/AuthGate.tsx');
    expect(auth).toContain('htmlFor="auth-email"');
    expect(auth).toContain('role="alert"');

    const micro = readRel('components/nutrition/MicronutrientPanel.tsx');
    expect(micro).toContain('aria-expanded=');
    expect(micro).toContain('aria-label="Filter 84 nutrients"');

    const hub = readRel('components/hub/HubScreen.tsx');
    expect(hub).toContain('aria-pressed={active}');

    const onboarding = readRel('components/onboarding/OnboardingWizard.tsx');
    expect(onboarding).toContain('role="radiogroup"');
    expect(onboarding).toContain('role="radio"');
    expect(onboarding).toContain('aria-checked={selected}');

    const coach = readRel('components/coach/CoachSheet.tsx');
    expect(coach).toContain('visualViewport');
    expect(coach).toContain('useModalFocusTrap');
  });
});
