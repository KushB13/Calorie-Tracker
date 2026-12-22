import React from 'react';
import {
  Barcode,
  Camera,
  Dumbbell,
  FileText,
  Flame,
  Footprints,
  Play,
  Scale,
  Search,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { useAppStore } from '@/store/useAppStore';
import type { ShortcutsConfig } from '@/types';

export type QuickActionType =
  | 'scan_barcode'
  | 'ai_meal_photo'
  | 'ai_text_log'
  | 'label_scan'
  | 'recipe_import'
  | 'search_usda'
  | 'quick_add'
  | 'quick_edit_day'
  | 'start_workout_coach'
  | 'solo_workout'
  | 'log_cardio'
  | 'log_weight';

export interface QuickActionDockProps {
  open: boolean;
  onClose: () => void;
  onSelectAction: (action: QuickActionType) => void;
}

export const QuickActionDock: React.FC<QuickActionDockProps> = ({
  open,
  onClose,
  onSelectAction,
}) => {
  const shortcuts = useAppStore((s) => s.userDoc?.shortcutsConfig);

  const isEnabled = (key?: keyof ShortcutsConfig): boolean => {
    if (!key || !shortcuts) return true;
    return shortcuts[key] !== false;
  };

  const allNutritionActions: {
    id: QuickActionType;
    label: string;
    sub: string;
    icon: React.ElementType;
    color: string;
    configKey?: keyof ShortcutsConfig;
  }[] = [
    { id: 'search_usda', label: 'Search Foods', sub: 'Whole foods + USDA', icon: Search, color: 'var(--color-calories)' },
    { id: 'scan_barcode', label: 'Scan Barcode', sub: 'Camera + Open Food Facts', icon: Barcode, color: 'var(--color-carbs)', configKey: 'showBarcode' },
    { id: 'ai_text_log', label: 'AI Text Log', sub: 'Natural-language parser', icon: Sparkles, color: 'var(--color-trend)', configKey: 'showAiText' },
    { id: 'ai_meal_photo', label: 'AI Meal Photo', sub: 'Photo meal estimator', icon: Camera, color: 'var(--color-fat)', configKey: 'showAiPhoto' },
    { id: 'label_scan', label: 'Label Scan', sub: 'Nutrition Facts OCR', icon: FileText, color: 'var(--color-protein)', configKey: 'showAiPhoto' },
    { id: 'recipe_import', label: 'Recipes', sub: 'Build, import & explode', icon: UtensilsCrossed, color: 'var(--color-carbs)' },
    { id: 'quick_add', label: 'Quick Add', sub: 'Direct kcal / P / F / C', icon: Zap, color: 'var(--color-calories)', configKey: 'showQuickAdd' },
    { id: 'quick_edit_day', label: 'Day Estimate', sub: 'Single kcal override', icon: Flame, color: 'var(--color-ink-dim)', configKey: 'showQuickAdd' },
  ];

  const allTrainingActions: {
    id: QuickActionType;
    label: string;
    sub: string;
    icon: React.ElementType;
    color: string;
    configKey?: keyof ShortcutsConfig;
  }[] = [
    { id: 'start_workout_coach', label: 'Start Workout', sub: 'Scheduled split session', icon: Play, color: 'var(--color-calories)', configKey: 'showWorkout' },
    { id: 'solo_workout', label: 'Solo Session', sub: 'Freeform strength log', icon: Dumbbell, color: 'var(--color-trend)', configKey: 'showWorkout' },
    { id: 'log_cardio', label: 'Cardio & Steps', sub: 'MET burn + daily NEAT', icon: Footprints, color: 'var(--color-carbs)', configKey: 'showCardio' },
    { id: 'log_weight', label: 'Weigh-In', sub: 'Updates EMA trend', icon: Scale, color: 'var(--color-fat)', configKey: 'showWeight' },
  ];

  const nutritionActions = allNutritionActions.filter((a) => isEnabled(a.configKey));
  const trainingActions = allTrainingActions.filter((a) => isEnabled(a.configKey));

  const trigger = (action: QuickActionType) => {
    onClose();
    onSelectAction(action);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Quick Capture"
    >
      <div className="space-y-4">
        <div>
          <div className="text-[15.5px] font-semibold text-ink mb-2.5">
            Log Nutrition
          </div>
          <div className="grid grid-cols-2 gap-2">
            {nutritionActions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => trigger(item.id)}
                title={item.sub}
                className="min-h-[60px] px-3 py-2.5 rounded-[14px] bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex items-center gap-3 transition-colors cursor-pointer"
              >
                <div
                  className="w-10 h-10 rounded-xl bg-surface-inset border border-edge flex items-center justify-center shrink-0"
                  style={{ color: item.color }}
                >
                  <item.icon className="w-5 h-5" />
                </div>
                <div className="text-[14.5px] font-semibold text-ink leading-tight min-w-0">
                    {item.label}
                </div>
              </button>
            ))}
          </div>
        </div>

        {trainingActions.length > 0 && (
          <div>
            <div className="text-[15.5px] font-semibold text-ink mb-2.5">
              Log Training &amp; Biometrics
            </div>
            <div className="grid grid-cols-2 gap-2">
              {trainingActions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => trigger(item.id)}
                  title={item.sub}
                className="min-h-[60px] px-3 py-2.5 rounded-[14px] bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div
                    className="w-10 h-10 rounded-xl bg-surface-inset border border-edge flex items-center justify-center shrink-0"
                    style={{ color: item.color }}
                  >
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div className="text-[14.5px] font-semibold text-ink leading-tight min-w-0">
                      {item.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
};
