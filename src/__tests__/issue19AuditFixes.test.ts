import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  return {
    ...actual,
    create: ((initializer?: unknown) => {
      const hook = (actual.create as (init?: unknown) => unknown)(initializer) as {
        (selector?: (s: unknown) => unknown): unknown;
        getState: () => unknown;
      };
      if (typeof initializer !== 'function') {
        return (init: unknown) => {
          const inner = (hook as (i: unknown) => typeof hook)(init);
          const wrapped = ((selector?: (s: unknown) => unknown) =>
            selector ? selector(inner.getState()) : inner.getState()) as typeof inner;
          return Object.assign(wrapped, inner);
        };
      }
      const wrapped = ((selector?: (s: unknown) => unknown) =>
        selector ? selector(hook.getState()) : hook.getState()) as typeof hook;
      return Object.assign(wrapped, hook);
    }) as typeof actual.create,
  };
});

import { syncPlateTargetWeight } from '@/components/fitness/PlateCalculatorModal';
import { TrainingBlockCard } from '@/components/fitness/TrainingBlockCard';
import { AppShell } from '@/components/layout/AppShell';
import { ProfileLabScreen } from '@/components/profile/ProfileLabScreen';
import { EXERCISE_LIBRARY } from '@/data/exercises';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { resolveExerciseById, resolveSplitExercises } from '@/lib/fitnessEngine';
import {
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  resolveOnboardingBackTransition,
} from '@/lib/onboardingEngine';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore } from '@/store/useBuddyStore';
import type { ExerciseDefinition, SplitDayPlan } from '@/types';

const CUSTOM_EXERCISE: ExerciseDefinition = {
  id: 'custom_landmine_press',
  name: 'Custom Landmine Press',
  primaryMuscle: 'shoulders',
  secondaryMuscles: ['chest', 'triceps'],
  movementPattern: 'push',
  equipment: ['barbell_rack'],
  isCompound: true,
  defaultRepRange: [8, 12],
  defaultRestSeconds: 90,
  cues: 'Press along the arc with braced ribs.',
};

