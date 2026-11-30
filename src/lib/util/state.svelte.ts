import { defaultState } from '#lib/constants.js';
import type { ErrorHash, MarkerData, State, ValidatedState } from '#lib/types.js';
import { resolve } from '$app/paths';
import type { MermaidConfig } from 'mermaid';
import { untrack } from 'svelte';
import { debounce } from './debounce';
import { env, MCBaseURL } from './env';
import {
  extractErrorLineText,
  findMostRelevantLineNumber,
  replaceLineNumberInErrorMessage
} from './errorHandling';
import { formatJSON } from './format';
import { darkVariantOf, getDefaultTheme, isManagedTheme, parse } from './mermaid';
import { getUTMSource } from './migration/domainMigration';
import { readJSON, writeJSON } from './persist.svelte';
import { pakoSerde, serializeState } from './serde';

export { defaultState };

const CODE_STORE_KEY = 'codeStore';
const viewPath = resolve('view').replace(/\/$/, '');

const shouldPersistInputState = (): boolean =>
  window.location.pathname.replace(/\/$/, '') !== viewPath;

// The single mutable input state; only update() below may write to it.
// The fallback is cloned so mutations never write through to defaultState.
const input = $state<State>(readJSON(CODE_STORE_KEY, { ...defaultState }));

// inputState is shared externally when exporting via URL, History, etc.
// It is reactive for reads; the read-only type keeps writes inside this
// module, where update() persists and re-validates every change.
export const inputState: Readonly<State> = input;

const validatedStateOf = (state: State, serialized: string): ValidatedState => ({
  ...state,
  editorMode: state.editorMode ?? 'code',
  error: undefined,
  errorMarkers: [],
  serialized
});

const initialState = $state.snapshot(input) as State;
// Only ever replaced wholesale, so raw (shallow) reactivity is enough.
let validatedCurrent = $state.raw<ValidatedState>(
  validatedStateOf(initialState, serializeState(initialState))
);

let lastDiagramType = '';
let processingVersion = 0;
let validatedVersion = $state(0);
let settledRenderVersion = 0;
let renderWaiters: { resolve: () => void; target: number }[] = [];

export const markRenderSettled = (version: number): void => {
  if (version > settledRenderVersion) {
    settledRenderVersion = version;
  }
  if (renderWaiters.length === 0) {
    return;
  }
  const remaining: typeof renderWaiters = [];
  for (const waiter of renderWaiters) {
    if (settledRenderVersion >= waiter.target) {
      waiter.resolve();
    } else {
      remaining.push(waiter);
    }
  }
  renderWaiters = remaining;
};

/** Resolves once the diagram view has finished rendering the latest state update. */
export const waitForRender = (): Promise<void> => {
  const target = processingVersion;
  if (settledRenderVersion >= target) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    renderWaiters.push({ resolve, target });
  });
};

const processState = async (state: State) => {
  const processed = validatedStateOf(state, '');
  // No changes should be done to fields part of `state`.
  try {
    processed.serialized = serializeState(state);
    const { diagramType } = await parse(state.code);
    processed.diagramType = diagramType;
    JSON.parse(state.mermaid);
  } catch (error) {
    processed.error = error as Error;
    console.error(error);
    if (error && typeof error === 'object' && 'hash' in error) {
      try {
        let errorString = processed.error.toString();
        const errorLineText = extractErrorLineText(errorString);
        const realLineNumber = findMostRelevantLineNumber(errorLineText, state.code);

        let first_line: number, last_line: number, first_column: number, last_column: number;
        try {
          ({ first_line, last_line, first_column, last_column } = (error.hash as ErrorHash).loc);
        } catch {
          const lineNo = findMostRelevantLineNumber(errorString, state.code);
          first_line = lineNo;
          last_line = lineNo + 1;
          first_column = 0;
          last_column = 0;
        }

        if (realLineNumber !== -1) {
          errorString = replaceLineNumberInErrorMessage(errorString, realLineNumber);
        }

        processed.error = new Error(errorString);
        const marker: MarkerData = {
          endColumn: last_column + (first_column === last_column ? 0 : 5),
          endLineNumber: last_line + (realLineNumber - first_line),
          message: errorString || 'Syntax error',
          severity: 8, // Error
          startColumn: first_column,
          startLineNumber: realLineNumber
        };
        processed.errorMarkers = [marker];
      } catch (error) {
        console.error('Error without line helper', error);
      }
    }
  }
  return processed;
};

