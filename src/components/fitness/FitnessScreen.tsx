import React, { useEffect, useMemo, useState } from 'react';
import { TabHeader } from '@/components/layout/ScreenHeader';
import { scrollToTop } from '@/components/layout/useScreenScroll';
import { Ground } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { SessionStrata } from '@/components/fitness/SessionStrata';
import { MuscleSets } from '@/components/fitness/MuscleSets';
import { TrainingBlock } from '@/components/fitness/TrainingBlock';
import { useAppStore } from '@/store/useAppStore';
import { ActiveWorkoutLogger } from '@/components/fitness/ActiveWorkoutLogger';
import { ExerciseLibraryModal } from '@/components/fitness/ExerciseLibraryModal';
import { CardioLoggerModal } from '@/components/fitness/CardioLoggerModal';
import { TrainingSetupSheet } from '@/components/fitness/TrainingSetupSheet';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { ReadinessCoachCard } from '@/components/fitness/ReadinessCoachCard';
import { WorkoutFinished } from '@/components/fitness/WorkoutFinished';
import { WorkoutHistoryDetailModal } from '@/components/fitness/WorkoutHistoryDetailModal';
import {
  computeTargetMuscles,
  computeWeeklyMuscleVolume,
  computeWorkoutMetrics,
  pickPlannedDay,
  resolveSplitExercises,
} from '@/lib/fitnessEngine';
import { needsTrainingAnswers } from '@/lib/onboardingEngine';
import { keepExercise } from '@/lib/moreExercises';
import { addToPlanDay, offerUndoInWorkout } from '@/lib/planDays';
import { buildPlannedExercise } from '@/lib/plannedWorkout';
import { fitSessionToGear } from '@/lib/trainingPlan';
import { formatShortDate, getDayOfWeekIndex } from '@/utils/date';
import { formatVolume } from '@/utils/units';
import type { ExerciseDefinition, LoggedExercise, SplitDayPlan, WorkoutSession } from '@/types';

