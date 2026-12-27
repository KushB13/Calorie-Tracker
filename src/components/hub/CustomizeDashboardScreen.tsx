import React, { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { DetailHeader } from '@/components/layout/ScreenHeader';
import { Ground } from '@/components/strata/Ground';
import { Rows } from '@/components/strata/Rows';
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

// Names match the rows on Today (docs/design.md)
const PRIMARY_META: Record<PrimaryFocusWidgetId, { title: string; color: string }> = {
  weekly_nutrition: { title: 'Food this week', color: 'calories' },
  training_pulse: { title: 'Training this week', color: 'strength' },
  micronutrients: { title: 'Vitamins and minerals', color: 'carbs' },
};

const INSIGHT_META: Record<InsightCardId, { title: string; color: string }> = {
  expenditure: { title: 'Daily burn', color: 'expenditure' },
  weight_trend: { title: 'Weight trend', color: 'trend' },
  steps_7d: { title: 'Steps', color: 'expenditure' },
  macro_split: { title: 'Macro split', color: 'protein' },
  tape_measurements: { title: 'Measurements', color: 'carbs' },
  strength_split: { title: 'Strength', color: 'strength' },
  micros_84: { title: 'Vitamins and minerals', color: 'carbs' },
  energy_balance: { title: 'Energy balance', color: 'calories' },
};

const NUTRITION_META: Record<NutritionBarId, { title: string; color: string }> = {
  calories: { title: 'Calories', color: 'calories' },
  protein: { title: 'Protein', color: 'protein' },
  fat: { title: 'Fat', color: 'fat' },
  carbs: { title: 'Carbs', color: 'carbs' },
};

/** One thing on Today: a seam of its colour, arrows to move it, a switch to show it. */
const OrderRow: React.FC<{
  title: string;
  color: string;
  visible: boolean;
  isFirst: boolean;
  isLast: boolean;
  locked?: boolean;
  onMove: (by: -1 | 1) => void;
  onToggle: () => void;
  children?: React.ReactNode;
}> = ({ title, color, visible, isFirst, isLast, locked, onMove, onToggle, children }) => (
  <div className="min-h-[64px] py-2.5 flex items-center gap-3">
    <span
      aria-hidden="true"
      className="w-1.5 h-9 rounded-full shrink-0"
      style={{
        backgroundColor: `var(--color-${color})`,
        opacity: visible ? 1 : 0.3,
        transition: 'opacity var(--dur-ui) var(--ease-out-snappy)',
      }}
    />
    <span className="flex-1 min-w-0">
      <span className={`block text-[1rem] font-semibold leading-snug ${visible ? 'text-ink' : 'text-ink-dim'}`}>
        {title}
      </span>
      {children}
    </span>
    <span className="flex items-center shrink-0">
      {([-1, 1] as const).map((by) => (
        <button
          key={by}
          type="button"
          disabled={by === -1 ? isFirst : isLast}
          aria-label={`Move ${title} ${by === -1 ? 'up' : 'down'}`}
          onClick={() => onMove(by)}
          className="mf-press w-10 h-11 inline-flex items-center justify-center text-ink cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed"
        >
          {by === -1 ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
        </button>
      ))}
    </span>
    <InvertedToggleSwitch checked={visible} disabled={locked} label={`Show ${title}`} onChange={onToggle} />
  </div>
);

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

  const toggle = <T extends { id: string; visible: boolean }>(list: T[], id: string) =>
    list.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item));

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <DetailHeader title="Change Today" onBack={onBack} backLabel="Back to Today" />
      <p className="px-5 pt-4 pb-9 text-[1rem] text-ink-dim leading-snug">
        Pick what Today shows and put it in the order you like.
      </p>

      <Ground tone="surface-2" seed={1.4} title="This week" subtitle="At least one stays on">
        <Rows>
          {draft.primaryFocus.map((item, idx) => (
            <OrderRow
              key={item.id}
              {...PRIMARY_META[item.id]}
              visible={item.visible}
              locked={item.visible && visiblePrimaryCount <= 1}
              isFirst={idx === 0}
              isLast={idx === draft.primaryFocus.length - 1}
              onMove={(by) =>
                setDraft((cur) => ({ ...cur, primaryFocus: moveListItem(cur.primaryFocus, idx, by) }))
              }
              onToggle={() =>
                setDraft((cur) => ({ ...cur, primaryFocus: toggle(cur.primaryFocus, item.id) }))
              }
            />
          ))}
        </Rows>
      </Ground>

      <Ground tone="surface-1" seed={2.9} title="Food numbers">
        <Rows>
          {draft.nutritionBars.map((item, idx) => {
            const meta = NUTRITION_META[item.id];
            return (
              <OrderRow
                key={item.id}
                {...meta}
                visible={item.visible}
                isFirst={idx === 0}
                isLast={idx === draft.nutritionBars.length - 1}
                onMove={(by) =>
                  setDraft((cur) => ({ ...cur, nutritionBars: moveListItem(cur.nutritionBars, idx, by) }))
                }
                onToggle={() =>
                  setDraft((cur) => ({ ...cur, nutritionBars: toggle(cur.nutritionBars, item.id) }))
                }
              >
                <button
                  type="button"
                  aria-label={`${meta.title}, shows ${item.mode === 'consumed' ? 'eaten' : 'left'}, tap to change`}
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
                  className="min-h-[36px] -mb-1.5 inline-flex items-center text-[0.875rem] text-ink-dim underline underline-offset-4 decoration-ink/30 cursor-pointer"
                >
                  {item.mode === 'consumed' ? 'Shows eaten' : 'Shows left'}
                </button>
              </OrderRow>
            );
          })}
        </Rows>
      </Ground>

      <Ground tone="canvas-alt" seed={4.5} last title="Your numbers" className="pb-28">
        <Rows>
          {draft.insights.map((item, idx) => (
            <OrderRow
              key={item.id}
              {...INSIGHT_META[item.id]}
              visible={item.visible}
              isFirst={idx === 0}
              isLast={idx === draft.insights.length - 1}
              onMove={(by) =>
                setDraft((cur) => ({ ...cur, insights: moveListItem(cur.insights, idx, by) }))
              }
              onToggle={() => setDraft((cur) => ({ ...cur, insights: toggle(cur.insights, item.id) }))}
            />
          ))}
        </Rows>
      </Ground>

      <div className="sticky bottom-[94px] z-20 bg-deep px-5 pt-3 pb-4">
        <button type="button" onClick={handleSave} className="mf-press mf-btn-white w-full min-h-[52px]">
          Save Today
        </button>
      </div>
    </div>
  );
};
