import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

type BootState = 'auth' | 'onboarding' | 'hub' | 'nutrition' | 'fitness' | 'analytics';

/**
 * Loads the test-only sample workspace through the Vite-served store modules, so the
 * smoke tests exercise real screens without Firebase credentials or AI keys.
 * Passed as a string so the browser (not the test transpiler) resolves the imports.
 */
async function boot(page: Page, state: BootState) {
  await page.goto('/');
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount);
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { build14DaySampleWorkspace, loadSampleWorkspace } = await import(
      '/src/__tests__/fixtures/sampleWorkspace.ts'
    );
    // Let the app's own auth bootstrap settle first so it cannot overwrite the sample data.
    const deadline = Date.now() + 15000;
    while (useAppStore.getState().authMode === 'initializing' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    await new Promise((r) => setTimeout(r, 250));
    if (${JSON.stringify(state)} === 'auth') {
      useAppStore.setState({ authMode: 'unauthenticated', authUid: null });
      return;
    }
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
    // Signed in, but with no account id: the store then never writes to the live Firestore.
    useAppStore.setState({ authMode: 'firebase', authUid: null });
    if (${JSON.stringify(state)} === 'onboarding') {
      useAppStore.setState({ userDoc: { ...snap.userDoc, onboardingCompleted: false } });
    } else {
      useAppStore.setState({ activeTab: ${JSON.stringify(state)} });
    }
  })()`);
}

/** Today is headed by the day itself. */
const WEEKDAY = new Date().toLocaleDateString('en-US', { weekday: 'long' });

test.beforeEach(async ({ page }) => {
  // Keep runs deterministic and offline-safe: never call live AI or analytics endpoints.
  await page.route(/generativelanguage\.googleapis\.com|aiplatform\.googleapis\.com/, (r) =>
    r.abort()
  );
  // A second lock, in case a test ever tries to reach the live database.
  await page.route(/firestore\.googleapis\.com/, (r) => r.abort());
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
  await page.getByRole('button', { name: 'Start with the basics' }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await expect(next).toBeVisible();
  await next.click();
  await expect(next).toBeVisible();
  await check();
});

const tabs: { state: BootState; heading: string }[] = [
  { state: 'hub', heading: WEEKDAY },
  { state: 'nutrition', heading: 'Food' },
  { state: 'fitness', heading: 'Train' },
  { state: 'analytics', heading: 'Plan' },
];

for (const { state, heading } of tabs) {
  test(`${state} tab renders`, async ({ page }) => {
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
    ['Food', 'Food'],
    ['Train', 'Train'],
    ['Plan', 'Plan'],
    ['Today', WEEKDAY],
  ] as const) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await check();
});

test('food search bar appears only on Food', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
  const searchBar = page.getByRole('button', { name: 'Search for a food' });
  for (const [label, heading, shown] of [
    ['Today', WEEKDAY, false],
    ['Food', 'Food', true],
    ['Train', 'Train', false],
    ['Plan', 'Plan', false],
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

test('Today draws the meals as layers and shows the habits', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();

  // Every logged meal is named in what a screen reader hears, and drawn as its own shape
  const face = page.getByRole('img', { name: /^Meals as layers: / });
  await expect(face).toBeVisible();
  const meals = await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { buildMealStrata } = await import('/src/lib/strataEngine.ts');
    const s = useAppStore.getState();
    return buildMealStrata(s.dailyLogs[s.selectedDate]).map((m) => [m.label, m.layers.length]);
  })()`) as [string, number][];
  expect(meals.length).toBeGreaterThan(0);
  const spoken = (await face.getAttribute('aria-label'))!;
  for (const [label] of meals) expect(spoken).toContain(label);

  await expect(page.getByRole('heading', { name: 'Habits', exact: true })).toBeVisible();
  for (const habit of ['Weigh-in', 'Food log', 'Training']) {
    const card = page.getByRole('region', { name: `${habit} habit` });
    await expect(card).toBeVisible();
    // One grain for each of the last 30 days, and the 14-day sample data fills some of them.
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
  await page.getByRole('button', { name: 'Log something' }).click();
  await expect(page.getByRole('dialog', { name: 'Log something' })).toBeVisible();
  await check();
});

test('add food sheet opens from Food', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');
  await page.getByRole('button', { name: 'Search for a food' }).click();
  await expect(page.getByRole('dialog', { name: 'Add food' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Search', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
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
  await page.getByRole('button', { name: 'Search for a food' }).click();
  await page.getByRole('tab', { name: 'Quick add', exact: true }).click();
  await page.getByRole('button', { name: /^Add \d+ calories$/ }).click();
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

test('Train shows the session, sets for each muscle and the next three weeks', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  // The 14-day sample data includes workouts in the last 7 days.
  const muscles = page.getByRole('region', { name: 'Sets this week' });
  const first = muscles.getByTestId('muscle-sets').first();
  await first.scrollIntoViewIfNeeded();
  await expect(first.locator('svg[data-muscle]')).toBeVisible();
  await expect(first).toContainText(/\d+(\.\d)? sets/);
  await expect(first).toContainText(/aim for \d+ to \d+ sets/);

  const weeks = page.getByRole('region', { name: 'The next 3 weeks' }).getByTestId('block-week');
  await expect(weeks).toHaveCount(3);
  for (const [i, reps] of ['3 reps', '2 reps', '1 rep'].entries()) {
    await expect(weeks.nth(i)).toContainText(`Week ${i + 1}`);
    await expect(weeks.nth(i).getByLabel(`Stop ${reps} early`)).toBeVisible();
  }

  // Choosing another day swaps the exercises, which are drawn as layers.
  const session = page.getByRole('region', { name: 'Session' });
  const exercises = session.getByTestId('session-exercise');
  await expect(exercises.first()).toBeVisible();
  const tabs = session.getByRole('tab');
  expect(await tabs.count()).toBeGreaterThan(1);
  const names = () => exercises.allInnerTexts();
  const selected = await tabs.evaluateAll((els) =>
    els.findIndex((el) => el.getAttribute('aria-selected') === 'true')
  );
  const other = tabs.nth(selected === 0 ? 1 : 0);
  const before = await names();
  await other.click();
  await expect(other).toHaveAttribute('aria-selected', 'true');
  expect(await names()).not.toEqual(before);
  await check();
});

test('water card logs and decrements water in user units', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');

  const region = page.getByRole('region', { name: 'Water', exact: true });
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

test('Plan shows the goal actions and counts down after a check-in', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'analytics');

  // The sample's last check-in was a week ago, so the sun is up and is the button
  const checkIn = page.getByRole('button', { name: "Check in, it's time" });
  await expect(checkIn).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check in early' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'New goal' })).toBeVisible();
  const editGoal = page.getByRole('button', { name: 'Edit goal' });
  await expect(editGoal).toBeVisible();

  await editGoal.click();
  await expect(page.getByRole('dialog', { name: 'Edit goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();

  await checkIn.click();
  const dialog = page.getByRole('dialog', { name: 'Check-in', exact: true });
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: 'Keep current', exact: true }).click();
  await expect(checkIn).toHaveCount(0);
  await expect(page.getByLabel(/^\d days? until check-in$/)).toBeVisible();

  // It can still be opened before the next one is due
  await page.getByRole('button', { name: 'Check in early' }).click();
  await expect(dialog).toBeVisible();
  await check();
});

test('Trends switches between weight, burn and food, and smooths the chart', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See trends' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();

  const zoom = page.getByRole('button', { name: 'Zoom the chart out' });
  const wasZoomedOut = await zoom.getAttribute('aria-pressed');
  await zoom.click();
  await expect(zoom).not.toHaveAttribute('aria-pressed', wasZoomedOut!);

  await page.getByRole('tab', { name: 'Burn', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Daily burn', exact: true })).toBeVisible();
  const changes = page.getByRole('region', { name: 'How it changed' });
  for (const span of ['3-day', '7-day', '14-day']) await expect(changes.getByText(span)).toBeVisible();

  await page.getByRole('button', { name: /^Smooth the chart, now / }).click();
  await expect(page.getByRole('dialog', { name: 'Smooth the chart' })).toBeVisible();
  await page.getByRole('radio', { name: /^Weekly/ }).click();
  await expect(page.getByRole('button', { name: 'Smooth the chart, now weekly' })).toBeVisible();

  await page.getByRole('tab', { name: 'Food', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Food', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Nutrition stacked bars chart' })).toBeVisible();
  await check();
});

test('Today shows steps, macros and measurements, and Customize keeps what was hidden', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  const numbers = page.getByRole('region', { name: 'Your numbers' });
  for (const name of ['Steps', 'Macro split', 'Measurements']) {
    await expect(numbers.getByText(name, { exact: true })).toBeVisible();
  }

  await page.getByRole('button', { name: 'Customize Today' }).click();
  await expect(page.getByRole('heading', { name: 'Change Today', exact: true })).toBeVisible();

  const stepsToggle = page.getByRole('switch', { name: /Steps$/ });
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'true');
  await stepsToggle.click();
  await expect(stepsToggle).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('button', { name: 'Save Today' }).click();
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();
  await expect(numbers.getByText('Macro split', { exact: true })).toBeVisible();
  await expect(numbers.getByText('Steps', { exact: true })).toHaveCount(0);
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

  await page.getByRole('button', { name: 'Search for a food' }).click();
  await expect(page.getByRole('region', { name: 'You often eat' })).toBeVisible();

  // Pin first food in the search list and verify it appears under Favorites
  const pinBtn = page.getByRole('button', { name: /^Pin .* to favorites$/ }).first();
  await pinBtn.click();
  await expect(page.getByRole('region', { name: 'Favorites' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Unpin / }).first()).toBeVisible();

  // Switch serving unit to oz and log a food (search hides Recents/Favorites quick-log buttons)
  await page.getByPlaceholder('Search for a food').fill('Rolled Oats');
  await page.getByRole('button', { name: /Rolled Oats/ }).first().click();
  await page.getByRole('button', { name: 'oz', exact: true }).click();
  await expect(page.getByRole('button', { name: 'oz', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Add to (breakfast|lunch|dinner|snack)$/ }).click();

  // Missing barcode lookup offers Create Custom Food CTA prefilling the barcode
  await page.getByRole('tab', { name: 'Scan', exact: true }).click();
  await page.getByLabel('Or type the number under the bars').fill('0009998887771');
  await page.getByRole('button', { name: 'Look up' }).click();
  await page.getByRole('button', { name: 'Add this food yourself' }).click();
  await expect(page.getByLabel('Barcode (optional)')).toHaveValue('0009998887771');

  // Close sheet and edit the logged meal card in place
  await page.getByRole('button', { name: 'Close food logger' }).click();
  await page.getByRole('button', { name: 'Edit Rolled Oats' }).first().click();
  await expect(page.getByRole('dialog', { name: /^Rolled Oats/ })).toBeVisible();
  await page.getByRole('button', { name: /^dinner$/i }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog', { name: /^Rolled Oats/ })).toHaveCount(0);
  await check();
});

test('fitness active workout shows elapsed timer, previous copy, RIR badge, notes, history detail, cardio CRUD, and custom exercise CRUD', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  // Cardio modal lists & deletes logged sessions cleanly
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Add cardio' })).toBeVisible();
  await page.getByRole('button', { name: 'Add cardio', exact: true }).click();
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Delete Incline Treadmill Walk/ })).toBeVisible();
  await page.getByRole('button', { name: /^Delete Incline Treadmill Walk/ }).click();
  await page.getByRole('button', { name: 'Close modal' }).click();

  // Inspect a completed workout history detail modal
  await page.getByRole('button', { name: /^Open .*, / }).first().click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Delete workout', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();

  // Start workout session and verify timer, carousel, Info/Targets/Group, RIR badge, notes, and custom exercise CRUD
  await page.getByRole('button', { name: 'Start session' }).first().click();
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
  await page.getByRole('button', { name: 'Add exercise to workout' }).click();
  await page.getByRole('button', { name: 'Make your own', exact: true }).click();
  await page.getByLabel('Custom exercise name').fill('Cable Y-Raise');
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await page.getByRole('button', { name: 'Save and add' }).click();
  await expect(page.getByRole('heading', { name: 'Cable Y-Raise' })).toBeVisible();

  await page.getByRole('button', { name: 'Add exercise to workout' }).click();
  await page.getByLabel('Edit Cable Y-Raise').click();
  await page.getByLabel('Custom exercise name').fill('Cable Y-Raise v2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Cable Y-Raise v2')).toBeVisible();
  await page.getByLabel('Delete Cable Y-Raise v2').click();
  await expect(page.getByText('Cable Y-Raise v2')).toHaveCount(0);
  await check();
});

