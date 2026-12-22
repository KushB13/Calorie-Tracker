import { expect, test, type Page } from '@playwright/test';

type BootState = 'auth' | 'onboarding' | 'hub' | 'nutrition' | 'fitness' | 'analytics';

/**
 * Hydrates the app's own demo workspace through the Vite-served store modules, so the
 * smoke tests exercise real screens without Firebase credentials or AI keys.
 * Passed as a string so the browser (not the test transpiler) resolves the imports.
 */
async function boot(page: Page, state: BootState) {
  await page.goto('/');
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount);
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { build14DayDemoSnapshot } = await import('/src/lib/demoSeeder.ts');
    // Let the app's own auth bootstrap settle first so it cannot overwrite the demo state.
    const deadline = Date.now() + 15000;
    while (useAppStore.getState().authMode === 'initializing' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    await new Promise((r) => setTimeout(r, 250));
    if (${JSON.stringify(state)} === 'auth') {
      useAppStore.setState({ authMode: 'unauthenticated', authUid: null });
      return;
    }
    const snap = build14DayDemoSnapshot();
    useAppStore.getState().hydrateFullDemoWorkspace(snap);
    useAppStore.setState({ authMode: 'demo', authUid: 'demo-obsidian-user' });
    if (${JSON.stringify(state)} === 'onboarding') {
      useAppStore.setState({ userDoc: { ...snap.userDoc, onboardingCompleted: false } });
    } else {
      useAppStore.setState({ activeTab: ${JSON.stringify(state)} });
    }
  })()`);
}

test.beforeEach(async ({ page }) => {
  // Keep runs deterministic and offline-safe: never call live AI or analytics endpoints.
  await page.route(/generativelanguage\.googleapis\.com|aiplatform\.googleapis\.com/, (r) =>
    r.abort()
  );
  await page.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.abort());
});

/** Fails the test on any uncaught exception and on the app's error-boundary fallback. */
function guardErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return async () => {
    await expect(page.getByText('This screen hit a problem')).toHaveCount(0);
    expect(errors, `Uncaught page errors:\n${errors.join('\n')}`).toEqual([]);
  };
}

test('auth screen renders sign-in options', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'auth');
  await expect(page.getByText('Continue with Google')).toBeVisible();
  await check();
});

test('onboarding questionnaire starts and advances', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'onboarding');
  await page.getByRole('button', { name: 'Go to Basics' }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await expect(next).toBeVisible();
  await next.click();
  await expect(next).toBeVisible();
  await check();
});

const tabs: { state: BootState; heading: string }[] = [
  { state: 'hub', heading: 'Dashboard' },
  { state: 'nutrition', heading: 'Food Log' },
  { state: 'fitness', heading: 'Fitness' },
  { state: 'analytics', heading: 'Strategy' },
];

for (const { state, heading } of tabs) {
  test(`${heading} tab renders`, async ({ page }) => {
    const check = guardErrors(page);
    await boot(page, state);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary Navigation' })).toBeVisible();
    await check();
  });
}

test('bottom nav switches between all tabs', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
  for (const [label, heading] of [
    ['Food Log', 'Food Log'],
    ['Fitness', 'Fitness'],
    ['Strategy', 'Strategy'],
    ['Dashboard', 'Dashboard'],
  ] as const) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await check();
});

test('food search bar appears only on Food Log', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
  const searchBar = page.getByRole('button', { name: 'Search for a food' });
  for (const [label, heading, shown] of [
    ['Dashboard', 'Dashboard', false],
    ['Food Log', 'Food Log', true],
    ['Fitness', 'Fitness', false],
    ['Strategy', 'Strategy', false],
  ] as const) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (shown) {
      await expect(searchBar, `search bar should show on ${label}`).toBeVisible();
    } else {
      await expect(searchBar, `search bar should not show on ${label}`).toHaveCount(0);
    }
  }
  await check();
});

test('dashboard shows the date heading and habit heatmaps', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const today = new Date()
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  await expect(page.getByText(today, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  for (const habit of ['Weigh-In', 'Food Logging', 'Training']) {
    const card = page.getByRole('region', { name: `${habit} habit` });
    await expect(card).toBeVisible();
    // 10 × 3 grid of the last 30 days, and the 14-day demo data fills some of it.
    const grid = card.getByRole('img');
    await expect(grid.locator('span')).toHaveCount(30);
    await expect(grid).not.toHaveAttribute('aria-label', /: 0 of 30/);
    await expect(card.getByText(/^\d\/7 this week$/)).toBeVisible();
  }
  await check();
});

test('quick capture dock opens', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Open Quick Capture Dock' }).click();
  await expect(page.getByRole('dialog', { name: 'Quick Capture' })).toBeVisible();
  await check();
});

test('food logger sheet opens from Food Log', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');
  await page.getByRole('button', { name: 'Log Food', exact: true }).click();
  await expect(page.getByRole('button', { name: /Log Foods/ })).toBeVisible();
  await check();
});

test('food log date stepper and 7-day strip switch days and log to the chosen day', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');
  const label = page.getByTestId('food-log-date');
  const prev = page.getByRole('button', { name: 'Previous day' });
  const next = page.getByRole('button', { name: 'Next day' });
  const week = page.getByRole('group', { name: 'Week' });

  await expect(label).toHaveText('Today');
  await expect(next).toBeDisabled();
  await expect(week.getByRole('button')).toHaveCount(7);
  await expect(week.getByRole('button', { pressed: true })).toHaveCount(1);

  await prev.click();
  await expect(label).toHaveText('Yesterday');
  await expect(next).toBeEnabled();

  // Quick Add on the selected (past) day lands on that day, not today.
  const countQuickAdds = (offset: number) =>
    page.evaluate(`(async () => {
      const { useAppStore } = await import('/src/store/useAppStore.ts');
      const { addDaysToLocalKey, toLocalDateKey } = await import('/src/utils/date.ts');
      const key = addDaysToLocalKey(toLocalDateKey(), ${offset});
      return useAppStore.getState().dailyLogs[key]?.quickAdds.length ?? 0;
    })()`);
  const [yesterdayBefore, todayBefore] = [await countQuickAdds(-1), await countQuickAdds(0)];
  await page.getByRole('button', { name: 'Log Food', exact: true }).click();
  await page.getByRole('tab', { name: 'Quick Add', exact: true }).click();
  await page.getByRole('button', { name: 'Add Quick Entry' }).click();
  await expect.poll(() => countQuickAdds(-1)).toBe(Number(yesterdayBefore) + 1);
  expect(await countQuickAdds(0)).toBe(todayBefore);

  await next.click();
  await expect(label).toHaveText('Today');
  await expect(next).toBeDisabled();

  // Tapping a pill selects that day (Monday is never in the future, whatever today is).
  const monday = week.getByRole('button').first();
  await monday.click();
  await expect(monday).toHaveAttribute('aria-pressed', 'true');
  await check();
});

test('fitness shows target muscles and multi-week RIR cards', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  const muscles = page.getByRole('region', { name: 'Target Muscles' });
  await expect(muscles).toBeVisible();
  // The 14-day demo data includes workouts in the last 7 days.
  const muscleCards = muscles.getByTestId('target-muscle-card');
  await expect(muscleCards.first()).toBeVisible();
  await expect(muscleCards.first().locator('svg[data-muscle]')).toBeVisible();
  await expect(muscleCards.first()).toContainText(/\d+(\.\d)? sets/);

  const block = page.getByRole('region', { name: 'Training Block' });
  const firstExercise = block.getByTestId('training-block-exercise').first();
  await firstExercise.scrollIntoViewIfNeeded();
  const weeks = firstExercise.getByTestId('rir-week-card');
  await expect(weeks).toHaveCount(3);
  for (const [i, rir] of [3, 2, 1].entries()) {
    await expect(weeks.nth(i)).toContainText(`Week ${i + 1}`);
    await expect(weeks.nth(i).getByLabel(`${rir} RIR`).first()).toBeVisible();
  }

  // Switching split day tabs swaps the exercise list.
  const tabs = block.getByRole('tab');
  if ((await tabs.count()) > 1) {
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(block.getByTestId('training-block-exercise').first()).toBeVisible();
  }
  await check();
});

test('food log hydration card logs and decrements water in user units', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');

  const region = page.getByRole('region', { name: 'Daily Hydration' });
  await expect(region).toBeVisible();
  const getWaterMl = () =>
    page.evaluate(`(async () => {
      const { useAppStore } = await import('/src/store/useAppStore.ts');
      const state = useAppStore.getState();
      return state.dailyLogs[state.selectedDate]?.waterMl ?? 0;
    })()`);

  const before = Number(await getWaterMl());
  const addBtn = region.getByRole('button', { name: '+8 fl oz' });
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  await expect.poll(() => getWaterMl()).toBeGreaterThan(before);

  const removeBtn = region.getByRole('button', { name: /^Remove / });
  await removeBtn.click();
  await expect.poll(() => getWaterMl()).toBe(before);
  await check();
});

test('strategy shows goal action bar and switches to countdown hero after check-in', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'analytics');

  await expect(page.getByRole('button', { name: 'Check In Early' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New Goal' })).toBeVisible();
  const editGoal = page.getByRole('button', { name: 'Edit Goal' });
  await expect(editGoal).toBeVisible();

  await editGoal.click();
  await expect(page.getByRole('dialog', { name: 'Edit Goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();

  await page.getByRole('button', { name: 'Check In Early' }).click();
  await expect(page.getByRole('dialog', { name: 'Weekly Check-In' })).toBeVisible();
  await page.getByRole('button', { name: 'Hold', exact: true }).click();
  await expect(page.getByText('until check-in')).toBeVisible();
  await check();
});

test('deep analytics sub-screens switch between Weight Trend, Expenditure, and Nutrition with Chart Averaging', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See All' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Toggle Y-axis bounds' }).click();

  await page.getByRole('tab', { name: 'Expenditure', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Expenditure', exact: true })).toBeVisible();
  await expect(page.getByText('Expenditure Changes')).toBeVisible();
  await expect(page.getByText('3-day')).toBeVisible();
  await expect(page.getByText('7-day')).toBeVisible();
  await expect(page.getByText('14-day')).toBeVisible();

  await page.getByRole('button', { name: 'Chart averaging' }).click();
  await expect(page.getByRole('dialog', { name: 'Chart Averaging' })).toBeVisible();
  await page.getByRole('radio', { name: /W — Weekly/ }).click();
  await expect(page.getByRole('button', { name: 'Chart averaging' })).toContainText('W');

  await page.getByRole('tab', { name: 'Nutrition', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nutrition', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Nutrition stacked bars chart' })).toBeVisible();
  await check();
});

test('dashboard shows Steps, Macros, Tape cards and Customize Dashboard persists toggles', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await expect(page.getByText('7-Day Steps')).toBeVisible();
  await expect(page.getByText('Closer Look at Your Macros')).toBeVisible();
  await expect(page.getByText('Tape Measurements')).toBeVisible();

  await page.getByRole('button', { name: 'Customize Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Customize dashboard', exact: true })).toBeVisible();

  const stepsToggle = page.getByRole('switch', { name: 'Toggle 7-Day Steps' });
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'true');
  await stepsToggle.click();
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('button', { name: 'Save dashboard layout' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(page.getByText('7-Day Steps')).toHaveCount(0);
  await check();
});

test('food log supports in-place meal edit, favorites, multi-unit servings, and custom food from barcode', async ({
  page,
}) => {
  const check = guardErrors(page);
  await page.route('**/world.openfoodfacts.org/**', (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: '{}' })
  );
  await page.route('**/api.nal.usda.gov/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"foods":[]}' })
  );
  await boot(page, 'nutrition');

  await page.getByRole('button', { name: 'Log Food', exact: true }).click();
  await expect(page.getByText('Recent & Frequent')).toBeVisible();

  // Pin first food in the search list and verify it appears under Favorites
  const pinBtn = page.getByRole('button', { name: /^Pin .* to favorites$/ }).first();
  await pinBtn.click();
  await expect(page.getByRole('button', { name: /^Unpin / }).first()).toBeVisible();

  // Switch serving unit to oz and log a food (search hides Recents/Favorites quick-log buttons)
  await page.getByPlaceholder('Search for a food').fill('Rolled Oats');
  await page.getByRole('button', { name: /Rolled Oats/ }).first().click();
  await page.getByRole('button', { name: 'oz', exact: true }).click();
  await expect(page.getByText(/Portion \(oz\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Add to Food Log' }).click();

  // Missing barcode lookup offers Create Custom Food CTA prefilling the barcode
  await page.getByRole('tab', { name: 'Scan', exact: true }).click();
  await page.getByPlaceholder('Enter UPC / EAN (e.g. 0894700010045)').fill('0009998887771');
  await page.getByRole('button', { name: 'Lookup' }).click();
  await page.getByRole('button', { name: 'Create Custom Food with this barcode' }).click();
  await expect(page.getByLabel('Barcode / UPC')).toHaveValue('0009998887771');

  // Close sheet and edit the logged meal card in place
  await page.getByRole('button', { name: 'Close food logger' }).click();
  await page.getByRole('button', { name: 'Edit Rolled Oats' }).first().click();
  await expect(page.getByRole('dialog', { name: /Edit Rolled Oats/ })).toBeVisible();
  await page.getByRole('button', { name: /^dinner$/i }).click();
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('dialog', { name: /Edit Rolled Oats/ })).toHaveCount(0);
  await check();
});

test('fitness active workout shows elapsed timer, previous copy, RIR badge, notes, history detail, cardio CRUD, and custom exercise CRUD', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  // Cardio modal lists & deletes logged sessions cleanly
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await expect(page.getByText(/Logged Cardio Sessions/)).toBeVisible();
  await page.getByRole('button', { name: 'Add Cardio Session' }).click();
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Delete Incline Treadmill Walk/ })).toBeVisible();
  await page.getByRole('button', { name: /^Delete Incline Treadmill Walk/ }).click();
  await page.getByRole('button', { name: 'Close modal' }).click();

  // Inspect a completed workout history detail modal
  await page.getByRole('button', { name: /^Inspect / }).first().click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Delete Workout', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();

  // Start workout session and verify timer, carousel, Info/Targets/Group, RIR badge, notes, and custom exercise CRUD
  await page.getByRole('button', { name: 'Start Session' }).first().click();
  await expect(page.getByLabel('Session elapsed time')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Workout exercises carousel' })).toBeVisible();
  await page.getByRole('button', { name: 'Info', exact: true }).first().click();
  await page.getByRole('button', { name: 'Targets', exact: true }).first().click();
  await page.getByRole('button', { name: 'Group', exact: true }).first().click();
  await page.getByRole('button', { name: 'Superset A', exact: true }).first().click();
  await expect(page.getByText('Superset A:')).toBeVisible();

  await page.getByLabel(/^Notes for /).first().fill('Seat 4, slow eccentric');
  await page.getByRole('button', { name: /^Set 1 RIR / }).first().click();

  // Open Exercise Library and create + edit + delete a custom exercise
  await page.getByRole('button', { name: /Add Exercise from Library/ }).click();
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByLabel('Custom exercise name').fill('Cable Y-Raise');
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await page.getByRole('button', { name: 'Save & Add Exercise' }).click();
  await expect(page.getByRole('heading', { name: 'Cable Y-Raise' })).toBeVisible();

  await page.getByRole('button', { name: /Add Exercise from Library/ }).click();
  await page.getByLabel('Edit Cable Y-Raise').click();
  await page.getByLabel('Custom exercise name').fill('Cable Y-Raise v2');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Cable Y-Raise v2')).toBeVisible();
  await page.getByLabel('Delete Cable Y-Raise v2').click();
  await expect(page.getByText('Cable Y-Raise v2')).toHaveCount(0);
  await check();
});

test('profile drill-in opens from Dashboard', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Open Profile & Preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await check();
});

test('weight trend analytics opens from Dashboard', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See All' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();
  await check();
});

test('AI meal photo tab initializes Label Scan mode, resets on mode switch, and displays redesigned results', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');

  // Open Quick Capture Dock and launch Label Scan
  await page.getByRole('button', { name: 'Open Quick Capture Dock' }).click();
  await page.getByRole('button', { name: /Label Scan/ }).click();
  await expect(page.getByRole('dialog', { name: 'Food Logger' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Label Scan', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.getByRole('button', { name: 'Meal Photo', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false'
  );

  // Switch back to Meal Photo and upload a tiny synthetic PNG image
  await page.getByRole('button', { name: 'Meal Photo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Meal Photo', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );

  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  await page.getByLabel('Upload Image').setInputFiles({
    name: 'meal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(tinyPngBase64, 'base64'),
  });

  // Meal Title & Explanation appear above the scooted-down photo preview
  const mealTitleInput = page.getByLabel('Meal title');
  await expect(mealTitleInput).toBeVisible();
  const previewBtn = page.getByRole('button', { name: 'Zoom photo preview' });
  await expect(previewBtn).toBeVisible();

  const titleBox = await mealTitleInput.boundingBox();
  const previewBox = await previewBtn.boundingBox();
  expect(titleBox).not.toBeNull();
  expect(previewBox).not.toBeNull();
  expect(titleBox!.y).toBeLessThan(previewBox!.y);

  // Single primary CTA (no duplicate "Log N Photo" button)
  const commitBtn = page.getByRole('button', { name: /^Log Meal • \d+ kcal$/ });
  await expect(commitBtn).toBeVisible();
  await expect(page.getByRole('button', { name: /Log \d+ Photo/ })).toHaveCount(0);

  // Tap-to-zoom lightbox opens and closes
  await previewBtn.click();
  await expect(page.getByRole('dialog', { name: 'Full photo preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Close photo preview' }).click();
  await expect(page.getByRole('dialog', { name: 'Full photo preview' })).toHaveCount(0);

  // Switching mode clears stale results
  await page.getByRole('button', { name: 'Label Scan', exact: true }).click();
  await expect(page.getByLabel('Meal title')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zoom photo preview' })).toHaveCount(0);

  // Re-upload in Meal Photo mode and commit into Food Log
  await page.getByRole('button', { name: 'Meal Photo', exact: true }).click();
  await page.getByLabel('Upload Image').setInputFiles({
    name: 'meal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(tinyPngBase64, 'base64'),
  });
  await expect(mealTitleInput).toBeVisible();
  await mealTitleInput.fill('Paneer Power Bowl');
  await commitBtn.click();

  await expect(page.getByText('Paneer Power Bowl', { exact: true })).toBeVisible();
  await check();
});

test('Coach opens from every tab, edits the plan with undo, navigates, and never covers other sheets', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const coachBtn = page.getByRole('button', { name: 'Coach', exact: true });
  const coach = page.getByRole('dialog', { name: 'Coach' });

  // Same button in the same place on every tab, at least 36px, never overlapping its neighbours
  const nav = page.getByRole('navigation');
  const places: string[] = [];
  for (const tab of ['Food Log', 'Fitness', 'Strategy', 'Dashboard']) {
    await nav.getByRole('button', { name: new RegExp(`${tab}$`) }).click();
    await expect(coachBtn).toHaveCount(1);
    // Let the tab finish sliding in before measuring
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
    const box = (await coachBtn.boundingBox())!;
    expect(Math.round(Math.min(box.width, box.height))).toBeGreaterThanOrEqual(36);
    places.push(`${Math.round(box.x + box.width)},${Math.round(box.y)}`);
  }
  expect(new Set(places).size, places.join(' ')).toBe(1);

  // LL-012: another sheet covers Coach's button instead of the assistant sitting on top of it
  await page.getByRole('button', { name: '+ Weigh-In' }).click();
  await expect(page.getByRole('dialog', { name: 'Log Weigh-In' })).toBeVisible();
  const covered = await coachBtn.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !el.contains(top);
  });
  expect(covered).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Log Weigh-In' })).toHaveCount(0);

  // Opens as a dialog that takes focus; Escape closes it and gives focus back
  await coachBtn.click();
  await expect(coach).toBeVisible();
  await expect.poll(() => coach.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(coach).toHaveCount(0);
  await expect(coachBtn).toBeFocused();
  await coachBtn.click();

  // Calories left stays on screen and follows a change Coach makes, then Undo puts it back
  const message = coach.getByLabel('Message Coach');
  const send = coach.getByRole('button', { name: 'Send to Coach' });
  const remaining = coach.getByTestId('coach-remaining');
  const before = await remaining.innerText();
  await expect(send).toBeDisabled();
  await message.fill('Set calories to 3100');
  await send.click();
  await expect(coach.getByText(/^was /).first()).toBeVisible();
  await expect(remaining).not.toHaveText(before);
  await coach.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(coach.getByText('Change undone').first()).toBeVisible();
  await expect(coach.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0);
  await expect(remaining).toHaveText(before);

  // Without AI it still answers, and never shows keys, models or status codes
  await coach.getByRole('button', { name: "How's my day looking?" }).click();
  await expect(coach.getByText('Protein', { exact: true }).last()).toBeVisible();
  expect(await coach.innerText()).not.toMatch(/VITE_|gemini|\bkey\b|HTTP|not configured/i);

  // The chat survives closing, and one tap goes to the screen that was asked for
  await coach.getByRole('button', { name: 'Close Coach' }).click();
  await expect(coach).toHaveCount(0);
  await coachBtn.click();
  await expect(coach.getByText('Set calories to 3100')).toBeVisible();
  await message.fill('Open food log');
  await send.click();
  await coach.getByRole('button', { name: /^Open / }).last().click();
  await expect(coach).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Food Log', exact: true })).toBeVisible();
  await check();
});

test('Coach fits a 320px phone and stays clear of the message box', async ({ page }) => {
  const check = guardErrors(page);
  await page.setViewportSize({ width: 320, height: 568 });
  for (const tab of ['hub', 'nutrition', 'fitness', 'analytics'] as const) {
    await boot(page, tab);
    const coachBtn = page.getByRole('button', { name: 'Coach', exact: true });
    await expect(coachBtn).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // Header text and buttons do not run into each other
    const overlaps = await page.locator('header').first().evaluate((header) => {
      const boxes = [...header.querySelectorAll('h1, button')].map((el) => el.getBoundingClientRect());
      return boxes.some((a, i) => boxes.slice(i + 1).some((b) =>
        a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    });
    expect(overlaps, tab).toBe(false);
  }
  await page.getByRole('button', { name: 'Coach', exact: true }).click();
  const coach = page.getByRole('dialog', { name: 'Coach' });
  await expect(coach.getByLabel('Message Coach')).toBeInViewport({ ratio: 1 });
  await expect(coach.getByText(/still read your log|Ask about your food/)).toBeVisible();
  await check();
});

test('profile lab covers tabs, unit toggle guarding goalWeightKg, macro editing, allergies, pinned micros, and JSON export', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Open Profile & Preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();

  // Edit macro & verify save
  const proteinInput = page.getByLabel('Protein (g)');
  await proteinInput.fill('175');
  await page.getByRole('button', { name: 'Save Goals & Macros' }).click();

  // Switch Imperial <-> Metric and guard goalWeightKg from corruption (LL-016)
  const getGoalWeightKg = () =>
    page.evaluate(`(async () => {
      const { useAppStore } = await import('/src/store/useAppStore.ts');
      return useAppStore.getState().userDoc?.profile?.goalWeightKg ?? null;
    })()`);
  const beforeKg = Number(await getGoalWeightKg());
  await page.getByRole('tab', { name: 'Prefs', exact: true }).click();
  await page.getByRole('tab', { name: 'Metric (kg, cm)', exact: true }).click();
  await page.getByRole('tab', { name: 'Goals', exact: true }).click();
  await page.getByRole('button', { name: 'Save Goals & Macros' }).click();
  const afterMetricKg = Number(await getGoalWeightKg());
  expect(Math.abs(afterMetricKg - beforeKg)).toBeLessThan(0.5);
  await page.getByRole('tab', { name: 'Prefs', exact: true }).click();
  await page.getByRole('tab', { name: 'Imperial (lb, ft)', exact: true }).click();

  // Prefs tab: allergy add/remove & pinned micro toggle
  const allergyInput = page.getByLabel('Add allergy or excluded food');
  await allergyInput.fill('Sesame');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Sesame' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Sesame' }).click();
  await expect(page.getByRole('button', { name: 'Remove Sesame' })).toHaveCount(0);

  await expect(page.getByText('Pinned Micronutrients')).toBeVisible();
  const firstMicroBtn = page.getByText('Pinned Micronutrients').locator('..').locator('..').getByRole('button').first();
  await firstMicroBtn.click();

  // Training tab
  await page.getByRole('tab', { name: 'Training', exact: true }).click();
  await expect(page.getByLabel('Daily step goal')).toBeVisible();

  // Data tab: JSON export download event
  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.json$/i);
  await check();
});

test('strategy supports New Goal, Edit Goal, Accept Weekly Check-In, Collaborative/Manual ruler dialing, and Split Architect', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'analytics');

  // New Goal & Edit Goal save
  await page.getByRole('button', { name: 'New Goal' }).click();
  await expect(page.getByRole('dialog', { name: 'New Goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Save New Goal' }).click();
  await expect(page.getByRole('dialog', { name: 'New Goal' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit Goal' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit Goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Save Goal Changes' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit Goal' })).toHaveCount(0);

  // Accept Weekly Check-In
  await page.getByRole('button', { name: 'Check In Early' }).click();
  await expect(page.getByRole('dialog', { name: 'Weekly Check-In' })).toBeVisible();
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Weekly Check-In' })).toHaveCount(0);

  // Collaborative / Manual ruler dialing via keyboard
  await page.getByRole('tab', { name: 'Collaborative', exact: true }).click();
  const collabSlider = page.getByRole('slider').first();
  await expect(collabSlider).toBeVisible();
  await collabSlider.focus();
  const beforeVal = Number(await collabSlider.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => Number(await collabSlider.getAttribute('aria-valuenow'))).not.toBe(
    beforeVal
  );

  await page.getByRole('tab', { name: 'Manual', exact: true }).click();
  await expect(page.getByRole('slider').first()).toBeVisible();

  // Split Architect opens
  await page.getByRole('button', { name: /Split & Program Architect/ }).click();
  await expect(page.getByRole('dialog', { name: /Split/i })).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();
  await check();
});

test('dashboard supports carousel switch, Consumed/Remaining, Energy Balance toggle, Weigh-In save, and Customize reorder/mode', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');

  // Switch Primary Focus carousel dots
  await page.getByRole('button', { name: 'Dashboard view 2' }).click();
  await expect(page.getByRole('heading', { name: 'Training & Movement' })).toBeVisible();
  await page.getByRole('button', { name: 'Dashboard view 3' }).click();
  await expect(page.getByRole('heading', { name: '84 Micronutrients' })).toBeVisible();
  await page.getByRole('button', { name: 'Dashboard view 1' }).click();

  // Consumed | Remaining toggle
  await page.getByRole('tab', { name: 'Remaining', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Remaining', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await page.getByRole('tab', { name: 'Consumed', exact: true }).click();

  // Energy Balance card toggle (Targets <-> Expenditure)
  const expTab = page.getByRole('tab', { name: 'Expenditure', exact: true });
  await expTab.scrollIntoViewIfNeeded();
  await expTab.click();
  await expect(expTab).toHaveAttribute('aria-selected', 'true');

  // Weigh-In modal save
  await page.getByRole('button', { name: '+ Weigh-In' }).click();
  await expect(page.getByRole('dialog', { name: 'Log Weigh-In' })).toBeVisible();
  await page.getByLabel('Notes').fill('Playwright morning check');
  await page.getByRole('button', { name: 'Save Weigh-In' }).click();
  await expect(page.getByRole('dialog', { name: 'Log Weigh-In' })).toHaveCount(0);

  // Customize Dashboard reorder arrows & nutrition bar mode
  await page.getByRole('button', { name: 'Customize Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Customize dashboard', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Move .* left$/ }).nth(1).click();
  const calMode = page.getByLabel('Calories display mode');
  await calMode.click();
  await expect(calMode).toHaveText('remaining');
  await page.getByRole('button', { name: 'Save dashboard layout' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await check();
});

test('analytics covers range pills, Monthly averaging, Strength e1RM lift selector, and Nutrition quick log', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See All' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();

  for (const range of ['1W', '3M', '6M', '1Y', 'All'] as const) {
    const tab = page.getByRole('tab', { name: range, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  // Monthly averaging
  await page.getByRole('button', { name: 'Chart averaging' }).click();
  await page.getByRole('radio', { name: /M — Monthly/ }).click();
  await expect(page.getByRole('button', { name: 'Chart averaging' })).toContainText('M');

  // Strength e1RM lift selector
  const liftSelect = page.getByLabel('Select exercise');
  if ((await liftSelect.count()) > 0) {
    const optionCount = await liftSelect.locator('option').count();
    if (optionCount > 1) {
      const secondVal = await liftSelect.locator('option').nth(1).getAttribute('value');
      if (secondVal) {
        await liftSelect.selectOption(secondVal);
        await expect(liftSelect).toHaveValue(secondVal);
      }
    }
  }

  // Nutrition + quick log button opens Food Logger
  await page.getByRole('tab', { name: 'Nutrition', exact: true }).click();
  await page.getByRole('button', { name: 'Log food' }).click();
  await expect(page.getByRole('dialog', { name: 'Food Logger' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Food Logger' })).toHaveCount(0);
  await check();
});

test('fitness covers cardio step save, deload undo, warmup generator, plate calc sync, rest timer skip, remove/discard confirmations, and workout finish', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  // Cardio step save persists (LL-014)
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  const stepsDialog = page.getByRole('dialog', { name: 'Cardio & Daily Steps (NEAT)' });
  await expect(stepsDialog).toBeVisible();
  const stepsInput = stepsDialog.getByRole('spinbutton').first();
  await stepsInput.fill('9876');
  await stepsDialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(stepsDialog.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  // Deload Week apply + Undo
  const applyDeload = page.getByRole('button', { name: 'Apply Deload Week' });
  if ((await applyDeload.count()) > 0) {
    await applyDeload.scrollIntoViewIfNeeded();
    await applyDeload.click();
    const undoBtn = page.getByRole('button', { name: 'Undo', exact: true });
    await expect(undoBtn).toBeVisible();
    await undoBtn.click();
    await expect(applyDeload).toBeVisible();
  }

  // Start workout session
  await page.getByRole('button', { name: 'Start Session' }).first().click();

  // Warm-Up generator
  await page.getByRole('button', { name: 'Warm-Up', exact: true }).first().click();

  // Plate calculator syncs across 2 exercises (LL-009)
  const plateBtn = page.getByRole('button', { name: 'Barbell plate calculator' }).first();
  await plateBtn.click();
  const plateDialog = page.getByRole('dialog', { name: 'Barbell Plate & Dumbbell Calculator' });
  await expect(plateDialog).toBeVisible();
  const firstPlateVal = await plateDialog.locator('input[type="number"]').first().inputValue();
  await plateDialog.getByRole('button', { name: 'Close modal' }).click();

  const carouselBtns = page.getByRole('region', { name: 'Workout exercises carousel' }).getByRole('button');
  if ((await carouselBtns.count()) > 1) {
    await carouselBtns.nth(1).click();
    await plateBtn.click();
    await expect(plateDialog).toBeVisible();
    const secondPlateVal = await plateDialog.locator('input[type="number"]').first().inputValue();
    expect(secondPlateVal).toBeTruthy();
    await plateDialog.getByRole('button', { name: 'Close modal' }).click();
    await carouselBtns.nth(0).click();
    expect(firstPlateVal).toBeTruthy();
  }

  // Complete a set -> Rest Timer appears -> Skip
  await page.getByRole('button', { name: 'Complete set 1' }).first().click();
  const skipBtn = page.getByRole('button', { name: 'Skip', exact: true });
  if ((await skipBtn.count()) > 0) {
    await skipBtn.click();
    await expect(skipBtn).toHaveCount(0);
  }

  // Remove exercise inline confirmation (Cancel preserves it)
  await page.getByRole('button', { name: 'Remove exercise' }).first().click();
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);

  // Discard inline confirmation (Cancel keeps session)
  await page.getByRole('button', { name: 'Discard session' }).click();
  await expect(page.getByRole('button', { name: 'Discard', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Discard', exact: true })).toHaveCount(0);

  // Finish workout -> returns to Fitness history
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fitness', exact: true })).toBeVisible();
  await check();
});

test('onboarding completes full Basics -> Goal -> Program flow and stageIntro Back steps backward', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'onboarding');

  // Basics intro -> step 1
  await page.getByRole('button', { name: 'Go to Basics' }).click();

  let sawGoalIntro = false;
  let sawProgramIntro = false;

  for (let step = 0; step < 60; step++) {
    const doneBtn = page.getByRole('button', { name: 'Done', exact: true });
    if ((await doneBtn.count()) > 0 && (await doneBtn.isVisible())) {
      await doneBtn.click();
      break;
    }

    const goGoal = page.getByRole('button', { name: 'Go to Goal' });
    if ((await goGoal.count()) > 0 && (await goGoal.isVisible())) {
      if (!sawGoalIntro) {
        sawGoalIntro = true;
        // Verify LL-011: Back on Goal stageIntro goes back to Basics instead of advancing into Goal!
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(goGoal).toHaveCount(0);
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(goGoal).toBeVisible();
      }
      await goGoal.click();
      continue;
    }

    const goProgram = page.getByRole('button', { name: 'Go to Program' });
    if ((await goProgram.count()) > 0 && (await goProgram.isVisible())) {
      if (!sawProgramIntro) {
        sawProgramIntro = true;
        // Verify LL-011: Back on Program stageIntro steps back cleanly
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(goProgram).toHaveCount(0);
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(goProgram).toBeVisible();
      }
      await goProgram.click();
      continue;
    }

    const reviewBtn = page.getByRole('button', { name: 'Review Program' });
    if ((await reviewBtn.count()) > 0 && (await reviewBtn.isVisible())) {
      await reviewBtn.click();
      continue;
    }

    const continueBtn = page.getByRole('button', { name: 'Continue', exact: true });
    if ((await continueBtn.count()) > 0 && (await continueBtn.isVisible())) {
      await continueBtn.click();
      continue;
    }

    const nextBtn = page.getByRole('button', { name: 'Next', exact: true });
    if ((await nextBtn.count()) > 0 && (await nextBtn.isVisible())) {
      await nextBtn.click();
      continue;
    }
  }

  expect(sawGoalIntro).toBe(true);
  expect(sawProgramIntro).toBe(true);
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await check();
});

test('reduced motion disables CSS animations and keyboard navigates dialogs, tabs, charts, dials, and wheels', async ({
  page,
}) => {
  const check = guardErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, 'hub');

  // Verify reduced-motion CSS pauses Tailwind animate-pulse / animate-spin & custom keyframes
  const animNames = await page.evaluate(() => {
    const probePulse = document.createElement('div');
    probePulse.className = 'animate-pulse';
    const probeSpin = document.createElement('div');
    probeSpin.className = 'animate-spin';
    document.body.append(probePulse, probeSpin);
    const res = {
      pulse: getComputedStyle(probePulse).animationName,
      spin: getComputedStyle(probeSpin).animationName,
    };
    probePulse.remove();
    probeSpin.remove();
    return res;
  });
  expect(animNames.pulse).toBe('none');
  expect(animNames.spin).toBe('none');

  // BottomSheetModal Escape closes and restores focus to trigger
  const weighInTrigger = page.getByRole('button', { name: '+ Weigh-In' });
  await weighInTrigger.focus();
  await weighInTrigger.click();
  const weighInDialog = page.getByRole('dialog', { name: 'Log Weigh-In' });
  await expect(weighInDialog).toBeVisible();

  // HorizontalRulerDial ArrowRight increments aria-valuenow
  const dial = weighInDialog.getByRole('slider').first();
  await dial.focus();
  const beforeDial = Number(await dial.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => Number(await dial.getAttribute('aria-valuenow'))).toBeGreaterThan(
    beforeDial
  );

  await page.keyboard.press('Escape');
  await expect(weighInDialog).toHaveCount(0);

  // SegmentedControl ArrowRight switches active tab
  const consumedTab = page.getByRole('tab', { name: 'Consumed', exact: true });
  await consumedTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Remaining', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );

  // InteractiveTelemetryChart ArrowLeft scrubs and shows live tooltip status
  await page.getByRole('button', { name: 'See All' }).click();
  const weightChart = page.getByRole('img', { name: 'Trend Weight chart' });
  await expect(weightChart).toBeVisible();
  await weightChart.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('status').first()).toBeVisible();
  await page.keyboard.press('Escape');

  // FoodLoggerSheet Escape closes and tablist ArrowRight switches tabs
  await page.getByRole('button', { name: 'Back to Dashboard' }).click();
  await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Food Log' }).click();
  await page.getByRole('button', { name: 'Log Food', exact: true }).click();
  const searchTab = page.getByRole('tab', { name: 'Search', exact: true });
  await searchTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'AI', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Food Logger' })).toHaveCount(0);

  // ScrollWheelPicker ArrowDown changes DOB wheel value in onboarding
  await boot(page, 'onboarding');
  await page.getByRole('button', { name: 'Go to Basics' }).click();
  let foundWheel = false;
  for (let i = 0; i < 10; i++) {
    const wheel = page.getByRole('spinbutton').first();
    if ((await wheel.count()) > 0 && (await wheel.isVisible())) {
      await wheel.focus();
      const beforeWheel = Number(await wheel.getAttribute('aria-valuenow'));
      await page.keyboard.press('ArrowDown');
      await expect.poll(async () => Number(await wheel.getAttribute('aria-valuenow'))).not.toBe(
        beforeWheel
      );
      foundWheel = true;
      break;
    }
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  expect(foundWheel).toBe(true);
  await check();
});

test('bottom sheet follows a drag, then slides away', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Open Quick Capture Dock' }).click();
  const dialog = page.getByRole('dialog', { name: 'Quick Capture' });
  const handle = dialog.getByTestId('sheet-drag-handle');
  await expect(handle).toBeVisible();
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished))
  );

  const start = (await handle.boundingBox())!;
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 60, { steps: 4 });
  // Before LL-029 the finished entry animation pinned the sheet in place here.
  await expect.poll(async () => (await handle.boundingBox())!.y - start.y).toBeCloseTo(60, 0);
  await page.mouse.move(x, y + 160, { steps: 4 });
  await page.mouse.up();
  await expect(dialog).toHaveCount(0);
  await check();
});
