import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Main menu', () => {
  test('should open a local mmd file into the editor', async ({ editPage, page }) => {
    await editPage.openMainMenu();
    await editPage.openFile(
      page.getByTestId(TID.menuOpenFile),
      'menu.mmd',
      'graph LR\n  Menu --> OpenedViaMenu'
    );
    await editPage.checkInEditor('OpenedViaMenu');
    await editPage.checkTextInView('OpenedViaMenu');
  });

  test('should not offer the retired Playground', async ({ editPage, page }) => {
    await editPage.openMainMenu();
    await expect(page.getByRole('link', { name: 'Documentation' })).toBeVisible();
    await expect(page.getByText('Edit in Playground')).toHaveCount(0);
  });
});
