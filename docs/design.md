# Obsidian OS — MacroFactor Mobile-First Design System (`docs/design.md`)

> Authoritative mobile-first visual design system, surface elevation tokens, strict 3-font typography hierarchy, anti-squint legibility floors, subtle physics-driven micro-interactions, component library, analytics & workout patterns, onboarding questionnaire architecture, and screen layouts modeled directly on MacroFactor Nutrition & MacroFactor Workouts. Designed primarily as a native-feeling mobile app and rendered in the exact same mobile-first frame on web.
>
> **Scope boundary:** This document stays focused **purely on UI/UX and styling**. For product requirements and out-of-scope rules see [`docs/PRD.md`](PRD.md); for folder structure, tech stack, Firestore schema, and APIs see [`docs/ARCHITECTURE.md`](ARCHITECTURE.md); for phased priorities and active sprint tasks see [`docs/ROADMAP.md`](ROADMAP.md).

---

## Table of Contents
1. [Core Philosophy, Subtraction Rule & Mobile-First Presentation](#1-core-philosophy-subtraction-rule--mobile-first-presentation)
2. [Surface Elevation, Canvas & Border Tokens](#2-surface-elevation-canvas--border-tokens)
3. [Strict 3-Font Typography & Anti-Squint Hierarchy](#3-strict-3-font-typography--anti-squint-hierarchy)
4. [Exact MacroFactor Semantic Color System](#4-exact-macrofactor-semantic-color-system)
5. [Subtle Motion, Physics & Micro-Interaction System](#5-subtle-motion-physics--micro-interaction-system)
6. [Core UI Primitives, Controls & Brand Mark](#6-core-ui-primitives-controls--brand-mark)
7. [Mobile-First Navigation Shell & Persistent Quick-Log Bar](#7-mobile-first-navigation-shell--persistent-quick-log-bar)
8. [Screen-by-Screen Visual Blueprint](#8-screen-by-screen-visual-blueprint)
9. [3-Stage Onboarding Questionnaire Pattern (`Basics → Goal → Program`)](#9-3-stage-onboarding-questionnaire-pattern-basics--goal--program)
10. [Gemini AI Architecture & Dynamic Add-Ons](#10-gemini-ai-architecture--dynamic-add-ons)
11. [Visual-First Telemetry & Zero-Clutter Standards](#11-visual-first-telemetry--zero-clutter-standards)

---

## 1. Core Philosophy, Subtraction Rule & Mobile-First Presentation

- **Mobile-First Everywhere:** Built primarily as a native-feeling mobile app (`390×844` baseline). On wider web viewports (`>= 520px`), the app renders inside a crisp centered mobile-app viewport (`max-w-[430px]`, `min-h-dvh`, `border-x border-[#262626]`, deep ambient shadow on `#0A0A0A` outer canvas) so web and mobile behave **identically**.
- **Pure Monochrome Chrome + High-Contrast Data Channels:** All navigation chrome, settings icons, active toggles, selected card borders, primary CTAs, segmented active thumbs, checkboxes, and the central `+` button are **pure white `#FFFFFF`** (or crisp neutral grays) against matte neutral dark charcoal (`#181818` / `#1B1B1B`). Color is reserved strictly for nutritional, metabolic, and workout intensity data channels so charts and numbers pop with zero visual noise.
- **Ruthless Subtraction (Remove or Never Add):** Every element on screen must earn its pixels. If a label, badge, pill, eyebrow, card, or control is **redundant, non-functional, purely decorative, distracting, visually awkward, or blocks underlying content**, **remove it immediately** if present and **never add it** when building new screens. Clean negative space always beats filler UI.
- **Zero-Squint Legibility:** Nothing in the application may be rendered so small that a user has to squint to read it, and no text or icon may be squeezed into a cramped mini-pill. Every interactive control and label uses generous padding, clear contrast, and strict minimum font sizes (Section 3).
- **Adherence-Neutral Nutrition Coaching:** Exceeding calorie or macro targets (e.g., `94 F of 58`) extends the bar cleanly **above the horizontal white target tick mark** (or fills the horizontal bar cleanly to 100%) with neutral numeric readouts—never red shame colors, penalty banners, or guilt copy. *(Note: Crimson `#EF4444` is used strictly in Workouts for `0–1 RIR` proximity-to-failure badges, never for dietary adherence.)*

---

## 2. Surface Elevation, Canvas & Border Tokens

Defined canonically in `src/styles/tokens.css`:

| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-outer-web` | `#0A0A0A` | Outer desktop web backdrop flanking the 430px mobile app frame |
| `--bg-deep` | `#121212` | Lower dashboard sections (`Habits`, `Insights & Analytics`, `In Progress`), bottom nav bar, dark inner wells |
| `--bg-canvas` | `#181818` | Primary matte neutral dark charcoal screen canvas (upper Dashboard stage, Food Log, Strategy header, Workout logger) |
| `--bg-canvas-alt` | `#1B1B1B` | Onboarding screens, hollow chart node centers, modal base canvas |
| `--bg-surface-1` | `#222222` | Elevated matte cards (`Habits`, `Insights & Analytics`, `Collaborative Program`, `Food Item` rows, `Feature Settings` list) |
| `--bg-surface-2` | `#2B2B2B` | Nested tactile pills (`Check In Early`, `Info`, `Warm Up`), search bar well, bar troughs, `Lb`/`Reps` input boxes, segmented tracks |
| `--bg-surface-3` | `#343434` | Hover/pressed interactive row states & circular arrow buttons (`↓` / `↑`) |
| `--bg-glass` | `rgba(18, 18, 18, 0.92)` | Sticky top headers & bottom dock (`backdrop-filter: blur(18px)`) |
| `--border-hairline` | `#2A2A2A` | Crisp 1px inset list dividers, horizontal chart gridlines (dashed), vertical timeline rail |
| `--border-card` | `#444444` | Unselected onboarding radio option card outline (`1.5px`) & unselected weekday rings |
| `--border-selected` | `#FFFFFF` | Active radio card outline (`2px solid #FFFFFF`), selected `Theme` preview card, active exercise underline (`2px`), selected day column frame (`1.5px`) |
| `--cta-bg` | `#FFFFFF` | Primary buttons (`Next`, `Done`, `Log Foods`, central `+`, `CHECK IN` ready circle, active `Consumed` pill, checked set checkbox) |
| `--cta-text` | `#121212` | High-contrast ink on pure-white CTAs, active segmented pills, and stacked macro program blocks |
| `--cta-disabled-bg` | `#2A2A2A` | Disabled primary buttons before a selection is made (`#6E6E6E` text) |
| `--text-primary` | `#FFFFFF` | Primary headings, active metrics, active workout set row |
| `--text-secondary` | `#B0B0B0` | Subtitles, date ranges, `of 2643` secondary targets, axis labels (high contrast on `#181818`/`#222222`) |
| `--text-muted` | `#7A7A7A` | Completed/dimmed workout set rows, empty calendar dates, inactive nav icons |

> **Canonical `#181818` vs `#1B1B1B` rule:** `--bg-canvas` (`#181818`) is the single canonical upper hero canvas for primary screens (`DASHBOARD`, `FOOD LOG`, `STRATEGY`, `FITNESS` / Active Workout Logger, `PIXEL BUDDY CHAT`, and `AUTHENTICATION`). `--bg-canvas-alt` (`#1B1B1B`) is reserved strictly for onboarding screens, hollow chart node centers, modal/bottom-sheet base canvases, and recessed inner card wells—do not substitute `#1B1B1B` for main upper hero stages. (Aligned across components in [PR #50](https://github.com/KushB13/Calorie-Tracker/pull/50).)

---

## 3. Strict 3-Font Typography & Anti-Squint Hierarchy

### Hard 3-Font Lock (Zero Other Fonts Permitted)
The application uses **exclusively these three font families**—never load or fall back to decorative, serif, script, or mismatched third-party fonts:
1. **`Unbounded`** (`'Unbounded', 'Inter', system-ui, sans-serif`) — Wide extended geometric uppercase display font (`600`, `0.02em` tracking) used across all screen headers (`DASHBOARD`, `FOOD LOG`, `FITNESS`, `STRATEGY`, `MORE`, `PROFILE`, `EXPENDITURE`, `NUTRITION`, `WEIGHT TREND`, `CUSTOMIZE DASHBOARD`, Pixel Buddy chat headers, `OBSIDIAN`, `LET'S GET STARTED`, and `CHECK IN`).
2. **`Inter`** (`'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif`) — Primary UI font for section headings, card titles, buttons, pills, and body copy.
3. **`JetBrains Mono`** (`'JetBrains Mono', 'SF Mono', ui-monospace, monospace`) — Monospace telemetry font for live workout timers (`0:12:38`), rest countdowns (`1:55`), and tabular deltas.

### Anti-Squint Typography & Sizing Floors
- **Absolute Minimum Font Size (`12px` Floor):** **No text anywhere in the app may be smaller than `12px`** (ban all `9px`, `10px`, `10.5px`, `11px`, and `text-[9px]` / `text-[10px]` / `text-[11px]` classes). If a label cannot fit cleanly at `12px+`, remove the label or redesign the layout.
- **No Cramped Pills:** Action pills and filter chips must have a minimum height of **`36px`**, horizontal padding of **`14px`**, and **`12.5px–13px` font-medium** text. Never stuff multi-word labels or tiny icons into cramped mini-pills.
- **Mandatory Tabular Numerals:** Every calorie count, macro gram, scale/trend weight, ruler tick, rep/set input, timer, and micronutrient percentage enforces `font-variant-numeric: tabular-nums lining-nums`.

| Role | Font / Minimum Size | Weight / Tracking | Color |
|---|---|---|---|
| **Main Screen Display Header** (`DASHBOARD`, `STRATEGY`, `FITNESS`) | `Unbounded`, `21px–22px`, uppercase | `600`, `0.02em` | `#FFFFFF` |
| **Sub-Screen / Nav Bar Header** (`EXPENDITURE`, `NUTRITION`, `MORE`, `CUSTOMIZE DASHBOARD`) | `Unbounded`, `15px–17px`, uppercase | `600`, `0.02em` | `#FFFFFF` |
| **Onboarding Question Heading** | `Inter`, `24px`, `1.22` lh | `700`, `-0.02em` | `#FFFFFF` |
| **Section Heading** (`Weekly Nutrition`, `Habits`, `In Progress`, `Feature Settings`) | `Inter`, `18px–19px`, Title Case | `700`, `-0.015em` | `#FFFFFF` |
| **Hero Metric** (`2108`, `2356`, `2 days`) | `Inter`, `30px–34px` | `700`, `-0.025em` | `#FFFFFF` |
| **Card / Food / Exercise Title** | `Inter`, `15.5px–16px` | `600` / `500` | `#F5F5F5` |
| **Body / Insight Copy** | `Inter`, `14px`, `1.45` lh | `400` | `#DCDCDC` |
| **Action Pill / Button Label** | `Inter`, `13px` (`min-h-[36px] px-3.5`) | `600` / `500` | `#FFFFFF` / `#121212` |
| **Date Eyebrow / Telemetry / Axis / Day Label (Hard Floor)** | `Inter`, `12px` minimum | `500`–`600` | `#B0B0B0` |

---

## 4. Exact MacroFactor Semantic Color System

### Nutrition & Program Macro Channels
| Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Calories / Energy** | `#5B9DF9` | `--color-calories` | Daily arc ring, Weekly Matrix calorie bars, Food Log 7-day oval progress rings, Food Logging 30-day habit dots, Quick-Add stacked bar segments, Strategy top calorie pills (`2137`), Energy Balance vertical bars, Target Muscle highlights |
| **Protein** | `#F5805B` | `--color-protein` | Coral-salmon protein bars, Weekly Matrix protein row, Stacked Nutrition bars, Strategy `101 P` blocks |
| **Dietary Fat** | `#F8D053` | `--color-fat` | Golden-yellow fat bars, Weekly Matrix fat row, Stacked Nutrition bars, Strategy `71 F` blocks |
| **Carbohydrates** | `#50B87F` | `--color-carbs` | Mint-green carb bars, Weekly Matrix carb row, Stacked Nutrition bars, Strategy `272 C` blocks |

### Telemetry, Habits & Coaching Channels
| Channel | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Weight Trend (EMA)** | `#A882F6` | `--color-trend` | Lavender trend curve with hollow `#1B1B1B`-filled circular nodes |
| **Raw Scale Weight** | `#5C3F99` | `--color-scale-raw` | Muted deep-violet raw scale line layered beneath EMA trend |
| **Expenditure Curve & Flux Range** | `#E87E5D` (`rgba(232,126,93,0.22)` band) | `--color-expenditure` | Coral-orange expenditure curve with hollow nodes, shaded confidence `Flux Range`, Energy Balance horizontal dashed target line, and 7-day `Steps` bars |
| **Weigh-In Habit & Goal Ring** | `#50B87F` | `--color-habit-weigh` / `--color-ruler-green` | `Weigh-In` 30-day dot matrix, Strategy outer `Goal` progress ring, positive measurement deltas, Weight Ruler green needle (do **not** use the retired `#65C486` hex; standardized on `#50B87F` in [PR #50](https://github.com/KushB13/Calorie-Tracker/pull/50)) |
| **Personal Records** | `#F8D053` | `--color-pr` | Gold e1RM / Volume / Rep PR badges |

### Strength & RIR (Reps in Reserve) Intensity Badges
| RIR Target | Hex | CSS Variable | Usage |
|---|---|---|---|
| **0–1 RIR (Near Failure)** | `#EF4444` | `--color-rir-1` | Crisp circular RIR badge (`22×22px`, `12px` bold numeral `1` / `0`) on Multi-Week Program cards & Active Workout `Reps` input corner |
| **2 RIR (Hard Working Set)** | `#F59E0B` | `--color-rir-2` | Crisp circular RIR badge (`22×22px`, `12px` bold numeral `2`) |
| **3+ RIR (Moderate / Controlled)** | `#F8D053` | `--color-rir-3` | Crisp circular RIR badge (`22×22px`, `12px` bold numeral `3`) with `#121212` ink |

### Contextual Banners
| Banner | Hex | Usage |
|---|---|---|
| **Info Callout Card** | `#163360` | Deep navy educational notes (e.g., weight history metabolism info box) |
| **Goal / Dynamic Range Banner** | `#33274D` | Deep muted purple banner on Dynamic Maintenance & Goal Summary |

---

## 5. Subtle Motion, Physics & Micro-Interaction System

Motion in Obsidian OS is **quiet, tactile, and hardware-accelerated (`transform` and `opacity` only)**—modeled on native iOS precision rather than flashy web animations. Every animation reinforces spatial orientation or data changes without slowing down fast logging.

### Canonical Timing & Easing Tokens (`src/styles/tokens.css`)
| Token | Value | Purpose |
|---|---|---|
| `--ease-out-snappy` | `cubic-bezier(0.22, 1, 0.36, 1)` | Primary UI transitions: segmented pills, sheet entries, tab switches, card selection |
| `--ease-spring-subtle` | `cubic-bezier(0.34, 1.36, 0.64, 1)` | Tactile micro-rebounds: toggle thumbs, set completion checkmarks, central `+` dock |
| `--ease-data-flow` | `cubic-bezier(0.16, 1, 0.3, 1)` | Smooth telemetry fills: calorie arc sweep, macro bar growth, stacked bar rises |
| `--dur-tap` | `120ms` | Instantaneous press feedback (`scale(0.97)`) on buttons, pills, and cards |
| `--dur-ui` | `220ms` | Segmented control thumb glide, radio dot pop, toggle switch slide, day outline shift |
| `--dur-sheet` | `280ms` | Bottom sheet slide-up (`translateY(100%) → 0`) and backdrop fade |
| `--dur-data` | `420ms` | Chart bar growth, SVG `stroke-dashoffset` arc/curve reveal, tabular number roll |

### Signature Component Micro-Interactions
1. **Tactile Press Detent (All Buttons, Cards & Pills):**
   - Active pointer down applies `transform: scale(0.975)` over `110ms` (`--ease-out-snappy`) with subtle surface brightening (`#222222 → #282828`), releasing cleanly on pointer up—giving every tap physical weight.
2. **Sliding Segmented Thumb & Day-Column Outline:**
   - In `SegmentedControl` (`Consumed | Remaining`, `1W | 1M | 3M | 6M | 1Y | All`), the pure-white `#FFFFFF` pill glides horizontally between options (`220ms`, `--ease-out-snappy`) rather than hard-cutting.
   - In `WeeklyNutritionMatrix`, tapping a weekday smoothly glides the `1.5px solid #FFFFFF` vertical day frame across columns (`200ms`) while the right-aligned macro numbers cross-fade (`150ms`).
3. **Telemetry Bar, Arc & Curve Entry:**
   - **Macro Bars & Stacked Columns:** Animate height/width from `0` to target value (`400ms`, `--ease-data-flow`) on mount or day switch, with a `25ms` stagger across columns `M → S`.
   - **Daily Nutrition 270° Arc & Dual Check-In Rings:** Sweep smoothly via SVG `stroke-dashoffset` (`450ms`, `--ease-data-flow`) on screen entry or calorie update.
   - **Check-In Ready Breathing Pulse (`CHECK IN` Circle):** When a weekly check-in is due, the pure-white `CHECK IN` circle emits a slow, subtle outer ring halo (`3.2s` ease-in-out infinite, `opacity: 0.28 → 0`, `scale(1 → 1.08)`)—calm and unmistakable, never frantic.
4. **Workout Set Completion & RIR Pop:**
   - Checking a set checkbox (`☐ → ☑`) triggers a crisp `180ms` white fill + checkmark draw (`--ease-spring-subtle`), smoothly dims the completed row (`opacity: 1 → 0.48`, `220ms`), and illuminates the next active working row to full contrast.
   - Updating an RIR badge (`1`, `2`, `3`) triggers a subtle `160ms` scale pop (`0.85 → 1.0`).
5. **Bottom Sheets, Quick Capture Dock & Screen Transitions:**
   - `BottomSheetModal` slides upward from the bottom edge (`280ms`, `--ease-out-snappy`) over a fading `rgba(0,0,0,0.6)` backdrop; dragging down tracks the pointer `1:1` and springs closed past threshold.
   - Primary tab switches use a clean `150ms` opacity cross-fade (`0.94 → 1` with `4px` vertical settle)—zero disorienting horizontal page slides between bottom tabs.
   - Deep analytics drill-downs (`Dashboard → Expenditure / Weight Trend / Nutrition`) enter with a subtle `240ms` horizontal push (`translateX(16px) → 0` + fade).
6. **Reduced Motion Accessibility (`prefers-reduced-motion: reduce`):**
   - Automatically disables decorative breathing pulses, staggers, and positional translations, collapsing transitions to instant state updates or minimal `100ms` opacity fades.

---

## 6. Core UI Primitives, Controls & Brand Mark

1. **`ObsidianLogo`** — Monolith `'O'` obsidian ring (`#121212` / `#262626` faceted bezel) containing a segmented 4-color precision inner arc (`#5B9DF9`, `#F5805B`, `#F8D053`, `#50B87F`). Deployed on `AuthGate`, Onboarding `LET'S GET STARTED`, Profile, and the SVG favicon.
2. **Iconography System (Clear, High-Legibility Sizes):**
   - **Navigation & Settings (`MORE`, toolbars, buttons):** Crisp **monochrome pure-white / muted-gray SVG icons** (`20×20px`–`22×22px`, `#FFFFFF` active, `#8E8E8E` inactive) matching MacroFactor's clean chrome.
   - **Onboarding & Telemetry Cards (`ObsidianIcons`):** Hand-crafted duotone SVG icons (`20×20px` glyph inside `40×40px` dark rounded badges `rounded-xl bg-[#262626] border border-[#343434]`) tinted strictly in MacroFactor's 5 semantic data colors.
   - **Food Log Entries:** Vibrant flat/semi-dimensional mini food illustrations (`32×32px`) per food category.
3. **`WeeklyNutritionMatrix` (Primary Focus Mode A):**
   - 7 vertical columns (`M T W T F S S`, `12px` bold) × 4 rows (Calories `#5B9DF9`, Protein `#F5805B`, Fat `#F8D053`, Carbs `#50B87F`) separated by crisp `1px solid #262626` hairlines.
   - Each cell sits inside a recessed matte trough (`#262626`, `rounded-sm`) containing a **horizontal white target tick line (`—`)** positioned at ~78% trough height. Bars scale proportionally to target; if intake exceeds target, the colored bar rises **cleanly above the white tick line** with zero red warning.
   - Selected weekday is wrapped by a single continuous **`1.5px solid #FFFFFF` rounded vertical outline** spanning all 4 rows down through the bold white day letter.
   - Right-aligned live stacked readouts (`2108 🔥` in `15px` bold / `of 2643` in `12px`) + centered white-pill `Consumed | Remaining` switcher (`38px` height, `13px` bold) below.
4. **`DailyNutritionArc` (Primary Focus Mode B):**
   - Open-bottom 270° SVG circular gauge (`#5B9DF9` active stroke with rounded caps on `#2A2A2A` track) displaying hero `Consumed` kcal centered inside, flanked by `Remaining` (left) and `Target` (right).
   - Directly below: 3-column horizontal macro progress bars (`Protein`, `Fat`, `Carbs`) showing `103 / 126g` (`13px` tabular readouts), above the centered `Consumed | Remaining` pill toggle.
5. **`EnergyBalanceMiniChart` (Primary Focus Mode C):**
   - Vertical sky-blue calorie intake columns (`#5B9DF9`) paired with a crisp **horizontal dashed coral-orange expenditure reference line (`#E87E5D`)** so surplus/deficit days read at a glance.
6. **`HabitHeatmapCard`:**
   - Matte `#222222` card (`16px` radius) with title (`Weigh-In` / `Food Logging`, `15.5px` semibold), `Last 30 Days` (`12px`), a **10-column × 3-row grid of rounded squares** (`8px`, `rounded-[2px]`) filled in `#50B87F` (Weigh-In) or `#5B9DF9` (Food Logging) for completed days and `#2E2E2E` for skipped days, and a bottom metric row (`6/7 this week` in `13px` + right chevron `>`).
7. **`MacroColumnsGrid`:**
   - 7-day (`M–S`) stacked macro program blocks inside `#222222` cards: sky-blue rounded calorie badge (`2137`, `12px` bold) floating above tightly stacked rounded proportional blocks for Protein (`101 P` coral), Fat (`71 F` yellow), and Carbs (`272 C` green) with centered bold `#121212` `12px` labels.
8. **`InteractiveTelemetryChart` & `ChartAveragingSheet`:**
   - Responsive SVG line/area/bar charts with dashed horizontal gridlines (`#2A2A2A`), right-aligned `12px` Y-axis labels, hollow dark-centered circular nodes (`fill="#1B1B1B"`), shaded `Flux Range` bands, and touch/pointer scrubbing.
   - Footer range selector: `1W | 1M | 3M | 6M | 1Y | All` (`36px` tall touch targets, `12.5px` bold) with a **pure-white active pill** (`#FFFFFF` fill, `#121212` bold text) + right-aligned aggregation button (`D v`, `36px` tall) opening the **`Chart Averaging` bottom sheet** (`D - Daily`, `W - Weekly`, `M - Monthly` radio rows).
9. **`InvertedToggleSwitch` & `RadioRow`:**
   - **MacroFactor Monochrome Toggle:** Pill track (`48×28px`). When **ON**: pure-white `#FFFFFF` track with a crisp `#121212` circle thumb docked right (matching `CUSTOMIZE DASHBOARD`). When **OFF**: `#2A2A2A` track with subtle `#444444` border and `#8E8E8E` thumb docked left.
   - **MacroFactor Radio Indicator:** Unselected = `1.5px solid #7A7A7A` hollow circle (`22×22px`); Selected = **pure-white solid circle with a `#121212` center dot (`◉`)**.
10. **`SegmentedControl`:** Dark `#262626` pill track (`40px` height) with sliding pure-white `#FFFFFF` active thumb (`13px` bold `#121212` text) for `Consumed | Remaining`, `Pounds | Kilograms`, `Feet and Inches | Centimeters`, and time ranges.
11. **`HorizontalRulerDial` & `ScrollWheelPicker` (Zero `<input type="range">` Rule):**
    - **NEVER use native `<input type="range">` sliders anywhere in `src/`.**
    - **`HorizontalRulerDial`:** Direct pointer/touch hold-and-swipe tick ruler (`touch-action: none`, `setPointerCapture`/`releasePointerCapture`, `pointercancel`/unmount cleanup, smooth exponential momentum inertia, keyboard Arrow/PageUp/PageDown/Home/End nudging, centered green/purple/blue needle, and `36×36px` `−/+` desktop nudge buttons).
    - **`ScrollWheelPicker`:** Direct vertical hold-and-drag drum wheel (`touch-action: none`, pointer capture + cleanup, mouse wheel, keyboard Up/Down, tap-to-step) for **Height** and 3-column **Date of Birth** (`Month | Day | Year` with dynamic leap-year day clamping across ages `5–110`).
    - **Canonical Metric Storage:** Persist `kg`, `cm`, and `ml` internally; convert strictly at display/input boundaries (`lbs`, `ft/in`, `fl oz`) so Imperial ↔ Metric toggles cause zero rounding drift.
12. **`BottomSheetModal`:** Native slide-up sheet anchored to the 430px mobile frame with centered drag handle pill (`40×4px`, `#444444`), header `×` close button (`40×40px`), backdrop blur, and safe-area bottom padding.

---

## 7. Mobile-First Navigation Shell & Persistent Quick-Log Bar

### Persistent Bottom Search Bar & Unobtrusive Pixel Buddy
- **Quick Search Bar (Pinned directly above Bottom Nav on `FOOD LOG`):** Full-width rounded search bar (`#262626`, `46px` height, `rounded-full`) containing left `🔍` icon (`18px`), `"Search for a food"` placeholder (`14px` `#9E9E9E`), and right-aligned Barcode button (`40×40px` tap target). Tapping opens the MacroFactor Food Logger sheet directly to Search or Barcode Scan. *(Not duplicated onto screens where food search isn't the primary action.)*
- **Pixel Buddy (`BuddyRoamer`):** Your chosen 16×16 code-drawn pixel partner (`Byte`, `Mochi`, `Sprout`, `Nova`, or `Pip`) strolls gently on the bottom dock ledge with a subtle 2-frame idle/walk bounce without overlapping buttons, charts, or text, and hides automatically inside modals/sheets. Tapping the buddy anywhere opens **Pixel Buddy Chat** (`BuddyChatScreen`)—zero redundant `Ask Coach`, `AI Coach`, or `Coach Bot` buttons clutter any screen.

### 5-Slot Bottom Navigation Bar (`#121212`, `1px solid #242424` top border, `64px` height)
1. **`Dashboard`** (4-square grid icon `22px` + `12px` label)
2. **`Food Log`** (Apple icon `22px` + `12px` label)
3. **`+` (Center Pure-White Circle, `48×48px`, `#121212` `24px` plus glyph)** — Rotates `45deg` (`200ms`, `--ease-spring-subtle`) when opening the Quick Capture Dock dynamically filtered by `userDoc.shortcutsConfig`.
4. **`Fitness`** (Dumbbell icon `22px` + `12px` label)
5. **`Strategy`** (3-circle triangle icon `22px` + `12px` label, with clean sky-blue dot indicator when check-in is ready)

*(Top-right `40×40px` avatar / gear button on `DASHBOARD` opens **`MORE` / `PROFILE`** settings; tapping any Insights card opens full **`EXPENDITURE`**, **`WEIGHT TREND`**, or **`NUTRITION`** deep-dive analytics.)*

---

## 8. Screen-by-Screen Visual Blueprint

### `DASHBOARD`
- **Upper Stage (`#181818`):**
  - Top row: crisp `12px` uppercase date eyebrow (`FRIDAY, NOVEMBER 15`) above wide `Unbounded` **`DASHBOARD`** (`21px–22px`, `600`, `0.02em`), with top-right `40×40px` Customize/Profile button.
  - **Primary Focus Carousel (Swipeable & Configurable via `CUSTOMIZE DASHBOARD`):**
    1. *Weekly Nutrition:* 7×4 color-coded bar matrix with white target-cap tick lines, vertical day-selection outline, live right-aligned readouts, and `Consumed | Remaining` pill switcher.
    2. *Daily Nutrition:* 270° sky-blue calorie arc (`2108 Consumed`, `535 Remaining`, `2643 Target`), 3-column horizontal `Protein / Fat / Carbs` bars, and `Consumed | Remaining` pill switcher.
    3. *Energy Balance:* Sky-blue daily calorie columns beneath a dashed coral expenditure line.
  - Clean page indicator dots (`8px`) + single `Close Gaps` action button (`36px` tall) only when macro gaps exist.
- **Lower Stage (`#121212`):**
  - **`Habits`:** 2-column side-by-side `#222222` cards: `Weigh-In` (10×3 mint-green dot heatmap, `6/7 this week >`) and `Food Logging` (10×3 sky-blue dot heatmap, `7/7 this week >`).
  - **`Insights & Analytics` (`See All`):** 2-column mini sparkline cards (`Expenditure` coral line + `2487 kcal >`, `Weight Trend` purple line + `180.0 lbs >`), plus user-configured **Pinned Nutrients** horizontal progress bars (each with a vertical target tick line `|`), **7-Day Steps** coral column card, **Closer Look at Your Macros** proportional stacked rows (`Wed, Nov 13` · `20% P • 40% F • 40% C` in `12.5px`), and **Tape Measurements** comparison card (`Upper Body / Arms / Legs`).
  - **Obsidian Visual Telemetry Cards:** `DailyBriefingCard` (4-channel macro strip + single-line digest), `BodyHealthScoreCard` (radial 0–100 ring + 5 pillar bars), and Post-Workout Fueling Status (shown **only** when a lift is logged today).

### `CUSTOMIZE DASHBOARD` (Sub-Screen from Dashboard)
- Top bar: `40×40px` `<` back button, centered `Unbounded` **`CUSTOMIZE DASHBOARD`** (`15px`), `40×40px` `✓` save button.
- **`Primary Focus`:** Horizontal carousel of live wireframe widget previews (`Weekly Nutrition`, `Daily Nutrition`, `Energy Balance`) with an inverted white/black toggle switch (`48×28px`) in the card top-right and `36×36px` `←` / `→` reorder buttons below each card.
- **`Insights & Analytics`:** Section-level `36×36px` `↓ ↑` buttons, reorderable rows (`Expenditure`, `Weight Trend`, `Energy Balance`) with square mini-chart thumbnails and `36×36px` circular `↓` / `↑` buttons, plus full-width `#2B2B2B` `Add or Remove Insights` button (`44px` tall).
- **`Nutrition`:** Pinned nutrient rows (`Calories`, `Protein`, `Fat`, `Carbs`, pinned micronutrients) with colored bar swatch, inline `Consumed v` / `Remaining v` selector (`36px` tall), and `36×36px` `↓` / `↑` reorder buttons.

### `FOOD LOG`
- **Sticky Upper Stage (`#181818`):**
  - Top bar: wide `Unbounded` **`FOOD LOG`** header alongside `< Today >` date stepper (`36px` tap targets), `Food Log | 84 Micros` white-pill toggle (`38px` tall), empty-hours collapse toggle (`36×36px`), and `Gaps` button (`36px` tall).
  - **7-Day Oval Pill Strip (`M 26` – `S 1`, `44×58px` stadium pills):** Ringed by proportional `#5B9DF9` sky-blue progress strokes with `12px` bold day & date labels; active day highlighted with filled dark capsule and `6px` dot underneath.
  - **Compact 4-Channel Macro Bar Strip:** `🔥 764 / 2446` (blue), `P 20 / 107` (coral), `F 45 / 81` (yellow), `C 72 / 320` (green) in crisp `12.5px` tabular text with `6px` progress tracks and swipe dots (`8px`) for pinned micronutrients.
- **Hourly Vertical Timeline (`#121212`):**
  - Left vertical hairline rail anchoring rounded hour pills (`8 AM`, `9 AM`, `10 AM`, `32px` tall, `12.5px` bold) and `12px` sub-timestamps (`8:38`, `10:00`).
  - Each hour header row includes a `34×34px` circular `+` quick-add button (`#2B2B2B`) and right-aligned hour totals (`375 🔥  9 P  23 F  39 C` in `12.5px` tabular text).
  - Indented **`#222222` Food Item Cards (`14px` radius):** Left colorful food illustration (`32×32px`), `15.5px` food title (`Avocados Raw`), clear `12.5px` metadata line (`240 🔥  3P  22F  13C • 1 cup, cubes`), and right `36×36px` quick-edit button.
  - Supports multi-select copy/move, Quick-Edit Day Estimate, and switching to the 5-category **84-Micronutrient Accordion** (`14 + 16 + 19 + 23 + 12 = 84`) + `MicronutrientCoachCard`.
- **Bottom Pinned:** Full-width `46px` `🔍 Search for a food` + Barcode bar flush above the bottom nav.

### `FOOD LOGGER SHEET`
- Floating top bar (`40×40px` `×`, `38px` tall `7 PM` hour selector, `38px` tall `635 / 2310` kcal live counter) → underlined tabs (`Scan | Search | AI | Quick Add | Recipes | Custom`, `42px` tall, `13.5px` semibold) → `Favorites` horizontal strip → `Latest / Search Results` list with `38×38px` circular `+` buttons → bottom pinned `46px` search bar + `48px` pure-white **`Log Foods`** button.

### `NUTRITION`, `EXPENDITURE` & `WEIGHT TREND` (Deep Analytics Sub-Screens)
- **Shared Top Chrome:** `40×40px` `<` back button, centered wide `Unbounded` header (**`NUTRITION`**, **`EXPENDITURE`**, **`WEIGHT TREND`**), and `40×40px` right action button (`+` on Nutrition, `🎓` education sheet on Expenditure, `⌶` Y-axis bounds on Weight Trend).
- **`NUTRITION` Analytics:**
  - 4-channel `12.5px` legend (`Calories`, `Protein`, `Fat`, `Carbs`) → 2-column hero stats (`Average Calories`, `Average Protein`, `12.5px` date range) → **30-day Stacked Vertical Bar Chart** stacking bottom-to-top **Carbs (`#50B87F`) → Fat (`#F8D053`) → Protein (`#F5805B`) → Quick-Add Calories (`#5B9DF9`)** → `1W | 1M | 3M | 6M | 1Y | All` white-pill bar + `D v` (`Chart Averaging` sheet) + bottom `40px` `^` detail drawer handle.
- **`EXPENDITURE` Analytics:**
  - `12.5px` Legend (`Flux Range` shaded coral, `-o- Updating`, `-□- Holding`) → `Average` & `Difference` hero stats → smooth coral curve with translucent `Flux Range` band → `1W | 1M | 3M | 6M | 1Y | All` + `D v` → lower `#121212` **`Insights & Data → Expenditure Changes`** rows (`3-day`, `7-day`, `14-day`) each featuring an inline mini coral area sparkline, `14px` bold delta (`-15.9 kcal`), and `13px` directional trend (`↘ Decrease`).
- **`WEIGHT TREND` Analytics:**
  - `Average` & `Difference` hero metrics → purple `#A882F6` hollow-node EMA curve over `#5C3F99` raw scale line → `1W | 1M | 3M | 6M | 1Y | All` + `D v` → Legend card → `TrendForecastCard` (2-column Goal ETA + Plateau Risk meter) → Epley e1RM Strength Curves & 84-Micronutrient DRI Coverage.

### `STRATEGY`
- **Upper Stage (`#181818`):**
  - Wide `Unbounded` **`STRATEGY`** header + top-right `40×40px` `⋮` button.
  - Horizontal scrollable action button bar (`#262626` rounded buttons, `38px` height, `13px` semibold): `🕒 Check In Early`, `+ New Goal`, `✎ Edit Goal`.
  - **Dual-Ring Concentric Check-In Hero (`188×188px`):**
    - *Between Check-Ins:* Outer mint-green arc (`#50B87F`, `Goal` completion) + inner pure-white arc (`#FFFFFF`, `Check-In` countdown) framing centered `32px` bold `2 days` + `13px` `until check-in`, with clean `13px` legend below (`◎ Goal` green, `📅 Check-In` white).
    - *On Check-In Day:* Transforms into the solid pure-white **`CHECK IN`** (`Unbounded`, `it's time`) circle with subtle breathing halo opening `WeeklyCheckInModal` with live `Executive Brief`.
- **Lower Stage (`#121212`):**
  - **`In Progress`** heading → `#222222` **`Coached / Collaborative Program`** card (`Sep 22 – Now`) rendering the 7-column `MacroColumnsGrid` (blue calorie pill atop coral `P`, yellow `F`, and green `C` blocks with `#121212` `12px` bold text).
  - Program Mode switcher (`Coached | Collaborative | Manual`) + direct hold-and-swipe `HorizontalRulerDial` macro adjusters (with physiological calorie-floor guardrails) + `Split & Program Architect` card.

### `FITNESS` (MacroFactor Workouts Architecture)
- **Split / Program Overview Mode:**
  - Top bar: wide `Unbounded` **`FITNESS`** header, and horizontal day tab strip (`Workout A` with crisp sliding pure-white bottom underline, `Rest`, `Workout B`, `Rest`, `42px` tab height, `14px` semibold).
  - Horizontal button toolbar (`38px` tall, `13px` semibold): `🏢 Commercial Gym v` (Active Gym Profile selector), `✎ Rename`, `⇅ Re-order`, `Cardio`, and `Split Architect`.
  - **`Target Muscles` Horizontal Card Strip:** `#222222` rounded cards featuring a crisp **anatomical body silhouette SVG** (`56×68px`) with the targeted muscle group highlighted in `#5B9DF9` sky-blue, beside the `15px` muscle name (`Adductors`, `Glutes`, `Chest`, `Quads`), `12.5px` exercise count (`4 exercises`), and total weekly sets (`12 sets`).
  - **Exercise List (`10 Exercises` + `Add Exercises` action):**
    - Each exercise displays a square rounded thumbnail (`52×52px`), `15.5px` bold title (`Conventional Deadlift`, `Barbell Box Squat`), clean `12px` muscle tag chips (`28px` tall—showing top 2–3 primary/secondary muscles without truncation), and `40×40px` `⋮` menu.
    - Directly underneath: **Horizontally scrollable Multi-Week Progression Cards (`Week 1`, `Week 2`, `Week 3`)** in `#222222`, each listing `24×24px` circular set numbers (`1`–`4`, `12px` bold), `13.5px` target rep range (`3–5 reps`), and right-aligned **`22×22px` color-coded circular RIR target badges** (`1` `#EF4444`, `2` `#F59E0B`, `3` `#F8D053`, `12px` bold).
  - Lower `#121212` cards: `ReadinessCoachCard` (horizontal 0–100 readiness bar + `40px` `Apply Deload Week` button) and Weekly MEV/MAV/MRV Volume Landmarks.
- **Active Workout Logger Mode (`#181818` Dark Focus):**
  - **Top Session Bar (`48px` height):** Left `40×40px` `≡` menu, `JetBrains Mono` `15px` live elapsed timer (`0:12:38`), right `JetBrains Mono` `15px` rest countdown timer (`⏱ 1:55`), and pure-white rounded finish/progress CTA button (`36px` tall).
  - **Horizontal Exercise Thumbnail Carousel:** Square rounded cards (`68×68px`) displaying exercise demo imagery (or crisp centered two-letter monogram tiles like `DC` in `16px` bold); active exercise gets a crisp **pure-white bottom underline (`2.5px solid #FFFFFF`)**.
  - **Active Exercise Header & Action Buttons:** `18px` bold title (`Close Grip Bench Press`), `13px` `Set 4 of 4` subtitle, and scrollable `#2B2B2B` button toolbar (`38px` tall, `13px` semibold): Plate/Settings icon, `📊 Info`, `1 Warm Up`, `◎ Targets`, `⇄ Swap`.
  - **Set Logging Table (`Set | Previous ⇄ | Lb | Reps | ☑`, `12.5px` column headers):**
    - **Completed rows (`1`–`3`):** Dim smoothly to muted gray (`#7A7A7A`) with checked `26×26px` pure-white square checkboxes (`☑`) so visual focus locks onto the current working set.
    - **Active row (`4`):** High-contrast white text (`135 lb x 12` in `13px` stacked over `0 RIR` in `12px`), tactile `#2B2B2B` rounded input boxes (`42px` tall, `15px` bold `50` in `Lb` and `8` in `Reps`), **corner-docked `22×22px` circular RIR badge** (`3` in `#F8D053`, `2` in `#F59E0B`, `1` in `#EF4444`, `12px` bold) overlapping the bottom-right corner of the `Reps` box, and an unchecked `26×26px` `#8E8E8E` square checkbox (`☐`).
    - `40×40px` circular `#2B2B2B` `+` button beneath the final set to append sets on the fly.

### `MORE` & `PROFILE`
- **Header:** Wide `Unbounded` **`MORE`** / **`PROFILE`** header with `40×40px` circular `#2B2B2B` Back & Sign-Out buttons and user identity strip.
- **`Feature Settings` Grouped Card (`#222222`, `16px` radius):** Full-width `52px`-tall rows separated by `1px solid #2A2A2A` inset dividers with **`20×20px` monochrome pure-white icons** left, `15.5px` row titles, and muted `>` chevrons right:
  - `Shortcuts` · `Integrations` · `Food Logger` · `Expenditure` · `Strategy` · `Nutrition` · `Habits` · `Training & Gym Profiles` · `Pixel Buddy` · `Data & Export`.
- **`Theme` 3-Column Visual Picker:** Side-by-side preview cards (`System` split dark/light, `Light`, `Dark` selected with `2px solid #FFFFFF` border), each rendering a clear `16px` `Aa` typography sample above the 5 MacroFactor semantic color dots (`8px` diameter) and `13px` label below.
- **`Weight Units` & Preferences:** `#222222` `54px`-tall radio cards (`Pounds` / `Kilograms` with pure-white `◉` radio dot), plus editable Goals, Check-In Day, Dietary Guardrails & Allergies, Pinned Micronutrients, Re-Run Setup, JSON Export, and Sign Out.

### `PIXEL BUDDY CHAT` (`BuddyChatScreen`)
- Flat two-tone `#181818` upper stage (buddy name in wide `Unbounded` + `36px`-tall `Roam / Docked` & `5 Avatars` buttons + compact pixel showcase card with 4-channel macro progress strip & 5-avatar switcher) over `#121212` lower chat stage → natural English replies (`14px` body copy) powered by the Chat channel (`VITE_GEMINI_CHAT_API_KEY`) with full live read/write plan control (`Applied Live` diff cards + `36px`-tall `Undo` button), selective inline visual telemetry cards only when checking quantitative summaries, and `38px`-tall pure-white `Go to ...` navigation buttons.

### `AUTHENTICATION` (`AuthGate`)
- Clean two-tone `#181818` hero stage (`<ObsidianLogo size={56} />`, `OBSIDIAN` wide `Unbounded` heading, crisp `14px` 1-line subtitle, 4-color MacroFactor channel strip, `42px`-tall white-pill `Create Account | Sign In` switcher) over `#121212` lower stage with `#222222` matte Firebase Auth card (`48px`-tall pure-white `Continue with Google` CTA and Email/Password form with Forgot Password—zero decorative cloud/status banners).

---

## 9. 3-Stage Onboarding Questionnaire Pattern (`Basics → Goal → Program`)

Every onboarding screen shares MacroFactor's minimalist dark architecture:
- **Top Header:** `40×40px` `<` back button, centered `16px` bold stage title (`Basics` / `Set New Goal` / `Set New Program`), and a crisp `3px` pure-white animated progress bar on `#3E3E3E` track spanning full width.
- **Stage Transition Interstitials (`LET'S GET STARTED`):** `<ObsidianLogo size={48} />` above the wide `Unbounded` display title, `14px` subtitle `"Your personalized program awaits"`, vertical 3-step numbered timeline (`1 Basics`, `2 Goal`, `3 Program` in `15px` semibold) with `24×24px` white checkmark circles for completed stages, and `50px`-tall full-width white bottom CTA (`Go to Basics` / `Go to Goal` / `Go to Program`).
- **Radio Option Cards:** Full-width `#1B1B1B` (idle) / `#222222` (selected) rounded (`14px`) cards (`min-h-[68px]`) with `1.5px solid #444444` border (`2px solid #FFFFFF` when selected), left `40×40px` duotone SVG badge (`ObsidianIcons`), crisp `15.5px` semibold title + `13px` `#B0B0B0` subtitle, and right `22×22px` circular radio indicator (`○` unselected / pure-white `◉` with `#121212` center dot selected).
- **Specialized Controls:** 3-column drag `ScrollWheelPicker` for DOB (ages `5–110`, exact leap-year clamping, `16px` drum labels), vertical drag `ScrollWheelPicker` for Height (`Feet and Inches | Centimeters`, canonical `cm`), direct hold-and-swipe `HorizontalRulerDial` for Weight, Goal Weight, Fat-Loss/Gain Pace, Lifting Days, Session Duration, Cardio Minutes, and Hydration (canonical `kg`/`ml`, zero `<input type="range">` bars), 3×3 visual Body Fat torso assessment grid (`#222222` matte cards with `13px` labels), `#163360` navy info callouts (`13.5px` text), `#33274D` dynamic maintenance banners, and the final **"Your macro program is ready"** 7-day stacked column breakdown + numbered `"How was your program designed?"` timeline.

---

## 10. Gemini AI Architecture & Dynamic Add-Ons

All AI surfaces inherit the exact same `#222222` matte card, `#2B2B2B` tactile button, `#181818` recessed sub-surface, and pure-white `.mf-btn-white` CTA system with isolated Gemini API quotas and zero visible model names or `Coach Bot` labels in the UI:

1. **Chat / Coach Channel (`VITE_GEMINI_CHAT_API_KEY`):** Powers **Obsidian Pixel Buddy** (`BuddyRoamer` + `BuddyChatScreen`—5 hand-coded 16×16 pixel partners tinted in MacroFactor's semantic channel colors that sit cleanly on the bottom dock ledge and open a natural English buddy chat with full live read/write plan control, `Applied Live` diff cards with 1-tap `Undo`, selective inline telemetry cards, and 1-tap in-app navigation).
2. **Nutrition Channel (`VITE_GEMINI_NUTRITION_API_KEY`):** Natural-language food parsing, AI meal photo & nutrition-label OCR (`FoodLoggerSheet`), recipe ingredient parsing (`RecipeBuilderModal`), and `GapCloserModal` (one-tap macro + micronutrient gap-closing meal combos).
3. **Intelligence Channel (`VITE_GEMINI_INTELLIGENCE_API_KEY`):** `DailyBriefingCard` (visual macro strip + 1-line digest), `WeeklyCheckInModal` (`Executive Brief` layered on deterministic TDEE math), `SplitArchitectModal` (equipment-filtered custom training split builder using `HorizontalRulerDial`), `ReadinessCoachCard` (horizontal 0–100 readiness gauge + 1-tap Deload Week), `BodyHealthScoreCard` (SVG radial score ring + 5 pillar bars), `MicronutrientCoachCard` (DRI coverage bars + 1-line food fixes), and `TrendForecastCard` (2-column ETA + plateau risk meter).

---

## 11. Visual-First Telemetry & Zero-Clutter Standards

Every screen, card, modal, and Pixel Buddy chat bubble MUST strictly enforce these visual-clarity rules:

1. **Visual-First Over Prose Walls:**
   - Whenever any card or screen communicates nutrition, fitness, micronutrient, habit, or weight-trend data, **render a visual chart or gauge first**—horizontal progress bars with target ticks, 10×3 habit heatmaps, 270° arc gauges, concentric dual rings, 2-column hero metric tiles, or sparklines—paired with **at most 1 concise takeaway sentence (`14px`)**. Never output multi-sentence prose paragraphs inside telemetry cards.
   - Inside **Pixel Buddy Chat (`BuddyChatScreen`)**, talk naturally and concisely in plain English (`14px`); attach an inline `#181818` visual telemetry card (macro progress bars, 84-micro DRI bar, weekly hard-sets bar, or trend/TDEE readout) **selectively** when the user explicitly asks to see or check quantitative summaries—never on greetings, casual Q&A, or plan-edit confirmations.
2. **Prune Anything Redundant, Non-Functional, Distracting, or Obstructive:**
   - **Zero Decorative Status Pills:** Never render tiny rounded status pills (`"Cloud Synced"`, `"Private Cloud Sync"`, `"Offline Cached"`, `"LIVE"`, `"Live Partner"`, `"Offline Mode"`, `"Connected"`, `"AI Powered"`) or multi-item dot-tag eyebrows (`"Nutrition • Strength • 84 Micros"`).
   - **Zero Redundant Subtitles or Eyebrows:** Do not add uppercase micro-eyebrows or explanatory subtitles beneath card headers when the icon, header, and visual chart already speak for themselves (the only uppercase eyebrow on main screens is the `12px` top date stamp `FRIDAY, NOVEMBER 15`).
   - **Zero Overlapping / Blocking Elements:** Floating elements (`BuddyRoamer`, sticky bars, toast notifications) must never overlap interactive buttons, input fields, chart labels, or scroll content.
3. **Hard Anti-Squint Minimums (Enforced Across All Components):**
   - **Font Floor:** Minimum **`12px`** everywhere (`13.5px–14px` body, `15.5px–16px` titles)—zero `9px`, `10px`, or `11px` text anywhere in the app.
   - **Pill & Button Floor:** Minimum **`36px` height** and **`13px` font size** for pills/chips (`44px+` for primary actions and inputs)—no cramped mini-pills.
4. **Strict Aesthetic & Font Lock:**
   - Every screen and component MUST strictly use **only** `'Unbounded'`, `'Inter'`, and `'JetBrains Mono'`, matte neutral charcoal surfaces (`#181818` / `#121212` / `#222222` / `#2B2B2B`), pure-white primary CTAs & inverted toggles, adherence-neutral nutrition visuals, and MacroFactor's semantic data channels (`#5B9DF9`, `#F5805B`, `#F8D053`, `#50B87F`, `#A882F6`, `#E87E5D`, and RIR intensity badges).
