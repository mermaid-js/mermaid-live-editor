import { expect, test } from './test';

for (const mobile of [false, true]) {
  test(`${mobile ? 'CodeMirror' : 'Monaco'} highlights Mermaid, suggests keywords and marks errors`, async ({
    editPage,
    page
  }) => {
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
    }
    const content = page.locator(mobile ? '.cm-content' : '.monaco-editor .view-lines');
    const header = content.locator(mobile ? '.cm-line' : '.view-line').first();
    await expect(header).toContainText('flowchart');
    await expect
      .poll(() =>
        header
          .locator('span')
          .evaluateAll((spans) => new Set(spans.map((span) => getComputedStyle(span).color)).size)
      )
      .toBeGreaterThan(1);

    // Playwright's Desktop Chrome preset sets a non-macOS userAgent (which Monaco checks,
    // binding Select All to Control+a) while keeping the host's navigator.platform (which
    // CodeMirror checks, binding Select All to Meta+a on macOS).
    const selectAll = mobile ? 'ControlOrMeta+a' : 'Control+a';
    await content.click();
    await page.keyboard.press(selectAll);
    await page.keyboard.insertText('flowchart TD\n  su');
    await page.keyboard.press('Control+Space');
    const completions = page.locator(mobile ? '.cm-tooltip-autocomplete' : '.suggest-widget');
    await expect(completions).toContainText('subgraph');
    await page.keyboard.press('Escape');
    await page.keyboard.press(selectAll);
    await page.keyboard.insertText('flowchart TD\nA --> B -->');
    if (mobile) {
      // An error at the end of the text is a zero-width cm-lintPoint, which Playwright treats as hidden.
      await expect(page.locator('.cm-lintRange-error, .cm-lintPoint-error').first()).toBeAttached();
    } else {
      await expect(page.locator('.squiggly-error').first()).toBeVisible();
    }
    await editPage.setEditorMode('Config');
    await expect(content).toContainText('theme');
    await editPage.setEditorMode('Code');
    await expect(content).toContainText('flowchart');
  });
}
