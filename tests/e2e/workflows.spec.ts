import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';

// Test output goes to a git-ignored folder. Copy files into docs/evidence on purpose
// when recording evidence, so running the tests never edits tracked files.
const EVIDENCE = process.env.TASKTRACK_EVIDENCE_DIR || 'test-evidence';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-25T12:00:00Z') });
});

async function registerLogin(page: Page) {
  const email = `browser-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill('safe browser password 123');
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('verification email');
  const token = execFileSync(
    process.env.TASKTRACK_PYTHON || '.venv/Scripts/python.exe',
    ['tests/e2e/mailbox.py', email],
    { encoding: 'utf8', env: { ...process.env, PYTHONPATH: 'src/backend' } },
  ).trim();
  await page.goto(`/#verify=${token}`);
  await page.reload();
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Email verified');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill('safe browser password 123');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Your day, a little clearer.' }),
  ).toBeVisible();
  return email;
}

async function list(page: Page) {
  await page.getByRole('button', { name: 'Create list', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('School');
  await page.getByRole('button', { name: 'Save list', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('register, verify, create, edit, filter, complete, reload, cancel delete and restore', async ({
  page,
}, info) => {
  const email = await registerLogin(page);
  await list(page);
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Finish assignment');
  await page
    .getByLabel('Description', { exact: true })
    .fill('Check persistence');
  await page
    .getByLabel('Due date (optional)', { exact: true })
    .fill('2026-10-25');
  await page.getByLabel('Priority', { exact: true }).selectOption('HIGH');
  await page
    .getByRole('button', { name: '+ Add checklist item', exact: true })
    .click();
  await page
    .getByLabel('Checklist item 1', { exact: true })
    .fill('Review requirements');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Finish assignment', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Finish assignment', exact: true })
    .click();
  await page
    .getByLabel('Title', { exact: true })
    .fill('Finish edited assignment');
  await page.getByLabel('Complete checklist item 1').check();
  await page.getByLabel('Status', { exact: true }).selectOption('IN_PROGRESS');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await page
    .getByLabel('Filter status', { exact: true })
    .selectOption('IN_PROGRESS');
  await expect(
    page.getByRole('button', { name: 'Finish edited assignment', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Reset filters', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: 'Complete Finish edited assignment',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('button', {
      name: 'Reopen Finish edited assignment',
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', {
      name: 'Reopen Finish edited assignment',
      exact: true,
    }),
  ).toBeVisible();
  mkdirSync(`${EVIDENCE}/screenshots`, { recursive: true });
  await page.screenshot({
    path: `${EVIDENCE}/screenshots/${info.project.name}-saved-workflow.png`,
    fullPage: true,
  });
  await page
    .getByRole('button', {
      name: 'Delete Finish edited assignment',
      exact: true,
    })
    .click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Finish edited assignment', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', {
      name: 'Delete Finish edited assignment',
      exact: true,
    })
    .click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Finish edited assignment', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Trash', exact: true }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await page.getByRole('button', { name: 'My tasks', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Finish edited assignment', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill('safe browser password 123');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Finish edited assignment', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Finish edited assignment', exact: true })
    .click();
  await expect(page.getByLabel('Description', { exact: true })).toHaveValue(
    'Check persistence',
  );
  await expect(page.getByLabel('Complete checklist item 1')).toBeChecked();
});

test('responsive controls and automated accessibility at 360, 768 and 1920 pixels', async ({
  page,
}, info) => {
  await registerLogin(page);
  await list(page);
  for (const width of [360, 768, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole('button', { name: 'Create list', exact: true }),
    ).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
    await page.screenshot({
      path: `${EVIDENCE}/screenshots/${info.project.name}-${width}px.png`,
      fullPage: true,
    });
  }
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(
    await page
      .getByLabel('Title', { exact: true })
      .evaluate((input: HTMLInputElement) => input.validity.valueMissing),
  ).toBe(true);
  const dialog = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(dialog.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('tags, bulk actions, calendar, schedules, reports, preferences and import/export', async ({
  page,
}, info) => {
  await registerLogin(page);
  await list(page);
  await page.getByRole('button', { name: 'Create tag', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Exam');
  await page.getByRole('button', { name: 'Save tag', exact: true }).click();
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Organized assignment');
  await page
    .getByLabel('Due date (optional)', { exact: true })
    .fill('2026-10-25');
  await page.getByLabel('Exam', { exact: true }).check();
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await page.getByLabel('Select Organized assignment', { exact: true }).check();
  await page
    .getByRole('button', { name: 'Complete selected', exact: true })
    .click();
  await expect(
    page.getByRole('button', {
      name: 'Reopen Organized assignment',
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await page
    .getByRole('button', { name: 'Organized assignment', exact: true })
    .click();
  await page
    .getByLabel('First generated date', { exact: true })
    .fill('2026-11-01');
  await page
    .getByLabel('End date (optional)', { exact: true })
    .fill('2026-11-30');
  await page
    .getByRole('button', { name: 'Save recurrence', exact: true })
    .click();
  await expect(page.getByText(/Repeats weekly/)).toBeVisible();
  await page.getByLabel(/Reminder time/).fill('2026-11-02T09:00:00');
  await page
    .getByRole('button', { name: 'Schedule reminder', exact: true })
    .click();
  await expect(page.getByText(/Scheduled/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await expect(
    page.getByText('tasks completed', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByLabel('Timezone (IANA name)', { exact: true })
    .fill('America/New_York');
  await page
    .getByRole('button', { name: 'Save preferences', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Settings saved');
  await page
    .getByRole('button', { name: 'Import & export', exact: true })
    .click();
  const downloadPromise = page.waitForEvent('download');
  const queued = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/exports') &&
      response.request().method() === 'POST',
  );
  await page
    .getByRole('button', { name: 'Download export', exact: true })
    .click();
  await queued;
  execFileSync(
    process.env.TASKTRACK_PYTHON || '.venv/Scripts/python.exe',
    ['tests/e2e/mailbox.py', '--exports'],
    { env: { ...process.env, PYTHONPATH: 'src/backend' } },
  );
  const download = await downloadPromise;
  const path = info.outputPath('export.json');
  await download.saveAs(path);
  await page
    .getByLabel('Choose JSON export', { exact: true })
    .setInputFiles(path);
  await expect(
    page.getByText('1 lists · 1 tasks · 1 tags', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Confirm import', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Imported 1 tasks');
  await page.getByRole('button', { name: 'My tasks', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Organized assignment', exact: true }),
  ).toHaveCount(2);
  await page.screenshot({
    path: `${EVIDENCE}/screenshots/${info.project.name}-organization.png`,
    fullPage: true,
  });
});

test('client validation blocks blank names and tasks before API calls and permits correction', async ({
  page,
}, info) => {
  mkdirSync(`${EVIDENCE}/screenshots`, { recursive: true });
  await page.goto('/');
  await page.screenshot({
    path: `${EVIDENCE}/screenshots/${info.project.name}-login.png`,
    fullPage: true,
  });
  await registerLogin(page);
  const writes: string[] = [];
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      /\/api\/(lists|tags|tasks)$/.test(request.url())
    )
      writes.push(request.url());
  });
  for (const kind of ['list', 'tag']) {
    await page
      .getByRole('button', { name: `Create ${kind}`, exact: true })
      .click();
    const dialog = page.getByRole('dialog', {
      name: `Create ${kind}`,
      exact: true,
    });
    const name = dialog.getByLabel('Name', { exact: true });
    await expect(dialog).toBeVisible();
    await name.fill('   ');
    await dialog
      .getByRole('button', { name: `Save ${kind}`, exact: true })
      .click();
    expect(
      await name.evaluate(
        (input: HTMLInputElement) => input.validity.patternMismatch,
      ),
    ).toBe(true);
    expect(writes).toHaveLength(0);
    // Dismiss native validation UI before clicking Cancel. Firefox can consume
    // the first click outside that UI without activating the underlying button.
    await name.fill('Cancelled draft');
    await name.press('Tab');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(0);
  }
  await list(page);
  expect(writes).toHaveLength(1);
  const started = performance.now();
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  expect(
    await page
      .getByLabel('Title', { exact: true })
      .evaluate((input: HTMLInputElement) => input.validity.patternMismatch),
  ).toBe(true);
  expect(writes).toHaveLength(1);
  await page.getByLabel('Title', { exact: true }).fill('Sprint 2 validation');
  await page
    .getByRole('button', { name: '+ Add checklist item', exact: true })
    .click();
  await page.getByLabel('Checklist item 1', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  expect(
    await page
      .getByLabel('Checklist item 1', { exact: true })
      .evaluate((input: HTMLInputElement) => input.validity.patternMismatch),
  ).toBe(true);
  expect(writes).toHaveLength(1);
  await page
    .getByLabel('Checklist item 1', { exact: true })
    .fill('Review validation');
  await page.screenshot({
    path: `${EVIDENCE}/screenshots/${info.project.name}-task-editor.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Sprint 2 validation', exact: true }),
  ).toBeVisible();
  expect(writes).toHaveLength(2);
  const elapsed = performance.now() - started;
  writeFileSync(
    `${EVIDENCE}/${info.project.name}-workflow-metrics.json`,
    JSON.stringify(
      {
        recorded_at: new Date().toISOString(),
        kind: 'automated validation recovery workflow',
        completed: true,
        elapsed_ms: Math.round(elapsed),
        rejected_blank_submissions: 4,
        invalid_data_api_calls: 0,
        corrected_task_writes: 1,
        human_usability_study: false,
      },
      null,
      2,
    ),
  );
  await page
    .getByRole('button', { name: 'Delete Sprint 2 validation', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({
    path: `${EVIDENCE}/screenshots/${info.project.name}-confirmation.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Sprint 2 validation', exact: true }),
  ).toBeVisible();
});
