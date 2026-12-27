import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Export menu', () => {
  test.beforeEach(async ({ editPage }) => {
    await expect(editPage.view.locator('svg').first()).toBeVisible();
    await editPage.page.getByTestId(TID.exportMenuTrigger).click();
  });

  test('downloads svg', async ({ editPage, page }) => {
    const text = await editPage.downloadSVG(page.getByTestId(TID.contextMenuDownloadSVG));
    expect(text).toContain('Christmas');
  });

  test('copies code', async ({ page }) => {
    await page.getByTestId(TID.contextMenuCopyCode).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain('flowchart');
  });

  test('works with the keyboard', async ({ page }) => {
    await page.keyboard.press('Escape');
    const trigger = page.getByTestId(TID.exportMenuTrigger);
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId(TID.contextMenuDownloadPNG)).toBeFocused();
  });

  test('stays on screen on a phone', async ({ page }) => {
    await page.keyboard.press('Escape');
    await page.setViewportSize({ height: 844, width: 390 });
    await page.getByTestId(TID.exportMenuTrigger).click();
    await expect(page.getByTestId(TID.contextMenuDownloadPNG)).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId(TID.contextMenuCopyMarkdown)).toBeInViewport({ ratio: 1 });
  });

  test('makes room by hiding the zoom buttons in a narrow preview', async ({ page }) => {
    await page.keyboard.press('Escape');
    await page.setViewportSize({ height: 768, width: 1024 });
    await expect(page.getByTitle('Zoom in')).toBeVisible();
    await page.getByRole('button', { name: 'History' }).click();
    await expect(page.getByTitle('Zoom in')).toBeHidden();
    await expect(page.getByTestId(TID.exportMenuTrigger)).toBeVisible();
  });
});