// Replaces the old URL-hash store subscription; assigned by initURLSubscription.
let updateHash: ((serialized: string) => void) | undefined;

// Snapshot the input state and asynchronously re-validate it, publishing the
// result to `validatedState` (and the URL hash, once initURLSubscription has
// run). update() bumps processingVersion on every mutation, so a result whose
// input changed while the parse was running is dropped: publishing it would
// make the editors overwrite newer keystrokes, and the update that changed the
// input has already queued its own validation.
const validate = (): void => {
  const snapshot = $state.snapshot(input) as State;
  const version = processingVersion;
  const start = Date.now();
  void processState(snapshot).then((processed) => {
    lastParseMs = Date.now() - start;
    if (version !== processingVersion) {
      return;
    }
    if (processed.diagramType) {
      if (lastDiagramType === 'zenuml' && processed.diagramType !== lastDiagramType) {
        // Temp Hack to refresh page after displaying ZenUML.
        setTimeout(() => window.location.reload(), 500);
      }
      lastDiagramType = processed.diagramType;
    }
    validatedCurrent = processed;
    validatedVersion = version;
    updateHash?.(processed.serialized);
    syncManagedTheme(processed.diagramType);
  });
};

// Validation drives the parse, the render and the error markers. Small
// diagrams finish a whole cycle well within a frame, so keystrokes validate
// at once and the preview keeps up with typing. Once a cycle takes longer
// than SLOW_CYCLE_MS, keystrokes wait for a pause instead of paying for a
// parse and a render each; the next fast cycle switches back.
const SLOW_CYCLE_MS = 100;
const VALIDATION_DEBOUNCE_MS = 300;
let lastParseMs = 0;
let lastRenderMs = 0;
const isSlowCycle = (): boolean => lastParseMs + lastRenderMs > SLOW_CYCLE_MS;

// Reported by the view after each render so the cycle covers parse + render.
export const reportRenderTime = (ms: number): void => {
  lastRenderMs = ms;
};

const validateDebounced = debounce(validate, VALIDATION_DEBOUNCE_MS);

export interface UpdateOptions {
  /**
   * Apply and persist the change at once, and let validation wait for a
   * pause in typing while the last validate-and-render cycle was slow.
   * Meant for keystroke-driven updates from the editors; everything else
   * validates immediately.
   */
  debounce?: boolean;
}

// The single mutation gateway: every update function funnels its writes
// through here. The mutator runs untracked so effects that call an update
// function never subscribe to the input state it reads, and the trailing
// persist + re-validate cannot be forgotten by a new update function. An
// immediate update snapshots the whole input state, which makes any pending
// debounced validation redundant, so it is cancelled.
const update = (mutate: (state: State) => void, options: UpdateOptions = {}): void => {
  untrack(() => {
    mutate(input);
    processingVersion++;
    if (shouldPersistInputState()) {
      writeJSON(CODE_STORE_KEY, $state.snapshot(input));
    }
    if (options.debounce && isSlowCycle()) {
      validateDebounced();
    } else {
      validateDebounced.cancel();
      validate();
    }
  });
};

// All internal reads should be done via validatedState, but it should not be
// persisted/shared externally.
export const validatedState = {
  get current(): ValidatedState {
    return validatedCurrent;
  },
  get version(): number {
    return validatedVersion;
  }
};

