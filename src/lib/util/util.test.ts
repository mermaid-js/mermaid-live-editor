import { setMode } from 'mode-watcher';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDiagramEditorUrl, getFlowSignUpUrl, getSignUpUrl } from './util';

const utmMedium = 'editorSelection';

beforeEach(() => {
  setMode('light');
});

describe('mermaid.ai CTA URLs', () => {
  it('links to sign-up with the campaign attached', () => {
    const url = new URL(
      getSignUpUrl({ utmCampaign: 'visual_editor_2027', utmMedium: 'banner_ad' })
    );
    expect(url.pathname).toBe('/app/sign-up');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      darkMode: 'false',
      utm_campaign: 'visual_editor_2027',
      utm_medium: 'banner_ad',
      utm_source: 'mermaid_live_editor'
    });
  });

  it('signs up into Mermaid Flow with the campaign attached', () => {
    const url = new URL(getFlowSignUpUrl({ utmCampaign: 'flow_nov26', utmMedium }));
    expect(url.pathname).toBe('/app/sign-up');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      darkMode: 'false',
      redirect: '/flow/new',
      utm_campaign: 'flow_nov26',
      utm_medium: utmMedium,
      utm_source: 'mermaid_live_editor'
    });
  });

  it('opens the diagram editor cold start with the campaign attached', () => {
    const url = new URL(getDiagramEditorUrl({ utmCampaign: 'visual_editor_nov26', utmMedium }));
    expect(url.pathname).toBe('/app/diagrams/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      darkMode: 'false',
      entryPoint: 'onboarding',
      utm_campaign: 'visual_editor_nov26',
      utm_medium: utmMedium,
      utm_source: 'mermaid_live_editor'
    });
  });

  for (const colorMode of ['dark', 'light'] as const) {
    it(`tells mermaid.ai the editor is in ${colorMode} mode`, () => {
      setMode(colorMode);
      const signUp = new URL(
        getSignUpUrl({ utmCampaign: 'visual_editor_2027', utmMedium: 'banner_ad' })
      );
      const flowSignUp = new URL(getFlowSignUpUrl({ utmCampaign: 'flow_nov26', utmMedium }));
      const editor = new URL(
        getDiagramEditorUrl({ utmCampaign: 'visual_editor_nov26', utmMedium })
      );
      expect(signUp.searchParams.get('darkMode')).toBe(String(colorMode === 'dark'));
      expect(flowSignUp.searchParams.get('darkMode')).toBe(String(colorMode === 'dark'));
      expect(editor.searchParams.get('darkMode')).toBe(String(colorMode === 'dark'));
    });
  }
});
