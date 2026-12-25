# Obsidian OS — Master Product & Engineering Specification

> Complete specification for building the adaptive Nutrition, Strength Training, and 84-Micronutrient operating system modeled on MacroFactor's **Obsidian & Telemetry** design system and adherence-neutral coaching philosophy.
>
> **Note:** This is the original master product & engineering brief. Where it differs from the other documents, they win. The Demo Sandbox it describes, for example, has been dropped. It is now operationalized across [`docs/PRD.md`](PRD.md) (scope & acceptance criteria), [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) (technical blueprint & schema), [`docs/ROADMAP.md`](ROADMAP.md) (phased delivery & active sprint), and [`docs/design.md`](design.md) (authoritative UI/UX & styling).

## Table of Contents
1. [Frontend Design System: "Obsidian & Telemetry"](#1-frontend-design-system-obsidian--telemetry)
2. [Firebase Authentication, Cloud Firestore & Offline Sync Layer](#2-firebase-authentication-cloud-firestore--offline-sync-layer)
3. [Three-Pillar Navigation & Unified Hub Architecture](#3-three-pillar-navigation--unified-hub-architecture)
4. [Dynamic Conditional Onboarding Engine (30+ Branching Questions)](#4-dynamic-conditional-onboarding-engine-30-branching-questions)
5. [Central Command Hub (`Hub` Tab)](#5-central-command-hub-hub-tab)
6. [Nutrition Wing (`Nutrition` Tab — MacroFactor Engine + 84 Micronutrients)](#6-nutrition-wing-nutrition-tab--macrofactor-engine--84-micronutrients)
7. [Fitness & Strength Wing (`Fitness` Tab — Solo + Bot Coach, Workouts & Cardio)](#7-fitness--strength-wing-fitness-tab--solo--bot-coach-workouts--cardio)

---

Build a complete, production-grade adaptive Nutrition, Strength Training, and 84-Micronutrient operating system modeled on MacroFactor's "Obsidian & Telemetry" design system and adherence-neutral coaching philosophy. Build with Vite, React, TypeScript, and Tailwind CSS, backed by Firebase (Authentication + Cloud Firestore with offline IndexedDB persistence).

---

## 1. Frontend Design System: "Obsidian & Telemetry"

*Target files: `src/styles/tokens.css` & `src/components/ui/`*

Establish a reusable design-system layer before building feature screens so every card, ring, chart, pill, modal, and input shares consistent visual craft:

- **Surface Elevation & Border Tokens (Low-Glare OLED Dark Architecture):**
  - `--bg-canvas`: `#050507` (Deep obsidian canvas to prevent pure-white halation while keeping OLED contrast sharp)
  - `--bg-surface-1`: `#0E1014` (Primary card surface — elevated matte charcoal)
  - `--bg-surface-2`: `#161920` (Nested interactive containers, input wells, segmented controls)
  - `--bg-surface-3`: `#1F232D` (Hover/active states, pressed rows, active pills)
  - `--bg-glass`: `rgba(14, 16, 20, 0.82)` with `backdrop-filter: blur(18px) saturate(160%)` (Sticky headers, bottom tab bar, floating action dock)
  - `--border-hairline`: `rgba(255, 255, 255, 0.07)` (Crisp 1px structural borders on cards and dividers)
  - `--border-focus`: `rgba(0, 210, 255, 0.45)` (Subtle focus ring on active inputs)
- **Typography & Tabular Telemetry Rules:**
  - Font Stack: `Inter` / `-apple-system` / `SF Pro Display` for geometric UI, paired with `JetBrains Mono` / `SF Mono` for precision timestamps and telemetry readouts.
  - Enforce `font-variant-numeric: tabular-nums lining-nums` across ALL calorie counts, macro grams, scale weights, sets, reps, rest timers, and micronutrient percentages so live updates never jitter horizontally.
  - Type Scale: Hero Metric (`32px–36px`, `700`, `-0.03em`), Card Title (`15px`, `600`, `#F3F4F6`), Micro Telemetry Label (`11px`, `600`, uppercase, `0.06em`, `#6B7280`), Food/Exercise Row Title (`14px`, `500`, `#E5E7EB`), Subtext (`12px`, `#8E95A2`).
- **Semantic Color Palette & Adherence-Neutral Rules:**
  - Nutrition: Calories/Energy `#00D2FF` (Electric Cyan), Protein `#10B981` (Emerald), Carbs `#F59E0B` (Amber), Dietary Fat `#F43F5E` (Coral Rose).
  - Fitness & Telemetry: Strength/Hypertrophy Volume `#818CF8` (Electric Violet), Expenditure/EMA Trend Line `#A78BFA` (Indigo-Violet), Cardio/Steps/NEAT `#14B8A6` (Teal), Personal Records `#FBBF24` (Warm Gold).
  - Adherence-Neutral Rule: Never use red warning colors, penalty alerts, or guilt copy when calories/macros exceed 100% or a day/workout is missed. Overflow segments render in calm, muted slate-cyan (`#334155` / `#475569`) with neutral `+kcal` telemetry.
- **Reusable Primitive UI Components (`src/components/ui/`):**
  1. `TelemetryCard`: Matte `#0E1014` card (`16px` radius, `1px solid rgba(255,255,255,0.07)`, inner top-edge highlight `inset 0 1px 0 rgba(255,255,255,0.04)`).
  2. `MacroRing` & `SegmentedProgressBar`: Smooth animated SVG circular rings (`stroke-linecap="round"`) and multi-segment horizontal bars with neutral overflow handling.
  3. `InteractiveTelemetryChart`: Custom responsive SVG/Canvas line & bar chart with cubic-bezier trend curves, raw scatter dots, shaded confidence bands, and a tap-and-hold / mouse-scrub vertical crosshair updating a live floating readout pill.
  4. `SegmentedControl`: Dark pill switcher (`#161920` track, `#252A34` sliding thumb) for `Targets vs. Expenditure`, `30D / 90D / All`, and `Daily vs. 7-Day Avg`.
  5. `BottomSheetModal`: Spring-animated slide-up drawer on mobile (centered modal on desktop) with drag handle, backdrop blur, and safe-area padding.
  6. `NumericKeypadStepper`: Tactile weight/rep/serving stepper with `- / +` buttons and instant numeric entry.

---

## 2. Firebase Authentication, Cloud Firestore & Offline Sync Layer

*Target files: `src/lib/firebase.ts`, `src/services/firestoreSync.ts`, `src/components/AuthGate.tsx`, `firestore.rules`*

Implement `src/lib/firebase.ts` and `src/services/firestoreSync.ts` configured via `VITE_FIREBASE_*` environment variables (with a seamless local-demo guest fallback mode if `.env` keys are omitted so the app boots immediately):

- **Firebase Authentication (`src/components/AuthGate.tsx`):**
  - Google Sign-In (`GoogleAuthProvider`) and Email/Password Sign-Up & Sign-In in the Obsidian UI.
  - Auth-aware routing:
    - Unauthenticated -> Dark landing/auth screen ("Continue with Google", "Email Sign-In", "Try Demo Sandbox").
    - Authenticated + `users/{uid}.onboardingCompleted !== true` -> Launches the 30+ Question Dynamic Onboarding Wizard.
    - Authenticated + `onboardingCompleted === true` -> Loads directly into the Central Command Hub.
- **Offline-First Cloud Firestore (`initializeFirestore` with `persistentLocalCache` + `persistentMultipleTabManager`):**
  - All meal logs, quick-add/quick-edit estimates, scale weigh-ins, body measurements, workout sets, and adaptive check-ins write optimistically to IndexedDB first and sync automatically to Firestore when online.
  - Subcollection Schema under `users/{uid}`:
    - `users/{uid}`: `{ profile, onboardingAnswers, onboardingCompleted, programMode: 'coached' | 'collaborative' | 'manual', activePlan, currentTDEE, expenditureModifiers, macroTargets, priorityMicronutrients, gymProfiles, activeGymProfileId, cycleTrackingEnabled, shortcutsConfig, updatedAt }`
    - `users/{uid}/dailyLogs/{YYYY-MM-DD}`: `{ date, meals: MealEntry[], quickAdds: QuickAddEntry[], dayQuickEstimateKcal, waterMl, steps, cardioSessions: CardioEntry[], cyclePhaseTag, dailyTotals, dailyMicronutrients }` (strictly local `YYYY-MM-DD` date keys, never UTC `.toISOString()`)
    - `users/{uid}/biometrics/{YYYY-MM-DD}`: `{ date, scaleWeightKg, emaTrendWeightKg, bodyFatPct, measurements: Record<string, number>, progressPhotoRef, notes }`
    - `users/{uid}/workouts/{workoutId}`: `{ id, date, gymProfileId, splitDayName, durationMinutes, exercises: LoggedExercise[], totalVolumeKg, prsHit: PRBadge[] }`
    - `users/{uid}/checkIns/{YYYY-MM-DD}`: `{ date, previousTDEE, newTDEE, deltaCalories, confidenceScore, status: 'accepted' | 'held' }`
    - `users/{uid}/customFoods/{foodId}` & `users/{uid}/customRecipes/{recipeId}`: Custom foods, scanned barcodes, and recipes built/imported from text or photos.
- **Firestore Security Rules (`firestore.rules` in project root):**
  - Enforce `request.auth != null && request.auth.uid == userId` on all reads and writes under `/users/{userId}/{document=**}`.

---

## 3. Three-Pillar Navigation & Unified Hub Architecture

Organize the app around a **Central Hub** synthesizing telemetry from two coupled domains (**Nutrition** and **Fitness & Strength**):

- **Primary Navigation Shell (Frosted-glass Bottom Tab Bar on mobile + Collapsible Left Rail on desktop):**
  1. `Hub` (Central Command Center — cross-domain synthesis, Energy Balance widget with Targets vs. Expenditure toggle, unified timeline, and quick-capture bar)
  2. `Nutrition` (MacroFactor-style Food Log, USDA + Barcode + AI Photo/Text/Label Scanner, Recipe Builder/Importer, Adaptive TDEE Strategy & Check-Ins, and 84-Micronutrient DRI Telemetry)
  3. `Fitness` (Solo & Guided Bot Coach Workout Logger, Gym Profiles & Equipment Filter, Exercise Swap & Warm-Up Planner, RIR/RPE/Supersets/Myoreps/Partials, Plate Calculator, Rest Timer, PR & Volume Tracker, and Cardio/NEAT)
  4. `Analytics` (Longitudinal charts with scrub tooltips, 30D/90D/All ranges, Average Calories & Average Protein summaries, Scale vs. Trend Weight, Expenditure vs. Training Volume, Strength e1RM curves, and Micronutrient Coverage)
  5. `Profile & Lab` (Firebase Account & Sync Status, Dynamic Onboarding re-run, Program Mode selector, Gym Profiles, Shortcuts Toolbar & Cycle Tracking toggles, Progress Photos & Measurements, Custom Foods/Exercises, and JSON Export)
- **Customizable Shortcuts Toolbar & Global `+` Quick-Action Dock:**
  - Prominent central glowing cyan `+` button and customizable shortcuts bar offering **Log Nutrition** (Scan Barcode, AI Meal Photo, AI Text/Voice Log, Nutrition Label Scan, Recipe Import from Text/Photo, Search USDA, Quick-Add Macros/Calories, Quick-Edit Day Estimate) and **Log Training** (Start Today's Workout with Coach Bot, Solo Freeform Workout, Log Cardio / Steps, Log Weight & Measurements).

---

## 4. Dynamic Conditional Onboarding Engine (30+ Branching Questions)

*Target file: `src/lib/onboardingEngine.ts`*

Implement `src/lib/onboardingEngine.ts` as a conditional Directed Acyclic Graph (DAG) covering Nutrition and Fitness where every node defines `visibleIf(state)`, `title(state)`, `subtitle(state)`, `getOptions(state)`, and `getDefault(state)`:

- **Branching Domains & Conditional Logic:**
  1. **Biometrics & Baseline:** Biological sex, age/DOB, height (ft/in or cm), current weight (lbs or kg), estimated body fat % (visual body-fat selector cards + "I don't know" fallback switching BMR from Katch-McArdle to Mifflin-St Jeor), 30-day weight trend, and optional body measurements / optional cycle tracking opt-in.
  2. **Primary Goal, Pacing & Program Mode:** `fat_loss`, `body_recomp`, `muscle_gain`, `maintenance`, or `athletic`, plus initial program style (`coached` auto-adjusted targets, `collaborative` guided macro sliders, or `manual` custom daily/per-day targets—switchable anytime without losing data).
     - `fat_loss`: Unlocks goal weight, weekly loss rate (`0.25%`–`1.0%` BW/wk with low-BF safety caps), diet break / refeed cadence, and raises protein floor to `1.0–1.2 g/lb` lean mass.
     - `body_recomp`: Skips aggressive rate sliders, unlocks training-day surplus (`+150 kcal`) vs. rest-day deficit (`-250 kcal`) calorie cycling, and requires resistance training frequency input.
     - `muscle_gain`: Unlocks lean-gain rate (`0.15%`–`0.4%` BW/wk) and hypertrophy volume targets.
     - `maintenance`: Skips goal weight/deadlines; unlocks reverse-diet ramp vs. immediate steady maintenance.
     - `athletic`: Unlocks primary sport/position, season phase (`in_season` vs. `off_season`), and peri-workout carb fueling presets.
  3. **Fitness, Gym Profiles, Equipment & Split Configuration:**
     - Primary training mode (`strength_hypertrophy`, `sports_endurance`, `hybrid`, `none`).
     - If `trainingMode !== 'none'`: Unlocks weekly lifting days (1–7), preferred split structure (Upper/Lower A/B, Push/Pull/Legs, Full Body, or Custom), equipment checklist (Full Commercial Gym, Home Dumbbells, Pull-Up Bar, Weighted Vest, Adjustable Bench, Barbell/Rack, Treadmill, Stationary Bike, Bodyweight Only), session duration, typical RPE/RIR intensity, and upper/lower or compound/isolation emphasis preferences.
     - If `trainingMode === 'none'`: Automatically skips lifting split, equipment, RPE, and calorie cycling questions, while expanding daily step/NEAT granularity.
  4. **Cardio & Daily NEAT:** Daily step count bracket (`<4k`, `4k-7k`, `7k-10k`, `10k+`) and dedicated weekly cardio modalities/minutes (incline walking, indoor cycling, running, pickup sports).
  5. **Nutrition & Micronutrient Rules:** Dietary pattern (`omnivore`, `vegetarian_dairy`, `vegan`, `pescatarian`, `custom`), allergies, protein preference, carb/fat ratio preference, calorie cycling toggle, check-in day, weigh-in frequency, and priority micronutrients (auto-preselecting Vitamin B12, Iron, Zinc, Calcium, and Omega-3 for vegetarian/vegan profiles).
- **Back-Navigation State Pruning & Unified Blueprint Summary:**
  - Going back and changing any answer runs `pruneHiddenAnswers(state)` to purge stale branch values and dynamically recalculates `Step X of ~Y` with a context pill showing how prior answers shaped the question.
  - Conclude onboarding by writing the completed profile to `users/{uid}` in Firestore and displaying an interactive **Unified Nutrition & Strength Blueprint** summary screen before launching the Hub.

---

## 5. Central Command Hub (`Hub` Tab)

Design the `Hub` screen as a high-density daily command cockpit linking both wings:

- **Top Telemetry Strip:** Today's Metabolic Mode badge (e.g., `Training Day • Upper Body A • +150 kcal Cycling`), Firebase cloud-sync status pill (`Synced` / `Offline Cached`), and an interactive 7-day horizontal date strip with completion dots.
- **Dual-Wing Daily Pulse Cards (Side-by-Side on Desktop, Stacked on Mobile):**
  - **Nutrition Pulse Card:** Calories consumed vs. dynamic daily target (remaining kcal), segmented Protein / Carbs / Fat bars, and top priority micronutrient status pills.
  - **Fitness & Movement Pulse Card:** Today's scheduled workout card with one-tap `"Start Workout"` CTA (or `"Active Recovery / Light Cardio"` on rest/cardio days), live daily steps & cardio minutes ring, and weekly hard-sets completion meter.
- **Cross-Domain Synthesis Strip:**
  - Interactive **Energy Balance** widget with a one-tap toggle between **Targets** (`Intake vs. Target`) and **Expenditure** (`Intake vs. Adaptive TDEE` over 30 days), **EMA Trend Weight** vs. raw scale weight, and **Post-Workout Fueling Status** when a lifting session is logged.
- **Unified Chronological Activity Feed:**
  - Interleaves logged meals, quick-add estimates, completed strength workouts, cardio sessions, and scale weigh-ins in a clean timeline with tap-to-inspect details.

---

## 6. Nutrition Wing (`Nutrition` Tab — MacroFactor Engine + 84 Micronutrients)

- **Coached, Collaborative & Manual Modes + Adaptive Expenditure (`src/lib/adaptiveEngine.ts`):**
  - Compute Exponential Moving Average (`alpha = 0.13`) scale trend weight and rolling 7-to-14-day true TDEE (`avgLoggedCalories - ((deltaTrendWeightLbs * 3500) / days)`), supporting optional step-informed and goal-based expenditure modifiers and persisting weekly snapshots to `users/{uid}/checkIns/{YYYY-MM-DD}`.
  - Interactive Weekly Coach Check-In modal with goal-completion ring, updated TDEE, calorie/macro deltas, and `Accept` / `Hold` actions without guilt or penalty for partial logging weeks.
- **Multi-Modal Food Logging, Recipe Importer & USDA FoodData Central (`src/services/foodService.ts`):**
  - Query USDA FoodData Central API (`Foundation` and `SR Legacy` prioritized first for complete 84-micronutrient lab data, then `Branded`), paired with a built-in 60+ whole-food starter database, Custom Food & Multi-Ingredient Recipe builders (including AI text/photo recipe parsing and "Explode Recipe" into ingredients), live camera Barcode Scanner (`html5-qrcode` / `BarcodeDetector` + Open Food Facts fallback), and AI Natural-Language / Meal-Photo / Nutrition-Label Scanner (client-side 1024px JPEG compression + deterministic local fallback).
  - Timeline food log supporting hourly/meal grouping, multi-select copy or move across dates, quick-add calories/macros, and quick-edit daily calorie estimates.
- **Complete 84-Micronutrient & DRI Engine (`src/lib/micronutrientEngine.ts`):**
  - Track all 84 nutrients across 5 collapsible categories: **Vitamins (14)**, **Minerals (16)**, **Amino Acids (19)**, **Fatty Acids & Lipids (23)**, and **Carbs, Fibers & Bioactives (12)** with personalized age/sex/weight DRI targets, Tolerable Upper Limits (UL), 7-day average toggle, and expandable "Top Food Contributors Today".

---

## 7. Fitness & Strength Wing (`Fitness` Tab — Solo + Bot Coach, Workouts & Cardio)

Implement `src/lib/fitnessEngine.ts` and the `Fitness` workspace supporting both **self-directed solo logging** and **interactive guidance from a built-in rule-based + AI Workout Coach Bot**:

- **Gym Profiles, Equipment Filtering & Exercise Library:**
  - Support multiple Gym Profiles (e.g., Commercial Gym, Home Garage, Travel/Bodyweight) filtering a searchable 120+ Exercise Library tagged by primary/secondary muscles, movement pattern (`push`, `pull`, `squat`, `hinge`, `carry`, `core`), and equipment.
  - Include smart warm-up set suggestions, one-tap exercise swap alternatives, and custom exercise creation.
- **Active Workout Logger & Workout Coach Bot:**
  - Set-by-set logging (`Set`, `Previous Best`, `Weight`, `Reps`, `RIR / RPE`, `Warmup / Working / Drop Set / Superset / Myoreps / Partial Reps` tags, and completion checkmarks) with automatic rest timer, plate/dumbbell calculator, and live **PR Detection** (Estimated 1RM via Epley `weight * (1 + reps/30)`, Volume PR, Rep PR) with gold PR badges.
  - Built-in **Workout Coach Bot** drawer/panel inside the session and split view that can generate or adapt routines, suggest next-session progressive overload (`+1–2 reps` or `+2.5–5 lbs` when hitting top rep range at `>= 2 RIR`), recommend exercise swaps for missing gear or joint discomfort, and explain volume/recovery adjustments—while letting the user override or log solo at any time.
- **Muscle Group Volume & Cardio/NEAT Tracker:**
  - Tracks weekly hard working sets per muscle group against MEV / MAV / MRV landmarks, plus a dedicated Cardio & Daily Step Logger with MET-based expenditure estimates.
- **One-Click Demo Seeder:**
  - Include a `"Seed 14-Day Telemetry Demo"` button in Profile & Lab (and automatic seeding in Demo Sandbox mode) that populates 14 days of realistic nutrition logs, scale weights, expenditure telemetry, and completed workouts into Firestore/local cache so every chart, PR badge, check-in, and micronutrient bar is immediately testable.