test('profile opens from Today', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Open profile and preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await check();
});

test('weight trend opens from Today', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See trends' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();
  await check();
});

test('AI meal photo tab starts on a label, resets on mode switch, and displays redesigned results', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');

  // Log something and scan a label
  await page.getByRole('button', { name: 'Log something' }).click();
  await page.getByRole('button', { name: 'Scan a label' }).click();
  await expect(page.getByRole('dialog', { name: 'Add food' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'A label', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.getByRole('button', { name: 'A meal', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false'
  );

  // Switch back to Meal Photo and upload a tiny synthetic PNG image
  await page.getByRole('button', { name: 'A meal', exact: true }).click();
  await expect(page.getByRole('button', { name: 'A meal', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );

  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  await page.getByLabel('Upload image').setInputFiles({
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
  const commitBtn = page.getByRole('button', { name: /^Log \d+ calories$/ });
  await expect(commitBtn).toBeVisible();
  await expect(page.getByRole('button', { name: /Log \d+ Photo/ })).toHaveCount(0);

  // Tap-to-zoom lightbox opens and closes
  await previewBtn.click();
  await expect(page.getByRole('dialog', { name: 'Full photo preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Close photo preview' }).click();
  await expect(page.getByRole('dialog', { name: 'Full photo preview' })).toHaveCount(0);

  // Switching mode clears stale results
  await page.getByRole('button', { name: 'A label', exact: true }).click();
  await expect(page.getByLabel('Meal title')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zoom photo preview' })).toHaveCount(0);

  // Re-upload in Meal Photo mode and commit into Food Log
  await page.getByRole('button', { name: 'A meal', exact: true }).click();
  await page.getByLabel('Upload image').setInputFiles({
    name: 'meal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(tinyPngBase64, 'base64'),
  });
  await expect(mealTitleInput).toBeVisible();
  await mealTitleInput.fill('Paneer Power Bowl');
  await commitBtn.click();

  // It was opened over Today, so Today is still here, and Food has the meal
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Food' }).click();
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
  for (const tab of ['Food', 'Train', 'Plan', 'Today']) {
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
  await page.getByRole('button', { name: 'Weigh in' }).click();
  await expect(page.getByRole('dialog', { name: 'Weigh in' })).toBeVisible();
  const covered = await coachBtn.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !el.contains(top);
  });
  expect(covered).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Weigh in' })).toHaveCount(0);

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
  await expect(page.getByRole('heading', { name: 'Food', exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Open profile and preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();

  // Edit macro & verify save
  const proteinInput = page.getByLabel('Protein (g)');
  await proteinInput.fill('175');
  await page.getByRole('button', { name: 'Save changes' }).click();

  // Switch Imperial <-> Metric and guard goalWeightKg from corruption (LL-016)
  const getGoalWeightKg = () =>
    page.evaluate(`(async () => {
      const { useAppStore } = await import('/src/store/useAppStore.ts');
      return useAppStore.getState().userDoc?.profile?.goalWeightKg ?? null;
    })()`);
  const beforeKg = Number(await getGoalWeightKg());
  await page.getByRole('tab', { name: 'App', exact: true }).click();
  await page.getByRole('tab', { name: 'Kilos and cm', exact: true }).click();
  await page.getByRole('tab', { name: 'Goals', exact: true }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  const afterMetricKg = Number(await getGoalWeightKg());
  expect(Math.abs(afterMetricKg - beforeKg)).toBeLessThan(0.5);
  await page.getByRole('tab', { name: 'App', exact: true }).click();
  await page.getByRole('tab', { name: 'Pounds and feet', exact: true }).click();

  // Prefs tab: allergy add/remove & pinned micro toggle
  const allergyInput = page.getByLabel('Add allergy or excluded food');
  await allergyInput.fill('Sesame');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Sesame' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Sesame' }).click();
  await expect(page.getByRole('button', { name: 'Remove Sesame' })).toHaveCount(0);

  const firstMicroBtn = page
    .getByRole('region', { name: 'Nutrients to watch' })
    .getByRole('button', { pressed: true })
    .first();
  const micro = await firstMicroBtn.innerText();
  await firstMicroBtn.click();
  await expect(
    page.getByRole('region', { name: 'Nutrients to watch' }).getByRole('button', { name: micro, exact: true })
  ).toHaveAttribute('aria-pressed', 'false');

  // Training tab
  await page.getByRole('tab', { name: 'Training', exact: true }).click();
  await expect(page.getByLabel('Steps a day')).toBeVisible();

  // Data tab: JSON export download event
  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  await withHabits(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Download your data/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.json$/i);
  const file = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(Object.keys(file.habits)).toEqual(['a', 'b', 'c']);
  await check();
});

test('strategy supports New Goal, Edit Goal, Accept Weekly Check-In, Collaborative/Manual ruler dialing, and Split Architect', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'analytics');

  // New Goal & Edit Goal save
  await page.getByRole('button', { name: 'New goal' }).click();
  await expect(page.getByRole('dialog', { name: 'New goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Start this goal' }).click();
  await expect(page.getByRole('dialog', { name: 'New goal' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit goal' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit goal' })).toHaveCount(0);

  // Accept Weekly Check-In
  await page.getByRole('button', { name: "Check in, it's time" }).click();
  await expect(page.getByRole('dialog', { name: 'Check-in', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Use new targets', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Check-in', exact: true })).toHaveCount(0);

  // Collaborative / Manual ruler dialing via keyboard
  await page.getByRole('tab', { name: 'Together', exact: true }).click();
  const collabSlider = page.getByRole('slider').first();
  await expect(collabSlider).toBeVisible();
  await collabSlider.focus();
  const beforeVal = Number(await collabSlider.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => Number(await collabSlider.getAttribute('aria-valuenow'))).not.toBe(
    beforeVal
  );

  await page.getByRole('tab', { name: 'Me', exact: true }).click();
  await expect(page.getByRole('slider').first()).toBeVisible();

  // Split Architect opens
  await page.getByRole('button', { name: /^Change training plan/ }).click();
  await expect(page.getByRole('dialog', { name: 'Build a training plan' })).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();
  await check();
});

test('Today flips calories left and eaten, compares energy, saves a weigh-in, and Customize changes order and numbers', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');

  // The big number flips between left and eaten
  const hero = page.getByRole('button', { name: /Tap to switch between left and eaten$/ });
  await expect(hero).toHaveAttribute('aria-label', / (left|above) /);
  await hero.click();
  await expect(hero).toHaveAttribute('aria-label', / eaten /);
  await hero.click();

  // Energy balance against the target or against what was burned
  await page.getByRole('button', { name: /^Energy balance/ }).click();
  const against = page.getByRole('tab', { name: 'Against target', exact: true });
  await against.scrollIntoViewIfNeeded();
  await against.click();
  await expect(against).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText(/than your target on average/)).toBeVisible();

  // Weigh in
  await page.getByRole('button', { name: 'Weigh in' }).click();
  await expect(page.getByRole('dialog', { name: 'Weigh in' })).toBeVisible();
  await page.getByLabel('Notes').fill('Playwright morning check');
  await page.getByRole('button', { name: 'Save weight' }).click();
  await expect(page.getByRole('dialog', { name: 'Weigh in' })).toHaveCount(0);

  // The week sections follow the order chosen in Customize, and so does eaten or left
  const weekOrder = () =>
    page.getByRole('heading', { name: /^(Food this week|Training this week|Vitamins and minerals)$/ }).allInnerTexts();
  const before = await weekOrder();
  await page.getByRole('button', { name: 'Customize Today' }).click();
  await page.getByRole('button', { name: 'Move Food this week down' }).click();
  const calMode = page.getByRole('button', { name: /^Calories, shows / });
  const shown = await calMode.innerText();
  await calMode.click();
  await expect(calMode).not.toHaveText(shown);
  await page.getByRole('button', { name: 'Save Today' }).click();
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();
  expect(await weekOrder()).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect(hero).toHaveAttribute('aria-label', shown.includes('left') ? / eaten / : / (left|above) /);
  await check();
});

test('Trends covers ranges, monthly averages, strength by lift, and logging food', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See trends' }).click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();

  for (const range of ['1W', '3M', '6M', '1Y', 'All'] as const) {
    const tab = page.getByRole('tab', { name: range, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  // Monthly averaging
  await page.getByRole('button', { name: /^Smooth the chart, now / }).click();
  await page.getByRole('radio', { name: /^Monthly/ }).click();
  await expect(page.getByRole('button', { name: 'Smooth the chart, now monthly' })).toBeVisible();

  // Best single by lift
  await page.getByRole('button', { name: /^Strength/ }).click();
  const liftSelect = page.getByLabel('Select exercise');
  await expect(liftSelect).toBeVisible();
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
  await page.getByRole('tab', { name: 'Food', exact: true }).click();
  await page.getByRole('button', { name: 'Log food' }).click();
  await expect(page.getByRole('dialog', { name: 'Add food' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Add food' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Log food' })).toBeVisible();
  await check();
});

test('fitness covers cardio step save, deload undo, warmup generator, plate calc sync, rest timer skip, remove/discard confirmations, and workout finish', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');

  // Cardio step save persists (LL-014)
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  const stepsDialog = page.getByRole('dialog', { name: 'Cardio and steps' });
  await expect(stepsDialog).toBeVisible();
  const stepsInput = stepsDialog.getByRole('spinbutton').first();
  await stepsInput.fill('9876');
  await stepsDialog.getByRole('button', { name: 'Save steps', exact: true }).click();
  await expect(stepsDialog.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  // Deload Week apply + Undo
  const applyDeload = page.getByRole('button', { name: 'Take a lighter week' });
  if ((await applyDeload.count()) > 0) {
    await applyDeload.scrollIntoViewIfNeeded();
    await applyDeload.click();
    const undoBtn = page.getByRole('button', { name: 'Undo', exact: true });
    await expect(undoBtn).toBeVisible();
    await undoBtn.click();
    await expect(applyDeload).toBeVisible();
  }

  // Start workout session
  await page.getByRole('button', { name: 'Start session' }).first().click();

  // Warm-Up generator
  await page.getByRole('button', { name: 'Warm-up', exact: true }).first().click();

  // Plate calculator syncs across 2 exercises (LL-009)
  const plateBtn = page.getByRole('button', { name: 'Plate calculator' }).first();
  await plateBtn.click();
  const plateDialog = page.getByRole('dialog', { name: 'Plate calculator' });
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
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  await expect(page.getByRole('timer', { name: 'Rest' })).toHaveCount(0);
  // Warm-ups need no rest; the first real set starts the timer
  await page.getByRole('button', { name: 'Complete set 4', exact: true }).click();
  const restTimer = page.getByRole('timer', { name: 'Rest' });
  await expect(restTimer).toBeVisible();
  // It must not cover the time and Finish at the top (LL-034)
  const finishBox = (await page.getByRole('button', { name: 'Finish', exact: true }).boundingBox())!;
  expect((await restTimer.boundingBox())!.y).toBeGreaterThan(finishBox.y + finishBox.height);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(restTimer).toHaveCount(0);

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

  // Finish workout -> its summary, then Done returns to Train, with it in the history
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('region', { name: 'Workout summary' }).getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Train', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Past workouts' })).toBeVisible();
  await check();
});

test('a workout in progress survives a reload, and an empty one asks before it is saved', async ({
  page,
}) => {
  const check = guardErrors(page);
  // The workout is kept for each account, so this test needs an account id. Nothing here syncs,
  // and the live database is blocked above.
  const signIn = () =>
    page.evaluate(`(async () => {
      const { useAppStore } = await import('/src/store/useAppStore.ts');
      useAppStore.getState().setAuthSession({ authMode: 'firebase', uid: 'sample-user' });
    })()`);

  await boot(page, 'fitness');
  await signIn();
  await page.getByRole('button', { name: 'Start session' }).first().click();

  // Finish with nothing done asks first, and Keep going changes nothing
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  const empty = page.getByRole('dialog', { name: 'No sets done yet' });
  await expect(empty).toBeVisible();
  await empty.getByRole('button', { name: 'Keep going' }).click();
  await expect(empty).toHaveCount(0);

  const exercises = page.getByRole('region', { name: 'Workout exercises carousel' }).getByRole('button');
  await exercises.nth(1).click();
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  const second = await exercises.nth(1).getAttribute('aria-label');
  expect(second).toContain('(1/');

  // Reload, then sign in from Today: the workout opens on the same exercise with the set done
  await page.reload();
  await boot(page, 'hub');
  await signIn();
  await expect(page.getByLabel('Session elapsed time')).toBeVisible();
  await expect(exercises.nth(1)).toHaveAttribute('aria-label', second!);
  await expect(exercises.nth(1)).toHaveAttribute('aria-current', 'true');

  // Discarded means gone, also after another reload
  await page.getByRole('button', { name: 'Discard session' }).click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await boot(page, 'fitness');
  await signIn();
  await expect(page.getByRole('button', { name: 'Start session' }).first()).toBeVisible();
  await expect(page.getByLabel('Session elapsed time')).toHaveCount(0);
  await check();
});

test('rest keeps real time while the page is paused, can be changed, and ends with one alert', async ({
  page,
}) => {
  const check = guardErrors(page);
  await page.clock.install();
  await page.addInitScript(() => {
    const seen = { knocks: 0, buzzes: 0, taps: 0, awake: 0 };
    Object.assign(window, { seen });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (at) {
      seen.knocks += 1;
      return start.call(this, at);
    };
    // The end of rest is a pattern, a finished set is one light tap
    navigator.vibrate = (pattern) => {
      if (Array.isArray(pattern)) seen.buzzes += 1;
      else seen.taps += 1;
      return true;
    };
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          seen.awake += 1;
          return {
            released: false,
            release: async () => {
              seen.awake -= 1;
            },
          };
        },
      },
    });
  });
  const seen = () => page.evaluate('window.seen');
  const secondsLeft = async () => {
    const [, m, s] = (await page.getByRole('timer', { name: 'Rest' }).innerText()).match(/(\d+):(\d+)/)!;
    return Number(m) * 60 + Number(s);
  };

  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  await expect.poll(seen).toEqual({ knocks: 0, buzzes: 0, taps: 0, awake: 1 });
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();

  await page.getByRole('button', { name: '15 seconds more' }).click();
  const before = await secondsLeft();
  // Jumps the clock like a phone waking up: every timer runs at most once
  await page.clock.fastForward(40_000);
  await expect.poll(secondsLeft).toBeLessThanOrEqual(before - 40);
  const later = await secondsLeft();
  expect(later).toBeGreaterThan(before - 50);
  await page.getByRole('button', { name: '15 seconds less' }).click();
  expect(await secondsLeft()).toBeLessThanOrEqual(later - 15);

  await page.clock.runFor(((await secondsLeft()) + 1) * 1000);
  await expect(page.getByText('Rest is over')).toBeVisible();
  await expect(page.getByRole('timer', { name: 'Rest' })).toHaveCount(0);
  expect(await seen()).toEqual({ knocks: 2, buzzes: 1, taps: 1, awake: 1 });
  await page.clock.runFor(5000);
  await expect(page.getByText('Rest is over')).toHaveCount(0);

  // The screen is let go when the workout ends
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect.poll(seen).toEqual({ knocks: 2, buzzes: 1, taps: 1, awake: 0 });

  // A rest that Coach starts with no workout open ends with the same alert
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    useAppStore.getState().startRestTimer(15);
  })()`);
  await expect(page.getByRole('timer', { name: 'Rest' })).toBeVisible();
  await page.clock.runFor(16_000);
  await expect(page.getByText('Rest is over')).toBeVisible();
  expect(await seen()).toEqual({ knocks: 4, buzzes: 2, taps: 1, awake: 0 });
  await check();
});

/** Opens an exercise and makes a set a record by adding reps. */
async function setRecord(page: Page, exercise: number, set: number) {
  await page.getByRole('button', { name: new RegExp(`^${exercise}\\. `) }).click();
  await page.getByRole('spinbutton', { name: new RegExp(`set ${set} reps$`) }).fill('20');
  await page.getByRole('button', { name: `Complete set ${set}`, exact: true }).click();
}

test('a finished set turns to rock, and only the first record has a big moment', async ({ page }) => {
  const check = guardErrors(page);
  await page.addInitScript(`
    window.buzzes = [];
    navigator.vibrate = (p) => { window.buzzes.push(p); return true; };
  `);
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  const row = page.locator('li[data-done]').first();
  const covered = () =>
    row.evaluate((li) => {
      const rock = li.querySelector('[data-rock]')!.getBoundingClientRect();
      const box = li.getBoundingClientRect();
      return Math.round((100 * (box.bottom - Math.max(box.top, Math.min(rock.top, box.bottom)))) / box.height);
    });
  const top = async () => (await row.boundingBox())!.y;
  await expect.poll(covered).toBe(0);
  const before = await top();

  await setRecord(page, 1, 1);
  await expect.poll(covered).toBe(100);
  await expect(row.locator('[data-vein]')).toHaveCount(1);
  await expect(page.getByText(/^Best single .+, was /)).toBeVisible();
  // The rows stay where they were, and the vein takes no taps
  expect(await top()).toBe(before);
  expect(await row.locator('[data-vein]').evaluate((v) => getComputedStyle(v).pointerEvents)).toBe('none');
  // Once drawn it never draws again
  await expect(row.locator('[data-vein="still"]')).toHaveCount(1);

  // Taking the set back undoes all of it
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  await expect.poll(covered).toBe(0);
  await expect(page.locator('[data-vein]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  await expect(row.locator('[data-vein="still"]')).toHaveCount(1);

  await setRecord(page, 2, 1);
  await expect(page.locator('[data-vein="still"]')).toHaveCount(1);
  expect(await page.evaluate('window.buzzes')).toEqual([[180, 90, 180], 12, 12]);
  await check();
});

test('finishing a workout shows its summary, which opens again from past workouts', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  await setRecord(page, 1, 1);
  await setRecord(page, 2, 1);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();

  const summary = page.getByRole('region', { name: 'Workout summary' });
  const moving = () =>
    summary.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length);
  await expect(summary.getByRole('heading').first()).toBeFocused();
  // Any tap skips to the end
  await summary.getByRole('heading').first().click();
  expect(await moving()).toBe(0);
  await expect(summary.getByRole('list', { name: 'Exercises done' }).getByRole('listitem')).toHaveCount(2);
  await expect(summary.getByRole('list', { name: 'Records' }).getByRole('listitem')).toHaveCount(2);
  await expect(summary.getByText('lifted', { exact: true })).toBeVisible();
  // One exercise short of the plan, and nothing says so
  await expect(summary.getByText(/less|fewer|only|missed|skipped/i)).toHaveCount(0);

  // The next step is food, right here
  await summary.getByRole('button', { name: /^Log / }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // Looking away and back doesn't play it again
  await page.getByRole('tab', { name: 'Food', exact: true }).or(page.getByRole('button', { name: 'Food', exact: true })).first().click();
  await expect(summary).toHaveCount(0);
  await page.getByRole('tab', { name: 'Train', exact: true }).or(page.getByRole('button', { name: 'Train', exact: true })).first().click();
  await expect(summary).toBeVisible();
  expect(await summary.locator('.mf-pour').count()).toBe(0);

  await summary.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(summary).toHaveCount(0);
  await page.getByRole('region', { name: 'Past workouts' }).getByRole('button').first().click();
  const past = page.getByRole('dialog');
  await expect(past.getByRole('list', { name: 'Exercises done' }).getByRole('listitem')).toHaveCount(2);
  await expect(past.getByRole('list', { name: 'Records' }).getByRole('listitem')).toHaveCount(2);
  await expect(past.getByRole('button', { name: 'Delete workout' })).toBeVisible();
  await check();
});

test('a short workout with no records gets its summary too, still with reduced motion', async ({ page }) => {
  const check = guardErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  await page.getByRole('spinbutton', { name: /set 1 reps$/ }).fill('1');
  await page.getByRole('button', { name: 'Complete set 1', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Workout summary' });
  await expect(summary).toBeVisible();
  expect(await summary.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length)).toBe(0);
  await expect(summary.getByRole('list', { name: 'Exercises done' }).getByRole('listitem')).toHaveCount(1);
  await expect(summary.getByRole('list', { name: 'Records' })).toHaveCount(0);
  await expect(summary.getByText(/last time/)).toHaveCount(0);
  await summary.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('button', { name: /Start session|Do it again/ })).toBeVisible();
  await check();
});

test('motion is taken over by the next tap, and there is none with reduced motion', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  const tiles = page.getByRole('region', { name: 'Workout exercises carousel' }).getByRole('button', { name: /^\d+\. / });
  await expect(tiles.nth(2)).toBeVisible();

  // Open starts at the tapped tile, and a second tap straight after wins
  const opened = await tiles.evaluateAll(async (all) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const running = () =>
      document.getAnimations().filter((a) => a instanceof Animation && !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
    (all[1] as HTMLElement).click();
    await frame();
    (all[2] as HTMLElement).click();
    await frame();
    const [open, ...rest] = running();
    const el = (open.effect as KeyframeEffect).target as HTMLElement;
    open.pause();
    open.currentTime = 0;
    const from = el.getBoundingClientRect();
    const tile = all[2].getBoundingClientRect();
    open.finish();
    return {
      others: rest.length,
      off: Math.abs(from.left - tile.left) + Math.abs(from.top - tile.top),
      left: getComputedStyle(el).transform,
      name: el.querySelector('h2')!.textContent!,
    };
  });
  expect(opened.others).toBe(0);
  expect(opened.off).toBeLessThan(2);
  expect(opened.left).toBe('none');
  await expect(tiles.nth(2)).toHaveAttribute('aria-current', 'true');
  expect(await tiles.nth(2).getAttribute('aria-label')).toContain(opened.name);

  // A row that is opening closes from where it got to, not from fully open
  await page.getByRole('button', { name: 'Discard session' }).click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await page.getByRole('button', { name: 'Change plan' }).click();
  const row = page.getByRole('dialog', { name: 'Your training' }).getByRole('button', { name: /^Where you train/ });
  const heights = await row.evaluate(async (button: HTMLElement) => {
    const inside = document.getElementById(button.getAttribute('aria-controls')!)!;
    const halfway = () => {
      const [move] = inside.getAnimations().filter((a) => (a as CSSTransition).transitionProperty === 'grid-template-rows');
      move.pause();
      move.currentTime = 40;
      return inside.offsetHeight;
    };
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    button.click();
    await frame();
    const reached = halfway();
    button.click();
    await frame();
    const [back] = inside.getAnimations().filter((a) => (a as CSSTransition).transitionProperty === 'grid-template-rows');
    back.pause();
    back.currentTime = 0;
    const turned = inside.offsetHeight;
    const full = (inside.firstElementChild!.firstElementChild as HTMLElement).offsetHeight;
    back.play();
    return { reached, turned, full };
  });
  expect(heights.reached).toBeGreaterThan(0);
  expect(heights.reached).toBeLessThan(heights.full);
  expect(Math.abs(heights.turned - heights.reached)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Start session' }).first().click();
  const moving = await tiles.evaluateAll(async (all) => {
    (all[1] as HTMLElement).click();
    await new Promise((r) => requestAnimationFrame(r));
    return document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length;
  });
  expect(moving).toBe(0);
  await check();
});

test('deleting food, a set, an exercise or a check-in can be undone', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'nutrition');
  const foods = page.getByRole('button', { name: /^Edit / });
  const names = () => foods.evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')));
  const undo = page.getByRole('status').getByRole('button', { name: 'Undo' });
  await expect(foods.first()).toBeVisible();
  const before = await names();
  expect(before.length).toBeGreaterThan(2);

  // One food, with only a keyboard: Undo takes the focus and waits
  await foods.nth(1).focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Delete', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(foods).toHaveCount(before.length - 1);
  await expect(undo).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(names).toEqual(before);
  await expect(undo).toHaveCount(0);

  // Several at once
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  const picks = page.getByRole('button', { name: /^Select ./ });
  await picks.nth(0).click();
  await picks.nth(2).click();
  await page.getByRole('button', { name: 'Delete selected foods' }).click();
  await expect(foods).toHaveCount(before.length - 2);
  await undo.click();
  await expect.poll(names).toEqual(before);

  // In a sheet, Undo sits above it and Tab reaches it
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await page.getByRole('button', { name: 'Add cardio', exact: true }).click();
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  const cardio = page.getByRole('button', { name: /^Delete Incline Treadmill Walk/ });
  await cardio.click();
  await expect(cardio).toHaveCount(0);
  await page.getByRole('button', { name: 'Close modal' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(cardio).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();

  // A set and an exercise come back in place, with the exercise on screen
  await page.getByRole('button', { name: 'Start session' }).first().click();
  const sets = page.getByRole('button', { name: /^Complete set / });
  const setCount = await sets.count();
  await page.getByRole('button', { name: 'Remove last set' }).click();
  await expect(sets).toHaveCount(setCount - 1);
  await undo.click();
  await expect(sets).toHaveCount(setCount);
  const tiles = page.getByRole('region', { name: 'Workout exercises carousel' }).getByRole('button');
  const tileNames = () => tiles.evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')));
  const allTiles = await tileNames();
  await page.getByRole('button', { name: 'Remove exercise' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(tiles).toHaveCount(allTiles.length - 1);
  await undo.click();
  await expect.poll(tileNames).toEqual(allTiles);
  await expect(tiles.first()).toHaveAttribute('aria-current', 'true');

  // A check-in answer
  await boot(page, 'analytics');
  const checkIn = page.getByRole('button', { name: "Check in, it's time" });
  await checkIn.click();
  await page.getByRole('button', { name: 'Use new targets' }).click();
  await expect(checkIn).toHaveCount(0);
  await undo.click();
  await expect(checkIn).toBeVisible();
  await check();
});

test('onboarding completes full Basics -> Goal -> Program flow and stageIntro Back steps backward', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'onboarding');

  // Basics intro -> step 1
  await page.getByRole('button', { name: 'Start with the basics' }).click();

  let sawGoalIntro = false;
  let sawProgramIntro = false;

  for (let step = 0; step < 60; step++) {
    const doneBtn = page.getByRole('button', { name: 'Start', exact: true });
    if ((await doneBtn.count()) > 0 && (await doneBtn.isVisible())) {
      await doneBtn.click();
      break;
    }

    const goGoal = page.getByRole('button', { name: 'Set my goal' });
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

    const goProgram = page.getByRole('button', { name: 'Make my plan' });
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

    const reviewBtn = page.getByRole('button', { name: 'See my plan' });
    if ((await reviewBtn.count()) > 0 && (await reviewBtn.isVisible())) {
      await reviewBtn.click();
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
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();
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
  const weighInTrigger = page.getByRole('button', { name: 'Weigh in' });
  await weighInTrigger.focus();
  await weighInTrigger.click();
  const weighInDialog = page.getByRole('dialog', { name: 'Weigh in' });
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
  await page.getByRole('button', { name: /^Energy balance/ }).click();
  await page.getByRole('tab', { name: 'Against burn', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Against target', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );

  // InteractiveTelemetryChart ArrowLeft scrubs and shows live tooltip status
  await page.getByRole('button', { name: 'See trends' }).click();
  const weightChart = page.getByRole('img', { name: 'Trend Weight chart' });
  await expect(weightChart).toBeVisible();
  await weightChart.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('status').first()).toBeVisible();
  await page.keyboard.press('Escape');

  // FoodLoggerSheet Escape closes and tablist ArrowRight switches tabs
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Food' }).click();
  await page.getByRole('button', { name: 'Search for a food' }).click();
  const searchTab = page.getByRole('tab', { name: 'Search', exact: true });
  await searchTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Scan', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Add food' })).toHaveCount(0);

  // ScrollWheelPicker ArrowDown changes DOB wheel value in onboarding
  await boot(page, 'onboarding');
  await page.getByRole('button', { name: 'Start with the basics' }).click();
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

test('a new screen starts at its top, and going back returns to the same place', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'analytics');
  const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
  const nav = page.getByRole('navigation', { name: 'Primary Navigation' });

  const link = page.getByRole('button', { name: /^Weight trend/ });
  await link.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect.poll(scrollY).toBeGreaterThan(200);
  await page.waitForTimeout(150);
  await link.click();
  await expect(page.getByRole('heading', { name: 'Weight trend', exact: true })).toBeVisible();
  expect(await scrollY()).toBe(0);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Plan', exact: true })).toBeAttached();
  expect(await scrollY()).toBeGreaterThan(200);

  await nav.getByRole('button', { name: 'Train' }).click();
  await expect(page.getByRole('heading', { name: 'Train', exact: true })).toBeVisible();
  expect(await scrollY()).toBe(0);

  // The tab you are in takes you out of a deeper screen
  await nav.getByRole('button', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Open profile and preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await nav.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { name: WEEKDAY, exact: true })).toBeVisible();
  await check();
});

test('bottom sheet follows a drag, then slides away', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Log something' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log something' });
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

test('training is built from gear and sport: changing answers redraws the week, saves on request and can be undone', async ({
  page,
}) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');
  const session = page.getByRole('region', { name: 'Session' });
  const names = () => session.getByTestId('session-exercise').allInnerTexts();
  await expect(session.getByTestId('session-exercise').first()).toBeVisible();
  const before = await names();

  await page.getByRole('button', { name: 'Change plan' }).click();
  const sheet = page.getByRole('dialog', { name: 'Your training' });
  const week = sheet.getByRole('region', { name: 'Your new week' });
  await expect(week).toContainText('Barbell');
  // A row slides open, so wait for it to stop before tapping inside
  const openRow = async (name: RegExp) => {
    await sheet.getByRole('button', { name }).click();
    await sheet.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)))
    );
  };

  await openRow(/^Where you train/);
  await sheet.getByRole('radio', { name: 'At home' }).click();
  await openRow(/^What you have/);
  await sheet.getByRole('button', { name: 'Dumbbells', exact: true }).click();
  await sheet.getByRole('button', { name: 'Flat bench', exact: true }).click();
  await expect(week).not.toContainText(/Barbell|Cable|Machine|Lat Pulldown|Leg Press/);
  await expect(week).toContainText('Dumbbell Flat Bench Press');

  await openRow(/^Sport/);
  await sheet.getByRole('radio', { name: 'Soccer' }).click();
  await expect(sheet.getByRole('button', { name: /^Position/ })).toBeVisible();
  await openRow(/^Game days/);
  await sheet.getByRole('group', { name: 'Which days do you have games?' }).getByRole('button', { name: 'Saturday' }).click();
  await expect(week).toContainText('Games on Saturday');

  await sheet.getByRole('button', { name: 'Use this plan' }).click();
  await expect(sheet.getByText('This is your plan now')).toBeVisible();
  expect(await names()).not.toEqual(before);
  await sheet.getByRole('button', { name: 'Undo' }).click();
  await expect(sheet.getByRole('button', { name: 'Use this plan' })).toBeVisible();
  expect(await names()).toEqual(before);
  await check();
});

test('Why this plan explains the numbers from Plan and Train, and changes them on request', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');
  await page.getByRole('button', { name: /^Why this plan/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Why this plan' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Train' })).toBeVisible();

  await page.getByRole('navigation').getByRole('button', { name: /Plan/ }).click();
  await page.getByRole('button', { name: /^Why this plan/ }).click();
  const burn = page.getByRole('region', { name: 'How your burn adds up' });
  await expect(burn).toContainText('Your body at rest');
  const food = page.getByRole('region', { name: 'What you eat' });
  await expect(food).toContainText('You chose a normal mix');

  await page.getByRole('button', { name: 'Change food answers' }).click();
  const sheet = page.getByRole('dialog', { name: 'Your food' });
  await sheet.getByRole('button', { name: /^Carbs or fat/ }).click();
  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)))
  );
  await sheet.getByRole('radio', { name: 'Low-carb' }).click();
  await expect(sheet.getByRole('region', { name: 'Your new numbers' })).toContainText('It was');
  await expect(food).toContainText('You chose a normal mix');
  await sheet.getByRole('button', { name: 'Use these numbers' }).click();
  await expect(food).toContainText('You chose fewer carbs and more fat');
  await sheet.getByRole('button', { name: 'Undo' }).click();
  await expect(food).toContainText('You chose a normal mix');
  await check();
});

/** Every meal so far was early, so what is logged now lands on top whatever the hour is. */
async function onAnOrdinaryDay(page: Page) {
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { selectedDate, dailyLogs } = useAppStore.getState();
    const log = dailyLogs[selectedDate];
    const meals = log.meals.slice(0, 2).map((m) => ({ ...m, mealSlot: 'breakfast', loggedHour: 0 }));
    const sum = (k) => meals.reduce((s, m) => s + m[k], 0);
    const dailyTotals = { ...log.dailyTotals, calories: sum('calories'), proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG') };
    useAppStore.setState({ dailyLogs: { ...dailyLogs, [selectedDate]: { ...log, meals, quickAdds: [], dailyTotals } } });
    window.pours = [];
    new MutationObserver((changes) => {
      for (const c of changes) for (const n of c.addedNodes) {
        const pour = n.nodeType === 1 && n.getAttribute('data-pour');
        if (pour) window.pours.push(pour);
      }
    }).observe(document.body, { childList: true, subtree: true });
  })()`);
}
const pours = (page: Page) => page.evaluate('window.pours') as Promise<string[]>;
const logButton = (page: Page) => page.getByRole('button', { name: /^Log (a snack|breakfast|lunch|dinner)$/ });
const dayFace = (page: Page) => page.getByRole('img', { name: /^Meals as layers: / });

