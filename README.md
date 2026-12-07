# Obsidian OS (`Calorie-Tracker`)

A production-grade adaptive **Nutrition, Strength Training, and 84-Micronutrient Operating System** modeled on MacroFactor's **Obsidian & Telemetry** design system and adherence-neutral coaching philosophy.

Built with **Vite + React 19 + TypeScript + Tailwind CSS + Zustand + Firebase (Auth + Offline-First Firestore)** with full zero-key **Demo Sandbox** support.

---

## Documentation
- **[Design System & UI Architecture](docs/design.md)** — Low-glare OLED surface tokens, typography & tabular telemetry rules, adherence-neutral color palette, 6 primitive UI components, and responsive screen layouts.
- **[Full Product & Engineering Specification](docs/prompt.md)** — Complete 7-section specification covering onboarding, adaptive TDEE, 84 micronutrients, strength coaching, and Firebase schema.

---

## Key Capabilities

- **Obsidian & Telemetry Design System**: Low-glare OLED dark palette (`#050507` canvas, `#0E1014` matte cards), `Inter` + `JetBrains Mono` with mandatory `tabular-nums`, and strict adherence-neutral overflow styling (calm slate-cyan `#334155`/`#475569`, zero red shame states).
- **Offline-First Firebase Sync + Demo Sandbox**: Google & Email/Password Auth, Cloud Firestore with `persistentLocalCache` + `persistentMultipleTabManager`, strict user-scoped `firestore.rules`, anti-loop snapshot hydration, and an instant 14-day pre-seeded Demo Sandbox that runs with zero API keys.
- **30+ Question Dynamic Onboarding DAG**: Conditional branching across Biometrics, 5 Goal Modes (`fat_loss`, `body_recomp`, `muscle_gain`, `maintenance`, `athletic`), Training Splits, Equipment, Cardio/NEAT, and Nutrition rules—with automatic back-navigation state pruning, Katch-McArdle / Mifflin-St Jeor switching, and calorie-deficit safety floors.
- **Adaptive TDEE & Multi-Modal Nutrition Wing**: EMA (`alpha = 0.13`) scale trend weight, rolling 7–14-day true TDEE, Weekly Coach Check-In (`Accept`/`Hold`), USDA FoodData Central (`Foundation` & `SR Legacy` prioritized) + 65+ lacto-vegetarian whole-food starter DB (dairy allowed; zero meat, fish, or eggs) + Open Food Facts live barcode scanner + Gemini/local AI text/photo/label/recipe importer + **exact 84-Micronutrient DRI Engine** (`14 Vitamins + 16 Minerals + 19 Amino Acids + 23 Fatty Acids & Lipids + 12 Carbs/Fibers/Bioactives`).
- **Fitness & Strength Wing + Workout Coach Bot**: Multiple Gym Profiles filtering a 125+ Exercise Library, set-by-set logger (RIR/RPE, Warmup/Working/Drop/Superset/Myoreps/Partial sets), auto rest timer, plate calculator, Epley e1RM & live gold PR badges, rule-based + Gemini Workout Coach Bot, weekly MEV/MAV/MRV muscle volume landmarks, and MET-based Cardio/NEAT tracker.
- **Longitudinal Analytics & Profile Lab**: Interactive SVG scrub charts (`30D / 90D / All`), progress photos & body measurements, customizable shortcuts bar, cycle tracking toggle, JSON export, and one-click 14-day demo seeder.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure Firebase, USDA, and Gemini keys
cp .env.example .env

# 3. Start local development server (works out of the box via Demo Sandbox even without .env)
npm run dev
```

### Scripts
- `npm run dev` — Start Vite development server
- `npm run build` — Type-check and build production bundle
- `npm test` — Run Vitest unit test suites across all 4 core telemetry engines
- `npm run test:watch` — Run Vitest in watch mode

---

## Environment Variables (`.env.example`)

All external keys are optional—if omitted, Obsidian OS boots smoothly into local/offline Demo Sandbox mode with deterministic fallbacks:

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_USDA_API_KEY` *(defaults to USDA `DEMO_KEY`)*
- `VITE_GEMINI_API_KEY` *(enables live Gemini multimodal photo/label/recipe scanning & Coach Bot chat; falls back to deterministic local parsers when unset)*
