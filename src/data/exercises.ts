import type { EquipmentId, ExerciseDefinition, GymProfile, MovementPattern, MuscleGroup } from '@/types';

export const DEFAULT_GYM_PROFILES: GymProfile[] = [
  {
    id: 'commercial_gym',
    name: 'Commercial Gym',
    description: 'Full barbells, racks, dumbbells, cables, machines, and cardio floor',
    equipment: [
      'commercial_gym',
      'barbell_rack',
      'dumbbells',
      'adjustable_bench',
      'flat_bench',
      'cables_machines',
      'pullup_bar',
      'kettlebell',
      'resistance_bands',
      'treadmill',
      'stationary_bike',
      'bodyweight',
    ],
  },
  {
    id: 'home_garage',
    name: 'Home Garage',
    description: 'Adjustable dumbbells, bench, pull-up bar, weighted vest, bands, and bike',
    equipment: [
      'dumbbells',
      'adjustable_bench',
      'pullup_bar',
      'weighted_vest',
      'kettlebell',
      'resistance_bands',
      'stationary_bike',
      'bodyweight',
    ],
  },
  {
    id: 'travel_bodyweight',
    name: 'Travel / Bodyweight',
    description: 'Zero-equipment hotel & calisthenics training anywhere',
    equipment: ['bodyweight', 'resistance_bands', 'pullup_bar'],
  },
];

type ExTuple = [
  id: string,
  name: string,
  primary: MuscleGroup,
  secondary: MuscleGroup[],
  pattern: MovementPattern,
  equipment: EquipmentId[],
  isCompound: boolean,
  repRange: [number, number],
  restSec: number,
  cues?: string,
];

/**
 * 135-Exercise Library tagged by primary/secondary muscles, movement pattern,
 * required equipment, compound flag, rep range, rest period, and coaching cues.
 */