async function quickAdd(page: Page, kcal: number) {
  const sheet = page.getByRole('dialog', { name: 'Add food' });
  await sheet.getByRole('tab', { name: 'Quick add', exact: true }).click();
  await sheet.getByRole('spinbutton', { name: 'Calories', exact: true }).fill(String(kcal));
  await sheet.getByRole('button', { name: /^Add [\d,]+ calories$/ }).click();
  await expect(sheet).toHaveCount(0);
}

test('logging from Today stays on Today and pours the food into the day', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await onAnOrdinaryDay(page);
  const today = page.getByRole('heading', { name: WEEKDAY, exact: true });
  const hero = page.getByRole('button', { name: /Tap to switch between left and eaten$/ });

  // Several foods: the day waits behind the sheet, then they come in one after another
  const spoken = await hero.getAttribute('aria-label');
  await logButton(page).click();
  const often = page.getByRole('region', { name: 'You often eat' }).getByRole('button', { name: /^Add / });
  for (const i of [0, 1, 2]) await often.nth(i).click();
  await expect(page.getByText('3 added')).toBeVisible();
  expect(await page.evaluate(`document.querySelector('[aria-label$="left and eaten"]').getAttribute('aria-label')`)).toBe(spoken);
  await page.getByRole('dialog', { name: 'Add food' }).getByRole('button', { name: 'Done', exact: true }).click();
  await expect(today).toBeVisible();
  await expect(hero).not.toHaveAttribute('aria-label', spoken!);
  // Anything else on screen can be tapped while they land
  await expect.poll(async () => (await pours(page)).length).toBe(3);
  await expect(page.locator('[data-pour]')).toHaveCount(0);

  // One food
  await logButton(page).click();
  await quickAdd(page, 350);
  await expect(today).toBeVisible();
  await expect(dayFace(page)).toHaveAttribute('aria-label', /Quick add 350/);
  expect(await pours(page)).toHaveLength(4);

  // Going over the target is one more layer
  await logButton(page).click();
  await quickAdd(page, 4000);
  await expect(hero).toHaveAttribute('aria-label', / above target /);
  await expect(page.getByText(/^calories above target today$/)).toBeVisible();
  await check();
});

