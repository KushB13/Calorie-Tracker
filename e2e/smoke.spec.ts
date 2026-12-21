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
    await expect(page.getByText('VIEW RECOVERED')).toHaveCount(0);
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
  { state: 'hub', heading: 'DASHBOARD' },
  { state: 'nutrition', heading: 'FOOD LOG' },
  { state: 'fitness', heading: 'FITNESS' },
  { state: 'analytics', heading: 'STRATEGY' },
];

for (const { state, heading } of tabs) {
  test(`${heading} tab renders`, async ({ page }) => {
    const check = guardErrors(page);
    await boot(page, state);
    await expect(page.getByText(heading, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary Navigation' })).toBeVisible();
    await check();
  });
}

test('bottom nav switches between all tabs', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
  for (const [label, heading] of [
    ['Food Log', 'FOOD LOG'],
    ['Fitness', 'FITNESS'],
    ['Strategy', 'STRATEGY'],
    ['Dashboard', 'DASHBOARD'],
  ] as const) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByText(heading, { exact: true }).first()).toBeVisible();
  }
  await check();
});

test('food search bar appears only on Food Log', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
  const searchBar = page.getByRole('button', { name: 'Search for a food' });
  for (const [label, heading, shown] of [
    ['Dashboard', 'DASHBOARD', false],
    ['Food Log', 'FOOD LOG', true],
    ['Fitness', 'FITNESS', false],
    ['Strategy', 'STRATEGY', false],
  ] as const) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByText(heading, { exact: true }).first()).toBeVisible();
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
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase();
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
  await page.getByRole('button', { name: 'Quick Add', exact: true }).click();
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
  await expect(page.getByText('WEIGHT TREND', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Toggle Y-axis bounds' }).click();

  await page.getByRole('tab', { name: 'Expenditure', exact: true }).click();
  await expect(page.getByText('EXPENDITURE', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Expenditure Changes')).toBeVisible();
  await expect(page.getByText('3-day')).toBeVisible();
  await expect(page.getByText('7-day')).toBeVisible();
  await expect(page.getByText('14-day')).toBeVisible();

  await page.getByRole('button', { name: 'Chart averaging' }).click();
  await expect(page.getByRole('dialog', { name: 'Chart Averaging' })).toBeVisible();
  await page.getByRole('radio', { name: /W — Weekly/ }).click();
  await expect(page.getByRole('button', { name: 'Chart averaging' })).toContainText('W');

  await page.getByRole('tab', { name: 'Nutrition', exact: true }).click();
  await expect(page.getByText('NUTRITION', { exact: true }).first()).toBeVisible();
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
  await expect(page.getByText('CUSTOMIZE DASHBOARD', { exact: true })).toBeVisible();

  const stepsToggle = page.getByRole('switch', { name: 'Toggle 7-Day Steps' });
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'true');
  await stepsToggle.click();
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('button', { name: 'Save dashboard layout' }).click();
  await expect(page.getByText('DASHBOARD', { exact: true }).first()).toBeVisible();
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
  await expect(page.getByText(/PORTION \(OZ\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Add to Food Log' }).click();

  // Missing barcode lookup offers Create Custom Food CTA prefilling the barcode
  await page.getByRole('button', { name: 'Scan', exact: true }).click();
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
  await expect(page.getByText('PROFILE', { exact: true }).first()).toBeVisible();
  await check();
});

test('weight trend analytics opens from Dashboard', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See All' }).click();
  await expect(page.getByText('WEIGHT TREND', { exact: true }).first()).toBeVisible();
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
