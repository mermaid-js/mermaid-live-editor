import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Error display tests', () => {
  test('shows AI Repair for a syntax error and recovers when the diagram is fixed', async ({
    editPage,
    page
  }) => {
    // Enter code with syntax error
    await editPage.clearEditor();
    await editPage.typeInEditor('graph TD\nA --> B -->');

    // Verify error is displayed
    await editPage.checkError('Syntax error');

    // Verify AI Repair button and help text is shown in Code tab
    await editPage.checkAIHelperVisibility(true);

    // Complete the dangling edge without reloading or replacing the diagram.
    await editPage.editor.click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.insertText(' Recovered');
    await editPage.checkTextInView('Recovered');
    await expect(page.getByTestId(TID.errorContainer)).toBeHidden();
    await editPage.checkAIHelperVisibility(false);
  });

  test('should not show AI Repair button for errors in Config tab', async ({ editPage }) => {
    // First enter valid diagram
    await editPage.clearEditor();
    await editPage.typeInEditor('graph TD\nA --> B');

    // Switch to Config tab
    await editPage.setEditorMode('Config');

    // Enter invalid JSON in config
    await editPage.clearEditor();
    await editPage.typeInEditor('{\n  "theme": "default",\n  invalid json');

    // Verify error is displayed
    await editPage.checkError('Syntax error');

    // Verify AI Repair button and help text is NOT shown in Config tab
    await editPage.checkAIHelperVisibility(false);
  });
});
