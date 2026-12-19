import { defaultState, TID } from '#lib/constants.ts';
import type { State } from '#lib/types.js';
import { serializeState } from '#lib/util/serde.ts';
import { expect, test as base, type Page } from '@playwright/test';
import { test as editorTest } from './test';

const embedHash = (state: Partial<State>): string => serializeState({ ...defaultState, ...state });

const failOnDialog = (page: Page): void => {
  page.on('dialog', (dialog) => {
    throw new Error(`Unexpected dialog on /embed: ${dialog.message()}`);
  });
};

base.describe('Embed page', () => {
  base('should render a diagram from the URL hash with footer links', async ({ page }) => {
    failOnDialog(page);
    await page.goto(`/embed#${embedHash({ code: 'graph TD\n  A[Hello embed] --> B[World]' })}`);
    await expect(page.locator('#embed-container svg')).toBeVisible();
    await expect(page.locator('#embed-view')).toContainText('Hello embed');
    await expect(page.getByTestId(TID.embedFooter)).toBeVisible();
    await expect(page.getByTestId(TID.embedEditLink)).toHaveAttribute('href', /\/edit#pako:/);
  });

  base('should hide the toolbar and mode toggle with ?controls=0', async ({ page }) => {
    failOnDialog(page);
    await page.goto('/embed?controls=0');
    await expect(page.locator('#embed-container svg')).toBeVisible();
    await expect(page.getByTestId(TID.embedToolbar)).toHaveCount(0);
    await expect(page.getByTestId(TID.embedModeToggle)).toHaveCount(0);
  });

  base('should apply and toggle dark mode', async ({ page }) => {
    failOnDialog(page);
    await page.goto('/embed?mode=dark');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByTestId(TID.embedModeToggle).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  base('should show an error card for a malformed hash', async ({ page }) => {
    failOnDialog(page);
    await page.goto('/embed#pako:garbage');
    await expect(page.getByTestId(TID.embedErrorCard)).toBeVisible();
    await expect(page.locator('#embed-container svg')).toHaveCount(0);
  });

  base('should silently strip unsafe config and stay isolated', async ({ page }) => {
    failOnDialog(page);
    await page.goto(
      `/embed#${embedHash({
        code: 'graph TD\n  S[Sanitized]',
        mermaid: JSON.stringify({
          securityLevel: 'loose',
          themeVariables: { nodeBorder: '<script>alert(1)</script>' }
        })
      })}`
    );
    await expect(page.locator('#embed-view')).toContainText('Sanitized');
    const codeStore = await page.evaluate(() => localStorage.getItem('codeStore'));
    expect(codeStore).toBeNull();
  });

  base('should serve the web component loader at /embed.js', async ({ page }) => {
    const response = await page.request.get('/embed.js');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('mermaid-embed');
    expect(body).toContain(
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
    );
  });

  base('should render inside the sandboxed iframe the snippets use', async ({ page }) => {
    failOnDialog(page);
    const embedSrc = `/embed#code:${encodeURIComponent('graph TD\n  A[Sandboxed]-->B')}`;
    await page.setContent(
      `<!doctype html><iframe id="embed" title="embed"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        src="http://localhost:3000${embedSrc}"
        style="width:800px;height:500px;border:0"></iframe>`
    );
    const frame = page.frameLocator('#embed');
    await expect(frame.locator('#embed-container svg')).toBeVisible({ timeout: 20_000 });
    await expect(frame.locator('#embed-view')).toContainText('Sandboxed');
    // Code-level isolation: the embed document must not write the editor store.
    const codeStore = await frame.locator('html').evaluate(() => localStorage.getItem('codeStore'));
    expect(codeStore).toBeNull();
  });

  base('should load #code: hashes from the web component path', async ({ page }) => {
    failOnDialog(page);
    await page.goto(
      `/embed?theme=forest#code:${encodeURIComponent('graph TD\n  A[HashCode]-->B')}`
    );
    await expect(page.locator('#embed-view')).toContainText('HashCode');
  });

  base('toggles collapsible JSON rows interactively in /embed', async ({ page }) => {
    failOnDialog(page);
    const jsonDiagram = 'json\n{"user": {"name": "Ada", "role": "Engineer"}}';
    await page.goto(`/embed#code:${encodeURIComponent(jsonDiagram)}`);
    await expect(page.locator('#embed-view')).toContainText('Engineer');
    await page.locator('#embed-container svg g.json-row[data-id="user"]').click();
    await expect(page.locator('#embed-view')).not.toContainText('Engineer');
  });
});

editorTest.describe('Share dialog', () => {
  editorTest(
    'offers a snapshot and opens the same diagram in Mermaid.ai for live sharing',
    async ({ editPage, page }) => {
      void editPage;
      await page.getByRole('button', { name: 'Share' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Snapshot link' })).toBeVisible();
      const snapshot = dialog.getByRole('textbox', { name: 'Snapshot link' });
      // The address bar update is debounced while the diagram settles.
      await expect.poll(async () => (await snapshot.inputValue()) === page.url()).toBe(true);
      await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
      const liveLink = dialog.getByRole('link', { name: 'Save to Mermaid.ai' });
      await expect(liveLink).toHaveAttribute('target', '_blank');
      const url = new URL(await liveLink.evaluate((link: HTMLAnchorElement) => link.href));
      expect(url.origin + url.pathname).toBe('https://mermaid.ai/app/plugin/save');
      expect(url.searchParams.get('state')).toBe(new URL(page.url()).hash.slice(1));
      expect(url.searchParams.get('utm_campaign')).toBe('share_live');
      await expect(page.getByTestId(TID.embedSnippet)).toBeHidden();
      // The Mermaid Chart Playground is retired and must not be offered any more.
      await expect(dialog).not.toContainText('Playground');
    }
  );

  editorTest(
    'keeps snapshot sharing available for unsupported diagram types',
    async ({ editPage, page }) => {
      await editPage.toggleSampleDiagrams();
      await editPage.loadSampleDiagram('ZenUML');
      await editPage.checkInEditor('OrderController');
      await page.getByRole('button', { name: 'Share' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Save to Mermaid.ai' })).toHaveCount(0);
    }
  );

  editorTest('tracks each Mermaid.ai share click once', async ({ editPage, page, context }) => {
    void editPage;
    await context.route('https://mermaid.ai/**', (route) => route.fulfill({ status: 204 }));
    const clicks: string[] = [];
    page.on('console', (message) => {
      if (message.text().startsWith('[plausible] mermaidChartClick')) clicks.push(message.text());
    });

    await page.getByRole('button', { name: 'Share' }).click();
    const link = page.getByRole('dialog').getByRole('link', { name: 'Save to Mermaid.ai' });
    await expect(link).toBeVisible();
    expect(clicks).toHaveLength(0);
    await link.click();
    await expect.poll(() => clicks).toHaveLength(1);
    await link.click({ button: 'middle' });
    await expect.poll(() => clicks).toHaveLength(2);
    for (const click of clicks) {
      expect(click).toContain('shareLive');
      expect(click).not.toContain('pako:');
    }
  });

  editorTest(
    'updates the embed preview and keeps settings when switching views',
    async ({ editPage, page }) => {
      void editPage;
      await page.getByRole('button', { name: 'Share' }).click();
      const dialog = page.getByRole('dialog');
      const embed = dialog.getByRole('button', { name: 'Embed', exact: true });
      await embed.click();
      const back = dialog.getByRole('button', { name: 'Back to sharing' });
      await expect(back).toBeFocused();
      await expect(dialog.getByRole('heading', { name: 'Embed diagram' })).toBeVisible();
      await dialog.getByLabel('Theme').selectOption('forest');
      await dialog.getByLabel('Width').fill('85%');
      await dialog.getByLabel('Height').fill('360');
      await dialog.getByRole('switch', { name: 'Show grid' }).click();
      await dialog.getByRole('switch', { name: 'Show controls' }).click();
      const preview = dialog.getByTestId(TID.embedPreview);
      await expect(preview).toHaveAttribute('src', /theme=forest.*controls=0.*grid=0/);
      await expect(preview.contentFrame().locator('#embed-container svg')).toBeVisible();
      const snippet = dialog.getByTestId(TID.embedSnippet);
      await expect(snippet).toHaveValue(
        /theme=forest.*controls=0.*grid=0.*width="85%" height="360"/
      );
      await dialog.getByRole('button', { name: 'Copy code' }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(await snippet.inputValue());
      await back.click();
      await expect(embed).toBeFocused();
      await expect(preview).toHaveCount(0);
      await embed.click();
      await expect(dialog.getByLabel('Height')).toHaveValue('360');
    }
  );

  for (const [format, width, height, renderedWidth, renderedHeight] of [
    ['iframe', '40rem', '50vh', '640px', '400px'],
    ['Web component', '340.5', '50%', '340.5px', '300px']
  ]) {
    editorTest(
      `should size the copied ${format} in the host page`,
      async ({ context, editPage, page }) => {
        void editPage;
        await page.getByRole('button', { name: 'Share' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('button', { name: 'Embed', exact: true }).click();
        await dialog.getByRole('radio', { exact: true, name: format }).click();
        await dialog.getByLabel('Width').fill(width);
        await dialog.getByLabel('Height').fill(height);
        const snippet = await page.getByTestId(TID.embedSnippet).inputValue();

        const host = await context.newPage();
        await host.setViewportSize({ height: 800, width: 1200 });
        await host.setContent(
          `<!doctype html><style>html { font-size: 16px }</style><div style="height:600px">${snippet}</div>`
        );
        const frame = host.locator('iframe');
        await expect.soft(frame).toHaveCSS('width', renderedWidth);
        await expect(frame).toHaveCSS('height', renderedHeight);
      }
    );
  }

  editorTest('should offer iframe and web component snippets', async ({ editPage, page }) => {
    void editPage;
    await page.getByRole('button', { name: 'Share' }).click();
    await page.getByRole('button', { name: 'Embed', exact: true }).click();
    const snippet = page.getByTestId(TID.embedSnippet);
    await expect(snippet).toBeVisible();
    await expect(snippet).toHaveValue(/\/embed\?.*#pako:/);
    await expect(snippet).toHaveValue(/<iframe/);
    await expect(snippet).toHaveValue(/sandbox="allow-scripts allow-same-origin/);
    await page.getByRole('radio', { name: 'Web component' }).click();
    await expect(snippet).toHaveValue(/<mermaid-embed/);
  });
});
