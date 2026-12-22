# Obsidian Design System: Strata (`docs/design.md`)

> The authoritative visual and interaction rules for every screen.
>
> **Scope:** this document covers **UI, UX and styling only**. For requirements see [`docs/PRD.md`](PRD.md); for code structure and data see [`docs/ARCHITECTURE.md`](ARCHITECTURE.md); for what to build next see [`docs/ROADMAP.md`](ROADMAP.md).

## Rollout

The redesign ships one step at a time. Sections 1–7 and 11 apply everywhere now. Section 8 describes where each screen is going; until a screen's step ships, keep its current layout and apply only the shared rules.

| Step | Covers | Issue |
|---|---|---|
| 1 | Foundation: tokens, typeface, motion, shared components, bottom bar | [#53](https://github.com/KushB13/Calorie-Tracker/issues/53) |
| 2 | Coach | [#56](https://github.com/KushB13/Calorie-Tracker/issues/56) |
| 3 | Dashboard and navigation | [#54](https://github.com/KushB13/Calorie-Tracker/issues/54) |
| 4 | Food Log and logging | [#55](https://github.com/KushB13/Calorie-Tracker/issues/55) |
| 5 | Fitness and live workout | [#57](https://github.com/KushB13/Calorie-Tracker/issues/57) |
| 6 | Strategy, analytics and profile | [#58](https://github.com/KushB13/Calorie-Tracker/issues/58) |
| 7 | Sign-in and setup | [#59](https://github.com/KushB13/Calorie-Tracker/issues/59) |
| 8 | Loading, empty states, accessibility and speed | [#60](https://github.com/KushB13/Calorie-Tracker/issues/60) |

## Contents
1. [Principles](#1-principles)
2. [Surfaces and edges](#2-surfaces-and-edges)
3. [Type](#3-type)
4. [Data colours](#4-data-colours)
5. [Motion](#5-motion)
6. [Shared components](#6-shared-components)
7. [Navigation](#7-navigation)
8. [Screens](#8-screens)
9. [Setup](#9-setup)
10. [AI coach](#10-ai-coach)
11. [Clarity rules](#11-clarity-rules)

---

## 1. Principles

- **The day is a rock face.** Each meal adds a layer that rises toward the day's target. The layers *are* the data: thickness is calories, colour is macro. Nothing else in the app competes with them for attention, and layers are never used as background decoration.
- **One fact, one place.** A number appears once per screen. If two cards show the same thing, one of them goes.
- **Never punish.** Going above target is information, not failure. No red, no warnings, no guilt copy, no broken-streak messages. (Red exists only for 0–1 RIR effort badges in workouts.)
- **Phone first.** Designed at 390×844, must work from 320px to 430px. Wider screens show the same app in a centred `430px` frame.
- **Our own look.** Don't copy another app's layout, icons, wording or colours. Ideas are fine; lookalikes are not.
- **Remove before adding.** If a label, badge, pill or card doesn't help someone decide or act, take it out.

---

## 2. Surfaces and edges

All colours live in [`src/styles/tokens.css`](../src/styles/tokens.css). **Components never contain a hex, `rgb()`, `white` or `black` colour** (tested). Use the Tailwind class (`bg-surface-1`) or, in SVG and inline styles, the variable (`var(--color-surface-1)`).

The ground is dark aubergine stone, not grey or black.

| Token | Hex | Use |
|---|---|---|
| `outer` | `#120A16` | Page behind the app frame on wide screens |
| `deep` | `#1A101F` | Bottom bar, lower stage of a screen |
| `canvas` | `#231629` | Screen background |
| `canvas-alt` | `#281A2F` | Sheets, setup, recessed wells |
| `surface-1` | `#2F2037` | Cards |
| `surface-inset` | `#35253E` | Tracks and fields inside cards |
| `surface-2` | `#3C2B46` | Secondary buttons, chips |
| `surface-3` | `#493654` | Hover and pressed |
| `shade` | `#0E0712` | Backdrops (with opacity) |
| `hairline` / `edge` | `#3D2D48` / `#4A3856` | Dividers and quiet outlines |
| `edge-strong` | `#6B5578` | Stronger outlines, drag handles |
| `edge-bright` | `#9A83AB` | Outlines a control depends on, such as an empty radio (3:1) |
| `ink` | `#FBF4F7` | Main text, primary buttons, selected states |
| `ink-soft` | `#E6D9E8` | Body copy |
| `ink-dim` | `#CDBBD1` | Secondary text |
| `ink-faint` | `#BBA7C1` | Hints, inactive tabs. The faintest text allowed |
| `on-ink` / `on-ink-dim` | `#231629` / `#6B5175` | Text on ink, coral and data colours |
| `accent` | `#FF7A66` | The central `+` button and nothing else |

Every text token passes WCAG AA (4.5:1) on every surface. `strataTokens.test.ts` checks this, so change a hex only if that test still passes.

**Shape.** Radius follows size: cards `20px`, buttons and fields `14px`, sheets `28px`, chips fully round. Separate surfaces with tone first and a hairline second. No drop shadows inside the app frame, except on things that truly float.

---

## 3. Type

**One typeface: Mona Sans** (variable, self-hosted through `@fontsource-variable/mona-sans`, SIL Open Font License). Its width and weight axes replace the three families used before. Don't add another font or load one from a third-party host.

| Role | Style |
|---|---|
| Hero number (calories left) | 72–88px, weight 800, width 118%, line height .92 |
| Screen title | 27px, `.mf-display-title` (width 116%, weight 750) |
| Sub-screen and sheet title | 18–20px, `.mf-display-title` |
| Section heading | 19px, weight 700 |
| Card title | 16–17px, weight 650 |
| Body | 14–15px, line height 1.45 |
| Labels and hints | 12–13px, weight 500–600 |

- **Nothing under `12px`** (tested).
- **Sentence case everywhere.** No all-caps titles, labels or buttons.
- **Digits:** `.nums` for numbers people read. `.nums-fixed` only for numbers that tick in place, such as timers. Mona Sans's fixed-width digits have slab 1s and slashed 0s, which look like code in running text.

---

## 4. Data colours

Colour means data. A colour below is never used for decoration or for a different meaning.

| Channel | Token | Hex |
|---|---|---|
| Calories | `calories` | `#E9D3F5` |
| Protein | `protein` | `#FF7A66` |
| Fat | `fat` | `#FFC857` |
| Carbs | `carbs` | `#4FCB9E` |
| Weight trend, strength | `trend`, `strength` | `#B79BFF` |
| Raw scale weight | `scale-raw` | `#8B6FD0` |
| Energy burned, steps | `expenditure` | `#7CC5F5` |
| Weigh-in habit, goal progress | `habit-weigh` | `#4FCB9E` |
| Personal records | `pr` | `#FFC857` |
| 0–1 / 2 / 3+ RIR | `rir-1` / `rir-2` / `rir-3` | `#FF5C5C` / `#FF9A3D` / `#FFC857` |
| Info / goal callouts | `info` / `goal` | `#1F3A5C` / `#43306B` |
| Above target | `overflow-bg`, `overflow-accent` | `#493654`, `#8F78A0` |

- Text on a data colour is always `on-ink`.
- Never rely on colour alone: macros also carry their name or letter.
- Order is always protein, fat, carbs in rows. In layers, carbs sit at the bottom, then fat, then protein.

---

## 5. Motion

Motion answers something the person did, or shows what changed. One main movement at a time. Only `transform` and `opacity` animate, except bar and ring fills.

| Token | Value | Use |
|---|---|---|
| `--dur-tap` | 120ms | Press feedback |
| `--dur-ui` | 240ms | Toggles, sliding thumbs, tab icon |
| `--dur-sheet` / `--dur-sheet-exit` | 420ms / 200ms | Sheets in / out. Leaving is always quicker than arriving |
| `--dur-data` | 700ms | Layers, bars, rings, counting numbers |
| `--ease-out-snappy` | | Default |
| `--ease-sheet` | | Sheets: fast start, long soft landing |
| `--ease-spring-subtle` | | Small things that settle: toggle, tab icon, `+` |
| `--ease-data-flow` | | Data growing |
| `--ease-exit` | | Anything leaving |

1. **Press:** every button scales to `0.975`.
2. **Changing tab:** the new screen fades up `10px`; the tab icon settles into place. Tabs never slide sideways.
3. **Going deeper:** detail screens push in `16px` from the right.
4. **Sheets:** slide up, follow the finger exactly while dragged, and slide away from wherever they were let go.
5. **Logging food (signature moment):** the new layer pours in, the ones above it shift, and the calories-left number counts down, all in one `700ms` movement.
6. **Finishing a set:** the check fills and the next set lights up.
7. **Reduced motion:** every animation has an instant equivalent. Add each new animation class to the reduced-motion block in `src/index.css` (tested).

**Two traps:**
- Entry animations use `backwards` fill, never `both`. A held transform puts sheets under the bottom bar (LL-002) and stops them following a drag (LL-029).
- Content must be readable without its entry animation ever running.

---

## 6. Shared components

Use these before writing new ones. They live in `src/components/ui/`.

1. **`ObsidianLogo`:** a cut stone with three macro layers. Used on sign-in, setup, profile and the favicon.
2. **Icons:** `lucide-react`, 2px stroke, `20–24px`. Setup options and telemetry cards use the duotone `ObsidianIcons`.
3. **Food art:** each food row starts with a friendly illustration of its category (step 4).
4. **`.mf-btn-white` (primary button):** `ink` fill, `on-ink` text, at least `44px` tall. One per view.
5. **Secondary button and chip:** `surface-2` fill, at least `36px` tall.
6. **`HabitHeatmapCard`:** 30 days as 10×3 rounded squares.
7. **`SegmentedControl`:** 2–4 choices with a sliding `ink` thumb.
8. **`InvertedToggleSwitch`:** `48×28px` track in a `36px` hit area. The thumb slides.
9. **`HorizontalRulerDial` and `ScrollWheelPicker`:** for picking amounts. **Never use `<input type="range">`** (tested). Store `kg`, `cm` and `ml`; convert only for display.
10. **`BottomSheetModal`:** focus trap, Escape, drag to dismiss, and an exit animation that keeps showing the last content while the sheet leaves.
11. **`InteractiveTelemetryChart` and `NutritionStackedChart`:** touch and keyboard scrubbing, `12px` axis labels, dashed gridlines, dashed target line.
12. **`MacroRing`, `SegmentedProgressBar`, `MacroColumnsGrid`:** progress against a target, with calm overflow.

---

## 7. Navigation

- **Bottom bar (`deep`, `68px` plus safe area):** four tabs and a central coral `+` (`56px`, `18px` radius). The active tab is `ink` with a heavier icon; the others are `ink-faint`. The bar has no top border: its tone separates it.
- **Tabs today:** Dashboard, Food Log, Fitness, Strategy. Step 3 renames them Today, Food, Train and Plan.
- **`+`** opens Quick Capture, filtered by the user's shortcut settings, and turns 45°.
- **Food search bar** sits above the bottom bar on Food Log only (LL-008).
- **Check-in ready** shows a yellow dot on Strategy.
- Profile opens from the round button at the top right of Dashboard.

---

## 8. Screens

### Dashboard (step 3: Today)
1. The day and the calories left, as the largest thing on screen.
2. The day's layers rising to a dashed target line. Each layer is a meal, labelled when it is thick enough. Several thin snacks become one layer; tapping it lists them.
3. Protein, fat and carbs against target.
4. One suggestion from Coach, as a dotted layer (§10).
5. One button for the most likely next step, such as "Log dinner".

Below the fold: this week and two or three pinned insights. Everything else moves to detail screens. Nothing is lost, and `Customize dashboard` still controls what shows. The screen should be under two phone heights by default.

### Food Log (step 4)
- Date strip, compact totals, then the day by meal.
- Each food row: illustration, name, amount, calories. Macros on the second line.
- Search opens on recent and favourite foods, so a repeat meal takes two taps.
- 84 micronutrients stay one tap away, in their five groups.

### Fitness and live workout (step 5)
- Today's session first, with one Start button. The rest of the block, muscle volume and gym profile are behind it.
- **Live workout:** the current set is the brightest thing on screen; finished sets dim. Timers use `.nums-fixed`. RIR badges are `22px` inside a `36px` hit area.

### Strategy, analytics and profile (step 6)
- **Strategy:** days until check-in, then this week's plan as macro columns, then goal actions. On check-in day the ring becomes one large light circle that breathes slowly.
- **Analytics:** one chart per screen, one sentence on what it means, then the range control.
- **Profile:** grouped rows, plain names.

### Customize dashboard
Live previews with toggles and up/down buttons. Changes save as they're made.

---

## 9. Setup

- Three parts: basics, goal, program. Show the part and a progress bar, not a question count in the forties.
- Ask only what changes the plan. Everything else can wait until it's useful.
- Never offer something that doesn't exist yet, such as health-app sync.
- One question per screen, one obvious way forward, and Back always works.
- End on the finished plan, drawn as layers.

---

## 10. AI coach

The helper is called **Coach**. It has no name, face, character or avatar, and nothing roams the screen. AI channels, keys and safety rules are defined in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md).

- **A dotted outline means "Coach suggests this".** On Dashboard, the suggestion is the next layer: an empty dotted outline resting on what has been eaten. Adding it fills the layer. Nothing else in the app uses a dotted outline for a shape.
- **Coach button:** a pill with the coach mark (a solid layer with a dotted one above it) at the top right of every tab. It sits in the header and never floats over content.
- **Opening it:** the sheet slides up with the day pressed into a thin band of layers at the top and calories left in large type. Both stay visible and change live as Coach changes things.
- **One line, one action.** The most useful thing now, with a button that does it. If there is nothing useful, Coach says nothing.
- **Asked for means done.** A direct request is applied straight away and shown as now and before, with Undo. Coach's own ideas always wait for a tap.
- **Talk naturally.** One to three short sentences, plain text, no bubble around Coach's words. A chart appears only when numbers were asked for.
- **Fail quietly.** If AI is unavailable, the built-in coach answers from the log. Never show key names, model names or status codes to users.
- **Thinking** is three layers stacking, not dots or a spinner.

---

## 11. Clarity rules

1. **Picture first, then at most one sentence.** No paragraphs inside data cards.
2. **Nothing covers anything.** Floating elements never sit over buttons, inputs, labels or text.
3. **Targets:** `44px` for main actions, never under `36px` for anything tappable.
4. **Text:** never under `12px`; `14px` or more for sentences.
5. **Words:** plain verbs, sentence case. A button says what happens, and keeps the same name afterwards ("Log dinner" → "Dinner logged"). Friendly, never cute about health.
6. **Errors** say what happened and what to do next.
7. **Empty screens** offer the first step.
8. **No status pills** such as "Synced", "Live" or "AI powered".
