import { TID } from '#lib/constants.ts';
import { expect, test } from './test';
import type { Locator } from '@playwright/test';

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Element is not visible');
  }
  return box;
};

test.describe('Editor layout on a small laptop', () => {
  test.use({ viewport: { height: 720, width: 1280 } });

  test('should keep the code visible when actions are open', async ({ editPage, page }) => {
    await editPage.toggleActions();
    const loadGist = page.getByRole('button', { name: 'Load Gist' });
    await expect(loadGist).toBeVisible();
    // The code only loses its height once the panel has finished sliding open.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));

    const editorBox = await boxOf(editPage.editor);
    expect(editorBox.height).toBeGreaterThan(100);

    // Every action can be reached, and none is cut off at the side.
    for (const button of [loadGist, page.getByTestId(TID.openFileButton)]) {
      await expect(async () => {
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeInViewport({ ratio: 1, timeout: 500 });
      }).toPass();
    }
  });

  test('should keep the panels still when a syntax error shows', async ({ editPage, page }) => {
    const actions = page.getByText('Actions', { exact: true });
    await editPage.typeInEditor('C -->|', { newline: true });
    // The error shows three seconds after typing, so this is the layout before it.
    const before = await boxOf(actions);
    await expect(page.getByTestId(TID.errorContainer)).toBeVisible();

    const after = await boxOf(actions);
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  });

  test('should show the edited line and the syntax error', async ({ editPage, page }) => {
    await editPage.toggleActions();
    await editPage.typeInEditor('C -->|', { newline: true });
    const error = page.getByTestId(TID.errorContainer);
    await expect(error).toBeVisible();

    const errorBox = await boxOf(error);
    const lineBox = await boxOf(page.locator('.monaco-editor .cursor').first());
    const messageBox = await boxOf(error.locator('output'));
    expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(errorBox.y);
    expect(messageBox.height).toBeGreaterThan(40);
  });
});
