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
  const jsonLanguage = json();
  let editorContainer: HTMLDivElement;
  // Deliberately not $state: the sync effect below both reads and writes it,
  // so a reactive currentText would make every keystroke re-run the effect
  // against the not-yet-revalidated state and revert the user's input.
  let currentText = '';
  let currentLanguage: Extension | undefined;
  const themeCompartment = new Compartment();
  const languageCompartment = new Compartment();

  const { onUpdate }: EditorProps = $props();

  $effect(() => {
    editorView?.dispatch({
      effects: themeCompartment.reconfigure(mode.current === 'dark' ? vsCodeDark : vsCodeLight)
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
