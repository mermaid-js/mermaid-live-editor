import { C, defaultState } from '#lib/constants.js';
import type { State, ValidatedState } from '#lib/types.js';
import { resolve } from '$app/paths';
import { debounce, type DebouncedFunc } from 'lodash-es';
import type { MermaidConfig } from 'mermaid';
import { untrack } from 'svelte';
import { env, MCBaseURL } from './env';
import { darkVariantOf, defaultTheme, isManagedTheme, parse } from './mermaid';
import { readJSON, writeJSON } from './persist.svelte';
import { formatJSON, pakoSerde, serializeState } from './serde';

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
  serialized
});

const initialState = $state.snapshot(input) as State;
// Only ever replaced wholesale, so raw (shallow) reactivity is enough.
let validatedCurrent = $state.raw<ValidatedState>(
  validatedStateOf(initialState, serializeState(initialState))
);

let processingVersion = 0;
let validatedVersion = $state(0);
let settledRenderVersion = -1;
let activeRenders = 0;
let renderStartedAt: number | undefined;
let renderWaiters: { resolve: () => void; target: number }[] = [];

export const markRenderStarted = (): void => {
  if (activeRenders === 0) {
    renderStartedAt = Date.now();
  }
  activeRenders++;
};

export const markRenderEnded = (): void => {
  activeRenders = Math.max(0, activeRenders - 1);
  if (activeRenders === 0) {
    renderStartedAt = undefined;
    if (pendingAfterRender) {
      pendingAfterRender = false;
      const remainingMs = getValidationDelayMs() - (Date.now() - lastKeystrokeAt);
      if (remainingMs > 0) {
        scheduleDebouncedValidation(remainingMs);
      } else {
        validate();
      }
    }
  }
};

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

const parseConfig = (raw: string): { config?: MermaidConfig; error?: unknown } => {
  try {
    return { config: JSON.parse(raw) as MermaidConfig };
  } catch (error) {
    return { error };
  }
};

interface CachedParse {
  code: string;
  diagramType?: string;
  error?: Error;
  mermaid: string;
}

let lastParsed: CachedParse | undefined;

const processState = async (
  state: State
): Promise<{ parsed: boolean; processed: ValidatedState }> => {
  const processed = validatedStateOf(state, '');
  // No changes should be done to fields part of `state`.
  try {
    processed.serialized = serializeState(state);
    if (lastParsed && lastParsed.code === state.code && lastParsed.mermaid === state.mermaid) {
      processed.diagramType = lastParsed.diagramType;
      processed.error = lastParsed.error;
      return { parsed: false, processed };
    }
    const { config, error } = parseConfig(state.mermaid);
    const { diagramType } = await parse(state.code, config);
    processed.diagramType = diagramType;
    if (error !== undefined) {
      throw error;
    }
  } catch (error) {
    processed.error = error as Error;
    console.error(error);
  }
  return { parsed: true, processed };
};

// Replaces the old URL-hash store subscription; assigned by initURLSubscription.
let updateHash: DebouncedFunc<(serialized: string) => void> | undefined;

// Snapshot the input state and asynchronously re-validate it, publishing the
// result to `validatedState` (and the URL hash, once initURLSubscription has
// run). update() bumps processingVersion on every mutation, so a result whose
// input changed while the parse was running is dropped: publishing it would
// make the editors overwrite newer keystrokes, and the update that changed the
// input has already queued its own validation.
const validate = (): void => {
  const snapshot = $state.snapshot(input) as State;
  const version = processingVersion;
  if (
    lastParsed &&
    (lastParsed.code !== snapshot.code || lastParsed.mermaid !== snapshot.mermaid)
  ) {
    lastParsed = undefined;
  }
  const start = Date.now();
  void processState(snapshot).then(({ parsed, processed }) => {
    if (parsed) {
      lastParseMs = Date.now() - start;
    }
    if (version !== processingVersion) {
      return;
    }
    if (parsed) {
      lastParsed = {
        code: processed.code,
        diagramType: processed.diagramType,
        error: processed.error,
        mermaid: processed.mermaid
      };
    }
    if (
      input.pan?.x !== processed.pan?.x ||
      input.pan?.y !== processed.pan?.y ||
      input.zoom !== processed.zoom
    ) {
      const latestPan = $state.snapshot(input.pan);
      processed.pan = latestPan;
      processed.zoom = input.zoom;
      processed.serialized = serializeState({
        ...snapshot,
        pan: latestPan,
        zoom: input.zoom
      });
    }
    validatedCurrent = processed;
    validatedVersion = version;
    updateHash?.(processed.serialized);
    if (parsed) {
      syncManagedTheme(processed.diagramType);
    }
  });
};

