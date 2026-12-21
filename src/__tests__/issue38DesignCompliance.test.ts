import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { MacroColumnsGrid } from '@/components/ui/MacroColumnsGrid';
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
    expect(onHtml).toContain('bg-white justify-end');

    const offHtml = renderToStaticMarkup(
      React.createElement(InvertedToggleSwitch, {
        checked: false,
        label: 'Test Toggle',
        onChange: () => {},
      })
    );
    expect(offHtml).toContain('aria-checked="false"');
    expect(offHtml).toContain('bg-[#2A2A2A] border border-[#444444] justify-start');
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

  it('keeps MacroColumnsGrid labels compact and non-wrapping for 360px viewports', () => {
    const html = renderToStaticMarkup(
      React.createElement(MacroColumnsGrid, {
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
    expect(html).toContain('180P');
    expect(html).toContain('75F');
    expect(html).toContain('251C');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('gap-1 ');
  });

  it('uses WCAG AA compliant dark gray text on pure-white CHECK IN ready circle', () => {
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
    expect(html).toContain('text-[#595959]');
    expect(html).not.toContain('text-[#7A7A7A]');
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

  it('eliminates non-RIR reds and off-palette hex drifts across src/components/', () => {
    const bannedHex =
      /#(1C1C1C|2D2D2D|2C2C2C|1F1F1F|202020|3E3E3E|4E4E4E|5C6673|4A5568|64748B|65C486|FBBF24|EF4444|DC2626|F87171)\b/i;
    const tinyFont = /text-\[(9|10|11)(\.[0-9]+)?px\]/;
    const violations: string[] = [];

    for (const file of listFiles(COMPONENTS_ROOT)) {
      const text = fs.readFileSync(file, 'utf8');
      const rel = path.relative(process.cwd(), file);
      const hexMatch = text.match(bannedHex);
      if (hexMatch) violations.push(`${rel}: off-palette hex ${hexMatch[0]}`);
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
    expect(foodLogger).toContain('Create Custom Food');
    const earlyReturnIdx = foodLogger.indexOf('if (!open || !userDoc) return null;');
    expect(earlyReturnIdx).toBeGreaterThan(-1);
    expect(foodLogger.slice(earlyReturnIdx)).not.toMatch(
      /\buse(Effect|LayoutEffect|State|Memo|Callback|Ref)\s*\(/
    );

    const nutritionScreen = readRel('components/nutrition/NutritionScreen.tsx');
    expect(nutritionScreen).toContain('setDayQuickEstimate(selectedDate, undefined)');
    expect(nutritionScreen).toContain('FoodCategoryIllustration');
    expect(nutritionScreen).toContain('{groupP}P');

    const quickDock = readRel('components/layout/QuickActionDock.tsx');
    expect(quickDock).not.toContain('66 lacto-veg + USDA');
    expect(quickDock).not.toContain('1024px vision estimator');

    const bodyHealth = readRel('components/analytics/BodyHealthScoreCard.tsx');
    expect(bodyHealth).not.toContain('Math.abs(log.dailyTotals.calories');

    const buddyRoamer = readRel('components/buddy/BuddyRoamer.tsx');
    expect(buddyRoamer).toContain("posPct < 28");
    expect(buddyRoamer).toContain("posPct > 72");

    const strategy = readRel('components/strategy/StrategyScreen.tsx');
    expect(strategy).toContain("ci.status === 'accepted'");
    expect(strategy).not.toContain('h-8 inline-flex items-center px-3');

    const hub = readRel('components/hub/HubScreen.tsx');
    expect(hub).toContain('bottom-[78%]');
    expect(hub).toContain('secondaryDashed');
    expect(hub).toContain('barsSharePrimaryScale');

    const plateCalc = readRel('components/fitness/PlateCalculatorModal.tsx');
    expect(plateCalc).toContain('min-w-[36px]');

    const historyModal = readRel('components/fitness/WorkoutHistoryDetailModal.tsx');
    expect(historyModal).toContain('w-14 shrink-0');

    const activeLogger = readRel('components/fitness/ActiveWorkoutLogger.tsx');
    expect(activeLogger).toContain('w-[68px] h-[68px]');
    expect(activeLogger).toContain('w-9 h-9 rounded-full flex items-center justify-center');
    expect(activeLogger).toContain('sticky top-0 z-20');

    const appShell = readRel('components/layout/AppShell.tsx');
    expect(appShell).toContain('min-h-[36px] px-3 rounded-full hover:bg-[#343434]');
  });
});
