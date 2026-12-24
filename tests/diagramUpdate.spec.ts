import { expect, test } from './test';

test.describe('Auto sync tests', () => {
  test('renders the latest edit after a burst of complex diagram changes', async ({ editPage }) => {
    test.slow(); // Complex diagram rendering can be slow under parallel load
    // Wait for the default diagram to fully render before typing
    await editPage.checkTextInView('Christmas');
    await editPage.typeInEditor(
      `
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K
A & B & C & D & E --> F & G & H & I & J & K & LongTest`
    );
    // Fast cycles render immediately. The timing thresholds are covered by state.debounce.test.ts.
    await editPage.checkTextInView('LongTest');
  });

  test('supports commenting code out/in', async ({ editPage }) => {
    await editPage.toggleComment('fa-car');
    await editPage.checkTextNotInView('Car');
    await editPage.toggleComment('fa-car');
    await editPage.checkTextInView('Car');
  });

  test('supports editing code when code is incorrect', async ({ editPage }) => {
    test.slow(); // Error display has a 5s debounce; rendering pipeline adds more delay under load
    await editPage.start(
      '/edit#pako:eNpljjEKwzAMRa8SNOcEnlt6gK5eVFvYJsgOqkwpIXevg9smEE1PnyfxF3DFExgISW-CczQ2D21cYU7a-SGYXRwyvTp9jUhuKlVP-eHy7zA-leQsMEmg_QOM0BLG5FujZVMsaCQmC6ahR5ks2Lw2r84ela4-aREwKpVGwKrl_s7ut3fnkjAIcg_XDzuaUhs'
    );
    // Wait for the gitGraph code to load in the editor before typing
    await editPage.checkInEditor('gitGraph');
    await editPage.typeInEditor('branch test', { bottom: true, newline: true });
    await editPage.checkTextNotInView('test');
    await editPage.checkInEditor('branch test');
    await editPage.checkError('There is no branch `master` to check out yet.');
  });

  test('should update diagram after entire text is removed', async ({ editPage }) => {
    await editPage.clearEditor();
    await editPage.typeInEditor(
      `graph LR
	A-->Bike`
    );
    await editPage.checkTextInView('Bike');
  });

  test('pasting mermaid code onto the diagram replaces the code', async ({ editPage, page }) => {
    await editPage.checkTextInView('Christmas');
    await page.evaluate(() => navigator.clipboard.writeText('graph LR\n  A-->Pasted'));
    // Click empty canvas space (clicking a shape jumps to and focuses the editor via SourceLink).
    await editPage.view.click({ position: { x: 12, y: 120 } });
    await page.keyboard.press('ControlOrMeta+V');
    await editPage.checkTextInView('Pasted');
    await editPage.checkTextNotInView('Christmas');
    await editPage.checkInEditor('A-->Pasted');
  });

  test('pasting non-mermaid text onto the diagram is ignored', async ({ editPage, page }) => {
    await editPage.checkTextInView('Christmas');
    await page.evaluate(() => navigator.clipboard.writeText('just some text'));
    await editPage.view.click({ position: { x: 12, y: 120 } });
    await page.keyboard.press('ControlOrMeta+V');
    await page.waitForTimeout(500);
    await editPage.checkTextInView('Christmas');
    await expect(editPage.editor).not.toContainText('just some text');
  });
});
