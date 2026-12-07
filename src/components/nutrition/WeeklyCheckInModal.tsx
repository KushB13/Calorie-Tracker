import React, { useMemo } from 'react';
import { ArrowRight, Check, Pause, ShieldCheck } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { MacroRing } from '@/components/ui/MacroRing';
import { useAppStore } from '@/store/useAppStore';
import { generateWeeklyCheckIn } from '@/lib/adaptiveEngine';

export interface WeeklyCheckInModalProps {
  open: boolean;
  onClose: () => void;
}

export const WeeklyCheckInModal: React.FC<WeeklyCheckInModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const saveCheckIn = useAppStore((s) => s.saveCheckIn);

  const proposal = useMemo(() => {
    if (!userDoc) return null;
    return generateWeeklyCheckIn({
      userDoc,
      dailyLogs,
      biometrics,
      dateKey: selectedDate,
    });
  }, [userDoc, dailyLogs, biometrics, selectedDate]);

  if (!proposal || !userDoc) return null;

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Weekly Check-In"
      subtitle={`Adherence-Neutral Review • ${proposal.date}`}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#222222] border border-[#2E2E2E]">
          <MacroRing
            value={proposal.confidenceScore}
            target={100}
            size={92}
            strokeWidth={7}
            color="#A882F6"
            label="confidence"
            showRemaining={false}
          />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-white">Adaptive Expenditure Update</div>
            <p className="text-[12px] text-[#BDBDBD] leading-relaxed">{proposal.rationale}</p>
            <div className="text-[11px] font-mono-telemetry text-[#8E8E8E]">
              {proposal.loggedDaysCount} intake days • {proposal.weighInDaysCount} weigh-ins
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-[#222222] border border-[#2E2E2E]">
            <div className="text-[10.5px] uppercase text-[#9E9E9E] mb-1">Expenditure</div>
            <div className="flex items-center gap-1.5 font-mono-telemetry">
              <span className="text-[13px] text-[#9E9E9E]">{proposal.previousTDEE}</span>
              <ArrowRight className="w-3 h-3 text-[#7A7A7A]" />
              <span className="text-[16px] font-bold text-[#E87E5D]">{proposal.newTDEE}</span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#222222] border border-[#2E2E2E]">
            <div className="text-[10.5px] uppercase text-[#9E9E9E] mb-1">Daily Target</div>
            <div className="flex items-center gap-1.5 font-mono-telemetry">
              <span className="text-[16px] font-bold text-[#5B9DF9]">
                {proposal.deltaCalories >= 0 ? '+' : ''}
                {proposal.deltaCalories} kcal
              </span>
              <span className="text-[12px] text-[#9E9E9E]">
                ({proposal.newMacroTargets.calories})
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Protein', prev: proposal.previousMacroTargets.proteinG, next: proposal.newMacroTargets.proteinG, color: '#F5805B' },
            { label: 'Fat', prev: proposal.previousMacroTargets.fatG, next: proposal.newMacroTargets.fatG, color: '#F8D053' },
            { label: 'Carbs', prev: proposal.previousMacroTargets.carbsG, next: proposal.newMacroTargets.carbsG, color: '#50B87F' },
          ].map((m) => (
            <div key={m.label} className="p-3 rounded-xl bg-[#242424] text-center">
              <div className="text-[10.5px] uppercase text-[#9E9E9E]">{m.label}</div>
              <div className="text-[15px] font-bold font-mono-telemetry mt-0.5" style={{ color: m.color }}>
                {m.next}g
              </div>
              <div className="text-[10.5px] font-mono-telemetry text-[#8E8E8E]">
                {m.next - m.prev >= 0 ? '+' : ''}
                {m.next - m.prev}g
              </div>
            </div>
          ))}
        </div>

        {proposal.safetyFloorClamped && (
          <div className="p-3 rounded-xl bg-[#163360] text-white flex items-center gap-2 text-[12px]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Calorie floor protected at {proposal.newMacroTargets.safetyFloorKcal} kcal/day.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              saveCheckIn({ ...proposal, status: 'held' }, false);
              onClose();
            }}
            className="h-11 rounded-xl bg-[#2B2B2B] hover:bg-[#363636] text-white font-medium text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-4 h-4" /> Hold
          </button>
          <button
            type="button"
            onClick={() => {
              saveCheckIn({ ...proposal, status: 'accepted' }, true);
              onClose();
            }}
            className="h-11 mf-btn-white text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" /> Accept
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
