import { describe, expect, it, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ExerciseDefinition, FoodItem } from '@/types';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';
import { computeFoodNutritionFacts, type ParsedMealItem } from '@/services/aiService';
import {
  applyParsedMealItemPatch,
  buildProfileDrafts,
  getProfileDraftSyncKey,
  isProgressPhotoWithinBudget,
  MAX_PROGRESS_PHOTO_BYTES,
} from '@/utils/dataIntegrity';
import { parseWeightInputToKg } from '@/utils/units';

const syncMocks = vi.hoisted(() => ({
  syncCustomExercise: vi.fn().mockResolvedValue(undefined),
  deleteRemoteCustomExercise: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/services/firestoreSync', async () => {
  const actual = await vi.importActual<typeof import('@/services/firestoreSync')>(
    '@/services/firestoreSync'
  );
  return {
    ...actual,
    syncCustomExercise: syncMocks.syncCustomExercise,
    deleteRemoteCustomExercise: syncMocks.deleteRemoteCustomExercise,
  };
});

import { useAppStore } from '@/store/useAppStore';

const CUSTOM_EX: ExerciseDefinition = {
  id: 'custom_cable_y_raise',
  name: 'Cable Y-Raise',
  primaryMuscle: 'shoulders',
  secondaryMuscles: ['back'],
  movementPattern: 'pull',
  equipment: ['cables_machines'],
  isCompound: false,
  defaultRepRange: [12, 16],
  defaultRestSeconds: 60,
  isCustom: true,
  cues: 'Raise arms in a Y shape with controlled tempo.',
};

const SAMPLE_PARSED_ITEM: ParsedMealItem = {
  grams: 100,
  food: {
    id: 'ai_img_sample',
    name: 'Paneer Bowl',
    source: 'ai_estimate',
    servingSizeG: 100,
    servingLabel: '100g',
    caloriesPer100g: 200,
    proteinPer100g: 18,
    carbsPer100g: 12,
    fatPer100g: 9,
    micronutrientsPer100g: {
      ala_omega3: 0.4,
      dietary_fiber: 2.5,
    },
    dietaryTags: ['lacto_vegetarian'],
    containsMeatFishOrEggs: false,
  } as FoodItem,
};

describe('Issue #36 data-integrity regressions', () => {
  beforeEach(() => {
    syncMocks.syncCustomExercise.mockClear();
    syncMocks.deleteRemoteCustomExercise.mockClear();
    useAppStore.getState().resetWorkspaceOnSignOut();
  });

  it('syncs and hydrates customExercises in Firebase mode', () => {
    useAppStore.getState().setAuthSession({
      authMode: 'firebase',
      uid: 'uid_test_123',
      syncStatus: 'synced',
    });

    useAppStore.getState().saveCustomExercise(CUSTOM_EX);
    expect(syncMocks.syncCustomExercise).toHaveBeenCalledWith('uid_test_123', CUSTOM_EX);
    expect(useAppStore.getState().customExercises[CUSTOM_EX.id]).toEqual(CUSTOM_EX);

    useAppStore.getState().deleteCustomExercise(CUSTOM_EX.id);
    expect(syncMocks.deleteRemoteCustomExercise).toHaveBeenCalledWith('uid_test_123', CUSTOM_EX.id);
    expect(useAppStore.getState().customExercises[CUSTOM_EX.id]).toBeUndefined();

    useAppStore.getState().hydrateCustomExercises({ [CUSTOM_EX.id]: CUSTOM_EX });
    expect(useAppStore.getState().customExercises[CUSTOM_EX.id]).toEqual(CUSTOM_EX);
    // Hydration is read-only and must not trigger write-backs
    expect(syncMocks.syncCustomExercise).toHaveBeenCalledTimes(1);
  });

  it('rebuilds Profile drafts cleanly across Imperial <-> Metric toggles without corrupting goalWeightKg', () => {
    const seed = build14DaySampleWorkspace();
    const baseDoc = seed.userDoc!;
    const imperialDoc = {
      ...baseDoc,
      profile: { ...baseDoc.profile, unitSystem: 'imperial' as const, goalWeightKg: 80 },
    };
    const metricDoc = {
      ...baseDoc,
      profile: { ...baseDoc.profile, unitSystem: 'metric' as const, goalWeightKg: 80 },
    };

    expect(getProfileDraftSyncKey(imperialDoc)).not.toBe(getProfileDraftSyncKey(metricDoc));

    const imperialDrafts = buildProfileDrafts(imperialDoc);
    const metricDrafts = buildProfileDrafts(metricDoc);
    expect(Number(imperialDrafts.goalWeightDraft)).toBeCloseTo(176.4, 1);
    expect(Number(metricDrafts.goalWeightDraft)).toBeCloseTo(80, 1);

    // Saving metric draft back to kg must stay ~80 kg (never 176.4 kg)
    const roundTrippedKg = parseWeightInputToKg(Number(metricDrafts.goalWeightDraft), 'metric');
    expect(roundTrippedKg).toBeCloseTo(80, 1);
  });

  it('preserves per-100g density when changing grams on AI meal items', () => {
    const doubled = applyParsedMealItemPatch(SAMPLE_PARSED_ITEM, { grams: 200 });
    expect(doubled.grams).toBe(200);
    expect(doubled.food.servingSizeG).toBe(200);
    expect(doubled.food.servingLabel).toBe('200g');
    expect(doubled.food.caloriesPer100g).toBe(200);
    expect(doubled.food.proteinPer100g).toBe(18);
    expect(doubled.food.carbsPer100g).toBe(12);
    expect(doubled.food.fatPer100g).toBe(9);

    const facts = computeFoodNutritionFacts([doubled]);
    expect(facts.calories).toBe(400);
    expect(facts.proteinG).toBe(36);
    expect(facts.carbsG).toBe(24);
    expect(facts.fatG).toBe(18);
    expect(facts.fiberG).toBe(5);
    expect(facts.omega3G).toBe(0.8);
  });

  it('updates only the edited macro per-100g density when overriding a macro field', () => {
    const edited = applyParsedMealItemPatch(SAMPLE_PARSED_ITEM, { proteinG: 24 });
    expect(edited.food.proteinPer100g).toBe(24);
    expect(edited.food.caloriesPer100g).toBe(200);
    expect(edited.food.carbsPer100g).toBe(12);
    expect(edited.food.fatPer100g).toBe(9);
  });

  it('reads canonical ala_omega3 (and legacy omega_3_ala fallback) in computeFoodNutritionFacts', () => {
    const canonicalFacts = computeFoodNutritionFacts([SAMPLE_PARSED_ITEM]);
    expect(canonicalFacts.omega3G).toBe(0.4);

    const legacyItem: ParsedMealItem = {
      grams: 100,
      food: {
        ...SAMPLE_PARSED_ITEM.food,
        micronutrientsPer100g: { omega_3_ala: 0.6 },
      },
    };
    expect(computeFoodNutritionFacts([legacyItem]).omega3G).toBe(0.6);
  });

  it('uses ala_omega3 consistently and does not strip custom exercises in Split Architect', () => {
    const aiServiceSrc = readFileSync(resolve('src/services/aiService.ts'), 'utf8');
    const profileSrc = readFileSync(
      resolve('src/components/profile/ProfileLabScreen.tsx'),
      'utf8'
    );
    const firestoreSyncSrc = readFileSync(resolve('src/services/firestoreData.ts'), 'utf8');
    const authGateSrc = readFileSync(resolve('src/components/AuthGate.tsx'), 'utf8');

    expect(aiServiceSrc).not.toContain('omega_3_ala: Math.max');
    expect(aiServiceSrc).toContain('ala_omega3: Math.max');
    expect(profileSrc).not.toContain("'omega_3_ala'");
    expect(profileSrc).toContain("'ala_omega3'");
    expect(aiServiceSrc).not.toContain('validIdSet.has(id) && Boolean(EXERCISE_BY_ID[id])');
    expect(firestoreSyncSrc).toContain("listen(db, uid, 'customExercises', handlers.onCustomExercises)");
    expect(authGateSrc).toContain('onCustomExercises: hydrateCustomExercises');
  });

  it('enforces the progress photo safe byte budget', () => {
    expect(isProgressPhotoWithinBudget('')).toBe(false);
    expect(isProgressPhotoWithinBudget('data:image/jpeg;base64,abc123')).toBe(true);
    expect(
      isProgressPhotoWithinBudget('a'.repeat(MAX_PROGRESS_PHOTO_BYTES + 1))
    ).toBe(false);
  });
});
