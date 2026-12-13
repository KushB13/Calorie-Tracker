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

1. **Build from Active Sprint (Phase 3) first.** Read the linked GitHub Issue in full before writing code.
2. **One issue = one branch = one PR.** Do not bundle multiple roadmap items into a single PR.
3. **Do not jump ahead** to Phase 4/5 items or build anything listed under *Out of Scope* in [`docs/PRD.md`](PRD.md) unless the repository owner opens/approves an issue for it.
4. **Update this file** when a phase milestone ships (move completed items to *Shipped* or mark them `[x]` with their PR link).

---

## Phase 0–2: Foundation, Core Engines & Design Alignment (Shipped)

Everything below is already live on `main` (see [`docs/CHANGELOG.md`](CHANGELOG.md) for PRs and dates):

- [x] **Core Scaffold & Offline Sync:** Vite + React 19 + TypeScript + Tailwind v4 + Zustand + Firebase Auth/Firestore (`persistentLocalCache`) + `firestore.rules` + 14-day Demo Sandbox.
- [x] **Domain Engines & Datasets:** `onboardingEngine.ts` (30+ branching DAG), `adaptiveEngine.ts` (EMA `alpha=0.13` + TDEE), `micronutrientEngine.ts` (84 nutrients), `fitnessEngine.ts` (Epley e1RM, PRs, MEV/MAV/MRV), `starterFoods.ts` (60+ whole foods), `exercises.ts` (120+ exercises).
- [x] **3-Channel Gemini AI & Pixel Buddy:** Isolated `chat`, `nutrition`, and `intelligence` keys, 5-avatar `PixelBuddy`, `coachActionExecutor.ts` live edits with `Undo`, and deterministic offline fallbacks.
- [x] **Design System Alignment & CI/CD:** `docs/design.md` alignment pass ([PR #1](https://github.com/KushB13/Calorie-Tracker/pull/1)), GitHub Actions CI + Playwright smoke tests ([PR #2](https://github.com/KushB13/Calorie-Tracker/pull/2)), CI-gated Vercel deploys ([PR #3](https://github.com/KushB13/Calorie-Tracker/pull/3)), GitHub Issues & changelog gate ([PR #7](https://github.com/KushB13/Calorie-Tracker/pull/7)), Gemini key error diagnostics ([PR #9](https://github.com/KushB13/Calorie-Tracker/pull/9)), `LESSONS-LEARNED.md` ([PR #11](https://github.com/KushB13/Calorie-Tracker/pull/11)), Food Log-only search bar fix ([PR #13](https://github.com/KushB13/Calorie-Tracker/pull/13)).

---

## Phase 3: Active Sprint — Build Now

These are the **current top-priority tasks**, each backed by an open GitHub Issue:

| Priority | Task | GitHub Issue | Primary Docs |
|---|---|---|---|
| **1** | **Fix Audit Bugs (Demo Sandbox/Seeder CTAs, PlateCalculator Sync, Custom Exercise Splits & Tap Targets)** — Restore `Try Demo Sandbox` on `AuthGate` and `Seed 14-Day Telemetry Demo` on `ProfileLabScreen`, sync `PlateCalculatorModal` weight prop, resolve `customExercises` in splits, and enforce `36px` tap targets. | [Issue #19](https://github.com/KushB13/Calorie-Tracker/issues/19) | `docs/PRD.md` §2A & §2F, `docs/design.md` §3 |
| **2** | **Dashboard Habit Heatmaps & Date Heading** — Add top date eyebrow (`FRIDAY, NOVEMBER 15`) and 10×3 `Weigh-In` & `Food Logging` habit heatmap cards from existing logged data (`12px+` text, `36px+` targets, E2E smoke coverage). | [Issue #4](https://github.com/KushB13/Calorie-Tracker/issues/4) | `docs/design.md` §8, `docs/PRD.md` §2B |
| **3** | **Food Log Date Stepper & 7-Day Oval Strip** — Add `< Today >` date stepper and 7-day ringed oval pill strip (`44×58px`) so past days can be viewed and logged using local `YYYY-MM-DD` keys (`src/utils/date.ts`). | [Issue #5](https://github.com/KushB13/Calorie-Tracker/issues/5) | `docs/design.md` §8, `docs/PRD.md` §2C |
| **4** | **Fitness Target Muscles & Multi-Week RIR Cards** — Add `Target Muscles` card with anatomical silhouette SVG and horizontally scrollable `Week 1 / 2 / 3` RIR progression cards using `tokens.css` RIR colors. | [Issue #6](https://github.com/KushB13/Calorie-Tracker/issues/6) | `docs/design.md` §4 & §8, `docs/PRD.md` §2E |

---

## Phase 4: Next Up — MacroFactor / MFP / Strong Parity & Polish (After Phase 3)

Backed by open GitHub Issues from the full application & competitor audit:

- [ ] **In-Place Meal Editing, User Favorites/Recents, Multi-Unit Servings & Recipe/Custom Food Edit/Delete:** ([Issue #20](https://github.com/KushB13/Calorie-Tracker/issues/20))
- [ ] **Daily Water Intake Goal Bar, Imperial `fl oz` Controls & Custom Hydration Logging:** ([Issue #21](https://github.com/KushB13/Calorie-Tracker/issues/21))
- [ ] **Strategy Dual-Ring Check-In Countdown Hero & Goal Action Bar (`Check In Early`, `New Goal`, `Edit Goal`):** ([Issue #22](https://github.com/KushB13/Calorie-Tracker/issues/22))
- [ ] **Deep Analytics Sub-Screens (`Nutrition` 30d Stacked Bars, `Expenditure` Flux Range & Historical TDEE, `D/W/M` Chart Averaging):** ([Issue #23](https://github.com/KushB13/Calorie-Tracker/issues/23))
- [ ] **Active Workout Logger Parity (Live Elapsed Timer, `Previous` Column, Exercise Notes, Workout History Detail Modal):** ([Issue #24](https://github.com/KushB13/Calorie-Tracker/issues/24))
- [ ] **Customize Dashboard Screen & Real Historical Expenditure Sparkline:** ([Issue #25](https://github.com/KushB13/Calorie-Tracker/issues/25))
- [ ] **Accessibility, Reduced-Motion Audit & Expanded E2E Smoke Coverage:** Verify `prefers-reduced-motion: reduce`, keyboard navigation on dials/wheels, and add Playwright assertions for Weekly Check-In, Workout Coach, and Profile JSON export (open an issue before starting).

---

## Phase 5: Future / Save for Later (Requires Explicit Issue & Owner Approval)

Do **not** start these without an explicit GitHub Issue and owner sign-off:

- [ ] **PWA / Offline App Shell Enhancements:** Installable manifest, service-worker asset caching, and offline queue status indicators (without decorative status pills).
- [ ] **Light & System Theme Implementation:** Full token palettes for the `Light` and `System` cards shown in `MORE / PROFILE` Theme picker.
- [ ] **Recipe & Meal-Template Sharing (JSON):** Export/import single custom recipes or workout split templates as portable JSON snippets.
