import { readFileSync } from 'node:fs';
import { defaultState, TID } from '#lib/constants.ts';
import { serializeState } from '#lib/util/serde.ts';
import { expect, test } from './test';

test.describe('Check actions', () => {
  test('groups the three download formats in the header export menu', async ({
    editPage,
    page
  }) => {
    await expect(page.locator('nav').getByTestId(TID.exportMenuTrigger)).toBeVisible();
    await editPage.openExport();
    const downloads = page.getByRole('group', { name: 'Download', exact: true });
    await expect(downloads.getByRole('button')).toHaveText(['PNG', 'SVG', 'MMD']);
  });

  test('should copy updated markdown code', async ({ editPage, page }) => {
    const copyMarkdown = async () => {
      await editPage.openExport();
      await page.getByTestId(TID.contextMenuCopyMarkdown).click();
      return page.evaluate(() => navigator.clipboard.readText());
    };
    const oldText = await copyMarkdown();
    expect(oldText).toContain('[![](');
    await editPage.typeInEditor('C --> HistoryTest', { bottom: true, newline: true });
    await editPage.checkTextInView('HistoryTest');
    const updatedText = await copyMarkdown();
    expect(updatedText).not.toBe(oldText);
    await expect.poll(() => page.url()).toMatch(/#pako:/);
    expect(updatedText).toContain(`(${page.url()})`);
  });

  test('should open the Gist form from the main menu', async ({ editPage, page }) => {
    await editPage.openMainMenu();
    await page.getByRole('menuitem', { name: 'Open from Gist' }).click();
    await expect(page.getByRole('textbox', { name: 'Gist URL' })).toBeVisible();
  });

  test('should download the diagram code as an mmd file', async ({ editPage }) => {
    const { content, name } = await editPage.downloadMMD();
    expect(name).toMatch(/^mermaid-diagram-.*\.mmd$/);
    expect(content).toContain('flowchart TD');
    expect(content).toContain('A[Christmas] -->|Get money| B(Go shopping)');
  });

  test('should name downloads after the diagram title', async ({ editPage, page }) => {
    const code = '---\ntitle: Order fulfillment\n---\nflowchart LR\n  Cart --> Checkout';
    await page.goto('about:blank');
    await page.goto(`/edit#${serializeState({ ...defaultState, code })}`);
    await editPage.checkTextInView('Checkout');
    const { name } = await editPage.downloadMMD();
    expect(name).toMatch(/^order-fulfillment-.*\.mmd$/);
  });

  test('should export a custom PNG width on mobile', async ({ editPage, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await editPage.openExport();
    await page.locator('summary').filter({ hasText: 'PNG size' }).click();
    await page.getByText('Width', { exact: true }).click();
    await page.getByRole('spinbutton').fill('640');
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    const pending = page.waitForEvent('download');
    await page.getByTestId(TID.contextMenuDownloadPNG).click();
    const download = await pending;
    const png = readFileSync(await download.path());
    expect(png.readUInt32BE(16)).toBe(640);
    await expect(page.locator('#container .svg-pan-zoom_viewport')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('uses the selected PNG height for copies and tracks both menu and sizing events', async ({
    editPage,
    page
  }) => {
    const events: string[] = [];
    page.on('console', (message) => {
      if (message.text().startsWith('[plausible]')) events.push(message.text());
    });
    await editPage.openExport();
    await page.locator('summary').filter({ hasText: 'PNG size' }).click();
    await page.getByText('Height', { exact: true }).click();
    await page.getByRole('spinbutton').fill('360');
    await page.getByTestId(TID.contextMenuCopyImage).click();

    await expect
      .poll(() =>
        page.evaluate(async () => {
          const image = (await navigator.clipboard.read()).find((item) =>
            item.types.includes('image/png')
          );
          if (!image) return;
          const bitmap = await createImageBitmap(await image.getType('image/png'));
          const height = bitmap.height;
          bitmap.close();
          return height;
        })
      )
      .toBe(360);
    expect(events.join('\n')).toMatch(/exportMenu.*copyImage/);
    expect(events.join('\n')).toMatch(/copyClipboard.*pngSizeMode.*height/);
  });

  test('keeps the diagram in view when the downloaded SVG is scaled down', async ({
    editPage,
    page
  }) => {
    const svg = editPage.view.locator('#container > svg');
    await expect(svg.locator('.svg-pan-zoom_viewport')).toBeVisible();
    const size = await svg.evaluate((el) => [el.clientWidth, el.clientHeight]);
    await editPage.openExport();
    const pending = page.waitForEvent('download');
    await page.getByTestId(TID.contextMenuDownloadSVG).click();
    const download = await pending;
    const content = readFileSync(await download.path(), 'utf8');
    const viewBox = await page.evaluate((text) => {
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      return doc.documentElement.getAttribute('viewBox');
    }, content);

    expect(viewBox).toBe(`0 0 ${size.join(' ')}`);
    await expect(svg).not.toHaveAttribute('viewBox');
  });

  test('should download png and svg', async ({ editPage }) => {
    const firstPngSize = await editPage.checkAndDownloadPNG(20_000);
    const flowchart = await editPage.downloadSVG();
    expect(flowchart).toContain('Christmas');
    expect(flowchart).not.toContain('fa:fa-car');

    // Verify downloaded file is different for different diagrams
    await editPage.toggleSampleDiagrams();
    await editPage.loadSampleDiagram('Entity Relationship');

    const secondPngSize = await editPage.checkAndDownloadPNG(20_000);
    const erDiagram = await editPage.downloadSVG();
    expect(erDiagram).toContain('CUSTOMER');

    // Verify files are actually different
    expect(firstPngSize).not.toBe(secondPngSize);
    expect(erDiagram).not.toContain('Christmas');
  });

  test('should export diagrams with non-breaking spaces', async ({ editPage, page }) => {
    const code = 'sequenceDiagram\n  note right of Test: a#nbsp;b';
    await page.goto('about:blank');
    await page.goto(`/edit#${serializeState({ ...defaultState, code })}`);
    await editPage.checkTextInView('Test');
    expect(await editPage.downloadSVG()).toContain('a\u00A0b');
    await editPage.checkAndDownloadPNG(1000);
  });
});