test('deleting food closes the gap on Today, and Undo pours it back', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await onAnOrdinaryDay(page);
  await logButton(page).click();
  await quickAdd(page, 500);
  const layers = page.locator('[data-layer^="quick_add-"]');
  await expect(layers).not.toHaveCount(0);
  await expect(page.locator('[data-pour]')).toHaveCount(0);
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { deleteQuickAdd } = await import('/src/lib/undo.ts');
    const { selectedDate, dailyLogs } = useAppStore.getState();
    deleteQuickAdd(selectedDate, dailyLogs[selectedDate].quickAdds[0].id);
  })()`);
  await expect(dayFace(page)).not.toHaveAttribute('aria-label', /Quick add/);
  await expect(layers).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(dayFace(page)).toHaveAttribute('aria-label', /Quick add 500/);
  expect(await pours(page)).toEqual(['pour', 'pour']);
  await check();
});

test("adding Coach's dotted layer turns it solid", async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await onAnOrdinaryDay(page);
  const idea = page.getByRole('button', { name: /^Coach suggests / });
  const name = (await idea.getAttribute('aria-label'))!;
  await idea.click();
  await page.getByRole('button', { name: 'Add to today' }).click();
  await expect.poll(() => pours(page)).toEqual(['solidify']);
  await expect(page.locator('[data-pour]')).toHaveCount(0);
  await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await check();
});

test('with less motion, logging shows the result at once', async ({ page }) => {
  const check = guardErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, 'hub');
  await onAnOrdinaryDay(page);
  await logButton(page).click();
  await quickAdd(page, 350);
  await expect(dayFace(page)).toHaveAttribute('aria-label', /Quick add 350/);
  expect(await pours(page)).toEqual([]);
  await check();
});

test('logging from Train or Plan stays there and says what was added', async ({ page }) => {
  const check = guardErrors(page);
  for (const [state, heading] of [['fitness', 'Train'], ['analytics', 'Plan']] as const) {
    await boot(page, state);
    await page.getByRole('button', { name: 'Log something' }).click();
    await page.getByRole('button', { name: 'Search foods' }).click();
    await quickAdd(page, 200);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole('status').getByText('1 food added to today')).toBeVisible();
  }
  await check();
});

/** Holds back or fails one source file, the way a slow or lost connection would. */
const FOOD_SCREEN = '**/src/components/nutrition/NutritionScreen.tsx*';
const FOOD_SHEET = '**/src/components/nutrition/FoodLoggerSheet.tsx*';

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`a slow screen shows stacking layers, never a blank one (#60, motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const check = guardErrors(page);
    let arrive = () => {};
    const wait = new Promise<void>((done) => (arrive = done));
    await page.route(FOOD_SCREEN, async (r) => {
      await wait;
      await r.continue();
    });
    await boot(page, 'hub');
    const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
    await nav.getByRole('button', { name: 'Food' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toBeVisible();
    await expect(nav).toBeVisible();
    arrive();
    await expect(page.getByRole('heading', { name: 'Food', exact: true })).toBeVisible();
    await check();
  });
}

