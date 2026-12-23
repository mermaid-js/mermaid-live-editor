import { renderAndPlaceDiagram } from '#lib/util/renderView.js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DiagramCanvas from './DiagramCanvas.svelte';

vi.mock('#lib/util/renderView.js', () => ({
  renderAndPlaceDiagram: vi.fn()
}));

const renderMock = vi.mocked(renderAndPlaceDiagram);

describe('DiagramCanvas', () => {
  let target: HTMLDivElement;

  beforeEach(() => {
    Object.defineProperty(document, 'fonts', { configurable: true, value: [] });
    target = document.createElement('div');
    document.body.append(target);
    renderMock.mockReset();
  });

  afterEach(() => {
    target.remove();
  });

  it('re-renders when reverting to previously working code after a partial render failure', async () => {
    renderMock
      .mockImplementationOnce(({ container }) => {
        container.innerHTML = '<svg data-diagram="good"></svg>';
        return Promise.resolve({ diagramType: 'flowchart' });
      })
      .mockImplementationOnce(({ container }) => {
        container.innerHTML = '<svg data-diagram="broken"></svg>';
        return Promise.reject(new Error('svg2roughjs failed partway through'));
      })
      .mockImplementationOnce(({ container }) => {
        container.innerHTML = '<svg data-diagram="good-restored"></svg>';
        return Promise.resolve({ diagramType: 'flowchart' });
      });

    const onError = vi.fn();
    const onSkipped = vi.fn();
    const props = $state({
      code: 'graph TD\n  A --> B',
      config: '{}',
      onError,
      onSkipped,
      rough: true,
      triggerKey: 1
    });

    const instance = mount(DiagramCanvas, { props, target });
    try {
      flushSync();
      await vi.waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));
      expect(target.querySelector('[data-diagram="good"]')).not.toBeNull();

      // Switch to code whose render mutates the DOM and then fails (e.g. rough mode).
      props.code = 'graph TD\n  Broken';
      props.triggerKey = 2;
      flushSync();
      await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
      expect(target.querySelector('[data-diagram="broken"]')).not.toBeNull();

      // Revert to the previously working code: must re-render instead of skipping.
      props.code = 'graph TD\n  A --> B';
      props.triggerKey = 3;
      flushSync();
      await vi.waitFor(() => expect(renderMock).toHaveBeenCalledTimes(3));
      expect(onSkipped).not.toHaveBeenCalled();
      expect(target.querySelector('[data-diagram="good-restored"]')).not.toBeNull();
    } finally {
      await unmount(instance);
    }
  });

  it('does not invoke onPlaced or onError for a superseded in-flight render', async () => {
    let resolveFirst!: (value: { diagramType: string }) => void;
    renderMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementationOnce(({ container }) => {
        container.innerHTML = '<svg data-diagram="second"></svg>';
        return Promise.resolve({ diagramType: 'class' });
      });

    const onPlaced = vi.fn();
    const onError = vi.fn();
    const props = $state({
      code: 'graph TD\n  First',
      config: '{}',
      onError,
      onPlaced,
      triggerKey: 1
    });

    const instance = mount(DiagramCanvas, { props, target });
    try {
      flushSync();
      await vi.waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));

      // Supersede render 1 while it is still in flight.
      props.code = 'classDiagram\n  A <|-- B';
      props.triggerKey = 2;
      flushSync();

      // Now finish render 1: its callbacks must be ignored and render 2 must run.
      resolveFirst({ diagramType: 'flowchart' });
      await vi.waitFor(() => expect(renderMock).toHaveBeenCalledTimes(2));
      await vi.waitFor(() => expect(onPlaced).toHaveBeenCalledTimes(1));

      expect(onPlaced).toHaveBeenCalledWith({ diagramType: 'class' }, expect.any(Number), 2);
      expect(onError).not.toHaveBeenCalled();
    } finally {
      await unmount(instance);
    }
  });

  it('ignores in-flight render completion and errors after unmount', async () => {
    let rejectInFlight!: (error: Error) => void;
    renderMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectInFlight = reject;
        })
    );

    const onError = vi.fn();
    const onSettled = vi.fn();
    const props = $state({
      code: 'graph TD\n  A --> B',
      config: '{}',
      onError,
      onSettled,
      triggerKey: 1
    });

    const instance = mount(DiagramCanvas, { props, target });
    flushSync();
    await vi.waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));

    await unmount(instance);
    rejectInFlight(new Error('unmounted'));
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
  });
});
