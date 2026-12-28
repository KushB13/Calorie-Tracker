# System Architecture (`docs/ARCHITECTURE.md`)

> **Authoritative technical blueprint for Obsidian OS (`Calorie-Tracker`): folder structure, tech stack, state management, Firestore schema, and external API/AI communication.**
>
> **Separation of concerns:**
> - **`docs/ARCHITECTURE.md` (this file)** owns the technical system blueprint (code layout, data flow, database schema, security rules, and APIs).
> - **[`docs/design.md`](design.md)** stays focused **purely on UI/UX and styling** (tokens, typography, component visuals, motion, and screen layouts).
> - **[`docs/PRD.md`](PRD.md)** owns product requirements, acceptance criteria, and out-of-scope boundaries.
> - **[`docs/ROADMAP.md`](ROADMAP.md)** owns phased delivery order and active sprint tasks.
> - **[`docs/development-workflow.md`](development-workflow.md)** owns branching, CI, secrets, and Vercel production deployment.
> - **[`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md)** documents past architectural, AI, and UI bugs and their fixes.

---

## 1. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Build & Bundler** | Vite 6 (`@vitejs/plugin-react`) | Fast dev server, TypeScript bundling, build-time `VITE_*` env injection |
| **UI Runtime** | React 19 + TypeScript 5.7 | Strict type-checked component tree (`tsc -b`) |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) + CSS custom properties (`src/styles/tokens.css`) | Design-token styling following `docs/design.md` |
| **Client State** | Zustand 5 (`useAppStore`, `useCoachStore`, `useToastStore`) | Reactive in-memory workspace state + optimistic persistence |
| **Backend / Auth / DB** | Firebase 11 (Auth + Cloud Firestore) | Google & Email/Password auth; offline-first Firestore with `persistentLocalCache` + `persistentMultipleTabManager` |
| **Barcode Scanning** | `html5-qrcode` + native `BarcodeDetector` | Live camera barcode scanning |
| **Icons** | `lucide-react` + `CoachMark` | Quiet, single-colour icons |
| **AI & Nutrition APIs** | Google Gemini REST (`generativelanguage.googleapis.com`), USDA FoodData Central, Open Food Facts | 3-channel AI coaching/parsing, lab-grade micronutrient lookup, barcode lookup |
| **Testing & CI** | Vitest 3 (`src/__tests__/`) + Playwright (`e2e/smoke.spec.ts`) + GitHub Actions | Unit tests, typecheck, production build, Chromium smoke tests |
| **Hosting** | Vercel (`vercel.json` disables auto Git builds; deployed only from GitHub Actions on `main`) | Production hosting, and the one server function in `api/` |

---

## 2. Repository & Folder Structure

```text
Calorie-Tracker/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                # Typecheck, Vitest, Vite build, Playwright smoke, Vercel deploy
│   │   └── changelog.yml         # Enforces docs/CHANGELOG.md update on PRs
│   ├── ISSUE_TEMPLATE/           # Bug report & Feature request templates
│   └── copilot-instructions.md   # AI instruction entrypoint (synced with AGENTS/CLAUDE/GEMINI.md)
├── docs/                         # Authoritative project documentation (read in full before acting)
│   ├── PRD.md                    # Product requirements, user stories, acceptance criteria, out of scope
│   ├── ARCHITECTURE.md           # Technical blueprint (this file)
│   ├── ROADMAP.md                # Phased plan, active sprint, upcoming milestones
│   ├── design.md                 # Pure UI/UX & visual design system
│   ├── development-workflow.md   # Branching, PR, CI, secrets, Vercel deploy, issue & bug rules
│   ├── CHANGELOG.md              # Release & PR history (updated every PR)
│   ├── LESSONS-LEARNED.md        # Bug post-mortems & prevention rules
│   └── prompt.md                 # Original master product & engineering brief
├── api/
│   └── ai.ts                     # Server function that holds the Gemini keys (Vercel, /api/ai)
├── scripts/                      # Vite plugins: keepKeysOut (no keys in the build), localAi (/api/ai in dev)
├── e2e/
│   └── smoke.spec.ts             # Playwright Chromium smoke tests (load `fixtures/sampleWorkspace.ts` into the store)
├── src/
│   ├── components/
│   │   ├── AuthGate.tsx          # Google/Email Auth + onboarding gate
│   │   ├── analytics/            # AnalyticsScreen, BodyHealthScoreCard, TrendForecastCard
│   │   ├── coach/                # CoachButton, CoachSheet, useCoachConversation, DayStrata, CoachTelemetryCard, CoachHabits
│   │   ├── fitness/              # FitnessScreen (Train), SessionStrata, MuscleSets, TrainingBlock, ActiveWorkoutLogger, ExerciseLibraryModal (search), ExercisePage, WorkoutFinished, WorkoutSummary, etc.
│   │   ├── habits/               # HabitsScreen, TodayHabits, HabitOrder, HabitDot (today's tap), HabitAmount (exact number), DueHabits (reminders on Today), HabitNote, HabitArchive, HabitGrid, HabitPage (month), HabitForm, habitLook (icons, ideas); colors are in `src/lib/habitColors.ts`, so the + menu loads no icons
│   │   ├── hub/                  # HubScreen (Today), CustomizeDashboardScreen, NextLayerSheet, HabitGrains, MacroFigures, TodayFace
│   │   ├── layout/               # AppShell (bottom bar, toast, rest timer, search bar on Food and Train), QuickActionDock, ScreenHeader
│   │   ├── nutrition/            # NutritionScreen (Food), FoodLoggerSheet, BarcodeScanner, MicronutrientPanel, WeeklyCheckInModal, GapCloserModal
│   │   ├── onboarding/           # OnboardingWizard, ChoiceLayers, AnswerChips, SetupLayers, BlueprintSummary
│   │   ├── profile/              # ProfileLabScreen, WeighInModal
│   │   ├── strata/               # The layer drawings every screen is made of: Ground, DayFace, StrataStream, WeekPlan, Rows, GoldVein, etc.
│   │   ├── strategy/             # StrategyScreen (Plan), CheckInCountdownHero, GoalEditorModal
│   │   └── ui/                   # Reusable primitives (BottomSheetModal, HorizontalRulerDial, ScrollWheelPicker, InteractiveTelemetryChart, SegmentedControl, etc.)
│   ├── data/                     # Static datasets: exercises.ts (135 checked ones, the only ones plans and AI pick from), moreExercises.ts (515 more for search, downloaded on demand through `src/lib/moreExercises.ts`), sports.ts (what each sport and position needs), micronutrients.ts (84 DRI), starterFoods.ts (60+ whole foods)
│   ├── lib/                      # Pure domain engines & Firebase init (no UI)
│   │   ├── activeWorkoutStorage.ts # Keeps the workout in progress through a reload
│   │   ├── adaptiveEngine.ts     # EMA trend weight (alpha=0.13) & rolling TDEE
│   │   ├── buddyEngine.ts        # Coach offline replies and app map (name predates Coach)
│   │   ├── signedInUser.ts       # Who is signed in, for the AI server
│   │   ├── strataEngine.ts       # Turns a day's food into the layers drawn on screen
│   │   ├── strataShapes.ts       # The wave shapes every layer is drawn with
│   │   ├── nextLayerEngine.ts    # Coach's next-meal idea, picked from the person's own past meals
│   │   ├── allergens.ts          # Leaves out food that clashes with a saved allergy (names only)
│   │   ├── coachHabits.ts        # What Coach can do with habits: checks what the AI sends, finds the habit, its own Undo
│   │   ├── coachActionExecutor.ts# Live plan read/write mutations + Undo snapshots
│   │   ├── feel.ts               # Every vibration and sound, and the switch that turns them off
│   │   ├── firebase.ts           # Firebase app and sign-in
│   │   ├── firestoreDb.ts        # The database + persistentLocalCache (downloads on its own)
│   │   ├── fitnessEngine.ts      # Epley e1RM, PR detection, MEV/MAV/MRV volume landmarks, MET cardio
│   │   ├── micronutrientEngine.ts# 84-micronutrient DRI/UL aggregation & top contributors
│   │   ├── landing.ts            # The order food pours into the day
│   │   ├── motion.ts             # Times for motion that runs in code, counting, and Open
│   │   ├── onDemand.ts           # Screens that download when they are needed
│   │   ├── omniCoachEngine.ts    # Deterministic coaching insights & readiness scoring
│   │   ├── onboardingEngine.ts   # 30+ question conditional DAG, pruneHiddenAnswers & rebuildTrainingWeek
│   │   ├── personForAi.ts        # Setup answers in words, for every AI prompt (no name, email or birth date)
│   │   ├── planExplanation.ts    # Why each number is what it is, and what a changed food answer does to it
│   │   ├── planRefinement.ts     # Swaps the AI may pick from, and the check of its answer
│   │   ├── plannedWorkout.ts     # Planned exercise → sets ready to log (last weight or a careful guess)
│   │   ├── exerciseSearch.ts     # Finds exercises by name, muscle or gear, with short forms and typos
│   │   ├── planDays.ts           # Adds an exercise to a plan day or a workout, with Undo
│   │   ├── undo.ts               # Deletes that can be undone, and putting things back in place
│   │   ├── workoutSummary.ts     # What a finished workout says, and records in plain words
│   │   └── trainingPlan.ts       # Answers → split, exercises, sets, reps, weekdays & the reasons shown
│   ├── services/                 # Side-effectful I/O & external APIs
│   │   ├── aiService.ts          # 3-channel AI calls to /api/ai + deterministic fallbacks
│   │   ├── firestoreSync.ts      # The way to the database: loads firestoreData.ts and passes saves on
│   │   ├── firestoreData.ts      # Firestore CRUD and live listeners
│   │   ├── mutationIds.ts        # Anti-loop mutation IDs
│   │   └── foodService.ts        # USDA FoodData Central, Open Food Facts, starter DB search
│   ├── store/                    # Zustand stores
│   │   ├── useAppStore.ts        # Central workspace state (userDoc, dailyLogs, biometrics, workouts, checkIns, custom items, UI route)
│   │   ├── useCoachStore.ts      # Coach open state and this session's chat (in memory only)
│   │   └── useToastStore.ts      # One short confirmation at a time, with one button if needed
│   ├── styles/
│   │   └── tokens.css            # Canonical CSS variables for surfaces, channels, motion
│   ├── types/
│   │   └── index.ts              # Shared TypeScript domain interfaces
│   ├── utils/
│   │   ├── date.ts               # Local YYYY-MM-DD helpers (never UTC .toISOString())
│   │   └── units.ts              # Canonical metric (kg/cm/ml) <-> Imperial display conversions
│   └── __tests__/                # Vitest unit & smoke test suites; `fixtures/` holds sample data the app never imports
├── firestore.rules               # Strict per-user Firestore security rules
├── playwright.config.ts          # Playwright E2E configuration
├── vercel.json                   # Disables Vercel automatic Git builds
└── vite.config.ts                # Vite + Tailwind + @ alias configuration
```

---

## 3. State Management & Data Flow

1. **Unidirectional Store Pattern:** React components read from and dispatch actions to `useAppStore` (`src/store/useAppStore.ts`) and `useCoachStore` (`src/store/useCoachStore.ts`).
2. **Optimistic Local Writes:** Every mutation updates Zustand state immediately, then persists asynchronously:
   - **Authenticated Mode:** Writes to Cloud Firestore via `src/services/firestoreSync.ts`, which relies on Firebase's IndexedDB `persistentLocalCache` for instant offline reads/writes and automatic background sync.
   - There is no local-only mode. If Firebase can't start, sign-in says so.
   - **Workout in progress:** kept on the device in `localStorage`, one key for each account (`src/lib/activeWorkoutStorage.ts`). The store saves it on every change and brings it back when that account signs in. It reaches Firestore on Finish.
   - **After Finish:** the store keeps which workout's summary is on Train (`finishedWorkout`) and whether it has played. It is not saved, so a reload goes back to Train.
   - **Rest timer:** the store keeps the time rest ends, and time left is read from the clock. `useRestTimer` and `useWorkoutSession` (`src/components/layout/useWorkoutSession.ts`) run it, keep the screen on during a workout and get the sound ready. `src/lib/feel.ts` makes the sound and every vibration. Its on/off switch is kept on the device.
3. **Answers from the server:** listeners only fill the store and never save, so there are no loops. Every collection under `users/{uid}` is read with `listen` and saved through `send` (`src/services/firestoreData.ts`): the first answer always counts, also offline with changes still to send, and later ones wait while this device is saving, so the answer to one save can't undo the next (`LL-054`). The user document instead skips the echo of its own saves, by the mutation ID from `mutationIds.ts` (`createMutationId()`, bounded to 300 entries, and `isLocalMutationEcho()`).
   - **Clearing a value:** set its key to `undefined`. Records under `users/{uid}` are saved by `saveRecord`, which replaces each named part whole and removes keys set to `undefined`. Keys left out are not touched. Weigh-ins only remove values that had loaded, and save measurements one by one (`LL-049`).
4. **Canonical Units & Local Dates:**
   - All stored weights (`kg`), heights (`cm`), and fluids (`ml`) are metric; `src/utils/units.ts` converts at UI boundaries.
   - All daily log, biometric, and check-in keys use local `YYYY-MM-DD` strings from `src/utils/date.ts` — never UTC `.toISOString().slice(0, 10)`.

---

## 4. Database Schema & Security (`firestore.rules`)

`firestore.rules` denies all access by default and allows `read, write` **only** when `request.auth != null && request.auth.uid == userId` under `/users/{userId}`:

| Document / Subcollection Path | Key Fields |
|---|---|
| `users/{uid}` | `profile`, `onboardingAnswers`, `onboardingCompleted`, `programMode` (`coached` \| `collaborative` \| `manual`), `activePlan`, `currentTDEE`, `expenditureModifiers`, `macroTargets`, `priorityMicronutrients`, `gymProfiles`, `activeGymProfileId`, `cycleTrackingEnabled`, `shortcutsConfig`, `updatedAt` |
| `users/{uid}/dailyLogs/{YYYY-MM-DD}` | `date`, `meals: MealEntry[]`, `quickAdds: QuickAddEntry[]`, `dayQuickEstimateKcal`, `waterMl`, `steps`, `cardioSessions: CardioEntry[]`, `cyclePhaseTag`, `dailyTotals`, `dailyMicronutrients` |
| `users/{uid}/biometrics/{YYYY-MM-DD}` | `date`, `scaleWeightKg`, `emaTrendWeightKg`, `bodyFatPct`, `measurements`, `progressPhotoRef`, `notes` |
| `users/{uid}/workouts/{workoutId}` | `id`, `date`, `gymProfileId`, `splitDayName`, `durationMinutes`, `exercises: LoggedExercise[]`, `totalVolumeKg`, `prsHit: PRBadge[]` |
| `users/{uid}/checkIns/{YYYY-MM-DD}` | `date`, `previousTDEE`, `newTDEE`, `deltaCalories`, `confidenceScore`, `status` (`accepted` \| `held`) |
| `users/{uid}/customFoods/{foodId}` | Custom `FoodItem` definitions & scanned barcodes |
| `users/{uid}/customRecipes/{recipeId}` | Multi-ingredient `CustomRecipe` definitions |
| `users/{uid}/customExercises/{exerciseId}` | User-defined `ExerciseDefinition` entries, and copies of the ones they use from the big list (`fromBigList: true`), so names show without it |
| `users/{uid}/habits/{habitId}` | A `Habit` people made: name, icon, color, `repeat`, optional `goal` (`target`, `unit`, `step`), `order` and `done` (a map of `YYYY-MM-DD` to 1, or to the amount counted). `past` keeps earlier `repeat` and `goal` values with the day each stopped, so always ask `aimOn` in `src/lib/ownHabits.ts` what a day aimed for. A tap toward a goal is saved with `increment`, so taps on two devices add up. `reminders` are local `HH:MM` times that only `dueSince` reads, and `notes` (by `YYYY-MM-DD`) are saved one day at a time like `done`. `pauses` holds the times it was archived (no `to` means it still is), so lists use `activeHabits`, not every habit. `category` is a plain word on the habit; there is no separate list. Each day is saved as its own field and changes to the habit never include `done`, so two devices can't undo each other |

---

## 5. External APIs & 3-Channel Gemini AI Architecture

Food databases are called directly from the browser. Gemini goes through our own server function, so its keys never reach the browser. Everything falls back to local data or offline answers.

1. **Google Gemini, through `api/ai.ts` (a Vercel function at `/api/ai`):**
   - **How a question travels:** `aiService.ts` sends the channel, the model and the question with the person's Firebase ID token. The function checks the token's signature, project and expiry, adds the key for that channel, and passes Google's answer back.
   - **Who can use it:** anyone signed in. There is no limit per person (the owner's choice, 2026-12-25). It only forwards questions to Gemini Flash models, or the one set in `VITE_GEMINI_MODEL`.
   - **Three channels, each with its own key.** Google counts limits per project, and the owner keeps all three keys in one project, so they share one limit. Keys from separate projects would split it, with no code change:
     - `chat` (`GEMINI_CHAT_API_KEY`): Coach chat + `coachActionExecutor.ts` live plan edits (`coachHabits.ts` for habits).
     - `nutrition` (`GEMINI_NUTRITION_API_KEY`): Natural-language meal parsing, compressed 1024px JPEG meal photo & nutrition label OCR, recipe parsing, and `GapCloserModal`.
     - `intelligence` (`GEMINI_INTELLIGENCE_API_KEY`): `CoachFineTune` (setup and Your training), `DailyBriefingCard`, `WeeklyCheckInModal` executive brief, `SplitArchitectModal`, `ReadinessCoachCard`, `BodyHealthScoreCard`, `MicronutrientCoachCard`, `TrendForecastCard`.
     - Optional shared fallback: `GEMINI_API_KEY`. The old `VITE_` names still work on the server until they are deleted. Default model `gemini-3.5-flash-lite` (`VITE_GEMINI_MODEL`, not a secret), skipping retired models in `DEPRECATED_MODELS`.
   - **Keys can't come back:** `scripts/keepKeysOut.ts` stops every build, production included, that would put a Gemini key in the site. Never read a secret through a `VITE_` name in `src/`: Vite copies those into the public script.
   - **Without a key or a sign-in:** offline answers. If the server has no key for a channel, the app stops asking until the next reload.
   - **Local development:** `npm run dev` answers `/api/ai` itself (`scripts/localAi.ts`) with the keys in `.env.local`.
   - **Error Handling Invariants (see `LL-000`, `LL-006`, `LL-007`):** `normalizeApiKey` strips accidental surrounding quotes/whitespace; invalid keys (HTTP 400) fail fast without retrying every fallback model; primary endpoint errors are preserved rather than masked by backup endpoints.
   - **Protected Boundary:** Never modify `api/ai.ts`, `src/services/aiService.ts`, `src/lib/firebase.ts`, `src/lib/firestoreDb.ts`, `firestore.rules`, or API-key handling as a side effect of another change.
2. **USDA FoodData Central (`VITE_USDA_API_KEY`, defaults to `DEMO_KEY`):**
   - Queries `Foundation` and `SR Legacy` datasets first for complete 84-micronutrient lab profiles, then `Branded` foods, merged with `src/data/starterFoods.ts`.
3. **Open Food Facts:**
   - Barcode lookup fallback for packaged items scanned via `BarcodeScanner.tsx`.

---

## 6. Motion and Loading

- **Motion:** one shared set of moves (classes in `src/index.css`, and `OpenFrom` with `src/lib/motion.ts` for the one that is measured), a counting number (`CountUp`), a day that waits for sheets to close before it changes (`useShownDay`), and one helper for vibration and sound (`src/lib/feel.ts`). Screens use these and don't write their own keyframes (tested). Tokens stay in `src/styles/tokens.css` and keyframes in `src/index.css`. Prefer CSS and the browser's own animation tools over a library.
- **Loading** ([#60](https://github.com/KushB13/Calorie-Tracker/issues/60)): the first script holds only sign-in, the bottom bar and the store, and stays under 200 KB compressed. `npm run size` measures it after a build, and CI warns when it grows past that.
  - **Screens and large sheets** are made with `onDemand` (`src/lib/onDemand.ts`) in `App.tsx` and shown inside `ScreenOnDemand` or `SheetOnDemand` (`src/components/ui/OnDemandView.tsx`), which draw the wait and the message when a download fails. If Try again fails too, the page reloads, when there is a connection (`LL-052`). Never import a screen into `App.tsx` directly. Today downloads at once and the rest once someone is on Today, unless their phone is set to save data.
  - **Firestore** is only imported by `src/services/firestoreData.ts` and `src/lib/firestoreDb.ts`. Everything else goes through `firestoreSync.ts`, which loads them. The app opens only after they have loaded, so nothing can be logged before it can be saved.
  - **The barcode scanner** downloads when the camera is opened.

---

## 7. Build, CI/CD & Deployment Pipeline

- **Build-Time Env Injection:** Vite inlines `VITE_*` variables into the client bundle at build time (`LL-006`). Updating keys in Vercel requires a new `main` deploy to take effect.
- **CI Gates (`.github/workflows/ci.yml`, `.github/workflows/changelog.yml`):**
  1. `Verify AI instruction files point to the rules` (checks `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` reference core `docs/` files).
  2. `Typecheck, unit tests & build` (`npm run typecheck`, `npm test`, `npx vite build`).
  3. `Browser smoke tests` (`npm run test:e2e` against Chromium).
  4. `Changelog updated` (verifies `docs/CHANGELOG.md` is modified on PRs).
  5. `Deploy to Vercel (production)` (runs **only** on `push` to `main` after both `checks` and `e2e` pass).