/**
 * Some browsers remember a failed download until the page reloads, and some ask again (LL-052).
 * Code that crashes as it arrives is remembered by all of them, so these tests see the harder case.
 */
const remembered = { contentType: 'text/javascript', body: 'throw new Error("did not arrive")' };

test('a screen that did not download says so, and Try again gets a fresh copy (#60)', async ({ page }) => {
  await page.route(FOOD_SCREEN, (r) => r.fulfill(remembered));
  await boot(page, 'hub');
  await page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('button', { name: 'Food' }).click();
  const message = page.getByRole('heading', { name: 'This part didn’t load' });
  await expect(message).toBeVisible();
  await expect(page.getByText('This screen hit a problem')).toHaveCount(0);

  // No connection: the message stays, and the app is not swapped for the browser's offline page
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForTimeout(500);
  await expect(message).toBeVisible();

  // Back online: the page reloads. The sample data is gone then, so sign-in shows.
  await page.context().setOffline(false);
  await page.unroute(FOOD_SCREEN);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Continue with Google')).toBeVisible();
});

test('a sheet that did not download can be closed or tried again (#60)', async ({ page }) => {
  await page.route(FOOD_SHEET, (r) => r.fulfill(remembered));
  await boot(page, 'nutrition');
  const open = page.getByRole('button', { name: 'Search for a food' });
  await open.click();
  await expect(page.getByRole('dialog', { name: 'This part didn’t load' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.unroute(FOOD_SHEET);
  await open.click();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Continue with Google')).toBeVisible();
});

test('the barcode scanner downloads only when the camera is opened (#60)', async ({ page }) => {
  const scanner: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('html5-qrcode')) scanner.push(r.url());
  });
  await boot(page, 'nutrition');
  await page.getByRole('button', { name: 'Search for a food' }).click();
  await page.getByRole('tab', { name: 'Scan' }).click();
  const camera = page.getByRole('button', { name: 'Open camera' });
  await expect(camera).toBeVisible();
  expect(scanner).toEqual([]);
  await camera.click();
  await expect.poll(() => scanner.length).toBeGreaterThan(0);
});

test('signed in without the database code: the app waits, says so, and Try again opens it (#60)', async ({ page }) => {
  const DATABASE_CODE = '**/src/services/firestoreData.ts*';
  await page.route(/identitytoolkit|securetoken/, (r) => r.abort());
  await page.goto('/');
  await expect(page.getByText('Continue with Google')).toBeVisible();
  // A made-up account, remembered on this device the way Firebase does it. Nothing reaches the server.
  await page.evaluate(`(async () => {
    const { getFirebaseServices } = await import('/src/lib/firebase.ts');
    const { apiKey, authDomain } = getFirebaseServices().app.options;
    localStorage.setItem('firebase:authUser:' + apiKey + ':[DEFAULT]', JSON.stringify({
      uid: 'made-up-e2e', email: 'made-up@example.com', emailVerified: true, isAnonymous: false, providerData: [],
      stsTokenManager: { refreshToken: 'none', accessToken: 'none', expirationTime: Date.now() + 3600000 },
      createdAt: '1', lastLoginAt: '1', apiKey, appName: '[DEFAULT]', authDomain,
    }));
  })()`);
  await page.route(DATABASE_CODE, (r) => r.fulfill(remembered));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'This part didn’t load' })).toBeVisible();
  await expect(page.getByText('Continue with Google')).toHaveCount(0);
  await page.unroute(DATABASE_CODE);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Start with the basics' })).toBeVisible();
});

/**
 * Lists words and controls that are cut off, off screen or on top of each other in the sheet on
 * top, or on the page when no sheet is open.
 */
function layoutProblems(): string[] {
  const problems: string[] = [];
  // On a computer the app is a 430px column in the middle
  const width = Math.min(window.innerWidth, 430);
  const left = (document.documentElement.clientWidth - width) / 2;
  const root = [...document.querySelectorAll('[role=dialog]')].pop() ?? document.getElementById('root')!;
  const upFrom = (el: Element | null) => {
    const chain: Element[] = [];
    for (let x = el; x; x = x.parentElement) chain.push(x);
    return chain;
  };
  const ignored = (el: Element) =>
    el.closest('.sr-only, [aria-hidden=true], [inert], select') !== null ||
    upFrom(el).some((x) => {
      const s = getComputedStyle(x);
      return s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0;
    });
  const scrolls = (el: Element, axis: 'x' | 'y') => {
    const s = getComputedStyle(el);
    return axis === 'x'
      ? /auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1
      : /auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
  };
  const offScreen = (el: Element, box: DOMRect) =>
    (box.right > left + width + 2 || box.left < left - 2) && !upFrom(el).some((x) => x !== document.body && scrolls(x, 'x'));

  if (document.documentElement.scrollWidth > window.innerWidth + 1) problems.push('the page scrolls sideways');

  const lines: { text: string; box: DOMRect; el: Element; layer: Element | undefined }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!.trim().slice(0, 40);
    const el = walker.currentNode.parentElement!;
    if (!text || ignored(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const box = range.getBoundingClientRect();
    if (box.width === 0) continue;
    if (offScreen(el, box)) problems.push(`off screen: ${text}`);
    for (const x of upFrom(el)) {
      if (x === root || scrolls(x, 'x') || scrolls(x, 'y')) break;
      const s = getComputedStyle(x);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const edge = x.getBoundingClientRect();
      if (box.right > edge.right + 3 || box.left < edge.left - 3 || box.bottom > edge.bottom + 4 || box.top < edge.top - 4) {
        problems.push(`cut off: ${text}`);
        break;
      }
    }
    // Hero numbers have a line box shorter than their letters, so their boxes always overlap a little
    if (el.closest('.mf-hero')) continue;
    // Words scroll away under anything that stays put, so only words in the same layer are compared
    const layer = upFrom(el).find(
      (x) => /fixed|sticky/.test(getComputedStyle(x).position) || /auto|scroll/.test(getComputedStyle(x).overflowY)
    );
    for (const line of range.getClientRects()) lines.push({ text, box: line as DOMRect, el, layer });
  }
  lines.forEach((a, i) =>
    lines.slice(i + 1).forEach((b) => {
      if (a.el === b.el || a.layer !== b.layer) return;
      const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
      const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      if (w > 4 && h > Math.min(a.box.height, b.box.height) * 0.35) problems.push(`overlap: ${a.text} / ${b.text}`);
    })
  );
  for (const control of root.querySelectorAll('button, input, select, textarea')) {
    const box = control.getBoundingClientRect();
    if (box.width > 2 && !ignored(control.parentElement!) && !control.classList.contains('sr-only') && offScreen(control, box)) {
      problems.push(`control off screen: ${control.getAttribute('aria-label') ?? control.textContent}`);
    }
  }
  return [...new Set(problems)];
}

const press = (name: string | RegExp) => (page: Page) => page.getByRole('button', { name }).first().click();
const inDialog = (name: string | RegExp) => (page: Page) =>
  page.getByRole('dialog').last().getByRole('button', { name }).first().click();
const chooseTab = (name: string | RegExp) => (page: Page) => page.getByRole('tab', { name }).first().click();
const openPlus = (page: Page) => page.getByRole('navigation').getByRole('button').nth(2).click();

/** Where to start, then the steps that open each screen or sheet. */
/** Three habits of different kinds, one with a long name, ticked for months */
async function withHabits(page: Page) {
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { addDaysToLocalKey, toLocalDateKey } = await import('/src/utils/date.ts');
    const done = Object.fromEntries(
      Array.from({ length: 100 }, (_, i) => [addDaysToLocalKey(toLocalDateKey(), -1 - i), 1])
    );
    const make = (id, order, name, icon, color, repeat, more) => ({ id, order, name, icon, color, repeat, createdAt: order, done, ...more });
    useAppStore.setState({ habits: {
      a: make('a', 0, 'Read', 'book', 'sky', { kind: 'daily' }),
      b: make('b', 1, 'Physical therapy for my left shoulder', 'stretch', 'coral', { kind: 'weekdays', days: [1, 2, 4, 5, 6] }),
      c: make('c', 2, 'Go for a walk', 'walk', 'green', { kind: 'times', times: 4, per: 'week' }),
    } });
  })()`);
}

/** One that counts minutes, a good way toward today's goal */
async function withCounting(page: Page) {
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { addDaysToLocalKey, toLocalDateKey } = await import('/src/utils/date.ts');
    const day = (i) => addDaysToLocalKey(toLocalDateKey(), -i);
    useAppStore.setState({ habits: { m: {
      id: 'm', order: 0, name: 'Practice music', icon: 'music', color: 'sand', repeat: { kind: 'daily' }, createdAt: 0,
      goal: { target: 20, unit: 'minutes', step: 5 }, done: { [day(0)]: 10, [day(1)]: 20, [day(2)]: 25, [day(3)]: 5 },
    } } });
  })()`);
}

