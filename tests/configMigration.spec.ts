import { C } from '#lib/constants.ts';
import { expect, test, type Page } from '@playwright/test';

// What a pre-mermaid-12 install left in localStorage: the editor seeded every
// config with the default theme.
const legacyCodeStore = JSON.stringify({
  code: 'graph TD\n  A[Legacy] --> B[Config]',
  grid: true,
  mermaid: '{\n  "theme": "default"\n}',
  panZoom: true,
  rough: false,
  updateDiagram: true
});

// Seeds a legacy install at a given migration version.
// Guarded so reloads do not re-seed.
const seedLegacyInstall = (page: Page, codeStore = legacyCodeStore, version = 0) =>
  page.addInitScript(
    ([store, chooserKey, migrationVer]) => {
      if (localStorage.getItem('migrations') === null) {
        localStorage.setItem('migrations', JSON.stringify({ version: migrationVer }));
        localStorage.setItem('codeStore', store);
        localStorage.setItem(chooserKey, 'true');
      }
    },
    [codeStore, C.editorChooserDismissedKey, version] as const
  );

const openEditor = async (page: Page) => {
  await page.goto('/edit');
  // Mounting can take a while on a cold dev server; the sidebar marks it done.
  await page.getByText('Sample Diagrams', { exact: true }).waitFor();
};

const storedConfig = (page: Page) =>
  page.evaluate(
    () => (JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { mermaid?: string }).mermaid
  );

const migrationVersion = (page: Page) =>
  page.evaluate(
    () => (JSON.parse(localStorage.getItem('migrations') ?? '{}') as { version?: number }).version
  );

test.describe('Default theme config migration', () => {
  test("replaces a legacy default-theme config with mermaid's default", async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await seedLegacyInstall(page);
    await openEditor(page);
    await expect(page.locator('#view')).toContainText('Legacy');
    await expect.poll(() => migrationVersion(page)).toBe(2);
    await expect.poll(() => storedConfig(page)).toBe('{\n  "theme": "default"\n}');
  });

  test('uses the dark theme when the site is dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await seedLegacyInstall(page);
    await openEditor(page);
    await expect(page.locator('#view')).toContainText('Legacy');
    await expect.poll(() => migrationVersion(page)).toBe(2);
    await expect
      .poll(async () => JSON.parse((await storedConfig(page)) ?? '{}') as unknown)
      .toEqual({ theme: 'dark' });
  });

  test("migrates a v12 redux-color stored config onto mermaid's v13 default once", async ({
    page
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    const v12ReduxStore = JSON.stringify({
      code: 'graph TD\n  A[Legacy] --> B[Redux]',
      grid: true,
      mermaid: '{\n  "theme": "redux-color"\n}',
      panZoom: true,
      rough: false
    });
    await seedLegacyInstall(page, v12ReduxStore, 1);
    await openEditor(page);
    await expect(page.locator('#view')).toContainText('Redux');
    await expect.poll(() => migrationVersion(page)).toBe(2);
    await expect.poll(() => storedConfig(page)).toBe('{\n  "theme": "default"\n}');
  });
});