// Validation drives the parse, the render and the error markers. Small
// diagrams finish a whole cycle well within a frame, so keystrokes validate
// at once and the preview keeps up with typing. Once a cycle takes longer
// than SLOW_CYCLE_MS (or while a render is actively in flight), keystrokes
// wait for a typing pause scaled to the cycle cost (300ms..1500ms) instead of
// blocking the editor; the next fast cycle switches back to instant updates.
const SLOW_CYCLE_MS = 100;
const MIN_DEBOUNCE_MS = 300;
const MAX_DEBOUNCE_MS = 1500;
const DEBOUNCE_SCALE = 3;
let lastParseMs = 0;
let lastRenderMs = 0;
let lastKeystrokeAt = 0;
let validationTimer: ReturnType<typeof setTimeout> | undefined;
let pendingAfterRender = false;

const getValidationDelayMs = (): number => {
  const inFlightMs = renderStartedAt === undefined ? 0 : Date.now() - renderStartedAt;
  const cycleMs = Math.max(lastParseMs + lastRenderMs, inFlightMs);
  if (activeRenders === 0 && cycleMs <= SLOW_CYCLE_MS) {
    return 0;
  }
  return Math.min(MAX_DEBOUNCE_MS, Math.max(MIN_DEBOUNCE_MS, Math.round(cycleMs * DEBOUNCE_SCALE)));
};

// Reported by the view after each render so the cycle covers parse + render.
export const reportRenderTime = (ms: number): void => {
  lastRenderMs = ms;
};

const cancelDebouncedValidation = (): void => {
  if (validationTimer !== undefined) {
    clearTimeout(validationTimer);
    validationTimer = undefined;
  }
  pendingAfterRender = false;
};

const scheduleDebouncedValidation = (delayMs: number): void => {
  cancelDebouncedValidation();
  validationTimer = setTimeout(() => {
    validationTimer = undefined;
    if (activeRenders > 0) {
      // A slow render is still occupying the canvas; defer until it finishes
      // rather than queueing another heavy render behind it.
      pendingAfterRender = true;
      return;
    }
    validate();
  }, delayMs);
};

export interface UpdateOptions {
  /**
   * Apply and persist the change at once, and let validation wait for a
   * pause in typing while the last validate-and-render cycle was slow.
   * Meant for keystroke-driven updates from the editors; everything else
   * validates immediately.
   */
  debounce?: boolean;
}

const PAN_ZOOM_PERSIST_DEBOUNCE_MS = 250;

const persistPanZoom = (): void => {
  untrack(() => {
    const snapshot = $state.snapshot(input) as State;
    if (shouldPersistInputState()) {
      writeJSON(CODE_STORE_KEY, snapshot);
    }
    // Only publish the updated viewport if no newer code/config/render edit is
    // still waiting to validate; otherwise that validation will publish
    // everything together (including this pan/zoom).
    if (
      validatedVersion !== processingVersion ||
      snapshot.code !== validatedCurrent.code ||
      snapshot.mermaid !== validatedCurrent.mermaid ||
      snapshot.rough !== validatedCurrent.rough ||
      snapshot.panZoom !== validatedCurrent.panZoom ||
      snapshot.grid !== validatedCurrent.grid ||
      (snapshot.editorMode ?? 'code') !== validatedCurrent.editorMode
    ) {
      return;
    }
    const serialized = serializeState(snapshot);
    validatedCurrent = {
      ...validatedCurrent,
      pan: snapshot.pan,
      serialized,
      zoom: snapshot.zoom
    };
    updateHash?.(serialized);
  });
};

const persistPanZoomDebounced = debounce(persistPanZoom, PAN_ZOOM_PERSIST_DEBOUNCE_MS);