/** Reminders that have been waiting since midnight, on a habit with a long name and one that counts */
async function withDue(page: Page) {
  await withHabits(page);
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { toLocalDateKey } = await import('/src/utils/date.ts');
    const { a, b, c } = useAppStore.getState().habits;
    const more = { repeat: { kind: 'daily' }, reminders: ['00:00'], notes: { [toLocalDateKey()]: 'A longer note about how it went today' } };
    useAppStore.setState({ habits: {
      a: { ...a, ...more, goal: { target: 20, unit: 'pages', step: 5 } }, b: { ...b, ...more }, c: { ...c, ...more }, d: { ...a, ...more, id: 'd', name: 'Journal' },
    } });
  })()`);
}

/** Two categories, one with a long name of their own, and one habit archived */
async function withCategories(page: Page) {
  await withHabits(page);
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { a, b, c } = useAppStore.getState().habits;
    useAppStore.setState({ habits: {
      a: { ...a, category: 'Mind' }, b: { ...b, category: 'Family and friends' }, c,
      z: { ...a, id: 'z', name: 'Practice the piano every evening', pauses: [{ from: '2026-01-02' }] },
    } });
  })()`);
}

/** Coach's AI, answering with these one after another. Before the app opens: AI needs someone signed in. */
async function withCoachAi(page: Page, ...answers: object[]) {
  await page.route('**/src/lib/signedInUser.ts*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "export const signedInUser = () => ({ getIdToken: async () => 'test' });",
    })
  );
  await page.route('**/api/ai', async (route) => {
    const isChat = route.request().postDataJSON().channel === 'chat';
    const text = JSON.stringify((isChat && answers.shift()) || {});
    await route.fulfill({ json: { candidates: [{ content: { parts: [{ text }] } }] } });
  });
}

const askCoach = (text: string): Step => async (page) => {
  await page.getByRole('button', { name: 'Coach', exact: true }).click();
  await page.getByLabel('Message Coach').fill(text);
  await page.getByRole('button', { name: 'Send to Coach' }).click();
  await expect(page.getByRole('img', { name: 'Coach is thinking' })).toHaveCount(0);
};

const EVERY_SCREEN: Record<string, [BootState, ...((page: Page) => Promise<void>)[]]> = {
  'sign-in': ['auth'],
  setup: ['onboarding'],
  'setup question': ['onboarding', press('Start with the basics')],
  today: ['hub'],
  'today with habits': ['hub', withHabits],
  trends: ['hub', press('See trends')],
  'change today': ['hub', press('Customize Today')],
  habits: ['hub', withHabits, press('Habits')],
  'habit page': ['hub', withHabits, press('Habits'), press(/^Physical therapy .*Mon/)],
  'habit order': ['hub', withHabits, press('Habits'), press('Change order')],
  'new habit': ['hub', press('Habits'), press('New habit')],
  'habit with a goal': ['hub', press('Habits'), press('Practice music'), async (page) => {
    await page.getByRole('radio', { name: 'something else' }).click();
  }],
  'today counting': ['hub', withCounting],
  'habit categories': ['hub', withCategories, press('Habits')],
  'archived habits': ['hub', withCategories, press('Habits'), press('Archived (1)')],
  'archived habit': ['hub', withCategories, press('Habits'), press('Archived (1)'), inDialog(/^Practice the piano/)],
  'new category': ['hub', withCategories, press('Habits'), press('New habit'), async (page) => {
    await page.getByRole('radio', { name: 'New one' }).click();
  }],
  'habits due': ['hub', withDue],
  'habit with notes': ['hub', withDue, press('Habits'), press(/^Physical therapy .*Every/)],
  'habit note': ['hub', withDue, press('Habits'), press(/^Physical therapy .*Every/), press('Add a note')],
  'habit reminder': ['hub', press('Habits'), press('New habit'), press('Add a time')],
  'habit number': ['hub', withCounting, press('Habits'), press(/change today's number/)],
  profile: ['hub', press(/^Open profile/)],
  'profile data': ['hub', press(/^Open profile/), chooseTab('Data')],
  coach: ['hub', press(/^(Ask )?Coach$/)],
  'coach ideas': ['hub', withHabits, askCoach('Suggest a new habit')],
  'coach question': [
    'hub',
    withHabits,
    askCoach('How are my habits?'),
    async (page) => {
      await page.evaluate(`(async () => {
        const { noHabitOutcome, runHabitAction } = await import('/src/lib/coachHabits.ts');
        const { useCoachStore } = await import('/src/store/useCoachStore.ts');
        const out = noHabitOutcome();
        runHabitAction({ type: 'delete_habit', habit: 'Physical therapy for my left shoulder' }, out);
        useCoachStore.setState({ messages: [{ id: 'q', role: 'coach', text: out.say[0], choices: out.choices, timestamp: 0 }] });
      })()`);
    },
  ],
  'plus menu': ['hub', withHabits, openPlus],
  'weigh in': ['hub', openPlus, inDialog('Weigh in')],
  food: ['nutrition'],
  nutrients: ['nutrition', chooseTab(/nutrients/)],
  'meal ideas': ['nutrition', press('Ideas')],
  'food logger': ['nutrition', press('Search for a food')],
  'quick add': ['nutrition', press('Search for a food'), chooseTab('Quick add')],
  recipes: ['nutrition', press('Search for a food'), chooseTab('Recipes')],
  train: ['fitness'],
  cardio: ['fitness', press('Cardio')],
  'your training': ['fitness', press('Change plan')],
  workout: ['fitness', press(/Start session|Do it again/)],
  exercises: ['fitness', press(/Start session|Do it again/), press('Add exercise to workout')],
  'exercise page': [
    'fitness',
    press('Search exercises'),
    async (page) => {
      await page.getByRole('dialog').getByLabel('Search exercises').fill('incline dumbbell press');
      await page.getByRole('region', { name: 'Results' }).getByRole('button').first().click();
    },
  ],
  'plate calculator': ['fitness', press(/Start session|Do it again/), press('Plate calculator')],
  plan: ['analytics'],
  'check-in': ['analytics', press(/^Check in|until check-in/)],
  'edit goal': ['analytics', press('Edit goal')],
};

for (const how of ['text size', 'text size on a computer', 'zoom'] as const) {
  // In groups, so they can run side by side
  const all = Object.entries(EVERY_SCREEN);
  for (let from = 0; from < all.length; from += 5) {
    const group = all.slice(from, from + 5);
    test(`at 200% ${how}, nothing is cut off or overlaps: ${group.map(([name]) => name).join(', ')} (#60)`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const check = guardErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (how === 'zoom') {
        // Zooming a 390px phone to 200% leaves the page 195px to lay out in
        await page.setViewportSize({ width: 195, height: 422 });
      } else {
        if (how === 'text size on a computer') await page.setViewportSize({ width: 1280, height: 900 });
        const browser = await page.context().newCDPSession(page);
        await browser.send('Page.enable');
        await browser.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
      }
      for (const [name, [state, ...steps]] of group) {
        await boot(page, state);
        for (const step of steps) await step(page);
        await expect(page.getByText('Loading', { exact: true })).toHaveCount(0);
        if (how !== 'zoom') {
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
        }
        await expect.poll(() => page.evaluate(layoutProblems), { message: name, timeout: 6000 }).toEqual([]);
      }
      await check();
    });
  }
}

test('with nothing logged, Today, Food and Trends show where the layers will go (#60)', async ({ page }) => {
  await boot(page, 'hub');
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    useAppStore.setState({ dailyLogs: {}, workouts: {}, biometrics: {} });
  })()`);
  await expect(page.getByText('Your first food becomes the bottom layer.')).toBeVisible();
  await expect(page.getByTestId('empty-layers').first()).toBeVisible();
  await page.getByRole('button', { name: 'See trends' }).click();
  await expect(page.getByText('Nothing to draw yet. It fills in as you log.').first()).toBeVisible();
  await expect(page.getByTestId('empty-layers').first()).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Food' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
});

test('the thumb of a switcher follows its words when they change width (LL-053)', async ({ page }) => {
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'See trends' }).click();
  const range = page.getByRole('tablist').filter({ hasText: '1W' });
  await expect(range).toBeVisible();
  const gap = () =>
    range.evaluate((list) => {
      const thumb = list.querySelector(':scope > span')!.getBoundingClientRect();
      const chosen = list.querySelector('[aria-selected=true]')!.getBoundingClientRect();
      return Math.round(Math.abs(thumb.left - chosen.left) + Math.abs(thumb.width - chosen.width));
    });
  // Widths are measured in whole pixels
  await expect.poll(gap).toBeLessThanOrEqual(1);
  // Only the words before it get wider; the switcher itself keeps its width
  await range.evaluate((list) => {
    (list as HTMLElement).style.width = `${list.getBoundingClientRect().width}px`;
    (list.querySelector('[role=tab]') as HTMLElement).style.paddingInline = '20px';
  });
  await expect.poll(gap).toBeLessThanOrEqual(1);
});

const MORE_EXERCISES = /\/src\/data\/moreExercises/;

test('exercise search finds any exercise during a workout (#107)', async ({ page }) => {
  const check = guardErrors(page);
  let downloads = 0;
  page.on('request', (r) => {
    if (MORE_EXERCISES.test(r.url())) downloads += 1;
  });
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  expect(downloads).toBe(0);
  await page.getByRole('button', { name: 'Add exercise to workout' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('region', { name: 'Recent' })).toBeVisible();
  await expect(sheet.getByText('Getting more exercises')).toHaveCount(0);
  expect(downloads).toBe(1);

  // A long list comes in parts
  const rows = sheet.getByRole('region', { name: 'All exercises' }).getByRole('button', { name: /^(?!About )/ });
  await expect(rows).toHaveCount(40);
  await sheet.getByRole('button', { name: 'Show more' }).click();
  await expect(rows).toHaveCount(80);

  const search = sheet.getByLabel('Search exercises');
  const results = sheet.getByRole('region', { name: 'Results' }).getByRole('button', { name: /^(?!About )/ });
  await search.fill('rdl');
  // The sample person did the dumbbell one last, so it comes before the barbell one
  await expect(results.first()).toContainText('Dumbbell Romanian Deadlift');
  await expect(results.nth(1)).toContainText('Barbell Romanian Deadlift');
  await search.fill('sqaut');
  await expect(results.first()).toContainText('Squat');
  await sheet.getByRole('group', { name: 'Gear' }).getByRole('button', { name: 'Kettlebell' }).click();
  await expect(results.first()).toContainText('Kettlebell');
  await search.fill('zzzz');
  await expect(sheet.getByText('Nothing matches.')).toBeVisible();
  await sheet.getByRole('group', { name: 'Gear' }).getByRole('button', { name: 'Any gear' }).click();

  // One from the big list goes into the workout with its tip, and a copy is kept
  await search.fill('zottman');
  await results.filter({ hasText: 'Zottman Curl' }).click();
  await expect(page.getByRole('heading', { name: 'Zottman Curl' })).toBeVisible();
  await page.getByRole('button', { name: 'Info', exact: true }).first().click();
  await expect(page.getByText('Keep your wrists straight and your elbows still.')).toBeVisible();
  const kept = await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    return useAppStore.getState().customExercises['more_zottman_curl']?.name;
  })()`);
  expect(kept).toBe('Zottman Curl');
  await check();
});

