import { defaultState, TID } from '#lib/constants.ts';
import { serializeState } from '#lib/util/serde.ts';
import { readFileSync } from 'node:fs';
import { expect, test } from './test';

test('links preview shapes to the editor and remembers the local toggle', async ({
  editPage,
  page
}) => {
  const toggle = page.getByTestId(TID.sourceLink);
  const node = editPage.view.locator('[data-ast="n:A"]');
  const edge = editPage.view.locator('[data-ast="e:A>B"]');
  const marks = editPage.editor.locator('.source-range');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await node.hover();
  await expect(
    editPage.editor.locator('.source-range').filter({ hasText: 'Christmas' })
  ).toBeVisible();
  await editPage.view.getByText('Get money').click();
  await expect(page.locator('.monaco-editor.focused')).toBeVisible();
  await expect(edge).toHaveAttribute('data-source-highlight', '');
  await expect(marks.filter({ hasText: 'Christmas' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(node).toHaveAttribute('data-source-highlight', '');
  await page.keyboard.press('Control+a');
  await expect(editPage.view.locator('[data-ast][data-source-highlight]')).toHaveCount(11);
  await toggle.click();
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
  await node.hover();
  await expect(marks).toHaveCount(0);
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('clicking the preview background clears both highlights', async ({ editPage, page }) => {
  const node = editPage.view.locator('[data-ast="n:A"]');
  const marks = editPage.editor.locator('.source-range');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await node.click();
  await expect(node).toHaveAttribute('data-source-highlight', '');
  await expect(marks.first()).toBeVisible();
  await editPage.view.click({ position: { x: 12, y: 120 } });
  await expect(marks).toHaveCount(0);
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
});

test('loads samples without highlighting the element at the caret', async ({ editPage, page }) => {
  await editPage.toggleSampleDiagrams();
  await editPage.loadSampleDiagram('Pie');
  await editPage.checkTextInView('Pets adopted by volunteers');
  await editPage.loadSampleDiagram('Flowchart');
  await editPage.checkTextInView('Christmas');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
});

test('loads a shared diagram without a trailing newline and highlights nothing', async ({
  editPage,
  page
}) => {
  const code = 'flowchart TD\n  A[Start] --> B[End]';
  await page.goto('about:blank');
  await page.goto(`/edit#${serializeState({ ...defaultState, code })}`);
  await editPage.checkTextInView('End');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
});

test('offers element actions and keeps references separate from the connecting edge', async ({
  editPage,
  page
}) => {
  const node = editPage.view.locator('[data-ast="n:C"]');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await node.click({ button: 'right' });
  await page.getByTestId(TID.contextMenuFindReferences).click();
  await expect(editPage.editor.locator('.source-range')).toHaveCount(4);
  await editPage.view.getByText('Get money').click({ button: 'right' });
  await expect(page.getByTestId(TID.contextMenuFindReferences)).toHaveCount(0);
  await page.getByTestId(TID.contextMenuCopySource).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('A[Christmas] -->|Get money| B(Go shopping)');
});

test('keeps element actions available with automatic linking off', async ({ editPage, page }) => {
  const toggle = page.getByTestId(TID.sourceLink);
  const node = editPage.view.locator('[data-ast="n:A"]');
  const marks = editPage.editor.locator('.source-range');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await toggle.click();
  await node.click();
  await expect(page.locator('.monaco-editor.focused')).toHaveCount(0);
  await expect(marks).toHaveCount(0);

  await node.click({ button: 'right' });
  await expect(page.getByTestId(TID.contextMenuGoToSource)).toBeVisible();
  await page.getByTestId(TID.contextMenuGoToSource).click();
  await expect(page.locator('.monaco-editor.focused')).toBeVisible();
  await expect(marks.filter({ hasText: 'Christmas' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(marks).toHaveCount(0);
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);

  await editPage.view.locator('[data-ast="n:C"]').click({ button: 'right' });
  await page.getByTestId(TID.contextMenuFindReferences).click();
  await expect(marks).toHaveCount(4);

  await node.click({ button: 'right' });
  await page.getByTestId(TID.contextMenuCopySource).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('A[Christmas]');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('does not navigate while dragging, editing JSON or displaying stale source', async ({
  editPage,
  page
}) => {
  const node = editPage.view.locator('[data-ast="n:A"]');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await node.hover();
  const box = await node.boundingBox();
  if (!box) throw new Error('Missing node');
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.monaco-editor.focused')).toHaveCount(0);
  await editPage.setEditorMode('Config');
  await node.click({ button: 'right' });
  await expect(page.getByTestId(TID.contextMenuCopyCode)).toBeVisible();
  await expect(page.getByTestId(TID.contextMenuGoToSource)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await editPage.setEditorMode('Code');
  await editPage.clearEditor();
  await page.keyboard.insertText('flowchart TD\nA -->');
  await node.hover();
  await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
  await editPage.clearEditor();
  await page.keyboard.insertText('sequenceDiagram\nAlice->>Bob: Hello');
  const message = editPage.view.locator('[data-ast="m:Alice>Bob"]');
  await expect(message).toBeVisible();
  await message.getByText('Hello').click();
  await expect(editPage.editor.locator('.source-range').filter({ hasText: 'Hello' })).toBeVisible();
});

test('keeps navigation out of exported SVG', async ({ editPage, page }) => {
  const node = editPage.view.locator('[data-ast="n:A"]');
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  await node.click({ button: 'right' });
  await page.getByTestId(TID.contextMenuGoToSource).click();
  await expect(node).toHaveAttribute('data-source-highlight', '');
  await expect(page.locator('.monaco-editor.focused')).toBeVisible();
  await editPage.openExport();
  const pending = page.waitForEvent('download');
  await page.getByTestId(TID.contextMenuDownloadSVG).click();
  const download = await pending;
  const svg = readFileSync(await download.path(), 'utf8');
  expect(svg).toContain('Christmas');
  expect(svg).not.toContain('data-source-highlight');
});

test.describe('mobile source navigation', () => {
  test.use({ hasTouch: true });

  test('double-tapping the same shape opens its source in CodeMirror', async ({
    editPage,
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.cm-content')).toContainText('flowchart');
    await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
    const node = editPage.view.locator('[data-ast="n:A"]');
    await editPage.view.locator('[data-ast="n:B"]').tap();
    await expect(page.getByRole('button', { name: 'View', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await node.tap();
    await expect(page.getByRole('button', { name: 'View', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await node.tap();
    await expect(page.locator('.cm-content')).toBeFocused();
    await expect(
      page.locator('.cm-content .source-range').filter({ hasText: 'Christmas' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'View', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await page.getByRole('button', { name: 'View', exact: true }).tap();
    await expect(page.locator('.cm-content .source-range')).toHaveCount(0);
    await expect(editPage.view.locator('[data-source-highlight]')).toHaveCount(0);
  });
});

test('double-clicking a label selects it in the code, so typing replaces it', async ({
  editPage,
  page
}) => {
  await expect(page.locator('#container')).toHaveAttribute('data-source-linked', '');
  const viewport = page.locator('#container .svg-pan-zoom_viewport');
  const zoom = await viewport.getAttribute('transform');
  await editPage.view.getByText('Christmas').dblclick();
  expect(await viewport.getAttribute('transform')).toBe(zoom);
  await page.keyboard.type('Holiday');
  await editPage.checkTextInView('Holiday');
  await expect(editPage.editor).toContainText('A[Holiday] -->|Get money|');
  await editPage.view.getByText('Get money').dblclick();
  await page.keyboard.type('Save up');
  await editPage.checkTextInView('Save up');
  await expect(editPage.editor).toContainText('A[Holiday] -->|Save up| B(Go shopping)');
});
