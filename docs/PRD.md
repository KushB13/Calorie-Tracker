# Product Requirements Document (`docs/PRD.md`)

> **Authoritative product scope, target users, user stories, acceptance criteria, and explicit out-of-scope boundaries for Obsidian OS (`Calorie-Tracker`).**
>
> **How this document fits with the rest of `docs/`:**
> - **`docs/PRD.md` (this file)** defines *what* we are building, *who* it is for, *done* conditions, and *what not to build*.
> - **[`docs/ARCHITECTURE.md`](ARCHITECTURE.md)** defines *how* the system is built technically (stack, folders, Firestore schema, state, and APIs).
> - **[`docs/design.md`](design.md)** defines *how it looks and feels* (tokens, typography, components, and screen layouts).
> - **[`docs/ROADMAP.md`](ROADMAP.md)** breaks this PRD into ordered phases, active sprint tasks, and future milestones.
> - **[`docs/development-workflow.md`](development-workflow.md)** defines *how changes ship* (issues, branches, PRs, CI, and deploys).
> - **[`docs/prompt.md`](prompt.md)** preserves the original master product & engineering brief.

---

## 1. Product Vision & Target Users

**Obsidian OS** is an adaptive **Nutrition, Strength Training, and 84-Micronutrient Operating System** built on adherence-neutral coaching and a mobile-first interface that draws every day as layers of rock ([`docs/design.md`](design.md)).

### Target Users
1. **Self-Quantified Lifters & Physique Athletes:** Users who track daily calories, macros, scale weight, and resistance training volume, and want evidence-based TDEE/macro adjustments without guilt or red-warning shame states.
2. **Micronutrient-Conscious & Lacto-Vegetarian Users:** Users who want full 84-micronutrient DRI/UL visibility (vitamins, minerals, amino acids, fatty acids, bioactives) alongside a built-in lacto-vegetarian-friendly whole-food starter database (dairy allowed; zero meat, fish, or eggs in the starter DB).
3. **People New to Tracking:** Users who have never tracked anything and want short setup, plain words and quick logging.

### Core Product Principles
- **Adherence-Neutral Coaching:** Never penalize, shame, or render red warning states when calorie/macro targets are exceeded or days are missed.
- **Mobile-First Parity:** Identical `390×844` / `max-w-[430px]` mobile-first experience on phones and desktop browsers.
- **Canonical Metric Storage:** Persist weights in `kg`, heights in `cm`, and volumes in `ml` internally; convert to Imperial (`lbs`, `ft/in`, `fl oz`) strictly at display/input boundaries.
- **Offline-First:** Every core workflow works offline via Firestore IndexedDB persistence, with deterministic local fallbacks when Gemini or USDA is unavailable.
- **Never Lose Work:** Anything a person has entered survives a reload, and anything they delete can be brought back.
- **A Signature Feel:** Motion is part of the product. Every action answers at once, moves like the same material, and follows [`docs/design.md`](design.md) section 8. It never slows anyone down.

---

## 2. Core User Stories & Acceptance Criteria

### A. Authentication & Dynamic Onboarding
- **US-A1 (Authentication):** As a user, I can sign in with Google or create/sign in with Email & Password.
  - *Done when:* `AuthGate` routes unauthenticated users to the auth screen, incomplete profiles to Onboarding, and completed profiles to Today without runtime errors.