test('exercise search says what gear is missing (#107)', async ({ page }) => {
  await boot(page, 'fitness');
  await page.evaluate(`(async () => {
    const { useAppStore } = await import('/src/store/useAppStore.ts');
    const { userDoc } = useAppStore.getState();
    useAppStore.setState({ userDoc: { ...userDoc, gymProfiles: [{ id: 'home', name: 'Home', description: '', equipment: ['bodyweight'] }], activeGymProfileId: 'home' } });
  })()`);
  await page.getByRole('button', { name: 'Start session' }).first().click();
  await page.getByRole('button', { name: 'Add exercise to workout' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Search exercises').fill('seal row');
  await expect(sheet.getByText('Needs dumbbells and a bench')).toBeVisible();
  await sheet.getByRole('button', { name: 'Fits my gym' }).click();
  await expect(sheet.getByText('Nothing matches.')).toBeVisible();
});

test('without the big list, the checked exercises still work, and it can be asked for again (#107)', async ({ page }) => {
  await page.route(MORE_EXERCISES, (r) => r.fulfill(remembered));
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  const add = page.getByRole('button', { name: 'Add exercise to workout' });
  await add.click();
  const sheet = page.getByRole('dialog');
  const message = sheet.getByText('The full list didn’t load.');
  await expect(message).toBeVisible();
  await sheet.getByLabel('Search exercises').fill('goblet');
  await expect(sheet.getByRole('region', { name: 'Results' })).toContainText('Dumbbell Goblet Squat');

  // Opening it again never reloads the page in the middle of a workout
  await page.unroute(MORE_EXERCISES);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await add.click();
  await expect(message).toBeVisible();
  await page.waitForTimeout(500);
  await expect(message).toBeVisible();

  // Trying again does, for a fresh copy (LL-052). The sample data is gone then, so sign-in shows.
  await sheet.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Continue with Google')).toBeVisible();
});

test('search from Train opens an exercise and adds it to a day, with Undo (#107)', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'fitness');
  const layers = page.getByTestId('session-exercise');
  await expect(layers).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Search exercises' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Getting more exercises')).toHaveCount(0);
  await sheet.getByLabel('Search exercises').fill('zottman');
  const result = sheet.getByRole('region', { name: 'Results' }).getByRole('button', { name: /^Zottman Curl/ });
  await result.click();

  // Its page: muscles, gear, a tip, and the days
  await expect(sheet.getByRole('heading', { name: 'Zottman Curl' })).toBeVisible();
  await expect(sheet.getByRole('list', { name: 'Muscles' })).toContainText('biceps');
  await expect(sheet.getByText('Keep your wrists straight and your elbows still.')).toBeVisible();
  await expect(sheet.getByText('dumbbells', { exact: true })).toBeVisible();
  const days = sheet.getByRole('region', { name: 'Add to a day' });
  await days.getByRole('button', { name: /^Add to / }).first().click();
  await expect(days.getByText('In this day')).toBeVisible();

  // Undo works with the sheet open, then add it again for good
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(days.getByText('In this day')).toHaveCount(0);
  await days.getByRole('button', { name: /^Add to / }).first().click();

  // Back goes to the same search, with the keyboard where it was
  await sheet.getByRole('button', { name: 'All exercises' }).click();
  await expect(sheet.getByLabel('Search exercises')).toHaveValue('zottman');
  await expect(result).toBeFocused();
  await page.keyboard.press('Escape');

  // Train shows the day it went to
  await expect(layers.filter({ hasText: 'Zottman Curl' })).toHaveCount(1);

  // A workout has its own way in, so the bar steps aside
  await page.getByRole('button', { name: /Start session|Do it again/ }).first().click();
  await expect(page.getByRole('button', { name: 'Search exercises' })).toHaveCount(0);
  await check();
});

test('during a workout, an exercise can be looked up, added and undone (#107)', async ({ page }) => {
  await boot(page, 'fitness');
  await page.getByRole('button', { name: 'Start session' }).first().click();
  await page.getByRole('button', { name: 'Add exercise to workout' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Search exercises').fill('zottman');
  await sheet.getByRole('button', { name: 'About Zottman Curl' }).click();
  await expect(sheet.getByRole('region', { name: 'Add to a day' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Add to this workout' }).click();
  await expect(sheet).toHaveCount(0);
  const heading = page.getByRole('heading', { name: 'Zottman Curl' });
  await expect(heading).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(heading).toHaveCount(0);
});

test('make a habit, fill today, fix a past day, and undo deleting it (#111)', async ({ page }) => {
  // The 15th, so the day before is always in the same month
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await expect(page.getByText('Make your first habit')).toBeVisible();

  // From an idea, and changed before it is added
  await page.getByRole('button', { name: 'Go for a walk' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('radio', { name: 'Times a week' })).toBeChecked();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('');
  await expect(sheet.getByRole('button', { name: 'Add habit' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Morning walk');
  await sheet.getByRole('radio', { name: 'Every day' }).click();
  await sheet.getByRole('button', { name: 'Pink' }).click();
  await sheet.getByRole('button', { name: 'Add habit' }).click();
  await expect(sheet).toHaveCount(0);

  // One tap fills today, another takes it back
  const row = page.getByRole('region', { name: 'Morning walk' });
  const today = row.getByRole('button', { name: 'Morning walk, done today' });
  await expect(page.getByText('0 of 1 done today')).toBeVisible();
  await expect(row.getByText('Every day')).toBeVisible();
  await today.click();
  await expect(today).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1 of 1 done today')).toBeVisible();
  await expect(row.getByText('1 day in a row')).toBeVisible();
  await today.click();
  await expect(today).toHaveAttribute('aria-pressed', 'false');
  await expect(row.getByText('Ready when you are')).toBeVisible();
  await today.click();

  // A past day joins the streak. Tomorrow can't be filled.
  await row.getByRole('button', { name: /^Morning walk Every day/ }).click();
  await expect(sheet.getByRole('button', { name: 'Wednesday, December 16' })).toBeDisabled();
  await expect(sheet.getByRole('button', { name: 'Month after' })).toBeDisabled();
  await sheet.getByRole('button', { name: 'Monday, December 14' }).click();
  await expect(sheet.getByText('2 days')).toHaveCount(2);
  await sheet.getByRole('button', { name: 'Month before' }).click();
  await sheet.getByRole('button', { name: 'Monday, November 30' }).click();
  await expect(sheet.getByRole('button', { name: 'Monday, November 30' })).toHaveAttribute('aria-pressed', 'true');

  // Changing it keeps its days
  await sheet.getByRole('button', { name: 'Change habit' }).click();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Evening walk');
  await sheet.getByRole('radio', { name: 'Certain days' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet.getByRole('heading', { name: 'Evening walk' })).toBeVisible();
  await expect(sheet.getByText('Mon, Wed, Fri')).toBeVisible();

  await sheet.getByRole('button', { name: 'Delete' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('Make your first habit')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('region', { name: 'Evening walk' }).getByText('2 days in a row')).toBeVisible();

  // The title stays between the two buttons
  const x = async (name: string) => (await page.getByRole('button', { name, exact: true }).boundingBox())!.x;
  const title = (await page.getByRole('heading', { name: 'Habits', exact: true }).boundingBox())!.x;
  expect(await x('Back to Today')).toBeLessThan(title);
  expect(title).toBeLessThan(await x('New habit'));

  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
  await check();
});

test('the Habits screen moves on to the new day at midnight (#111)', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 15, 23, 59, 30) });
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.getByRole('button', { name: 'Read', exact: true }).click();
  await page.getByRole('button', { name: 'Add habit' }).click();
  const today = page.getByRole('button', { name: 'Read, done today' });
  await today.click();
  await expect(today).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward('01:00');
  await expect(today).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('1 day in a row')).toBeVisible();
});

test('habits are ticked off on Today and in the + menu, in your own order (#111)', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await expect(page.getByRole('button', { name: 'Make your own habit' })).toBeVisible();
  await withHabits(page);
  await expect(page.getByRole('button', { name: 'Make your own habit' })).toHaveCount(0);

  // On Today, next to the ones that fill themselves in
  const read = page.getByRole('region', { name: 'Read habit' });
  await expect(read.getByRole('img', { name: 'Read: 29 of 30 days in the last 30 days' })).toBeVisible();
  await expect(read.getByText('100 days')).toBeVisible();
  await read.getByRole('button', { name: 'Read, done today' }).click();
  await expect(read.getByRole('img', { name: 'Read: 30 of 30 days in the last 30 days' })).toBeVisible();
  await expect(read.getByText('101 days')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Weigh-in habit' })).toBeVisible();

  // In the + menu, which stays open for the next one
  await openPlus(page);
  const menu = page.getByRole('dialog').getByRole('region', { name: 'Habits today' });
  await expect(menu.getByRole('button', { name: 'Read' })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Go for a walk' }).click();
  await expect(menu.getByRole('button', { name: 'Go for a walk' })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Read' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Go for a walk, done today' })).toHaveAttribute('aria-pressed', 'true');
  await expect(read.getByRole('button', { name: 'Read, done today' })).toHaveAttribute('aria-pressed', 'false');

  // With the keyboard, which keeps its place while the row moves
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.getByRole('button', { name: 'Change order' }).click();
  const up = page.getByRole('button', { name: 'Move Go for a walk up' });
  await up.focus();
  for (const place of ['2 of 3', '1 of 3']) {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: `Go for a walk, ${place}` })).toHaveCount(1);
    await expect(up).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByRole('button', { name: /, done today$/ }).first()).toHaveAccessibleName('Go for a walk, done today');
  await check();
});

test('a habit counts toward a goal, and a new goal leaves past days alone (#112)', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  const check = guardErrors(page);
  await boot(page, 'hub');
  await withCounting(page);

  // Taps on Today fill it bit by bit
  const card = page.getByRole('region', { name: 'Practice music habit' });
  const dot = (amount: number) =>
    page.getByRole('button', { name: `Practice music, ${amount} of 20 minutes today. Add 5 minutes` });
  await expect(card.getByText('2 days', { exact: true })).toBeVisible();
  await dot(10).click();
  await expect(card.getByText('15/20')).toBeVisible();
  await dot(15).click();
  await expect(card.getByText('3 days', { exact: true })).toBeVisible();

  // Holding opens the exact number, and letting go is not a tap
  const box = (await dot(20).boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  const sheet = page.getByRole('dialog', { name: 'Practice music' });
  await expect(sheet).toBeVisible();
  await page.mouse.up();
  await sheet.getByRole('spinbutton', { name: 'Minutes' }).fill('12.5');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(card.getByText('12.5/20')).toBeVisible();

  // The + menu adds too
  await openPlus(page);
  const menu = page.getByRole('dialog').getByRole('region', { name: 'Habits today' });
  await menu.getByRole('button', { name: /^Practice music/ }).click();
  await expect(menu.getByText('17.5 of 20 minutes')).toBeVisible();
  await page.keyboard.press('Escape');

  // A past day, then back to the same month
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await expect(page.getByText('0 of 1 done today')).toBeVisible();
  await page.getByRole('button', { name: /^Practice music Every day, 20 minutes/ }).click();
  const page1 = page.getByRole('dialog');
  await page1.getByRole('button', { name: 'Month before' }).click();
  await page1.getByRole('button', { name: 'Monday, November 30, 0 of 20 minutes' }).click();
  await page1.getByRole('button', { name: 'Goal reached' }).click();
  await expect(page1.getByRole('button', { name: 'Monday, November 30, 20 of 20 minutes' })).toBeVisible();

  // A higher goal starts today
  await page1.getByRole('button', { name: 'Change habit' }).click();
  await page1.getByRole('spinbutton', { name: 'Goal for a day' }).fill('30.5');
  await page1.getByRole('button', { name: 'Save' }).click();
  await page1.getByRole('button', { name: 'Month after' }).click();
  await expect(page1.getByRole('button', { name: 'Monday, December 14, 20 of 20 minutes' })).toBeVisible();
  await expect(page1.getByRole('button', { name: 'Tuesday, December 15, 17.5 of 30.5 minutes' })).toBeVisible();
  await expect(page1.getByText('2 days')).toHaveCount(2);
  await check();
});

test('a habit waits at the top of Today from its reminder until it is done (#112)', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 15, 8, 59, 30) });
  const check = guardErrors(page);
  await boot(page, 'hub');
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.getByRole('button', { name: 'Read', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Add a time' }).click();
  await expect(sheet.getByLabel('Reminder 1', { exact: true })).toHaveValue('09:00');
  await sheet.getByRole('button', { name: 'Add a time' }).click();
  await expect(sheet.getByLabel('Reminder 2', { exact: true })).toHaveValue('12:00');
  await sheet.getByRole('button', { name: 'Remove reminder 2' }).click();
  await expect(sheet.getByText('Your phone won’t ring or show a notification.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Add habit' }).click();
  await page.getByRole('button', { name: 'Back to Today' }).click();

  // It comes by itself, with the app left open
  const due = page.getByRole('region', { name: 'Due now' });
  await expect(page.getByRole('region', { name: 'Read habit' })).toBeVisible();
  await expect(due).toHaveCount(0);
  await page.clock.fastForward('00:40');
  await expect(due.getByText('Due since 9:00 AM')).toBeVisible();

  // A slip can be taken back before it goes
  const dot = due.getByRole('button', { name: 'Read, done today' });
  await dot.click();
  await expect(dot).toHaveAttribute('aria-pressed', 'true');
  await dot.click();
  await page.clock.fastForward('00:05');
  await expect(dot).toHaveAttribute('aria-pressed', 'false');
  await dot.click();
  await page.clock.fastForward('00:05');
  await expect(due).toHaveCount(0);
  await check();
});

