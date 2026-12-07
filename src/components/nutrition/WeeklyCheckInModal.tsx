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

  const handleAccept = () => {
    saveCheckIn({ ...proposal, status: 'accepted' }, true);
    onClose();
  };

  const handleHold = () => {
    saveCheckIn({ ...proposal, status: 'held' }, false);
    onClose();
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Weekly Adaptive Coach Check-In"
      subtitle={`Adherence-Neutral Telemetry Review • ${proposal.date}`}
    >
      <div className="space-y-4">
        {/* Confidence & Logging Summary */}
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#161920] border border-white/[0.06]">
          <MacroRing
            value={proposal.confidenceScore}
            target={100}
            size={88}
            strokeWidth={8}
            color="#A78BFA"
            label="confidence"
            showRemaining={false}
          />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-[#F9FAFB]">
              Adaptive Expenditure Review
            </div>
            <p className="text-[12px] text-[#8E95A2] leading-relaxed">{proposal.rationale}</p>
            <div className="text-[11px] font-mono-telemetry text-[#6B7280] pt-1">
              {proposal.loggedDaysCount} intake days • {proposal.weighInDaysCount} weigh-ins (14d
              window)
            </div>
          </div>
        </div>

        {/* TDEE & Target Delta Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label mb-1">ADAPTIVE TDEE</div>
            <div className="flex items-center gap-2 font-mono-telemetry">
              <span className="text-[14px] text-[#8E95A2]">{proposal.previousTDEE}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
              <span className="text-[17px] font-bold text-[#A78BFA]">{proposal.newTDEE} kcal</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label mb-1">DAILY TARGET DELTA</div>
            <div className="flex items-center gap-2 font-mono-telemetry">
              <span className="text-[17px] font-bold text-[#00D2FF]">
                {proposal.deltaCalories >= 0 ? '+' : ''}
                {proposal.deltaCalories} kcal
              </span>
              <span className="text-[12px] text-[#8E95A2]">
                ({proposal.newMacroTargets.calories})
              </span>
            </div>
          </div>
        </div>

        {/* Updated Macro Targets Preview */}
        <div className="grid grid-cols-3 gap-2">
          {[
            {
              label: 'Protein',
              prev: proposal.previousMacroTargets.proteinG,
              next: proposal.newMacroTargets.proteinG,
              color: '#10B981',
            },
            {
              label: 'Carbs',
              prev: proposal.previousMacroTargets.carbsG,
              next: proposal.newMacroTargets.carbsG,
              color: '#F59E0B',
            },
            {
              label: 'Fat',
              prev: proposal.previousMacroTargets.fatG,
              next: proposal.newMacroTargets.fatG,
              color: '#F43F5E',
            },
          ].map((m) => (
            <div
              key={m.label}
              className="p-3 rounded-xl bg-[#161920] border border-white/[0.05] text-center"
            >
              <div className="type-micro-label mb-1">{m.label}</div>
              <div className="text-[15px] font-bold font-mono-telemetry" style={{ color: m.color }}>
                {m.next}g
              </div>
              <div className="text-[11px] font-mono-telemetry text-[#6B7280]">
                {m.next - m.prev >= 0 ? '+' : ''}
                {m.next - m.prev}g
              </div>
            </div>
          ))}
        </div>

        {proposal.safetyFloorClamped && (
          <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 flex items-center gap-2 text-[12px] text-[#10B981]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Calorie-deficit safety floor active ({proposal.newMacroTargets.safetyFloorKcal} kcal
              minimum).
            </span>
          </div>
        )}

        {/* Adherence-Neutral Accept / Hold Actions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleHold}
            className="h-11 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[#E5E7EB] font-medium text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-4 h-4 text-[#8E95A2]" />
            <span>Hold Current</span>
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="h-11 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Accept Targets</span>
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
