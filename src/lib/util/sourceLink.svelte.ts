import type { DocumentSnapshot, Range } from '@mermaid-js/language-service';
import { createContext } from 'svelte';
import { persisted } from './persist.svelte';
import { indexDiagram, type SourceTarget } from './sourceIndex';
import { inputState, validatedState } from './state.svelte';

interface SourceEditor {
  snapshot: () => DocumentSnapshot | undefined;
  highlight: (ranges: readonly Range[]) => void;
  reveal: (offset: number) => void;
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
  private active = $derived(
    !inputState.rough &&
      validatedState.current.editorMode === 'code' &&
      !validatedState.current.error
  );
  private selection = $state.raw<Range>();
  private hover = $state.raw<SourceTarget>();
  private jump = $state.raw<{ target: SourceTarget; find: boolean }>();

  constructor(private showEditor: () => void) {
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

  move(range: Range) {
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
    const targetAt = (event: Event) => {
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
    const { signal } = events;
    let down: PointerEvent | undefined;
    svg.addEventListener(
      'pointerdown',
      (event) => {
        down = automatic && event.isPrimary && event.button === 0 ? event : undefined;
        if (event.button === 2 || event.pointerType === 'touch') this.context = targetAt(event);
      },
      { signal }
    );
    svg.addEventListener(
      'pointermove',
      (event) => {
        if (down && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5)
          down = undefined;
        if (!automatic || event.buttons || event.pointerType === 'touch') return;
        const id = idAt(event);
        if (this.hover?.id !== id) this.hover = id ? index.source(id) : undefined;
      },
      { signal }
    );
    svg.addEventListener(
      'pointerleave',
      () => {
        this.hover = undefined;
      },
      { signal }
    );
    svg.addEventListener(
      'pointercancel',
      () => {
        down = undefined;
      },
      { signal }
    );
    svg.addEventListener(
      'contextmenu',
      (event) => {
        this.context = targetAt(event);
      },
      { signal }
    );
    svg.addEventListener(
      'click',
      (event) => {
        if (
          !down ||
          event.defaultPrevented ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey
        )
          return;
        down = undefined;
        if (!(event.target instanceof Element) || event.target.closest(interactive)) return;
        const target = targetAt(event);
        if (target) this.goTo(target);
      },
      { signal }
    );
    return () => {
      container?.removeAttribute('data-source-linked');
      events.abort();
      this.context = undefined;
      this.jump = undefined;
      this.hover = undefined;
    };
  }
}

export const [getSourceLink, setSourceLink] = createContext<SourceLink>();