const RAW_EXERCISES: ExTuple[] = [
  // ================= CHEST (16) =================
  ['barbell_bench_press', 'Barbell Bench Press', 'chest', ['triceps', 'shoulders'], 'push', ['barbell_rack', 'adjustable_bench'], true, [5, 8], 150, 'Retract scapulae, controlled touch at lower sternum, drive feet into floor.'],
  ['incline_barbell_bench', 'Incline Barbell Bench Press', 'chest', ['shoulders', 'triceps'], 'push', ['barbell_rack', 'adjustable_bench'], true, [6, 10], 135, 'Set bench 30°; touch upper chest cleanly without flaring elbows past 60°.'],
  ['db_flat_bench_press', 'Dumbbell Flat Bench Press', 'chest', ['triceps', 'shoulders'], 'push', ['dumbbells', 'adjustable_bench'], true, [8, 12], 120, 'Deep stretch at bottom, press in subtle arc without clanging dumbbells.'],
  ['db_incline_press', 'Incline Dumbbell Press', 'chest', ['shoulders', 'triceps'], 'push', ['dumbbells', 'adjustable_bench'], true, [8, 12], 120, '30° incline, slow 2-second eccentric into full upper-pec stretch.'],
  ['machine_chest_press', 'Machine Chest Press', 'chest', ['triceps', 'shoulders'], 'push', ['cables_machines'], true, [8, 12], 105, 'Seat aligned with mid-chest; lock shoulder blades into pad.'],
  ['incline_machine_press', 'Plate-Loaded Incline Chest Press', 'chest', ['shoulders', 'triceps'], 'push', ['cables_machines', 'commercial_gym'], true, [8, 12], 105, 'Pause briefly at full stretch before driving smoothly.'],
  ['smith_incline_press', 'Smith Machine Incline Press', 'chest', ['shoulders', 'triceps'], 'push', ['commercial_gym', 'cables_machines'], true, [8, 12], 120, 'Consistent bar path for high-output upper-pec hypertrophy.'],
  ['weighted_chest_dip', 'Weighted Chest Dip', 'chest', ['triceps', 'shoulders'], 'push', ['pullup_bar', 'weighted_vest'], true, [6, 10], 120, 'Lean torso 25° forward, descend until shoulders reach elbow crease.'],
  ['cable_chest_fly', 'Standing Cable Chest Fly', 'chest', ['shoulders'], 'push', ['cables_machines'], false, [12, 15], 75, 'Soft elbow bend, sweep arms together emphasizing pec convergence.'],
  ['low_to_high_cable_fly', 'Low-to-High Cable Fly', 'chest', ['shoulders'], 'push', ['cables_machines'], false, [12, 15], 75, 'Drive hands up and inward to bias clavicular upper pec fibers.'],
  ['pec_deck_fly', 'Pec Deck Machine Fly', 'chest', ['shoulders'], 'push', ['cables_machines', 'commercial_gym'], false, [10, 15], 75, 'Keep chest tall; control deep stretch without shoulder roll.'],
  ['db_flat_fly', 'Dumbbell Flat Fly', 'chest', ['shoulders'], 'push', ['dumbbells', 'adjustable_bench'], false, [10, 15], 75, 'Arc wide with slight bend; pause 1s at bottom stretch.'],
  ['db_incline_fly', 'Incline Dumbbell Fly', 'chest', ['shoulders'], 'push', ['dumbbells', 'adjustable_bench'], false, [12, 15], 75, 'Stretch across upper chest on a 30° bench.'],
  ['pushup', 'Push-Up', 'chest', ['triceps', 'shoulders', 'core'], 'push', ['bodyweight'], true, [12, 20], 75, 'Rigid plank line from heels to crown; full chest-to-floor range.'],
  ['weighted_pushup', 'Weighted Vest Push-Up', 'chest', ['triceps', 'shoulders', 'core'], 'push', ['bodyweight', 'weighted_vest'], true, [8, 15], 90, 'Brace glutes and abs under load; pause at bottom.'],
  ['deficit_pushup', 'Deficit Push-Up', 'chest', ['triceps', 'shoulders'], 'push', ['bodyweight'], true, [10, 18], 75, 'Elevate hands on handles or dumbbells for extra pec stretch.'],
  ['db_floor_press', 'Dumbbell Floor Press', 'chest', ['triceps', 'shoulders'], 'push', ['dumbbells'], true, [8, 12], 105, 'Lie on the floor, pause when your upper arms touch it, then press.'],
  ['incline_pushup', 'Hands-Up Push-Up', 'chest', ['triceps', 'shoulders', 'core'], 'push', ['bodyweight'], true, [8, 15], 75, 'Hands on a table or sofa. Lower the surface as you get stronger.'],

  // ================= BACK (18) =================
  ['pullup', 'Pull-Up', 'back', ['biceps', 'forearms'], 'pull', ['pullup_bar'], true, [6, 12], 120, 'Full dead-hang stretch; drive elbows down toward hips.'],
  ['weighted_pullup', 'Weighted Pull-Up', 'back', ['biceps', 'forearms'], 'pull', ['pullup_bar', 'weighted_vest'], true, [5, 8], 150, 'Controlled descent, chest toward bar, zero kipping.'],
  ['chinup', 'Chin-Up (Supinated)', 'back', ['biceps', 'forearms'], 'pull', ['pullup_bar'], true, [6, 12], 120, 'Shoulder-width underhand grip for lats and peak biceps stretch.'],
  ['lat_pulldown_wide', 'Wide-Grip Lat Pulldown', 'back', ['biceps', 'forearms'], 'pull', ['cables_machines'], true, [8, 12], 105, 'Pull to upper clavicle while keeping ribcage stacked.'],
  ['lat_pulldown_neutral', 'Neutral-Grip Lat Pulldown', 'back', ['biceps', 'forearms'], 'pull', ['cables_machines'], true, [8, 12], 105, 'Drive elbows close to ribs for deep lower-lat bias.'],
  ['barbell_bent_row', 'Barbell Bent-Over Row', 'back', ['biceps', 'hamstrings', 'core'], 'pull', ['barbell_rack'], true, [6, 10], 135, '45° hip hinge; pull bar smoothly to lower ribs.'],
  ['pendlay_row', 'Pendlay Row', 'back', ['biceps', 'hamstrings', 'core'], 'pull', ['barbell_rack'], true, [5, 8], 135, 'Reset bar dead-stop on floor each rep; explosive concentric.'],
  ['chest_supported_db_row', 'Chest-Supported Dumbbell Row', 'back', ['biceps', 'shoulders'], 'pull', ['dumbbells', 'adjustable_bench'], true, [8, 12], 105, 'Eliminates lower-back fatigue; squeeze shoulder blades cleanly.'],
  ['single_arm_db_row', 'Single-Arm Dumbbell Row', 'back', ['biceps', 'forearms', 'core'], 'pull', ['dumbbells', 'adjustable_bench'], true, [8, 12], 90, 'Sweep dumbbell back toward hip pocket; full scapular protraction.'],
  ['seated_cable_row', 'Seated Cable Row (Neutral)', 'back', ['biceps', 'forearms'], 'pull', ['cables_machines'], true, [8, 12], 105, 'Keep torso quiet; pause at full thoracic contraction.'],
  ['chest_supported_tbar_row', 'Chest-Supported T-Bar Row', 'back', ['biceps', 'shoulders'], 'pull', ['commercial_gym', 'cables_machines'], true, [8, 12], 120, 'Heavy upper-back thickness without spinal shear.'],
  ['meadows_row', 'Single-Arm Landmine / Meadows Row', 'back', ['biceps', 'forearms'], 'pull', ['barbell_rack', 'commercial_gym'], true, [8, 12], 90, 'Staggered stance, drive elbow high and back.'],
  ['straight_arm_pulldown', 'Straight-Arm Cable Pulldown', 'back', ['triceps', 'core'], 'pull', ['cables_machines'], false, [12, 15], 75, 'Keep arms long; arc rope from overhead straight to thighs.'],
  ['db_pullover', 'Dumbbell Pullover', 'back', ['chest', 'triceps'], 'pull', ['dumbbells', 'adjustable_bench'], false, [10, 15], 75, 'Deep ribcage & lat stretch overhead, pull using lats.'],
  ['inverted_row', 'Inverted Bodyweight Row', 'back', ['biceps', 'core'], 'pull', ['bodyweight', 'pullup_bar'], true, [10, 15], 90, 'Keep body straight; pull sternum to bar.'],
  ['band_pull_apart', 'Resistance Band Pull-Apart', 'back', ['shoulders'], 'pull', ['resistance_bands'], false, [15, 25], 45, 'Squeeze mid-traps and rear delts with straight elbows.'],
  ['cable_face_pull', 'Cable Face Pull', 'back', ['shoulders'], 'pull', ['cables_machines'], false, [12, 20], 60, 'Pull rope to forehead with external shoulder rotation.'],
  ['barbell_shrug', 'Barbell / Dumbbell Shrug', 'back', ['forearms'], 'pull', ['dumbbells'], false, [10, 15], 75, 'Elevate traps straight up toward ears and hold 1s.'],
  ['db_bent_row', 'Dumbbell Bent-Over Row', 'back', ['biceps', 'forearms', 'core'], 'pull', ['dumbbells'], true, [8, 12], 105, 'Hinge at the hips with a flat back and pull both dumbbells to your hips.'],
  ['kb_row', 'Single-Arm Kettlebell Row', 'back', ['biceps', 'forearms', 'core'], 'pull', ['kettlebell'], true, [8, 12], 90, 'Lean one hand on your thigh or a chair and pull the bell to your hip.'],
  ['band_row', 'Resistance Band Row', 'back', ['biceps', 'forearms'], 'pull', ['resistance_bands'], true, [12, 20], 75, 'Loop the band around your feet or a post and pull your elbows back.'],
  ['floor_back_raise', 'Floor Back Raise', 'back', ['shoulders', 'glutes'], 'pull', ['bodyweight'], false, [12, 20], 45, 'Lie face down, lift your chest and arms into a Y, and hold for a second.'],

  // ================= QUADS (16) =================
  ['barbell_back_squat', 'Barbell Back Squat', 'quads', ['glutes', 'hamstrings', 'core'], 'squat', ['barbell_rack'], true, [5, 8], 180, 'Brace 360°, sit between hips to parallel+, drive knees out.'],
  ['barbell_front_squat', 'Barbell Front Squat', 'quads', ['glutes', 'core', 'back'], 'squat', ['barbell_rack'], true, [5, 8], 165, 'High elbows, upright torso, full knee flexion.'],
  ['hack_squat', 'Machine Hack Squat', 'quads', ['glutes'], 'squat', ['commercial_gym', 'cables_machines'], true, [8, 12], 150, 'Low foot placement for maximum quad bias; controlled depth.'],
  ['leg_press', '45° Leg Press', 'quads', ['glutes', 'hamstrings'], 'squat', ['commercial_gym', 'cables_machines'], true, [8, 15], 135, 'Keep lower back anchored to pad; full pain-free knee bend.'],
  ['pendulum_squat', 'Pendulum Squat', 'quads', ['glutes'], 'squat', ['commercial_gym'], true, [8, 12], 150, 'Smooth arc through deep knee flexion without lower-back load.'],
  ['bulgarian_split_squat', 'Bulgarian Split Squat', 'quads', ['glutes', 'hamstrings'], 'squat', ['dumbbells', 'adjustable_bench'], true, [8, 12], 105, 'Drop back knee straight down; drive cleanly through front midfoot.'],
  ['db_goblet_squat', 'Dumbbell Goblet Squat', 'quads', ['glutes', 'core'], 'squat', ['dumbbells'], true, [10, 15], 90, 'Heels slightly elevated for deep quad stretch.'],
  ['kb_goblet_squat', 'Kettlebell Goblet Squat', 'quads', ['glutes', 'core'], 'squat', ['kettlebell'], true, [10, 15], 90, 'Hold bell by horns at chest; stay tall through bottom.'],
  ['smith_squat', 'Smith Machine Heel-Elevated Squat', 'quads', ['glutes'], 'squat', ['commercial_gym', 'cables_machines'], true, [8, 12], 135, 'Feet slightly forward for vertical torso quad overload.'],
  ['db_walking_lunge', 'Dumbbell Walking Lunge', 'quads', ['glutes', 'hamstrings'], 'squat', ['dumbbells'], true, [10, 14], 105, 'Smooth strides, soft back-knee kiss, balanced torso.'],
  ['reverse_lunge', 'Dumbbell Reverse Lunge', 'quads', ['glutes', 'hamstrings'], 'squat', ['dumbbells'], true, [8, 12], 90, 'Knee-friendly single-leg quad and glute builder.'],
  ['leg_extension', 'Seated Leg Extension', 'quads', [], 'squat', ['cables_machines', 'commercial_gym'], false, [10, 15], 75, 'Pause 1s at peak lockout; slow 3s eccentric.'],
  ['sissy_squat', 'Bodyweight Sissy Squat', 'quads', ['core'], 'squat', ['bodyweight'], false, [10, 15], 75, 'Hips extended, lean back as knees travel forward under control.'],
  ['step_up', 'Weighted Box Step-Up', 'quads', ['glutes'], 'squat', ['dumbbells', 'adjustable_bench'], true, [10, 12], 90, 'Control descent without bouncing off trailing foot.'],
  ['pistol_squat_assisted', 'Assisted Pistol Squat', 'quads', ['glutes', 'core'], 'squat', ['bodyweight'], true, [6, 10], 90, 'Full single-leg control with light doorframe or rack assist.'],
  ['bodyweight_squat_tempo', 'Tempo Bodyweight Squat', 'quads', ['glutes'], 'squat', ['bodyweight'], true, [15, 25], 60, '3-1-1 tempo for travel quad stimulus.'],
  ['bodyweight_split_squat', 'Bodyweight Split Squat', 'quads', ['glutes'], 'squat', ['bodyweight'], true, [10, 20], 60, 'One foot forward, drop the back knee straight down, then stand up.'],

  // ================= HAMSTRINGS & GLUTES (18) =================
  ['barbell_rdl', 'Barbell Romanian Deadlift (RDL)', 'hamstrings', ['glutes', 'back', 'forearms'], 'hinge', ['barbell_rack'], true, [6, 10], 150, 'Push hips straight back with soft knees; stop when hips stop moving back.'],
  ['db_rdl', 'Dumbbell Romanian Deadlift', 'hamstrings', ['glutes', 'back'], 'hinge', ['dumbbells'], true, [8, 12], 120, 'Keep dumbbells shaving thighs; feel deep hamstring stretch.'],
  ['conventional_deadlift', 'Conventional Barbell Deadlift', 'hamstrings', ['glutes', 'back', 'quads', 'forearms'], 'hinge', ['barbell_rack'], true, [3, 6], 180, 'Pull slack out of bar, wedge hips, push floor away.'],
  ['trap_bar_deadlift', 'Trap Bar Deadlift', 'glutes', ['quads', 'hamstrings', 'back'], 'hinge', ['barbell_rack', 'commercial_gym'], true, [5, 8], 165, 'Neutral grip with balanced quad and posterior chain demand.'],
  ['seated_leg_curl', 'Seated Leg Curl', 'hamstrings', [], 'hinge', ['cables_machines', 'commercial_gym'], false, [10, 15], 75, 'Lock thigh pad tight for superior hip-flexed hamstring stretch.'],
  ['lying_leg_curl', 'Lying Leg Curl', 'hamstrings', [], 'hinge', ['cables_machines', 'commercial_gym'], false, [10, 15], 75, 'Keep pelvis pressed into bench throughout curl.'],
  ['nordic_hamstring_curl', 'Nordic Hamstring Curl', 'hamstrings', ['glutes'], 'hinge', ['bodyweight'], false, [5, 10], 105, 'Slow eccentric lowering with straight hips.'],
  ['single_leg_db_rdl', 'Single-Leg Dumbbell RDL', 'hamstrings', ['glutes', 'core'], 'hinge', ['dumbbells'], true, [8, 12], 90, 'Square pelvis to floor; hinge cleanly on working hip.'],
  ['barbell_hip_thrust', 'Barbell Hip Thrust', 'glutes', ['hamstrings', 'quads'], 'hinge', ['barbell_rack', 'adjustable_bench'], true, [8, 12], 135, 'Posterior pelvic tilt at lockout; chin tucked, ribs down.'],
  ['machine_hip_thrust', 'Machine Glute Drive / Hip Thrust', 'glutes', ['hamstrings'], 'hinge', ['commercial_gym', 'cables_machines'], true, [8, 15], 120, 'Full hip extension pause for 1s every rep.'],
  ['db_glute_bridge', 'Single-Leg Glute Bridge', 'glutes', ['hamstrings'], 'hinge', ['bodyweight'], false, [12, 18], 60, 'Drive through heel; squeeze glute at top without lumbar arch.'],
  ['cable_pull_through', 'Cable Pull-Through', 'glutes', ['hamstrings'], 'hinge', ['cables_machines'], true, [10, 15], 75, 'Smooth hip hinge against horizontal cable tension.'],
  ['back_extension_45', '45° Back / Glute-Ham Extension', 'glutes', ['hamstrings', 'back'], 'hinge', ['commercial_gym'], true, [10, 15], 90, 'Round upper back slightly to emphasize glutes and hams.'],
  ['kb_swing', 'Kettlebell Swing', 'glutes', ['hamstrings', 'core', 'back'], 'hinge', ['kettlebell'], true, [12, 20], 75, 'Crisp hip snap; arms act strictly as ropes.'],
  ['cable_glute_kickback', 'Cable Glute Kickback', 'glutes', ['hamstrings'], 'hinge', ['cables_machines'], false, [12, 15], 60, 'Extend hip cleanly without twisting lower back.'],
  ['hip_abduction_machine', 'Seated Hip Abduction Machine', 'glutes', [], 'hinge', ['commercial_gym', 'cables_machines'], false, [12, 20], 60, 'Lean slightly forward to maximize glute medius recruitment.'],
  ['good_morning', 'Barbell Good Morning', 'hamstrings', ['glutes', 'back'], 'hinge', ['barbell_rack'], true, [6, 10], 135, 'Rigid torso, deep hip hinge with moderate load.'],
  ['sliding_leg_curl', 'Floor Slider / Towel Leg Curl', 'hamstrings', ['glutes', 'core'], 'hinge', ['bodyweight'], false, [10, 15], 75, 'Keep hips bridged high while pulling heels toward glutes.'],

  // ================= SHOULDERS (16) =================
  ['barbell_ohp', 'Standing Barbell Overhead Press', 'shoulders', ['triceps', 'core'], 'push', ['barbell_rack'], true, [5, 8], 150, 'Squeeze glutes, press straight past nose, stack wrists over elbows.'],
  ['seated_db_ohp', 'Seated Dumbbell Overhead Press', 'shoulders', ['triceps'], 'push', ['dumbbells', 'adjustable_bench'], true, [8, 12], 120, 'Bench 75–80°; elbows angled 30° forward in scapular plane.'],
  ['arnold_press', 'Dumbbell Arnold Press', 'shoulders', ['triceps'], 'push', ['dumbbells', 'adjustable_bench'], true, [8, 12], 105, 'Smooth rotation from supinated front rack to overhead lockout.'],
  ['machine_shoulder_press', 'Machine Shoulder Press', 'shoulders', ['triceps'], 'push', ['cables_machines', 'commercial_gym'], true, [8, 12], 105, 'High stability for heavy deltoid hypertrophy.'],
  ['landmine_press', 'Half-Kneeling Landmine Press', 'shoulders', ['chest', 'triceps', 'core'], 'push', ['barbell_rack', 'commercial_gym'], true, [8, 12], 90, 'Shoulder-friendly upward arc with core anti-rotation.'],
  ['db_lateral_raise', 'Dumbbell Lateral Raise', 'shoulders', [], 'push', ['dumbbells'], false, [12, 20], 60, 'Raise in scapular plane (30° forward); lead with elbows.'],
  ['cable_lateral_raise', 'Single-Arm Cable Lateral Raise', 'shoulders', [], 'push', ['cables_machines'], false, [12, 18], 60, 'Set pulley at wrist height for peak tension in stretched position.'],
  ['machine_lateral_raise', 'Machine Lateral Raise', 'shoulders', [], 'push', ['commercial_gym', 'cables_machines'], false, [12, 20], 60, 'Smooth constant resistance across entire medial delt arc.'],
  ['lean_away_db_lateral', 'Lean-Away Dumbbell Lateral Raise', 'shoulders', [], 'push', ['dumbbells'], false, [12, 18], 60, 'Hold upright post to shift tension curve higher.'],
  ['rear_delt_pec_deck', 'Reverse Pec Deck (Rear Delt Fly)', 'shoulders', ['back'], 'pull', ['commercial_gym', 'cables_machines'], false, [12, 20], 60, 'Sweep hands wide rather than pinching shoulder blades.'],
  ['db_rear_delt_fly', 'Chest-Supported Dumbbell Rear Delt Fly', 'shoulders', ['back'], 'pull', ['dumbbells', 'adjustable_bench'], false, [12, 20], 60, '30° bench; push dumbbells out to sides.'],
  ['cable_rear_delt_cross', 'Cross-Body Cable Rear Delt Fly', 'shoulders', ['back'], 'pull', ['cables_machines'], false, [12, 18], 60, 'High-to-low diagonal sweep aligning with posterior delt fibers.'],
  ['cable_upright_row', 'Wide-Grip Cable Upright Row', 'shoulders', ['back'], 'pull', ['cables_machines'], true, [10, 15], 75, 'Pull elbows to shoulder height without internal impingement.'],
  ['db_upright_row', 'Dumbbell Upright Row', 'shoulders', ['back'], 'pull', ['dumbbells'], true, [10, 15], 75, 'Keep dumbbells slightly wide of torso for medial delts.'],
  ['pike_pushup', 'Elevated Pike Push-Up', 'shoulders', ['triceps'], 'push', ['bodyweight'], true, [8, 15], 90, 'Hips high, lower crown of head forward of hands.'],
  ['standing_db_press', 'Standing Dumbbell Overhead Press', 'shoulders', ['triceps', 'core'], 'push', ['dumbbells'], true, [8, 12], 105, 'Squeeze your glutes and press straight up without leaning back.'],
  ['band_lateral_raise', 'Resistance Band Lateral Raise', 'shoulders', [], 'push', ['resistance_bands'], false, [15, 25], 45, 'Stand on band and control top-end squeeze.'],

  // ================= BICEPS (12) =================
  ['barbell_curl', 'Barbell Biceps Curl', 'biceps', ['forearms'], 'pull', ['barbell_rack'], false, [8, 12], 90, 'Elbows pinned by ribs; full extension without torso swing.'],
  ['ez_bar_curl', 'EZ-Bar Curl', 'biceps', ['forearms'], 'pull', ['barbell_rack', 'commercial_gym'], false, [8, 12], 90, 'Wrist-friendly angled grip for heavy biceps loading.'],
  ['incline_db_curl', 'Incline Dumbbell Curl', 'biceps', ['forearms'], 'pull', ['dumbbells', 'adjustable_bench'], false, [10, 15], 75, '45° bench puts biceps long head in deep loaded stretch.'],
  ['bayesian_cable_curl', 'Bayesian Behind-Body Cable Curl', 'biceps', ['forearms'], 'pull', ['cables_machines'], false, [10, 15], 75, 'Step forward of low pulley for constant stretched-position tension.'],
  ['db_hammer_curl', 'Dumbbell Hammer Curl', 'biceps', ['forearms'], 'pull', ['dumbbells'], false, [10, 15], 75, 'Neutral grip targeting brachialis and brachioradialis.'],
  ['cable_rope_hammer_curl', 'Cable Rope Hammer Curl', 'biceps', ['forearms'], 'pull', ['cables_machines'], false, [10, 15], 75, 'Smooth constant tension throughout range.'],
  ['preacher_curl', 'EZ-Bar / Machine Preacher Curl', 'biceps', ['forearms'], 'pull', ['commercial_gym', 'cables_machines'], false, [8, 12], 75, 'Zero momentum; slow eccentric into bottom stretch.'],
  ['db_preacher_curl', 'Single-Arm Incline Bench Preacher Curl', 'biceps', ['forearms'], 'pull', ['dumbbells', 'adjustable_bench'], false, [10, 15], 60, 'Brace upper arm against steep bench backrest.'],
  ['concentration_curl', 'Seated Dumbbell Concentration Curl', 'biceps', [], 'pull', ['dumbbells'], false, [10, 15], 60, 'Strict peak-contraction curl braced against inner thigh.'],
  ['spider_curl', 'Chest-Supported Spider Curl', 'biceps', [], 'pull', ['dumbbells', 'adjustable_bench'], false, [10, 15], 60, 'Arms hang vertically over bench for maximum shortened squeeze.'],
  ['band_biceps_curl', 'Resistance Band Biceps Curl', 'biceps', ['forearms'], 'pull', ['resistance_bands'], false, [15, 25], 45, 'High-rep travel pump with controlled eccentric.'],
  ['reverse_barbell_curl', 'Reverse-Grip EZ/DB Curl', 'forearms', ['biceps'], 'pull', ['dumbbells'], false, [12, 16], 60, 'Pronated grip targeting forearms and brachioradialis.'],

  // ================= TRICEPS (12) =================
  ['cable_triceps_pushdown', 'Cable Rope Triceps Pushdown', 'triceps', [], 'push', ['cables_machines'], false, [10, 15], 75, 'Keep upper arms stationary; flare rope cleanly at lockout.'],
  ['straight_bar_pushdown', 'Cable Straight-Bar Pushdown', 'triceps', [], 'push', ['cables_machines'], false, [8, 12], 75, 'Heavy lateral/medial head lockout overload.'],
  ['overhead_cable_extension', 'Overhead Cable Rope Extension', 'triceps', [], 'push', ['cables_machines'], false, [10, 15], 75, 'Full overhead stretch biases triceps long head for hypertrophy.'],
  ['db_overhead_extension', 'Seated Dumbbell Overhead Extension', 'triceps', [], 'push', ['dumbbells', 'adjustable_bench'], false, [10, 15], 75, 'Lower dumbbell deep behind head; keep elbows narrow.'],
  ['ez_bar_skullcrusher', 'EZ-Bar Lying Triceps Extension (Skullcrusher)', 'triceps', [], 'push', ['barbell_rack', 'adjustable_bench'], false, [8, 12], 90, 'Lower behind crown of head for deep long-head tension.'],
  ['db_skullcrusher', 'Dumbbell Lying Triceps Extension', 'triceps', [], 'push', ['dumbbells', 'adjustable_bench'], false, [10, 15], 75, 'Neutral grip for comfortable elbow tracking.'],
  ['close_grip_bench', 'Close-Grip Barbell Bench Press', 'triceps', ['chest', 'shoulders'], 'push', ['barbell_rack', 'adjustable_bench'], true, [6, 10], 135, 'Hands shoulder-width; keep elbows tucked 30°.'],
  ['triceps_dip_machine', 'Seated Machine Dip', 'triceps', ['chest'], 'push', ['commercial_gym', 'cables_machines'], true, [8, 12], 90, 'Stay upright to keep load centered on triceps.'],
  ['diamond_pushup', 'Diamond Push-Up', 'triceps', ['chest'], 'push', ['bodyweight'], true, [10, 18], 75, 'Hands close beneath sternum; lock elbows smoothly.'],
  ['bench_dip', 'Bench Triceps Dip', 'triceps', ['shoulders'], 'push', ['bodyweight', 'adjustable_bench'], true, [12, 20], 60, 'Keep back close to bench; stop at 90° elbow angle.'],
  ['single_arm_cable_katana', 'Single-Arm Cross-Body Cable Triceps Extension', 'triceps', [], 'push', ['cables_machines'], false, [12, 16], 60, 'Natural elbow path aligned with shoulder joint.'],
  ['band_triceps_pushdown', 'Resistance Band Triceps Pushdown', 'triceps', [], 'push', ['resistance_bands'], false, [15, 25], 45, 'Anchor band high and lock out with crisp squeeze.'],
  ['db_kickback', 'Dumbbell Triceps Kickback', 'triceps', [], 'push', ['dumbbells'], false, [12, 18], 60, 'Hinge forward, keep your upper arms still and straighten your elbows.'],

  // ================= CALVES & FOREARMS (8) =================
  ['standing_calf_raise', 'Standing Machine Calf Raise', 'calves', [], 'squat', ['commercial_gym', 'cables_machines'], false, [10, 15], 75, 'Pause 2 full seconds in deep bottom stretch every rep.'],
  ['seated_calf_raise', 'Seated Calf Raise', 'calves', [], 'squat', ['commercial_gym', 'cables_machines'], false, [12, 20], 60, 'Bent-knee angle biases soleus; avoid bouncing.'],
  ['leg_press_calf_raise', 'Leg Press Calf Press', 'calves', [], 'squat', ['commercial_gym', 'cables_machines'], false, [12, 18], 60, 'Straight knee, full dorsiflexion pause at bottom.'],
  ['single_leg_db_calf_raise', 'Single-Leg Dumbbell Calf Raise', 'calves', [], 'squat', ['dumbbells'], false, [12, 18], 60, 'Stand on step edge for deep home-gym calf stretch.'],
  ['bodyweight_single_calf', 'Single-Leg Bodyweight Step Calf Raise', 'calves', [], 'squat', ['bodyweight'], false, [15, 25], 45, 'Slow 2-2-1 tempo on any stair edge.'],
  ['farmers_carry', 'Heavy Dumbbell Farmer’s Carry', 'forearms', ['core', 'back', 'shoulders'], 'carry', ['dumbbells'], true, [30, 60], 90, 'Reps = seconds walked. Ribs stacked, tall posture, crushing grip.'],
  ['kb_suitcase_carry', 'Kettlebell Single-Arm Suitcase Carry', 'forearms', ['core'], 'carry', ['kettlebell'], true, [30, 60], 75, 'Resist lateral torso lean while walking steadily.'],
  ['wrist_curl', 'Dumbbell Wrist Curl / Dead Hang', 'forearms', [], 'carry', ['dumbbells'], false, [15, 25], 45, 'Controlled wrist flexion or 45s pull-up bar dead hang.'],

  // ================= CORE & CARRIES (10) =================
  ['hanging_leg_raise', 'Hanging Leg / Knee Raise', 'core', ['forearms'], 'core', ['pullup_bar'], false, [10, 15], 75, 'Curl pelvis upward toward ribs rather than just swinging legs.'],
  ['cable_crunch', 'Kneeling Cable Crunch', 'core', [], 'core', ['cables_machines'], false, [12, 18], 60, 'Flex thoracic spine cleanly; hips remain stationary.'],
  ['ab_wheel_rollout', 'Ab Wheel Rollout', 'core', ['shoulders', 'back'], 'core', ['bodyweight'], false, [8, 15], 75, 'Posterior pelvic tilt throughout; avoid lower-back sag.'],
  ['pallof_press', 'Cable / Band Pallof Press', 'core', [], 'core', ['cables_machines', 'resistance_bands'], false, [12, 15], 60, 'Anti-rotation press straight out from sternum; hold 2s.'],
  ['weighted_plank', 'Forearm Plank', 'core', ['shoulders'], 'core', ['bodyweight'], false, [45, 75], 60, 'Reps = seconds. Pull elbows toward toes for maximal ab tension.'],
  ['dead_bug', 'Weighted Dead Bug', 'core', [], 'core', ['bodyweight'], false, [10, 16], 45, 'Keep lumbar spine glued flat to floor during opposite-limb reach.'],
  ['decline_crunch', 'Decline Bench Weighted Crunch', 'core', [], 'core', ['adjustable_bench'], false, [12, 18], 60, 'Controlled spinal flexion with plate/dumbbell at chest.'],
  ['cable_woodchopper', 'High-to-Low Cable Woodchopper', 'core', ['shoulders'], 'core', ['cables_machines'], false, [12, 15], 60, 'Rotate cleanly through thoracic spine and obliques.'],
  ['side_plank', 'Side Plank Hip Lift', 'core', ['glutes'], 'core', ['bodyweight'], false, [12, 20], 45, 'Strong lateral core and quadratus lumborum stability.'],
  ['bicycle_crunch_slow', 'Slow Tempo Bicycle Crunch', 'core', [], 'core', ['bodyweight'], false, [16, 24], 45, '2-second hold on each oblique rotation.'],
];

