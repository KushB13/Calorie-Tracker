import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { moveListItem, resolveDashboardConfig } from '@/lib/dashboardConfig';
import type {
  DashboardConfig,
  InsightCardId,
  NutritionBarId,
  PrimaryFocusWidgetId,
} from '@/types';

export interface CustomizeDashboardScreenProps {
  onBack: () => void;
}

const PRIMARY_META: Record<PrimaryFocusWidgetId, { title: string; color: string }> = {
  weekly_nutrition: { title: 'Weekly Nutrition', color: 'var(--color-calories)' },
  training_pulse: { title: 'Training & Movement', color: 'var(--color-trend)' },
  micronutrients: { title: '84 Micronutrients', color: 'var(--color-carbs)' },
};

const INSIGHT_META: Record<InsightCardId, { title: string; color: string }> = {
  expenditure: { title: 'Expenditure', color: 'var(--color-expenditure)' },
  weight_trend: { title: 'Weight Trend', color: 'var(--color-trend)' },
  steps_7d: { title: '7-Day Steps', color: 'var(--color-expenditure)' },
  macro_split: { title: 'Closer Look at Your Macros', color: 'var(--color-protein)' },
  tape_measurements: { title: 'Tape Measurements', color: 'var(--color-carbs)' },
  strength_split: { title: 'Strength Split', color: 'var(--color-trend)' },
  micros_84: { title: '84 Micros', color: 'var(--color-carbs)' },
  energy_balance: { title: 'Energy Balance', color: 'var(--color-calories)' },
};

const NUTRITION_META: Record<NutritionBarId, { title: string; color: string }> = {
  calories: { title: 'Calories', color: 'var(--color-calories)' },
  protein: { title: 'Protein', color: 'var(--color-protein)' },
  fat: { title: 'Fat', color: 'var(--color-fat)' },
  carbs: { title: 'Carbs', color: 'var(--color-carbs)' },
};


export const CustomizeDashboardScreen: React.FC<CustomizeDashboardScreenProps> = ({ onBack }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [draft, setDraft] = useState<DashboardConfig>(() =>
    resolveDashboardConfig(userDoc.dashboardConfig)
  );

  const visiblePrimaryCount = draft.primaryFocus.filter((w) => w.visible).length;

  const handleSave = () => {
    saveUserDocument({ ...userDoc, dashboardConfig: draft });
    onBack();
  };

  return (
    <div className="min-h-dvh flex flex-col bg-deep">
      <header className="sticky top-0 z-20 bg-canvas/95 backdrop-blur-md border-b border-hairline px-4 h-16 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Dashboard"
          className="w-10 h-10 rounded-full bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-ink cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="mf-display-title text-[18px] text-center truncate">Customize dashboard</h1>
        <button
          type="button"
          onClick={handleSave}
          aria-label="Save dashboard layout"
          className="w-10 h-10 rounded-full bg-ink text-on-ink flex items-center justify-center cursor-pointer shrink-0"
        >
          <Check className="w-5 h-5 stroke-[2.5]" />
        </button>
      </header>

      <div className="flex-1 p-4 space-y-6 pb-16">
        {/* Primary Focus */}
        <section aria-label="Primary Focus" className="space-y-3">
          <h2 className="text-[18px] font-bold text-ink px-0.5">Primary Focus</h2>
          <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4">
            {draft.primaryFocus.map((item, idx) => {
              const meta = PRIMARY_META[item.id];
              const isLastVisible = item.visible && visiblePrimaryCount <= 1;
              return (
                <div
                  key={item.id}
                  className="shrink-0 w-[188px] p-3.5 rounded-2xl bg-surface-1 border border-hairline flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink leading-snug">
                      {meta.title}
                    </span>
                    <InvertedToggleSwitch
                      checked={item.visible}
                      disabled={isLastVisible}
                      label={`Toggle ${meta.title}`}
                      onChange={() =>
                        setDraft((cur) => ({
                          ...cur,
                          primaryFocus: cur.primaryFocus.map((w) =>
                            w.id === item.id ? { ...w, visible: !w.visible } : w
                          ),
                        }))
                      }
                    />
                  </div>

                  {/* Miniature Wireframe Preview */}
                  <div className="h-14 rounded-xl bg-canvas border border-hairline p-2.5 flex items-end gap-1.5">
                    {[42, 68, 54, 88, 72, 60, 80].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-sm"
                        style={{
                          height: `${h}%`,
                          backgroundColor: meta.color,
                          opacity: item.visible ? 0.85 : 0.25,
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${meta.title} left`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          primaryFocus: moveListItem(cur.primaryFocus, idx, -1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.primaryFocus.length - 1}
                      aria-label={`Move ${meta.title} right`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          primaryFocus: moveListItem(cur.primaryFocus, idx, 1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Insights & Analytics */}
        <section aria-label="Insights & Analytics" className="space-y-3">
          <h2 className="text-[18px] font-bold text-ink px-0.5">Insights &amp; Analytics</h2>
          <div className="rounded-2xl bg-surface-1 border border-hairline divide-y divide-hairline">
            {draft.insights.map((item, idx) => {
              const meta = INSIGHT_META[item.id];
              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[14.5px] font-medium text-ink truncate">
                      {meta.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${meta.title} up`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          insights: moveListItem(cur.insights, idx, -1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.insights.length - 1}
                      aria-label={`Move ${meta.title} down`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          insights: moveListItem(cur.insights, idx, 1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <InvertedToggleSwitch
                      checked={item.visible}
                      label={`Toggle ${meta.title}`}
                      onChange={() =>
                        setDraft((cur) => ({
                          ...cur,
                          insights: cur.insights.map((c) =>
                            c.id === item.id ? { ...c, visible: !c.visible } : c
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nutrition */}
        <section aria-label="Nutrition" className="space-y-3">
          <h2 className="text-[18px] font-bold text-ink px-0.5">Nutrition</h2>
          <div className="rounded-2xl bg-surface-1 border border-hairline divide-y divide-hairline">
            {draft.nutritionBars.map((item, idx) => {
              const meta = NUTRITION_META[item.id];
              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[14.5px] font-medium text-ink truncate">
                      {meta.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          nutritionBars: cur.nutritionBars.map((b) =>
                            b.id === item.id
                              ? { ...b, mode: b.mode === 'consumed' ? 'remaining' : 'consumed' }
                              : b
                          ),
                        }))
                      }
                      aria-label={`${meta.title} display mode`}
                      className="min-h-[36px] px-2.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[12.5px] font-semibold text-ink cursor-pointer capitalize"
                    >
                      {item.mode}
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${meta.title} up`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          nutritionBars: moveListItem(cur.nutritionBars, idx, -1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.nutritionBars.length - 1}
                      aria-label={`Move ${meta.title} down`}
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          nutritionBars: moveListItem(cur.nutritionBars, idx, 1),
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-surface-3 disabled:opacity-35 flex items-center justify-center text-ink cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <InvertedToggleSwitch
                      checked={item.visible}
                      label={`Toggle ${meta.title}`}
                      onChange={() =>
                        setDraft((cur) => ({
                          ...cur,
                          nutritionBars: cur.nutritionBars.map((b) =>
                            b.id === item.id ? { ...b, visible: !b.visible } : b
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
