# Obsidian Design System: Strata (`docs/design.md`)

> The one source of truth for how Obsidian looks, moves and speaks. Every screen follows it.
>
> **Scope:** UI, UX and styling only. For requirements see [`docs/PRD.md`](PRD.md), for code structure and data see [`docs/ARCHITECTURE.md`](ARCHITECTURE.md), and for what to build next see [`docs/ROADMAP.md`](ROADMAP.md).

## Contents
1. [The idea](#1-the-idea)
2. [Anatomy of a screen](#2-anatomy-of-a-screen)
3. [Ground](#3-ground)
4. [Data layers](#4-data-layers)
5. [Drawing the shapes](#5-drawing-the-shapes)
6. [Type](#6-type)
7. [Controls](#7-controls)
8. [Motion](#8-motion)
9. [Words](#9-words)
10. [Coach](#10-coach)
11. [Components](#11-components)
12. [Screens](#12-screens)
13. [Quality floor](#13-quality-floor)
14. [Before you open a pull request](#14-before-you-open-a-pull-request)

---

## 1. The idea

**Your day is a rock face.** Every meal lays down a layer. The layers rise toward the day's target. Below them the ground goes deeper: this week, then the long term, then bedrock.

Four rules follow from that, and they decide most questions:

1. **Every screen is one piece of rock.** You start at the surface and scroll down through it. Sections are layers of ground that touch each other, edge to edge. They are never cards floating on a background.
2. **A coloured layer is always data.** Its thickness is an amount and its colour is what it is made of. Colour and coloured waves are never decoration.
3. **One big thing.** Each screen opens with one number or name you can read from across the room. Everything else is quieter.
4. **One fact, one place.** If two parts of a screen say the same thing, one of them goes.

If a new screen could belong to any other app, it isn't finished.

---

## 2. Anatomy of a screen

From top to bottom, always in this order:

```text
  Food                       [Ideas] [Coach]    1  Header: small name, chips, Coach last
  Today                                         2  Hero: one number or name
  1,048 calories left                           3  One line that explains it
  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~    4  Data layers, touching both edges
  ██████████████████████████████████████████
  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~    5  Ground sections, each darker than the last
  Section title                      [Chip]
  Rows, split by a hairline
  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
  The last section fills the rest of the screen
```

- **Side margin** is `20px`. Drawings ignore it and touch both edges.
- **The most likely next step** has the one white button, close to the top.
- **Sheets are built the same way:** wavy top edge, hero, layers, rows, and one white button at the bottom.
- The frame is at most `430px` wide on every device, and the design has to hold from `320px`.

---

## 3. Ground

Dark aubergine stone. Tokens live in `src/styles/tokens.css`, the only file where a colour may be written.

| Token | Hex | Where |
|---|---|---|
| `surface-3` | `#493654` | Highest ground, single raised rows |
| `surface-2` | `#3C2B46` | First ground under the data |
| `surface-inset` | `#35253E` | Rows between two grounds |
| `surface-1` | `#2F2037` | Middle ground, sheets |
| `canvas-alt` | `#281A2F` | Lower ground |
| `canvas` | `#231629` | Air: the top of every screen |
| `deep` | `#1A101F` | Bedrock: the last section and the bottom bar |
| `outer` / `shade` | `#120A16` / `#0E0712` | Outside the frame / behind sheets |

- **Deeper means darker.** Down a screen, the tone only ever moves down that list.
- **The last section is `deep`** and fills what is left, so a screen never ends in a gap.
- **Tone and a wavy edge separate things.** No bordered cards, no drop shadows.
- **Inside a section**, rows are split by a hairline: `ink` at 10%.
- A raised box is allowed only for something you act on that isn't data: a field, a chip, a shortcut tile or a short error with its retry button.

Text tokens, each readable (4.5:1) on every ground:

| Token | Hex | Use |
|---|---|---|
| `ink` | `#FBF4F7` | Main text, white buttons, whatever is chosen |
| `ink-soft` | `#E6D9E8` | Sentences |
| `ink-dim` | `#CDBBD1` | Second lines, units |
| `ink-faint` | `#BBA7C1` | Hints and inactive tabs. The faintest text allowed |
| `on-ink` / `on-ink-dim` | `#231629` / `#6B5175` | Text on white and on data layers / second line on white |

`edge-strong` (`#6B5578`) outlines fields. `edge-bright` (`#9A83AB`) outlines a control you have to notice, such as an empty checkbox.

---

## 4. Data layers

| What | Token | Hex | Second tone |
|---|---|---|---|
| Protein | `protein` | `#FF7A66` | `protein-alt` |
| Fat | `fat` | `#FFC857` | `fat-alt` |
| Carbs | `carbs` | `#4FCB9E` | `carbs-alt` |
| Calories with no macros | `calories` | `#E9D3F5` | `calories-alt` |
| Training, strength, weight trend | `strength`, `trend` | `#B79BFF` | `strength-alt` |
| Weight on the scale | `scale-raw` | `#8B6FD0` | |
| Energy burned, steps | `expenditure` | `#7CC5F5` | |
| Water | `water` | `#6FD0EA` | |
| Personal record | `pr` | `#FFC857` | |
| Reps left: 0–1 / 2 / 3 or more | `rir-1` / `rir-2` / `rir-3` | `#FF5C5C` / `#FF9A3D` / `#FFC857` | |

- **Food stacks in one order:** carbs at the bottom, then fat, then protein. In a line of text the order is protein, fat, carbs.
- **Neighbours stay apart.** Every second meal or exercise uses the second tone.
- **Text on a layer is `on-ink`**, never white.
- **Never colour alone.** A layer also has a name, a number or a legend, and a description for screen readers.
- **Going over a target is only more rock.** Nothing turns red, and no words of blame.
- `accent` (coral) belongs to the central `+` button and nothing else.
- The colours of setup's three parts are the one case where a layer means progress, not food.

---

## 5. Drawing the shapes

All shapes come from `src/lib/strataShapes.ts`. Don't draw a new kind of wave.

- **A crest** is a slow, uneven wave. The same `seed` always gives the same shape, so nothing jitters. Neighbouring crests need different seeds.
- **Drawings are `430` units wide** and stretch sideways to fit. Text never goes inside a stretched drawing; it is laid over it.
- **Waves are gentle.** They read as rock, not water. About `7` units up or down.
- **A dashed line** is a target. **A dotted outline around a shape** means one thing only: Coach suggests this.
- **Time runs left to right** as one unbroken stream. The chosen day is lit with a pale column.

---

## 6. Type

**One typeface: Mona Sans**, shipped with the app. Its width and weight do what other apps use extra fonts for. Don't add a font or load one from another site.

| Role | How | Size |
|---|---|---|
| Hero | `.mf-hero`: width 118%, weight 800 | `34–88px`, smaller under `360px` |
| Section title | `.mf-bed-title`: width 114%, weight 750 | `22px` |
| Screen name in the header | weight 600 | `18px` |
| Row title | weight 600–650 | `16–17px` |
| Sentence | regular, line height 1.45 | `15–17px` |
| Second line, label | regular | `13–14px` |

- **Nothing under `12px`** (tested).
- **Sentence case everywhere.** No all-caps, no spaced-out letters, no small label above a title.
- **A unit is smaller and quieter than its number:** `172.9 lb`.
- **Digits:** `.nums` for numbers people read. `.nums-fixed` only for digits that tick in place, such as timers.

---

## 7. Controls

| Control | Looks like | Rules |
|---|---|---|
| **Main button** `.mf-btn-white` | White, `14px` corners, `52px` tall | One per area. It does the most likely thing |
| **Chip** `.mf-chip` | Pale tint of the ground, round, `40px` tall | Everything else you can press. White when chosen |
| **Icon chip** `.mf-chip-icon` | A round `40px` chip | Always has a spoken name |
| **Field** `.mf-field` | Dark inset, thin outline, `48px` tall | Label above, example inside |
| **Picker** `.mf-select` | A chip with a small arrow | Opens the phone's own picker |
| **Switching views** `SegmentedControl` | Dark track, white thumb that slides | 2 to 4 choices |
| **Choosing one answer** `ChoiceLayers` | Layers of ground; the chosen one turns white | Setup |
| **Choosing from many** `MultiChips`, `SingleChips` | Chips that wrap; chosen ones turn white | Long lists, such as gear or sports |
| **On and off** `InvertedToggleSwitch` | White track when on | `36px` tall touch area |
| **Amounts** `HorizontalRulerDial`, `ScrollWheelPicker`, `NumericKeypadStepper` | Ruler, wheel, minus and plus | Never `<input type="range">` (tested) |

- Touch areas are `44px` for main actions and never under `36px`.
- Removing something always asks once, in place, or offers Undo.
- Icons are `lucide-react`, 2px stroke. An icon never stands in for a word that would be clearer.

---

## 8. Motion

Things move like material: they rise, settle and slide. Motion answers what someone did or shows what changed. One main movement at a time.

| Token | Value | Use |
|---|---|---|
| `--dur-tap` | 120ms | Press |
| `--dur-ui` | 240ms | Switches, thumbs, icons |
| `--dur-sheet` / `--dur-sheet-exit` | 420ms / 200ms | Sheets in / out. Leaving is always quicker |
| `--dur-data` | 700ms | Layers, bars, counting numbers |

- **Press:** every button sinks to `0.975`.
- **Opening Today:** the day's layers rise once.
- **Logging food, the signature moment:** the new layer pours in, those above it shift, and the calories left count down, all in one movement.
- **A finished set** turns to solid rock, and the exercise's tile fills from the bottom.
- **Going deeper** pushes in from the right. **Changing tab** fades up. Tabs never slide sideways.
- **Sheets** follow the finger exactly and leave from wherever they are let go.
- **Waiting** is layers stacking up, not a spinner.
- **Reduced motion:** everything has an instant version. Add each new animation class to the reduced-motion block in `src/index.css` (tested).

Only `transform` and `opacity` animate, apart from a fill colour changing.

**Two traps:**
- Entry animations use `backwards` fill, never `both`. A held transform puts sheets under the bottom bar (LL-002) and stops them following a drag (LL-029).
- Content must be readable even if its entry animation never runs.

---

## 9. Words

Write for someone who has never tracked anything.

| Say | Not |
|---|---|
| Daily burn | Expenditure, TDEE |
| Calories | Kcal, energy |
| Reps left | RIR |
| Best single | e1RM |
| Lighter week | Deload |
| Weight trend | EMA |
| Vitamins and minerals | Micronutrient telemetry |

- **A button says what happens** and keeps its name: "Log dinner", then "Dinner logged".
- **One sentence at most** beside a drawing. If a chart needs a paragraph, it's the wrong chart.
- **Errors** say what happened and what to do next. They never show key names, model names or status codes.
- **Empty screens** offer the first step.
- **Missed days are never mentioned as failures.** Say what the person did.
- No status pills such as "Synced", "Live" or "AI powered". No jokes about health.
- **One name per thing** across the app. Goal names come from `GOAL_OPTIONS`.

---

## 10. Coach

The AI helper is called **Coach**. It has no other name, no face, no character and no avatar. Its mark is a solid layer with a dotted one above it.

- **Where it is:** the last button at the top right of every tab. It sits in the header and never floats over anything.
- **A dotted layer on Today** is Coach's idea for the next meal. It rests on what has been eaten, shows how high the day would go, and turns solid when added. It only repeats meals the person has logged before.
- **The sheet** opens under the day pressed into a thin band, with calories left in large type. Both change live when Coach changes something.
- **Asked for means done.** A direct request is applied straight away and shown as now and before, with Undo. Coach's own ideas always wait for a tap.
- **Short and natural:** one to three plain sentences, with no bubble around them.
- **If there is nothing useful to say, Coach says nothing.**
- **Without AI,** Coach still reads the log and makes changes, and says what it can do.

---

## 11. Components

Use these before drawing anything new.

**`src/components/strata/`**

| Component | What it draws |
|---|---|
| `Ground`, `Crest` | A section with a wavy top edge. Replaces cards |
| `DayFace` | The day: meals as layers rising to the target, and Coach's dotted layer |
| `StrataStream` | Several days as one stream you can tap or move through with the arrow keys |
| `WeekPlan` | Target macros across a week, or now beside next |
| `FoodCore` | One food or meal, cut open: calories, layers, grams |
| `CoreSample` | The same as a small tile at the start of a food row. The tile is the picture; there is no stock food art |
| `Ridge` | A small trend beside a number |
| `Seam` | A thin band of layers |
| `Rows`, `Row`, `FoldRow` | Hairline rows; `FoldRow` opens in place |
| `LevelBar` | Progress toward a target |
| `CoachNote` | A note from Coach inside a section |

**Elsewhere**

| Component | What it does |
|---|---|
| `layout/ScreenHeader` | `TabHeader` for tabs, `DetailHeader` with a back button for deeper screens |
| `hub/MacroFigures` | Protein, fat and carbs against target |
| `hub/HabitGrains` | Thirty days as grains, filled when done |
| `fitness/SessionStrata` | Exercises as layers; thickness is the number of sets |
| `fitness/PlanReasons` | One row for each answer that shaped the training plan |
| `strategy/WhyPlanScreen` | Where the numbers and workouts come from. Every reason names an answer, a check-in or a change |
| `onboarding/AnswerRow` | One setup answer that opens in place to change it |
| `fitness/CoachFineTune` | What AI changed in the plan and why, with a way back. Never blocks the plan while it loads |
| `onboarding/SetupLayers`, `ChoiceLayers` | Setup's progress and its answers |
| `ui/BottomSheetModal` | Every sheet: focus kept inside, Escape, drag to close, exit animation |
| `ui/InteractiveTelemetryChart` | Trend charts: rock below the line, touch and keyboard scrubbing |
| `ui/Toast` | One short confirmation at a time |

---

## 12. Screens

### Bottom bar
Today, Food, `+`, Train, Plan. Bedrock with a wavy top edge. The chosen tab is `ink` with a heavier icon. `+` opens **Log something**. A yellow dot on Plan means a check-in is ready. The food search bar sits above the bar on Food only (LL-008).

### Today
Hero: calories left (tap to see eaten). Then the day's face with each meal named, Coach's dotted layer, macros, and one white button for the likely next step. Below: food this week, training this week, vitamins and minerals, what is still open today, habits, and **Your numbers**. **Change Today** decides what shows and in what order.

### Food
Hero: the day. The week as a stream you tap to change day. Then the meals, newest first: each is a band of its own layers with its foods as rows below. The 84 nutrients are the second view. Water is the last ground, as a level that rises.

**Add food:** the meal and the day's total stay at the top and grow as food is added. Foods the person often eats come first, so a repeat takes two taps. A food opens as `FoodCore` and changes thickness with the amount. After a photo is read, the name and numbers come first and the photo moves below them.

### Train
Hero: the session's name. Its exercises are violet layers, with **Start session** right below. Below: recovery, sets for each muscle, the next three weeks as a rising slope, past workouts, and where you train.

**Change plan** opens the answers behind the week. Each is a row that shows the answer and opens to change it. The new week and the reasons for it are drawn below, and nothing is saved until **Use this plan**. Undo stays in reach after. If exercises were changed to fit the gym, say how many.

**During a workout:** time, progress and Finish are always in view. One tile for each exercise fills as sets are done. One exercise is shown at a time, and the rest timer is a draining bar above the bottom bar that never covers a control (LL-034).

### Plan
Hero: the check-in as a sunrise. The sun climbs from behind the hills as the day gets closer, then becomes the button. Below: the goal, the week of targets, who sets the targets, and past check-ins.

### Trends
Weight, Burn, Food. One hero number, one sentence, one full-width chart, then the range. More charts are folded away below. Daily burn is the same number on every screen (LL-035).

### Profile and Change Today
Plain rows on ground, in four groups: Goals, App, Training, Data. Nothing is saved without a clear button or an instant visible change.

### Sign-in
The name, one line, the three food layers, then the form.

### Setup
Three parts: you, your goal, your plan. Each part adds a layer to the strip at the top, which thickens with every answer. There is no question count. One question per screen, one way forward, and Back always works. It ends on the finished plan, drawn as a week of layers. Never ask about something the app doesn't have, or a question that changes nothing.

---

## 13. Quality floor

- Text contrast of at least 4.5:1 on every ground and layer (tested in `strataTokens.test.ts`).
- Works at `320px` with no clipped labels, no sideways scrolling of the page and no control covering another.
- Every drawing has a text description. Every icon button has a name.
- Streams, tabs, rulers and wheels work with the arrow keys. Escape closes a sheet and focus returns to where it was.
- Reduced motion works on every screen.
- Loading, empty and error states are designed, not left blank.

---

## 14. Before you open a pull request

1. Is there one big thing, and is it the right one?
2. Is every coloured shape real data?
3. Does the ground only get darker on the way down, and does it reach the bottom?
4. Could any box be a hairline row instead?
5. Is there one white button in each area?
6. Would someone new understand every word?
7. Did you look at it at `390px` and `320px`, and with reduced motion?
8. Are before and after screenshots in the pull request?