export const EXERCISE_LIBRARY: ExerciseDefinition[] = RAW_EXERCISES.map(
  ([
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    movementPattern,
    equipment,
    isCompound,
    defaultRepRange,
    defaultRestSeconds,
    cues,
  ]) => ({
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    movementPattern,
    equipment,
    isCompound,
    defaultRepRange,
    defaultRestSeconds,
    cues,
  })
);

export const EXERCISE_BY_ID: Record<string, ExerciseDefinition> = Object.fromEntries(
  EXERCISE_LIBRARY.map((ex) => [ex.id, ex])
);

/** Need the backrest up, so a flat bench is not enough */
const NEEDS_INCLINE = new Set([
  'incline_barbell_bench',
  'db_incline_press',
  'db_incline_fly',
  'chest_supported_db_row',
  'seated_db_ohp',
  'db_rear_delt_fly',
  'incline_db_curl',
  'db_preacher_curl',
  'spider_curl',
  'decline_crunch',
]);

const needsIncline = (ex: ExerciseDefinition) =>
  NEEDS_INCLINE.has(ex.id) || (Boolean(ex.fromBigList) && /incline|decline|preacher/i.test(ex.name));

/** Any one of the listed things is enough, not all of them */
const NEEDS_ANY_ONE = new Set(['pallof_press']);

