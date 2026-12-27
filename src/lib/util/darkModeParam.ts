import { mode } from 'mode-watcher';

/**
 * mermaid.ai keeps its own colour mode, so links to it say whether this editor is in dark mode.
 * Its sign-up page uses that to match (light or dark) the editor the visitor came from.
 */
export const getDarkModeParam = (): { darkMode?: 'false' | 'true' } =>
  mode.current ? { darkMode: mode.current === 'dark' ? 'true' : 'false' } : {};
