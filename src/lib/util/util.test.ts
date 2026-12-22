import { setMode } from 'mode-watcher';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDiagramEditorUrl, getFlowSignUpUrl } from './util';

const utmMedium = 'editorSelection';

beforeEach(() => {
  setMode('light');
});

describe('mermaid.ai CTA URLs', () => {
  it('signs up into Mermaid Flow with the campaign attached', () => {
    const url = new URL(getFlowSignUpUrl({ utmCampaign: 'flow_nov26', utmMedium }));
    expect(url.pathname).toBe('/app/sign-up');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      redirect: '/flow/new',
      theme: 'light',
      utm_campaign: 'flow_nov26',
      utm_medium: utmMedium,
      utm_source: 'mermaid_live_editor'
    });
  });

  it('opens the diagram editor cold start with the campaign attached', () => {
    const url = new URL(getDiagramEditorUrl({ utmCampaign: 'visual_editor_nov26', utmMedium }));
    expect(url.pathname).toBe('/app/diagrams/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      entryPoint: 'onboarding',
      theme: 'light',
      utm_campaign: 'visual_editor_nov26',
      utm_medium: utmMedium,
      utm_source: 'mermaid_live_editor'
    });
  });

  for (const theme of ['dark', 'light'] as const) {
    it(`tells mermaid.ai the editor is in ${theme} mode`, () => {
      setMode(theme);
      const signUp = new URL(getFlowSignUpUrl({ utmCampaign: 'flow_nov26', utmMedium }));
      const editor = new URL(
        getDiagramEditorUrl({ utmCampaign: 'visual_editor_nov26', utmMedium })
      );
      expect(signUp.searchParams.get('theme')).toBe(theme);
      expect(editor.searchParams.get('theme')).toBe(theme);
    });
  }
});