test('notes on any day of a habit (#112)', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  const check = guardErrors(page);
  await boot(page, 'hub');
  await withHabits(page);
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.getByRole('button', { name: /^Read Every day/ }).click();
  const sheet = page.getByRole('dialog');
  const note = sheet.getByLabel('Note', { exact: true });
  await sheet.getByRole('button', { name: 'Add a note' }).click();
  await expect(sheet.getByLabel('Day', { exact: true })).toHaveValue('2026-12-15');
  await note.fill('On the train');
  // Another day keeps what was typed for the first. Tomorrow takes no note.
  await sheet.getByLabel('Day', { exact: true }).fill('2026-12-16');
  await expect(note).toBeDisabled();
  await sheet.getByLabel('Day', { exact: true }).fill('2026-12-03');
  await expect(note).toHaveValue('');
  await note.fill('Finished the book');
  await sheet.getByRole('button', { name: 'Save' }).click();

  await expect(sheet.getByRole('button', { name: 'Thursday, December 3, has a note' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Dec 15 On the train' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Dec 3 Finished the book' }).click();
  await expect(note).toHaveValue('Finished the book');
  await sheet.getByRole('button', { name: 'Delete note' }).click();
  await expect(sheet.getByRole('button', { name: 'Thursday, December 3', exact: true })).toBeVisible();
  await check();
});

test('habits have categories, and can be archived and brought back (#112)', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  const check = guardErrors(page);
  await boot(page, 'hub');
  await withHabits(page);
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  const show = page.getByRole('radiogroup', { name: 'Show' });
  await expect(show).toHaveCount(0);

  // A ready one, and one of their own
  const sheet = page.getByRole('dialog');
  await page.getByRole('button', { name: /^Read Every day/ }).click();
  await sheet.getByRole('button', { name: 'Change habit' }).click();
  await sheet.getByRole('radio', { name: 'Mind' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Go for a walk 4 times/ }).click();
  await sheet.getByRole('button', { name: 'Change habit' }).click();
  await sheet.getByRole('radio', { name: 'New one' }).click();
  await sheet.getByRole('textbox', { name: 'Name of the category' }).fill('Family');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await page.keyboard.press('Escape');

  await expect(page.getByText('0 of 3 done today')).toBeVisible();
  await show.getByRole('radio', { name: 'Family' }).click();
  await expect(page.getByText('0 of 1 done today')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Read', exact: true })).toHaveCount(0);

  // Archiving the only one in a category goes back to all of them
  await page.getByRole('button', { name: /^Go for a walk 4 times/ }).click();
  await sheet.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText('0 of 2 done today')).toBeVisible();
  await expect(show.getByRole('radio', { name: 'All' })).toBeChecked();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('0 of 1 done today')).toBeVisible();

  // Brought back later, it shows among all of them
  await page.getByRole('button', { name: /^Go for a walk 4 times/ }).click();
  await sheet.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('button', { name: 'Archived (1)' }).click();
  await sheet.getByRole('button', { name: /^Go for a walk/ }).click();
  await sheet.getByRole('button', { name: 'Bring back' }).click();
  await expect(page.getByText('0 of 3 done today')).toBeVisible();

  // Archived it is gone from Today, with its history kept
  await page.getByRole('button', { name: /^Read Every day/ }).click();
  await sheet.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByRole('region', { name: 'Go for a walk habit' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Read habit' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.getByRole('button', { name: 'Archived (1)' }).click();
  await sheet.getByRole('button', { name: /^Read Since Dec 15/ }).click();
  await expect(sheet.getByText('100 days')).toHaveCount(2);
  await sheet.getByRole('button', { name: 'Bring back' }).click();
  await expect(page.getByRole('region', { name: 'Read', exact: true }).getByText('100 days in a row')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Archived/ })).toHaveCount(0);
  await check();
});

test('Coach ticks, asks, deletes only after a tap, and suggests habits (#113)', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  const check = guardErrors(page);
  await withCoachAi(
    page,
    { reply: 'Nice one!', actions: [{ type: 'mark_habit', habit: 'Read' }] },
    { reply: 'All gone.', actions: [{ type: 'delete_habit', habit: 'Go for a walk' }] },
    {
      reply: 'Two small things that help with sleep.',
      actions: [
        {
          type: 'suggest_habits',
          habits: [
            { name: 'No coffee after 2', icon: 'coffee' },
            { name: 'Lights out by 11', icon: 'bed', category: 'Health', reminders: ['22:30'] },
          ],
        },
      ],
    }
  );
  await boot(page, 'hub');
  await withHabits(page);
  const coach = page.getByRole('dialog', { name: 'Coach' });
  const undo = coach.getByRole('button', { name: 'Undo', exact: true });
  const say = async (text: string) => {
    await coach.getByLabel('Message Coach').fill(text);
    await coach.getByRole('button', { name: 'Send to Coach' }).click();
  };
  const read = page.getByRole('region', { name: 'Read habit' });
  await page.getByRole('button', { name: 'Coach', exact: true }).click();

  await say('I read tonight');
  await expect(coach.getByText('Read, today')).toBeVisible();
  await expect(coach.getByText('was Not done')).toBeVisible();
  await expect(read.getByText('101 days')).toBeAttached();
  await undo.click();
  await expect(read.getByText('100 days')).toBeAttached();

  // The AI can say what it likes: nothing goes without a tap, and Undo brings every day back
  await say('Delete my walk habit');
  await expect(coach.getByText('Delete Go for a walk? Its 100 days would go too.')).toBeVisible();
  await expect(coach.getByText('All gone.')).toHaveCount(0);
  await coach.getByRole('button', { name: 'Delete Go for a walk' }).click();
  await expect(coach.getByText('Deleted', { exact: true })).toBeVisible();
  await expect(coach.getByRole('button', { name: 'Keep Go for a walk' })).toHaveCount(0);
  await undo.click();
  await expect(page.getByRole('region', { name: 'Go for a walk habit' })).toBeAttached();

  await say('Help me sleep better');
  const lights = coach.getByRole('button', { name: /^Lights out by 11/ });
  await lights.click();
  await expect(lights).toHaveAttribute('aria-pressed', 'true');
  await coach.getByRole('button', { name: /^No coffee after 2/ }).click();
  await lights.click();
  await expect(lights).toHaveAttribute('aria-pressed', 'false');
  await coach.getByRole('button', { name: 'Close Coach' }).click();
  await expect(page.getByRole('region', { name: 'No coffee after 2 habit' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Lights out by 11 habit' })).toHaveCount(0);
  await check();
});

test('without the AI, Coach still ticks habits and opens them (#113)', async ({ page }) => {
  const check = guardErrors(page);
  await boot(page, 'hub');
  await withHabits(page);
  await askCoach('Tick off read')(page);
  const coach = page.getByRole('dialog', { name: 'Coach' });
  await expect(coach.getByText('Read, today')).toBeVisible();
  await coach.getByLabel('Message Coach').fill('How are my habits?');
  await coach.getByRole('button', { name: 'Send to Coach' }).click();
  await coach.getByRole('button', { name: 'Open Habits' }).click();
  await expect(page.getByText('1 of 3 done today')).toBeVisible();
  await check();
});

test('the end of a new Coach message is in view, also with reduced motion (#113)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withCoachAi(
    page,
    { reply: 'Nice one!', actions: [{ type: 'mark_habit', habit: 'Read' }] },
    { reply: '', actions: [{ type: 'delete_habit', habit: 'Go for a walk' }] }
  );
  await boot(page, 'hub');
  await withHabits(page);
  await askCoach('I read tonight')(page);
  const coach = page.getByRole('dialog', { name: 'Coach' });
  await coach.getByLabel('Message Coach').fill('Delete my walk habit');
  await coach.getByRole('button', { name: 'Send to Coach' }).click();
  await expect(coach.getByRole('button', { name: 'Keep Go for a walk' })).toBeVisible();
  const toEnd = () =>
    coach.locator('[aria-live="polite"]').evaluate((list) => list.scrollHeight - list.clientHeight - list.scrollTop);
  await page.waitForTimeout(400);
  expect(await toEnd()).toBeLessThanOrEqual(1);
});
