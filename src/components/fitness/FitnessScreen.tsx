import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Dumbbell,
  Footprints,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CoachButton } from '@/components/coach/CoachButton';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { ActiveWorkoutLogger } from '@/components/fitness/ActiveWorkoutLogger';
import { ExerciseLibraryModal } from '@/components/fitness/ExerciseLibraryModal';
import { VolumeLandmarksCard } from '@/components/fitness/VolumeLandmarksCard';
import { CardioLoggerModal } from '@/components/fitness/CardioLoggerModal';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { ReadinessCoachCard } from '@/components/fitness/ReadinessCoachCard';
import { TargetMusclesStrip } from '@/components/fitness/TargetMusclesStrip';
import { TrainingBlockCard } from '@/components/fitness/TrainingBlockCard';
import { WorkoutHistoryDetailModal } from '@/components/fitness/WorkoutHistoryDetailModal';
import {
  computeTargetMuscles,
  computeWeeklyMuscleVolume,
  computeWorkoutMetrics,
  resolveSplitExercises,
} from '@/lib/fitnessEngine';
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
  const customExercises = useAppStore((s) => s.customExercises);
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const startWorkoutSession = useAppStore((s) => s.startWorkoutSession);
  const updateActiveWorkout = useAppStore((s) => s.updateActiveWorkout);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const deleteWorkout = useAppStore((s) => s.deleteWorkout);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [swapForExerciseId, setSwapForExerciseId] = useState<string | null>(null);
  const [cardioOpen, setCardioOpen] = useState(false);
  const [splitArchitectOpen, setSplitArchitectOpen] = useState(false);
  const [inspectingWorkout, setInspectingWorkout] = useState<WorkoutSession | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const targetMuscles = useMemo(
    () => computeTargetMuscles(workouts, selectedDate),
    [workouts, selectedDate]
  );

  const recentWorkouts = useMemo(
    () =>
      Object.values(workouts)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || (b.startedAt || 0) - (a.startedAt || 0)
        )
        .slice(0, 8),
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

  const launchSplitWorkout = (splitDay?: SplitDayPlan) => {
    const exercises: LoggedExercise[] = resolveSplitExercises(
      splitDay?.targetExerciseIds,
      customExercises
    ).map((def) => buildLoggedExercise(def, def.isCompound ? 60 : 20));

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
  };

  useEffect(() => {
    if (!externalTrigger) return;
    if (externalTrigger === 'cardio') {
      setCardioOpen(true);
    } else if (externalTrigger === 'solo') {
      if (!activeWorkout) launchSplitWorkout(undefined);
    } else if (externalTrigger === 'start_coach') {
      if (!activeWorkout) {
        launchSplitWorkout(userDoc.activePlan.splitDays[0]);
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

  const todayLog = dailyLogs[selectedDate];

  return (
    <div className="flex flex-col min-h-full">
      {/* Upper Matte Charcoal Header Stage */}
      <div className="px-4 pt-5 pb-4 space-y-3.5">
        <header className="flex items-center justify-between min-h-[54px] gap-2">
          <div>
            <h1 className="mf-display-title text-[27px] leading-tight">Fitness</h1>
            <p className="text-[12px] text-ink-dim mt-0.5">{userDoc.activePlan.splitName}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCardioOpen(true)}
              className="mf-press h-9 px-3 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-ink text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Footprints className="w-3.5 h-3.5 text-carbs" />
              <span>Cardio</span>
            </button>
            <CoachButton />
          </div>
        </header>

        {/* Gym Profile Pill Strip & Today's Activity Summary */}
        <div className="p-3.5 rounded-2xl bg-surface-1 border border-hairline space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink-dim">
              <Building2 className="w-3.5 h-3.5 text-ink-faint" />
              <span>Active Gym Profile</span>
            </div>
            <span className="text-[12px] nums text-carbs">
              {(todayLog?.steps || 0).toLocaleString()} steps •{' '}
              {(todayLog?.cardioSessions || []).reduce((s, c) => s + c.durationMinutes, 0)}m
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {userDoc.gymProfiles.map((gym) => (
              <button
                key={gym.id}
                type="button"
                onClick={() => setActiveGymProfile(gym.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-full text-[13px] font-medium border cursor-pointer transition-colors ${
                  gym.id === activeGym?.id
                    ? 'bg-ink text-on-ink border-ink font-semibold'
                    : 'bg-surface-2 border-edge text-ink-soft hover:text-ink'
                }`}
              >
                {gym.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lower Deep Matte Stage — flat two-tone split matching Dashboard & Strategy */}
      <div className="flex-1 bg-deep border-t border-hairline px-4 pt-5 pb-6 space-y-4">
        {!activeWorkout && <TargetMusclesStrip muscles={targetMuscles} />}

        {/* Active Workout Logger OR Split Launcher */}
        {activeWorkout ? (
          <ActiveWorkoutLogger
            session={activeWorkout}
            onOpenExercisePicker={(swapId) => {
              setSwapForExerciseId(swapId || null);
              setLibraryOpen(true);
            }}
          />
        ) : (
          <TelemetryCard
            title="Scheduled Split"
            rightSlot={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSplitArchitectOpen(true)}
                  className="mf-press inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[36px] rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-medium text-ink cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-ink" />
                  AI Split
                </button>
                <button
                  type="button"
                  onClick={() => launchSplitWorkout(undefined)}
                  className="mf-press inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[36px] rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-medium text-ink cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-ink" />
                  Freeform
                </button>
              </div>
            }
          >
            <div className="space-y-2.5">
              {userDoc.activePlan.splitDays.map((day) => (
                <div
                  key={day.id}
                  className="p-3.5 rounded-2xl bg-canvas-alt border border-hairline flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink">{day.name}</span>
                      <span className="text-[12px] nums text-trend">
                        ~{day.estimatedMinutes}m
                      </span>
                    </div>
                    <p className="text-[12px] text-ink-dim mt-0.5">{day.focus}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchSplitWorkout(day)}
                    className="w-full h-10 mf-btn-white text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Start Session
                  </button>
                </div>
              ))}
            </div>
          </TelemetryCard>
        )}

        {/* Multi-week RIR progression for the planned exercises (program overview only) */}
        {!activeWorkout && (
          <TrainingBlockCard
            splitDays={userDoc.activePlan.splitDays}
            customExercises={customExercises}
          />
        )}

        {/* Feature #4: Auto-Regulation & Deload Readiness Coach (Intelligence Key) */}
        <ReadinessCoachCard weeklyVolume={weeklyVolume} />

        {/* Weekly Muscle Volume Landmarks (MEV / MAV / MRV) */}
        <VolumeLandmarksCard landmarks={weeklyVolume} />

        {/* Recent Completed Workouts + Gold PR Badges */}
        <TelemetryCard title="Recent Completed Workouts">
          {recentWorkouts.length === 0 ? (
            <div className="py-6 text-center type-subtext">
              No completed workouts yet—start a session above to track e1RM &amp; PRs.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {recentWorkouts.map((w) => {
                const confirming = confirmDeleteId === w.id;
                return (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectingWorkout(w)}
                      aria-label={`Inspect ${w.splitDayName}`}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl hover:bg-surface-1 -mx-1 px-1 py-1 transition-colors cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-trend/15 flex items-center justify-center text-trend shrink-0">
                        <Dumbbell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="type-row-title truncate">{w.splitDayName}</span>
                          {w.prsHit.length > 0 && (
                            <span
                              title={w.prsHit.map((pr) => pr.label).join('\n')}
                              aria-label={w.prsHit.map((pr) => pr.label).join(', ')}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full bg-fat/15 border border-fat/35 text-fat text-[12px] font-semibold nums shrink-0"
                            >
                              <Award className="w-3.5 h-3.5" aria-hidden="true" />
                              {w.prsHit.length} {w.prsHit.length === 1 ? 'PR' : 'PRs'}
                            </span>
                          )}
                        </div>
                        <div className="text-[12.5px] nums text-ink-dim mt-0.5">
                          {formatShortDate(w.date)} • {w.exercises.length} ex • {w.hardSetsCount}{' '}
                          sets • {w.durationMinutes}m
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-2.5 rounded-full bg-surface-2 hover:bg-surface-3 text-[12.5px] font-semibold text-ink cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteWorkout(w.id);
                              setConfirmDeleteId(null);
                            }}
                            aria-label={`Confirm delete ${w.splitDayName}`}
                            className="min-h-[36px] px-3 rounded-full bg-ink hover:opacity-90 text-[12.5px] font-semibold text-on-ink cursor-pointer"
                          >
                            Confirm
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-[13px] nums font-semibold text-ink">
                            {formatVolume(w.totalVolumeKg, userDoc.profile.unitSystem)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(w.id)}
                            aria-label="Delete workout"
                            className="w-9 h-9 rounded-full flex items-center justify-center text-ink-faint hover:text-ink hover:bg-surface-2 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TelemetryCard>
      </div>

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

      <WorkoutHistoryDetailModal
        workout={inspectingWorkout}
        unitSystem={userDoc.profile.unitSystem}
        onDelete={(workoutId) => {
          deleteWorkout(workoutId);
          setInspectingWorkout(null);
          setConfirmDeleteId(null);
        }}
        onClose={() => setInspectingWorkout(null)}
      />

      <CardioLoggerModal open={cardioOpen} onClose={() => setCardioOpen(false)} />
      <SplitArchitectModal
        open={splitArchitectOpen}
        onClose={() => setSplitArchitectOpen(false)}
      />
    </div>
  );
};
