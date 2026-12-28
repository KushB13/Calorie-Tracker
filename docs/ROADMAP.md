# Roadmap (`docs/ROADMAP.md`)

> What to build next, and why in that order. It turns [`docs/PRD.md`](PRD.md) into stages, and every open item links to a GitHub issue.
>
> - **[`docs/PRD.md`](PRD.md)** says what the app must do and what not to build.
> - **[`docs/design.md`](design.md)** says how it looks, moves and speaks.
> - **[`docs/ARCHITECTURE.md`](ARCHITECTURE.md)** says how it is built.
> - **[`docs/development-workflow.md`](development-workflow.md)** says how changes ship.
> - **[`docs/CHANGELOG.md`](CHANGELOG.md)** lists what already shipped.

---

## How to use this roadmap

1. **Work from the top.** Finish a stage before the next one, and go down the list inside it. Read the whole issue first.
2. **One issue, one branch, one pull request.** If an issue is too big for that, split it first.
3. **Don't start the Later stage**, or anything the PRD lists as out of scope, without the owner's yes.
4. **When something ships,** tick it here with its pull request link.

---

## What makes this app better than the others

Most features here exist somewhere else. These four things together don't:

1. **It feels like one material.** Your day is rock. Food pours in, sets turn solid, a record leaves a vein of gold. No other tracker moves like this, so motion is part of the product and not a finish at the end.
2. **It explains itself.** Every number and workout says which of your answers it came from.
3. **It is all in one place.** Food, 84 nutrients, training and an adaptive plan, with no paywall.
4. **It never blames you.** Going over is only more rock.

Where others are ahead today, and what answers it:

