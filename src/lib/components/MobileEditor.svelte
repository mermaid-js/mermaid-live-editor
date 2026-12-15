<script lang="ts">
  import type { EditorProps } from '#lib/types.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { json } from '@codemirror/lang-json';
  import { Compartment, EditorState, type Extension } from '@codemirror/state';
  import { EditorView } from '@codemirror/view';
  import { vsCodeDark } from '@fsegurai/codemirror-theme-vscode-dark';
  import { vsCodeLight } from '@fsegurai/codemirror-theme-vscode-light';
  import { basicSetup } from 'codemirror';
  import { mode } from 'mode-watcher';
  import { onMount } from 'svelte';

  let editorView = $state.raw<EditorView>();
  let mermaidLanguage = $state.raw<Extension>([]);
  const editorMode = $derived(validatedState.current.editorMode);
  const jsonLanguage = json();
  let editorContainer: HTMLDivElement;
  // Deliberately not $state: the sync effect below both reads and writes it,
  // so a reactive currentText would make every keystroke re-run the effect
  // against the not-yet-revalidated state and revert the user's input.
  let currentText = '';
  const themeCompartment = new Compartment();
  const languageCompartment = new Compartment();

  const { onUpdate }: EditorProps = $props();

  $effect(() => {
    editorView?.dispatch({
      effects: themeCompartment.reconfigure(mode.current === 'dark' ? vsCodeDark : vsCodeLight)
    });
  });

  $effect(() => {
    editorView?.dispatch({
      effects: languageCompartment.reconfigure(
        editorMode === 'config' ? jsonLanguage : mermaidLanguage
      )
    });
  });

  onMount(() => {
    void import('@mermaid-js/language-service-codemirror')
      .then(({ mermaid }) => mermaid())
      .then((extension) => {
        if (editorView) mermaidLanguage = extension;
      })
      .catch((error: unknown) => console.error('Failed to load Mermaid language support', error));
    editorView = new EditorView({
      state: EditorState.create({
        doc: currentText,
        extensions: [
          basicSetup,
          languageCompartment.of([]),
          themeCompartment.of([]),
          EditorView.updateListener.of((update) => {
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
      editorView?.destroy();
      editorView = undefined;
    };
  });

  $effect(() => {
    const { editorMode, code, mermaid } = validatedState.current;
    const text = editorMode === 'code' ? code : mermaid;
    if (currentText === text || !editorView) {
      return;
    }
    currentText = text;
    editorView.dispatch({
      changes: {
        from: 0,
        to: editorView.state.doc.length,
        insert: text
      }
    });
  });
</script>

<div bind:this={editorContainer} class="size-full"></div>