describe('Issue #19 audit bug fixes', () => {
  beforeEach(() => {
    const snap = build14DayDemoSnapshot();
    useAppStore.getState().hydrateFullDemoWorkspace(snap);
    useAppStore.setState({ openModalCount: 0, activeTab: 'hub' });
    useBuddyStore.setState({ species: 'byte', roamEnabled: true, announcement: null });
  });

  it('syncPlateTargetWeight updates on open and when initialWeightDisplay changes across exercises', () => {
    // Opening modal syncs to incoming exercise weight
    expect(
      syncPlateTargetWeight(
        { open: false, initialWeightDisplay: 135, targetWeight: 145 },
        { open: true, initialWeightDisplay: 185 }
      )
    ).toBe(185);

    // Changing exercise weight while open syncs to new exercise weight
    expect(
      syncPlateTargetWeight(
        { open: true, initialWeightDisplay: 135, targetWeight: 145 },
        { open: true, initialWeightDisplay: 225 }
      )
    ).toBe(225);

    // Unchanged props preserve the user's manual adjustment
    expect(
      syncPlateTargetWeight(
        { open: true, initialWeightDisplay: 185, targetWeight: 205 },
        { open: true, initialWeightDisplay: 185 }
      )
    ).toBe(205);

    // Staying closed does not clobber state prematurely
    expect(
      syncPlateTargetWeight(
        { open: false, initialWeightDisplay: 135, targetWeight: 155 },
        { open: false, initialWeightDisplay: 225 }
      )
    ).toBe(155);
  });

  it('resolves custom exercises alongside built-in exercises in splits and TrainingBlockCard', () => {
    const builtIn = EXERCISE_LIBRARY[0];
    const overrideBuiltIn: ExerciseDefinition = {
      ...builtIn,
      name: 'Overridden Built-In Exercise',
    };
    const customMap = {
      [CUSTOM_EXERCISE.id]: CUSTOM_EXERCISE,
      [builtIn.id]: overrideBuiltIn,
    };

    expect(resolveExerciseById(CUSTOM_EXERCISE.id, customMap)?.name).toBe('Custom Landmine Press');
    expect(resolveExerciseById(builtIn.id, customMap)?.name).toBe('Overridden Built-In Exercise');
    expect(resolveExerciseById('does_not_exist', customMap)).toBeUndefined();

    const resolved = resolveSplitExercises(
      [CUSTOM_EXERCISE.id, EXERCISE_LIBRARY[1].id, 'missing_id'],
      customMap
    );
    expect(resolved.map((e) => e.id)).toEqual([CUSTOM_EXERCISE.id, EXERCISE_LIBRARY[1].id]);

    const splitDays: SplitDayPlan[] = [
      {
        id: 'day_custom',
        name: 'Upper Custom',
        focus: 'Shoulders',
        estimatedMinutes: 45,
        targetExerciseIds: [CUSTOM_EXERCISE.id, EXERCISE_LIBRARY[1].id],
      },
    ];
    const html = renderToStaticMarkup(
      React.createElement(TrainingBlockCard, {
        splitDays,
        customExercises: { [CUSTOM_EXERCISE.id]: CUSTOM_EXERCISE },
      })
    );
    expect(html).toContain('Custom Landmine Press');
    expect(html).toContain(EXERCISE_LIBRARY[1].name);
  });

  it('resolveOnboardingBackTransition navigates backward accurately from stageIntro and summary screens', () => {
    const visibleNodes = getVisibleOnboardingNodes(
      hydrateVisibleDefaults({ unitSystem: 'imperial' })
    );
    const firstGoalIdx = visibleNodes.findIndex((n) => n.stage === 'goal');
    const firstProgramIdx = visibleNodes.findIndex((n) => n.stage === 'program');
    expect(firstGoalIdx).toBeGreaterThan(0);
    expect(firstProgramIdx).toBeGreaterThan(firstGoalIdx);

    // basics intro: cancel only when onCancel is provided
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: 'basics', showGoalSummary: false, stepIdx: 0 },
        visibleNodes,
        true
      )
    ).toEqual({ action: 'cancel' });
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: 'basics', showGoalSummary: false, stepIdx: 0 },
        visibleNodes,
        false
      )
    ).toEqual({ action: 'noop' });

    // goal intro returns to last basics node
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: 'goal', showGoalSummary: false, stepIdx: firstGoalIdx },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: null, showGoalSummary: false, stepIdx: firstGoalIdx - 1 },
    });

    // program intro returns to goal summary
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: 'program', showGoalSummary: false, stepIdx: firstProgramIdx },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: null, showGoalSummary: true, stepIdx: firstProgramIdx },
    });

    // goal summary returns to last goal node
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: null, showGoalSummary: true, stepIdx: firstProgramIdx },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: null, showGoalSummary: false, stepIdx: firstProgramIdx - 1 },
    });

    // first question of goal / program returns to its stage intro
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: null, showGoalSummary: false, stepIdx: firstGoalIdx },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: 'goal', showGoalSummary: false, stepIdx: firstGoalIdx },
    });
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: null, showGoalSummary: false, stepIdx: firstProgramIdx },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: 'program', showGoalSummary: false, stepIdx: firstProgramIdx },
    });

    // step 0 returns to basics intro; mid-stage decrements stepIdx
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: null, showGoalSummary: false, stepIdx: 0 },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: 'basics', showGoalSummary: false, stepIdx: 0 },
    });
    expect(
      resolveOnboardingBackTransition(
        { stageIntro: null, showGoalSummary: false, stepIdx: 2 },
        visibleNodes,
        false
      )
    ).toEqual({
      action: 'update',
      next: { stageIntro: null, showGoalSummary: false, stepIdx: 1 },
    });
  });

  it('tracks nested modal counts and hides BuddyRoamer when openModalCount > 0', () => {
    const store = useAppStore.getState();
    expect(store.openModalCount).toBe(0);

    store.registerOpenModal();
    store.registerOpenModal();
    expect(useAppStore.getState().openModalCount).toBe(2);

    store.unregisterOpenModal();
    expect(useAppStore.getState().openModalCount).toBe(1);

    const hiddenHtml = renderToStaticMarkup(
      React.createElement(AppShell, {
        onQuickAction: () => {},
        onOpenBuddyChat: () => {},
        children: React.createElement('div', null, 'content'),
      })
    );
    expect(hiddenHtml).not.toContain('your pixel buddy');

    store.unregisterOpenModal();
    store.unregisterOpenModal(); // clamped at 0
    expect(useAppStore.getState().openModalCount).toBe(0);

    const visibleHtml = renderToStaticMarkup(
      React.createElement(AppShell, {
        onQuickAction: () => {},
        onOpenBuddyChat: () => {},
        children: React.createElement('div', null, 'content'),
      })
    );
    expect(visibleHtml).toContain('your pixel buddy');

    // Resetting workspace clears any leaked modal count
    useAppStore.getState().registerOpenModal();
    expect(useAppStore.getState().openModalCount).toBe(1);
    useAppStore.getState().resetWorkspaceOnSignOut();
    expect(useAppStore.getState().openModalCount).toBe(0);
  });

  it('renders ProfileLabScreen cleanly without sub-36px h-8 photo label regressions', () => {
    const html = renderToStaticMarkup(
      React.createElement(ProfileLabScreen, {
        onBack: () => {},
        onRerunOnboarding: () => {},
        onOpenWeighIn: () => {},
      })
    );
    expect(html).toContain('>Profile</h1>');
    expect(html).not.toContain('h-8 px-2.5 rounded-full bg-ink');
  });
});
