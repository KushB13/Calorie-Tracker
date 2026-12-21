# Lessons Learned: Bugs & Fixes (`docs/LESSONS-LEARNED.md`)

> A log of every bug we have hit: what it looked like, why it happened, how it was fixed, and how
> to recognise it if it comes back. **Search this file before fixing any bug** — the fix may
> already be known.
>
> **Rule:** every pull request that fixes a bug adds an entry here (see
> `docs/development-workflow.md` §14). Entries are blameless: describe the problem, not who caused it.
> Technical invariants derived from these lessons are also captured in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) and [`docs/PRD.md`](PRD.md).

---

## How to use this log

1. **A bug appears** → search this page (Ctrl/Cmd+F) for its symptom, the screen, or the error text.
2. **Found a match** → apply the listed fix or check the "How to spot it" steps first.
3. **No match** → open a **Bug report** issue, fix it, and add a new entry in the same PR.
4. **A known bug came back** → update its entry: add the new date and PR under *Seen*, and
   strengthen *Prevention* (usually a missing test).

### Entry template

Copy this block, use the next free number, and put the newest entry first.

```markdown
## LL-000: Short name of the bug

- **Seen:** YYYY-MM-DD · Issue #N · Fixed in PR #N
- **Area:** Dashboard / Food Log / Fitness / Strategy / AI / Build / CI / Deploy / Tests
- **Symptoms:** what the user or developer saw, including exact error text.
- **Root cause:** why it happened.
- **Fix:** what was changed (files, approach).
- **How to spot it:** quick checks that confirm this is the same problem.
- **Prevention:** the test, rule or check that stops it coming back.
```

---

## Index

