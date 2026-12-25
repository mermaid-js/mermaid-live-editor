import type { State } from '#lib/types.js';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearDefaultThemeConfig,
  clearReduxThemeConfig,
  defaultState,
  inputState,
  markRenderSettled,
  replaceInputState,
  toggleDarkTheme,
  updateCode,
  updateCodeStore,
  updateConfig,
  validatedState,
  verifyState,
  waitForRender
} from './state.svelte';

// Runs `body` inside an effect and reports how often the effect (re-)runs.
const countEffectRuns = (body: () => void): { runs: () => number; stop: () => void } => {
  let runs = 0;
  const stop = $effect.root(() => {
    $effect(() => {
      runs++;
      body();
    });
  });
  flushSync();
  return { runs: () => runs, stop };
};

const readStoredState = (): State =>
  JSON.parse(window.localStorage.getItem('codeStore') ?? '{}') as State;

describe('update functions called from effects', () => {
  // Effects that call an update function must not subscribe to the input
  // state the function reads, or unrelated state changes re-fire the effect
  // (and self-reads loop, e.g. the dark-theme effect in +layout.svelte).
  const cases: [string, () => void][] = [
    ['updateCodeStore', () => updateCodeStore({})],
    ['updateCode', () => updateCode('graph TD\n inside-effect')],
    ['updateConfig', () => updateConfig('{"theme":"default"}')],
    ['toggleDarkTheme', () => toggleDarkTheme(false)],
    ['replaceInputState', () => replaceInputState({ ...defaultState })],
    ['verifyState', () => verifyState()]
  ];

  it.each(cases)('%s does not make the calling effect track input state', (_name, call) => {
    const counter = countEffectRuns(call);
    try {
      expect(counter.runs()).toBe(1);
      updateCode('graph TD\n external-change');
      updateConfig('{"theme":"forest"}');
      updateCodeStore({ pan: { x: 1, y: 2 } });
      flushSync();
      expect(counter.runs()).toBe(1);
    } finally {
      counter.stop();
    }
  });
});