- **US-A2 (Branching Onboarding DAG):** As a new user, I can complete a 3-stage (`Basics → Goal → Program`) conditional questionnaire that adapts to my sport, season, goal (`fat_loss`, `body_recomp`, `muscle_gain`, `maintenance`, `athletic`), training mode, equipment, and diet.
  - *Done when:* Back-navigation prunes hidden branch answers (`pruneHiddenAnswers`), body-fat fallback switches BMR between Katch-McArdle and Mifflin-St Jeor, calorie-deficit safety floors are enforced, and completion writes `users/{uid}` and displays the plan summary.
  - *Planned:* about 15 questions at the start, down from 34 to 44, with the rest asked later where they matter ([#59](https://github.com/KushB13/Calorie-Tracker/issues/59)). Safety questions stay at the start.

### B. Today & Quick Logging
- **US-B1 (Daily Overview):** As a user, I can see calories left, my meals as layers rising to the target, macros, this week's food and training, habits, my numbers (`Daily burn`, `Weight trend`, `Steps`, `Energy balance`) and pinned nutrients on Today.
  - *Done when:* Sections reflect live store data, respect the visibility and order set in `Change Today`, and follow `docs/design.md` tokens and `12px` minimum typography.
- **US-B1b (Own Habits):** As a user, I can make any habit, fill today's dot with one tap, and see the months behind it and my streak ([#111](https://github.com/KushB13/Calorie-Tracker/issues/111)).
  - *Done when:* A habit has a name, icon, color and goal (every day, certain weekdays, or a number of times a week or month). Past days can be fixed, future ones can't be filled. Streaks follow the goal: a day that wasn't planned never breaks one, and today only counts once it is over. Losing one is shown plainly, with no guilt and no red.
  - They show on Today and in the `+` menu too, in an order the user chooses.
  - A habit can count toward a daily goal ([#112](https://github.com/KushB13/Calorie-Tracker/issues/112)). Part of a goal shows as a paler dot and doesn't count as done. Changing the goal or how often applies from today and never rewrites past days.
  - A habit can have reminder times. From then until it is done it waits at the top of Today while the app is open. The app says plainly that the phone won't be notified. Any day up to today can hold a short note.
  - A habit can have one category, and the Habits screen can show one at a time. Archiving hides a habit everywhere but in the archive, asks nothing of it, and keeps its history and streak for when it comes back.
- **US-B2 (Log Something):** As a user, I can tap the central `+` button from any main tab to log food, scan barcodes, log a workout, record cardio/steps, or log a weigh-in.
  - *Done when:* The sheet renders above the bottom navigation (`z-index` / no trapped `transform` ancestors per `LL-002`) and reflects `userDoc.shortcutsConfig`.
  - Food can be logged from any screen without leaving it. Today shows the new layer pour into the day. Train, Plan and Trends say what was added.

### C. Food, Multi-Modal Logging & 84-Micronutrient Engine
- **US-C1 (Food by Meal, Date Navigation & In-Place Meal Editing):** As a user, I can view and log foods grouped by meal, switch between days with arrows or by tapping the week, edit a logged meal's serving/slot/hour in place, and copy/move items across dates.
  - *Done when:* Date keys use strictly local `YYYY-MM-DD` (never UTC `.toISOString()`), totals update immediately, in-place edits persist cleanly, and the bottom food search bar appears **only** on Food (`LL-008`).
  - *Planned:* a repeat meal takes two taps ([#87](https://github.com/KushB13/Calorie-Tracker/issues/87)), and logged food and quick adds can be edited directly ([#88](https://github.com/KushB13/Calorie-Tracker/issues/88)).
  - Deleting food, a quick add, cardio, a set, an exercise or something you made can be undone, and so can a check-in answer. A finished workout asks before it is deleted.
- **US-C2 (Multi-Modal Food Capture & Library Management):** As a user, I can log foods via USDA FoodData Central search, the 60+ whole-food starter DB, live barcode scanning, AI natural-language text, AI meal photo/nutrition-label OCR, user-pinned favorites/recents, custom foods, recipes (with multi-unit serving options like `g`, `oz`, `cup`, `serving`), or quick-add calories/macros, and edit/delete my custom foods and recipes.
  - *Done when:* Each mode produces a valid `MealEntry` or `QuickAddEntry` with deterministic fallback if Gemini/USDA keys are unavailable, and custom foods/recipes are searchable, editable, and deletable.
  - *Planned:* log by voice ([#89](https://github.com/KushB13/Calorie-Tracker/issues/89)).
- **US-C3 (84-Micronutrient DRI Telemetry):** As a user, I can inspect all 84 micronutrients across 5 collapsible categories (14 Vitamins, 16 Minerals, 19 Amino Acids, 23 Fatty Acids & Lipids, 12 Carbs/Fibers/Bioactives) against personalized DRI/UL targets and see top food contributors.
  - *Done when:* Category counts sum to 84 (`14+16+19+23+12 = 84`) and daily/7-day averages match logged food entries.
- **US-C4 (Daily Hydration Tracking):** As a user, I can track my daily water intake against a target in `ml` or `fl oz` with `+`, `-`, and quick-add controls.
  - *Done when:* Canonical `ml` persists to `dailyLogs` and UI labels/controls respect `unitSystem`.

### D. Adaptive Daily Burn, Plan & Weekly Check-Ins
- **US-D1 (EMA Trend & Adaptive TDEE):** As a user, I can see my EMA (`alpha = 0.13`) scale trend weight and rolling 7–14-day adaptive TDEE expenditure.
  - *Done when:* Unit tests in `adaptiveEngine.test.ts` pass and partial logging weeks never trigger guilt or penalty states.
- **US-D2 (Program Modes & Weekly Check-In):** As a user, I can choose who sets my targets: `Coach`, `Together` or `Me`, adjust macro distributions with `HorizontalRulerDial` (no native `<input type="range">`), and use the new targets or keep the current ones at each weekly check-in.
  - *Done when:* Check-in snapshots persist to `users/{uid}/checkIns/{YYYY-MM-DD}` and update `activePlan` / `macroTargets`.

### E. Train: Strength & Cardio
- **US-E1 (Gym Profiles & Split Planning):** As a user, I can manage multiple Gym Profiles (equipment sets) that filter the exercises, search 650 of them by name, muscle or gear, add any of them to a day or a workout, inspect Target Muscles and multi-week RIR progression, and generate or customize splits (including custom exercises).
  - *Done when:* Equipment filtering, exercise swaps, custom exercise lookup, and weekly MEV/MAV/MRV volume landmarks match logged/planned sets.
  - *Planned:* create and edit gyms and routines by hand ([#90](https://github.com/KushB13/Calorie-Tracker/issues/90)). Today gyms can only be picked.
- **US-E1a (Training That Fits Me):** As a user, I get a training week built from where I train, what I have there, my sport, position, season, practice and game days, days a week, time, experience, focus, effort and sore joints. I can see why, change any answer, preview the new week, and undo it.
  - *Done when:* every exercise can be done with the gear I listed, the number of workouts is the number of days I picked, no workout lands on a game day unless there is no free day left, every training question changes the plan, and my plan is never replaced without me asking.
- **US-E1b (AI That Knows Me):** As a user, my setup answers reach every AI feature, and AI fine-tunes my plan with swaps and tips it can explain.
  - *Done when:* the AI can only make swaps the app has checked for gear and sore joints, never changes calorie or macro targets, its tips respect diet and allergies, I can turn its changes off, and the plan works without it. Every setup question changes something in the app.
- **US-E1c (Why This Plan):** As a user, I can see where each number and workout comes from, and change the answer behind it.
  - *Done when:* the parts of my burn add up to the number on every other screen, a reason is only shown while it is still true, and changes show the new numbers first and can be undone.
- **US-E2 (Active Workout Logger & History):** As a user, I can log sets (`Warmup`, `Working`, `Drop Set`, `Superset`, `Myoreps`, `Partial`), weight, reps, and RIR/RPE alongside previous-session values, exercise notes, an auto rest timer, a live elapsed timer, a plate calculator, and live Epley e1RM / Volume / Rep PR detection, and inspect past workout details in history.
  - *Done when:* Completed sets persist to `users/{uid}/workouts/{workoutId}`, PR badges render in gold (`--color-pr`), elapsed/rest timers use fixed-width numerals (`.nums-fixed`), and past workouts can be inspected in detail.
  - A workout in progress survives a reload, and asks before it is saved with no sets done.
  - Rest keeps real time while the app is in the background, can be changed by 15 seconds, and ends with a sound, a vibration where the phone has one, and something to see. Profile turns the sound and vibration off. The app never promises a sound while the phone is locked.
  - Finishing shows a summary: the session as layers, time, sets, weight, records with the new and old best, and food as the next step. It opens again from past workouts, and never says a workout was less than another.
  - *Planned:* each exercise has its own progress page ([#91](https://github.com/KushB13/Calorie-Tracker/issues/91)).

### F. Deep Analytics, Profile Lab & Coach
- **US-F1 (Deep Analytics Drill-Downs):** As a user, I can open the `Weight`, `Burn` and `Food` trends across `1W / 1M / 3M / 6M / 1Y / All` ranges with Daily/Weekly/Monthly averaging and pointer scrubbing.
  - *Done when:* Charts scrub smoothly on touch/pointer and display `12px+` axis labels.
  - *Planned:* one takeaway per screen and a weekly recap ([#58](https://github.com/KushB13/Calorie-Tracker/issues/58)).
- **US-F2 (Coach):** As a user, I can open Coach from the top right of any tab to chat in plain English, ask about my day, and change my plan with 1-tap `Undo`. Coach has no name, face or character.
  - *Done when:* Coach replies use the Chat AI key (`GEMINI_CHAT_API_KEY`) with an offline fallback, every change shows its new and old value and can be undone cleanly, and no key, model or status code is ever shown.
  - *Habits:* Coach can make, change, tick, archive and bring back habits, each with Undo. Deleting always waits for a tap, an unclear name becomes a question, and suggested habits are added by tapping them. Notes on habits are never sent to the AI.
- **US-F3 (Profile & Lab):** As a user, I can switch units (`lbs`/`kg`, `ft/in`/`cm`), edit goals/check-in day/shortcuts/dietary rules, and export JSON data.
  - *Done when:* Unit toggles never cause rounding drift and JSON export downloads a valid workspace snapshot.
  - *Planned:* restore a backup and delete the account ([#94](https://github.com/KushB13/Calorie-Tracker/issues/94)), and compare photos and more measurements ([#93](https://github.com/KushB13/Calorie-Tracker/issues/93)).

---

## 3. Global Definition of Done (Every Change)

1. Matches visual and anti-squint rules in [`docs/design.md`](design.md) (`12px` text floor, `36px` tap targets, colour tokens only, no `<input type="range">`), and moves with the shared motion in its section 8.
2. Preserves technical invariants in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) (local `YYYY-MM-DD` dates, canonical metric storage, anti-loop Firestore sync, isolated 3-key Gemini routing).
3. Tracked in a GitHub Issue (`Closes #<number>`), documented in [`docs/CHANGELOG.md`](CHANGELOG.md), and (for bug fixes) recorded in [`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md).
4. Passes all four CI checks: `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`.

---

## 4. Explicit Out of Scope (Do Not Overbuild)

Unless explicitly requested in a new GitHub Issue approved by the repository owner, **do NOT build**:
- **Social & Community Features:** Public profiles, friend feeds, leaderboards, group challenges, or direct messaging.
- **Monetization & Billing:** Paywalls, Stripe/RevenueCat integration, subscription tiers, or trial gating.
- **Native Mobile Wrappers:** Capacitor, React Native, Expo, or native iOS/Android binaries (web/PWA mobile-first frame only).
- **Third-Party Wearable/Health OAuth Integrations:** Apple HealthKit, Google Fit/Health Connect, Garmin, Oura, or Whoop live OAuth syncs.
- **Multi-Tenant Coach/Client Portals:** Coach dashboards managing external client accounts.
- **Custom Backend Server:** Express/Fastify/Node API servers, PostgreSQL/SQLite databases, or custom auth servers (the app is strictly client-side React + Firebase + external APIs). Firebase's own managed services, such as App Check and AI Logic, are allowed ([#79](https://github.com/KushB13/Calorie-Tracker/issues/79)).
- **Demo Mode:** Sample accounts or preloaded data for visitors.
- **Mascots and Streak Pressure:** Characters, pets, confetti, streaks that can be lost (except on habits people make themselves, [#111](https://github.com/KushB13/Calorie-Tracker/issues/111)), or praise for eating less.
- **Medical Diagnosis or Prescriptive Claims:** Clinical diagnostics, eating-disorder treatment workflows, or medical advice.
