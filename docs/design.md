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
- **Habits people make** use one of the eight `habit-*` colors they pick. None is red. A gap is only an empty dot.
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

**Sizes are written in `rem`** (`16px` is `1rem`), so text follows the size someone chose in their browser. Spacing stays in `px`. Big numbers grow until they fill the screen and no further: `text-[clamp(34px,2.125rem,11.3333*var(--frame-vw))]`. `--frame-vw` is 1% of the app's width, which stops at `430px` on a computer, so don't use `vw` with `rem`.

- **Nothing under `12px`** at the normal size (tested).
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
- Removing something always asks once, in place, or offers Undo in the toast. Undo is better for anything small. An exercise in a workout does both, because its finished sets go with it.
- Icons are `lucide-react`, 2px stroke. An icon never stands in for a word that would be clearer.

---

## 8. Motion

Motion is what makes this app feel like itself. Everything is rock, so everything moves like rock: it pours, settles, splits and turns solid. If a movement could belong to any other app, change it.

Parts of this section describe where the app is going. The issue beside a rule means that part isn't built yet.

### Rules

1. **Motion answers or explains.** It answers what someone did, or shows what changed and where it went. It never decorates.
2. **The first tenth of a second counts most.** Something moves under the finger at once, before anything loads or saves.
3. **One main movement at a time.** Everything else is quieter or waits.
4. **Never in the way.** No movement blocks a tap. A new tap takes over from where things are.
5. **Weight follows importance.** A tap is tiny, logging is clear, a record is rare. If everything celebrates, nothing does.
6. **Things come from somewhere.** A detail opens out of what was tapped and goes back into it.

### Timing

| Token | Value | Use |
|---|---|---|
| `--dur-tap` | 120ms | Press |
| `--dur-ui` | 240ms | Switches, thumbs, icons |
| `--dur-sheet` / `--dur-sheet-exit` | 420ms / 200ms | Sheets in / out. Leaving is always quicker |
| `--dur-data` | 700ms | Layers, bars, counting numbers |

A daily action is finished in under a second. A rare moment is finished in under two, and any tap skips it.

### The five moves

Every movement is one of these. They are shared pieces. Don't write a new one for a single screen.

| Move | What it looks like | What it means | In code |
|---|---|---|---|
| **Pour** | A layer comes in from above and spreads to both edges | Something was added | `mf-pour`. `mf-rise` when a whole stack comes up from the ground |
| **Settle** | Layers around it shift, sink slightly and come to rest | The rest made room | `mf-settle` for what is already there, `mf-settle-in` for something new |
| **Split** | A layer parts along its crest and the rows inside appear | There is more inside | `mf-split`, shut with `mf-split-shut`. Lists use `useFoldingList` |
| **Solidify** | A dotted or pale shape fills from the bottom and turns solid | Done, or accepted | `mf-solidify` |
| **Open** | The thing you tapped grows into the next screen | You are going into this | `OpenFrom` |

A number that changes counts there with `CountUp`, which keeps the redrawing to the number itself. If it changes again halfway, it carries on from what it shows. The sheet, the tab fade and the press have their own movement, described below.

Deleting is Pour backwards: the layer thins out and the gap closes. Undo pours it back. In a list, the row folds shut and opens again.

A change made under a sheet waits until the sheet has slid away (`useShownDay`), so nobody misses it. Food that belongs on top of the day pours in from above. Food for an earlier meal thickens that meal, and the ones above move up. Going over the target looks and moves the same as staying under it.

### Where they are used

