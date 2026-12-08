# Obsidian OS — MacroFactor Mobile-First Design System (`docs/design.md`)

> Authoritative mobile-first visual design system, color tokens, typography hierarchy, component library, onboarding questionnaire patterns, and screen layouts modeled directly on the MacroFactor reference screenshots. Designed primarily as a mobile app and presented in the exact same cohesive mobile-first interface on web.

---

## Table of Contents
1. [Core Philosophy & Mobile-First Presentation](#1-core-philosophy--mobile-first-presentation)
2. [Surface Elevation, Canvas & Border Tokens](#2-surface-elevation-canvas--border-tokens)
3. [Typography & Wide Extended Display Headers](#3-typography--wide-extended-display-headers)
4. [Exact MacroFactor Semantic Color System](#4-exact-macrofactor-semantic-color-system)
5. [Core UI Primitives & Interactive Controls](#5-core-ui-primitives-brand-mark--interactive-controls)
6. [Mobile-First Navigation Shell & Persistent Quick-Log Bar](#6-mobile-first-navigation-shell--persistent-quick-log-bar)
7. [Screen-by-Screen Visual Blueprint](#7-screen-by-screen-visual-blueprint)
8. [3-Stage Onboarding Questionnaire Pattern (`Basics → Goal → Program`)](#8-3-stage-onboarding-questionnaire-pattern-basics--goal--program)
9. [Gemini AI Architecture & Dynamic Add-Ons](#9-gemini-ai-architecture--dynamic-add-ons)
10. [Visual-First Telemetry & Anti-Clutter Standards](#10-visual-first-telemetry--anti-clutter-standards)

---

## 1. Core Philosophy & Mobile-First Presentation

- **Mobile-First Everywhere:** The application is built primarily as a native-feeling mobile app (`390×844` baseline). On wider web viewports (`>= 520px`), the app renders inside a crisp centered mobile-app viewport (`max-w-[430px]`, `min-h-dvh`, `border-x border-[#262626]`, deep ambient shadow on `#0A0A0A` outer canvas) so the web and mobile experiences look and behave **identically**.
- **Pure Monochrome Chrome + High-Contrast Data Channels:** All UI chrome, selected card borders, primary CTAs, segmented active thumbs, and the central `+` action button are **pure white `#FFFFFF`** against matte neutral dark charcoal (`#1B1B1B`). Color is reserved strictly for nutritional/telemetry data channels so numbers and charts pop with zero visual noise.
- **Adherence-Neutral Coaching:** Exceeding calorie or macro targets (e.g., `122 P of 112`, `107 F of 106`) fills bars cleanly to their cap line with neutral numeric readouts—never red shame colors, penalty banners, or guilt copy.

---

## 2. Surface Elevation, Canvas & Border Tokens

Defined canonically in `src/styles/tokens.css`:

| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-outer-web` | `#0A0A0A` | Outer desktop web backdrop flanking the 430px mobile app frame |
| `--bg-canvas` | `#1B1B1B` | Primary matte neutral charcoal screen & onboarding background |
| `--bg-deep` | `#121212` | Lower dashboard insights backdrop, bottom nav bar, dark inner wells |
| `--bg-surface-1` | `#222222` | Elevated card surface (Insights cards, Coached Program card, Goal Summary cards) |
| `--bg-surface-2` | `#2B2B2B` | Nested pills, search bar well, circular icon buttons, segmented tracks |
| `--bg-surface-3` | `#343434` | Hover/active interactive row states |
| `--bg-glass` | `rgba(18, 18, 18, 0.90)` | Sticky headers & bottom tab dock (`backdrop-filter: blur(18px)`) |
| `--border-hairline` | `#2E2E2E` | Crisp 1px dividers & card outlines |
| `--border-card` | `#444444` | Unselected onboarding radio option card outline (`1.5px`) |
| `--border-selected` | `#FFFFFF` | Active/selected radio card outline (`2px solid #FFFFFF`) & selected weekday frame |
| `--cta-bg` | `#FFFFFF` | Primary buttons (`Next`, `Done`, `Go to Basics`, `Log Foods`, central `+`, `CHECK IN` circle) |
| `--cta-text` | `#121212` | High-contrast text on white CTAs & white segmented pills |
| `--cta-disabled-bg` | `#2A2A2A` | Disabled `Next` button before a selection is made (`#6E6E6E` text) |

---

## 3. Typography & Wide Extended Display Headers

- **Display / Screen Header Stack:** `'Unbounded', 'Inter', system-ui, sans-serif` — MacroFactor's signature wide extended geometric uppercase styling (`600`, `0.02em` tracking) shared identically across `DASHBOARD`, `FOOD LOG`, `FITNESS`, `STRATEGY`, `PROFILE`, Pixel Buddy chat headers, `LET'S GET STARTED`, and `CHECK IN`.
- **UI Body Font Stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif`
- **Tabular Telemetry Stack:** `'JetBrains Mono', 'SF Mono', ui-monospace, monospace`
- **Mandatory Tabular Numerals:** Every calorie count, macro gram, scale/trend weight, ruler tick, rep/set, rest timer, and micronutrient percentage enforces `font-variant-numeric: tabular-nums lining-nums`.

| Role | Font / Size | Weight | Color |
|---|---|---|---|
| **Screen Display Header** | `Unbounded`, `21px`, uppercase, `0.02em` | `600` | `#FFFFFF` |
| **Onboarding Question Heading** | `Inter`, `24px`, `-0.02em`, `1.22` lh | `700` | `#FFFFFF` |
| **Section Heading** | `Inter`, `19px`, `-0.015em` | `700` | `#FFFFFF` |
| **Hero Metric** | `Inter`, `30px–34px`, `-0.025em` | `700` | `#FFFFFF` |
| **Card Title / Row Title** | `Inter`, `15.5px–16px` | `600` / `500` | `#F5F5F5` |
| **Body / Insight Copy** | `Inter`, `13.5px–14px` | `400` | `#D4D4D4` |
| **Secondary / Telemetry Label** | `Inter`, `12px–13px` | `500` | `#9E9E9E` |

---

## 4. Exact MacroFactor Semantic Color System

### Nutrition & Program Macro Channels
| Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Calories / Energy** | `#5B9DF9` | `--color-calories` | Top calorie pills (`3197`), vertical calorie bars, check-in badge |
| **Protein** | `#F5805B` | `--color-protein` | Coral-salmon protein bars & `112 P` weekly stacked blocks |
| **Dietary Fat** | `#F8D053` | `--color-fat` | Golden-yellow fat bars & `106 F` weekly stacked blocks |
| **Carbohydrates** | `#50B87F` | `--color-carbs` | Mint-green carb bars & `201 C` weekly stacked blocks |

### Telemetry, Coaching & Fitness Channels
| Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Weight Trend (EMA)** | `#A882F6` | `--color-trend` | Lavender trend curve with hollow `#1B1B1B`-filled circular nodes |
| **Raw Scale Weight** | `#5C3F99` | `--color-scale-raw` | Muted deep-violet raw scale line layered beneath EMA trend |
| **Expenditure Curve** | `#E87E5D` | `--color-expenditure` | Coral-orange expenditure line with hollow nodes & shaded confidence band |
| **Weight Ruler Needle** | `#65C486` | `--color-ruler-green` | Center needle on the horizontal weight dial (switches to `#A882F6` on target trend weight) |
| **Strength & Volume** | `#A882F6` | `--color-strength` | Strength workouts, Coach highlights, MEV/MAV hard sets |
| **Cardio / NEAT** | `#50B87F` | `--color-cardio` | Daily step counts & MET cardio sessions |
| **Personal Records** | `#F8D053` | `--color-pr` | Gold e1RM / Volume / Rep PR badges |

### Contextual Banners
| Banner | Hex | Usage |
|---|---|---|
| **Info Callout Card** | `#163360` | Deep navy educational notes (e.g., weight history metabolism info box) |
| **Goal / Dynamic Range Banner** | `#33274D` | Deep muted purple banner on Dynamic Maintenance & Goal Summary |

---

## 5. Core UI Primitives, Brand Mark & Interactive Controls

1. **`ObsidianLogo`** — Authoritative brand mark: monolith `'O'` obsidian ring (`#121212` / `#262626` faceted bezel) containing a segmented 4-color precision inner arc (`#5B9DF9` Calories, `#F5805B` Protein, `#F8D053` Fat, `#50B87F` Carbs). Deployed on `AuthGate`, Onboarding `LET'S GET STARTED`, Profile, and the SVG favicon.
2. **`ObsidianIcons`** — Hand-crafted **duotone SVG icon library** inside consistent matte dark rounded badges (`40×40px`, `rounded-xl bg-[#262626] border border-[#343434]`) with soft translucent fills (`fillOpacity="0.22"`) + crisp strokes strictly in MacroFactor's semantic palette (`#5B9DF9`, `#F5805B`, `#F8D053`, `#50B87F`, `#A882F6`).
3. **`TelemetryCard`** — Matte `#222222` rounded card (`16px` radius, subtle `1px solid #2E2E2E` border) with clean typography slots.
4. **`WeeklyNutritionMatrix`** — MacroFactor's signature 7-day (`M T W T F S S`) × 4-row vertical bar matrix (Calories `#5B9DF9`, Protein `#F5805B`, Fat `#F8D053`, Carbs `#50B87F`), crisp white rounded outline around the selected day column, right-aligned live numeric readouts (`2417 🔥 of 3197`), and centered white-pill `Consumed | Remaining` switcher.
5. **`MacroColumnsGrid`** — 7-day (`M–S`) stacked macro program blocks (sky-blue calorie pill atop proportional coral `P`, yellow `F`, and green `C` blocks) used on both `Strategy` and `"Your macro program is ready"`.
6. **`InteractiveTelemetryChart`** — Responsive SVG telemetry chart featuring MacroFactor's signature **hollow dark-centered circular nodes** (`fill="#1B1B1B"`), smooth curves, muted raw-scale background lines, right-aligned Y-axis labels, and touch/pointer scrubbing.
7. **`SegmentedControl`** — Dark `#282828` pill track with **pure white `#FFFFFF` active pill** (`#121212` bold text) for `Consumed | Remaining`, `Targets | Expenditure`, `Pounds | Kilograms`, `Feet and Inches | Centimeters`, and `1W | 1M | 3M | 6M | 1Y | All`.
8. **`HorizontalRulerDial` & `ScrollWheelPicker` (Zero `<input type="range">` Rule):**
   - **NEVER use native white `<input type="range">` bars anywhere in `src/`.**
   - **`HorizontalRulerDial`:** Direct pointer/touch hold-and-swipe tick ruler (`touch-action: none`, `setPointerCapture` / `releasePointerCapture`, `pointercancel`/unmount cleanup, momentum inertia, keyboard Arrow/PageUp/PageDown/Home/End nudging, centered green/purple/blue needle, and tiny `−/+` desktop nudge pills).
   - **`ScrollWheelPicker`:** Direct vertical hold-and-drag drum wheel (`touch-action: none`, pointer capture + cleanup, mouse wheel, keyboard Up/Down, and tap-to-step) used for **Height** and 3-column **Date of Birth** (`Month | Day | Year` with dynamic leap-year & month-length day clamping across ages `5–110`).
   - **Canonical Metric Storage:** Always persist `kg`, `cm`, `ml` internally and convert strictly at display/input boundaries (`lbs`, `ft/in`, `fl oz`) so toggling Imperial ↔ Metric causes zero rounding drift.
9. **`BottomSheetModal`** — Native slide-up sheet anchored to the 430px mobile frame with drag handle, backdrop blur, and safe-area padding.

---

## 6. Mobile-First Navigation Shell & Persistent Quick-Log Bar

### Persistent Bottom Search Bar & Roaming Pixel Buddy (Pinned directly above Bottom Nav on primary tabs)
- **Quick Search Pill:** Full-width rounded pill (`#2A2A2A`) containing `🔍 Search for a food` + right-aligned Barcode icon (`[|||]`). Tapping opens the MacroFactor Food Logger sheet directly to Search or Barcode Scan.
- **Roaming Pixel Buddy (`BuddyRoamer`):** Your chosen 16×16 code-drawn pixel partner (`Byte`, `Mochi`, `Sprout`, `Nova`, or `Pip`) strolls gently along the dock ledge without blocking content. Tapping the buddy anywhere opens the personalized **Pixel Buddy Chat** (`BuddyChatScreen`) — there are zero separate `Ask Coach`, `AI Coach`, or `Coach Bot` buttons cluttering screens.

### 5-Slot Bottom Navigation Bar (`#121212`, `1px solid #262626` top border)
1. **`Dashboard`** (4-square grid icon) — Weekly Nutrition Matrix, Swipeable Fitness & Micronutrient Pulse pages, Energy Balance (`Targets vs. Expenditure`), Post-Workout Fueling Status, Insights & Analytics mini-cards (`Expenditure`, `Weight Trend`, `Training`, `84 Micronutrients`) with `See All`.
2. **`Food Log`** (Apple icon) — MacroFactor hourly/meal timeline, Favorites & Multi-Select Copy/Move, Quick-Edit Day Estimate, Create Custom Food builder, and 84-Micronutrient DRI Telemetry.
3. **`+` (Center Pure-White Circle, `48×48px`)** — Opens the Quick Capture Dock dynamically filtered by `userDoc.shortcutsConfig`.
4. **`Fitness`** (Dumbbell icon) — Active Workout Logger, Gym Profiles, 126+ Exercise Library, Readiness Gauge Card, MEV/MAV/MRV Volume Landmarks, and Cardio/NEAT.
5. **`Strategy`** (3-circle triangle icon with sky-blue `!` notification badge when a check-in is ready) — Giant pure-white `CHECK IN` circle (`it's time`), Coached/Collaborative/Manual 7-day stacked macro columns, and direct drag-ruler Macro Adjusters in Collaborative & Manual modes.

*(Top-right circular Profile avatar on `Dashboard` opens **Profile & Preferences**; tapping `See All` or any Insights card opens full **Weight Trend / Analytics** with MacroFactor's `< Back` top header; tapping your roaming **Pixel Buddy** opens personalized Buddy Chat.)*

---

## 7. Screen-by-Screen Visual Blueprint

- **`DASHBOARD`:** Wide `Unbounded` title + top-right Profile avatar → 7-day Weekly Nutrition Matrix + `Consumed | Remaining` toggle + `Close Gaps` pill + carousel dots → `DailyBriefingCard` (4-channel visual macro bar strip + concise insight & focus bar) → `BodyHealthScoreCard` (SVG radial 0–100 score ring + 5 visual pillar bars) → Post-Workout Fueling Status card (when a lift is logged today) → `Energy Balance` (`Targets | Expenditure`) interactive 14-day chart → `Insights & Analytics` (`See All`) 2-column mini-cards (`Expenditure` coral line, `Weight Trend` purple line) → Unified Chronological Activity Feed.
- **`FOOD LOG`:** Wide `Unbounded` title + `Food Log | 84 Micros` white-pill toggle + `Gaps` pill (opens `GapCloserModal`, Nutrition key) + macro progress strip → hourly grouped meal timeline with multi-select copy/move + Quick-Edit Day Estimate + complete 5-category 84-Micronutrient accordion (`14 + 16 + 19 + 23 + 12 = 84`) + `MicronutrientCoachCard` (visual 7-day DRI bar + priority gap DRI progress rows).
- **`FOOD LOGGER SHEET`:** Floating top pill bar (`×`, `7 PM`, circular-border `635 / 2310` kcal pill) → underlined tabs (`Scan | Search | AI | Quick Add | Recipes | Custom`) → `Favorites` icon strip → `Latest / Search Results` list with circular `+` buttons → bottom pinned search bar + white **`Log Foods`** button.
- **`STRATEGY`:** Wide `Unbounded` title + `⋮` circle → centered `184×184px` pure-white **`CHECK IN`** circle (`it's time`) opening `WeeklyCheckInModal` with live `Executive Brief` (Intelligence key) → `In Progress` dark `#222222` card with 7-day stacked blue/coral/yellow/green macro columns → Program Mode switcher (`Coached | Collaborative | Manual`) + direct hold-and-swipe macro drag rulers with physiological calorie-floor guardrails → `Split & Program Architect` card opening `SplitArchitectModal`.
- **`FITNESS`:** Full-bleed `#1B1B1B` header stage (`FITNESS` + `Split` & `Cardio` pills + Active Gym Profile pill strip) over `#121212` lower stage → Scheduled Split Launcher / Active Workout Logger (RIR/RPE, set tags, Rest Timer, Plate Calculator, Smart Warm-ups, Gold PR Badges) → `ReadinessCoachCard` (horizontal 0–100 readiness gauge bar + 1-tap `Apply Deload Week`) → Weekly MEV/MAV/MRV Volume Landmarks.
- **`PIXEL BUDDY CHAT` (`BuddyChatScreen`):** Flat two-tone `#1B1B1B` upper stage (buddy name in wide `Unbounded` + `Roam / Docked` & `5 Avatars` toggles + interactive pixel showcase card with 4-channel macro progress strip & 5-avatar switcher) over `#121212` lower chat stage → natural English replies powered by the Coach/Chat channel (`VITE_GEMINI_CHAT_API_KEY`) with full live read/write plan control (`Applied Live` diff cards + 1-tap `Undo`), selective inline visual telemetry cards only when checking quantitative summaries, and 1-tap white `Go to ...` navigation pills.
- **`AUTHENTICATION` (`AuthGate`):** Clean two-tone `#1B1B1B` hero stage (`<ObsidianLogo size={56} />`, `OBSIDIAN` wide `Unbounded` heading, crisp 1-line subtitle, 4-color MacroFactor channel strip, white-pill `Create Account | Sign In` switcher) over `#121212` lower stage with `#222222` matte Firebase Auth card (pure-white `Continue with Google` CTA and Email/Password form with Forgot Password — zero decorative cloud/status banners).
- **`PROFILE`:** `#1B1B1B` upper identity stage (`PROFILE` wide `Unbounded` header + circular `#2B2B2B` Back/Sign-Out buttons, Avatar, Name, Biometrics, `Goals | Prefs | Training | Data` white-pill `SegmentedControl`) over `#121212` lower stage with `#222222` editable cards for Goals, Macros, Check-In Day, Dietary Guardrails & Allergies, Pinned Micronutrients, Pixel Buddy Avatar Picker, Training Splits, Gym Profiles, Quick-Capture Shortcuts, Measurements & Photos, Re-Run Setup, JSON Export, and Sign Out.
- **`WEIGHT TREND` (`Analytics`):** Circular `#2B2B2B` Back & Info buttons + `WEIGHT TREND` wide `Unbounded` header → `Average` & `Difference` hero metrics → purple hollow-node Trend Weight curve over raw Scale Weight line → `1W | 1M | 3M | 6M | 1Y | All` white-pill range bar → `#222222` Legend card → `TrendForecastCard` (2-column Goal ETA + Plateau Risk meter) → `BodyHealthScoreCard` → `DailyBriefingCard` → Expenditure vs. Volume, Epley e1RM Strength Curves, and 84-Micronutrient DRI Coverage.

---

## 8. 3-Stage Onboarding Questionnaire Pattern (`Basics → Goal → Program`)

Every onboarding screen shares MacroFactor's iconic minimalist dark architecture:
- **Top Header:** `<` back chevron, centered stage title (`Basics` / `Set New Goal` / `Set New Program`), and a crisp `3px` pure-white progress bar on `#3E3E3E` track spanning the full width.
- **Stage Transition Interstitials (`LET'S GET STARTED`):** `<ObsidianLogo size={48} />` above the wide `Unbounded` display title, subtitle `"Your personalized program awaits"`, vertical 3-step numbered timeline (`1 Basics`, `2 Goal`, `3 Program`) with white checkmark circles for completed stages, and full-width white bottom CTA (`Go to Basics` / `Go to Goal` / `Go to Program`).
- **Radio Option Cards:** Full-width `#1B1B1B` (idle) / `#222222` (selected) rounded (`14px`) cards with `1.5px solid #444444` border (`2px solid #FFFFFF` when selected), left `40×40px` duotone MacroFactor SVG badge (`ObsidianIcons`), crisp `15.5px font-semibold` title + `13px text-[#A8A8A8]` subtitle, and right circular radio indicator (`○` unselected / solid white `◉` with dark center dot selected).
- **Specialized Controls:** 3-column drag `ScrollWheelPicker` for DOB (ages `5–110`, exact leap-year clamping), vertical drag `ScrollWheelPicker` for Height (`Feet and Inches | Centimeters`, canonical `cm`), direct hold-and-swipe `HorizontalRulerDial` for Weight, Goal Weight, Fat-Loss/Gain Pace, Lifting Days, Session Duration, Cardio Minutes, and Hydration (canonical `kg`/`ml`, zero white range bars), 3×3 visual Body Fat torso assessment grid (`#222222` matte cards), `#163360` navy info callouts, `#33274D` dynamic maintenance banners, and the final **"Your macro program is ready"** 7-day stacked column breakdown + numbered `"How was your program designed?"` timeline.

---

## 9. Gemini AI Architecture & Dynamic Add-Ons

All AI surfaces follow the exact same MacroFactor `#222222` matte card, `#2B2B2B` tactile pill, `#1B1B1B` recessed sub-surface, and pure-white `.mf-btn-white` CTA system with isolated Gemini API quotas and zero visible model names or `Coach Bot` labels in the UI:
1. **Chat / Coach Channel (`VITE_GEMINI_CHAT_API_KEY`):** Powers **Obsidian Pixel Buddy** (`BuddyRoamer` + `BuddyChatScreen` — 5 hand-coded 16×16 pixel partners tinted in MacroFactor's semantic channel colors that roam cleanly along the bottom dock ledge and open a natural English buddy chat with full live read/write plan control, `Applied Live` diff cards with 1-tap `Undo`, selective inline telemetry cards, and 1-tap in-app navigation).
2. **Nutrition Channel (`VITE_GEMINI_NUTRITION_API_KEY`):** Natural-language food parsing, AI meal photo & nutrition-label OCR (`FoodLoggerSheet`), recipe ingredient parsing (`RecipeBuilderModal`), and `GapCloserModal` (one-tap macro + micronutrient gap-closing meal combos).
3. **Intelligence Channel (`VITE_GEMINI_INTELLIGENCE_API_KEY`):** `DailyBriefingCard` (visual macro strip + daily digest), `WeeklyCheckInModal` (`Executive Brief` layered on deterministic TDEE math), `SplitArchitectModal` (equipment-filtered custom training split builder using `HorizontalRulerDial`), `ReadinessCoachCard` (horizontal 0–100 readiness gauge + 1-tap Deload Week), `BodyHealthScoreCard` (SVG radial score ring + 5 pillar bars), `MicronutrientCoachCard` (DRI coverage bars + 1-line food fixes), and `TrendForecastCard` (2-column ETA + plateau risk meter).

---

## 10. Visual-First Telemetry & Anti-Clutter Standards

Every screen, card, modal, and Pixel Buddy chat bubble MUST obey these visual-clarity standards while preserving 100% of the typography and color palette in Sections 2–4:

1. **Visual Data Over Prose Walls (Selective Visuals in Buddy Chat):**
   - Whenever telemetry cards describe quantitative nutrition, fitness, micronutrient, or trend data, render a **visual representation** first — horizontal progress bars, SVG radial rings, 0–100 gauges, 2-column metric tiles, or sparklines — instead of multi-sentence explanatory paragraphs.
   - Inside **Pixel Buddy Chat (`BuddyChatScreen`)**, talk naturally and helpfully in plain English; attach an inline `#1B1B1B` visual telemetry card (macro progress bars, 84-micro DRI bar, weekly hard-sets bar, or trend/TDEE readout) **selectively** when the user explicitly asks to see or check quantitative summaries — not on greetings, casual coaching Q&A, meal brainstorming, or plan-edit confirmations.
2. **Zero Decorative Status Pills & Cloud/Sync Clutter:**
   - Never add tiny rounded status badges such as `"Cloud Synced"`, `"Private Cloud Sync"`, `"Offline Cached"`, `"LIVE"`, `"Live Partner"`, `"Offline Mode"`, `"Connected"`, or multi-item dot-tag eyebrows (`"Nutrition • Strength • 84 Micros"`). Syncing and AI routing happen silently in the background.
   - Avoid redundant uppercase micro-eyebrows directly above card headlines when the duotone icon and headline already communicate the card's purpose cleanly.
3. **Readable Typography Minimums (Zero Cramped Micro-Text):**
   - Body copy and insight text should sit at **`13.5px–14px`** (`leading-relaxed`) with card headlines at **`15.5px–16px`** so every card is effortless to scan on mobile.
   - Telemetry labels, bar labels, and pill buttons should sit at **`12px–13px`** — eliminate cramped `9px–10.5px` micro-text wherever possible.
4. **Strict Aesthetic Lock (Never Drift From `docs/design.md`):**
   - Decluttering and visual upgrades MUST strictly keep `'Unbounded'`, `'Inter'`, and `'JetBrains Mono'`, matte charcoal surfaces (`#1B1B1B` / `#121212` / `#222222` / `#2B2B2B`), pure-white primary CTAs, adherence-neutral coaching (zero red shame states), and MacroFactor's 5 semantic data colors (`#5B9DF9`, `#F5805B`, `#F8D053`, `#50B87F`, `#A882F6`).



