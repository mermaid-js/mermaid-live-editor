import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from './mermaid';
import { deserializeState } from './serde';
import {
  getShareUrl,
  initURLSubscription,
  setUrlSync,
  updateCode,
  updateConfig,
  urlSync,
  validatedState
} from './state.svelte';

// Validation is faked so these tests control when the validated state (and
// with it the URL hash) changes. An empty diagram type keeps the
// managed-theme sync out of the way.
vi.mock('./mermaid', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./mermaid')>();
  return { ...actual, parse: vi.fn() };
});

const parsed = { diagramType: '' } as Awaited<ReturnType<typeof parse>>;

const codeInHash = (): string | undefined => {
  const hash = window.location.hash.replace(/^#/, '');
  return hash ? deserializeState(hash).code : undefined;
};

const edit = async (code: string): Promise<void> => {
  updateCode(code);
  await vi.runAllTimersAsync();
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.mocked(parse).mockResolvedValue(parsed);
  window.history.replaceState(undefined, '', '/edit');
  setUrlSync(true);
  updateConfig('{}');
  await edit('graph TD\n  Baseline');
  initURLSubscription();
  await vi.runAllTimersAsync();
});

afterEach(() => {
  setUrlSync(true);
  vi.useRealTimers();
});

describe('URL syncing (#2066)', () => {
  it('is on by default and mirrors the diagram into the hash', async () => {
    expect(urlSync.enabled).toBe(true);
    await edit('graph TD\n  Synced');
    expect(codeInHash()).toBe('graph TD\n  Synced');
  });

  it('clears the hash when turned off and keeps it clear while editing', async () => {
    setUrlSync(false);
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/edit');

    await edit('graph TD\n  Private');
    expect(window.location.hash).toBe('');
    expect(validatedState.current.code).toBe('graph TD\n  Private');
  });

  it('drops a hash update that was queued before syncing was turned off', async () => {
    updateCode('graph TD\n  Queued');
    setUrlSync(false);
    await vi.runAllTimersAsync();
    expect(window.location.hash).toBe('');
  });

  it('keeps the query string when it clears the hash', () => {
    window.history.replaceState(undefined, '', '/edit?utm_source=test#pako:abc');
    setUrlSync(false);
    expect(window.location.search).toBe('?utm_source=test');
    expect(window.location.hash).toBe('');
  });

  it('writes the current diagram back to the hash when turned on again', async () => {
    setUrlSync(false);
    await edit('graph TD\n  Back');
    setUrlSync(true);
    await vi.runAllTimersAsync();
    expect(codeInHash()).toBe('graph TD\n  Back');
  });

  it('remembers the choice in localStorage', () => {
    setUrlSync(false);
    expect(window.localStorage.getItem('urlSync')).toBe('false');
    setUrlSync(true);
    expect(window.localStorage.getItem('urlSync')).toBe('true');
  });

  it('leaves the hash clear on start-up while syncing is off', async () => {
    setUrlSync(false);
    window.history.replaceState(undefined, '', '/edit#pako:abc');
    initURLSubscription();
    await vi.runAllTimersAsync();
    expect(window.location.hash).toBe('');
  });
});

describe('getShareUrl', () => {
  it('carries the whole diagram while syncing is off', async () => {
    setUrlSync(false);
    await edit('graph TD\n  Shared');
    const url = new URL(getShareUrl());
    expect(url.pathname).toBe('/edit');
    expect(deserializeState(url.hash.slice(1)).code).toBe('graph TD\n  Shared');
  });

  it('matches the address bar while syncing is on', async () => {
    await edit('graph TD\n  Same');
    expect(getShareUrl()).toBe(window.location.href);
  });
});
