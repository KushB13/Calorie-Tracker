# Changelog (`docs/CHANGELOG.md`)

> Every notable change to Obsidian OS, newest first. The format follows
> [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
>
> **Rule:** every pull request adds an entry here, under today's date heading, with a link to
> the PR. CI's **Changelog updated** check fails a PR that doesn't change this file (unless it has
> the `skip-changelog` label). See `docs/development-workflow.md` §4.

Categories: **Added** (new features), **Changed** (changes to existing behaviour or visuals),
**Fixed** (bug fixes), **Removed** (deleted features or code), **Security** (keys, rules, access),
**Infrastructure** (CI, deploys, tooling, docs).

---

## [Unreleased]

_Nothing yet._

---

## 2026-12-28

### Added ([#122](https://github.com/KushB13/Calorie-Tracker/pull/122))
- **Coach can manage habits** ([#113](https://github.com/KushB13/Calorie-Tracker/issues/113)): make, change, tick off, untick, archive and bring back, each with Undo. It asks before deleting, and asks which habit you mean when a name isn't clear.
- **Coach suggests habits** for a goal such as sleeping better. Tap the ones you want.
- Coach knows your habits, streaks and what is left today. Your notes on habits are never sent to the AI.
- Without the AI, Coach can still tick habits, list them and suggest some.

### Fixed ([#122](https://github.com/KushB13/Calorie-Tracker/pull/122))
- With reduced motion on, the end of a new Coach message could be cut off ([LL-055](LESSONS-LEARNED.md)).

### Added ([#121](https://github.com/KushB13/Calorie-Tracker/pull/121))
- **Categories for habits** ([#112](https://github.com/KushB13/Calorie-Tracker/issues/112), last part): Health, Mind, Home, Work or your own, with a filter on the Habits screen.
- **Archive a habit** and bring it back later. Its history stays, and the streak waits and carries on. Days in between look like days off.
- A test that habits are in the data download.

### Added ([#120](https://github.com/KushB13/Calorie-Tracker/pull/120))
- **Reminders for habits, inside the app** ([#112](https://github.com/KushB13/Calorie-Tracker/issues/112), second part). From the time you pick, the habit waits at the top of Today until it's done. With a daily goal and several times, each asks for its share. These are not phone notifications, and the form says so.
- **Short notes on any day of a habit**, up to today, listed under its month.

### Added ([#119](https://github.com/KushB13/Calorie-Tracker/pull/119))
- **Habits can count toward a daily goal** ([#112](https://github.com/KushB13/Calorie-Tracker/issues/112), first part), such as 20 minutes or 100 push-ups. Each tap adds one step and the dot fills bit by bit. Only a reached goal counts for the streak.
- **Type the exact number** for any day: hold the dot, or tap the count next to it.
- **A new goal, or a new "how often", starts today.** Days before keep the goal they had, and streaks carry on.
- **Practice music** as a new idea, with a goal of 20 minutes.

### Fixed ([#118](https://github.com/KushB13/Calorie-Tracker/pull/118))
- **Opening the app offline no longer hides what you saved, or wipes a day** ([#117](https://github.com/KushB13/Calorie-Tracker/issues/117), [LL-054](LESSONS-LEARNED.md)). With changes still to send, food, weight, workouts, check-ins and your own foods, recipes and exercises looked empty until the connection was back, and the next food replaced that day's meals.
- A change from another device that arrives while this one is saving now shows once the save is done.

### Added ([#116](https://github.com/KushB13/Calorie-Tracker/pull/116))
- **Your habits on Today** ([#111](https://github.com/KushB13/Calorie-Tracker/issues/111), second part): the last 30 days of each as dots, today's button and the streak, above weigh-in, food log and training.
- **Tick habits off in the + menu.** It stays open, so you can do several in a row.
- **Your own order for habits**, used on Today, in the + menu and on the Habits screen.

### Added ([#115](https://github.com/KushB13/Calorie-Tracker/pull/115))
- **A Habits screen, for any habit you like** ([#111](https://github.com/KushB13/Calorie-Tracker/issues/111), first part): open it from the Habits title on Today. Make a habit with a name, an icon, a color and how often, or start from an idea.
- **A grid of dots for each habit**, going back about four months. One tap fills today, and another takes it back. Open a habit to fix any past day.
- **Streaks that follow your goal.** Days you didn't plan never break one, and today only counts once it is over. "Three times a week" counts weeks in a row. A lost streak is simply a new start: no red, no blame.
- Deleting a habit has Undo. Each day is saved by itself, so two devices never undo each other, and habits are part of the data export.

### Changed ([#115](https://github.com/KushB13/Calorie-Tracker/pull/115))
- The PRD now allows streaks that can be lost, for habits people make themselves only. The owner chose this.

---

## 2026-12-27

### Added ([#114](https://github.com/KushB13/Calorie-Tracker/pull/114))
- **Search exercises from Train** ([#107](https://github.com/KushB13/Calorie-Tracker/issues/107)): a search bar above the bottom bar, in the same place as food search. It steps aside during a workout.
- **A page for each exercise**: the muscles it works, drawn, what you need, a tip and a good start for sets, reps and rest.
- **Add an exercise to any day in your plan**, or to the workout you are in. Adding and swapping both have Undo.

### Changed ([#114](https://github.com/KushB13/Calorie-Tracker/pull/114))
- During a workout, a tap in exercise search still adds at once. A new info button opens the exercise's page first.
- The roadmap has the new Habits issues ([#111](https://github.com/KushB13/Calorie-Tracker/issues/111), [#112](https://github.com/KushB13/Calorie-Tracker/issues/112), [#113](https://github.com/KushB13/Calorie-Tracker/issues/113)).

### Fixed ([#114](https://github.com/KushB13/Calorie-Tracker/pull/114))
- Holds, carries and sled pushes from the big exercise list count in seconds, so they no longer give false records or a false line in the strength chart ([LL-051](LESSONS-LEARNED.md)).

### Added ([#110](https://github.com/KushB13/Calorie-Tracker/pull/110))
- **Search 650 exercises during a workout** ([#107](https://github.com/KushB13/Calorie-Tracker/issues/107)), up from 135. It understands short forms ("db press", "rdl") and small typos, and finds by name, muscle or gear. The new ones come from the public domain Free Exercise DB, tidied, with well-known missing ones added.
- **Filters for muscle and gear**, with what you did recently first. An exercise your gym lacks gear for still shows, with what it needs.

### Changed ([#110](https://github.com/KushB13/Calorie-Tracker/pull/110))
- The bigger list downloads the first time you open exercise search. If it can't, the checked 135 still work and Try again asks for the rest.
- Automatic plans and AI still pick only from the checked 135 and exercises you made.

### Changed ([#109](https://github.com/KushB13/Calorie-Tracker/pull/109))
- **Text follows the size chosen in the browser** ([#60](https://github.com/KushB13/Calorie-Tracker/issues/60)), and every screen works at 200%, by text size or by zoom. Names wrap instead of being cut off, side by side things move under each other, and the week's numbers become a list. Nothing changes at the normal size.
- **Waiting is always stacking layers.** The last spinners and pulsing blocks are gone, including on the opening screen.
- **An empty day, week or trend shows dotted outlines** where its layers will go.

### Fixed ([#109](https://github.com/KushB13/Calorie-Tracker/pull/109))
- The white thumb of a switcher could sit between two choices, for example between 1W and 1M in Trends (`LL-053`).

### Changed ([#106](https://github.com/KushB13/Calorie-Tracker/pull/106))
- **The app starts sooner** ([#60](https://github.com/KushB13/Calorie-Tracker/issues/60)): the first script is 161 KB compressed, down from 428 KB. Screens, large sheets, the database code and analytics each download on their own, and the rest arrives quietly while you read Today.
- A screen or sheet that is still downloading shows stacking layers.

### Added ([#106](https://github.com/KushB13/Calorie-Tracker/pull/106))
- **A clear message with Try again** when part of the app can't download, for example with no connection or just after an update.

### Infrastructure ([#106](https://github.com/KushB13/Calorie-Tracker/pull/106))
- CI prints the size of the first script and warns when it passes 200 KB (`npm run size`).

### Added ([#105](https://github.com/KushB13/Calorie-Tracker/pull/105))
- **A summary when you finish a workout** ([#82](https://github.com/KushB13/Calorie-Tracker/issues/82)): the session builds up as layers, then time, sets, total weight and records. If you lifted more than last time, it says how much. The next step is logging a meal, or Done.
- A past workout opens with the same summary, above every set.

### Changed ([#105](https://github.com/KushB13/Calorie-Tracker/pull/105))
- **Finishing a set fills its row with rock**, and the exercise's tile rises one step for each set. Taking a set back undoes both.
- **A record gets a gold vein** through its layer, with the new and the old best. The first in a workout draws itself, with a stronger vibration.
- Records are in plain words: best single, best set total, most reps at this weight, heaviest, longest hold.

### Fixed ([#105](https://github.com/KushB13/Calorie-Tracker/pull/105))
- A longer plank or carry is no longer called a new best single ([LL-051](LESSONS-LEARNED.md#ll-051-seconds-counted-as-reps-in-records)).

### Changed ([#104](https://github.com/KushB13/Calorie-Tracker/pull/104))
- **Logging pours a layer into your day** ([#81](https://github.com/KushB13/Calorie-Tracker/issues/81)): when the sheet closes, the food lands on Today in its own colours and thickness, and calories left counts down. Several foods land one after another.
- **Adding food keeps you on the screen you were on.** Before, it always took you to Food. Train, Plan and Trends show a short message with what was added.
- Editing food makes its layer thicker or thinner on Today and Food. Deleting closes the gap, and Undo pours it back.
- Coach's dotted layer turns solid when you add it.
- Water shows its level on Today and counts up as it rises.
- The add food sheet slides away when it closes.
- Today moves more smoothly while its numbers count.

---

## 2026-12-25

### Changed ([#103](https://github.com/KushB13/Calorie-Tracker/pull/103))
- **One set of movements everywhere** ([#80](https://github.com/KushB13/Calorie-Tracker/issues/80)): pour, settle, split, solidify and open replace the separate animations screens had. The next tap takes over halfway, and reduced motion shows everything at once.
- An exercise in a workout opens out of the tile you tap.
- Finishing a set or deleting something gives a light vibration, on phones that have one.
- "Rest alerts" in Profile is now **Sounds and vibration**, and covers both. What you chose before is kept.
- The food layer keeps the same room as its amount changes, so buttons below it stay still.

### Security ([#102](https://github.com/KushB13/Calorie-Tracker/pull/102))
- **The AI keys are no longer in the public site** ([#79](https://github.com/KushB13/Calorie-Tracker/issues/79), [`LL-050`](LESSONS-LEARNED.md)). AI questions go through our own server function, `api/ai.ts`, which holds the keys and only answers people who are signed in. Chat, food and insights keep separate keys, now named `GEMINI_*` with no `VITE_`.
- The build stops if a Gemini key would end up in the site.

### Fixed ([#101](https://github.com/KushB13/Calorie-Tracker/pull/101))
- **What you clear stays cleared** ([#100](https://github.com/KushB13/Calorie-Tracker/issues/100)): a day's calorie estimate you removed could come back after a reload or on another device. So could a cycle phase, a weigh-in's body fat, notes or measurements, and details you took out of your own foods and exercises ([`LL-049`](LESSONS-LEARNED.md)).
- Logging your weight through Coach no longer hides that day's photo and notes until the app reloads.

### Added ([#99](https://github.com/KushB13/Calorie-Tracker/pull/99))
- **Undo for what you delete** ([#78](https://github.com/KushB13/Calorie-Tracker/issues/78)): food, quick adds, a day estimate, cardio, exercises in a workout, and your own foods, recipes and exercises. Undo puts it back where it was and keeps anything you logged since. It stays for 8 seconds and works with a keyboard.
- A weekly check-in answer can be undone, with the targets from before.
- Delete several foods at once from Select, and remove the last set of an exercise.
- Deleted rows fold shut, and open again on Undo.

### Fixed ([#98](https://github.com/KushB13/Calorie-Tracker/pull/98))
- **The rest timer keeps real time** ([#77](https://github.com/KushB13/Calorie-Tracker/issues/77)): it no longer falls behind when the app is in the background, and a running rest comes back after a reload ([`LL-048`](LESSONS-LEARNED.md)).

### Added ([#98](https://github.com/KushB13/Calorie-Tracker/pull/98))
- **You know when rest is over**: two soft knocks, a vibration on phones that have one, and the bar turns solid. Rest alerts in Profile turns the sound and vibration off.
- Add or take away 15 seconds while rest is running. The bar now empties smoothly.
- The screen stays on during a workout, in browsers that allow it.

### Fixed ([#97](https://github.com/KushB13/Calorie-Tracker/pull/97))
- **A workout in progress survives a reload** ([#76](https://github.com/KushB13/Calorie-Tracker/issues/76)): your sets, notes, running time and the exercise you were on are saved on your device after every change, and come back when you open the app. Another account on the same device never sees them ([`LL-047`](LESSONS-LEARNED.md)).
- A workout you forgot to finish ends with your last set, not hours later when you come back to it.

### Changed ([#97](https://github.com/KushB13/Calorie-Tracker/pull/97))
- Finishing a workout with no sets done asks first: keep going, discard it, or save it empty.

### Removed ([#96](https://github.com/KushB13/Calorie-Tracker/pull/96))
- **The demo is gone** ([#75](https://github.com/KushB13/Calorie-Tracker/issues/75)): its sample data, its own sign-in mode and its separate saving code no longer ship with the app. Anything the old demo left in your browser is cleared.
- The barcode scanner no longer lists sample products under "Common ones". Every barcode is now looked up in your own foods and Open Food Facts.

### Infrastructure ([#96](https://github.com/KushB13/Calorie-Tracker/pull/96))
- Tests keep the same sample data in `src/__tests__/fixtures`, and a new test fails if the app ever imports it. Browser tests can't reach the live database.

### Changed ([#95](https://github.com/KushB13/Calorie-Tracker/pull/95))
- **Docs, roadmap and issues match the real app** ([#74](https://github.com/KushB13/Calorie-Tracker/issues/74)):
  - The roadmap has four stages: Trust, Feel, Everyday speed, Later. Each open item has its own small issue ([#75](https://github.com/KushB13/Calorie-Tracker/issues/75) to [#94](https://github.com/KushB13/Calorie-Tracker/issues/94)), and says what makes the app better than others.
  - `docs/design.md` section 8 now defines the signature motion: five shared moves, where each is used, which moments are rare, and rules for touch and sound.
  - The demo is out of scope. The code left from it is removed in [#75](https://github.com/KushB13/Calorie-Tracker/issues/75).
  - Known gaps are written down: a workout lost on reload, a rest timer that falls behind, and AI keys in the public script.
  - The PRD, architecture and README describe the app as it is, and mark what is planned.
  - The old parity lists were split up and closed ([#40](https://github.com/KushB13/Calorie-Tracker/issues/40), [#41](https://github.com/KushB13/Calorie-Tracker/issues/41), [#42](https://github.com/KushB13/Calorie-Tracker/issues/42)). A light theme ([#45](https://github.com/KushB13/Calorie-Tracker/issues/45)) and JSON sharing ([#46](https://github.com/KushB13/Calorie-Tracker/issues/46)) are not planned.

## 2026-12-23

### Fixed ([#73](https://github.com/KushB13/Calorie-Tracker/pull/73))
- **Google sign-in redirect loop on production** ([#72](https://github.com/KushB13/Calorie-Tracker/issues/72)): enabled same-origin Firebase Auth by default on `calorie-tracker-murex-seven.vercel.app` so Google sign-in completes cleanly even when browsers block popups or third-party cookies ([`LL-046`](LESSONS-LEARNED.md)).

## 2026-12-22

### Fixed ([#71](https://github.com/KushB13/Calorie-Tracker/pull/71))
- **Google sign-in returning silently to the sign-in screen** ([#70](https://github.com/KushB13/Calorie-Tracker/issues/70)):
  - Added `/__/auth/*` and `/__/firebase/*` proxy rewrites in `vercel.json` so same-origin Google sign-in can work on Vercel once the redirect URI is registered in Google Cloud Console (gated by `VITE_FIREBASE_SAME_ORIGIN_AUTH=true` so production does not break before registration).
  - Tracked redirect sign-in attempts in `AuthGate` so if a browser drops the cross-origin session on return, users see a clear message instead of silently looping back to sign-in.
  - Added plain-English error messages for `auth/account-exists-with-different-credential`, `auth/cancelled-popup-request`, `auth/popup-blocked`, and `auth/web-storage-unsupported`.

### Added ([#69](https://github.com/KushB13/Calorie-Tracker/pull/69))
- **Why this plan** ([#66](https://github.com/KushB13/Calorie-Tracker/issues/66)): a page that shows where every number and workout comes from. Open it from Plan or Train. Your burn is added up part by part, and each target says which answer or check-in set it.
- **Change food answers** on that page. You see your new numbers next to the old ones before anything is saved, and you can undo it. What the app learned at check-ins stays.

### Changed ([#69](https://github.com/KushB13/Calorie-Tracker/pull/69))
- Setup no longer asks how much protein you want if you're losing weight. The answer did nothing there, because losing weight always gets a high amount to protect muscle.

### Fixed ([#69](https://github.com/KushB13/Calorie-Tracker/pull/69))
- Weekly check-ins now keep the calorie minimum from setup, including the higher one for people under 18 ([`LL-044`](LESSONS-LEARNED.md)).

### Added ([#68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- **Coach fine-tunes your plan with AI** ([#65](https://github.com/KushB13/Calorie-Tracker/issues/65)). At the end of setup, and under Change plan on Train, AI reads your answers and suggests up to four exercise swaps, with reasons, and three tips. It can only pick swaps the app already checked for your gear and sore joints, and never changes your calories. You can turn its changes off. If it's slow or fails, the app's own plan stands.
- Coach's chat, the day summary, recovery notes, weekly check-in, meal ideas and the AI planner now know your setup answers. Your name, email and date of birth are left out of that list.
- Setup answers that did nothing before now count:
  - **How many meals you eat** and **what is hardest about eating well** change the meal Coach suggests on Today.
  - **Walking more** sets your step goal. **How often you weigh in** sets the weigh-in habit's target.
  - **Cardio you like** comes first when you add cardio. **Carbs around training** shows on Train.
  - **Measuring waist and arms** decides if weigh-in asks for them. **New to tracking** hides the calories-only shortcut.

### Changed ([#68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- The AI planner keeps game days free, leaves out exercises that bother your sore joints, and sets sets and reps for each exercise.

### Removed ([#68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- Three setup questions nothing could use: when you train, supplements, and building calories up slowly.

### Fixed ([#68](https://github.com/KushB13/Calorie-Tracker/pull/68))
- The AI planner no longer offers exercises you have no gear for when only a few fit ([`LL-042`](LESSONS-LEARNED.md)).

### Added ([#67](https://github.com/KushB13/Calorie-Tracker/pull/67))
- **Training built from your answers** ([#64](https://github.com/KushB13/Calorie-Tracker/issues/64)). Your gear, sport, position, season, practice and game days, time, experience, sore joints and effort now decide your split, exercises, sets, reps and training days.
- Setup asks where you train, what you have there, your sport (15 to pick from, or type your own), your position, and your practice and game days.
- Coach picks the split (full body, upper / lower, or push / pull / legs), says why, and you can switch it.
- **Your training** sheet on Train, under Change plan: change any answer, see the new week and the reasons for it, then use it or undo it. People with an older plan get an offer to answer the new questions. Nothing changes until they say so.
- Nine more exercises for home, such as the dumbbell floor press and bent-over row.

### Changed ([#67](https://github.com/KushB13/Calorie-Tracker/pull/67))
- A workout starts with its own sets, reps and effort, and with the weight you used last time. The first time, it's a careful guess for your size and experience, never above your heaviest dumbbell.
- If you switch gym, exercises you can't do there are changed for ones you can, and Train says so.

### Fixed ([#67](https://github.com/KushB13/Calorie-Tracker/pull/67))
- Plans no longer include exercises you don't have the gear for ([`LL-039`](LESSONS-LEARNED.md)).
- Asking for 5, 6 or 7 days now gives that many workouts ([`LL-039`](LESSONS-LEARNED.md)).
- Suggested answers in setup follow what you said earlier ([`LL-040`](LESSONS-LEARNED.md)).
- Answers and plan details you take out no longer come back after a reload ([`LL-041`](LESSONS-LEARNED.md)).

### Changed ([#63](https://github.com/KushB13/Calorie-Tracker/pull/63))
- **Every screen redesigned around layers of rock** ([#54](https://github.com/KushB13/Calorie-Tracker/issues/54), [#55](https://github.com/KushB13/Calorie-Tracker/issues/55), [#57](https://github.com/KushB13/Calorie-Tracker/issues/57), [#58](https://github.com/KushB13/Calorie-Tracker/issues/58), [#59](https://github.com/KushB13/Calorie-Tracker/issues/59)). Cards are gone. A screen opens with one big number or name, then full-width layers of data, then ground that gets darker as you scroll:
  - **Today:** meals stack up toward the target. Coach's idea for the next meal rests on top as a dotted layer.
  - **Food:** the week is one stream you tap to change day. Each meal is a band of its own protein, fat and carbs. Water is a level that rises.
  - **Train:** the session's exercises are layers, with Start session right below. In a workout, each exercise fills as its sets are done, and the rest timer sits above the bottom bar.
  - **Plan:** the weekly check-in is a sunrise that becomes the button on the day.
  - **Trends, Profile, Customize, sign-in, setup and every sheet** follow the same rules.
- Tabs are now **Today, Food, Train and Plan**.
- Plain words throughout, such as "daily burn", "reps left" and "lighter week".
- Setup shows a strip of layers that thickens as you answer, instead of a question count.
- `docs/design.md` is rewritten from scratch for this design only.

### Fixed ([#63](https://github.com/KushB13/Calorie-Tracker/pull/63))
- Starting a workout from Today opens the session planned for that day, not always the first in the plan ([`LL-033`](LESSONS-LEARNED.md)).
- The rest timer no longer covers the top of the workout screen ([`LL-034`](LESSONS-LEARNED.md)).
- Coach's next-meal idea leaves out foods that clash with your saved allergies, such as almonds for tree nuts, and checks what's in your recipes ([`LL-038`](LESSONS-LEARNED.md)).
- New screens open at their top, going back returns to where you were, and tapping the current tab leaves a deeper screen ([`LL-037`](LESSONS-LEARNED.md)).
- Daily burn is the same number on Today, Plan and Trends ([`LL-035`](LESSONS-LEARNED.md)).
- Sleeping under 6 hours now slows the pace of weight loss, as setup always said it would ([`LL-036`](LESSONS-LEARNED.md)).

### Removed ([#63](https://github.com/KushB13/Calorie-Tracker/pull/63))
- The setup question about syncing a health app, because there is no such feature.
- Cards, rings and icon sets of the old look, and their styles. Tests of the old look were replaced by tests of the new one that check at least as much.

### Changed ([#62](https://github.com/KushB13/Calorie-Tracker/pull/62))
- **New look, step 2 of 8: Coach replaces Pixel Buddy** ([#56](https://github.com/KushB13/Calorie-Tracker/issues/56)). The AI helper is now simply Coach, with no name, face or character:
  - **One place to find it:** a Coach button at the top right of every tab. It never floats over content.
  - **Your day stays in view:** Coach slides up under calories left and a band of layers showing what you've eaten. Both change live when Coach changes something.
  - **Clearer changes:** each one shows the new value, the old value and an Undo button.
  - **Calmer when AI is unavailable:** Coach says what it can still do. AI errors across the app no longer show key names, model names or status codes.
- The AI's instructions describe a plain coach instead of a pixel character. Keys, models and requests are unchanged.
- Logging a meal by text or photo is confirmed by a short message above the bottom bar, instead of by the pet.
- **Log Food** at the top of Food Log is now a plus button, to make room for Coach.

### Removed ([#62](https://github.com/KushB13/Calorie-Tracker/pull/62))
- Pixel Buddy: the roaming robot, all five characters, the character picker and its settings. Food, workout and plan data are not affected.
- Tests for the removed sprites, picker and roaming. New tests check the Coach button on every tab, focus, undo, 320px phones, that technical details never show, and that nothing of the pet is left.

### Fixed ([#62](https://github.com/KushB13/Calorie-Tracker/pull/62))
- Coach now uses the training-day target on scheduled training days, so its calories left match Dashboard ([`LL-031`](LESSONS-LEARNED.md)).
- Asking Coach to change calories now changes training-day and rest-day targets too, so today's number moves. Turning calorie cycling on or off in Profile does the same ([`LL-032`](LESSONS-LEARNED.md)).
- Turning calorie cycling on can no longer set a rest day below your safe minimum on accounts that have none saved ([`LL-032`](LESSONS-LEARNED.md)).
- Coach chat is cleared when a different account signs in ([`LL-030`](LESSONS-LEARNED.md)).

### Changed ([#61](https://github.com/KushB13/Calorie-Tracker/pull/61))
- **New look, step 1 of 8: Strata foundation** ([#53](https://github.com/KushB13/Calorie-Tracker/issues/53)). The app has its own visual identity instead of one modelled on another product:
  - **Colours:** dark aubergine surfaces, with one colour each for protein, fat and carbs. About 1,700 colours that were written into individual components now come from one file, `src/styles/tokens.css`.
  - **Typeface:** one font, Mona Sans, replaces three. It ships with the app, so nothing is requested from Google Fonts.
  - **Wording:** titles and labels are in sentence case instead of all capitals.
  - **Motion:** tabs settle in, switches slide, and sheets slide away when closed instead of vanishing. All of it respects the reduced-motion setting.
  - **Bottom bar, logo and favicon** redrawn. The logo is a stone with three macro layers.
- Rewrote [`docs/design.md`](design.md) and added the redesign steps to [`docs/ROADMAP.md`](ROADMAP.md).

### Fixed ([#61](https://github.com/KushB13/Calorie-Tracker/pull/61))
- Bottom sheets now follow your finger when you drag them down to close ([`LL-029`](LESSONS-LEARNED.md)). Before, the sheet stayed still until you let go.

### Infrastructure ([#61](https://github.com/KushB13/Calorie-Tracker/pull/61))
- Added `@fontsource-variable/mona-sans` (the font files, SIL Open Font License).
- Added tests for text contrast on every surface, hard-coded colours, missing colour tokens, third-party fonts and reduced motion, plus a browser test for dragging sheets. Tests that pinned the old colours and capital-letter titles now check the new design, and title checks look for the actual heading.

## 2026-12-21

### Infrastructure ([#52](https://github.com/KushB13/Calorie-Tracker/pull/52))
- Synced [`docs/ROADMAP.md`](ROADMAP.md) with all shipped PRs and linked open backlog issues ([#43](https://github.com/KushB13/Calorie-Tracker/issues/43)):
  - Moved shipped Phase 4 items ([#20](https://github.com/KushB13/Calorie-Tracker/issues/20)–[#25](https://github.com/KushB13/Calorie-Tracker/issues/25) via PRs [#29](https://github.com/KushB13/Calorie-Tracker/pull/29)–[#34](https://github.com/KushB13/Calorie-Tracker/pull/34)) and audit/polish deliveries ([#35](https://github.com/KushB13/Calorie-Tracker/issues/35)–[#39](https://github.com/KushB13/Calorie-Tracker/issues/39) via PRs [#47](https://github.com/KushB13/Calorie-Tracker/pull/47)–[#51](https://github.com/KushB13/Calorie-Tracker/pull/51)) into the Shipped section, and updated active-sprint instructions from Phase 3 to Phase 4.
  - Linked remaining open Phase 4 parity issues ([#40](https://github.com/KushB13/Calorie-Tracker/issues/40)–[#42](https://github.com/KushB13/Calorie-Tracker/issues/42)), this doc sync ([#43](https://github.com/KushB13/Calorie-Tracker/issues/43)), and Phase 5 future issues ([#44](https://github.com/KushB13/Calorie-Tracker/issues/44)–[#46](https://github.com/KushB13/Calorie-Tracker/issues/46)).
  - Clarified canonical `#181818` vs `#1B1B1B` canvas roles and `#50B87F` (`--color-ruler-green`) vs retired `#65C486` in [`docs/design.md`](design.md) §2 and §4 (matching `src/styles/tokens.css` and post-PR-#50 components).

### Fixed ([#51](https://github.com/KushB13/Calorie-Tracker/pull/51))
- Completed **Phase 4 Accessibility, Reduced-Motion Audit & Expanded E2E Smoke Coverage** ([#39](https://github.com/KushB13/Calorie-Tracker/issues/39)):
  - **Reduced Motion (`prefers-reduced-motion: reduce`):** Paused Tailwind `animate-pulse`, `animate-spin`, `animate-bounce`, and `animate-ping` utilities in `src/index.css` and skipped `HorizontalRulerDial` momentum inertia rAF loops via shared `prefersReducedMotion()` (`src/utils/a11y.ts`).
  - **Modal & Sheet Accessibility:** Added a shared `useModalFocusTrap` hook (`src/components/ui/useModalFocusTrap.ts`) with nested-modal guards, initial focus, `Tab`/`Shift+Tab` trapping, focus restoration on close, `Escape` handling, and body scroll locking across `BottomSheetModal` (plus 1:1 pointer drag-to-dismiss on the drag handle) and `FoodLoggerSheet` (placed strictly above the early return per `LL-027`).
  - **ARIA Semantics, Labels & Keyboard Navigation:** Added `aria-current="page"` and `role="img"` in `AppShell`; linked labels via `htmlFor`/`id` and added `role="alert"` / `aria-live` in `AuthGate`; added `role="tablist"`/`tab`/`aria-selected` + roving Arrow/Home/End navigation to `SegmentedControl` and `FoodLoggerSheet` (plus `aria-pressed` on meal slot chips); added `role="radiogroup"`/`radio`/`aria-checked` and `aria-pressed` in `OnboardingWizard`; added `aria-expanded` and filter label in `MicronutrientPanel`; added `role="progressbar"` / `role="img"` in `SegmentedProgressBar` and `MacroRing`; added Pointer Events + Arrow/Home/End/Escape keyboard scrubbing to `InteractiveTelemetryChart` and `NutritionStackedChart`; added `aria-pressed` and full weekday `aria-label` on `HubScreen` day buttons; linked missing `htmlFor`/`id` / `aria-label` fields in `NumericKeypadStepper`, `ActiveWorkoutLogger`, `ProfileLabScreen` (plus `sr-only` photo file input), `WeighInModal`, `SplitArchitectModal`, `BarcodeScanner`, `NutritionScreen`, and `FoodLoggerSheet`; and handled `visualViewport` keyboard offsets in `BuddyChatScreen`.
  - **Cardio Steps Confirmation Fix (`LL-028`):** Fixed `CardioLoggerModal` immediately clearing its `Saved` confirmation when `updateSteps` echoed back into `syncKey`.
  - **Expanded Test Coverage:** Added `src/__tests__/issue39Accessibility.test.ts` (7 unit/contract tests) and expanded `e2e/smoke.spec.ts` with 8 new Playwright smoke flows (Pixel Buddy, Profile Lab, Strategy, Dashboard, Analytics, Fitness, full Onboarding + `stageIntro` Back, and reduced-motion + keyboard navigation — 30/30 passing).

### Fixed ([#50](https://github.com/KushB13/Calorie-Tracker/pull/50))
- Aligned **Dashboard**, **Food Log**, **Strategy**, **Fitness**, **Analytics**, **Pixel Buddy**, **Profile**, and **Onboarding** with `docs/design.md` tokens, tap-target floors, WCAG AA contrast, and adherence-neutral styling ([#38](https://github.com/KushB13/Calorie-Tracker/issues/38)):
  - **Tap Targets & Primitives (`36px` floor):** Enlarged `ActiveWorkoutLogger` RIR button hit targets to `36×36px` (wrapping crisp `22×22px` badges), Rest Timer `Skip` button, `NumericKeypadStepper` compact `−`/`+` buttons (`w-9`), `BuddyChatScreen` quick-prompt pills, `StrategyScreen` / `FitnessScreen` / `ActiveWorkoutLogger` badges, `OnboardingWizard` / `BlueprintSummary` back buttons (`w-10 h-10`), and inline AI Text edit inputs (`min-h-[36px]`, wider `grid-cols-3`). Added shared **`InvertedToggleSwitch`** (`48×28px` track inside `min-h-[36px]` hit area) and replaced native checkbox / non-spec / text-pill switches across `CustomizeDashboardScreen`, `FoodLoggerSheet`, `OnboardingWizard`, and `ProfileLabScreen`. Upgraded `SegmentedControl` with a smooth sliding `#FFFFFF` pill thumb.
  - **Colors, Contrast & Adherence-Neutrality:** Removed non-RIR red styling from delete/discard buttons across `FitnessScreen`, `WorkoutHistoryDetailModal`, and `ActiveWorkoutLogger` (reserving `#EF4444` strictly for `0–1 RIR` badges); fixed WCAG AA contrast on `CheckInCountdownHero` (`"it's time"` `#595959` on `#FFFFFF`); updated `HubScreen` PR badge to `#F8D053` and Energy Balance to vertical `#5B9DF9` bars + dashed `#E87E5D` line; neutralized `TapeMeasurementsCard` deltas, `held` check-in statuses, and `BodyHealthScoreCard` calorie scoring (removed symmetric `Math.abs` penalty); and standardized upper hero canvases (`--bg-canvas` `#181818`), ruler accents (`#50B87F`), and neutral/overflow tokens across `src/components/`.
  - **Layout & Overflow Polish:** Repositioned `Weekly Nutrition` target tick lines to `78%` height so bars rise cleanly above target; tightened `MacroColumnsGrid` labels (`101P` / `71F` / `272C`) to prevent wrapping at `360px`; anchored `NutritionStackedChart` tooltips inside chart bounds; clamped `BuddyRoamer` speech bubbles at frame edges; added a sticky `48px` session top bar and `68×68px` monogram carousel cards in `ActiveWorkoutLogger`; widened `WorkoutHistoryDetailModal` set labels (`w-14`) and `PlateCalculatorModal` chips (`min-w-[36px]`); added meal group `P/F/C` totals, `32×32px` food category illustrations, and Day Quick Estimate `Clear` button in `NutritionScreen`; scoped the `FoodLoggerSheet` pinned search bar to the Search tab with empty-search CTA, recipe AI error banner, and quick-log toast feedback; and cleaned up `QuickActionDock` tooltip copy.

### Fixed ([#49](https://github.com/KushB13/Calorie-Tracker/pull/49))
- Redesigned **AI Meal Photo** results and fixed photo-flow bugs ([#35](https://github.com/KushB13/Calorie-Tracker/issues/35)):
  - **Meal Title & Explanation (`analyzeFoodPhoto`):** AI photo analysis now returns a cohesive `mealTitle`, concise plain-English `explanation`, and optional `aiConfidence` (with deterministic fallbacks derived from detected items when offline or missing).
  - **Redesigned Photo Results Layout (`FoodLoggerSheet`):** Moved the editable Meal Title, Explanation, portion multiplier chips (`0.5× / 1× / 1.5× / 2×`), and adherence-neutral Plan Fit Score card **above** the scooted-down, uncropped `aspect-video object-contain` photo preview with **Retake**, **Zoom**, and **Remove** controls, and replaced dual commit buttons with a single primary **`Log Meal • {kcal} kcal`** CTA.
  - **Food Log & Edit Persistence:** Extended `MealEntry` with optional `mealGroupTitle`, `aiExplanation`, `foodScore`, `aiConfidence`, and a budget-clamped thumbnail (`MAX_MEAL_THUMBNAIL_BYTES` = 18 KB, stored once per group). Logged AI-photo meals now render as cohesive `#222222` Food Log cards with expandable **AI Scan Details** inside `MealEditModal`.
  - **Quick-Action, State & Accessibility Fixes (`LL-026`):** Wired `Label Scan` to open directly in `nutrition_label` mode; cleared stale photo state on close/reopen and when switching `Meal Photo` ↔ `Label Scan` (with stale-response request guards); disabled commit CTAs while refining; used `sr-only` file inputs; bumped inline photo edit inputs to `36px`; replaced the top-pill `🥣` emoji with a monochrome SVG icon; and corrected the `drawSourceToJpeg1024` fill comment.

### Fixed ([#48](https://github.com/KushB13/Calorie-Tracker/pull/48))
- Fixed analytics calculation, stale modal state, workout logging, and food-log edge-case bugs ([#37](https://github.com/KushB13/Calorie-Tracker/issues/37)):
  - **Analytics & Telemetry:** Prevented quick-add double-counting in stacked Nutrition bars when a day estimate is set; aligned `6M`/`1Y`/`All` date windows across Weight Trend, Expenditure, and Nutrition; synced `AnalyticsScreen` with `initialView` changes; rendered hollow square `Holding` nodes matching the Expenditure legend; used the user's hydration target in `BodyHealthScoreCard` with live same-day pillar updates; refreshed `TrendForecastCard` on same-day changes; replaced the flat Dashboard Expenditure band with real `fluxLow`/`fluxHigh` polygons; and displayed real workout timestamps in the Dashboard timeline.
  - **Food Log & Nutrition Modals:** Synced `loggedHour` on reopen and `dayQuickEstimateKcal` on date switches; isolated AI loading/notice states across AI Text, AI Photo, and Recipes tabs; preserved edited item indices on delete; introduced `ClearableNumberInput` and mobile-friendly `NumericKeypadStepper` drafts; preserved customized serving labels; reopened `MealEditModal` on the meal's logged unit; guarded `BarcodeScanner` against unmount camera races; prevented `GapCloserModal`/`WeeklyCheckInModal` re-fetches while open (plus cleared close timer, deduplicated keys, bumped confidence ring to `96px`, added `kcal` unit); fixed Imperial hydration goal round-trip drift; and showed the selected date in `MicronutrientPanel`.
  - **Fitness, Strategy, Profile, Onboarding & Pixel Buddy:** Made `Apply Deload Week` idempotent with `Undo` persisted per session; added inline confirmations for discarding workouts and removing exercises; preserved completed warmups and skipped rest timers on supersets; targeted the active working set in Plate Calculator; resolved custom exercises properly inside `ActiveWorkoutLogger`; synced/reset `SplitArchitectModal` and `ExerciseLibraryModal` on reopen; formatted dates and kept `CardioLoggerModal` open after saving steps; allowed clearing optional `WeighInModal` fields with min/max bounds; added `startedAt` sorting tie-breakers; displayed the real program start date on Strategy; removed the premature onboarding skip button and allowed clearing the last multi-select chip; moved Pixel Buddy chat messages and undo snapshots to `useBuddyStore` with unit-aware hydration/prompts and custom library undo restore; cleared `ProfileLabScreen` toast timers and fixed split preset matching; generated unique SVG gradient IDs in `ObsidianLogo`; and removed a dead ternary in `BuddyPickerGrid`.

### Fixed ([#47](https://github.com/KushB13/Calorie-Tracker/pull/47))
- Fixed 6 critical data-integrity bugs ([#36](https://github.com/KushB13/Calorie-Tracker/issues/36)):
- **Custom exercises Firestore sync (`LL-015`):** Signed-in Firebase accounts now sync, delete, and hydrate `users/{uid}/customExercises` across reloads and devices.
- **Profile unit-toggle draft drift (`LL-016`):** Re-synced `ProfileLabScreen` drafts whenever units or `userDoc` values change so switching `lbs ↔ kg` never corrupts `goalWeightKg` on save.
- **AI meal item gram edits (`LL-017`):** Changing `Grams` on AI Photo or AI Text items now preserves per-100g density and scales calories, macros, and micronutrients proportionally.
- **Omega-3 key mismatch (`LL-018`):** Standardized on `ala_omega3` (with legacy `omega_3_ala` read fallback) across AI Photo analysis, Nutrition Facts, and Profile pinned micronutrients.
- **Split Architect custom exercises (`LL-019`):** Removed the built-in-only filter so valid custom exercises are kept in AI-generated splits.
- **Progress photo storage guard (`LL-020`):** Downscaled progress photos to stay within a safe 280 KB byte budget, guarded Demo `localStorage` headroom, and added calm visible error feedback instead of silently dropping writes.

---

## 2026-12-19

### Added — Active Workout Logger parity, history detail modal, cardio CRUD, and custom exercise CRUD ([#34](https://github.com/KushB13/Calorie-Tracker/pull/34))
- Added a live `JetBrains Mono` elapsed session timer, horizontal exercise thumbnail carousel, inline **Info**/**Targets** (with 1-tap overload apply) panels, guided **Superset / Myorep / Partial** grouping UI, per-set **Previous** column with 1-tap copy, corner-docked color-coded circular **RIR** badges, and per-exercise **Notes** input in `ActiveWorkoutLogger`. ([#24](https://github.com/KushB13/Calorie-Tracker/issues/24))
- Added `WorkoutHistoryDetailModal` for inspecting completed workouts and guarded workout deletion with inline confirmation on `FitnessScreen` (plus custom exercise lookup when launching splits).
- Fixed `CardioLoggerModal` stale step count on reopen/date switch (`LL-014`) and added a **Logged Cardio Sessions** list with per-session delete.
- Expanded `ExerciseLibraryModal` custom exercise form with multi-select equipment chips, rep range, rest time presets, compound toggle, and coaching cues, plus **Edit / Delete** controls for saved custom exercises (`deleteCustomExercise`).

## 2026-12-18

### Added — In-place meal editing, Favorites/Recents, multi-unit servings, and Recipe/Custom Food CRUD ([#33](https://github.com/KushB13/Calorie-Tracker/pull/33))
- Added **in-place meal editing** (`MealEditModal`) when tapping any logged meal card in Food Log to adjust serving size, unit, meal slot, or logged hour while preserving 84 micronutrients. ([#20](https://github.com/KushB13/Calorie-Tracker/issues/20))
- Replaced hardcoded starter favorites with persisted **user-pinned Favorites** (`userDoc.favoriteFoodIds`) and **Recent & Frequent** foods computed from daily logs (`computeRecentAndFavoriteFoods`).
- Added **multi-unit serving entry** (`g`, `serving`, `oz`, `cup`, `tbsp`) in `FoodLoggerSheet` and `MealEditModal`.
- Included saved `customRecipes` in `searchFoods()`, added parsed ingredient editing/removal and `aiNotice` display on the **Recipes** tab, and added Edit/Delete controls for saved Custom Foods and Recipes (with Firestore delete helpers).
- Added pre-commit inline Edit/Remove for **AI Text** parsed items and a **"Create Custom Food with this barcode"** CTA in `BarcodeScanner` when a UPC lookup is not found.

### Added — Customize Dashboard and real historical Expenditure sparkline ([#32](https://github.com/KushB13/Calorie-Tracker/pull/32))
- Added the **Customize Dashboard** sub-screen to toggle and reorder **Primary Focus** widgets, **Insights & Analytics** cards, and **Nutrition** bars (including per-bar `Consumed / Remaining` modes), saved in `userDoc.dashboardConfig`. ([#25](https://github.com/KushB13/Calorie-Tracker/issues/25))
- Added **7-Day Steps**, **Closer Look at Your Macros**, and **Tape Measurements** cards to the Dashboard.
- Replaced the synthetic linear Expenditure sparkline with real historical daily TDEE values (`computeHistoricalTDEESeries`), also used for the Energy Balance expenditure baseline.

### Added — Deep Analytics sub-screens ([#31](https://github.com/KushB13/Calorie-Tracker/pull/31))
- Expanded Analytics into three dedicated sub-screens per `docs/design.md`: **Weight Trend** (with Y-axis bounds toggle), **Expenditure** (real historical daily TDEE curve, shaded Flux Range, and `3-day / 7-day / 14-day` change rows), and **Nutrition** (stacked vertical bars for Carbs, Fat, Protein, and Quick-Add kcal with quick `+` logging). ([#23](https://github.com/KushB13/Calorie-Tracker/issues/23))
- Added the **`Chart Averaging` (`D / W / M`)** bottom sheet across all three analytics sub-screens.
- Replaced flat TDEE lines in `Expenditure vs. Volume` with real historical daily TDEE points.

### Added — Strategy countdown hero and goal action bar ([#30](https://github.com/KushB13/Calorie-Tracker/pull/30))
- Added a horizontal goal action bar below the **Strategy** header with **Check In Early**, **New Goal**, and **Edit Goal** buttons wired to `WeeklyCheckInModal` and a new `GoalEditorModal` using `HorizontalRulerDial` controls. ([#22](https://github.com/KushB13/Calorie-Tracker/issues/22))
- Replaced the static `CHECK IN` circle with a **dual-ring concentric countdown hero** showing Goal progress (green outer ring), Check-In countdown (white inner ring), and days remaining until your next check-in, transforming into the breathing white `CHECK IN` circle when due.
- Kept the bottom-nav Strategy notification dot in sync with the hero readiness state.

### Added — Daily hydration goal bar ([#29](https://github.com/KushB13/Calorie-Tracker/pull/29))
- Added a **Hydration** card to the Food Log Timeline with a daily progress bar, decrement/undo button, unit-aware quick-add presets (`+8 / +16 / +24 fl oz` in Imperial, `+250 / +500 / +750 ml` in Metric), and an inline **Custom** panel to log any amount or update your daily water goal. ([#21](https://github.com/KushB13/Calorie-Tracker/issues/21))
- Water targets are stored canonically in `ml` and convert cleanly to `fl oz` at display boundaries.

### Fixed ([#28](https://github.com/KushB13/Calorie-Tracker/pull/28))
- Fixed 5 audit bugs ([#19](https://github.com/KushB13/Calorie-Tracker/issues/19)):
  - **Plate Calculator** now updates its target weight whenever you open it for a different exercise.
  - **Custom exercises** are now resolved properly when launching splits, viewing the Training Block, and previewing splits in Split Architect (no longer dropped or shown as raw IDs).
  - **Onboarding Back button** on stage intro screens now steps back to the previous step/summary instead of advancing forward (and hides on initial `Basics` when cancel is unavailable).
  - **Pixel Buddy** now automatically hides whenever any bottom sheet or modal (`BottomSheetModal`, `FoodLoggerSheet`) is open—including modals owned by child screens like `GapCloserModal`.
  - **Profile tap targets:** raised the `Photo` upload label (and adjacent `Log` button) and allergy chip remove buttons to the `36px` minimum height/hit area with clear labels.

---

## 2026-12-13

### Infrastructure — Full Application Audit & Competitor Backlog ([#27](https://github.com/KushB13/Calorie-Tracker/pull/27))
- Completed a full screen-by-screen, button-by-button audit and comparison against MacroFactor, MyFitnessPal, Cronometer, and Strong/Hevy. ([#26](https://github.com/KushB13/Calorie-Tracker/issues/26))
- Created GitHub backlog issues [#19](https://github.com/KushB13/Calorie-Tracker/issues/19)–[#25](https://github.com/KushB13/Calorie-Tracker/issues/25) covering discovered bugs (`PlateCalculator` weight sync, custom exercise split lookup, Onboarding `stageIntro` Back button, `BuddyRoamer` modal overlay, tap-target floors) and parity features (in-place meal editing, user favorites/recents, multi-unit servings, hydration goals, Strategy countdown hero, deep analytics sub-screens, active workout history/timer/cardio/custom exercises, and Customize Dashboard).
- Updated [`docs/ROADMAP.md`](ROADMAP.md) (Phase 3 & Phase 4) and [`docs/PRD.md`](PRD.md) (US-C1, US-C2, US-C4, US-E1, US-E2) to reflect the prioritized backlog.

### Infrastructure — Product, Architecture & Roadmap docs ([#18](https://github.com/KushB13/Calorie-Tracker/pull/18))
- Added [`docs/PRD.md`](PRD.md) defining product vision, target users, user stories, acceptance criteria, and explicit out-of-scope boundaries. ([#17](https://github.com/KushB13/Calorie-Tracker/issues/17))
- Added [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) mapping folder structure, tech stack, Firestore schema, state management, and 3-channel AI/API communication (keeping [`docs/design.md`](design.md) purely UI/UX).
- Added [`docs/ROADMAP.md`](ROADMAP.md) breaking the PRD into shipped phases, active sprint issues (#4, #5, #6), and future milestones.
- Synced [`docs/development-workflow.md`](development-workflow.md), [`docs/design.md`](design.md), [`docs/prompt.md`](prompt.md), [`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md), [`README.md`](../README.md), and AI instruction files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`) so every document cross-references the others by role.
- Updated AI testing policy across [`docs/development-workflow.md`](development-workflow.md) and all AI instruction files: run fast local checks (`typecheck`, `test`, `build`) before pushing and skip `test:e2e` locally unless debugging a CI E2E failure or editing `e2e/`; GitHub Actions CI runs the full suite, and AI assistants must fix any CI failure and update affected docs on the PR.

---

## 2026-12-12

### Added — Fitness muscles and training block ([#16](https://github.com/KushB13/Calorie-Tracker/pull/16))
- New **Target Muscles** strip on Fitness: one card per muscle trained in the last 7 days. Each
  card has a body outline with that muscle highlighted, how many exercises hit it, and how many
  sets it got. ([#6](https://github.com/KushB13/Calorie-Tracker/issues/6))
- New **Training Block** section: for each planned exercise, Week 1, Week 2 and Week 3 cards show
  the sets, rep range and a coloured reps-in-reserve (RIR) badge. Effort builds across the block,
  from 3 RIR to 2 RIR to 1 RIR.

### Added — Food Log days ([#15](https://github.com/KushB13/Calorie-Tracker/pull/15))
- The Food Log has a **`< Today >` date stepper** and a **7-day strip**. Each day has a blue ring
  showing how much of its calorie target was eaten. Tap a day, or step back, to view a past day.
  Food logged while a past day is selected is saved to that day. Future days can't be selected.
  ([#5](https://github.com/KushB13/Calorie-Tracker/issues/5))
- Changing day clears any selected meals, and Copy/Move now targets the day after the one you are viewing.

### Added — Dashboard habits ([#14](https://github.com/KushB13/Calorie-Tracker/pull/14))
- The Dashboard now shows today's date above its title, for example `SATURDAY, DECEMBER 12`.
- New **Habits** section on the Dashboard with three 30-day heatmaps: **Weigh-In**, **Food Logging**
  and **Training**. Each shows how many of the last 7 days were done. They are built from what you
  have already logged, so nothing new needs entering. ([#4](https://github.com/KushB13/Calorie-Tracker/issues/4))

---

## 2026-12-10

### Fixed ([#13](https://github.com/KushB13/Calorie-Tracker/pull/13))
- The "Search for a food" bar now appears only on **Food Log**, as `docs/design.md` specifies.
  It no longer shows on Dashboard and Strategy. ([#12](https://github.com/KushB13/Calorie-Tracker/issues/12))

### Infrastructure — Lessons-learned log ([#11](https://github.com/KushB13/Calorie-Tracker/pull/11))
- New `docs/LESSONS-LEARNED.md`: every bug's symptoms, root cause, fix, how to spot it again and
  how it's prevented, seeded with the 8 bugs fixed so far. ([#10](https://github.com/KushB13/Calorie-Tracker/issues/10))
- `docs/development-workflow.md` §14: search the log before fixing a bug, and add or update an
  entry with every bug fix. Also added to the Golden Rules, PR requirements, Do list and the AI
  assistant guide.
- AI instruction files, the Bug report template and the README point to the log; CI fails if the
  instruction files stop referencing it.

### Fixed ([#9](https://github.com/KushB13/Calorie-Tracker/pull/9))
- AI key errors now say **why** Google refused a key (for example "API key not valid" or
  "referer blocked") and which setting to check. Before, the app's backup endpoint replaced the
  real reason with an unrelated "API not enabled" error. ([#8](https://github.com/KushB13/Calorie-Tracker/issues/8))
- An invalid key now fails after one request instead of retrying every fallback model.
- Keys pasted with surrounding quotes (a common mistake in hosting dashboards) now work.

### Infrastructure — GitHub Issues ([#7](https://github.com/KushB13/Calorie-Tracker/pull/7))
- GitHub Issues set up for tracking work: **Bug report** and **Feature request** issue
  templates, `feature` / `design` / `infra` labels, and issues for the deferred redesign
  sections ([#4](https://github.com/KushB13/Calorie-Tracker/issues/4), [#5](https://github.com/KushB13/Calorie-Tracker/issues/5), [#6](https://github.com/KushB13/Calorie-Tracker/issues/6)). `docs/development-workflow.md` §12 explains how to use them; pull requests now link
  their issue with `Closes #<number>`.
- New **Changelog updated** CI check: a pull request fails unless it updates this file
  (a `skip-changelog` label exists for rare exceptions).
- `docs/development-workflow.md` gains a "How It Works" overview, the changelog rule in the
  Golden Rules, step-by-step and Do/Don't lists, an accurate §10 describing the active `main`
  ruleset, and §13 "Working With AI Assistants".

### Infrastructure ([#3](https://github.com/KushB13/Calorie-Tracker/pull/3))
- **Vercel deploys only after CI passes on `main`.** `vercel.json` turns off Vercel's automatic
  Git builds (no more pull-request preview builds or instant `main` builds). A new
  **Deploy to Vercel (production)** CI job runs only on pushes to `main`, only after
  *Typecheck, unit tests & build* and *Browser smoke tests* both pass, and deploys to production
  with the Vercel CLI. Reads the `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`
  secrets from the GitHub `production` environment, limited to `main`
  (see `docs/development-workflow.md` §11).
- CI runs on `main` are no longer cancelled by newer pushes, so a deploy is never cut off midway.
- Added this changelog (`docs/CHANGELOG.md`).
- AI instruction files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`)
  now require reading **every document in `docs/`** before any action, and updating this
  changelog in every PR. CI now also fails if `docs/CHANGELOG.md` is missing or no longer
  referenced by the instruction files.

---

## 2026-12-09

### Changed — Design system alignment ([#1](https://github.com/KushB13/Calorie-Tracker/pull/1))
Visual-only pass aligning every screen with `docs/design.md`; no data, store, API or AI-key logic changed.
- Design tokens corrected: canvas `#181818`, secondary text `#B0B0B0`, hairline `#2A2A2A`,
  surface-3 `#343434`; added muted-text, RIR, banner and motion tokens.
- 12px minimum text size enforced everywhere (~175 places plus chart axis labels).
- Buttons and pills at least 36px tall with 13px labels; icon buttons have 36px tap targets.
- ~30 off-palette greys replaced with the spec's surface and border tokens.
- Inter with tabular numerals for all numbers; JetBrains Mono kept for workout timers only.
- Removed decorative uppercase eyebrows and truncated, redundant subtitles; replaced stacked PR
  pills with one gold "N PRs" badge and the "PINNED" pill with a pin icon.
- Pixel Buddy walks on its own dock ledge so it never covers content; 64px nav dock with a 48px
  `+` button that rotates 45°.
- Active workout table: 42px inputs, 26px white checkboxes, completed sets dimmed to 48%.
- AI error banner redesigned as a calm matte notice (same message and Retry behaviour).
- Spec motion timings: 280ms sheet slide, 150ms tab fade, 3.2s check-in halo, button press
  detent, reduced-motion fallbacks.

### Fixed ([#1](https://github.com/KushB13/Calorie-Tracker/pull/1))
- Bottom sheets (Food Logger, etc.) rendered underneath the bottom nav with Pixel Buddy on top.
  Screen enter animations left a CSS `transform` that trapped `position: fixed` sheets.
- Remaining small tap targets found by a rendered design audit: Dashboard carousel dots,
  "+ Weigh-In", the search bar's tappable area, Strategy "Weight Trend" link, "Show password".

### Infrastructure — CI & workflow rules ([#2](https://github.com/KushB13/Calorie-Tracker/pull/2))
- GitHub Actions CI on every pull request and push to `main`: typecheck, 79 Vitest unit tests,
  production build, and 11 Playwright browser smoke tests (auth, onboarding, all tabs,
  navigation, Quick Capture, Food Logger, Profile, Weight Trend).
- `docs/development-workflow.md`: branch-per-change, PR-only, never commit to `main`,
  CI must be green, secrets handling, do/don't rules, conflict and revert procedures,
  branch-protection settings.
- AI instruction files `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`,
  plus a CI step that fails if any is missing or stops pointing at the rules.
- New scripts: `npm run typecheck`, `npm run test:e2e`.

---

## 2026-12-08

### Added
- Design system document uploaded as `docs/design.md` (Obsidian OS — MacroFactor mobile-first design system).
- 5-avatar Pixel Buddy, telemetry animations, AI Photo fix, and Gemini 400/404/503 hardening.
- AI food photo Nutrition Facts, Plan Score and refinement, and 3 Body Health Intelligence cards.
- AI Coach and Workout Coach given full live read/write control of the plan with workspace Undo.
- 3-channel Gemini AI routing (Chat, Nutrition, Intelligence keys) and 6 dynamic design.md AI add-ons.

### Changed
- Pixel Buddy chat routed to the Chat/Coach AI key with English replies, selective visuals and live plan editing.
- Visual cleanup, dead-code removal and visual-first telemetry upgrades.
- Removed "Coach Bot" / "Ask Coach" / model-name labels; polished insight cards with duotone `ObsidianIcons`.

### Fixed
- AI Photo Scan black-screen crash; hardened Gemini retries and JSON mode; per-key error banners.
- AI Coach and Workout Coach auto-scroll to the newest message on submit.

---

## 2026-12-07

### Added
- Project scaffold, docs, Obsidian design system and Firebase offline sync.
- Core telemetry engines, 84-micronutrient and 126-exercise datasets, and unit tests.
- Dynamic 30+ question onboarding wizard, app shell and central command hub (later expanded to 48 nodes).
- Nutrition wing: adaptive check-ins, multi-modal food logger and 84-micronutrient telemetry.
- Fitness wing, Workout Coach bot, analytics charts and Profile Lab.
- Obsidian brand SVG, duotone icons, gesture-isolated dials and wheels, Hub Energy Balance,
  Strategy Collaborative adjusters and Custom Food Builder.
- Live Firebase AuthGate; public Firebase web config fallback for zero-setup local runs.
- AI Coach, meal text parser and vision OCR moved to Gemini 3.5 Flash-Lite with multi-turn context
  and automatic fallback; Workout Coach drawer upgraded to full multi-turn chat.

### Changed
- Entire app and 3-stage questionnaire redesigned to match the MacroFactor mobile-first UI.
- AuthGate defaults to Create Account and redirects unknown users from Sign In.
- Unbounded display header font restored; AI Coach layout matched to Dashboard and Strategy.
- Onboarding supports ages 5–110 with full questionnaire calibration.

### Fixed
- Confidence ring overflow; raw markdown asterisks removed from AI Coach replies.
- Mobile bottom tab bar, sticky desktop rail, chart ticks and metabolic badge polish.
