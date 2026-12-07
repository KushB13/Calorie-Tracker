import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bot,
  Building2,
  Dumbbell,
  Footprints,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { ActiveWorkoutLogger } from '@/components/fitness/ActiveWorkoutLogger';
import { ExerciseLibraryModal } from '@/components/fitness/ExerciseLibraryModal';
import { WorkoutCoachDrawer } from '@/components/fitness/WorkoutCoachDrawer';
import { VolumeLandmarksCard } from '@/components/fitness/VolumeLandmarksCard';
import { CardioLoggerModal } from '@/components/fitness/CardioLoggerModal';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { computeWeeklyMuscleVolume, computeWorkoutMetrics } from '@/lib/fitnessEngine';
import { formatShortDate } from '@/utils/date';
import { formatVolume } from '@/utils/units';
import type { ExerciseDefinition, LoggedExercise, SplitDayPlan, WorkoutSession } from '@/types';

export interface FitnessScreenProps {
  externalTrigger?: 'start_coach' | 'solo' | 'cardio' | null;
  onClearExternalTrigger?: () => void;
}

export const FitnessScreen: React.FC<FitnessScreenProps> = ({
  externalTrigger,
  onClearExternalTrigger,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const startWorkoutSession = useAppStore((s) => s.startWorkoutSession);
  const updateActiveWorkout = useAppStore((s) => s.updateActiveWorkout);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const deleteWorkout = useAppStore((s) => s.deleteWorkout);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [swapForExerciseId, setSwapForExerciseId] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [cardioOpen, setCardioOpen] = useState(false);

  const activeGym = useMemo(
    () =>
      userDoc.gymProfiles.find((g) => g.id === userDoc.activeGymProfileId) ||
      userDoc.gymProfiles[0],
    [userDoc.activeGymProfileId, userDoc.gymProfiles]
  );

  const weeklyVolume = useMemo(
    () => computeWeeklyMuscleVolume(workouts, selectedDate),
    [workouts, selectedDate]
  );

  const recentWorkouts = useMemo(
    () => Object.values(workouts).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    [workouts]
  );

  const buildLoggedExercise = (exDef: ExerciseDefinition, defaultWeightKg = 40): LoggedExercise => ({
    id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    exerciseId: exDef.id,
    name: exDef.name,
    primaryMuscle: exDef.primaryMuscle,
    secondaryMuscles: exDef.secondaryMuscles,
    targetRepRange: exDef.defaultRepRange,
    restSeconds: exDef.defaultRestSeconds,
    sets: [1, 2, 3].map((n) => ({
      id: `set_${Date.now()}_${n}_${Math.random().toString(36).slice(2, 5)}`,
      setNumber: n,
      weightKg: exDef.equipment.includes('bodyweight') ? 0 : defaultWeightKg,
      reps: exDef.defaultRepRange[0],
      rir: 2,
      setType: 'working',
      completed: false,
    })),
  });

  const launchSplitWorkout = (splitDay?: SplitDayPlan, openCoachAfter = false) => {
    const exercises: LoggedExercise[] = (splitDay?.targetExerciseIds || [])
      .map((id) => EXERCISE_BY_ID[id])
      .filter((e): e is ExerciseDefinition => Boolean(e))
      .map((def) => buildLoggedExercise(def, def.isCompound ? 60 : 20));

    const session: WorkoutSession = {
      id: `workout_${Date.now()}`,
      date: selectedDate,
      gymProfileId: activeGym?.id || 'commercial_gym',
      splitDayName: splitDay?.name || 'Solo Freeform Session',
      startedAt: Date.now(),
      durationMinutes: 0,
      exercises,
      totalVolumeKg: 0,
      hardSetsCount: 0,
      prsHit: [],
      updatedAt: Date.now(),
    };
    startWorkoutSession(session);
    if (openCoachAfter) setCoachOpen(true);
  };

  useEffect(() => {
    if (!externalTrigger) return;
    if (externalTrigger === 'cardio') {
      setCardioOpen(true);
    } else if (externalTrigger === 'solo') {
      if (!activeWorkout) launchSplitWorkout(undefined, false);
    } else if (externalTrigger === 'start_coach') {
      if (!activeWorkout) {
        launchSplitWorkout(userDoc.activePlan.splitDays[0], true);
      } else {
        setCoachOpen(true);
      }
    }
    onClearExternalTrigger?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTrigger]);

  const handleSelectOrSwapExercise = (exDef: ExerciseDefinition) => {
    if (!activeWorkout) return;
    updateActiveWorkout((cur) => {
      const nextExercises = swapForExerciseId
        ? cur.exercises.map((e) =>
            e.exerciseId === swapForExerciseId
              ? {
                  ...e,
                  exerciseId: exDef.id,
                  name: exDef.name,
                  primaryMuscle: exDef.primaryMuscle,
                  secondaryMuscles: exDef.secondaryMuscles,
                  targetRepRange: exDef.defaultRepRange,
                  restSeconds: exDef.defaultRestSeconds,
                }
              : e
          )
        : [...cur.exercises, buildLoggedExercise(exDef, exDef.isCompound ? 60 : 20)];
      const metrics = computeWorkoutMetrics(nextExercises);
      return { ...cur, exercises: nextExercises, ...metrics };
    });
    setSwapForExerciseId(null);
  };

  const handleCoachSwap = (fromExerciseId: string, toExercise: ExerciseDefinition) => {
    if (!activeWorkout) return;
    updateActiveWorkout((cur) => {
      const nextExercises = cur.exercises.map((e) =>
        e.exerciseId === fromExerciseId
          ? {
              ...e,
              exerciseId: toExercise.id,
              name: toExercise.name,
              primaryMuscle: toExercise.primaryMuscle,
              secondaryMuscles: toExercise.secondaryMuscles,
              targetRepRange: toExercise.defaultRepRange,
              restSeconds: toExercise.defaultRestSeconds,
            }
          : e
      );
      return { ...cur, exercises: nextExercises };
    });
  };

  const todayLog = dailyLogs[selectedDate];

  return (
    <div className="space-y-4">
      {/* Top Fitness Bar: Gym Profile Selector + Coach Bot + Cardio */}
      <TelemetryCard
        microLabel="FITNESS & STRENGTH WING"
        title={userDoc.activePlan.splitName}
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCoachOpen(true)}
              className="h-9 px-3 rounded-xl bg-[#818CF8]/15 hover:bg-[#818CF8]/25 border border-[#818CF8]/40 text-[#818CF8] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>Coach Bot</span>
            </button>
            <button
              type="button"
              onClick={() => setCardioOpen(true)}
              className="h-9 px-3 rounded-xl bg-[#14B8A6]/15 hover:bg-[#14B8A6]/25 border border-[#14B8A6]/40 text-[#14B8A6] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Footprints className="w-4 h-4" />
              <span>Cardio / Steps</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Building2 className="w-4 h-4 text-[#8E95A2]" />
            <span className="text-[12px] text-[#8E95A2]">Active Gym Profile:</span>
            {userDoc.gymProfiles.map((gym) => (
              <button
                key={gym.id}
                type="button"
                onClick={() => setActiveGymProfile(gym.id)}
                className={`px-2.5 py-1 rounded-lg text-[12px] font-medium border cursor-pointer transition-colors ${
                  gym.id === activeGym?.id
                    ? 'bg-[#252A34] border-[#818CF8]/55 text-[#F9FAFB]'
                    : 'bg-[#161920] border-white/[0.06] text-[#8E95A2] hover:text-white'
                }`}
              >
                {gym.name}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono-telemetry text-[#14B8A6]">
            Today: {(todayLog?.steps || 0).toLocaleString()} steps •{' '}
            {(todayLog?.cardioSessions || []).reduce((s, c) => s + c.durationMinutes, 0)}m cardio
          </span>
        </div>
      </TelemetryCard>

      {/* Active Workout Logger OR Split Launcher */}
      {activeWorkout ? (
        <ActiveWorkoutLogger
          session={activeWorkout}
          onOpenExercisePicker={(swapId) => {
            setSwapForExerciseId(swapId || null);
            setLibraryOpen(true);
          }}
          onOpenCoachBot={() => setCoachOpen(true)}
        />
      ) : (
        <TelemetryCard
          microLabel="START A SESSION (SOLO OR COACH BOT)"
          title="Scheduled Split Templates"
          rightSlot={
            <button
              type="button"
              onClick={() => launchSplitWorkout(undefined, false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#00D2FF]" />
              Solo Freeform
            </button>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {userDoc.activePlan.splitDays.map((day) => (
              <div
                key={day.id}
                className="p-3.5 rounded-xl bg-[#161920] border border-white/[0.06] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#F9FAFB]">{day.name}</span>
                    <span className="text-[11px] font-mono-telemetry text-[#818CF8]">
                      ~{day.estimatedMinutes}m
                    </span>
                  </div>
                  <p className="text-[12px] text-[#8E95A2] mt-0.5">{day.focus}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => launchSplitWorkout(day, false)}
                    className="flex-1 h-9 rounded-lg bg-[#818CF8] hover:bg-[#939DFA] text-[#050507] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Start Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => launchSplitWorkout(day, true)}
                    className="h-9 px-3 rounded-lg bg-[#1F232D] hover:bg-[#2A303E] border border-white/[0.08] text-[#E5E7EB] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#818CF8]" />
                    With Bot
                  </button>
                </div>
              </div>
            ))}
          </div>
        </TelemetryCard>
      )}

      {/* Weekly Muscle Volume Landmarks (MEV / MAV / MRV) */}
      <VolumeLandmarksCard landmarks={weeklyVolume} />

      {/* Recent Completed Workouts + Gold PR Badges */}
      <TelemetryCard microLabel="STRENGTH HISTORY" title="Recent Completed Workouts">
        {recentWorkouts.length === 0 ? (
          <div className="py-6 text-center type-subtext">
            No completed workouts yet—start a session above to track e1RM & PRs.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentWorkouts.map((w) => (
              <div key={w.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#818CF8]/15 flex items-center justify-center text-[#818CF8] shrink-0">
                    <Dumbbell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="type-row-title">{w.splitDayName}</span>
                      {w.prsHit.map((pr, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[#FBBF24] text-[10px] font-mono-telemetry"
                        >
                          <Award className="w-3 h-3" />
                          {pr.label}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] font-mono-telemetry text-[#8E95A2] mt-0.5">
                      {formatShortDate(w.date)} • {w.exercises.length} exercises • {w.hardSetsCount}{' '}
                      hard sets • {w.durationMinutes}m
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-mono-telemetry font-semibold text-[#F3F4F6]">
                    {formatVolume(w.totalVolumeKg, userDoc.profile.unitSystem)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteWorkout(w.id)}
                    aria-label="Delete workout"
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#161920] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </TelemetryCard>

      <ExerciseLibraryModal
        open={libraryOpen}
        onClose={() => {
          setLibraryOpen(false);
          setSwapForExerciseId(null);
        }}
        gymEquipment={activeGym?.equipment || ['bodyweight']}
        swapForExerciseId={swapForExerciseId}
        onSelectExercise={handleSelectOrSwapExercise}
      />

      <WorkoutCoachDrawer
        open={coachOpen}
        onClose={() => setCoachOpen(false)}
        gymEquipment={activeGym?.equipment || ['bodyweight']}
        weeklyVolume={weeklyVolume}
        onApplySwap={handleCoachSwap}
      />

      <CardioLoggerModal open={cardioOpen} onClose={() => setCardioOpen(false)} />
    </div>
  );
};
