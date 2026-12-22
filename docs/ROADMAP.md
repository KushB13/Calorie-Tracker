# Roadmap & Sprint Queue (`docs/ROADMAP.md`)

> **Authoritative phased delivery plan and active task queue for Obsidian OS (`Calorie-Tracker`).**
> Breaks [`docs/PRD.md`](PRD.md) into ordered phases so contributors and AI assistants know **what to build now** versus **what to save for later**.
>
> **How this document fits with the rest of `docs/`:**
> - **[`docs/PRD.md`](PRD.md)** defines requirements, acceptance criteria, and out-of-scope boundaries.
> - **[`docs/ARCHITECTURE.md`](ARCHITECTURE.md)** defines the technical blueprint.
> - **[`docs/design.md`](design.md)** defines the visual & UI/UX rules for every screen.
> - **[`docs/development-workflow.md`](development-workflow.md)** requires every task to start from a **GitHub Issue** (`Closes #<number>`) on a new branch from `main`.
> - **[`docs/CHANGELOG.md`](CHANGELOG.md)** records everything already shipped.

---

## How AI Assistants Should Use This Roadmap

1. **Build from the Active Sprint (Strata Redesign) first, then Phase 4.** Read the linked GitHub Issue in full before writing code.
2. **One issue = one branch = one PR.** Do not bundle multiple roadmap items into a single PR.
3. **Do not jump ahead** to Phase 5 items or build anything listed under *Out of Scope* in [`docs/PRD.md`](PRD.md) unless the repository owner opens/approves an issue for it.
4. **Update this file** when a phase milestone ships (move completed items to *Shipped* or mark them `[x]` with their PR link).

---

## Phase 0–3: Foundation, Core Engines, Design Alignment & Initial Parity (Shipped)

Everything below is already live on `main` (see [`docs/CHANGELOG.md`](CHANGELOG.md) for PRs and dates):

