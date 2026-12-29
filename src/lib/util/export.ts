import { triggerDownload } from '#lib/util/browserFile.js';
import {
  inputState,
  updateCodeStore,
  validatedState,
  waitForRender
} from '#lib/util/state.svelte.js';
import { preprocess } from '@mermaid-js/core/preprocess';
import dayjs from 'dayjs';
import { toBase64 } from 'js-base64';

export type ImageSizeMode = 'auto' | 'width' | 'height';
export interface ImageSize {
  mode: ImageSizeMode;
  size: number;
}
type Exporter = (context: CanvasRenderingContext2D, image: HTMLImageElement) => () => void;

// Named after the front matter title when the diagram has one, e.g. order-fulfillment-….png
// Cut at 50 characters (not UTF-16 units) so no character is split and the name stays under 255 bytes.
export const getFileName = (extension: string, code: string) => {
  const slug = preprocess(code)
    .frontMatter?.title?.toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}]+/gu, '-');
  const title = [...(slug ?? '')]
    .slice(0, 50)
    .join('')
    .replaceAll(/^-+|-+$/g, '');
  const name = /[\p{L}\p{N}]/u.test(title) ? title : 'mermaid-diagram';
  return `${name}-${dayjs().format('YYYY-MM-DD-HHmmss')}.${extension}`;
};

/**
 * Fix text clipping in exported SVG for hand-drawn (rough) mode.
 * svg2roughjs copies foreignObject elements but their height is often insufficient,
 * causing text bottom edges to be cut off regardless of language.
 */
const fixForeignObjectClipping = (svg: HTMLElement) => {
  const foreignObjects = svg.querySelectorAll('foreignObject');
  foreignObjects.forEach((foreignObj) => {
    const currentHeight = parseFloat(foreignObj.getAttribute('height') || '0');
    if (currentHeight <= 0) return;

    const currentY = parseFloat(foreignObj.getAttribute('y') || '0');
    const newHeight = currentHeight * 1.5;
    const heightDiff = newHeight - currentHeight;

    foreignObj.setAttribute('height', newHeight.toString());
    foreignObj.setAttribute('y', (currentY - heightDiff / 2).toString());

    // Ensure inner HTML elements are vertically centered within the expanded area
    const htmlElements = foreignObj.querySelectorAll('div, span, p');
    htmlElements.forEach((htmlEl) => {
      const el = htmlEl as HTMLElement;
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.height = '100%';
    });
  });
};

const getSvgElement = () => {
  const source = document.querySelector('#container svg');
  if (!source) {
    throw new Error('svg not found');
  }
  const svgElement = source.cloneNode(true) as HTMLElement;
  // Editor-only selection is transient, even when the source is included in the SVG.
  for (const el of svgElement.querySelectorAll('[data-source-highlight]'))
    el.removeAttribute('data-source-highlight');
  svgElement.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  // svg-pan-zoom removes the viewBox and positions the diagram in editor pixels.
  // Give the download that coordinate system so it scales with its new container.
  if (!source.hasAttribute('viewBox') && source.querySelector('.svg-pan-zoom_viewport')) {
    const { clientWidth, clientHeight } = source;
    if (clientWidth > 0 && clientHeight > 0) {
      svgElement.setAttribute('viewBox', `0 0 ${clientWidth} ${clientHeight}`);
    }
  }
  return svgElement;
};

const getBase64SVG = (svg?: HTMLElement, width?: number, height?: number): string => {
  if (svg) {
    // Prevents the SVG size of the interface from being changed
    svg = svg.cloneNode(true) as HTMLElement;
  }
  if (height) {
    svg?.setAttribute('height', `${height}px`);
  }
  if (width) {
    svg?.setAttribute('width', `${width}px`);
  }
  // Workaround https://stackoverflow.com/questions/28690643/firefox-error-rendering-an-svg-image-to-html5-canvas-with-drawimage

  if (!svg) {
    svg = getSvgElement();
  }

  if (validatedState.current.rough) {
    fixForeignObjectClipping(svg);
  }

  svg.style.backgroundColor = window
    .getComputedStyle(document.body)
    .getPropertyValue('--background');

  const svgString = svg.outerHTML
    .replaceAll('<br>', '<br/>')
    .replaceAll(/<img([^>]*)>/g, (m, g: string) => `<img ${g} />`)
    // outerHTML writes U+00A0 as &nbsp;, which XML does not define
    .replaceAll('&nbsp;', '&#160;');

  return toBase64(`<?xml version="1.0" encoding="UTF-8"?>
${svgString}`);
};