describe('update functions persist input state', () => {
  it('updateCode writes the new code to localStorage', () => {
    updateCode('graph TD\n persisted-by-test');
    expect(readStoredState().code).toBe('graph TD\n persisted-by-test');
  });

  it('updateCodeStore merges partial state and persists it', () => {
    updateCodeStore({ rough: true });
    expect(inputState.rough).toBe(true);
    expect(readStoredState().rough).toBe(true);
  });

  it('replaceInputState drops keys absent from the next state and persists', () => {
    updateCodeStore({ pan: { x: 1, y: 2 } });
    expect(inputState.pan).toEqual({ x: 1, y: 2 });
    replaceInputState({ ...defaultState });
    expect(inputState.pan).toBeUndefined();
    expect(readStoredState().pan).toBeUndefined();
    expect(readStoredState().code).toBe(defaultState.code);
  });

  it('verifyState forces panZoom back on', () => {
    updateCodeStore({ panZoom: false });
    verifyState();
    expect(inputState.panZoom).toBe(true);
    expect(readStoredState().panZoom).toBe(true);
  });

  it('does not persist state changes from the view route', () => {
    const stored = JSON.stringify({ ...defaultState, code: 'graph TD\n stored-editor-state' });
    window.localStorage.setItem('codeStore', stored);
    window.history.replaceState(null, '', '/view#snapshot');
    try {
      updateCode('graph TD\n preview-only-state');
      expect(window.localStorage.getItem('codeStore')).toBe(stored);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('default config', () => {
  it('ships an empty mermaid config so mermaid picks its own theme, look and layout', () => {
    expect(defaultState.mermaid).toBe('{}');
  });
});

// Validation (mermaid.parse) is asynchronous; these helpers wait for it.
const themeOf = () => (JSON.parse(inputState.mermaid) as { theme?: string }).theme;
const waitForTheme = (theme: string | undefined) =>
  vi.waitFor(() => expect(themeOf()).toBe(theme), { timeout: 10_000 });
const settled = () =>
  vi.waitFor(
    () => {
      expect(validatedState.current.code).toBe(inputState.code);
      expect(validatedState.current.mermaid).toBe(inputState.mermaid);
    },
    { timeout: 10_000 }
  );

const flowchart = 'graph TD\n  A[Managed] --> B[Theme]';
const pie = 'pie\n  "A": 1\n  "B": 2';
const slow = { timeout: 15_000 };

describe('managed theme', () => {
  it("sets mermaid's default theme once the code validates", slow, async () => {
    toggleDarkTheme(false);
    updateConfig('{}');
    updateCode(flowchart);
    await waitForTheme('default');
    expect(readStoredState().mermaid).toBe('{\n  "theme": "default"\n}');
  });

  it('uses the dark theme in dark mode and switches back', slow, async () => {
    updateConfig('{}');
    updateCode(flowchart);
    toggleDarkTheme(true);
    await waitForTheme('dark');
    toggleDarkTheme(false);
    await waitForTheme('default');
  });

  it.each(['forest', 'redux-color', 'redux-dark-color'])(
    'leaves a user-chosen %s theme alone',
    slow,
    async (chosenTheme) => {
      updateCode(flowchart);
      updateConfig(`{\n  "theme": "${chosenTheme}"\n}`);
      toggleDarkTheme(true);
      await settled();
      expect(themeOf()).toBe(chosenTheme);
      updateCode(pie);
      await settled();
      expect(themeOf()).toBe(chosenTheme);
      toggleDarkTheme(false);
      await settled();
      expect(themeOf()).toBe(chosenTheme);
    }
  );

  it('keeps the other config keys', slow, async () => {
    toggleDarkTheme(false);
    updateCode(flowchart);
    updateConfig('{\n  "look": "classic"\n}');
    await waitForTheme('default');
    expect(JSON.parse(inputState.mermaid)).toEqual({ look: 'classic', theme: 'default' });
  });

  it('does nothing while the config is not valid JSON', slow, async () => {
    updateCode(flowchart);
    updateConfig('{ "theme": ');
    expect(() => toggleDarkTheme(true)).not.toThrow();
    await settled();
    expect(inputState.mermaid).toBe('{ "theme": ');
    toggleDarkTheme(false);
  });
});

describe('when localStorage rejects writes', () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('still validates and publishes the updated diagram', slow, async () => {
    updateConfig('{}');
    updateCode('graph TD\n  Storage --> Full');
    await settled();
    expect(validatedState.current.code).toBe('graph TD\n  Storage --> Full');
    expect(validatedState.current.error).toBeUndefined();
  });
});

describe('clearDefaultThemeConfig migration', () => {
  // Code that does not parse has no diagram type, which keeps the managed
  // theme sync out of the way so the migration is observed on its own.
  beforeEach(async () => {
    toggleDarkTheme(false);
    updateCode('not a diagram');
    await settled();
  });

  it('clears a config that only pins the "default" theme', () => {
    updateConfig('{\n  "theme": "default"\n}');
    clearDefaultThemeConfig();
    expect(inputState.mermaid).toBe('{}');
    expect(readStoredState().mermaid).toBe('{}');
  });

  it('keeps a config that pins another theme', () => {
    updateConfig('{\n  "theme": "dark"\n}');
    clearDefaultThemeConfig();
    expect(JSON.parse(inputState.mermaid)).toEqual({ theme: 'dark' });
  });

  it('keeps a config that sets more than the default theme', () => {
    updateConfig('{\n  "theme": "default",\n  "look": "neo"\n}');
    clearDefaultThemeConfig();
    expect(JSON.parse(inputState.mermaid)).toEqual({ look: 'neo', theme: 'default' });
  });

  it('ignores a config that is not valid JSON', () => {
    updateConfig('{ "theme": ');
    expect(() => clearDefaultThemeConfig()).not.toThrow();
    expect(inputState.mermaid).toBe('{ "theme": ');
  });
});

describe('clearReduxThemeConfig migration', () => {
  beforeEach(async () => {
    toggleDarkTheme(false);
    updateCode('not a diagram');
    await settled();
  });

  it.each(['redux-color', 'redux-dark-color'])(
    'clears a stored config that only pins "%s"',
    (theme) => {
      updateConfig(`{\n  "theme": "${theme}"\n}`);
      clearReduxThemeConfig();
      expect(inputState.mermaid).toBe('{}');
      expect(readStoredState().mermaid).toBe('{}');
    }
  );

  it('keeps a config that sets additional options alongside redux-color', () => {
    updateConfig('{\n  "fontSize": 14,\n  "theme": "redux-color"\n}');
    clearReduxThemeConfig();
    expect(JSON.parse(inputState.mermaid)).toEqual({ fontSize: 14, theme: 'redux-color' });
  });
});

describe('per-diagram config validation', () => {
  it('applies maxTextSize from the config during validation', slow, async () => {
    toggleDarkTheme(false);
    updateCode(flowchart);
    updateConfig('{\n  "maxTextSize": 5,\n  "theme": "default"\n}');
    await settled();
    expect(validatedState.current.error?.message).toMatch(/maxTextSize/);

    updateConfig('{\n  "maxTextSize": 1000,\n  "theme": "default"\n}');
    await settled();
    expect(validatedState.current.error).toBeUndefined();
  });
});

describe('waitForRender / markRenderSettled', () => {
  it('resolves once the target state version is marked settled', async () => {
    const previousVersion = validatedState.version;
    updateCodeStore({ panZoom: false });
    let resolved = false;
    const pending = waitForRender().then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(resolved).toBe(false);

    await vi.waitFor(() => expect(validatedState.version).toBeGreaterThan(previousVersion));
    markRenderSettled(validatedState.version);
    await pending;
    expect(resolved).toBe(true);
    updateCodeStore({ panZoom: true });
  });

  it('waits for managed-theme convergence triggered during validation', slow, async () => {
    toggleDarkTheme(false);
    updateCode('not a diagram');
    updateConfig('{}');
    await settled();
    markRenderSettled(validatedState.version);

    // Once pie validates it has a diagram type, so the managed theme is written.
    updateCode(pie);
    let resolved = false;
    const pending = waitForRender().then(() => {
      resolved = true;
    });

    // Wait for the pie diagram validation to trigger the managed-theme update.
    await waitForTheme('default');
    const themedVersion = validatedState.version;
    // Settling the pre-theme version must not resolve waitForRender prematurely.
    markRenderSettled(themedVersion - 1);
    await Promise.resolve();
    expect(resolved).toBe(false);

    markRenderSettled(themedVersion);
    await pending;
    expect(resolved).toBe(true);
  });
});