- [x] **Core Scaffold & Offline Sync:** Vite + React 19 + TypeScript + Tailwind v4 + Zustand + Firebase Auth/Firestore (`persistentLocalCache`) + `firestore.rules` + 14-day Demo Sandbox.
- [x] **Domain Engines & Datasets:** `onboardingEngine.ts` (30+ branching DAG), `adaptiveEngine.ts` (EMA `alpha=0.13` + TDEE), `micronutrientEngine.ts` (84 nutrients), `fitnessEngine.ts` (Epley e1RM, PRs, MEV/MAV/MRV), `starterFoods.ts` (60+ whole foods), `exercises.ts` (120+ exercises).
- [x] **3-Channel Gemini AI & Pixel Buddy:** Isolated `chat`, `nutrition`, and `intelligence` keys, 5-avatar `PixelBuddy`, `coachActionExecutor.ts` live edits with `Undo`, and deterministic offline fallbacks.
- [x] **Design System Alignment & CI/CD:** `docs/design.md` alignment pass ([PR #1](https://github.com/KushB13/Calorie-Tracker/pull/1)), GitHub Actions CI + Playwright smoke tests ([PR #2](https://github.com/KushB13/Calorie-Tracker/pull/2)), CI-gated Vercel deploys ([PR #3](https://github.com/KushB13/Calorie-Tracker/pull/3)), GitHub Issues & changelog gate ([PR #7](https://github.com/KushB13/Calorie-Tracker/pull/7)), Gemini key error diagnostics ([PR #9](https://github.com/KushB13/Calorie-Tracker/pull/9)), `LESSONS-LEARNED.md` ([PR #11](https://github.com/KushB13/Calorie-Tracker/pull/11)), Food Log-only search bar fix ([PR #13](https://github.com/KushB13/Calorie-Tracker/pull/13)).
- [x] **Dashboard Habit Heatmaps & Date Heading:** ([Issue #4](https://github.com/KushB13/Calorie-Tracker/issues/4) · [PR #14](https://github.com/KushB13/Calorie-Tracker/pull/14)).
- [x] **Food Log Date Stepper & 7-Day Oval Strip:** ([Issue #5](https://github.com/KushB13/Calorie-Tracker/issues/5) · [PR #15](https://github.com/KushB13/Calorie-Tracker/pull/15)).
- [x] **Fitness Target Muscles & Multi-Week RIR Cards:** ([Issue #6](https://github.com/KushB13/Calorie-Tracker/issues/6) · [PR #16](https://github.com/KushB13/Calorie-Tracker/pull/16)).
- [x] **Fix Audit Bugs (PlateCalculator Sync, Custom Exercise Splits, Onboarding Back, BuddyRoamer Overlay & Tap Targets):** ([Issue #19](https://github.com/KushB13/Calorie-Tracker/issues/19) · [PR #28](https://github.com/KushB13/Calorie-Tracker/pull/28)).

---

## Phase 4: Shipped — MacroFactor / MFP / Strong Parity & Audit Fixes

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

---

## Active Sprint: Strata Redesign

Owner-approved visual overhaul. The owner asked for every screen to be redesigned together, so steps 3 to 7 ship in one pull request. Rules are in [`docs/design.md`](design.md).

- [x] **Foundation: tokens, typeface, motion, shared components:** ([Issue #53](https://github.com/KushB13/Calorie-Tracker/issues/53) · [PR #61](https://github.com/KushB13/Calorie-Tracker/pull/61))
- [x] **Coach (replaces Pixel Buddy):** ([Issue #56](https://github.com/KushB13/Calorie-Tracker/issues/56) · [PR #62](https://github.com/KushB13/Calorie-Tracker/pull/62))
- [x] **Every screen redrawn as layers, and `docs/design.md` rewritten:** ([Issue #55](https://github.com/KushB13/Calorie-Tracker/issues/55), [Issue #57](https://github.com/KushB13/Calorie-Tracker/issues/57) · [PR #63](https://github.com/KushB13/Calorie-Tracker/pull/63))

**Personal plans** (owner approved, three pull requests):

- [x] **Training built from gear, sport, season, time and sore joints:** ([Issue #64](https://github.com/KushB13/Calorie-Tracker/issues/64) · [PR #67](https://github.com/KushB13/Calorie-Tracker/pull/67))
- [x] **AI that knows your answers, and every other setup question used or removed:** ([Issue #65](https://github.com/KushB13/Calorie-Tracker/issues/65) · [PR #68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- [x] **A page that explains where the plan and numbers come from:** ([Issue #66](https://github.com/KushB13/Calorie-Tracker/issues/66) · [PR #69](https://github.com/KushB13/Calorie-Tracker/pull/69))

Left to do from the original steps:

- [ ] **Today:** group small snacks into one layer that opens on tap, and shorten the default screen ([Issue #54](https://github.com/KushB13/Calorie-Tracker/issues/54))
- [ ] **Trends:** add a weekly recap ([Issue #58](https://github.com/KushB13/Calorie-Tracker/issues/58))
- [ ] **Setup:** ask only the questions that change the plan ([Issue #59](https://github.com/KushB13/Calorie-Tracker/issues/59))
- [ ] **Speed:** load screens on demand so the first download is smaller, and test with large text ([Issue #60](https://github.com/KushB13/Calorie-Tracker/issues/60))

---

## Phase 4: Up Next — Remaining Competitor Parity & Polish

Backed by open GitHub Issues from the full application & competitor audit:

- [ ] **Food Logging Parity vs MacroFactor, MFP, Cronometer & Cal AI (Voice Log, Quick-Copy, Inline Multipliers, Fiber/Sugar/Sodium):** ([Issue #40](https://github.com/KushB13/Calorie-Tracker/issues/40))
- [ ] **Dashboard, Strategy & Body Tracking Parity (Daily Nutrition 270° Arc, Pinned Nutrients, Measurement Charts, Photo Viewer, Goal History):** ([Issue #41](https://github.com/KushB13/Calorie-Tracker/issues/41))
- [ ] **Fitness & Strength Parity vs Strong & Hevy (Routine CRUD, Per-Exercise e1RM Graphs, Repeat/Edit Workout, Gym Profile CRUD):** ([Issue #42](https://github.com/KushB13/Calorie-Tracker/issues/42))
- [x] **Docs: Sync `ROADMAP.md` with Shipped PRs #29–#34 & #47–#51, Link Backlog Issues & Clarify Canonical Design Tokens:** ([Issue #43](https://github.com/KushB13/Calorie-Tracker/issues/43) · [PR #52](https://github.com/KushB13/Calorie-Tracker/pull/52))

---

## Phase 5: Future / Save for Later (Requires Explicit Issue & Owner Approval)

Do **not** start these without owner sign-off:

- [ ] **PWA Installable Manifest, Service Worker & Offline Caching:** ([Issue #44](https://github.com/KushB13/Calorie-Tracker/issues/44)) — Installable manifest, service-worker asset caching, and offline queue status indicators (without decorative status pills).
- [ ] **Light & System Theme Implementation:** ([Issue #45](https://github.com/KushB13/Calorie-Tracker/issues/45)) — Full token palettes for the `Light` and `System` cards shown in `MORE / PROFILE` 3-column Theme picker.
- [ ] **Recipe & Workout Split Template Sharing (JSON):** ([Issue #46](https://github.com/KushB13/Calorie-Tracker/issues/46)) — Export/import single custom recipes or workout split templates as portable JSON snippets.
