import React from 'react';
import {
  Barcode,
  Bot,
  Camera,
  Dumbbell,
  FileText,
  Flame,
  Footprints,
  Scale,
  Search,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';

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
  const nutritionActions: { id: QuickActionType; label: string; sub: string; icon: React.ElementType; color: string }[] = [
    { id: 'search_usda', label: 'Search USDA / Whole Foods', sub: '66 lacto-veg + USDA lab data', icon: Search, color: '#00D2FF' },
    { id: 'scan_barcode', label: 'Scan Barcode', sub: 'Live camera + Open Food Facts', icon: Barcode, color: '#10B981' },
    { id: 'ai_meal_photo', label: 'AI Meal Photo', sub: '1024px photo macro estimator', icon: Camera, color: '#F59E0B' },
    { id: 'ai_text_log', label: 'AI Text / Voice Log', sub: 'Natural-language meal parser', icon: Sparkles, color: '#A78BFA' },
    { id: 'label_scan', label: 'Nutrition Label Scan', sub: 'Parse packaged label panels', icon: FileText, color: '#14B8A6' },
    { id: 'recipe_import', label: 'Recipe Builder / Import', sub: 'Parse text/photo + explode', icon: UtensilsCrossed, color: '#F43F5E' },
    { id: 'quick_add', label: 'Quick-Add Macros', sub: 'Direct kcal / P / C / F entry', icon: Zap, color: '#00D2FF' },
    { id: 'quick_edit_day', label: 'Quick-Edit Day Estimate', sub: 'Single daily kcal override', icon: Flame, color: '#94A3B8' },
  ];

  const trainingActions: { id: QuickActionType; label: string; sub: string; icon: React.ElementType; color: string }[] = [
    { id: 'start_workout_coach', label: "Start Today's Workout (Coach Bot)", sub: 'Guided overload & swaps', icon: Bot, color: '#818CF8' },
    { id: 'solo_workout', label: 'Solo Freeform Workout', sub: 'Empty logger, full control', icon: Dumbbell, color: '#A78BFA' },
    { id: 'log_cardio', label: 'Log Cardio & Steps', sub: 'MET burn + daily NEAT', icon: Footprints, color: '#14B8A6' },
    { id: 'log_weight', label: 'Log Weight & Measurements', sub: 'Updates EMA trend weight', icon: Scale, color: '#FBBF24' },
  ];

  const trigger = (action: QuickActionType) => {
    onClose();
    onSelectAction(action);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Quick Capture Dock"
      subtitle="Log nutrition, strength training, cardio, or biometrics in one tap"
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5">
        <div>
          <div className="type-micro-label mb-2.5 text-[#00D2FF]">LOG NUTRITION</div>
          <div className="grid grid-cols-2 gap-2">
            {nutritionActions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => trigger(item.id)}
                className="p-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] text-left flex items-start gap-2.5 transition-colors cursor-pointer"
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${item.color}18`, color: item.color }}
                >
                  <item.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#F3F4F6] leading-tight">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-[#8E95A2] mt-0.5 truncate">{item.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="type-micro-label mb-2.5 text-[#818CF8]">LOG TRAINING & BIOMETRICS</div>
          <div className="grid grid-cols-2 gap-2">
            {trainingActions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => trigger(item.id)}
                className="p-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] text-left flex items-start gap-2.5 transition-colors cursor-pointer"
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${item.color}18`, color: item.color }}
                >
                  <item.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#F3F4F6] leading-tight">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-[#8E95A2] mt-0.5 truncate">{item.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </BottomSheetModal>
  );
};
