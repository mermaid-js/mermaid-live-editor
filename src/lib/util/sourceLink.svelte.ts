import type { DocumentSnapshot, Range } from '@mermaid-js/language-service';
import { createContext } from 'svelte';
import { persisted } from './persist.svelte';
import { indexDiagram, labelRange, type SourceTarget } from './sourceIndex';
import { inputState, validatedState } from './state.svelte';

interface SourceEditor {
  snapshot: () => DocumentSnapshot | undefined;
  highlight: (ranges: readonly Range[]) => void;
  reveal: (offset: number) => void;
  /** Select `range` and focus the editor, so typing replaces it. */
  select: (range: Range) => void;
}

interface Diagram {
  code: string;
  svg: SVGSVGElement;
}

const interactive =
  'a,button,input,[role="button"],[role="link"],.clickable,[cursor="pointer"],[style*="cursor: pointer"]';

// Keep transient navigation local to /edit. Neither shared diagram state nor
// the standalone viewer/embeds should know about cursor positions.
export class SourceLink {
  enabled = persisted('linkDiagramToSource', true);
  editor = $state.raw<SourceEditor>();
  diagram = $state.raw<Diagram>();
  context = $state.raw<SourceTarget>();
  /** The element under a pointer event, while the preview is linked to the editor. */
  targetAt: (event: Event) => SourceTarget | undefined = () => undefined;
  private active = $derived(
    !inputState.rough &&
      validatedState.current.editorMode === 'code' &&
      !validatedState.current.error
  );
  private selection = $state.raw<Range>();
  private hover = $state.raw<SourceTarget>();
  private jump = $state.raw<{ target: SourceTarget; find: boolean }>();

  constructor(
    private showEditor: () => void,
    private isMobile: () => boolean
  ) {
    $effect(() => {
      const editor = this.editor;
      const diagram = this.diagram;
      if (!editor || !diagram || inputState.code !== diagram.code || !this.active) {
        return;
      }
      const doc = editor.snapshot();
      // Monaco may use CRLF and CodeMirror uses LF. Keep offsets in the editor's text.
      if (!doc || doc.text.replaceAll('\r\n', '\n') !== diagram.code.replaceAll('\r\n', '\n'))
        return;
      return this.connect(diagram.svg, doc, editor);
    });
  }

  /** Called on every caret move. Pass undefined when the editor moved the caret itself. */
  move(range: Range | undefined) {
    this.selection = range;
    this.jump = undefined;
    this.hover = undefined;
  }

  goTo(target: SourceTarget, find = false) {
    this.showEditor();
    this.editor?.reveal(target.range.start);
    this.jump = { target, find };
    this.hover = undefined;
  }

  private connect(svg: SVGSVGElement, doc: DocumentSnapshot, editor: SourceEditor) {
    const { shapes, index, idAt } = indexDiagram(svg, doc);
    const container = svg.parentElement;
    // Explicit context menu actions work even when automatic navigation is off.
    const automatic = this.enabled.value;
    if (automatic) container?.setAttribute('data-source-linked', '');
    this.targetAt = (event) => {
      const id = idAt(event);
      return id ? index.source(id) : undefined;
    };

    $effect(() => {
      const target = this.hover ?? this.jump?.target;
      if (!automatic && !target) return;
      const ids = target ? [target.id] : this.selection ? index.ids(this.selection) : [];
      const highlighted = ids.flatMap((id) => shapes.get(id) ?? []);
      for (const el of highlighted) el.setAttribute('data-source-highlight', '');
      if (target) {
        editor.highlight(!this.hover && this.jump?.find ? target.references : [target.range]);
      }
      return () => {
        for (const el of highlighted) el.removeAttribute('data-source-highlight');
        if (target) editor.highlight([]);
      };
    });

    const events = new AbortController();
    const on = <K extends keyof SVGElementEventMap>(
      type: K,
      listener: (event: SVGElementEventMap[K]) => void
    ) => svg.addEventListener(type, listener, { signal: events.signal });
    let down: PointerEvent | undefined;
    let lastTap: { id: string; time: number } | undefined;
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
        if (svg.contains(event.target) && idAt(event)) return;
        lastTap = undefined;
        if (!event.target.closest('.source-range')) this.move(undefined);
      },
      { capture: true, signal: events.signal }
    );
    on('pointerdown', (event) => {
      down = automatic && event.isPrimary && event.button === 0 ? event : undefined;
    });
    on('pointermove', (event) => {
      if (down && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5)
        down = undefined;
      if (!automatic || event.buttons || event.pointerType === 'touch') return;
      const id = idAt(event);
      if (this.hover?.id !== id) this.hover = id ? index.source(id) : undefined;
    });
    on('pointerleave', () => {
      this.hover = undefined;
    });
    on('pointercancel', () => {
      down = undefined;
      lastTap = undefined;
    });
    // Double-click a label to select it in the code: typing then replaces it. Listening on the
    // container in the capture phase keeps svg-pan-zoom from zooming in on the same double-click.
    container?.addEventListener(
      'dblclick',
      (event) => {
        if (!automatic) return;
        const target = this.targetAt(event);
        const label = target && labelRange(doc, target);
        if (!label) return;
        event.stopPropagation();
        this.showEditor();
        editor.select(label);
      },
      { capture: true, signal: events.signal }
    );
    on('click', (event) => {
      const previous = lastTap;
      lastTap = undefined;
      const modified = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (!down || event.defaultPrevented || modified) return;
      const requireDoubleTap = down.pointerType === 'touch' || this.isMobile();
      down = undefined;
      if (!(event.target instanceof Element) || event.target.closest(interactive)) return;
      const target = this.targetAt(event);
      if (!target) return;
      if (
        requireDoubleTap &&
        (previous?.id !== target.id || event.timeStamp - previous.time > 350)
      ) {
        lastTap = { id: target.id, time: event.timeStamp };
        return;
      }
      this.goTo(target);
    });
    return () => {
      container?.removeAttribute('data-source-linked');
      events.abort();
      this.targetAt = () => undefined;
      this.context = undefined;
      this.jump = undefined;
      this.hover = undefined;
    };
  }
}

export const [getSourceLink, setSourceLink] = createContext<SourceLink>();
