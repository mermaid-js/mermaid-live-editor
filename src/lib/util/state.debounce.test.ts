import type { State } from '#lib/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from './mermaid';
import {
  initURLSubscription,
  inputState,
  markRenderEnded,
  markRenderStarted,
  reportRenderTime,
  updateCode,
  updateCodeStore,
  updateConfig,
  updatePanZoom,
  validatedState
} from './state.svelte';

// Validation is the expensive step (mermaid.parse plus the render it
// triggers); faking it lets these tests observe *when* it runs. An empty
// diagram type keeps the managed-theme sync out of the way.
vi.mock('./mermaid', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./mermaid')>();
  return { ...actual, parse: vi.fn() };
});

const parseMock = vi.mocked(parse);
const parsed = { diagramType: '' } as Awaited<ReturnType<typeof parse>>;
const readStoredState = (): State =>
  JSON.parse(window.localStorage.getItem('codeStore') ?? '{}') as State;

/** Makes the next parse take `ms` of (fake) time. */
const slowParseOnce = (ms: number) =>
  parseMock.mockImplementationOnce(
    () => new Promise((resolve) => setTimeout(() => resolve(parsed), ms))
  );

beforeEach(() => {
  vi.useFakeTimers();
  parseMock.mockReset();
  parseMock.mockResolvedValue(parsed);
  updateCode('graph TD\n  Baseline');
  updateConfig('{}');
  reportRenderTime(0);
  parseMock.mockClear();
});

afterEach(() => {
  markRenderEnded();
  vi.useRealTimers();
});