const exportImage = async (exporter: Exporter, { mode, size }: ImageSize) => {
  updateCodeStore({ panZoom: false });
  try {
    await waitForRender();
    const canvas = document.createElement('canvas');
    const svg = document.querySelector<HTMLElement>('#container svg');
    if (!svg) {
      throw new Error('svg not found');
    }

    const box = svg.getBoundingClientRect();

    // In rough mode, SVG has width/height="100%" so getBoundingClientRect returns
    // the container size, not the actual diagram size. Use viewBox dimensions instead.
    const svgEl = svg as unknown as SVGSVGElement;
    const viewBox = svgEl.viewBox?.baseVal;
    const contentWidth = viewBox && viewBox.width > 0 ? viewBox.width : box.width;
    const contentHeight = viewBox && viewBox.height > 0 ? viewBox.height : box.height;

    if (mode === 'width') {
      const ratio = contentHeight / contentWidth;
      canvas.width = size;
      canvas.height = size * ratio;
    } else if (mode === 'height') {
      const ratio = contentWidth / contentHeight;
      canvas.width = size * ratio;
      canvas.height = size;
    } else {
      const multiplier = 2;
      canvas.width = contentWidth * multiplier;
      canvas.height = contentHeight * multiplier;
    }

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('context not found');
    }

    context.fillStyle = window.getComputedStyle(document.body).getPropertyValue('--background');
    context.fillRect(0, 0, canvas.width, canvas.height);

    const restorePanZoom = () => {
      if (!inputState.panZoom) {
        updateCodeStore({ panZoom: true });
      }
    };

    const image = new Image();
    image.addEventListener('load', () => {
      exporter(context, image)();
      restorePanZoom();
    });
    image.addEventListener('error', restorePanZoom);
    image.src = `data:image/svg+xml;base64,${getBase64SVG(svg, canvas.width, canvas.height)}`;
    // Fallback to set panZoom to true after 2 seconds
    // This is a workaround for the case when the image is not loaded
    setTimeout(restorePanZoom, 2000);
  } catch (error) {
    updateCodeStore({ panZoom: true });
    throw error;
  }
};

const downloadImage: Exporter = (context, image) => {
  return () => {
    const { canvas } = context;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    triggerDownload(
      getFileName('png', validatedState.current.code),
      canvas.toDataURL('image/png').replace('image/png', 'image/octet-stream')
    );
  };
};

const clipboardCopy: Exporter = (context, image) => {
  return () => {
    const { canvas } = context;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      try {
        if (!blob) {
          throw new Error('blob is empty');
        }
        void navigator.clipboard.write([
          new ClipboardItem({
            [blob.type]: blob
          })
        ]);
      } catch (error) {
        console.error(error);
      }
    });
  };
};

export const isClipboardAvailable = (): boolean =>
  Object.prototype.hasOwnProperty.call(window, 'ClipboardItem');

export const copyPNG = (size: ImageSize = { mode: 'auto', size: 0 }) =>
  exportImage(clipboardCopy, size);

export const downloadPNG = (size: ImageSize = { mode: 'auto', size: 0 }) =>
  exportImage(downloadImage, size);

// The diagram source, as the .mmd file mermaid's CLI and editor plugins use.
// Reads the input state so it never lags behind what the editor shows.
export const downloadMMD = () => {
  triggerDownload(
    getFileName('mmd', inputState.code),
    `data:text/plain;charset=utf-8,${encodeURIComponent(inputState.code)}`
  );
};

export const downloadSVG = () => {
  triggerDownload(
    getFileName('svg', validatedState.current.code),
    `data:image/svg+xml;base64,${getBase64SVG()}`
  );
};