/**
 * Checks whether an exercise can be performed with a given GymProfile's equipment.
 * Your body is always there, but anything listed next to it is still needed (LL-039).
 */
export function isExerciseAvailableInGym(
  exercise: ExerciseDefinition,
  gymEquipment: EquipmentId[]
): boolean {
  return missingGear(exercise, gymEquipment).length === 0;
}

/** What the exercise needs that this place does not have */
export function missingGear(exercise: ExerciseDefinition, gymEquipment: EquipmentId[]): EquipmentId[] {
  if (gymEquipment.includes('commercial_gym')) return [];
  const has = (req: EquipmentId) =>
    gymEquipment.includes(req) ||
    (req === 'adjustable_bench' && gymEquipment.includes('flat_bench') && !needsIncline(exercise));
  const needed = exercise.equipment.filter((req) => req !== 'bodyweight');
  if (NEEDS_ANY_ONE.has(exercise.id) && needed.some(has)) return [];
  return needed.filter((req) => !has(req));
}

const GEAR_NAMES: Record<EquipmentId, string> = {
  commercial_gym: 'a full gym',
  barbell_rack: 'a barbell',
  dumbbells: 'dumbbells',
  adjustable_bench: 'a bench',
  flat_bench: 'a bench',
  cables_machines: 'a cable machine',
  pullup_bar: 'a pull-up bar',
  weighted_vest: 'a weighted vest',
  kettlebell: 'a kettlebell',
  resistance_bands: 'bands',
  treadmill: 'a treadmill',
  stationary_bike: 'a bike',
  bodyweight: 'nothing',
};

