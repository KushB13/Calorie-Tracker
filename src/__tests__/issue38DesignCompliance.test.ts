import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { WeekPlan } from '@/components/strata/WeekPlan';
import { CheckInCountdownHero } from '@/components/strategy/CheckInCountdownHero';
import { NutritionStackedChart } from '@/components/analytics/NutritionStackedChart';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const COMPONENTS_ROOT = path.join(SRC_ROOT, 'components');

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      out.push(...listFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
}

describe('Issue #38 — Design system token, contrast & tap-target compliance', () => {
  it('renders InvertedToggleSwitch with 48x28 track and 36px minimum hit target', () => {
    const onHtml = renderToStaticMarkup(
      React.createElement(InvertedToggleSwitch, {
        checked: true,
        label: 'Test Toggle',
        onChange: () => {},
      })
    );
    expect(onHtml).toContain('role="switch"');
    expect(onHtml).toContain('aria-checked="true"');
    expect(onHtml).toContain('min-h-[36px]');
    expect(onHtml).toContain('w-[48px] h-[28px]');
    expect(onHtml).toContain('bg-on-ink translate-x-5');

    const offHtml = renderToStaticMarkup(
      React.createElement(InvertedToggleSwitch, {
        checked: false,
        label: 'Test Toggle',
        onChange: () => {},
      })
    );
    expect(offHtml).toContain('aria-checked="false"');
    expect(offHtml).toContain('min-h-[36px]');
    expect(offHtml).toContain('bg-ink/20');
    expect(offHtml).toContain('bg-ink translate-x-0');
  });

  it('enforces min-h-[36px] on SegmentedControl in both sm and md sizes', () => {
    for (const size of ['sm', 'md'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(SegmentedControl<'a' | 'b'>, {
          size,
          value: 'a',
          onChange: () => {},
          options: [
            { value: 'a', label: 'Consumed' },
            { value: 'b', label: 'Remaining' },
          ],
        })
      );
      expect(html).toContain('min-h-[36px]');
    }
  });

  it('renders compact NumericKeypadStepper buttons at 36px width (w-9)', () => {
    const html = renderToStaticMarkup(
      React.createElement(NumericKeypadStepper, {
        value: 100,
        onChange: () => {},
        compact: true,
        label: 'KCAL',
      })
    );
    expect(html).toContain('w-9');
    expect(html).not.toContain('w-8');
  });

  it('keeps the numbers in the week of targets short and on one line', () => {
    const html = renderToStaticMarkup(
      React.createElement(WeekPlan, {
        macroTargets: {
          calories: 2400,
          proteinG: 180,
          fatG: 75,
          carbsG: 251,
        },
        calorieCyclingEnabled: false,
        splitDays: [],
      })
    );
    expect(html).toContain('>180g<');
    expect(html).toContain('>75g<');
    expect(html).toContain('>251g<');
    expect(html).toContain('>2,400<');
    expect(html.match(/>180g</g)).toHaveLength(7);
    expect(html).toContain('whitespace-nowrap');
  });

  it('uses WCAG AA compliant dimmed ink on the light Check in circle', () => {
    const html = renderToStaticMarkup(
      React.createElement(CheckInCountdownHero, {
        checkInDay: 'Sunday',
        onOpenCheckIn: () => {},
        countdown: {
          isCheckInReady: true,
          daysUntilCheckIn: 0,
          checkInProgressPct: 100,
          goalProgressPct: 45,
          nextCheckInDateKey: '2026-12-27',
          latestCheckInDateKey: null,
        },
      })
    );
    expect(html).toContain('text-on-ink-dim');
    expect(html).not.toContain('text-ink-faint');
  });

  it('renders NutritionStackedChart cleanly without throwing', () => {
    const html = renderToStaticMarkup(
      React.createElement(NutritionStackedChart, {
        data: [
          {
            date: '2026-12-21',
            label: 'Dec 21',
            carbsKcal: 800,
            fatKcal: 500,
            proteinKcal: 600,
            quickAddKcal: 100,
            totalKcal: 2000,
            proteinG: 150,
          },
        ],
      })
    );
    expect(html).toContain('aria-label="Nutrition stacked bars chart"');
  });

  it('keeps sub-12px text and native range sliders out of src/components/', () => {
    const tinyFont = /text-\[(9|10|11)(\.[0-9]+)?px\]/;
    const violations: string[] = [];

    for (const file of listFiles(COMPONENTS_ROOT)) {
      const text = fs.readFileSync(file, 'utf8');
      const rel = path.relative(process.cwd(), file);
      const fontMatch = text.match(tinyFont);
      if (fontMatch) violations.push(`${rel}: sub-12px font ${fontMatch[0]}`);
      if (/type=["']range["']/.test(text)) violations.push(`${rel}: native range slider`);
    }

    expect(violations).toEqual([]);
  });

  it('enforces key Issue #38 component-level invariants', () => {
    const foodLogger = readRel('components/nutrition/FoodLoggerSheet.tsx');
    expect(foodLogger).not.toMatch(/type=["']checkbox["']/);
    expect(foodLogger).toContain('InvertedToggleSwitch');
    expect(foodLogger).not.toContain('grid-cols-5 gap-1.5');
    expect(foodLogger).toContain('recipeError');
    expect(foodLogger).toContain('quickLogToast');
    expect(foodLogger).toContain('Add this food yourself');
    const earlyReturnIdx = foodLogger.indexOf('if (!present || !userDoc) return null;');
    expect(earlyReturnIdx).toBeGreaterThan(-1);
    expect(foodLogger.slice(earlyReturnIdx)).not.toMatch(
      /\buse(Effect|LayoutEffect|State|Memo|Callback|Ref)\s*\(/
    );

    const nutritionScreen = readRel('components/nutrition/NutritionScreen.tsx');
    expect(nutritionScreen).toContain('setDayQuickEstimate(selectedDate, undefined)');
    expect(nutritionScreen).toContain('CoreSample');
    expect(nutritionScreen).toContain('food score ${score.score}');

    const quickDock = readRel('components/layout/QuickActionDock.tsx');
    expect(quickDock).not.toContain('66 lacto-veg + USDA');
    expect(quickDock).not.toContain('1024px vision estimator');

    const bodyHealth = readRel('components/analytics/BodyHealthScoreCard.tsx');
    expect(bodyHealth).not.toContain('Math.abs(log.dailyTotals.calories');

    const strategy = readRel('components/strategy/StrategyScreen.tsx');
    expect(strategy).toContain("ci.status === 'accepted'");
    expect(strategy).not.toContain('h-8 inline-flex items-center px-3');

    const balance = readRel('components/hub/EnergyBalanceDetail.tsx');
    expect(balance).toContain('secondaryDashed');
    expect(balance).toContain('barsSharePrimaryScale');

    const plateCalc = readRel('components/fitness/PlateCalculatorModal.tsx');
    expect(plateCalc).toContain('min-w-[36px]');

    const historyModal = readRel('components/fitness/WorkoutHistoryDetailModal.tsx');
    expect(historyModal).toContain('w-14 shrink-0');

    const activeLogger = readRel('components/fitness/ActiveWorkoutLogger.tsx');
    expect(activeLogger).toContain('w-[68px] h-[68px]');
    expect(activeLogger).toContain('w-9 h-9 rounded-full flex items-center justify-center');
    expect(activeLogger).toContain('sticky top-0 z-20');

    const appShell = readRel('components/layout/AppShell.tsx');
    expect(appShell).toMatch(/onClick={stopRestTimer} className="[^"]*mf-chip/);
    const chip = readRel('index.css').match(/\.mf-chip \{[^}]*\}/)![0];
    expect(Number(chip.match(/height: (\d+)px/)![1])).toBeGreaterThanOrEqual(36);
  });
});
