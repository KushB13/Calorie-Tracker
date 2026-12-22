import { getVisibleOnboardingNodes } from '@/lib/onboardingEngine';
import { describeGear, trainingProfileFromAnswers } from '@/lib/trainingPlan';
import type { UserDocument } from '@/types';

/** Setup answers the AI gets as they are. Weight, goal, diet and gear come from the live profile instead. */
const ANSWERS: Record<string, string> = {
  dailyStepBracket: 'Steps on a normal day',
  liftingExperience: 'Lifting experience',
  cardioExperience: 'Cardio experience',
  sleepHours: 'Sleep',
  stressLevel: 'Stress',
  athleticSeasonPhase: 'Season',
  sportPracticeDays: 'Practice days',
  sportGameDays: 'Game days',
  trackingExperience: 'Has tracked food before',
  primaryChallenge: 'Hardest part of eating well',
  dumbbellMax: 'Heaviest dumbbell',
  trainingEmphasis: 'Wants to work on most',
  sessionDurationMinutes: 'Time for a workout',
  typicalRir: 'How hard they push',
  jointConsiderations: 'Joints that hurt',
  neatGranularFocus: 'Walking',
  cardioModalities: 'Cardio they like',
  carbFatRatio: 'Carbs and fat',
  mealsPerDay: 'Meals a day',
  periWorkoutFueling: 'Carbs around training',
};

const oneLine = (text: string) => text.replace(/[\s"{}]+/g, ' ').trim().slice(0, 60);

/**
 * What a person told the app, in words, for every AI prompt. It leaves out their name, email and date
 * of birth, and never passes a suggested answer off as one they gave.
 */
export function describePersonForAi(doc: UserDocument): string {
  const answers = doc.onboardingAnswers ?? {};
  const { profile, activePlan } = doc;
  const { sport } = trainingProfileFromAnswers(answers, profile.age);
  const gym = doc.gymProfiles.find((g) => g.id === doc.activeGymProfileId);
  const lines = [
    `Age ${profile.age}, ${profile.sex}`,
    `Goal: ${activePlan.goal.replace(/_/g, ' ')}`,
    profile.trainingMode === 'none'
      ? 'Does not lift'
      : `Lifts ${profile.weeklyLiftingDays} days a week, ${activePlan.splitName}`,
    gym ? `Can train with: ${describeGear(gym.equipment)}` : '',
    `Diet: ${profile.dietaryPattern.replace(/_/g, ' ')}${profile.strictNoMeatFishEggs ? ', never meat, fish or eggs' : ''}`,
    `Allergies: ${profile.allergies.join(', ') || 'none'}`,
    sport ? `Sport: ${oneLine(sport.label)}` : '',
  ];
  for (const node of getVisibleOnboardingNodes(answers)) {
    if (node.id === 'sportPosition' && answers.sportPosition === 'any') continue;
    const label = node.id === 'sportPosition' ? 'Position' : ANSWERS[node.id];
    const value = answers[node.id];
    if (!label || value === undefined) continue;
    const options = node.getOptions?.(answers) ?? [];
    const words = (Array.isArray(value) ? value : [value]).flatMap(
      (v) => options.find((o) => o.value === String(v))?.label ?? []
    );
    if (words.length > 0) lines.push(`${label}: ${words.join(', ')}`);
  }
  return lines.filter(Boolean).join('\n');
}
