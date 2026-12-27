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

  test('navigates the GitHub submenu with the keyboard', async ({ editPage, page }) => {
    await editPage.openMainMenu();
    const github = page.getByRole('menuitem', { name: 'GitHub' });
    const repositories = page.getByRole('menu', { name: 'GitHub' });
    await github.press('ArrowRight');
    await expect(repositories.getByRole('menuitem', { name: 'Mermaid JS' })).toBeFocused();
    await expect(
      repositories.getByRole('menuitem', { name: 'Mermaid Live Editor' })
    ).toHaveAttribute('href', 'https://github.com/mermaid-js/mermaid-live-editor');
    await page.keyboard.press('ArrowLeft');
    await expect(repositories).toBeHidden();
    await expect(github).toBeFocused();
  });
});
