# Obsidian OS (`Calorie-Tracker`)

A production-grade adaptive **Nutrition, Strength Training, and 84-Micronutrient Operating System** with its own **Strata** design system and adherence-neutral coaching.

Built with **Vite + React 19 + TypeScript + Tailwind CSS + Zustand + Firebase (Auth + Offline-First Firestore)**.

---

## Documentation
- **[Product Requirements Document (`docs/PRD.md`)](docs/PRD.md)** — Product vision, target users, core user stories, acceptance criteria, and explicit out-of-scope boundaries.
- **[System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** — Folder structure, tech stack, Firestore schema, state management, and 3-channel AI/API communication.
- **[Roadmap & Sprint Queue (`docs/ROADMAP.md`)](docs/ROADMAP.md)** — What to build next, in four stages, with a GitHub issue for each item.
- **[Design System](docs/design.md)** — Strata: colour tokens, type, motion, shared components and screen layouts.
- **[Development Workflow & Main-Branch Protection Rules](docs/development-workflow.md)** — Branch-per-change, pull-request-only workflow, CI requirements, secrets handling, and what to do / not do so `main` always works. **Read before contributing.** AI assistants are pointed to it by `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md`.
- **[Changelog](docs/CHANGELOG.md)** — Every notable change, newest first. Each pull request adds an entry.
- **[Lessons Learned](docs/LESSONS-LEARNED.md)** — Every bug we have hit: symptoms, root cause, fix, and how to spot it again.
- **[Full Product & Engineering Specification](docs/prompt.md)** — Original 7-section master brief.

---

## Key Capabilities

- **Your day as rock:** every meal is a layer that rises toward the day's target. One typeface, dark aubergine ground, and no red when you go over. The rules for how it looks and moves are in [`docs/design.md`](docs/design.md).
- **Food:** USDA search, a built-in whole-food list (dairy, no meat, fish or eggs), barcode scanning, custom foods and recipes, and AI that reads a sentence, a meal photo or a label. Tracks **84 nutrients** against personal targets.
- **A plan that adapts:** a smoothed weight trend, daily burn learned from your own data, and a weekly check-in you can accept or skip. **Why this plan** shows where every number comes from.
- **Training:** a week built from your gear, sport, time and sore joints, a set-by-set logger with a rest timer and plate calculator, records, sets for each muscle, and cardio.
- **Trends:** weight, burn and food from one week to all time, with progress photos and data export.
- **Coach:** plain-English help that can change your plan, always with Undo.
- **Offline first:** Google or email sign-in, and Firestore with an offline cache and strict per-user rules.

What comes next is in the [roadmap](docs/ROADMAP.md).

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Add your own keys. Without them the app uses its built-in Firebase project
cp .env.example .env.local

# 3. Start the local development server
npm run dev
```

### Scripts
- `npm run dev` — Start Vite development server
- `npm run build` — Type-check and build production bundle
- `npm test` — Run the Vitest unit tests
- `npm run test:watch` — Run Vitest in watch mode
- `npm run typecheck` — Type-check without building
- `npm run test:e2e` — Run Playwright browser smoke tests (first run: `npx playwright install chromium`)

Every pull request runs typecheck, unit tests, build and browser smoke tests in GitHub Actions (`.github/workflows/ci.yml`). Production deploys to Vercel only from CI, after those checks pass on `main` (see §11 of [docs/development-workflow.md](docs/development-workflow.md)).

---

## Environment Variables (`.env.example`)

All of these are optional. Without Firebase values, the app uses the project set in `src/lib/firebase.ts`, which is the live one: sign-in works, and what you save goes there. Fill them in to use your own project. Without the other keys, the app falls back to shared limits, local data and offline answers:

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_USDA_API_KEY` *(defaults to USDA `DEMO_KEY`)*
- `GEMINI_API_KEY`, or one key each in `GEMINI_CHAT_API_KEY`, `GEMINI_NUTRITION_API_KEY` and `GEMINI_INTELLIGENCE_API_KEY` *(live photo, label and recipe reading, Coach chat and insights for anyone signed in; offline answers when unset). Used only on the server: never add `VITE_` to these names*
