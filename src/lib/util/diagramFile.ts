import { pickFile } from './browserFile';
import { updateCode } from './state.svelte';
import { logEvent } from './stats';

/** Replaces the diagram code with the file's contents, the same way loading a sample does. */
export const loadDiagramFile = async (file: File): Promise<void> => {
  updateCode(await file.text(), { resetPanZoom: true });
  logEvent('loadFile');
};

/** Opens the browser's file picker for a diagram file and loads the chosen one. */
export const pickDiagramFile = (): void => {
  pickFile('.mmd,.mermaid,.txt', loadDiagramFile);
};
