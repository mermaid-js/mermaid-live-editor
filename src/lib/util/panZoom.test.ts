import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface MockPanZoomOptions {
  onPan?: (pan: { x: number; y: number }) => void;
  onUpdatedCTM?: () => void;
  onZoom?: (zoom: number) => void;
}

const mockController = vi.hoisted(() => {
  let options: MockPanZoomOptions = {};
  let pan = { x: 0, y: 0 };
  let zoom = 1;

  const instance = {
    destroy: vi.fn(),
    disableDblClickZoom: vi.fn(),
    disablePan: vi.fn(),
    disableZoom: vi.fn(),
    enablePan: vi.fn(),
    enableZoom: vi.fn(),
    getPan: () => ({ ...pan }),
    getSizes: () => ({ height: 400, realZoom: zoom, width: 600 }),
    getZoom: () => zoom,
    pan: vi.fn((next: { x: number; y: number }) => {
      pan = { ...next };
      options.onPan?.(pan);
    }),
    reset: vi.fn(() => {
      pan = { x: 0, y: 0 };
      zoom = 1;
      options.onZoom?.(zoom);
      options.onPan?.(pan);
    }),
    resize: vi.fn(),
    zoom: vi.fn((next: number) => {
      zoom = next;
      options.onZoom?.(zoom);
    }),
    zoomIn: vi.fn(() => {
      zoom *= 1.1;
      options.onZoom?.(zoom);
      options.onPan?.(pan);
    }),
    zoomOut: vi.fn(() => {
      zoom /= 1.1;
      options.onZoom?.(zoom);
      options.onPan?.(pan);
    })
  };

  const panzoom = vi.fn((_el: SVGElement, opts: MockPanZoomOptions) => {
    options = opts;
    return instance;
  });

  return {
    flushFrame: () => options.onUpdatedCTM?.(),
    instance,
    panzoom,
    simulateWheelZoom: (nextZoom: number, nextPan: { x: number; y: number }) => {
      zoom = nextZoom;
      pan = { ...nextPan };
      options.onZoom?.(zoom);
      options.onPan?.(pan);
    }
  };
});

vi.mock('svg-pan-zoom', () => ({ default: mockController.panzoom }));

import { denormalizeViewportPan, normalizeViewport, PanZoomState } from './panZoom';

class MockResizeObserver {
  disconnect = vi.fn();
  observe = vi.fn();
  unobserve = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  mockController.panzoom.mockClear();
  mockController.instance.reset.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('normalized pan and zoom', () => {
  it('maps the same diagram-space center between differently sized panes', () => {
    const viewport = normalizeViewport({ x: -100, y: 50 }, 2, {
      height: 400,
      realZoom: 2,
      width: 600
    });

    expect(viewport).toEqual({ center: { x: 200, y: 75 }, zoom: 2 });
    expect(denormalizeViewportPan(viewport, { height: 800, realZoom: 4, width: 1200 })).toEqual({
      x: -200,
      y: 100
    });
  });
});

describe('PanZoomState notifications', () => {
  it('suppresses onPanZoomChange during updateElement while still notifying onViewportChange', () => {
    const state = new PanZoomState();
    const onPanZoomChange = vi.fn();
    const onViewportChange = vi.fn();
    state.onPanZoomChange = onPanZoomChange;
    state.onViewportChange = onViewportChange;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    state.updateElement(svg, { pan: { x: 10, y: 20 }, zoom: 2 });
    mockController.flushFrame();

    expect(onPanZoomChange).not.toHaveBeenCalled();
    expect(onViewportChange).toHaveBeenCalledTimes(1);
    expect(mockController.instance.reset).not.toHaveBeenCalled();
  });

  it('coalesces simultaneous onZoom and onPan callbacks into a single notification per frame', () => {
    const state = new PanZoomState();
    const onPanZoomChange = vi.fn();
    const onViewportChange = vi.fn();
    state.onPanZoomChange = onPanZoomChange;
    state.onViewportChange = onViewportChange;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    state.updateElement(svg, {});
    onViewportChange.mockClear();

    mockController.simulateWheelZoom(1.5, { x: 12, y: 24 });
    mockController.simulateWheelZoom(1.8, { x: 30, y: 40 });

    expect(onPanZoomChange).not.toHaveBeenCalled();
    expect(onViewportChange).not.toHaveBeenCalled();

    mockController.flushFrame();

    expect(onPanZoomChange).toHaveBeenCalledTimes(1);
    expect(onPanZoomChange).toHaveBeenCalledWith({ x: 30, y: 40 }, 1.8);
    expect(onViewportChange).toHaveBeenCalledTimes(1);
  });
});
