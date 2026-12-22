/** Kinds of work a lifting session can hold. Every library exercise belongs to one (see MOVEMENTS). */
export type Movement =
  | 'squat'
  | 'lunge'
  | 'quad_iso'
  | 'hinge'
  | 'leg_curl'
  | 'glute'
  | 'calves'
  | 'press'
  | 'incline'
  | 'fly'
  | 'overhead'
  | 'side_delt'
  | 'rear_delt'
  | 'pulldown'
  | 'row'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'carry'
  | 'shrug'
  | 'forearm';

export type SportDemand = 'sprint' | 'overhead' | 'endurance' | 'contact';

interface DemandDefinition {
  /** Always in the session, most important first */
  boost: Movement[];
  /** Picked before other exercises for the same job */
  prefer: string[];
  /** Finishes the sentence "You get more ..." */
  effect: string;
}

export const DEMANDS: Record<SportDemand, DemandDefinition> = {
  sprint: {
    boost: ['leg_curl', 'lunge', 'calves', 'core'],
    prefer: ['nordic_hamstring_curl', 'bulgarian_split_squat', 'reverse_lunge', 'single_leg_db_rdl', 'side_plank', 'pallof_press'],
    effect: 'hamstring, single-leg, calf and core work, for sprinting, cutting and stopping',
  },
  overhead: {
    boost: ['rear_delt', 'row', 'core', 'lunge'],
    prefer: ['cable_face_pull', 'band_pull_apart', 'chest_supported_db_row', 'landmine_press', 'cable_woodchopper', 'pallof_press'],
    effect: 'upper back, rear shoulder and twisting core work, to keep your shoulder healthy',
  },
  endurance: {
    boost: ['lunge', 'calves', 'hinge', 'core'],
    prefer: ['single_leg_db_rdl', 'step_up', 'reverse_lunge', 'single_leg_db_calf_raise', 'bodyweight_single_calf', 'dead_bug', 'side_plank'],
    effect: 'single-leg, calf and core work, so you hold your form when you are tired',
  },
  contact: {
    boost: ['row', 'hinge', 'carry', 'core'],
    prefer: ['trap_bar_deadlift', 'pullup', 'farmers_carry', 'barbell_bent_row', 'kb_swing', 'kb_suitcase_carry'],
    effect: 'pulling, hip and carrying work, for strength when you grapple or tackle',
  },
};

export interface SportPosition {
  value: string;
  label: string;
  /** Always in the session, right after the two main lifts are picked */
  boost: Movement[];
  effect: string;
}

export interface SportDefinition {
  value: string;
  label: string;
  demand: SportDemand;
  positions?: SportPosition[];
}

const pos = (value: string, label: string, boost: Movement[], effect: string): SportPosition => ({
  value,
  label,
  boost,
  effect,
});

