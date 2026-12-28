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
| [LL-055](#ll-055-the-end-of-a-new-coach-message-was-cut-off) | The end of a new Coach message was cut off | UI |
| [LL-054](#ll-054-opening-offline-hid-saved-food-and-the-next-food-wiped-the-day) | Opening offline hid saved food, and the next food wiped the day | Data |
| [LL-053](#ll-053-a-switchers-thumb-sat-between-two-choices) | A switcher's thumb sat between two choices | UI |
| [LL-052](#ll-052-try-again-never-worked-where-the-browser-remembers-a-failed-download) | Try again never worked where the browser remembers a failed download | Loading |
| [LL-051](#ll-051-seconds-counted-as-reps-in-records) | Seconds counted as reps in records | Fitness |
| [LL-050](#ll-050-the-ai-keys-could-be-read-in-the-live-site) | The AI keys could be read in the live site | AI / Deploy |
| [LL-049](#ll-049-a-cleared-value-comes-back-after-a-reload) | A cleared value comes back after a reload | Sync |
| [LL-048](#ll-048-the-rest-timer-falls-behind-when-the-app-is-in-the-background) | The rest timer falls behind when the app is in the background | Fitness |
| [LL-047](#ll-047-a-workout-in-progress-is-lost-when-the-page-reloads) | A workout in progress is lost when the page reloads | Fitness |
| [LL-046](#ll-046-google-sign-in-silently-loops-back-to-the-sign-in-screen) | Google sign-in silently loops back to the sign-in screen | Auth / Deploy |
| [LL-045](#ll-045-a-reason-promises-a-pace-the-plan-doesnt-reach) | A reason promises a pace the plan doesn't reach | Nutrition / plan explanation |
| [LL-044](#ll-044-check-in-lowers-the-calorie-minimum) | Check-in lowers the calorie minimum | Nutrition / safety |
| [LL-043](#ll-043-saved-ai-notes-ignore-changed-setup-answers) | Saved AI notes ignore changed setup answers | AI |
| [LL-042](#ll-042-ai-planner-offers-exercises-you-have-no-gear-for) | AI planner offers exercises you have no gear for | Fitness / AI |
| [LL-041](#ll-041-removed-profile-details-come-back-after-a-reload) | Removed profile details come back after a reload | Sync |
| [LL-040](#ll-040-suggested-answers-in-setup-never-update) | Suggested answers in setup never update | Onboarding |
| [LL-039](#ll-039-training-plan-ignores-the-gear-you-have) | Training plan ignores the gear you have | Fitness |
| [LL-038](#ll-038-coach-could-suggest-food-you-are-allergic-to) | Coach could suggest food you are allergic to | AI / Safety |
| [LL-037](#ll-037-a-new-screen-opens-halfway-down) | A new screen opens halfway down | UI |
| [LL-036](#ll-036-short-sleep-does-not-slow-the-plan) | Short sleep does not slow the plan | Onboarding |
| [LL-035](#ll-035-daily-burn-differs-between-screens) | Daily burn differs between screens | Analytics |
| [LL-034](#ll-034-rest-timer-covers-the-workout-header) | Rest timer covers the workout header | Fitness |
| [LL-033](#ll-033-start-workout-opens-the-wrong-session) | Start workout opens the wrong session | Fitness |
| [LL-032](#ll-032-coach-says-done-but-todays-calories-dont-change) | Coach says done but today's calories don't change | AI |
| [LL-031](#ll-031-coach-shows-different-calories-left-from-dashboard) | Coach shows different calories left from Dashboard | AI |
| [LL-030](#ll-030-coach-chat-survives-signing-out) | Coach chat survives signing out | AI / Privacy |
| [LL-029](#ll-029-bottom-sheet-does-not-follow-the-finger-while-dragging) | Bottom sheet does not follow the finger while dragging | UI |
| [LL-028](#ll-028-unpaused-tailwind-animations-missing-focus-trapsaria-and-cardio-saved-flash-reset) | Unpaused Tailwind animations, missing focus traps/ARIA & cardio `Saved` reset | Accessibility / UI |
| [LL-027](#ll-027-design-system-drift-sub-36px-tap-targets-contrast-and-overflow) | Design-system token drift, sub-36px tap targets, contrast & overflow | UI / Design |
| [LL-026](#ll-026-ai-meal-photo-state-leaks-label-scan-mode-and-dropped-metadata) | AI Meal Photo stale state, `Label Scan` mode bug & dropped meal metadata | Food Log / AI |
| [LL-025](#ll-025-destructive-deload-and-unconfirmed-workout-actions) | Destructive deload & unconfirmed workout discard/remove actions | Fitness |
| [LL-024](#ll-024-buddy-chat-history-lost-on-unmount-and-metric-hardcoding) | Buddy chat history lost on unmount, incomplete undo & hardcoded metric copy | Pixel Buddy |
| [LL-023](#ll-023-numeric-inputs-cannot-be-cleared-on-mobile) | Numeric inputs cannot be cleared on mobile & Imperial goal round-trip drift | Food Log / UI |
| [LL-022](#ll-022-stale-modal-state-shared-ai-state-and-unmount-races) | Stale modal state, shared AI tab state & camera/timer unmount races | Modals / Sync |
| [LL-021](#ll-021-stacked-bar-quick-add-double-counting-and-window-mismatch) | Stacked bar quick-add double-counting, 120d window mismatch & holding legend | Analytics |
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

## LL-055: The end of a new Coach message was cut off

- **Seen:** 2026-12-28 · Fixed in PR [#122](https://github.com/KushB13/Calorie-Tracker/pull/122)
- **Area:** UI (`src/components/coach/CoachSheet.tsx`)
- **Symptoms:** with reduced motion on, when Coach's answer was longer than the screen, its last
  button was cut off at the bottom until someone scrolled.
- **Root cause:** the reduced motion rule in `src/index.css` sets `transition-duration: 100ms` on
  every element, and an element's `transition-property` is `all` unless something says otherwise. So
  the margin that `space-y-5` puts between messages grew over 100ms, after the list had already
  scrolled to its end.
- **Fix:** the list spaces its messages with a flex `gap`, which is there at once.
- **How to spot it:** something stops short or moves late only with reduced motion on.
  `document.getAnimations()` shows a transition nobody wrote.
- **Prevention:** a list that follows its end uses `gap`, not `space-y-*`. The smoke test "the end of
  a new Coach message is in view" checks this with reduced motion.

## LL-054: Opening offline hid saved food, and the next food wiped the day

- **Seen:** 2026-12-28 · Issue [#117](https://github.com/KushB13/Calorie-Tracker/issues/117) · Fixed in PR [#118](https://github.com/KushB13/Calorie-Tracker/pull/118)
- **Area:** Data (`src/services/firestoreData.ts`)
- **Symptoms:** save something offline, close the app and open it again still offline: the day looks empty. Log one more food and the earlier ones are gone, also on the server later.
- **Root cause:** every collection's listener ignored answers with `hasPendingWrites`, meant for echoes of our own saves. After a restart with changes still to send, the first answer has them too, and offline no other one comes. The store stayed empty, and a day is saved whole, so the next food replaced it. The same line also dropped changes from another device that arrived during a save.
- **Fix:** all collections use `listen`. The first answer always counts. Later ones wait only while this device has a save on its way (`send`), and the newest is used once that is done.
- **How to spot it:** data missing after opening offline that comes back with the connection.
- **Prevention:** `offlineReopen.test.ts` closes and reopens offline with the real SDK, for every collection. `snapshotOrder.test.ts` checks that an answer never undoes a quick second tap. Send every new save through `send` and read every new collection with `listen`; never skip on `hasPendingWrites` alone.

---

## LL-053: A switcher's thumb sat between two choices

- **Seen:** 2026-12-27 · Issue [#60](https://github.com/KushB13/Calorie-Tracker/issues/60) · Fixed in PR [#109](https://github.com/KushB13/Calorie-Tracker/pull/109)
- **Area:** UI (`src/components/ui/SegmentedControl.tsx`)
- **Symptoms:** in Trends, the white thumb sometimes covered half of 1W and half of 1M.
- **Root cause:** the thumb is measured from the chosen button, and was only measured again when the whole switcher changed size. When the font arrived late, the words changed width but the switcher didn't.
- **Fix:** every button is watched too.
- **How to spot it:** it only happens on a first visit, before the font is stored.
- **Prevention:** a browser test widens one button and checks the thumb. Anything placed by measuring has to watch the thing it measured.

## LL-052: Try again never worked where the browser remembers a failed download

- **Seen:** 2026-12-27 · Fixed in PR [#106](https://github.com/KushB13/Calorie-Tracker/pull/106), before release
- **Area:** Loading (`src/lib/onDemand.ts`, `src/components/ui/OnDemandView.tsx`, `src/components/AuthGate.tsx`)
- **Symptoms:** a screen failed to download, the connection came back, and Try again showed the same message again. Tests passed locally (Chromium 159) and failed in CI (Chromium 153).
- **Root cause:** some browsers remember that an `import()` failed until the page reloads, so asking for the same file again fails without a request. After an update the old file is gone for good, with the same result.
- **Fix:** if trying again fails too, `reloadIfOnline` reloads the page, but only when the server answers. Without a connection the message stays.
- **How to spot it:** a retry of `import()` fails and the network panel shows no new request.
- **Prevention:** the #60 browser tests use code that crashes as it arrives, which every browser remembers. Never count on a second `import()` of the same file working.
- **Again, before release:** PR [#110](https://github.com/KushB13/Calorie-Tracker/pull/110) reloaded after any second failure, so closing and reopening exercise search during a workout could reload the page unasked. Reload only when they press Try again. Its first browser test also counted on the second `import()` working, so it passed locally and failed in CI: use `remembered` in these tests.

## LL-051: Seconds counted as reps in records

- **Seen:** 2026-12-27 · Issue [#82](https://github.com/KushB13/Calorie-Tracker/issues/82) · Fixed in PR [#105](https://github.com/KushB13/Calorie-Tracker/pull/105)
- **Area:** Fitness
- **Symptoms:** a longer weighted plank or carry was called a new best single, with a weight nobody lifted.
- **Root cause:** holds and carries keep their seconds in `reps`. `detectSessionPRs` put every exercise through the formula that guesses a best single from reps.
- **Fix:** `bestLift` in `src/lib/fitnessEngine.ts` uses the plain weight for these. A record is now the heaviest weight or the longest hold.
- **How to spot it:** a record on a plank or carry that is much heavier than the weight in the set.
- **Prevention:** `workoutSummary.test.ts` checks both kinds. Before doing maths with `reps`, ask `isTimed` first.
- **Again:** the big list from PR [#110](https://github.com/KushB13/Calorie-Tracker/pull/110) added more holds and carries, and `isTimed` didn't know them, so a 45-second carry counted as 45 reps. Fixed in PR [#114](https://github.com/KushB13/Calorie-Tracker/pull/114). `exerciseSearch.test.ts` now fails if an exercise with "Reps = seconds" in its tip is missing from `isTimed`.

---

## LL-050: The AI keys could be read in the live site

- **Seen:** 2026-12-25 · Issue [#79](https://github.com/KushB13/Calorie-Tracker/issues/79) · Fixed in PR [#102](https://github.com/KushB13/Calorie-Tracker/pull/102)
- **Area:** AI / Deploy (`api/ai.ts`, `src/services/aiService.ts`)
- **Symptoms:** all three Gemini keys were in the site's script, so anyone could copy them and use up the quota.
- **Root cause:** Vite copies every `VITE_` value that the code uses into the public script. Keeping keys in Vercel's settings doesn't change that.
- **Fix:** a Vercel function (`api/ai.ts`) holds the keys, checks the person's Firebase sign-in and calls Gemini. The browser only talks to `/api/ai`. Keys that were ever public must be deleted, not reused.
- **How to spot it:** search the live site's script for `AQ.` or `AIza`. The only match should be Firebase's web key, which is meant to be public.
- **Prevention:** `scripts/keepKeysOut.ts` stops any build with a Gemini key in it, production included. `aiServer.test.ts` covers the check, the sign-in and which key each channel uses.

## LL-049: A cleared value comes back after a reload

- **Seen:** 2026-12-25 · Issue [#100](https://github.com/KushB13/Calorie-Tracker/issues/100) · Fixed in PR [#101](https://github.com/KushB13/Calorie-Tracker/pull/101) (found by reading the code)
- **Area:** Sync (`src/services/firestoreSync.ts`)
- **Symptoms:** a day's calorie estimate was cleared, then came back after a reload or a change from
  another device. The same happened to a cycle phase, a weigh-in's body fat, notes and measurements, the brand and barcode
  of your own foods, exercise cues, and nutrients of a deleted food.
- **Root cause:** same family as LL-041. Records were saved with `merge: true` after `undefined` keys were
  dropped. A merge keeps every key it isn't given, at every level, so the old value stayed on the server and
  the `onSnapshot` listener put it back on screen.
- **Fix:** records save through `saveRecord`, and weigh-ins through `syncBiometric`. `saveRecord` names each part in `mergeFields`, so maps are
  replaced whole, and sends `deleteField()` for a key set to `undefined`. A key that isn't in the record at
  all is left alone. The whole document is not replaced, because a save can leave keys out: Coach's weigh-in
  left out the day's photo and notes, and replacing would have deleted them. Weigh-ins now start from the
  saved entry too. A weigh-in only removes values that had loaded, and saves measurements one by one, so
  saving before the day has loaded can't erase them (found in review).
- **How to spot it:** a value is gone on screen but still in the record in Firestore.
- **Prevention:** to clear a value, set its key to `undefined`. Don't leave the key out, and never save with
  `merge: true`. `clearedFieldsSync.test.ts` runs the real Firestore SDK offline and checks what each save
  leaves behind.

## LL-048: The rest timer falls behind when the app is in the background

- **Seen:** 2026-12-25 · Issue [#77](https://github.com/KushB13/Calorie-Tracker/issues/77) · Fixed in PR [#98](https://github.com/KushB13/Calorie-Tracker/pull/98)
- **Area:** Fitness (`src/store/useAppStore.ts`, `src/components/layout/AppShell.tsx`)
- **Symptoms:** after a look at another app, rest had far more time left than it should. In a test, 5.5 seconds with the page frozen took 1 second off.
- **Root cause:** the timer took away one second each time an interval ran. Browsers slow down or stop intervals on a hidden page.
- **Fix:** the store keeps the time rest ends (`restTimerEndsAt`) and works out what is left from the clock. The interval only refreshes the screen, and the app also refreshes when it comes back into view.
- **How to spot it:** start a rest, switch apps for 30 seconds, come back. 30 seconds should be gone.
- **Prevention:** never count ticks to measure time. Save the start or end and compare it with `Date.now()`. `restTimer.test.ts` and a browser test skip the clock forward.

## LL-047: A workout in progress is lost when the page reloads

- **Seen:** 2026-12-25 · Issue [#76](https://github.com/KushB13/Calorie-Tracker/issues/76) · Fixed in PR [#97](https://github.com/KushB13/Calorie-Tracker/pull/97)
- **Area:** Fitness (`src/store/useAppStore.ts`, `src/components/fitness/ActiveWorkoutLogger.tsx`)
- **Symptoms:** every set was gone after the phone reloaded the app in the background. One tap on Finish also saved a workout with nothing in it.
- **Root cause:** `activeWorkout` lived only in the store's memory. Nothing was saved until Finish.
- **Fix:** a store subscription saves the workout and the exercise on screen to `localStorage` after every change, under the account's id. `setAuthSession` brings it back. A workout left open for more than three hours ends with its last set, so coming back the next day doesn't record a 14-hour session. Finish asks first when no set is done.
- **How to spot it:** start a workout, tick a set, reload. The set should still be ticked, on the same exercise.
- **Prevention:** anything a person types or ticks is saved when it changes, not at the end. `activeWorkoutStorage.test.ts` and a browser test cover reload, finish, discard and switching account.

## LL-046: Google sign-in silently loops back to the sign-in screen

- **Seen:** 2026-12-22 · Issue [#70](https://github.com/KushB13/Calorie-Tracker/issues/70) · Fixed in PR [#71](https://github.com/KushB13/Calorie-Tracker/pull/71); follow-up 2026-12-23 · Issue [#72](https://github.com/KushB13/Calorie-Tracker/issues/72) · Fixed in PR [#73](https://github.com/KushB13/Calorie-Tracker/pull/73)
- **Area:** Auth / Deploy (`src/components/AuthGate.tsx`, `src/lib/firebase.ts`, `vercel.json`)
- **Symptoms:** On desktop/mobile browsers where popups fall back to redirect, clicking **Continue with Google**, choosing an account, and finishing returns straight back to the sign-in screen (originally with no error, then with `"Your browser didn’t finish Google sign-in after coming back..."`).
- **Root cause:** The production site runs on `calorie-tracker-murex-seven.vercel.app`, while Firebase Auth used cross-origin `obsidian-e69d8.firebaseapp.com` as `authDomain`. When `signInWithPopup` fell back to `signInWithRedirect` (or third-party storage was partitioned between `vercel.app` and `firebaseapp.com`), `getRedirectResult(auth)` returned `null` and `onAuthStateChanged` emitted `null`. PR #71 kept same-origin auth behind `VITE_FIREBASE_SAME_ORIGIN_AUTH=true` until `https://calorie-tracker-murex-seven.vercel.app/__/auth/handler` was registered in Google Cloud Console.
- **Fix:** PR #71 added `/__/auth/:path*` and `/__/firebase/:path*` rewrites in `vercel.json`, `resolveAuthDomain` in `src/lib/firebase.ts`, `sessionStorage` redirect-drop detection in `AuthGate.tsx`, and friendly error messages. Follow-up #72 registered `https://calorie-tracker-murex-seven.vercel.app/__/auth/handler` in Google Cloud Console and enabled same-origin `authDomain` by default for `calorie-tracker-murex-seven.vercel.app` in `resolveAuthDomain` (keeping `localhost`, Firebase Hosting, and unregistered preview hosts on `obsidian-e69d8.firebaseapp.com`, with `VITE_FIREBASE_SAME_ORIGIN_AUTH=true/false` overrides).
- **How to spot it:** Open the sign-in page on a browser with popups/third-party cookies restricted, pick a Google account, and observe landing back on `AuthGate`; or probe Google's OAuth authorize endpoint with `redirect_uri=https://calorie-tracker-murex-seven.vercel.app/__/auth/handler` to check for `redirect_uri_mismatch`.
- **Prevention:** `src/__tests__/authSignIn.test.ts` checks `resolveAuthDomain` (production default, explicit `false` override, unregistered preview fallback, and `localhost`), `formatFirebaseAuthError`, and the Vercel `/__/auth` proxy rewrites.

## LL-045: A reason promises a pace the plan doesn't reach

- **Seen:** 2026-12-22 · Fixed in PR [#69](https://github.com/KushB13/Calorie-Tracker/pull/69) before release (found in review)
- **Area:** Nutrition / plan explanation (`buildUserDocumentFromOnboarding` in `src/lib/onboardingEngine.ts`)
- **Symptoms:** Why this plan said "to lose about 1% of your weight a week" when the calories were set for less.
- **Root cause:** the daily cut is limited to 1,000 calories, but the reason used the pace from before the limit.
- **Fix:** when the limit applies, the reason says so and names no pace.
- **How to spot it:** a heavier person choosing the fastest pace gets exactly 1,000 less than they burn.
- **Prevention:** write a reason from the final number, after every limit. `planExplanation.test.ts` checks this case.

## LL-044: Check-in lowers the calorie minimum

- **Seen:** 2026-12-22 · Issue [#66](https://github.com/KushB13/Calorie-Tracker/issues/66) · Fixed in PR [#69](https://github.com/KushB13/Calorie-Tracker/pull/69) (found by reading the code)
- **Area:** Nutrition / safety (`generateWeeklyCheckIn` in `src/lib/adaptiveEngine.ts`)
- **Symptoms:** a check-in could suggest fewer calories than the minimum setup promised, and saved that
  lower minimum. It affected people under 18 and anyone who chose "A bit more" as their minimum.
- **Root cause:** the check-in worked the minimum out again without the person's age or saved minimum.
- **Fix:** it uses `resolveSafetyFloor`, like every other place that changes targets.
- **How to spot it:** compare "The least you eat" before and after taking a check-in.
- **Prevention:** never call `getCalorieSafetyFloor` directly for a saved plan. `planExplanation.test.ts`
  checks a teenager's check-in.

## LL-043: Saved AI notes ignore changed setup answers

- **Seen:** 2026-12-22 · Found in review of PR [#68](https://github.com/KushB13/Calorie-Tracker/pull/68), fixed there before release
- **Area:** AI (`ReadinessCoachCard`, `generateDailyBriefing`)
- **Symptoms:** after changing setup answers, the recovery note and day summary could keep advice for the
  old answers until the next day.
- **Root cause:** the answers were added to the prompt but not to the key the saved note is stored under.
- **Fix:** both keys now include a short code made from the answers.
- **How to spot it:** change your sport under Change plan and see if the notes are written again.
- **Prevention:** anything added to a prompt must also be in its cache key. `planRefinement.test.ts` checks
  the day summary.

## LL-042: AI planner offers exercises you have no gear for

- **Seen:** 2026-12-22 · Issue [#65](https://github.com/KushB13/Calorie-Tracker/issues/65) · Fixed in PR [#68](https://github.com/KushB13/Calorie-Tracker/pull/68) (found by reading the code)
- **Area:** Fitness / AI (`generateDynamicSplitPlan` in `src/services/aiService.ts`)
- **Symptoms:** with little gear, the AI planner could build a week from machines. In a full gym, it never
  saw exercises late in the library.
- **Root cause:** when fewer than 12 exercises fit the gym, the code fell back to the whole library. The
  list sent to the AI was also cut at 75.
- **Fix:** only exercises that fit are ever offered, and all of them are. Days the AI gets wrong use the
  app's own session for that day.
- **How to spot it:** compare an AI plan with the gear of the active gym.
- **Prevention:** `planRefinement.test.ts` has the AI ask for a leg press at home and checks it is left out.
  Setup questions that change nothing are caught by `setupAnswersCount.test.ts`.

## LL-041: Removed profile details come back after a reload

- **Seen:** 2026-12-22 · Issue [#64](https://github.com/KushB13/Calorie-Tracker/issues/64) · Fixed in PR [#67](https://github.com/KushB13/Calorie-Tracker/pull/67) (found while building, before anyone reported it)
- **Area:** Sync (`src/services/firestoreSync.ts`)
- **Symptoms:** a detail taken out of the profile, such as a sport's position or the reasons for an old
  plan, would be back after signing in again.
- **Root cause:** the profile was saved with `merge: true`. Firestore then merges inside each part too, so a
  key that is missing from the new version stays on the server.
- **Fix:** `syncUserDocument` names each part in `mergeFields`, so every part it sends is replaced whole.
  Parts it doesn't send are still left alone.
- **How to spot it:** a value is gone on screen but still in `users/{uid}` in Firestore.
- **Prevention:** `profileSave.test.ts` checks how the profile is saved. Daily logs and
  other records had the same problem until LL-049.

## LL-040: Suggested answers in setup never update

- **Seen:** 2026-12-22 · Issue [#64](https://github.com/KushB13/Calorie-Tracker/issues/64) · Fixed in PR [#67](https://github.com/KushB13/Calorie-Tracker/pull/67)
- **Area:** Onboarding (`src/lib/onboardingEngine.ts`, `OnboardingWizard.tsx`)
- **Symptoms:** a later question kept the suggestion for someone else. Picking three days still
  suggested the split for four.
- **Root cause:** every question got its suggested answer when setup opened, and from then on it looked
  the same as an answer the person had given.
- **Fix:** `setOnboardingAnswer` takes the set of questions really answered, and works out the rest again
  after every answer. Suggestions go back in before hidden questions are removed, because an answer can
  depend on one (game days are only asked in season).
- **How to spot it:** go back in setup, change an early answer, and look at a later suggestion.
- **Prevention:** `trainingPlan.test.ts` covers both the update and the kept answer.

## LL-039: Training plan ignores the gear you have

- **Seen:** 2026-12-22 · Issue [#64](https://github.com/KushB13/Calorie-Tracker/issues/64) · Fixed in PR [#67](https://github.com/KushB13/Calorie-Tracker/pull/67)
- **Area:** Fitness (`src/lib/onboardingEngine.ts`, `src/data/exercises.ts`)
- **Symptoms:** someone with dumbbells and a bench got pull-ups, cable rows and barbell squats. In the
  upper / lower plan, 17 of 24 exercises could not be done. Six days a week gave three workouts.
- **Root cause:** each split was one fixed list of exercises. Setup asked about gear, sport, season, time
  and sore joints, but nothing read the answers. Also, the gear check passed any exercise tagged
  `bodyweight`, even when it needed a bar or a vest too.
- **Fix:** `src/lib/trainingPlan.ts` builds the week from the answers and only picks from exercises the
  person can do. `isExerciseAvailableInGym` checks everything else listed next to `bodyweight`.
- **How to spot it:** compare the exercises on Train with the gear under Change plan.
- **Prevention:** `trainingPlan.test.ts` builds a plan for all 512 mixes of home gear and checks every
  exercise, checks days 1 to 7 for every split, and fails if a training question stops changing the plan.

## LL-038: Coach could suggest food you are allergic to

- **Seen:** 2026-12-22 · Found in review of [#63](https://github.com/KushB13/Calorie-Tracker/pull/63), before release · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** AI / Safety (`src/lib/nextLayerEngine.ts`, `src/lib/allergens.ts`)
- **Symptoms:** with "Tree nuts" chosen in setup, Coach's next-meal layer on Today could still offer
  a past meal of almonds. "Lactose" let yogurt through in the same way.
- **Root cause:** setup saves group names (`tree_nuts`, `lactose`), and the check only looked for that
  text inside the food's name. Recipe ingredients weren't checked at all.
- **Fix:** `clashesWithAllergies` knows the usual foods in each group. Recipes are checked by their
  ingredients, and a deleted recipe is never offered to someone with an allergy.
- **How to spot it:** save an allergy, log a food from that group on an earlier day, and look at Today.
- **Prevention:** `strata.test.ts` covers every allergy choice in setup, and fails if a new choice is
  added without foods for it. The check reads names only, so never use it to call a food safe.

## LL-037: A new screen opens halfway down

- **Seen:** 2026-12-22 · Found during the redesign · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** UI (`src/App.tsx`, `src/components/layout/useScreenScroll.ts`)
- **Symptoms:** opening Trends from low down on Plan, or changing tab after scrolling, showed the
  middle of the next screen. Tapping the current tab inside a deeper screen did nothing.
- **Root cause:** all screens share the page's one scroll position and nothing reset it. The deeper
  screen was only closed when the tab changed.
- **Fix:** `useScreenScroll` starts each screen at its top and restores the tab's position on the way
  back. The bottom bar always closes the deeper screen.
- **How to spot it:** scroll down on Plan, open Weight trend, and look for its title.
- **Prevention:** the browser test "a new screen starts at its top".

## LL-036: Short sleep does not slow the plan

- **Seen:** 2026-12-22 · Found during the redesign · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** Setup (`src/lib/onboardingEngine.ts`)
- **Symptoms:** someone who answered that they sleep under 6 hours got the same pace of weight loss as everyone else, with no note about recovery.
- **Root cause:** the question saves `<6`, but the plan compared it with `<6h`. The existing test used `<6h` too, so it passed.
- **Fix:** the plan accepts both values.
- **How to spot it:** answer "Under 6 hours" with a fast pace and low stress. The pace in the plan should be at most 0.65% a week.
- **Prevention:** `onboardingEngine.test.ts` takes the answer from the question's own options instead of typing it in. Do the same for any test that depends on an option's value.

## LL-035: Daily burn differs between screens

- **Seen:** 2026-12-22 · Found during the redesign · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** Analytics (`src/components/analytics/AnalyticsScreen.tsx`)
- **Symptoms:** Trends showed a slightly different daily burn from Today and Plan on the same day.
- **Root cause:** Trends took the last point of the smoothed history, while the other screens called `computeAdaptiveTDEE` directly.
- **Fix:** Trends makes the same call with the same 14 days for its main number. The history is only used for the chart.
- **How to spot it:** compare "Daily burn" on Today with the number at the top of Trends, Burn.
- **Prevention:** `strata.test.ts` checks that both screens show the same number.

## LL-034: Rest timer covers the workout header

- **Seen:** 2026-12-22 · Found during the redesign · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** Fitness (`src/components/layout/AppShell.tsx`)
- **Symptoms:** while resting between sets, a floating timer sat on top of the elapsed time and the Finish button.
- **Root cause:** the timer was pinned to the top of the screen, which the workout header also uses.
- **Fix:** it is now a draining bar above the bottom bar, in the same block, so the two can't overlap.
- **How to spot it:** finish a set and check that Finish can still be seen and tapped.
- **Prevention:** the browser test "fitness covers cardio step save" checks that the timer is below the header.

## LL-033: Start workout opens the wrong session

- **Seen:** 2026-12-22 · Found during the redesign · Fixed in PR [#63](https://github.com/KushB13/Calorie-Tracker/pull/63)
- **Area:** Fitness (`src/components/fitness/FitnessScreen.tsx`, `src/lib/fitnessEngine.ts`)
- **Symptoms:** **Start workout** in the `+` menu always opened the first session of the plan, whatever day it was.
- **Root cause:** it used `splitDays[0]`.
- **Fix:** `pickPlannedDay` picks the session for today, or else the next one coming up. The Train screen uses it too, so both agree.
- **How to spot it:** on a day whose session isn't the first in the plan, start from the `+` menu and check the name.
- **Prevention:** `strata.test.ts` covers today, the next session, the weekend and plans without weekdays.

## LL-032: Coach says done but today's calories don't change

- **Seen:** 2026-12-22 · Issue [#56](https://github.com/KushB13/Calorie-Tracker/issues/56) · Fixed in PR [#62](https://github.com/KushB13/Calorie-Tracker/pull/62)
- **Area:** AI (`src/lib/omniCoachEngine.ts`, `src/lib/coachActionExecutor.ts`, `src/lib/adaptiveEngine.ts`)
- **Symptoms:** with calorie cycling on, "Set calories to 3100" without AI replied that it was done,
  but Dashboard and Food Log kept the old target for the day. Turning cycling on or off had the same
  problem, with or without AI and in Profile.
- **Root cause:** training and rest days have their own stored targets, and that code only updated
  the base target.
- **Fix:** the day targets are worked out in one function, `resolveCycledDayTargets`, which all of
  these paths now use.
- **How to spot it:** compare `macroTargets.calories` with `trainingDayCalories` and
  `restDayCalories` after a change. They should differ by exactly the plan's shift.
- **Prevention:** `coach.test.ts` checks each path, and the browser test "Coach opens from every tab"
  watches the number on screen change and come back after Undo.
- **Follow-up (same PR, found in review):** accounts with no saved safe minimum could get a rest day
  below it when cycling was turned on in Profile or by Coach's AI, because a missing value counted as
  0. Both now use `setCalorieCycling`, which always works the minimum out (`resolveSafetyFloor`).

## LL-031: Coach shows different calories left from Dashboard

- **Seen:** 2026-12-22 · Issue [#56](https://github.com/KushB13/Calorie-Tracker/issues/56) · Fixed in PR [#62](https://github.com/KushB13/Calorie-Tracker/pull/62)
- **Area:** AI (`src/lib/omniCoachEngine.ts`)
- **Symptoms:** with calorie cycling on, Dashboard showed a 2,942 kcal target while the coach used
  2,542 for the same day, so its calories left and food advice were 400 kcal too low.
- **Root cause:** `buildLiveAppTelemetry` counted a day as a training day only once a workout was
  logged. Dashboard and Food Log also count days scheduled in the split.
- **Fix:** it now checks the split's scheduled days too.
- **How to spot it:** turn on calorie cycling, open Coach on a scheduled training day before
  training, and compare calories left with Dashboard.
- **Prevention:** `coach.test.ts` checks the target on a scheduled and an unscheduled day. Any new
  caller of `getTargetMacrosForDate` must treat scheduled days as training days.

## LL-030: Coach chat survives signing out

- **Seen:** 2026-12-22 · Issue [#56](https://github.com/KushB13/Calorie-Tracker/issues/56) · Fixed in PR [#62](https://github.com/KushB13/Calorie-Tracker/pull/62)
- **Area:** AI / Privacy (`src/store/useCoachStore.ts`)
- **Symptoms:** found in review: signing out and into another account without reloading kept the
  previous person's chat, and its Undo could restore their plan into the new account.
- **Root cause:** the chat lives in its own store (LL-024), which `resetWorkspaceOnSignOut` didn't
  clear.
- **Fix:** the coach store clears itself whenever the signed-in user changes.
- **How to spot it:** send a message, sign out, sign in as someone else, open Coach.
- **Prevention:** `coach.test.ts` signs out and expects an empty chat. Any new store holding user
  data needs the same.

## LL-029: Bottom sheet does not follow the finger while dragging

- **Seen:** 2026-12-22 · Issue [#53](https://github.com/KushB13/Calorie-Tracker/issues/53) · Fixed in PR [#61](https://github.com/KushB13/Calorie-Tracker/pull/61)
- **Area:** UI (`src/index.css`, `src/components/ui/BottomSheetModal.tsx`)
- **Symptoms:** dragging a sheet's handle did nothing visible. The sheet stayed put, then closed if
  the drag was long enough. The code set the right `transform`, so it looked correct in review.
- **Root cause:** `.animate-sheet-up` used the `both` fill mode. After the animation ends, `both`
  keeps applying its last frame, and CSS animations override inline styles, so the inline drag
  `transform` never took effect. Same family as LL-002.
- **Fix:** changed the fill mode to `backwards`.
- **How to spot it:** an inline `transform` or `opacity` is set in DevTools but the computed value
  doesn't change. Check the element for an animation with `forwards` or `both` fill.
- **Prevention:** `strataTokens.test.ts` checks the fill mode, and the browser test "bottom sheet
  follows a drag, then slides away" measures the movement (it read 0px of 60px before the fix).

## LL-028: Unpaused Tailwind animations, missing focus traps/ARIA, and cardio `Saved` reset

- **Seen:** 2026-12-21 · Issue [#39](https://github.com/KushB13/Calorie-Tracker/issues/39) · Fixed in PR [#51](https://github.com/KushB13/Calorie-Tracker/pull/51)
- **Area:** Accessibility / UI (`src/index.css`, `src/utils/a11y.ts`, `src/components/ui/useModalFocusTrap.ts`, `BottomSheetModal.tsx`, `FoodLoggerSheet.tsx`, `HorizontalRulerDial.tsx`, `CardioLoggerModal.tsx`, and form/chart/nav components)
- **Symptoms:** Under `prefers-reduced-motion: reduce`, Tailwind `.animate-pulse` / `.animate-spin` animations kept running and `HorizontalRulerDial` still ran momentum rAF inertia. `BottomSheetModal` lacked focus trapping, focus restoration, and 1:1 drag-to-dismiss; `FoodLoggerSheet` lacked `Escape`, body scroll lock, focus trapping, and `tablist`/`tab` roles. Multiple forms, charts, accordions, progress bars, and nav indicators lacked `htmlFor`/`id`, `aria-label`, `aria-current`, `aria-expanded`, `aria-pressed`, `role="radiogroup"`, or keyboard scrubbing. Separately, Playwright revealed that clicking `Save` on daily steps in `CardioLoggerModal` never visibly showed the `Saved` confirmation button.
- **Root cause:** `src/index.css` only disabled custom `.mf-*` keyframes inside `@media (prefers-reduced-motion: reduce)`, omitting Tailwind utility classes, and `HorizontalRulerDial` didn't check `window.matchMedia`. Modal focus management wasn't shared across `BottomSheetModal` and `FoodLoggerSheet`. In `CardioLoggerModal`, `handleSaveSteps()` called `updateSteps()` and `setStepsSaved(true)`, which immediately changed `syncKey` (`open:selectedDate:storedSteps`) on the next render and triggered `setStepsSaved(false)`.
- **Fix:** Added Tailwind animation utilities to `@media (prefers-reduced-motion: reduce)` in `src/index.css`; added shared `src/utils/a11y.ts` and `useModalFocusTrap.ts` (with nested-modal guard, scroll lock, `Escape`, initial focus, focus wrap, and restoration); wired `useModalFocusTrap` into `BottomSheetModal` (with 1:1 pointer drag-to-dismiss) and `FoodLoggerSheet` (strictly above the early return per `LL-027`); gated `HorizontalRulerDial` momentum on `prefersReducedMotion()`; added ARIA roles/labels/keyboard navigation across `AppShell`, `AuthGate`, `SegmentedControl`, `SegmentedProgressBar`, `MacroRing`, `NumericKeypadStepper`, `InteractiveTelemetryChart`, `NutritionStackedChart`, `HubScreen`, `OnboardingWizard`, `MicronutrientPanel`, `ProfileLabScreen` (`sr-only` file input), `WeighInModal`, `SplitArchitectModal`, `BarcodeScanner`, `NutritionScreen`, `ActiveWorkoutLogger`, and `BuddyChatScreen` (`visualViewport`); and updated `CardioLoggerModal` to clear `stepsSaved` only on `open`/`selectedDate` transitions or external step changes that differ from the draft.
- **How to spot it:** Run Chromium with `reducedMotion: 'reduce'` and check `getComputedStyle(el).animationName`; test `Tab`/`Escape` inside bottom sheets and Arrow keys on tabs/charts/dials/wheels; inspect `CardioLoggerModal` after clicking `Save` on daily steps.
- **Prevention:** Added `src/__tests__/issue39Accessibility.test.ts` (verifying pure a11y helpers, reduced-motion CSS, SSR ARIA semantics, and component contracts) and expanded `e2e/smoke.spec.ts` with 8 flows including reduced motion, keyboard navigation, and `CardioLoggerModal` step save confirmation (note: Food Logger tab selectors tightened from `role="button"` to `role="tab"`).

## LL-027: Design-system drift, sub-36px tap targets, contrast, and overflow

- **Seen:** 2026-12-21 · Issue [#38](https://github.com/KushB13/Calorie-Tracker/issues/38) · Fixed in PR [#50](https://github.com/KushB13/Calorie-Tracker/pull/50)
- **Area:** UI / Design (`src/components/ui/`, `hub/`, `nutrition/`, `strategy/`, `analytics/`, `fitness/`, `buddy/`, `profile/`, `onboarding/`, `layout/`)
- **Symptoms:** Multiple controls missed the `36px` tap-target floor (`ActiveWorkoutLogger` RIR button `w-6 h-6`, Rest Timer `Skip`, `NumericKeypadStepper` compact `w-8`, `CustomizeDashboardScreen` toggle `h-[28px]`, `BuddyChatScreen` quick prompts, AI Text edit inputs `h-8`, and `h-7`/`h-8` pills). Delete/discard buttons used crimson `#EF4444`/`#DC2626`/`#F87171` (reserved for `0–1 RIR` badges); `CheckInCountdownHero` rendered `text-[#7A7A7A]` on `#FFFFFF` (~4.28:1 contrast); `HubScreen` used `#FBBF24` PR badges and `#F5805B` line Energy Balance instead of bars + dashed `#E87E5D` line; `BodyHealthScoreCard` penalized calories above target symmetrically via `Math.abs`; `TapeMeasurementsCard` and `held` check-in statuses always showed green; upper canvases drifted between `#1B1B1B` and `#181818`; and tooltips, speech bubbles, `MacroColumnsGrid`, and plate chips clipped/overflowed on `360px`–`390px` viewports.
- **Root cause:** Incremental feature PRs added local toggles, inline Tailwind hex literals, and fixed-width containers without a shared `InvertedToggleSwitch` primitive or an automated regression check against `docs/design.md` tokens, tap targets, and semantic color boundaries.
- **Fix:** Created shared `InvertedToggleSwitch` (`48×28px` track inside `min-h-[36px]` hit target) and sliding-thumb `SegmentedControl`; bumped all sub-36px interactive controls and badges to `min-h-[36px]` / `w-9` / `w-10`; removed all non-RIR reds and off-palette hex drifts across `src/components/`; fixed `CheckInCountdownHero` contrast to `#595959`; aligned Weekly Nutrition (`bottom-[78%]` target tick), Energy Balance (bars + dashed `#E87E5D` line), `TapeMeasurementsCard`, `held` check-ins, and `BodyHealthScoreCard` adherence-neutral scoring; added edge clamping on `BuddyRoamer` and `NutritionStackedChart`; widened `MacroColumnsGrid`, `WorkoutHistoryDetailModal`, and `PlateCalculatorModal`; added `ActiveWorkoutLogger` sticky `48px` bar and `68×68px` monogram carousel; added `NutritionScreen` meal macro totals, food category illustrations, and Day Quick Estimate `Clear`; and added `FoodLoggerSheet` empty-search state, recipe AI error banner, quick-log toast (with unmount cleanup `useEffect` placed **above** the early `if (!open || !userDoc) return null;` guard to satisfy React Rules of Hooks), and search-tab-only pinned bar.
- **How to spot it:** Search `src/components/` for `#EF4444`/`#DC2626`/`#F87171`, off-palette hex literals (`#1C1C1C`, `#2D2D2D`, `#65C486`, `#FBBF24`, etc.), `type="checkbox"`, or `w-6 h-6` / `h-8` on interactive elements; inspect tooltips and speech bubbles near left/right edges at `360px`–`390px`. If a modal crashes silently on open in E2E (`element(s) not found`), check for hooks placed after an early `return null`.
- **Prevention:** Added `src/__tests__/issue38DesignCompliance.test.ts` verifying SSR semantics (`InvertedToggleSwitch`, `SegmentedControl`, `NumericKeypadStepper`, `MacroColumnsGrid`, `CheckInCountdownHero`, `NutritionStackedChart`) and scanning `src/components/` to forbid non-RIR reds, off-palette hex drifts, sub-12px fonts, native range sliders, key regression patterns, and any React hook call after `FoodLoggerSheet`'s early return.

## LL-026: AI Meal Photo state leaks, `Label Scan` mode, and dropped metadata

- **Seen:** 2026-12-21 · Issue [#35](https://github.com/KushB13/Calorie-Tracker/issues/35) · Fixed in PR [#49](https://github.com/KushB13/Calorie-Tracker/pull/49)
- **Area:** Food Log / AI (`src/services/aiService.ts`, `src/components/nutrition/FoodLoggerSheet.tsx`, `src/components/nutrition/NutritionScreen.tsx`, `src/components/nutrition/MealEditModal.tsx`, `src/App.tsx`, `src/utils/dataIntegrity.ts`, `src/types/index.ts`)
- **Symptoms:** The `Label Scan` quick action opened `FoodLoggerSheet` in `meal_photo` mode instead of `nutrition_label`. Switching `Meal Photo` ↔ `Label Scan` or closing/reopening the sheet retained stale photo previews, items, and scores. Mid-flight **Refine** left stale pre-refine items committable. Logged AI photo meals dropped their title, explanation, score, and thumbnail, rendering as unrelated flat rows. Photo previews used `max-h-44 object-cover` (cropping nutrition labels), inline photo edit inputs used `h-8` (32px), file inputs used `className="hidden"`, and `drawSourceToJpeg1024` had a misleading `// White fill` comment on `#1B1B1B`.
- **Root cause:** `App.tsx` mapped `label_scan` only to tab `'ai_photo'` without passing `photoMode`; `FoodLoggerSheet` lacked a centralized `resetPhotoState()` + request-ID race guard across mode switches and sheet close/open; `analyzeFoodPhoto` and `MealEntry` lacked `mealTitle`, `explanation`, `foodScore`, `aiConfidence`, and budget-clamped thumbnail fields; and two commit buttons (`Log N Scanned Items` and `Log N Photo`) duplicated the primary action.
- **Fix:** Updated `analyzeFoodPhoto` to return `mealTitle`, `explanation`, and optional `aiConfidence` with deterministic offline fallbacks; extended `MealEntry` and `createMealEntryFromFood` with optional metadata plus a `MAX_MEAL_THUMBNAIL_BYTES` (`18_000`) thumbnail helper stored once per group; wired `externalPhotoMode` from `App.tsx` → `NutritionScreen` → `FoodLoggerSheet`; added `resetPhotoState()` with `photoRequestIdRef` cancellation guards; disabled commit CTAs during `photoLoading`; redesigned the Photo tab results layout (Title, Explanation, multiplier chips, Plan Fit Score above `aspect-video object-contain` preview with Retake/Zoom/Remove, `sr-only` inputs, `min-h-[36px]` edit boxes, single `Log Meal • {kcal} kcal` CTA); replaced `🥣` with a monochrome SVG icon; and grouped AI photo meals in `NutritionScreen` with expandable `AI Scan Details` in `MealEditModal`.
- **How to spot it:** Tap `Label Scan` in Quick Capture and check whether the `Label Scan` mode pill has `aria-pressed="true"`; upload a photo, switch modes or close/reopen, and verify old results disappear; inspect `MealEntry` after logging to ensure title/explanation/score persist.
- **Prevention:** Unit tests in `src/__tests__/issue35AiMealPhoto.test.ts` verify `analyzeFoodPhoto` fallback/mocked Gemini parsing, thumbnail byte budgets, multiplier scaling, `MealEntry` mapping, and SSR rendering; E2E smoke test in `e2e/smoke.spec.ts` exercises `Label Scan` init, layout ordering, zoom lightbox, mode-switch reset, and Food Log card rendering.

## LL-025: Destructive deload and unconfirmed workout actions

- **Seen:** 2026-12-21 · Issue [#37](https://github.com/KushB13/Calorie-Tracker/issues/37) · Fixed in PR [#48](https://github.com/KushB13/Calorie-Tracker/pull/48)
- **Area:** Fitness (`src/lib/fitnessEngine.ts`, `src/components/fitness/ReadinessCoachCard.tsx`, `src/components/fitness/ActiveWorkoutLogger.tsx`)
- **Symptoms:** Switching tabs reset `deloadApplied` in `ReadinessCoachCard`, allowing repeated exercise stripping with no Undo. Discarding a live workout session or removing an exercise executed immediately with no confirmation. Adding smart warmups wiped completed warmup sets and defaulted working weight to `60` kg; rest timers fired after superset sets; Plate Calculator grabbed the last set instead of the active working set; and direct `EXERCISE_BY_ID` lookup missed custom exercises (`LL-010`).
- **Root cause:** Transient local React state tracked destructive mutations instead of deriving state from `activePlan`, and inline confirmation / set-selection helpers were absent.
- **Fix:** Added idempotent `isPlanInDeload` / `applyDeloadToPlan` and `mergeSmartWarmupSets` in `src/lib/fitnessEngine.ts`; backed deload Undo with `sessionStorage`; added inline `Cancel`/`Discard` and `Cancel`/`Remove` confirmations; skipped auto rest timer when `setType === 'superset'`; targeted the active incomplete working set for Plate Calculator; and replaced `EXERCISE_BY_ID` with `resolveExerciseById`.
- **How to spot it:** Tap `Apply Deload Week`, switch tabs, and return to see if it re-enables; inspect workout buttons that mutate or delete session data without confirmation.
- **Prevention:** `src/__tests__/issue37EdgeCaseFixes.test.ts` verifies idempotent deloading and warmup preservation.

## LL-024: Buddy chat history lost on unmount and metric hardcoding

- **Seen:** 2026-12-21 · Issue [#37](https://github.com/KushB13/Calorie-Tracker/issues/37) · Fixed in PR [#48](https://github.com/KushB13/Calorie-Tracker/pull/48)
- **Area:** Pixel Buddy (`src/store/useBuddyStore.ts`, `src/components/buddy/BuddyChatScreen.tsx`, `src/lib/coachActionExecutor.ts`)
- **Symptoms:** Navigating away from Pixel Buddy wiped all chat messages and undo snapshots. Inline cards hardcoded `2500 ml`, `targetSets = 40`, and `ml` labels regardless of user profile/unit system. Offline `beforeSnapshot` omitted `customFoods`, `customRecipes`, and `customExercises`.
- **Root cause:** Messages lived in component-local `useState`, snapshot fields didn't carry hydration/set targets or `unitSystem`, and `CoachUndoSnapshot` omitted custom library maps.
- **Fix:** Moved session `messages` into `useBuddyStore` (in-memory only so undo snapshots stay valid without bloating `localStorage`); passed `waterTargetMl`, `targetWeeklySets`, and `unitSystem` into `BuddyLiveSnapshot`; rendered unit-aware quick prompts and `formatWater`; and added custom libraries to `CoachUndoSnapshot` / `restoreCoachUndoSnapshot`.
- **How to spot it:** Send a Buddy message, switch tabs, and reopen Buddy; check Imperial users for `ml` strings inside Buddy cards.
- **Prevention:** `src/__tests__/issue37EdgeCaseFixes.test.ts` verifies `useBuddyStore` message persistence and `restoreCoachUndoSnapshot` restoring `customFoods`.

## LL-023: Numeric inputs cannot be cleared on mobile

- **Seen:** 2026-12-21 · Issue [#37](https://github.com/KushB13/Calorie-Tracker/issues/37) · Fixed in PR [#48](https://github.com/KushB13/Calorie-Tracker/pull/48)
- **Area:** Food Log / UI (`src/components/ui/ClearableNumberInput.tsx`, `src/components/ui/NumericKeypadStepper.tsx`, `src/components/nutrition/FoodLoggerSheet.tsx`, `src/components/nutrition/HydrationCard.tsx`, `src/components/profile/WeighInModal.tsx`)
- **Symptoms:** Backspacing numeric inputs in `NumericKeypadStepper`, `FoodLoggerSheet`, or `ActiveWorkoutLogger` snapped immediately back to `0`/`1`. Saving an unchanged Imperial water goal (`85 fl oz`) drifted `2500 ml` to `2514 ml`. `WeighInModal` could not clear previously saved `bodyFatPct`, `waistCm`, or `armCm`. Changing `customServingG` overwrote customized `customServingLabel`.
- **Root cause:** Controlled `<input type="number">` handlers clamped `NaN`/empty values on every `onChange` keystroke, and form handlers round-tripped unmodified display integers back to metric.
- **Fix:** Created `ClearableNumberInput` and updated `NumericKeypadStepper` to keep a local text draft while focused and clamp on blur; added `resolveSavedWaterGoalMl` to preserve exact `ml` when display values are unchanged; tracked `customServingLabelDirty`; and explicitly cleared optional biometric fields when saved blank (with `min`/`max` validation).
- **How to spot it:** Focus a number input on mobile/desktop, press Backspace until empty, and verify it stays empty until blur.
- **Prevention:** `src/__tests__/issue37EdgeCaseFixes.test.ts` tests `parseClearableNumberDraft` and `resolveSavedWaterGoalMl`.

## LL-022: Stale modal state, shared AI state and unmount races

- **Seen:** 2026-12-21 · Issue [#37](https://github.com/KushB13/Calorie-Tracker/issues/37) · Fixed in PR [#48](https://github.com/KushB13/Calorie-Tracker/pull/48)
- **Area:** Modals / Sync (`src/components/nutrition/FoodLoggerSheet.tsx`, `src/components/nutrition/MealEditModal.tsx`, `src/components/nutrition/BarcodeScanner.tsx`, `src/components/nutrition/GapCloserModal.tsx`, `src/components/nutrition/WeeklyCheckInModal.tsx`, `src/components/fitness/SplitArchitectModal.tsx`, `src/components/fitness/ExerciseLibraryModal.tsx`, `src/components/profile/ProfileLabScreen.tsx`)
- **Symptoms:** Shared `aiNotice`/`aiLoading` leaked across Food Logger tabs; deleting an AI item shifted `editingPhotoIdx`/`editingAiTextIdx` onto the wrong row; `MealEditModal` always reset to `'g'`; `BarcodeScanner` could leave the camera running on fast close; `GapCloserModal`/`WeeklyCheckInModal` could re-fire AI calls while open; `SplitArchitectModal` lost its Undo backup on close; `ExerciseLibraryModal` kept stale search/form state; and `ProfileLabScreen` didn't clear its toast timeout.
- **Root cause:** Persistent modals reused component-local state without open-transition syncing, async handlers lacked `mountedRef` / timer cleanup, and multiple tabs shared one loading/notice pair.
- **Fix:** Split AI loading/notice states per tab; added `inferServingUnitFromMeal` and `shiftEditingIndexAfterDelete`; guarded `BarcodeScanner` with `mountedRef` and cleared `scannerRef` in `catch`; triggered `GapCloserModal`/`WeeklyCheckInModal` auto-loads on `false -> true` open transitions only; persisted `SplitArchitectModal` undo in `sessionStorage`; reset `ExerciseLibraryModal` on reopen; and cleared all `setTimeout` refs on unmount.
- **How to spot it:** Switch tabs mid-request, close a modal while async work is running, or reopen a modal after changing store state.
- **Prevention:** `src/__tests__/issue37EdgeCaseFixes.test.ts` tests `inferServingUnitFromMeal` and `shiftEditingIndexAfterDelete`.

## LL-021: Stacked bar quick-add double-counting and window mismatch

- **Seen:** 2026-12-21 · Issue [#37](https://github.com/KushB13/Calorie-Tracker/issues/37) · Fixed in PR [#48](https://github.com/KushB13/Calorie-Tracker/pull/48)
- **Area:** Analytics (`src/lib/analyticsEngine.ts`, `src/components/analytics/AnalyticsScreen.tsx`, `src/components/ui/InteractiveTelemetryChart.tsx`, `src/components/analytics/BodyHealthScoreCard.tsx`, `src/components/analytics/TrendForecastCard.tsx`, `src/components/hub/HubScreen.tsx`)
- **Symptoms:** When `dayQuickEstimateKcal` and `quickAdds` both existed, stacked Nutrition bars double-counted `quickAdds`. On `6M`/`1Y`/`All`, `dateKeys` and `historicalTdee` clamped at `120` days while `emaSeries` used `180`/`365`. The Expenditure legend showed square `Holding` nodes that were never drawn. `BodyHealthScoreCard` hardcoded `2500 ml` and both intelligence cards ignored same-day edits. `MiniInsightSparkline` drew a constant `<rect>` instead of a real flux band.
- **Root cause:** `estimateExtra` omitted `quickAddsKcal`; `AnalyticsScreen` clamped only two of three series; `InteractiveTelemetryChart` lacked square `isHolding` nodes; intelligence cards depended only on `[uid, selectedDate]`; and `MiniInsightSparkline` wasn't passed `fluxLow`/`fluxHigh`.
- **Fix:** Subtracted `quickAddsKcal` in `estimateExtra`; added shared `getAnalyticsWindowDays(range)` across all three series; added `isHolding` hollow `<rect>` nodes; wired `resolveDailyWaterTargetMl(userDoc)` and live pillar scores/signatures into `BodyHealthScoreCard` and `TrendForecastCard`; and drew a real flux polygon band in `MiniInsightSparkline`.
- **How to spot it:** Log both meals, quick-adds, and a day quick estimate and compare stacked bar height to `totalKcal`; toggle `6M`/`1Y` in Analytics and compare date ranges across tabs.
- **Prevention:** `src/__tests__/issue37EdgeCaseFixes.test.ts` verifies quick-add math, `getAnalyticsWindowDays`, and `isHolding` aggregation.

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