| ID | Bug | Area |
|---|---|---|
| [LL-020](#ll-020-progress-photos-stored-as-unbounded-base64-in-document-storage) | Progress photos stored as unbounded base64 in document storage | Profile |
| [LL-019](#ll-019-split-architect-validator-strips-custom-exercises) | Split Architect validator strips custom exercises | Fitness / AI |
| [LL-018](#ll-018-omega-3-key-mismatch-omega_3_ala-vs-ala_omega3-zeroes-out-omega-3) | Omega-3 key mismatch (`omega_3_ala` vs `ala_omega3`) zeroes out Omega-3 | Nutrition / AI |
| [LL-017](#ll-017-editing-grams-on-ai-meal-items-corrupts-per-100g-density) | Editing grams on AI meal items corrupts per-100g density | Food Log |
| [LL-016](#ll-016-profilelabscreen-stale-draft-state-corrupts-goalweightkg-on-unit-toggle) | `ProfileLabScreen` stale draft state corrupts `goalWeightKg` on unit toggle | Profile |
| [LL-015](#ll-015-customexercises-never-synced-to-or-hydrated-from-firestore) | `customExercises` never synced to or hydrated from Firestore | Fitness / Sync |
| [LL-014](#ll-014-cardiologgermodal-shows-stale-step-count-on-reopen-or-date-switch) | `CardioLoggerModal` shows stale step count on reopen or date switch | Fitness |
| [LL-013](#ll-013-sub-36px-photo-label-and-allergy-remove-buttons-in-profile) | Sub-36px Photo label and allergy remove buttons in Profile | UI |
| [LL-012](#ll-012-pixel-buddy-overlays-child-screen-modals) | Pixel Buddy overlays child-screen modals | UI |
| [LL-011](#ll-011-onboarding-stageintro-back-button-advances-forward) | Onboarding stageIntro Back button advances forward | Onboarding |
| [LL-010](#ll-010-custom-exercises-dropped-or-shown-as-raw-ids-in-splits) | Custom exercises dropped or shown as raw IDs in splits | Fitness |
| [LL-009](#ll-009-plate-calculator-keeps-stale-weight-across-exercises) | Plate Calculator keeps stale weight across exercises | Fitness |
| [LL-008](#ll-008-food-search-bar-shows-on-every-main-tab) | Food search bar shows on every main tab | UI |
| [LL-007](#ll-007-ai-key-error-hides-googles-real-reason) | AI key error hides Google's real reason | AI |
| [LL-006](#ll-006-production-site-uses-old-api-keys) | Production site uses old API keys | Deploy |
| [LL-005](#ll-005-unit-tests-time-out-only-on-a-machine-with-real-keys) | Unit tests time out only on a machine with real keys | Tests |
| [LL-004](#ll-004-flaky-browser-tests-after-loading-demo-data) | Flaky browser tests after loading demo data | Tests |
| [LL-003](#ll-003-test-reports-committed-to-git) | Test reports committed to git | Build |
| [LL-002](#ll-002-bottom-sheets-render-under-the-nav-dock) | Bottom sheets render under the nav dock | UI |
| [LL-001](#ll-001-global-style-changes-break-individual-screens) | Global style changes break individual screens | UI |
| [LL-000](#ll-000-retired-gemini-model-ids-return-http-404) | Retired Gemini model IDs return HTTP 404 | AI |

---

## LL-020: Progress photos stored as unbounded base64 in document storage

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Profile (`src/components/profile/ProfileLabScreen.tsx`, `src/services/firestoreSync.ts`, `src/utils/dataIntegrity.ts`)
- **Symptoms:** Uploading a detailed progress photo stored a 1024px base64 JPEG directly inside `biometrics[date].progressPhotoRef` with no byte cap and silently dropped Demo `localStorage` writes on `QuotaExceededError`.
- **Root cause:** `handleUploadProgressPhoto` passed `compressImageToJpeg1024`'s raw data URL straight to `saveBiometricEntry`, and `saveDemoSnapshot` swallowed quota exceptions returning `void`.
- **Fix:** Added `MAX_PROGRESS_PHOTO_BYTES` (`280_000`) and `isProgressPhotoWithinBudget` in `src/utils/dataIntegrity.ts`, downscaled oversized progress photos to `720px`/`560px` JPEG inside `ProfileLabScreen`, surfaced a calm `role="alert"` error if still over budget or demo storage is full (`getEstimatedDemoStorageBytes`), reset `input.value`, and returned a boolean from `saveDemoSnapshot`.
- **How to spot it:** Upload a large photo in Profile → Data and inspect `dataUrl.length` or `localStorage.getItem('obsidian_demo_v1').length`.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` asserts byte-budget checks via `isProgressPhotoWithinBudget`.

## LL-019: Split Architect validator strips custom exercises

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Fitness / AI (`src/services/aiService.ts`)
- **Symptoms:** AI-generated splits silently dropped custom exercises even though `SplitArchitectModal` passed them in `availableExercises`.
- **Root cause:** `generateDynamicSplitPlan` filtered returned IDs by `validIdSet.has(id) && Boolean(EXERCISE_BY_ID[id])`, where `EXERCISE_BY_ID` only contains static built-in exercises (`LL-010` pattern).
- **Fix:** Removed the redundant `Boolean(EXERCISE_BY_ID[id])` check since `validIdSet` is already built from equipment-filtered `availableExercises`.
- **How to spot it:** Search `src/` for `EXERCISE_BY_ID[` checks that omit `customExercises`.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` verifies the redundant guard is absent from `aiService.ts`.

## LL-018: Omega-3 key mismatch (`omega_3_ala` vs `ala_omega3`) zeroes out Omega-3

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Nutrition / AI (`src/services/aiService.ts`, `src/components/profile/ProfileLabScreen.tsx`)
- **Symptoms:** AI-scanned foods never credited Omega-3 toward the 84-micronutrient panel, starter/USDA foods displayed `0 g` Omega-3 ALA in the AI Photo Nutrition Facts card, and pinning Omega-3 in Profile used an unrecognized key.
- **Root cause:** `aiService.ts` and `ProfileLabScreen.tsx` used `omega_3_ala`, while the canonical dataset (`src/data/micronutrients.ts`, `starterFoods.ts`, `foodService.ts`) uses `ala_omega3`.
- **Fix:** Updated `analyzeFoodPhoto` to write `ala_omega3` and `total_omega3`, updated `computeFoodNutritionFacts` to read `mic.ala_omega3 ?? mic.omega_3_ala ?? 0` (preserving legacy items), and switched `FEATURED_MICRO_KEYS` in `ProfileLabScreen` to `'ala_omega3'`.
- **How to spot it:** Search `src/` for `omega_3_ala`.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` tests canonical reads, legacy fallback, and forbids `'omega_3_ala'` writes/keys in `aiService.ts` and `ProfileLabScreen.tsx`.

## LL-017: Editing grams on AI meal items corrupts per-100g density

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Food Log (`src/components/nutrition/FoodLoggerSheet.tsx`, `src/utils/dataIntegrity.ts`)
- **Symptoms:** Changing `Grams` inline on an AI Photo or AI Text item (e.g., `100g → 200g`) left total calories/macros frozen at the old values while doubling micronutrients and silently halving `caloriesPer100g`/`proteinPer100g`/`carbsPer100g`/`fatPer100g`.
- **Root cause:** `handleUpdatePhotoItem` and `handleUpdateAiTextItem` calculated `nextKcal`/`nextP`/`nextC`/`nextF` using the *old* `it.grams / 100`, then divided by the *new* `grams`.
- **Fix:** Extracted `applyParsedMealItemPatch` in `src/utils/dataIntegrity.ts` so unedited per-100g densities are preserved when `grams` changes, and only explicitly edited macro/kcal fields recompute their own per-100g density.
- **How to spot it:** Double `Grams` on an AI-parsed item and verify kcal/macros/micros all double instead of staying flat.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` covers doubling grams (preserving per-100g density + scaling micros) and single-macro overrides.

## LL-016: `ProfileLabScreen` stale draft state corrupts `goalWeightKg` on unit toggle

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Profile (`src/components/profile/ProfileLabScreen.tsx`, `src/utils/dataIntegrity.ts`)
- **Symptoms:** Toggling `Imperial → Metric` left e.g. `"180"` in the goal weight input; saving `Goals & Macros` interpreted `180` as `180 kg` (~397 lb), overwriting `goalWeightKg`.
- **Root cause:** Local draft `useState` fields initialized once on mount and never re-synced when `unitSystem` or `userDoc` changed (`LL-009` pattern).
- **Fix:** Added `getProfileDraftSyncKey` and `buildProfileDrafts` in `src/utils/dataIntegrity.ts` and synchronized drafts during render whenever the canonical key changes.
- **How to spot it:** Toggle `lbs ↔ kg` in Profile and check whether `goalWeightDraft` converts immediately.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` verifies draft key changes and clean Imperial ↔ Metric round-trips with zero drift.

## LL-015: `customExercises` never synced to or hydrated from Firestore

- **Seen:** 2026-12-21 · Issue [#36](https://github.com/KushB13/Calorie-Tracker/issues/36) · Fixed in PR [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)
- **Area:** Fitness / Sync (`src/services/firestoreSync.ts`, `src/store/useAppStore.ts`, `src/components/AuthGate.tsx`)
- **Symptoms:** Signed-in Firebase users lost all custom exercises on page reload or across devices.
- **Root cause:** `saveCustomExercise` and `deleteCustomExercise` only called `persistIfDemo(get())`, and `firestoreSync.ts` / `AuthGate.tsx` lacked helpers and an `onSnapshot` listener for `users/{uid}/customExercises`.
- **Fix:** Added `syncCustomExercise`, `deleteRemoteCustomExercise`, and the `customExercises` snapshot listener (skipping `hasPendingWrites`), added read-only `hydrateCustomExercises` to `useAppStore`, and wired both into `AuthGate`.
- **How to spot it:** Check every subcollection in `docs/ARCHITECTURE.md` §4 has matching `sync*`, `deleteRemote*`, `onSnapshot`, and `hydrate*` wiring.
- **Prevention:** `src/__tests__/issue36DataIntegrity.test.ts` verifies Firebase-mode save/delete calls and read-only hydration.

## LL-014: `CardioLoggerModal` shows stale step count on reopen or date switch

- **Seen:** 2026-12-19 · Issue [#24](https://github.com/KushB13/Calorie-Tracker/issues/24) · Fixed in PR [#34](https://github.com/KushB13/Calorie-Tracker/pull/34)
- **Area:** Fitness (`src/components/fitness/CardioLoggerModal.tsx`)
- **Symptoms:** Opening the Cardio & Daily Steps modal after switching `selectedDate` or after steps changed elsewhere kept showing the initial step count from when `FitnessScreen` first mounted (or defaulted to `8000` when the stored value was `0`).
- **Root cause:** `CardioLoggerModal` stayed mounted while closed and initialized `steps` with `useState(dailyLogs[selectedDate]?.steps || 8000)` only once on mount, never re-syncing when `open`, `selectedDate`, or `dailyLogs[selectedDate]?.steps` changed.
- **Fix:** Added a pure `syncModalStepsState` helper (`src/lib/fitnessEngine.ts`) and synchronized `steps` during render whenever `${open}:${selectedDate}:${storedSteps}` changes, defaulting missing entries to `0` (`?? 0`).
- **How to spot it:** Open a modal backed by store data, close it, switch dates or update the underlying store field, and reopen the modal — if the old value persists, check for un-synced `useState(propOrStoreValue)`.
- **Prevention:** Unit-test `syncModalStepsState` in `src/__tests__/activeWorkoutParity.test.ts`; prefer keyed inner forms or render-time key synchronization on persistent modals.

## LL-013: Sub-36px Photo label and allergy remove buttons in Profile

- **Seen:** 2026-12-18 · Issue [#19](https://github.com/KushB13/Calorie-Tracker/issues/19) · Fixed in PR [#28](https://github.com/KushB13/Calorie-Tracker/pull/28)
- **Area:** UI (`src/components/profile/ProfileLabScreen.tsx`)
- **Symptoms:** The Data tab `Photo` upload `<label>` rendered at `h-8` (32px) with `12px` text, and allergy chip `X` remove buttons had no minimum hit box or accessible label.
- **Root cause:** Early compact pill classes bypassed the `36px` minimum tap-target height and `13px` label floor in `docs/design.md` §3.
- **Fix:** Raised the `Photo` upload `<label>` and adjacent `Log` button to `min-h-[36px] h-9 px-3.5 text-[13px]`, made allergy chips `min-h-[36px] pl-3.5 pr-1 text-[13px]`, and gave each allergy remove button `w-9 h-9` plus `aria-label="Remove <item>"`.
- **How to spot it:** Search components for `h-8` / `h-7` on `<button>` or `<label>` controls and inspect chip close icons lacking explicit width/height.
- **Prevention:** `src/__tests__/issue19AuditFixes.test.ts` checks `ProfileLabScreen` against the `h-8` photo label regression; follow `docs/design.md` §3 on all new controls.

## LL-012: Pixel Buddy overlays child-screen modals

- **Seen:** 2026-12-18 · Issue [#19](https://github.com/KushB13/Calorie-Tracker/issues/19) · Fixed in PR [#28](https://github.com/KushB13/Calorie-Tracker/pull/28)
- **Area:** UI (`src/components/layout/AppShell.tsx`, `src/components/ui/BottomSheetModal.tsx`, `src/components/nutrition/FoodLoggerSheet.tsx`, `src/store/useAppStore.ts`)
- **Symptoms:** When modals opened inside child screens (such as `GapCloserModal` in `HubScreen`, `WeeklyCheckInModal`, `PlateCalculatorModal`, or `FoodLoggerSheet`), `BuddyRoamer` stayed mounted above the bottom dock and was not hidden.
- **Root cause:** `App.tsx` only passed `hideBuddyRoamer` for top-level flags (`drillInView === 'buddy' || quickDockOpen || weighInOpen`), unaware of modal open state owned by child screens.
- **Fix:** Added transient `openModalCount` with `registerOpenModal` / `unregisterOpenModal` in `useAppStore` (resetting to `0` on sign-out), registered/unregistered inside `BottomSheetModal` and `FoodLoggerSheet` when `open` is true, and updated `AppShell` to hide `BuddyRoamer` whenever `hideBuddyRoamer || openModalCount > 0`.
- **How to spot it:** Open a modal owned by a tab screen and inspect whether `BuddyRoamer` remains in the DOM.
- **Prevention:** `src/__tests__/issue19AuditFixes.test.ts` tests nested modal counts, clamping at 0, sign-out reset, and `AppShell` hiding `BuddyRoamer` when `openModalCount > 0`.

## LL-011: Onboarding stageIntro Back button advances forward

- **Seen:** 2026-12-18 · Issue [#19](https://github.com/KushB13/Calorie-Tracker/issues/19) · Fixed in PR [#28](https://github.com/KushB13/Calorie-Tracker/pull/28)
- **Area:** Onboarding (`src/components/onboarding/OnboardingWizard.tsx`, `src/lib/onboardingEngine.ts`)
- **Symptoms:** Tapping the `<` Back button on the `stageIntro` interstitial for `basics` (without `onCancel`) or `goal`/`program` called `setStageIntro(null)`, advancing into step 1 of the next stage instead of going back.
- **Root cause:** Back-navigation logic was split inline across three views (`stageIntro`, `showGoalSummary`, and question screens) with no shared transition helper.
- **Fix:** Extracted pure `resolveOnboardingBackTransition` in `onboardingEngine.ts`, wired all three views to a shared `handleBackNavigation`, and hid the Back button (rendering a spacer) on `stageIntro === 'basics'` when no `onCancel` callback exists.
- **How to spot it:** Walk through onboarding `Basics -> Goal intro -> Back` and `Goal summary -> Program intro -> Back` and confirm each step returns to the prior screen.
- **Prevention:** `src/__tests__/issue19AuditFixes.test.ts` covers every `resolveOnboardingBackTransition` branch (`basics` cancel/noop, `goal`/`program` intros, `showGoalSummary`, stage boundaries, and mid-stage steps).

## LL-010: Custom exercises dropped or shown as raw IDs in splits

- **Seen:** 2026-12-18 · Issue [#19](https://github.com/KushB13/Calorie-Tracker/issues/19) · Fixed in PR [#28](https://github.com/KushB13/Calorie-Tracker/pull/28)
- **Area:** Fitness (`src/lib/fitnessEngine.ts`, `src/components/fitness/FitnessScreen.tsx`, `src/components/fitness/TrainingBlockCard.tsx`, `src/components/fitness/SplitArchitectModal.tsx`)
- **Symptoms:** Custom exercises added to a split disappeared when launching a workout (`launchSplitWorkout`) or viewing `TrainingBlockCard`, and rendered as raw IDs in `SplitArchitectModal`.
- **Root cause:** Those components indexed directly into static `EXERCISE_BY_ID` instead of checking `useAppStore.customExercises` first.
- **Fix:** Added `resolveExerciseById` and `resolveSplitExercises` in `fitnessEngine.ts` (`customExercises?.[id] ?? EXERCISE_BY_ID[id]`) and used them across `FitnessScreen`, `TrainingBlockCard`, and `SplitArchitectModal`.
- **How to spot it:** Search `src/components/` for direct `EXERCISE_BY_ID[` lookups.
- **Prevention:** `src/__tests__/issue19AuditFixes.test.ts` verifies custom-first lookup, filtering unknown IDs, and SSR-rendering `TrainingBlockCard` with a custom exercise.

## LL-009: Plate Calculator keeps stale weight across exercises

- **Seen:** 2026-12-18 · Issue [#19](https://github.com/KushB13/Calorie-Tracker/issues/19) · Fixed in PR [#28](https://github.com/KushB13/Calorie-Tracker/pull/28)
- **Area:** Fitness (`src/components/fitness/PlateCalculatorModal.tsx`)
- **Symptoms:** Opening the Barbell Plate Calculator for a second exercise after opening it for another showed the first exercise's weight instead of the new `initialWeightDisplay`.
- **Root cause:** `useState(initialWeightDisplay)` only reads its initial argument on mount, and the modal stayed mounted across opens while `plateCalcWeight` changed.
- **Fix:** Exported pure `syncPlateTargetWeight` and synced `targetWeight` during render whenever `open` transitions to `true` or `initialWeightDisplay` changes (preserving manual user edits while props stay unchanged).
- **How to spot it:** Any modal/sheet mounted with `open={...}` that copies a prop into `useState(prop)` without syncing on reopen or prop change.
- **Prevention:** `src/__tests__/issue19AuditFixes.test.ts` verifies `syncPlateTargetWeight` on reopen, prop change, manual edits, and closed state.

## LL-008: Food search bar shows on every main tab

- **Seen:** 2026-12-10 · Issue [#12](https://github.com/KushB13/Calorie-Tracker/issues/12) · Fixed in PR [#13](https://github.com/KushB13/Calorie-Tracker/pull/13)
- **Area:** UI (`src/components/layout/AppShell.tsx`)
- **Symptoms:** the "Search for a food" bar above the bottom nav appeared on Dashboard and
  Strategy, not just Food Log.
- **Root cause:** `showSearchPillBar` was true for the `hub`, `nutrition` and `analytics` tabs.
  The code (and its comment) had drifted from `docs/design.md`, which pins the bar to **Food Log
  only**. The design-alignment pass (#1) restyled the bar but didn't re-check *where* it appears.
- **Fix:** show the bar only when `activeTab === 'nutrition'`. Food logging stays available on
  every tab through the `+` button.
- **How to spot it:** an element appears on a screen where `docs/design.md` doesn't place it.
  Search `design.md` for the element's name and compare its placement rules with the
  condition that renders it.
- **Prevention:** smoke test "food search bar appears only on Food Log" checks all four tabs.
  When aligning with `docs/design.md`, check placement and visibility rules, not only styling.

## LL-007: AI key error hides Google's real reason

- **Seen:** 2026-12-10 · Issue [#8](https://github.com/KushB13/Calorie-Tracker/issues/8) · Fixed in PR [#9](https://github.com/KushB13/Calorie-Tracker/pull/9)
- **Area:** AI (`src/services/aiService.ts`)
- **Symptoms:** Dashboard daily overview showed "Intelligence AI key was rejected (HTTP 403).
  Verify … permissions" with no reason, even though the keys were valid.
- **Root cause:** when the main Gemini endpoint (`generativelanguage.googleapis.com`) refused a
  key, the app retried on a backup endpoint (`aiplatform.googleapis.com`). That endpoint always
  answers 403 "API has not been used in project … or it is disabled" for AI Studio keys, and its
  error overwrote the real one. Google's own message was also dropped. Invalid keys (HTTP 400
  `API key not valid`) were retried against every fallback model.
- **Fix:** keep the main endpoint's status and message; include Google's reason and the variable
  name in the error; stop after one request for an invalid key; strip quotes/whitespace around keys.
- **How to spot it:** test the key outside the app:
  ```bash
  curl -s "https://generativelanguage.googleapis.com/v1beta/models?key=$KEY" | head -c 300
  ```
  HTTP 200 with a model list = key is valid → the problem is the app or the deployed copy of the
  key (see LL-006). `API key not valid` = wrong key. `referer … blocked` = website restrictions
  on the key in Google Cloud → Credentials.
- **Prevention:** `src/__tests__/aiKeyErrors.test.ts` mocks invalid-key, 403 + backup-endpoint
  and quoted-key responses.

## LL-006: Production site uses old API keys

- **Seen:** 2026-12-10 · Related to Issue [#8](https://github.com/KushB13/Calorie-Tracker/issues/8)
- **Area:** Deploy (Vercel)
- **Symptoms:** AI features fail on the live site but work locally with the same keys, or still
  fail right after the keys were corrected in Vercel.
- **Root cause:** Vite copies `VITE_*` variables into the JavaScript **at build time**. The live
  site keeps the values from its last build. Vercel's own Git builds are off (`vercel.json`), so
  changing a variable in Vercel does nothing until CI deploys again.
- **Fix:** correct the variable in Vercel (Settings → Environment Variables → Production, no
  quotes), then merge any PR to `main` so the deploy job rebuilds.
- **How to spot it:** keys pass the `curl` check in LL-007, the app works locally, and the last
  production deploy is older than the variable change.
- **Prevention:** `docs/development-workflow.md` §11 explains build-time variables. Since
  PR [#9](https://github.com/KushB13/Calorie-Tracker/pull/9), the error message names the exact
  variable and Google's reason.

## LL-005: Unit tests time out only on a machine with real keys

- **Seen:** 2026-12-09 · During PR [#1](https://github.com/KushB13/Calorie-Tracker/pull/1)
- **Area:** Tests
- **Symptoms:** `npm test` times out in `src/__tests__/hardening.test.ts` (readiness / deload tests)
  locally, but passes in CI.
- **Root cause:** with real Gemini keys in `.env.local`, those tests make live AI calls that can
  exceed the test timeout. CI has no keys, so it runs offline.
- **Fix:** move `.env.local` aside while running unit tests to reproduce CI exactly.
- **How to spot it:** only `hardening.test.ts` times out, and only when `.env.local` has keys.
- **Prevention:** documented in `docs/development-workflow.md` §5 (Local note). New tests must
  mock `fetch` instead of calling Gemini (see `aiKeyErrors.test.ts`).

## LL-004: Flaky browser tests after loading demo data

- **Seen:** 2026-12-09 · Fixed in PR [#2](https://github.com/KushB13/Calorie-Tracker/pull/2)
- **Area:** Tests (`e2e/smoke.spec.ts`)
- **Symptoms:** smoke tests such as "See All" or tab navigation passed on one run and failed on
  the next, with the app showing the sign-in or empty state.
- **Root cause:** the app's auth start-up finished *after* the test loaded demo data and
  overwrote it.
- **Fix:** the test boot helper waits until `authMode !== 'initializing'` (plus a short settle)
  before loading demo data.
- **How to spot it:** a smoke test fails randomly, and the failure screenshot shows the sign-in
  screen or missing demo data.
- **Prevention:** always boot through the shared helper in `e2e/smoke.spec.ts`; never load demo
  data before auth start-up finishes.

## LL-003: Test reports committed to git

- **Seen:** 2026-12-09 · Fixed before PR [#1](https://github.com/KushB13/Calorie-Tracker/pull/1) merged
- **Area:** Build
- **Symptoms:** a commit included hundreds of files under `playwright-report/` and `test-results/`.
- **Root cause:** Playwright output folders were not in `.gitignore`.
- **Fix:** removed them from the commit (`git rm --cached`) and added `playwright-report/`,
  `test-results/` and `blob-report/` to `.gitignore`.
- **How to spot it:** `git status` lists report folders after running `npm run test:e2e`.
- **Prevention:** `.gitignore`; check `git diff --cached --name-only` before every commit (§7).

## LL-002: Bottom sheets render under the nav dock

- **Seen:** 2026-12-09 · Fixed in PR [#1](https://github.com/KushB13/Calorie-Tracker/pull/1)
- **Area:** UI (`src/index.css`)
- **Symptoms:** the Food Logger and other bottom sheets appeared underneath the bottom navigation,
  with Pixel Buddy drawn on top of them.
- **Root cause:** screen enter animations used the `both` fill mode, which leaves a CSS
  `transform` on the screen container after the animation ends. A `transform` on any ancestor
  makes `position: fixed` children position (and stack) relative to that ancestor instead of the
  viewport.
- **Fix:** changed the enter animations' fill mode to `backwards` (in `src/index.css`), so no transform
  remains once they finish.
- **How to spot it:** a `position: fixed` element is clipped, offset or under something with a
  lower `z-index`. In DevTools, check its ancestors for `transform`, `filter`, `perspective` or
  `will-change`.
- **Prevention:** never leave a `transform`/`filter` on screen containers; use `backwards` fill
  for enter animations. The Food Logger smoke test opens a sheet.

## LL-001: Global style changes break individual screens

- **Seen:** 2026-12-09 · Fixed in PR [#1](https://github.com/KushB13/Calorie-Tracker/pull/1)
- **Area:** UI
- **Symptoms:** after app-wide sweeps (12px text floor, removing uppercase labels), the
  Dashboard "Insights" header wrapped onto two lines and Food Log meal labels became lowercase
  ("breakfast").
- **Root cause:** global changes interact with each screen's layout and data (bigger text no
  longer fits; labels stored in lowercase relied on `uppercase` styling).
- **Fix:** `whitespace-nowrap` on the header; `capitalize` on meal labels.
- **How to spot it:** text wraps, truncates or changes case right after a global style change.
- **Prevention:** after any app-wide visual change, screenshot every screen and sheet at 390px
  width before opening the PR, and attach screenshots (§4).

## LL-000: Retired Gemini model IDs return HTTP 404

- **Seen:** 2026-12-08 · Fixed on `main` before the PR workflow existed
- **Area:** AI (`src/services/aiService.ts`)
- **Symptoms:** AI features failed with HTTP 404 from Gemini after Google retired older model IDs.
- **Root cause:** hard-coded model names that Google no longer serves.
- **Fix:** a deprecated-model list, a fallback list of current models
  (`GEMINI_MODEL_FALLBACKS`, default `gemini-3.5-flash-lite`), and skipping any model that
  returns 404 for the rest of the session.
- **How to spot it:** the error mentions HTTP 404 or "model not found". List the models a key can
  use: `curl -s "https://generativelanguage.googleapis.com/v1beta/models?key=$KEY"`.
- **Prevention:** `src/__tests__/aiHardening.test.ts` checks no deprecated ID is used. When Google
  retires a model, add it to `DEPRECATED_MODELS` and update the fallbacks.
