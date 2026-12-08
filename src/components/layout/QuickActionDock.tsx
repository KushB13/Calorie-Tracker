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
    { id: 'search_usda', label: 'Search Foods', sub: '66 lacto-veg + USDA', icon: Search, color: '#5B9DF9' },
    { id: 'scan_barcode', label: 'Scan Barcode', sub: 'Camera + Open Food Facts', icon: Barcode, color: '#50B87F', configKey: 'showBarcode' },
    { id: 'ai_text_log', label: 'AI Text Log', sub: 'Natural-language parser', icon: Sparkles, color: '#A882F6', configKey: 'showAiText' },
    { id: 'ai_meal_photo', label: 'AI Meal Photo', sub: '1024px vision estimator', icon: Camera, color: '#F8D053', configKey: 'showAiPhoto' },
    { id: 'label_scan', label: 'Label Scan', sub: 'Nutrition Facts OCR', icon: FileText, color: '#F5805B', configKey: 'showAiPhoto' },
    { id: 'recipe_import', label: 'Recipes', sub: 'Build, import & explode', icon: UtensilsCrossed, color: '#50B87F' },
    { id: 'quick_add', label: 'Quick Add', sub: 'Direct kcal / P / F / C', icon: Zap, color: '#5B9DF9', configKey: 'showQuickAdd' },
    { id: 'quick_edit_day', label: 'Day Estimate', sub: 'Single kcal override', icon: Flame, color: '#BDBDBD', configKey: 'showQuickAdd' },
  ];

  const allTrainingActions: {
    id: QuickActionType;
    label: string;
    sub: string;
    icon: React.ElementType;
    color: string;
    configKey?: keyof ShortcutsConfig;
  }[] = [
    { id: 'start_workout_coach', label: 'Start Workout', sub: 'Scheduled split session', icon: Play, color: '#5B9DF9', configKey: 'showWorkout' },
    { id: 'solo_workout', label: 'Solo Session', sub: 'Freeform strength log', icon: Dumbbell, color: '#A882F6', configKey: 'showWorkout' },
    { id: 'log_cardio', label: 'Cardio & Steps', sub: 'MET burn + daily NEAT', icon: Footprints, color: '#50B87F', configKey: 'showCardio' },
    { id: 'log_weight', label: 'Weigh-In', sub: 'Updates EMA trend', icon: Scale, color: '#F8D053', configKey: 'showWeight' },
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
      subtitle="Customized via Profile → Prefs • Log nutrition, training & biometrics"
    >
      <div className="space-y-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9E9E9E] mb-2">
            Log Nutrition
          </div>
          <div className="grid grid-cols-2 gap-2">
            {nutritionActions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => trigger(item.id)}
                className="p-3 rounded-xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2E2E2E] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${item.color}20`, color: item.color }}
                >
                  <item.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-white leading-tight truncate">
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-[#9E9E9E] mt-0.5 truncate">{item.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {trainingActions.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9E9E9E] mb-2">
              Log Training &amp; Biometrics
            </div>
            <div className="grid grid-cols-2 gap-2">
              {trainingActions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => trigger(item.id)}
                  className="p-3 rounded-xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2E2E2E] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${item.color}20`, color: item.color }}
                  >
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-white leading-tight truncate">
                      {item.label}
                    </div>
                    <div className="text-[10.5px] text-[#9E9E9E] mt-0.5 truncate">{item.sub}</div>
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