| Moment | What happens | Issue |
|---|---|---|
| **Logging food, the signature moment** | You stay on Today. The layer pours in, those above settle, and calories left counts down, all in one movement. Several foods pour one after another | Built |
| Editing or deleting food | The layer gets thicker or thinner, or thins out and the gap closes | Built |
| Opening Today | The day's layers rise once | Built |
| Changing an amount | The layer gets thicker or thinner under your finger | [#85](https://github.com/KushB13/Calorie-Tracker/issues/85) |
| Adding Coach's idea | The dotted layer solidifies where it was. The next idea waits until it has | Built |
| Drinking water | The level rises and the number counts | Built |
| Finishing a set | The row solidifies and the exercise's tile fills by one step. Taking it back sinks both | Built |
| Rest running out | The bar empties without a step. At zero it solidifies once | Built |
| A record | One gold vein runs through the layer, behind everything on it. The line under the exercise says the new and the old best. Only the first in a workout draws itself, later ones are simply there | Built |
| Finishing a workout | The session builds up layer by layer, then the numbers. Any tap shows the end at once | Built |
| Opening a meal, exercise or trend | It opens out of its own layer, and closes back into it | [#83](https://github.com/KushB13/Calorie-Tracker/issues/83) |
| Changing exercise in a workout | The exercise opens out of its tile | Built |
| Changing day | The stream moves and the layers change into the new day's | [#83](https://github.com/KushB13/Calorie-Tracker/issues/83) |
| Changing tab | Fades up. Tabs never slide sideways | Built |
| Sheets | Follow the finger exactly and leave from where they are let go | Built |
| Weekly check-in | The sun rises, then old targets change into the new ones | [#84](https://github.com/KushB13/Calorie-Tracker/issues/84) |
| Finishing setup | The plan is built from your answers | [#84](https://github.com/KushB13/Calorie-Tracker/issues/84) |
| Pressing anything | It sinks to `0.975` | Built on most controls, the rest in [#85](https://github.com/KushB13/Calorie-Tracker/issues/85) |
| Waiting | Layers stack up. Never a spinner | Built |

### Rare moments

Only these get a big moment: the first food ever, a finished setup, a finished workout, a record and the weekly check-in or recap. Each plays in full once, and never again on a reload.

- **Never** for eating less, for staying under a target or for a streak.
- **Never** confetti, characters, badges or exclamation marks. The rock does the work.
- A short workout or a day over target gets the same care as any other.

### Touch and sound

`src/lib/feel.ts` does both. Nothing else calls the phone directly.

- **A light vibration** goes with a finished set and something you delete, and later with a step on a ruler or wheel ([#85](https://github.com/KushB13/Calorie-Tracker/issues/85)). A stronger one goes with the end of rest and the first record of a workout.
- **Sound** is only for the end of rest: short, low and soft, like stone on stone.
- iPhone browsers don't vibrate, so nothing may depend on it. There is always something to see as well.
- One switch in Profile, Sounds and vibration, turns both off on that device.

### Building it

- **Only `transform` and `opacity` animate**, apart from a fill colour changing and a row folding open or shut.
- **Test on a mid-range phone.** If it drops frames, make it simpler.
- **Reduced motion:** everything has an instant version, and rare moments become a still picture. Add each new animation class to the reduced-motion block in `src/index.css` (tested).
- **Content must be readable even if its animation never runs.**
- **Entry animations use `backwards` fill, never `both`.** A held transform puts sheets under the bottom bar (LL-002) and stops them following a drag (LL-029).
- **Show it.** A pull request that changes motion has a short recording.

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
- **Empty screens** offer the first step. No score, trend or takeaway is shown before there is enough data for it ([#86](https://github.com/KushB13/Calorie-Tracker/issues/86)).
- **AI that isn't available** is said once on a screen, not in every section ([#86](https://github.com/KushB13/Calorie-Tracker/issues/86)).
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
- **When Coach needs an answer,** such as which habit was meant or whether to delete one, the answers are chips under the question. Suggested habits are rows with a plus that turns into a check, and a second tap takes one out again.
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
| `WaterLevel` | Water that rises in the box it is given |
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
| `habits/TodayHabits` | People's own habits on Today: `HabitGrains`, then today's button and the streak |
| `habits/HabitGrid` | About four months as dots: a column for each week, Monday at the top. Days that weren't planned are paler, and part of a goal is a paler shade of the habit's color |
| `habits/HabitDot` | The round button that fills today (Solidify), or takes it back. With a goal it shows a plus and fills from the bottom, paler until the goal is reached; holding it opens the exact number, and `HabitCount` ("10/20") does the same with a tap |
| `habits/DueHabits` | Habits whose reminder time has come, above the calories on Today: dot, name, "Due since 9:00 AM". Three at most, then a chip to the rest. A row stays a moment after its tap, so a slip can be taken back |
| `coach/CoachHabits` | Coach's questions about a habit, and the habits it suggests |
| `habits/HabitArchive` | Habits put away, each opening its page with **Bring back** |
| `habits/HabitAmount` | One day's exact number: a stepper, **Save** and **Goal reached** |
| `fitness/SessionStrata` | Exercises as layers; thickness is the number of sets |
| `fitness/ExercisePage` | One exercise: its muscles drawn, the main one largest, then a tip, what you need and where to add it |
| `fitness/PlanReasons` | One row for each answer that shaped the training plan |
| `strategy/WhyPlanScreen` | Where the numbers and workouts come from. Every reason names an answer, a check-in or a change |
| `onboarding/AnswerRow` | One setup answer that opens in place to change it |
| `fitness/CoachFineTune` | What AI changed in the plan and why, with a way back. Never blocks the plan while it loads |
| `onboarding/SetupLayers`, `ChoiceLayers` | Setup's progress and its answers |
| `ui/BottomSheetModal` | Every sheet: focus kept inside, Escape, drag to close, exit animation |
| `ui/InteractiveTelemetryChart` | Trend charts: rock below the line, touch and keyboard scrubbing |
| `ui/Toast` | One short confirmation at a time, for 2.6 seconds. It can hold one button, usually Undo; then it stays for 8, and waits while the mouse or keyboard is on it |
| `ui/CountUp` | A number that counts to its new value |
| `ui/useFoldingList` | Rows that fold shut when they are deleted and open again on Undo |

---

## 12. Screens

### Bottom bar
Today, Food, `+`, Train, Plan. Bedrock with a wavy top edge. The chosen tab is `ink` with a heavier icon. `+` opens **Log something**, with people's own habits last; ticking one keeps it open. A yellow dot on Plan means a check-in is ready. The search bar sits above the bar on Food (foods) and Train (exercises) only, and not during a workout (LL-008).

### Today
Hero: calories left (tap to see eaten). Then the day's face with each meal named, Coach's dotted layer, macros, and one white button for the likely next step. Below: food this week, training this week, vitamins and minerals, what is still open today, habits, and **Your numbers**. **Change Today** decides what shows and in what order. The default is meant to fit in two phone screens; it is about 3.6 now ([#54](https://github.com/KushB13/Calorie-Tracker/issues/54)).

### Habits
Opened from the Habits title on Today. How many are done today, then each habit as its own ground: name, how often, today's button, the grid and the streak in one plain sentence. Ideas are last. Tapping a habit opens a month where past days can be fixed, with that month's notes below. A short bar under the number marks a day with a note. Categories in use show as chips above the habits, **All** first. **Archived** comes last, after the ideas. **Change order** moves habits up and down, for Today and the `+` menu too.

### Food
Hero: the day. The week as a stream you tap to change day. Then the meals, newest first: each is a band of its own layers with its foods as rows below. The 84 nutrients are the second view. Water is the last ground, as a level that rises.

**Add food:** the meal and the day's total stay at the top and grow as food is added. Foods the person often eats come first, so a repeat takes two taps. A food opens as `FoodCore` and changes thickness with the amount. After a photo is read, the name and numbers come first and the photo moves below them.

### Train
Hero: the session's name. Its exercises are violet layers, with **Start session** right below. Below: recovery, sets for each muscle, the next three weeks as a rising slope, past workouts, and where you train. The search bar opens every exercise, and tapping one opens its page. During a workout a tap adds it at once, and the info button opens the page.

**Change plan** opens the answers behind the week. Each is a row that shows the answer and opens to change it. The new week and the reasons for it are drawn below, and nothing is saved until **Use this plan**. Undo stays in reach after. If exercises were changed to fit the gym, say how many.

**During a workout:** time, progress and Finish are always in view. One tile for each exercise fills as sets are done. One exercise is shown at a time, and the rest timer is a draining bar above the bottom bar that never covers a control (LL-034). After Finish comes the summary: the session as layers, the numbers, and one next step. A past workout opens with the same summary. It says how much more was lifted than last time, and when it wasn't more it says nothing.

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
- **Works at 200%, by text size and by zoom** (tested on every screen). Use the `big:` variant, which starts when the app is narrower than `19rem` at the reader's own text size (`src/lib/textSize.ts`):
  - Names wrap. They are never cut off with dots.
  - Things side by side move under each other.
  - Numbers inside a drawing of seven days become a list under it.
  - The bottom bar and the exercise tiles grow only as far as they fit.
- Every drawing has a text description. Every icon button has a name.
- Streams, tabs, rulers and wheels work with the arrow keys. Escape closes a sheet and focus returns to where it was.
- Reduced motion works on every screen.
- Loading, empty and error states are designed, not left blank:
  - **Loading:** `StackingLayers`, or `StackingMark` at the size of an icon. Never a spinner or a pulsing block (tested).
  - **Empty:** `EmptyLayers`, dotted outlines where the layers will go, with one sentence on what fills them.
  - **Error:** what happened in plain words, that nothing was lost, and Try again.

---

## 14. Before you open a pull request

1. Is there one big thing, and is it the right one?
2. Is every coloured shape real data?
3. Does the ground only get darker on the way down, and does it reach the bottom?
4. Could any box be a hairline row instead?
5. Is there one white button in each area?
6. Would someone new understand every word?
7. Did you look at it at `390px` and `320px`, and with reduced motion?
8. Does every action answer at once, with one of the five moves?
9. Does anything move only for show? Take it out.
10. Are before and after screenshots in the pull request, and a recording if motion changed?