// The single mutation gateway: every update function funnels its writes
// through here. The mutator runs untracked so effects that call an update
// function never subscribe to the input state it reads, and the trailing
// persist + re-validate cannot be forgotten by a new update function. An
// immediate update snapshots the whole input state, which makes any pending
// debounced validation redundant, so it is cancelled.
const update = (mutate: (state: State) => void, options: UpdateOptions = {}): void => {
  untrack(() => {
    persistPanZoomDebounced.cancel();
    mutate(input);
    processingVersion++;
    if (shouldPersistInputState()) {
      writeJSON(CODE_STORE_KEY, $state.snapshot(input));
    }
    const delayMs = options.debounce ? getValidationDelayMs() : 0;
    if (delayMs > 0) {
      lastKeystrokeAt = Date.now();
      scheduleDebouncedValidation(delayMs);
    } else {
      cancelDebouncedValidation();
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

const defaultNewUrl = `${resolve('edit')}#${serializeState(defaultState)}`;
let cachedKrokiCode: string | undefined;
let cachedKrokiBaseUrl: string | undefined;
let cachedKrokiUrl = '';

const getKrokiUrl = (code: string, krokiRendererUrl: string): string => {
  if (!krokiRendererUrl) {
    return '';
  }
  if (code !== cachedKrokiCode || krokiRendererUrl !== cachedKrokiBaseUrl) {
    cachedKrokiCode = code;
    cachedKrokiBaseUrl = krokiRendererUrl;
    cachedKrokiUrl = `${krokiRendererUrl}/mermaid/svg/${pakoSerde.serialize(code)}`;
  }
  return cachedKrokiUrl;
};

const urlsCurrent = $derived.by(() => {
  const { code, serialized } = validatedCurrent;
  const { krokiRendererUrl, rendererUrl } = env;
  const png = rendererUrl ? `${rendererUrl}/img/${serialized}?type=png` : '';
  return {
    kroki: getKrokiUrl(code, krokiRendererUrl),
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
      const params = new URLSearchParams({
        utm_source: C.utmSource,
        utm_medium: medium,
        ...(campaign ? { utm_campaign: campaign } : {})
      }).toString();
      return {
        save: `${MCBaseURL}/app/plugin/save?state=${serialized}&${params}`,
        plugins: `${MCBaseURL}/plugins?${params}`,
        home: `${MCBaseURL}/?${params}`
      };
    },
    new: defaultNewUrl,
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

/**
 * Records pan/zoom changes immediately in memory while debouncing localStorage
 * persistence and URL serialization so interactive gestures never block frames
 * on pako compression or Mermaid re-parsing.
 */
export const updatePanZoom = (pan: NonNullable<State['pan']>, zoom: number): void => {
  untrack(() => {
    input.pan = pan;
    input.zoom = zoom;
    persistPanZoomDebounced();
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
// own. A missing theme, mermaid's default or its dark variant (see
// isManagedTheme) is kept in step with the site mode. Runs after validation
// once a diagram type is detected and whenever the site mode changes.
// Converges after one update: the next validation finds the theme already in
// place. Reads are untracked so an effect calling toggleDarkTheme does not
// subscribe to the input state.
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
    const theme = siteDark ? darkVariantOf(defaultTheme) : defaultTheme;
    if (config.theme === theme) {
      return;
    }
    update((state) => {
      state.mermaid = formatJSON({ ...config, theme });
    });
    // Any pending waitForRender() caller (e.g. PNG export right after switching
    // diagram types) should wait for the newly themed diagram to finish rendering.
    for (const waiter of renderWaiters) {
      if (waiter.target < processingVersion) {
        waiter.target = processingVersion;
      }
    }
  });
};

export const toggleDarkTheme = (dark: boolean): void => {
  siteDark = dark;
  syncManagedTheme(untrack(() => validatedCurrent.diagramType));
};

const legacyDefaultThemes = new Set(['default']);
const legacyReduxThemes = new Set(['redux-color', 'redux-dark-color']);

const isOnlyTheme = (config: string, themes: ReadonlySet<string>): boolean => {
  try {
    const parsed: unknown = JSON.parse(config);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      Object.keys(parsed).length === 1 &&
      typeof (parsed as MermaidConfig).theme === 'string' &&
      themes.has((parsed as MermaidConfig).theme as string)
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
  if (isOnlyTheme(inputState.mermaid, legacyDefaultThemes)) {
    updateConfig(formatJSON({}));
  }
};

// One-time migration for mermaid 13: in v12 the editor managed flowcharts and
// nine other diagram types onto `redux-color` / `redux-dark-color`. Clearing a
// stored config that only holds those values moves existing installs onto v13's
// global default while still letting users explicitly choose `redux-color`.
export const clearReduxThemeConfig = (): void => {
  if (isOnlyTheme(inputState.mermaid, legacyReduxThemes)) {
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

let pagehideRegistered = false;

export const initURLSubscription = (): void => {
  updateHash = debounce((serialized: string) => {
    history.replaceState(undefined, '', `#${serialized}`);
  }, 250);
  // While the incoming diagram is parsing, validatedCurrent still holds the
  // previous diagram. validate() will publish the new hash when it finishes.
  if (validatedVersion === processingVersion) {
    updateHash(validatedCurrent.serialized);
  }
  if (!pagehideRegistered) {
    pagehideRegistered = true;
    window.addEventListener('pagehide', () => {
      persistPanZoomDebounced.flush();
      updateHash?.flush();
    });
  }
};

export const verifyState = (): void => {
  update((state) => {
    if (!state.panZoom) {
      state.panZoom = true;
    }
  });
};
