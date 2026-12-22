import { mode } from 'mode-watcher';

/**
 * mermaid.ai keeps its own colour mode, so links to it say which one this editor shows.
 * Its sign-up page uses that to match (light or dark) the editor the visitor came from.
 */
export const getThemeParam = (): { theme?: 'dark' | 'light' } =>
  mode.current ? { theme: mode.current } : {};