/** Everything it takes: "dumbbells and a bench" */
export function gearWords(exercise: ExerciseDefinition): string {
  if (exercise.needs) return exercise.needs;
  const gear = exercise.equipment.filter((g) => g !== 'bodyweight').map((g) => GEAR_NAMES[g]);
  if (gear.length === 0) return GEAR_NAMES.bodyweight;
  return [...new Set(gear)].join(NEEDS_ANY_ONE.has(exercise.id) ? ' or ' : ' and ');
}

/** "a barbell and a bench", or nothing when this place has it all */
export function missingGearWords(exercise: ExerciseDefinition, gymEquipment: EquipmentId[]): string {
  const missing = missingGear(exercise, gymEquipment);
  if (missing.length === 0) return '';
  if (exercise.needs) return exercise.needs;
  if (missing.includes('commercial_gym')) return GEAR_NAMES.commercial_gym;
  return missing
    .map((g) => (g === 'adjustable_bench' && gymEquipment.includes('flat_bench') ? 'a bench that tilts' : GEAR_NAMES[g]))
    .join(' and ');
}

/**
 * Finds smart one-tap swap alternatives matching primary muscle + movement pattern
 * and filtered by the active GymProfile's equipment.
 */
export function getSwapAlternatives(
  exerciseId: string,
  allExercises: ExerciseDefinition[],
  gymEquipment: EquipmentId[],
  limit = 6
): ExerciseDefinition[] {
  const current = allExercises.find((e) => e.id === exerciseId);
  if (!current) return [];

  return allExercises
    .filter(
      (e) =>
        e.id !== current.id &&
        e.primaryMuscle === current.primaryMuscle &&
        isExerciseAvailableInGym(e, gymEquipment)
    )
    .sort((a, b) => {
      const aScore =
        (a.movementPattern === current.movementPattern ? 2 : 0) +
        (a.isCompound === current.isCompound ? 1 : 0);
      const bScore =
        (b.movementPattern === current.movementPattern ? 2 : 0) +
        (b.isCompound === current.isCompound ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}