const urlsCurrent = $derived.by(() => {
  const { code, serialized } = validatedCurrent;
  const { krokiRendererUrl, rendererUrl } = env;
  const png = rendererUrl ? `${rendererUrl}/img/${serialized}?type=png` : '';
  return {
    kroki: krokiRendererUrl ? `${krokiRendererUrl}/mermaid/svg/${pakoSerde.serialize(code)}` : '',
    mdCode: png ? `[![](${png})](${window.location.href})` : '',
    mermaidChart: ({
      medium,
      campaign
    }: {
      medium:
        | 'ai_edit'
        | 'ai_repair'
        | 'main_menu'
        | 'save_diagram'
        | 'vibe_diagramming'
        | 'visual_edit'
        | 'voice_edit';
      campaign?: string;
    }) => {
      const utmSource = getUTMSource();
      const params = new URLSearchParams({
        utm_source: utmSource,
        utm_medium: medium,
        ...(campaign ? { utm_campaign: campaign } : {})
      }).toString();
      return {
        save: `${MCBaseURL}/app/plugin/save?state=${serialized}&${params}`,
        playground: `${MCBaseURL}/play?${params}#${serialized}`,
        plugins: `${MCBaseURL}/plugins?${params}`,
        home: `${MCBaseURL}/?${params}`
      };
    },
    new: `${resolve('edit')}#${serializeState(defaultState)}`,
    png,
    svg: rendererUrl ? `${rendererUrl}/svg/${serialized}` : '',
    view: `${resolve('view')}#${serialized}`
  };
});

export const urls = {
  get current() {
    return urlsCurrent;
  }
};

export const updateCodeStore = (newState: Partial<State>): void => {
  update((state) => {
    Object.assign(state, newState);
  });
};

export const updateCode = (
  code: string,
  { resetPanZoom = false, ...options }: { resetPanZoom?: boolean } & UpdateOptions = {}
): void => {
  update((state) => {
    if (resetPanZoom) {
      state.pan = undefined;
      state.zoom = undefined;
    }
    state.code = code;
  }, options);
};

export const updateConfig = (config: string, options?: UpdateOptions): void => {
  update((state) => {
    state.mermaid = config;
  }, options);
};

let siteDark = false;

// The editor manages the diagram theme unless the user picked one of their
// own. A missing theme, mermaid's global default, a config section's default
// or any of their dark variants (see isManagedTheme) is replaced by the
// current diagram type's default, or its dark counterpart while the site is
// dark. Runs after every validation, since the diagram type may have changed,
// and whenever the site mode changes. Converges after one update: the next
// validation finds the theme already in place. Reads are untracked so an
// effect calling toggleDarkTheme does not subscribe to the input state.
const syncManagedTheme = (diagramType: string | undefined): void => {
  if (!diagramType) {
    return;
  }
  untrack(() => {
    let config: MermaidConfig;
    try {
      config = JSON.parse(input.mermaid) as MermaidConfig;
    } catch {
      return;
    }
    if (!isManagedTheme(config.theme)) {
      return;
    }
    const defaultTheme = getDefaultTheme(diagramType);
    const theme = siteDark ? darkVariantOf(defaultTheme) : defaultTheme;
    if (config.theme === theme) {
      return;
    }
    update((state) => {
      state.mermaid = formatJSON({ ...config, theme });
    });
  });
};

export const toggleDarkTheme = (dark: boolean): void => {
  siteDark = dark;
  syncManagedTheme(untrack(() => validatedCurrent.diagramType));
};

const isOnlyDefaultTheme = (config: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(config);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      Object.keys(parsed).length === 1 &&
      (parsed as MermaidConfig).theme === 'default'
    );
  } catch {
    return false;
  }
};

// One-time migration (registered in migrations.svelte.ts): before mermaid 12
// every install was seeded with `{ "theme": "default" }`. A config that still
// only pins that value is cleared so mermaid's own defaults apply. Any other
// config is the user's and is left alone. Goes through updateConfig because
// the input state was already read from localStorage when this runs.
export const clearDefaultThemeConfig = (): void => {
  if (isOnlyDefaultTheme(inputState.mermaid)) {
    updateConfig(formatJSON({}));
  }
};

// Replaces the whole input state (e.g. when restoring a history entry),
// dropping keys the next state does not define.
export const replaceInputState = (next: State): void => {
  update((state) => {
    for (const key of Object.keys(state)) {
      if (!(key in next)) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- full-replace semantics
        delete (state as unknown as Record<string, unknown>)[key];
      }
    }
    Object.assign(state, next);
  });
};

export const initURLSubscription = (): void => {
  updateHash = debounce((serialized: string) => {
    history.replaceState(undefined, '', `#${serialized}`);
  }, 250);
  updateHash(validatedCurrent.serialized);
};

export const verifyState = (): void => {
  update((state) => {
    if (!state.panZoom) {
      state.panZoom = true;
    }
  });
};
