import type { Page } from '@playwright/test';
import { expect, test } from './test';

const storedTheme = (page: Page) =>
  page.evaluate(() => {
    try {
      const { mermaid } = JSON.parse(localStorage.getItem('codeStore') ?? '{}') as {
        mermaid?: string;
      };
      return (JSON.parse(mermaid ?? '{}') as { theme?: string }).theme;
    } catch {
      return undefined;
    }
  });

test.describe('Managed theme', () => {
  test.beforeEach(async ({ editPage }) => {
    await editPage.toggleSampleDiagrams();
  });

  test("uses mermaid's default for every diagram type", async ({ editPage, page }) => {
    await editPage.loadSampleDiagram('Pie');
    await expect.poll(() => storedTheme(page)).toBe('default');
    await editPage.loadSampleDiagram('Flowchart');
    await expect.poll(() => storedTheme(page)).toBe('default');
  });

  test('switches to the dark variant with the site theme', async ({ editPage, page }) => {
    await editPage.loadSampleDiagram('Flowchart');
    await expect.poll(() => storedTheme(page)).toBe('default');
    await editPage.toggleTheme();
    await expect.poll(() => storedTheme(page)).toBe('dark');
    await editPage.toggleTheme();
    await expect.poll(() => storedTheme(page)).toBe('default');
  });

  test('preserves redux-color when explicitly chosen in Config', async ({ editPage, page }) => {
    await expect.poll(() => storedTheme(page)).toBe('default');
    await editPage.setEditorMode('Config');
    const lines = page.locator('.monaco-editor .view-lines');
    await expect(lines).toContainText('default');
    await lines.getByText('"default"').dblclick();
    await page.keyboard.type('redux-color');
    await expect.poll(() => storedTheme(page)).toBe('redux-color');
    await editPage.toggleTheme();
    await expect.poll(() => storedTheme(page)).toBe('redux-color');
  });
});