export interface FitnessScreenProps {
  externalTrigger?: 'start_coach' | 'solo' | 'cardio' | 'search' | null;
  onClearExternalTrigger?: () => void;
  onOpenWhyPlan?: () => void;
  onLogFood?: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function sessionDayLabel(dayOfWeek: number | undefined, weekday: number): string {
  if (typeof dayOfWeek !== 'number') return 'Any day';
  const wait = (dayOfWeek - weekday + 7) % 7;
  return wait === 0 ? 'Today' : wait === 1 ? 'Tomorrow' : WEEKDAYS_LONG[dayOfWeek];
}

/** The setup answer about carbs, in words */
const CARBS_AROUND_TRAINING: Record<string, string> = {
  standard: 'About 30g before and 45g after. They count toward your day.',
  high_output: 'About 50g before and 70g after. They count toward your day.',
  fasted_morning: 'Nothing before, then a bigger meal after. It counts toward your day.',
};

export const FitnessScreen: React.FC<FitnessScreenProps> = ({
  externalTrigger,
  onClearExternalTrigger,
  onOpenWhyPlan,
  onLogFood,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const customExercises = useAppStore((s) => s.customExercises);
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const finished = useAppStore((s) => (s.finishedWorkout ? s.workouts[s.finishedWorkout.id] : undefined));
  const closeFinishedWorkout = useAppStore((s) => s.closeFinishedWorkout);
  const startWorkoutSession = useAppStore((s) => s.startWorkoutSession);
  const updateActiveWorkout = useAppStore((s) => s.updateActiveWorkout);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const deleteWorkout = useAppStore((s) => s.deleteWorkout);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [swapForExerciseId, setSwapForExerciseId] = useState<string | null>(null);
  const [cardioOpen, setCardioOpen] = useState(false);
  const [trainingSetupOpen, setTrainingSetupOpen] = useState(false);
  const [splitArchitectOpen, setSplitArchitectOpen] = useState(false);
  const [inspectingWorkout, setInspectingWorkout] = useState<WorkoutSession | null>(null);

  const activeGym = useMemo(
    () =>
      userDoc.gymProfiles.find((g) => g.id === userDoc.activeGymProfileId) ||
      userDoc.gymProfiles[0],
    [userDoc.activeGymProfileId, userDoc.gymProfiles]
  );

  const gear = activeGym?.equipment ?? ['bodyweight'];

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

  const launchSplitWorkout = (splitDay?: SplitDayPlan) => {
    const exercises: LoggedExercise[] = fitSessionToGear(
      resolveSplitExercises(splitDay?.targetExerciseIds, customExercises),
      gear
    ).exercises.map((def) => buildPlannedExercise(def, splitDay, userDoc, workouts));

    const session: WorkoutSession = {
      id: `workout_${Date.now()}`,
      date: selectedDate,
      gymProfileId: activeGym?.id || 'commercial_gym',
      splitDayName: splitDay?.name || 'Open workout',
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

  // Monday first, so the chips read as a week
  const days = useMemo(
    () =>
      [...userDoc.activePlan.splitDays].sort(
        (a, b) => (((a.dayOfWeek ?? 7) + 6) % 7) - (((b.dayOfWeek ?? 7) + 6) % 7)
      ),
    [userDoc.activePlan.splitDays]
  );
  const defaultDay = pickPlannedDay(days, getDayOfWeekIndex(selectedDate));
  const [dayId, setDayId] = useState<string | null>(null);

  useEffect(() => {
    if (!externalTrigger) return;
    if (externalTrigger === 'cardio') {
      setCardioOpen(true);
    } else if (externalTrigger === 'search') {
      setLibraryOpen(true);
    } else if (externalTrigger === 'solo') {
      if (!activeWorkout) launchSplitWorkout(undefined);
    } else if (externalTrigger === 'start_coach') {
      if (!activeWorkout) {
        launchSplitWorkout(defaultDay);
      }
    }
    onClearExternalTrigger?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTrigger]);

  const handleSelectOrSwapExercise = (exDef: ExerciseDefinition) => {
    if (!activeWorkout) return;
    keepExercise(exDef);
    const before = activeWorkout.exercises.find((e) => e.exerciseId === swapForExerciseId);
    const added: LoggedExercise = before
      ? {
          ...before,
          exerciseId: exDef.id,
          name: exDef.name,
          primaryMuscle: exDef.primaryMuscle,
          secondaryMuscles: exDef.secondaryMuscles,
          targetRepRange: exDef.defaultRepRange,
          restSeconds: exDef.defaultRestSeconds,
        }
      : buildPlannedExercise(exDef, undefined, userDoc, workouts);
    updateActiveWorkout((cur) => {
      const nextExercises = before
        ? cur.exercises.map((e) => (e.id === before.id ? added : e))
        : [...cur.exercises, added];
      const metrics = computeWorkoutMetrics(nextExercises);
      return { ...cur, exercises: nextExercises, ...metrics };
    });
    offerUndoInWorkout(added, before);
    setSwapForExerciseId(null);
  };

  const planned = days.find((d) => d.id === dayId) ?? defaultDay;
  const { exercises: plannedExercises, changed: swapped } = fitSessionToGear(
    resolveSplitExercises(planned?.targetExerciseIds, customExercises),
    gear
  );
  const fuel = planned ? CARBS_AROUND_TRAINING[String(userDoc.onboardingAnswers?.periWorkoutFueling)] : undefined;
  const askAboutTraining = needsTrainingAnswers(userDoc);
  const doneToday = Object.values(workouts).some(
    (w) => w.date === selectedDate && w.splitDayName === planned?.name
  );
  const when = planned ? sessionDayLabel(planned.dayOfWeek, getDayOfWeekIndex(selectedDate)) : '';
  const cardioMinutes = (dailyLogs[selectedDate]?.cardioSessions ?? []).reduce(
    (sum, c) => sum + c.durationMinutes,
    0
  );

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <TabHeader title="Train">
        <button type="button" onClick={() => setCardioOpen(true)} className="mf-press mf-chip px-3.5">
          Cardio
        </button>
      </TabHeader>

      {activeWorkout ? (
        <ActiveWorkoutLogger
          session={activeWorkout}
          onOpenExercisePicker={(swapId) => {
            setSwapForExerciseId(swapId || null);
            setLibraryOpen(true);
          }}
        />
      ) : finished ? (
        <WorkoutFinished
          key={finished.id}
          workout={finished}
          onLogFood={() => onLogFood?.()}
          onDone={() => {
            closeFinishedWorkout();
            scrollToTop();
          }}
        />
      ) : (
        <>
          <section aria-label="Session" className="pt-3">
            <div className="px-5">
              <div className="mf-hero text-[clamp(44px,2.75rem,14.6667*var(--frame-vw))] max-[359px]:text-[clamp(36px,2.25rem,12*var(--frame-vw))] !leading-[1] break-words">
                {planned?.name ?? 'No plan yet'}
              </div>
              <p className="mt-3 text-[1rem] text-ink-dim nums">
                {planned
                  ? `${doneToday ? 'Done today' : when}, about ${planned.estimatedMinutes} minutes`
                  : 'Ask Coach for a plan, or start an empty workout.'}
              </p>
            </div>
            {days.length > 1 && (
              <div
                role="tablist"
                aria-label="Sessions in your plan"
                className="mt-5 px-5 flex gap-2 overflow-x-auto no-scrollbar"
              >
                {days.map((day) => (
                  <button
                    key={day.id}
                    type="button"
                    role="tab"
                    aria-selected={day.id === planned?.id}
                    onClick={() => setDayId(day.id)}
                    className="mf-press mf-chip"
                  >
                    {typeof day.dayOfWeek === 'number' ? WEEKDAYS[day.dayOfWeek] : day.name}
                  </button>
                ))}
              </div>
            )}
            {swapped.length > 0 && (
              <p role="status" className="mt-4 px-5 text-[0.9375rem] text-ink-soft leading-[1.45]">
                {swapped.length} {swapped.length === 1 ? 'exercise was' : 'exercises were'} changed to fit what
                you have at {activeGym?.name ?? 'this place'}.
              </p>
            )}
            <SessionStrata key={planned?.id} exercises={plannedExercises} day={planned} />
          </section>

          <Ground tone="surface-2" seed={0.9} label="Start training" className="!pt-3 !pb-9">
            <button
              type="button"
              onClick={() => launchSplitWorkout(planned)}
              className="w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer"
            >
              {doneToday ? 'Do it again' : 'Start session'}
            </button>
            <div className="mt-3 grid grid-cols-2 big:grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => launchSplitWorkout(undefined)}
                className="mf-press mf-chip px-2 min-h-11"
              >
                Empty workout
              </button>
              <button
                type="button"
                onClick={() => setTrainingSetupOpen(true)}
                className="mf-press mf-chip px-2 min-h-11"
              >
                Change plan
              </button>
            </div>
            <Rows className="mt-3">
              <Row title="Why this plan" detail="What each of your answers did" onClick={onOpenWhyPlan} />
            </Rows>
            {fuel && (
              <p className="mt-6 text-[0.9375rem] text-ink-soft leading-[1.45]">
                <span className="font-bold text-ink">Carbs around training. </span>
                {fuel}
              </p>
            )}
            {askAboutTraining && (
              <div className="mt-6">
                <p className="text-[1.0625rem] font-bold leading-snug">Make this plan fit you</p>
                <p className="mt-1 text-[0.9375rem] text-ink-soft leading-[1.45]">
                  Tell Coach what you have at home, your sport and your season. You see the new week before
                  anything changes.
                </p>
                <button type="button" onClick={() => setTrainingSetupOpen(true)} className="mf-press mf-chip mt-3 min-h-11">
                  Answer a few questions
                </button>
              </div>
            )}
            {cardioMinutes > 0 && (
              <p className="mt-4 text-[0.9375rem] text-ink-dim nums">{cardioMinutes} minutes of cardio logged</p>
            )}
          </Ground>

          <Ground tone="surface-1" seed={2.4} label="Recovery">
            <ReadinessCoachCard weeklyVolume={weeklyVolume} />
          </Ground>

          <Ground
            tone="canvas-alt"
            seed={3.7}
            title="Sets this week"
            subtitle="The lighter stretch of each bar is where most people grow"
          >
            <MuscleSets landmarks={weeklyVolume} trained={targetMuscles} />
          </Ground>

          <Ground
            tone="canvas"
            seed={1.6}
            title="The next 3 weeks"
            subtitle="Each week you stop a little closer to your limit"
            bleed
          >
            <TrainingBlock />
          </Ground>

          <Ground tone="deep" seed={5.2} last title="Past workouts">
            {recentWorkouts.length === 0 ? (
              <p className="text-[0.9375rem] text-ink-dim">Finished sessions show up here.</p>
            ) : (
              <Rows>
                {recentWorkouts.map((w) => (
                  <Row
                    key={w.id}
                    title={w.splitDayName}
                    detail={`${formatShortDate(w.date)}, ${w.durationMinutes} minutes${
                      w.prsHit.length > 0
                        ? `, ${w.prsHit.length} ${w.prsHit.length === 1 ? 'record' : 'records'}`
                        : ''
                    }`}
                    value={formatVolume(w.totalVolumeKg, userDoc.profile.unitSystem)}
                    ariaLabel={`Open ${w.splitDayName}, ${formatShortDate(w.date)}`}
                    onClick={() => setInspectingWorkout(w)}
                  />
                ))}
              </Rows>
            )}

            <h2 className="mf-bed-title mt-10">Where you train</h2>
            <p className="mt-1 mb-4 text-[0.875rem] text-ink-dim">Exercises match the equipment there</p>
            <div className="flex flex-wrap gap-2">
              {userDoc.gymProfiles.map((gym) => (
                <button
                  key={gym.id}
                  type="button"
                  aria-pressed={gym.id === activeGym?.id}
                  onClick={() => setActiveGymProfile(gym.id)}
                  className="mf-press mf-chip"
                >
                  {gym.name}
                </button>
              ))}
            </div>
          </Ground>
        </>
      )}

      <ExerciseLibraryModal
        open={libraryOpen}
        onClose={() => {
          setLibraryOpen(false);
          setSwapForExerciseId(null);
        }}
        gymEquipment={activeGym?.equipment || ['bodyweight']}
        swapForExerciseId={swapForExerciseId}
        onSelectExercise={activeWorkout ? handleSelectOrSwapExercise : undefined}
        days={days}
        onAddToDay={(ex, day) => {
          addToPlanDay(ex, day);
          setDayId(day.id);
        }}
      />

      <WorkoutHistoryDetailModal
        workout={inspectingWorkout}
        unitSystem={userDoc.profile.unitSystem}
        onDelete={(workoutId) => {
          deleteWorkout(workoutId);
          setInspectingWorkout(null);
        }}
        onClose={() => setInspectingWorkout(null)}
      />

      <CardioLoggerModal open={cardioOpen} onClose={() => setCardioOpen(false)} />
      <TrainingSetupSheet
        open={trainingSetupOpen}
        onClose={() => setTrainingSetupOpen(false)}
        onAskAi={() => {
          setTrainingSetupOpen(false);
          setSplitArchitectOpen(true);
        }}
      />
      <SplitArchitectModal
        open={splitArchitectOpen}
        onClose={() => setSplitArchitectOpen(false)}
      />
    </div>
  );
};