describe('keystroke updates while the last validate-and-render cycle was fast', () => {
  it('validate immediately', () => {
    reportRenderTime(50);

    updateCode('graph TD\n  A --> B', { debounce: true });

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  A --> B', {});
  });

  it('treat exactly 100ms as still fast', () => {
    reportRenderTime(100);

    updateCode('graph TD\n  A --> B', { debounce: true });

    expect(parseMock).toHaveBeenCalledTimes(1);
  });

  it('count the parse time towards the cycle, not just the render', async () => {
    slowParseOnce(60);
    updateCode('graph TD\n  Warm-up');
    await vi.advanceTimersByTimeAsync(60);
    reportRenderTime(60);
    parseMock.mockClear();

    updateCode('graph TD\n  A --> B', { debounce: true });

    expect(parseMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(360);
    expect(parseMock).toHaveBeenCalledTimes(1);
  });
});

describe('keystroke updates once the last validate-and-render cycle was slow', () => {
  beforeEach(() => {
    // 200ms cycle → 600ms adaptive debounce (3× cycle, clamped to [300, 1500]).
    reportRenderTime(200);
  });

  it('apply and persist the code at once but defer validation', async () => {
    updateCode('graph TD\n  A --> B', { debounce: true });

    expect(inputState.code).toBe('graph TD\n  A --> B');
    expect(readStoredState().code).toBe('graph TD\n  A --> B');
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(600);

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  A --> B', {});
    expect(validatedState.current.code).toBe('graph TD\n  A --> B');
  });

  it('collapse a burst into one validation of the last value', async () => {
    updateCode('graph TD\n  A', { debounce: true });
    await vi.advanceTimersByTimeAsync(200);
    updateCode('graph TD\n  A -', { debounce: true });
    await vi.advanceTimersByTimeAsync(200);
    updateCode('graph TD\n  A --> B', { debounce: true });
    await vi.advanceTimersByTimeAsync(599);

    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  A --> B', {});
  });

  it('scales debounce up to 1500ms for huge diagrams so typing stays responsive', async () => {
    reportRenderTime(1200);

    updateCode('graph TD\n  Huge', { debounce: true });
    await vi.advanceTimersByTimeAsync(1499);
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  Huge', {});
  });

  it('are dropped when an immediate update validates first', async () => {
    updateCode('graph TD\n  Typed', { debounce: true });
    updateCodeStore({ rough: true });

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  Typed', {});

    await vi.advanceTimersByTimeAsync(600);

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(validatedState.current.code).toBe('graph TD\n  Typed');
    expect(validatedState.current.rough).toBe(true);
  });

  it('defer config changes the same way', async () => {
    updateConfig('{"theme":"forest"}', { debounce: true });

    expect(inputState.mermaid).toBe('{"theme":"forest"}');
    expect(readStoredState().mermaid).toBe('{"theme":"forest"}');
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(600);

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(validatedState.current.mermaid).toBe('{"theme":"forest"}');
  });

  it('validate immediately again once a cycle turns out fast', async () => {
    updateCode('graph TD\n  Slow', { debounce: true });
    await vi.advanceTimersByTimeAsync(600);
    expect(parseMock).toHaveBeenCalledTimes(1);
    reportRenderTime(20);

    updateCode('graph TD\n  Fast', { debounce: true });

    expect(parseMock).toHaveBeenCalledTimes(2);
    expect(parseMock).toHaveBeenLastCalledWith('graph TD\n  Fast', {});
  });

  it('drop a validation that finishes after the code changed again', async () => {
    // A stale publish would make the editors overwrite what the user has
    // typed since; the pending debounced validation covers the newer code.
    slowParseOnce(200);
    updateCode('graph TD\n  Slow', { debounce: true });
    await vi.advanceTimersByTimeAsync(600);
    updateCode('graph TD\n  Slow --> More', { debounce: true });
    await vi.advanceTimersByTimeAsync(400);

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(validatedState.current.code).toBe('graph TD\n  Baseline');

    await vi.advanceTimersByTimeAsync(200);

    expect(parseMock).toHaveBeenCalledTimes(2);
    expect(validatedState.current.code).toBe('graph TD\n  Slow --> More');
  });
});

describe('keystroke updates while a render is actively in flight', () => {
  it('defer validation while rendering even before a slow render finishes', async () => {
    reportRenderTime(20);
    markRenderStarted();

    // Even though lastRenderMs was 20ms, an active render forces debouncing.
    updateCode('graph TD\n  WhileRendering', { debounce: true });
    expect(parseMock).not.toHaveBeenCalled();

    // Timer expires at 300ms while render is still running: must keep waiting.
    await vi.advanceTimersByTimeAsync(400);
    expect(parseMock).not.toHaveBeenCalled();

    // Render finishes after 900ms (adaptive delay now 1500ms); wait remaining 600ms.
    await vi.advanceTimersByTimeAsync(500);
    reportRenderTime(900);
    markRenderEnded();
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(599);
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  WhileRendering', {});
  });

  it('validates immediately after a very long render finishes if user already paused long enough', async () => {
    reportRenderTime(20);
    markRenderStarted();

    updateCode('graph TD\n  PausedDuringRender', { debounce: true });
    await vi.advanceTimersByTimeAsync(2000);
    expect(parseMock).not.toHaveBeenCalled();

    // 2000ms have already elapsed since the last keystroke (> 1500ms cap).
    reportRenderTime(2000);
    markRenderEnded();

    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(parseMock).toHaveBeenCalledWith('graph TD\n  PausedDuringRender', {});
  });
});

describe('URL initialization', () => {
  it('preserves the incoming hash until the loaded diagram finishes validating', async () => {
    window.history.replaceState(null, '', '#incoming');
    slowParseOnce(500);
    updateCode('graph TD\n  Incoming');
    initURLSubscription();

    await vi.advanceTimersByTimeAsync(300);
    expect(window.location.hash).toBe('#incoming');

    await vi.advanceTimersByTimeAsync(500);
    expect(validatedState.current.code).toBe('graph TD\n  Incoming');
    expect(window.location.hash).toBe(`#${validatedState.current.serialized}`);
  });
});

describe('pan and zoom updates', () => {
  it('debounces localStorage persistence and skips re-parsing Mermaid', async () => {
    await vi.advanceTimersByTimeAsync(0);
    parseMock.mockClear();
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    updatePanZoom({ x: 10, y: 20 }, 1.2);
    updatePanZoom({ x: 30, y: 40 }, 1.5);
    updatePanZoom({ x: 50, y: 60 }, 2);

    expect(inputState.pan).toEqual({ x: 50, y: 60 });
    expect(inputState.zoom).toBe(2);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(parseMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(250);

    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(readStoredState().pan).toEqual({ x: 50, y: 60 });
    expect(readStoredState().zoom).toBe(2);
    expect(validatedState.current.pan).toEqual({ x: 50, y: 60 });
    expect(validatedState.current.zoom).toBe(2);
    expect(parseMock).not.toHaveBeenCalled();

    setItemSpy.mockRestore();
  });

  it('cancels pending pan/zoom persistence when resetPanZoom clears the viewport', async () => {
    await vi.advanceTimersByTimeAsync(0);
    updatePanZoom({ x: 100, y: 200 }, 3);

    updateCode('graph LR\n  Fresh --> Diagram', { resetPanZoom: true });
    await vi.advanceTimersByTimeAsync(300);

    expect(inputState.pan).toBeUndefined();
    expect(inputState.zoom).toBeUndefined();
    expect(readStoredState().pan).toBeUndefined();
    expect(validatedState.current.pan).toBeUndefined();
  });

  it('does not publish unvalidated code when pan/zoom settles during a slow typing debounce', async () => {
    await vi.advanceTimersByTimeAsync(0);
    reportRenderTime(200);
    parseMock.mockClear();

    updateCode('graph TD\n  TypedDuringPan', { debounce: true });
    updatePanZoom({ x: 15, y: 25 }, 1.8);

    await vi.advanceTimersByTimeAsync(250);
    expect(validatedState.current.code).toBe('graph TD\n  Baseline');
    expect(readStoredState().pan).toEqual({ x: 15, y: 25 });

    // A 200ms cycle debounces typing by 600ms; 350ms of it remain.
    await vi.advanceTimersByTimeAsync(350);
    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(validatedState.current.code).toBe('graph TD\n  TypedDuringPan');
    expect(validatedState.current.pan).toEqual({ x: 15, y: 25 });
    expect(validatedState.current.zoom).toBe(1.8);
  });

  it('reuses cached parse results for non-code updates without resetting parse timing', async () => {
    slowParseOnce(120);
    updateCode('graph TD\n  HugeDiagram');
    await vi.advanceTimersByTimeAsync(120);
    parseMock.mockClear();

    updateCodeStore({ grid: false });
    await vi.advanceTimersByTimeAsync(0);

    expect(parseMock).not.toHaveBeenCalled();
    expect(validatedState.current.grid).toBe(false);

    // lastParseMs (120ms) was preserved, so the next keystroke still debounces.
    updateCode('graph TD\n  HugeDiagram --> Next', { debounce: true });
    expect(parseMock).not.toHaveBeenCalled();
    // 120ms cycle → 360ms debounce.
    await vi.advanceTimersByTimeAsync(360);
    expect(parseMock).toHaveBeenCalledTimes(1);
  });
});