| Others do well | Our answer |
|---|---|
| MacroFactor: [very fast logging](https://macrofactor.com/fastest-food-logger-2025/) | [#87](https://github.com/KushB13/Calorie-Tracker/issues/87), [#88](https://github.com/KushB13/Calorie-Tracker/issues/88), [#89](https://github.com/KushB13/Calorie-Tracker/issues/89) |
| Hevy: [rest alerts](https://www.hevyapp.com/features/workout-rest-timer/) and [live records](https://www.hevyapp.com/features/live-pr/) | [#77](https://github.com/KushB13/Calorie-Tracker/issues/77), [#82](https://github.com/KushB13/Calorie-Tracker/issues/82) |
| Hevy and Strong: your own routines and exercise history | [#90](https://github.com/KushB13/Calorie-Tracker/issues/90), [#91](https://github.com/KushB13/Calorie-Tracker/issues/91) |
| Store apps: an icon on the phone and a quick start | [#60](https://github.com/KushB13/Calorie-Tracker/issues/60), [#44](https://github.com/KushB13/Calorie-Tracker/issues/44) |

---

## Stage 1: Trust

Nothing feels polished if it can lose your work.

- [x] **Remove the demo completely** ([#75](https://github.com/KushB13/Calorie-Tracker/issues/75))
- [x] **A workout in progress survives a reload**, with a check before an empty one is saved ([#76](https://github.com/KushB13/Calorie-Tracker/issues/76))
- [x] **Rest timer keeps real time** and tells you when rest is over ([#77](https://github.com/KushB13/Calorie-Tracker/issues/77))
- [x] **Undo for everything you can delete** ([#78](https://github.com/KushB13/Calorie-Tracker/issues/78))
- [x] **Move the AI keys out of the public site** ([#79](https://github.com/KushB13/Calorie-Tracker/issues/79))

## Stage 2: Feel

The signature feel, in every screen. The rules are in [`docs/design.md`](design.md) section 8.

- [x] **Motion 1: the shared pieces** ([#80](https://github.com/KushB13/Calorie-Tracker/issues/80)). Everything below uses them
- [x] **Motion 2: logging pours a layer into your day** ([#81](https://github.com/KushB13/Calorie-Tracker/issues/81))
- [x] **Motion 3: finished sets, records and the end of a workout** ([#82](https://github.com/KushB13/Calorie-Tracker/issues/82))
- [x] **Speed, large text, loading and empty states** ([#60](https://github.com/KushB13/Calorie-Tracker/issues/60)). Motion is only as good as the start is fast
- [ ] **Plain words, one AI notice and no made-up scores** ([#86](https://github.com/KushB13/Calorie-Tracker/issues/86))
- [ ] **Today: shorter, with small snacks grouped** ([#54](https://github.com/KushB13/Calorie-Tracker/issues/54))
- [ ] **Motion 4: moving between screens and into detail** ([#83](https://github.com/KushB13/Calorie-Tracker/issues/83))
- [ ] **Setup: about 15 questions, the rest later** ([#59](https://github.com/KushB13/Calorie-Tracker/issues/59))
- [ ] **Trends: one takeaway per screen, and a weekly recap** ([#58](https://github.com/KushB13/Calorie-Tracker/issues/58))
- [ ] **Motion 5: rare moments worth remembering** ([#84](https://github.com/KushB13/Calorie-Tracker/issues/84))
- [ ] **Motion 6: small touches on every control** ([#85](https://github.com/KushB13/Calorie-Tracker/issues/85))

## Stage 3: Everyday speed

What people do every day should take almost no effort.

**Food**
- [ ] **Log a repeat meal in two taps** ([#87](https://github.com/KushB13/Calorie-Tracker/issues/87))
- [ ] **Edit logged food directly, and add notes** ([#88](https://github.com/KushB13/Calorie-Tracker/issues/88))
- [ ] **Log food by voice** ([#89](https://github.com/KushB13/Calorie-Tracker/issues/89))

**Training**
- [ ] **Plate calculator: choose the bar, fix rounding** ([#92](https://github.com/KushB13/Calorie-Tracker/issues/92))
- [x] **Search 500+ exercises, and add them from Train** ([#107](https://github.com/KushB13/Calorie-Tracker/issues/107) · [PR #110](https://github.com/KushB13/Calorie-Tracker/pull/110) · [PR #114](https://github.com/KushB13/Calorie-Tracker/pull/114))
- [ ] **Edit your own routine and gyms** ([#90](https://github.com/KushB13/Calorie-Tracker/issues/90))
- [ ] **Ask Coach to find exercises and fill your plan** ([#108](https://github.com/KushB13/Calorie-Tracker/issues/108))
- [ ] **Progress for each exercise, and all past workouts** ([#91](https://github.com/KushB13/Calorie-Tracker/issues/91))

**Habits.** The owner asked for these after exercise search
- [x] **Make your own and fill the grid with one tap** ([#111](https://github.com/KushB13/Calorie-Tracker/issues/111) · [PR #115](https://github.com/KushB13/Calorie-Tracker/pull/115) · [PR #116](https://github.com/KushB13/Calorie-Tracker/pull/116))
- [x] **Counting, notes, reminders in the app, categories and archiving** ([#112](https://github.com/KushB13/Calorie-Tracker/issues/112)) Counting toward a goal is done ([PR #119](https://github.com/KushB13/Calorie-Tracker/pull/119)); so are reminders and notes ([PR #120](https://github.com/KushB13/Calorie-Tracker/pull/120)), and so are categories and archiving ([PR #121](https://github.com/KushB13/Calorie-Tracker/pull/121)).
- [x] **Let Coach make and manage them** ([#113](https://github.com/KushB13/Calorie-Tracker/issues/113) · [PR #122](https://github.com/KushB13/Calorie-Tracker/pull/122))

**Body and data**
- [ ] **Restore a backup, and delete your account** ([#94](https://github.com/KushB13/Calorie-Tracker/issues/94))
- [ ] **Body measurements and photo comparison** ([#93](https://github.com/KushB13/Calorie-Tracker/issues/93))

## Stage 4: Later (needs the owner's yes)

- [ ] **Install on the home screen, and open offline** ([#44](https://github.com/KushB13/Calorie-Tracker/issues/44))
- [ ] **Optional reminders.** No issue yet. iPhone only allows them for installed apps ([WebKit](https://webkit.org/?p=13878)), and sending them needs something running on a server, which the PRD rules out today. Decide that first.

## Decided against

- **Demo.** The owner has moved on from it. Removed in [#75](https://github.com/KushB13/Calorie-Tracker/issues/75).
- **Light theme** ([#45](https://github.com/KushB13/Calorie-Tracker/issues/45)). It described a screen from the old design.
- **Sharing recipes and plans as JSON** ([#46](https://github.com/KushB13/Calorie-Tracker/issues/46)). Little everyday value.
- **The big parity lists** ([#40](https://github.com/KushB13/Calorie-Tracker/issues/40), [#41](https://github.com/KushB13/Calorie-Tracker/issues/41), [#42](https://github.com/KushB13/Calorie-Tracker/issues/42)). Split into the small issues above. What was dropped is written in each one.

---

## Shipped

See [`docs/CHANGELOG.md`](CHANGELOG.md) for details and dates.

### Foundation and first features

Everything below is already live on `main` (see [`docs/CHANGELOG.md`](CHANGELOG.md) for PRs and dates):

- [x] **Core Scaffold & Offline Sync:** Vite + React 19 + TypeScript + Tailwind v4 + Zustand + Firebase Auth/Firestore (`persistentLocalCache`) + `firestore.rules`.
- [x] **Domain Engines & Datasets:** `onboardingEngine.ts` (30+ branching DAG), `adaptiveEngine.ts` (EMA `alpha=0.13` + TDEE), `micronutrientEngine.ts` (84 nutrients), `fitnessEngine.ts` (Epley e1RM, PRs, MEV/MAV/MRV), `starterFoods.ts` (60+ whole foods), `exercises.ts` (120+ exercises).
- [x] **3-Channel Gemini AI:** Isolated `chat`, `nutrition`, and `intelligence` keys, a first AI helper (since replaced by Coach), `coachActionExecutor.ts` live edits with `Undo`, and deterministic offline fallbacks.
- [x] **Design System Alignment & CI/CD:** `docs/design.md` alignment pass ([PR #1](https://github.com/KushB13/Calorie-Tracker/pull/1)), GitHub Actions CI + Playwright smoke tests ([PR #2](https://github.com/KushB13/Calorie-Tracker/pull/2)), CI-gated Vercel deploys ([PR #3](https://github.com/KushB13/Calorie-Tracker/pull/3)), GitHub Issues & changelog gate ([PR #7](https://github.com/KushB13/Calorie-Tracker/pull/7)), Gemini key error diagnostics ([PR #9](https://github.com/KushB13/Calorie-Tracker/pull/9)), `LESSONS-LEARNED.md` ([PR #11](https://github.com/KushB13/Calorie-Tracker/pull/11)), Food Log-only search bar fix ([PR #13](https://github.com/KushB13/Calorie-Tracker/pull/13)).
- [x] **Dashboard Habit Heatmaps & Date Heading:** ([Issue #4](https://github.com/KushB13/Calorie-Tracker/issues/4) · [PR #14](https://github.com/KushB13/Calorie-Tracker/pull/14)).
- [x] **Food Log Date Stepper & 7-Day Oval Strip:** ([Issue #5](https://github.com/KushB13/Calorie-Tracker/issues/5) · [PR #15](https://github.com/KushB13/Calorie-Tracker/pull/15)).
- [x] **Fitness Target Muscles & Multi-Week RIR Cards:** ([Issue #6](https://github.com/KushB13/Calorie-Tracker/issues/6) · [PR #16](https://github.com/KushB13/Calorie-Tracker/pull/16)).
- [x] **Fix Audit Bugs (PlateCalculator Sync, Custom Exercise Splits, Onboarding Back, BuddyRoamer Overlay & Tap Targets):** ([Issue #19](https://github.com/KushB13/Calorie-Tracker/issues/19) · [PR #28](https://github.com/KushB13/Calorie-Tracker/pull/28)).

### Matching the basics of other apps

Completed and merged on `main`:

- [x] **Daily Water Intake Goal Bar, Imperial `fl oz` Controls & Custom Hydration Logging:** ([Issue #21](https://github.com/KushB13/Calorie-Tracker/issues/21) · [PR #29](https://github.com/KushB13/Calorie-Tracker/pull/29))
- [x] **Strategy Dual-Ring Check-In Countdown Hero & Goal Action Bar (`Check In Early`, `New Goal`, `Edit Goal`):** ([Issue #22](https://github.com/KushB13/Calorie-Tracker/issues/22) · [PR #30](https://github.com/KushB13/Calorie-Tracker/pull/30))
- [x] **Deep Analytics Sub-Screens (`Nutrition` 30d Stacked Bars, `Expenditure` Flux Range & Historical TDEE, `D/W/M` Chart Averaging):** ([Issue #23](https://github.com/KushB13/Calorie-Tracker/issues/23) · [PR #31](https://github.com/KushB13/Calorie-Tracker/pull/31))
- [x] **Customize Dashboard Screen & Real Historical Expenditure Sparkline:** ([Issue #25](https://github.com/KushB13/Calorie-Tracker/issues/25) · [PR #32](https://github.com/KushB13/Calorie-Tracker/pull/32))
- [x] **In-Place Meal Editing, User Favorites/Recents, Multi-Unit Servings & Recipe/Custom Food Edit/Delete:** ([Issue #20](https://github.com/KushB13/Calorie-Tracker/issues/20) · [PR #33](https://github.com/KushB13/Calorie-Tracker/pull/33))
- [x] **Active Workout Logger Parity (Live Elapsed Timer, `Previous` Column, Exercise Notes, Workout History Detail Modal):** ([Issue #24](https://github.com/KushB13/Calorie-Tracker/issues/24) · [PR #34](https://github.com/KushB13/Calorie-Tracker/pull/34))
- [x] **Fix Critical Data Loss & Corruption Bugs (`customExercises` Firestore Sync, Unit Toggle Drift, AI Gram Edits, Omega-3 Key, Split Architect Custom Exercises, Progress Photo Budget):** ([Issue #36](https://github.com/KushB13/Calorie-Tracker/issues/36) · [PR #47](https://github.com/KushB13/Calorie-Tracker/pull/47))
- [x] **Fix Analytics Calculation, Stale Modal State, Workout & Food-Log Edge-Case Bugs:** ([Issue #37](https://github.com/KushB13/Calorie-Tracker/issues/37) · [PR #48](https://github.com/KushB13/Calorie-Tracker/pull/48))
- [x] **Redesign AI Meal Photo Results (Meal Title, Explanation, Repositioned Image & Food Log Card):** ([Issue #35](https://github.com/KushB13/Calorie-Tracker/issues/35) · [PR #49](https://github.com/KushB13/Calorie-Tracker/pull/49))
- [x] **Align Food Log, Dashboard, Strategy, Fitness & Profile with `docs/design.md` Tokens & Tap Targets:** ([Issue #38](https://github.com/KushB13/Calorie-Tracker/issues/38) · [PR #50](https://github.com/KushB13/Calorie-Tracker/pull/50))
- [x] **Accessibility, Reduced-Motion Audit & Expanded E2E Smoke Coverage:** ([Issue #39](https://github.com/KushB13/Calorie-Tracker/issues/39) · [PR #51](https://github.com/KushB13/Calorie-Tracker/pull/51))

### Strata redesign

- [x] **Foundation: tokens, typeface, motion, shared components:** ([Issue #53](https://github.com/KushB13/Calorie-Tracker/issues/53) · [PR #61](https://github.com/KushB13/Calorie-Tracker/pull/61))
- [x] **Coach (replaces Pixel Buddy):** ([Issue #56](https://github.com/KushB13/Calorie-Tracker/issues/56) · [PR #62](https://github.com/KushB13/Calorie-Tracker/pull/62))
- [x] **Every screen redrawn as layers, and `docs/design.md` rewritten:** ([Issue #55](https://github.com/KushB13/Calorie-Tracker/issues/55), [Issue #57](https://github.com/KushB13/Calorie-Tracker/issues/57) · [PR #63](https://github.com/KushB13/Calorie-Tracker/pull/63))

### Personal plans

- [x] **Training built from gear, sport, season, time and sore joints:** ([Issue #64](https://github.com/KushB13/Calorie-Tracker/issues/64) · [PR #67](https://github.com/KushB13/Calorie-Tracker/pull/67))
- [x] **AI that knows your answers, and every other setup question used or removed:** ([Issue #65](https://github.com/KushB13/Calorie-Tracker/issues/65) · [PR #68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- [x] **A page that explains where the plan and numbers come from:** ([Issue #66](https://github.com/KushB13/Calorie-Tracker/issues/66) · [PR #69](https://github.com/KushB13/Calorie-Tracker/pull/69))

### Sign-in and upkeep

- [x] **Google sign-in fixes on production:** ([#70](https://github.com/KushB13/Calorie-Tracker/issues/70), [#72](https://github.com/KushB13/Calorie-Tracker/issues/72) · [PR #71](https://github.com/KushB13/Calorie-Tracker/pull/71), [PR #73](https://github.com/KushB13/Calorie-Tracker/pull/73))
- [x] **Roadmap sync:** ([#43](https://github.com/KushB13/Calorie-Tracker/issues/43) · [PR #52](https://github.com/KushB13/Calorie-Tracker/pull/52))