export const SPORTS: SportDefinition[] = [
  {
    value: 'soccer',
    label: 'Soccer',
    demand: 'sprint',
    positions: [
      pos('goalkeeper', 'Goalkeeper', ['overhead', 'squat'], 'You always train your shoulders and legs, for diving and jumping'),
      pos('defender', 'Defender', ['squat', 'row'], 'You always train your legs and back, for duels and headers'),
      pos('midfielder', 'Midfielder', ['lunge', 'core'], 'You always get single-leg and core work, because you run the most'),
      pos('forward', 'Forward', ['leg_curl', 'hinge'], 'You always train your hamstrings, because you sprint the most'),
    ],
  },
  {
    value: 'basketball',
    label: 'Basketball',
    demand: 'sprint',
    positions: [
      pos('guard', 'Guard', ['lunge', 'calves'], 'You always get single-leg and calf work, for quick cuts'),
      pos('forward', 'Forward', ['squat', 'overhead'], 'You always train your legs and shoulders, for jumping and finishing'),
      pos('center', 'Center', ['squat', 'row'], 'You always train your legs and back, for holding your spot'),
    ],
  },
  {
    value: 'football',
    label: 'Football',
    demand: 'contact',
    positions: [
      pos('line', 'Line', ['squat', 'press'], 'You always train legs and pressing, for pushing people'),
      pos('skill', 'Receiver, back or safety', ['leg_curl', 'lunge'], 'You always get hamstring and single-leg work, for speed'),
      pos('linebacker', 'Linebacker or tight end', ['hinge', 'row'], 'You always train your hips and back, for tackling'),
      pos('quarterback', 'Quarterback', ['rear_delt', 'core'], 'You always get rear shoulder and core work, for throwing'),
      pos('kicker', 'Kicker or punter', ['lunge', 'core'], 'You always get single-leg and core work, for kicking'),
    ],
  },
  {
    value: 'baseball',
    label: 'Baseball or softball',
    demand: 'overhead',
    positions: [
      pos('pitcher', 'Pitcher', ['rear_delt', 'lunge'], 'You always get rear shoulder and single-leg work, for throwing'),
      pos('catcher', 'Catcher', ['squat', 'glute'], 'You always train your legs and glutes, for getting up from a squat'),
      pos('field', 'Infield or outfield', ['lunge', 'leg_curl'], 'You always get single-leg and hamstring work, for sprinting'),
    ],
  },
  {
    value: 'volleyball',
    label: 'Volleyball',
    demand: 'overhead',
    positions: [
      pos('hitter', 'Hitter or blocker', ['squat', 'rear_delt'], 'You always train your legs and rear shoulders, for jumping and hitting'),
      pos('setter', 'Setter', ['overhead', 'core'], 'You always train your shoulders and core, for setting'),
      pos('libero', 'Libero', ['lunge', 'core'], 'You always get single-leg and core work, for digging'),
    ],
  },
  { value: 'tennis', label: 'Tennis or racket sport', demand: 'overhead' },
  {
    value: 'hockey',
    label: 'Hockey or lacrosse',
    demand: 'sprint',
    positions: [
      pos('goalie', 'Goalie', ['lunge', 'core'], 'You always get single-leg and core work, for moving side to side'),
      pos('defense', 'Defense', ['squat', 'row'], 'You always train your legs and back, for battles'),
      pos('forward', 'Forward or midfield', ['leg_curl', 'lunge'], 'You always get hamstring and single-leg work, for speed'),
    ],
  },
  {
    value: 'rugby',
    label: 'Rugby',
    demand: 'contact',
    positions: [
      pos('forward', 'Forward', ['squat', 'row'], 'You always train your legs and back, for scrums'),
      pos('back', 'Back', ['leg_curl', 'lunge'], 'You always get hamstring and single-leg work, for speed'),
    ],
  },
  { value: 'cricket', label: 'Cricket', demand: 'overhead' },
  {
    value: 'track',
    label: 'Track and field',
    demand: 'sprint',
    positions: [
      pos('sprints', 'Sprints or hurdles', ['leg_curl', 'hinge'], 'You always train your hamstrings and hips, for speed'),
      pos('jumps', 'Jumps', ['squat', 'calves'], 'You always train your legs and calves, for jumping'),
      pos('throws', 'Throws', ['press', 'hinge'], 'You always train pressing and hips, for throwing'),
      pos('distance', 'Distance', ['lunge', 'calves'], 'You always get single-leg and calf work, for the miles'),
    ],
  },
  { value: 'running', label: 'Running', demand: 'endurance' },
  { value: 'cycling', label: 'Cycling', demand: 'endurance' },
  { value: 'swimming', label: 'Swimming', demand: 'overhead' },
  { value: 'martial_arts', label: 'Martial arts or wrestling', demand: 'contact' },
  { value: 'dance', label: 'Dance or gymnastics', demand: 'sprint' },
];

export const SPORT_BY_VALUE: Record<string, SportDefinition> = Object.fromEntries(SPORTS.map((s) => [s.value, s]));
