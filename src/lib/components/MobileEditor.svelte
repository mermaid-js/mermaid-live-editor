<script lang="ts">
  import type { EditorProps } from '#lib/types.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { json } from '@codemirror/lang-json';
  import { Compartment, EditorState, type Extension } from '@codemirror/state';
  import { Decoration, EditorView, tooltips } from '@codemirror/view';
  import { vsCodeDark } from '@fsegurai/codemirror-theme-vscode-dark';
  import { vsCodeLight } from '@fsegurai/codemirror-theme-vscode-light';
  import { basicSetup } from 'codemirror';
  import { mode } from 'mode-watcher';
  import { onMount, tick } from 'svelte';

  let editorView = $state.raw<EditorView>();
  let mermaidLanguage = $state.raw<Extension>([]);
  const jsonLanguage = json();
  let editorContainer: HTMLDivElement;
  // Deliberately not $state: the sync effect below both reads and writes it,
  // so a reactive currentText would make every keystroke re-run the effect
  // against the not-yet-revalidated state and revert the user's input.
  let currentText = '';
  let currentLanguage: Extension | undefined;
  const themeCompartment = new Compartment();
  const link = getSourceLink();
  const marks = new Compartment();
  const mark = Decoration.mark({ class: 'source-range' });
  const languageCompartment = new Compartment();

  const { onUpdate }: EditorProps = $props();

  $effect(() => {
    editorView?.dispatch({
      effects: themeCompartment.reconfigure(mode.current === 'dark' ? vsCodeDark : vsCodeLight)
    });
  });

  onMount(() => {
    void import('@mermaid-js/language-service-codemirror')
      .then(async ({ mermaid, mermaidSnapshot }) => {
        const extension = await mermaid();
        const view = editorView;
        if (!view) return;
        mermaidLanguage = extension;
        await tick();
        if (editorView !== view) return;
        link.editor = {
          snapshot: () => mermaidSnapshot(view.state),
          highlight: (ranges) => {
            const decorations = Decoration.set(
              ranges.filter((r) => r.end > r.start).map((r) => mark.range(r.start, r.end)),
              true
            );
            view.dispatch({ effects: marks.reconfigure(EditorView.decorations.of(decorations)) });
          },
          select: ({ start, end }) => {
            view.dispatch({ selection: { anchor: start, head: end }, scrollIntoView: true });
            view.focus();
          },
          reveal: (offset) => {
            view.dispatch({ selection: { anchor: offset }, scrollIntoView: true });
            view.focus();
          }
        };
      })
      .catch((error: unknown) => console.error('Failed to load Mermaid language support', error));
    editorView = new EditorView({
      state: EditorState.create({
        doc: currentText,
        extensions: [
          basicSetup,
          tooltips({ parent: document.body }),
          marks.of([]),
          languageCompartment.of([]),
          themeCompartment.of([]),
          EditorView.updateListener.of((update) => {
            if (update.selectionSet) {
              const { from, to } = update.state.selection.main;
              link.move({ start: from, end: to });
            }
            if (update.docChanged) {
              const newText = update.state.doc.toString();
              if (currentText === newText) {
                return;
              }
              currentText = newText;
              onUpdate(newText);
            }
          }),
          EditorView.theme({
            '&.cm-focused': {
              outline: 'none'
            },
            '&.cm-editor': {
              height: '100%'
            },
            '&.cm-scroller': {
              overflow: 'auto'
            }
          })
        ]
      }),
      parent: editorContainer
    });

    return () => {
      link.editor = undefined;
      editorView?.destroy();
      editorView = undefined;
      currentLanguage = undefined;
    };
  });

  $effect(() => {
    const { editorMode, code, mermaid } = validatedState.current;
    if (!editorView) {
      return;
    }
    const nextLanguage = editorMode === 'config' ? jsonLanguage : mermaidLanguage;
    const text = editorMode === 'code' ? code : mermaid;
    const changes =
      currentText === text
        ? undefined
        : {
            from: 0,
            insert: text,
            to: editorView.state.doc.length
          };
    const effects =
      currentLanguage === nextLanguage ? undefined : languageCompartment.reconfigure(nextLanguage);
    if (!changes && !effects) {
      return;
    }
    currentText = text;
    currentLanguage = nextLanguage;
    editorView.dispatch({
      ...(changes && { changes }),
      ...(effects && { effects })
    });
  });
</script>

<div bind:this={editorContainer} class="size-full"></div>
