import { expect, test, type Page } from '@playwright/test';

const config = '{\n  "theme": "default"\n}';

const entry = (id: string, name: string, type: 'manual' | 'auto', label: string) => ({
  id,
  name,
  type,
  time: Number(id.slice(2)),
  state: {
    code: `flowchart TD\n  A[${label}]`,
    mermaid: config,
    autoSync: true,
    updateDiagram: false
  }
});

const manualHistory = [
  entry('m-2', 'hollow-art', 'manual', 'Halloween'),
  entry('m-1', 'helpful-ocean', 'manual', 'Pumpkin')
];
const autoHistory = [
  entry('a-2', 'barking-dog', 'auto', 'NewYear'),
  entry('a-1', 'needy-mosquito', 'auto', 'Fireworks')
];

const openHistory = (page: Page) => page.getByRole('button', { name: 'History' }).click();

test.describe('History', () => {
  test.beforeEach(async ({ page }) => {
    // Freeze time so auto-save snapshots are deterministic.
    await page.addInitScript(() => {
      Object.defineProperty(Date, 'now', { value: () => new Date(2022, 0, 1).getTime() });
    });
    await page.goto('/edit');
  });

  test('loads Saved and Timeline history from localStorage and restores entries', async ({
    page
  }) => {
    await page.evaluate(
      ([manual, auto]) => {
        localStorage.setItem('manualHistoryStore', manual);
        localStorage.setItem('autoHistoryStore', auto);
      },
      [JSON.stringify(manualHistory), JSON.stringify(autoHistory)]
    );
    await page.reload();
    await openHistory(page);

    // Saved tab is active by default.
    await expect(page.locator('#historyList li')).toHaveCount(2);
    await expect(page.locator('#historyList')).toContainText('hollow-art');
    await expect(page.locator('#historyList')).toContainText('helpful-ocean');

    await page.getByRole('button', { name: 'Restore this version' }).first().click();
    await expect(page.locator('#view')).toContainText('Halloween');

    // Switching to the Timeline tab shows the auto entries only.
    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.locator('#historyList li')).toHaveCount(2);
    await expect(page.locator('#historyList')).toContainText('barking-dog');
    await expect(page.locator('#historyList')).toContainText('needy-mosquito');
    await expect(page.locator('#historyList')).not.toContainText('hollow-art');

    await page.getByRole('button', { name: 'Restore this version' }).first().click();
    await expect(page.locator('#view')).toContainText('NewYear');
  });

  test('restores a downloaded backup after deleting the saved diagram', async ({
    page
  }, testInfo) => {
    await openHistory(page);
    const view = page.locator('#view');
    const entries = page.locator('#historyList li');
    await expect(view).toContainText('Christmas');
    await page.locator('#saveHistory').click();
    await expect(entries).toHaveCount(1);

    const pendingDownload = page.waitForEvent('download');
    await page.locator('#downloadHistory').click();
    const download = await pendingDownload;
    const backup = testInfo.outputPath('history.json');
    await download.saveAs(backup);

    await page.getByRole('button', { name: 'Delete this version' }).click();
    await expect(entries).toHaveCount(0);
    await page.getByRole('button', { name: 'Sequence', exact: true }).click();
    await expect(view).not.toContainText('Christmas');

    const pendingChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (await pendingChooser).setFiles(backup);
    await expect(page.getByText('1 restored, 0 duplicate, 0 invalid.')).toBeVisible();
    await expect(entries).toHaveCount(1);
    await page.getByRole('button', { name: 'Restore this version' }).click();
    await expect(view).toContainText('Christmas');
  });

  test('uploads a history file, stripping unsafe config after one confirmation', async ({
    page
  }) => {
    const unsafe = JSON.stringify({ securityLevel: 'loose', theme: 'forest' });
    const uploaded = manualHistory.map((item) => ({
      ...item,
      id: `u-${item.id}`,
      state: { ...item.state, mermaid: unsafe }
    }));
    const dialogs: string[] = [];
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.accept();
    });
    await openHistory(page);
    const fileChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (
      await fileChooser
    ).setFiles({
      buffer: Buffer.from(JSON.stringify(uploaded)),
      mimeType: 'application/json',
      name: 'history.json'
    });
    await expect(page.getByText('2 restored, 0 duplicate, 0 invalid.')).toBeVisible();
    expect(dialogs).toHaveLength(1);
    const stored = await page.evaluate(() => localStorage.getItem('manualHistoryStore'));
    const entries = JSON.parse(stored ?? '[]') as { state: { mermaid: string } }[];
    expect(entries).toHaveLength(2);
    for (const { state } of entries) {
      expect(JSON.parse(state.mermaid)).toEqual({ theme: 'forest' });
    }
  });

  test('each entry has a copyable link that opens it in a new tab', async ({ page }) => {
    await page.evaluate(
      (manual) => localStorage.setItem('manualHistoryStore', manual),
      JSON.stringify(manualHistory)
    );
    await page.reload();
    await openHistory(page);

    // It is a real link (so it can be copied / opened in a new tab), not a button.
    const link = page.getByRole('link', { name: 'Open in new tab' }).first();
    await expect(link).toHaveAttribute('target', '_blank');
    const href = await link.getAttribute('href');
    expect(href).toContain('/edit#pako:');

    // Following it loads that entry's diagram.
    await page.goto(href ?? '');
    await expect(page.locator('#view')).toContainText('Halloween');
  });

  test('keeps the active tab highlighted when switching modes', async ({ page }) => {
    await openHistory(page);
    const saved = page.getByRole('tab', { name: 'Saved' });
    const timeline = page.getByRole('tab', { name: 'Timeline' });

    await expect(saved).toHaveClass(/border-b-2/);
    await expect(timeline).not.toHaveClass(/border-b-2/);

    await timeline.click();
    await expect(timeline).toHaveClass(/border-b-2/);
    await expect(saved).not.toHaveClass(/border-b-2/);
  });

  test('saves the current state and reports duplicates', async ({ page }) => {
    await openHistory(page);
    await expect(page.locator('#historyList li')).toHaveCount(0);

    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    // Saving again without changes does not add a duplicate and notifies the user.
    await page.locator('#saveHistory').click();
    await expect(page.getByText('State already saved.')).toBeVisible();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    // Loading a different sample changes the state, so it saves as a new entry.
    await page.getByRole('button', { name: 'Sequence', exact: true }).click();
    await expect(page.locator('#view')).not.toContainText('Christmas');
    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(2);
  });

  test('auto-saves to the Timeline only, never the Saved list', async ({ page }) => {
    await openHistory(page);
    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    await page.getByRole('tab', { name: 'Timeline' }).click();
    // A manual save must not appear under Timeline.
    await expect(page.locator('#historyList')).toContainText('No timeline snapshots yet.');
  });

  test('deletes a single entry and clears all after confirmation', async ({ page }) => {
    await openHistory(page);
    await page.locator('#saveHistory').click();
    await page.getByRole('button', { name: 'Sequence', exact: true }).click();
    await expect(page.locator('#view')).not.toContainText('Christmas');
    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(2);

    await page.getByRole('button', { name: 'Delete this version' }).first().click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    page.on('dialog', (dialog) => dialog.accept());
    await page.locator('#clearHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(0);
    await expect(page.locator('#historyList')).toContainText('No saved states yet.');
  });

  test('renames a saved entry inline', async ({ page }) => {
    await openHistory(page);
    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    await page.getByRole('button', { name: 'Rename' }).first().click();
    const input = page.getByRole('textbox', { name: 'Rename entry' });
    await input.fill('my-custom-name');
    await input.press('Enter');

    await expect(page.locator('#historyList')).toContainText('my-custom-name');
    await expect(page.locator('#historyList li')).toHaveCount(1);
  });

  test('rejects a corrupt history upload without changing saved entries', async ({ page }) => {
    await openHistory(page);
    await page.locator('#saveHistory').click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    const fileChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (
      await fileChooser
    ).setFiles({
      buffer: Buffer.from('not-valid-json'),
      mimeType: 'application/json',
      name: 'broken.json'
    });

    await expect(page.getByText('Could not read the history file.')).toBeVisible();
    await expect(page.locator('#historyList li')).toHaveCount(1);
  });

  test('reports invalid and duplicate counts when re-uploading a backup', async ({ page }) => {
    await openHistory(page);

    const firstChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (
      await firstChooser
    ).setFiles({
      buffer: Buffer.from(JSON.stringify(manualHistory)),
      mimeType: 'application/json',
      name: 'history.json'
    });
    await expect(page.getByText('2 restored, 0 duplicate, 0 invalid.')).toBeVisible();
    await expect(page.locator('#historyList li')).toHaveCount(2);

    const noisyPayload = [
      { foo: 'not-a-history-entry' },
      { id: 'm-2', name: 'hollow-art', type: 'manual', time: 2, state: manualHistory[0].state }
    ];
    const secondChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (
      await secondChooser
    ).setFiles({
      buffer: Buffer.from(JSON.stringify(noisyPayload)),
      mimeType: 'application/json',
      name: 'history.json'
    });
    await expect(page.getByText('0 restored, 1 duplicate, 1 invalid.')).toBeVisible();
    await expect(page.locator('#historyList li')).toHaveCount(2);

    const thirdChooser = page.waitForEvent('filechooser');
    await page.locator('#uploadHistory').click();
    await (
      await thirdChooser
    ).setFiles({
      buffer: Buffer.from(JSON.stringify(manualHistory)),
      mimeType: 'application/json',
      name: 'history.json'
    });
    await expect(page.getByText('0 restored, 2 duplicate, 0 invalid.')).toBeVisible();
    await expect(page.locator('#historyList li')).toHaveCount(2);
  });

  test('restores a remaining Timeline snapshot after deleting the other', async ({ page }) => {
    await page.evaluate(
      (auto) => localStorage.setItem('autoHistoryStore', auto),
      JSON.stringify(autoHistory)
    );
    await page.reload();
    await openHistory(page);
    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.locator('#historyList li')).toHaveCount(2);

    await page.getByRole('button', { name: 'Delete this version' }).first().click();
    await expect(page.locator('#historyList li')).toHaveCount(1);

    await page.getByRole('button', { name: 'Restore this version' }).click();
    await expect(page.locator('#view')).toContainText('Fireworks');
  });
});
