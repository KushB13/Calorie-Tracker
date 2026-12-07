# Obsidian OS — "Obsidian & Telemetry" Design System & UI Architecture

> Comprehensive frontend design system, visual telemetry language, adherence-neutral coaching UX, primitive component contract, and cross-screen layout specification for **Obsidian OS**.

---

## Table of Contents
1. [Design Philosophy: Adherence-Neutral Telemetry](#1-design-philosophy-adherence-neutral-telemetry)
2. [Surface Elevation & Border Tokens](#2-surface-elevation--border-tokens)
3. [Typography & Tabular Telemetry Rules](#3-typography--tabular-telemetry-rules)
4. [Semantic Color System](#4-semantic-color-system)
5. [Reusable Primitive UI Components](#5-reusable-primitive-ui-components)
6. [Three-Pillar Navigation & Responsive Layout Architecture](#6-three-pillar-navigation--responsive-layout-architecture)
7. [Screen-by-Screen Visual Blueprint](#7-screen-by-screen-visual-blueprint)
8. [Motion, Micro-Interactions & Accessibility](#8-motion-micro-interactions--accessibility)

---

## 1. Design Philosophy: Adherence-Neutral Telemetry

Obsidian OS models MacroFactor's **Obsidian & Telemetry** visual craft and **adherence-neutral coaching philosophy**:

- **Zero Guilt, Zero Red Shame States:** Never display red warning badges, penalty alerts, broken-streak counters, or punitive copy when calories/macros exceed 100% or a day/workout is missed.
- **Calm Overflow Telemetry:** When caloric or macro intake passes 100% of target, overflow bar/ring segments transition cleanly into muted slate-cyan (`#334155` / `#475569`) accompanied by neutral `+kcal` or `+g` telemetry labels.
- **Low-Glare OLED Contrast:** Deep obsidian surfaces (`#050507`) paired with matte charcoal cards (`#0E1014`) prevent pure-white halation while keeping telemetry readouts crisp under gym or late-night lighting.
- **Precision Over Ornamentation:** Every pixel communicates state—tabular numbers never jitter, 1px hairline borders define hierarchy cleanly, and subtle top-edge highlights (`inset 0 1px 0 rgba(255, 255, 255, 0.04)`) provide depth without muddy drop shadows.

---

## 2. Surface Elevation & Border Tokens

Defined canonically in `src/styles/tokens.css`:

| Token | Value | Usage |
|---|---|---|
| `--bg-canvas` | `#050507` | Root OLED obsidian canvas |
| `--bg-surface-1` | `#0E1014` | Primary elevated matte charcoal card surface |
| `--bg-surface-2` | `#161920` | Nested interactive containers, input wells, segmented tracks |
| `--bg-surface-3` | `#1F232D` | Hover/active states, pressed rows, active pills |
| `--bg-glass` | `rgba(14, 16, 20, 0.82)` | Sticky headers, mobile bottom tab bar, floating action dock (`backdrop-filter: blur(18px) saturate(160%)`) |
| `--border-hairline` | `rgba(255, 255, 255, 0.07)` | Crisp 1px structural card borders & row dividers |
| `--border-focus` | `rgba(0, 210, 255, 0.45)` | Subtle electric-cyan focus ring on active inputs |
| `--card-highlight` | `inset 0 1px 0 rgba(255, 255, 255, 0.04)` | Inner top-edge bevel highlight on `TelemetryCard` |

---

## 3. Typography & Tabular Telemetry Rules

- **Primary UI Font Stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, sans-serif`
- **Telemetry / Monospace Stack:** `'JetBrains Mono', 'SF Mono', ui-monospace, SFMono-Regular, monospace`
- **Mandatory Tabular Numerals:** Every calorie count, macro gram, scale weight, EMA trend weight, set/rep readout, rest timer countdown, and micronutrient percentage MUST apply:
  ```css
  font-variant-numeric: tabular-nums lining-nums;
  ```
  so live scrubbing, timer ticks, and stepper edits never cause horizontal jitter.

### Type Scale

| Role | Size | Weight | Tracking | Color |
|---|---|---|---|---|
| **Hero Metric** | `32px–36px` | `700` | `-0.03em` | `#F9FAFB` |
| **Section Heading** | `20px–22px` | `600` | `-0.02em` | `#F3F4F6` |
| **Card Title** | `15px` | `600` | `-0.01em` | `#F3F4F6` |
| **Food / Exercise Row Title** | `14px` | `500` | `0` | `#E5E7EB` |
| **Subtext / Secondary** | `12px` | `400` | `0` | `#8E95A2` |
| **Micro Telemetry Label** | `11px` | `600` | `+0.06em` (uppercase) | `#6B7280` |

---

## 4. Semantic Color System

### Nutrition Channels
| Semantic Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Calories / Energy** | `#00D2FF` | `--color-calories` | Primary energy ring, central `+` glow, focus accents |
| **Protein** | `#10B981` | `--color-protein` | Protein rings/bars, muscle recovery fueling pills |
| **Carbohydrates** | `#F59E0B` | `--color-carbs` | Carb rings/bars, peri-workout fueling badges |
| **Dietary Fat** | `#F43F5E` | `--color-fat` | Fat rings/bars, lipid telemetry |

### Fitness & Telemetry Channels
| Semantic Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Strength / Hypertrophy Volume** | `#818CF8` | `--color-strength` | Hard sets, volume bars, lifting session badges |
| **Expenditure / EMA Trend** | `#A78BFA` | `--color-expenditure` | Adaptive TDEE curve, EMA weight trend line |
| **Cardio / Steps / NEAT** | `#14B8A6` | `--color-cardio` | Daily step ring, cardio MET sessions |
| **Personal Records (PR)** | `#FBBF24` | `--color-pr` | Gold e1RM, Volume PR, and Rep PR badges |

### Adherence-Neutral Overflow Palette
| State | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Overflow Segment Primary** | `#334155` | `--color-overflow-bg` | Over-target bar/ring segment fill |
| **Overflow Segment Accent** | `#475569` | `--color-overflow-accent` | Secondary overflow stroke & pill border |
| **Neutral Telemetry Text** | `#94A3B8` | `--color-overflow-text` | `+kcal` / `+g` neutral delta badges |

---

## 5. Reusable Primitive UI Components

All feature screens are composed from 6 core primitives in `src/components/ui/`:

1. **`TelemetryCard`** (`src/components/ui/TelemetryCard.tsx`)
   - Matte `#0E1014` background, `16px` border radius, `1px solid rgba(255,255,255,0.07)`, inner top-edge highlight `inset 0 1px 0 rgba(255,255,255,0.04)`.
   - Optional header slot (micro telemetry label + title + right action pill) and interactive hover elevation (`#161920`).
2. **`MacroRing` & `SegmentedProgressBar`** (`src/components/ui/MacroRing.tsx`, `src/components/ui/SegmentedProgressBar.tsx`)
   - Smooth animated SVG circular rings (`stroke-linecap="round"`) with centered tabular value + remaining/neutral overflow readout.
   - Multi-segment horizontal bars that smoothly clamp base fill at 100% and render any surplus in calm slate-cyan (`#334155` / `#475569`) with `+kcal` / `+g` text.
3. **`InteractiveTelemetryChart`** (`src/components/ui/InteractiveTelemetryChart.tsx`)
   - Custom responsive SVG line & bar chart supporting cubic-bezier smoothed trend curves, raw scatter dots, shaded confidence bands, secondary reference dashed lines, and pointer/touch scrubbing with a vertical crosshair and live floating readout pill.
4. **`SegmentedControl`** (`src/components/ui/SegmentedControl.tsx`)
   - `#161920` dark pill track with `#252A34` active thumb and crisp transitions for `Targets vs. Expenditure`, `30D / 90D / All`, `Daily vs. 7-Day Avg`, and `Imperial vs. Metric`.
5. **`BottomSheetModal`** (`src/components/ui/BottomSheetModal.tsx`)
   - Spring-animated slide-up drawer on mobile (`< 768px`) with top drag handle, backdrop blur, and `env(safe-area-inset-bottom)` padding; centered obsidian modal on desktop (`>= 768px`).
6. **`NumericKeypadStepper`** (`src/components/ui/NumericKeypadStepper.tsx`)
   - Tactile `- / +` stepper buttons paired with direct numeric input (`inputMode="decimal"`) and `tabular-nums` alignment for weights, reps, servings, RIR, and macros.

---

## 6. Three-Pillar Navigation & Responsive Layout Architecture

Obsidian OS unifies **Nutrition** and **Fitness & Strength** through a **Central Command Hub**:

### Navigation Destinations
1. **`Hub`** — Cross-domain daily command cockpit
2. **`Nutrition`** — Food log timeline, multi-modal scanners, adaptive TDEE & Weekly Check-In, 84-Micronutrient DRI telemetry
3. **`Fitness`** — Solo & Coach Bot workout logger, Gym Profiles, 120+ Exercise Library, PRs, MEV/MAV/MRV volume, Cardio/NEAT
4. **`Analytics`** — Longitudinal interactive scrub charts (`30D / 90D / All`)
5. **`Profile & Lab`** — Firebase account & sync status, Onboarding re-run, Program Mode, Gym Profiles, Shortcuts, Progress Photos & Measurements, JSON Export, Demo Seeder

### Breakpoints & Shell Behavior
- **Mobile (`390×844` baseline, `< 1024px`):**
  - Sticky frosted-glass **Top Telemetry Strip** (date picker + sync pill).
  - Fixed frosted-glass **Bottom Tab Bar** with 5 tabs + elevated central glowing cyan `+` Quick-Action Dock trigger.
  - Cards stack vertically in a single fluid column with `16px` horizontal gutters and zero horizontal overflow.
- **Desktop (`1440×900` baseline, `>= 1024px`):**
  - **Collapsible Left Rail** (`240px` expanded / `76px` collapsed) with brand mark, 5 primary nav items, prominent cyan `+ Quick Log` button, and sync status badge.
  - Multi-column responsive telemetry grids (Dual-Wing Pulse Cards side-by-side, 2-column Analytics grid, split Workout + Coach Bot workspace).

---

## 7. Screen-by-Screen Visual Blueprint

### AuthGate (Unauthenticated Landing)
- Centered Obsidian telemetry card over a subtle radial cyan/violet ambient mesh on `#050507`.
- Clear CTA hierarchy: **Continue with Google**, **Email Sign-In / Create Account**, and **Try Demo Sandbox** (instant 14-day pre-seeded lacto-vegetarian experience with zero API keys).

### Dynamic Onboarding Wizard (30+ Branching DAG)
- Sticky top progress bar (`Step X of ~Y` recalculated dynamically as branches open/prune) + **Context Pill** explaining how previous answers shaped the current step.
- Visual Body Fat % cards (SVG silhouette/telemetry bands + `"I don't know"` fallback).
- Concludes with the interactive **Unified Nutrition & Strength Blueprint** card displaying calculated BMR formula, adaptive TDEE, calorie cycling split, macro targets, safety floor status, and weekly training split.

### Central Command Hub (`Hub`)
- **Top Telemetry Strip:** Today's Metabolic Mode badge (e.g., `Training Day • Upper Body A • +150 kcal Cycling`), Firebase cloud-sync status pill (`Synced` / `Offline Cached` / `Demo Local`), and interactive 7-day horizontal local-date strip with nutrition & workout completion dots.
- **Dual-Wing Daily Pulse Cards:** Side-by-side on desktop, stacked on mobile:
  - *Nutrition Pulse Card:* `MacroRing` for calories remaining/overflow, segmented Protein / Carbs / Fat bars, and top priority micronutrient pills.
  - *Fitness & Movement Pulse Card:* Today's scheduled workout card with one-tap `"Start Workout"` CTA, daily steps & cardio ring, and weekly hard-sets completion meter.
- **Cross-Domain Synthesis Strip:** Interactive **Energy Balance** widget (`Targets` vs. `Expenditure` 30-day toggle), **EMA Trend Weight** vs. raw scale weight sparkline, and **Post-Workout Fueling Status** banner when lifting is logged.
- **Unified Chronological Activity Feed:** Interleaved meals, quick-adds, strength workouts, cardio sessions, and weigh-ins with tap-to-inspect details.

### Nutrition Wing (`Nutrition`)
- Sticky daily macro summary bar + Program Mode pill (`Coached` / `Collaborative` / `Manual`) + `"Weekly Check-In"` trigger pill.
- Sub-view `SegmentedControl`: **Food Log** | **84 Micronutrients** | **TDEE & Strategy**.
- **Food Log:** Hourly/meal-grouped timeline, multi-select toolbar (Copy / Move to another date), Quick-Add Macros, Quick-Edit Day Estimate, and slide-up **Food Logger Sheet** (USDA Search, Live Barcode Scanner, AI Text/Photo/Label Scanner, Recipe Builder/Importer + Explode Recipe).
- **84 Micronutrients:** `Daily` vs `7-Day Avg` toggle + 5 collapsible category accordions (`Vitamins (14)`, `Minerals (16)`, `Amino Acids (19)`, `Fatty Acids & Lipids (23)`, `Carbs, Fibers & Bioactives (12)`), personalized DRI progress bars, UL markers, and expandable `"Top Food Contributors Today"`.

### Fitness & Strength Wing (`Fitness`)
- Header with active **Gym Profile** selector (`Commercial Gym`, `Home Garage`, `Travel / Bodyweight`), `"Start Workout"` / `"Coach Bot"` triggers, and Cardio/Steps logger.
- **Active Workout Logger:** Sticky live session timer + automatic rest timer bar, exercise cards with `Set | Prev Best | Weight | Reps | RIR/RPE | Tag | Done` columns, set-type tags (`Warmup`, `Working`, `Drop`, `Superset`, `Myoreps`, `Partial`), one-tap Plate Calculator, smart warm-up auto-fill, one-tap Exercise Swap, and animated gold **PR Badges** (e1RM, Volume PR, Rep PR).
- **Workout Coach Bot Drawer:** Slide-over drawer (side panel on desktop, bottom sheet on mobile) providing progressive overload suggestions, routine generation, gear/joint swap recommendations, and recovery/volume explanations.
- **Muscle Group Volume Card:** Weekly hard working sets per muscle group plotted against MEV / MAV / MRV zone bands.

### Analytics Wing (`Analytics`)
- Global `SegmentedControl` for `30D | 90D | All` + summary KPI strip (Average Calories, Average Protein, Avg Expenditure, Total Volume).
- Four interactive `InteractiveTelemetryChart` cards:
  1. Scale Weight vs. EMA Trend Weight
  2. Adaptive Expenditure (TDEE) vs. Training Volume
  3. Strength e1RM Progression Curves (selectable lift)
  4. 84-Micronutrient DRI Coverage Score

### Profile & Lab (`Profile & Lab`)
- Account & Firebase Cloud Sync status card, Program Mode switcher, Unit System toggle (`Imperial` / `Metric`), Gym Profiles editor, Customizable Shortcuts Toolbar toggles, Cycle Tracking toggle, Progress Photos & Body Measurements log, Custom Foods/Exercises manager, `"Seed 14-Day Telemetry Demo"` button, Onboarding re-run, and full JSON Export.

---

## 8. Motion, Micro-Interactions & Accessibility

- **Transitions:** Crisp `150ms–220ms cubic-bezier(0.22, 1, 0.36, 1)` for panels, segmented thumbs, and progress fills; `280ms` spring feel for `BottomSheetModal`.
- **Touch Targets:** Minimum `44×44px` hit areas on all mobile navigation icons, stepper buttons, and set-completion checkboxes.
- **Keyboard & Focus:** Every interactive control displays `--border-focus` (`rgba(0, 210, 255, 0.45)`) on `:focus-visible`; modals trap/restore focus cleanly and close on `Escape`.
- **Contrast:** Primary text `#F3F4F6` on `#0E1014` achieves > 16:1 WCAG AAA contrast; secondary text `#8E95A2` maintains > 6.2:1 AA+ contrast.
