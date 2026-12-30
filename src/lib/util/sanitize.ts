import { defaultState } from '#lib/constants.js';
import { CORE_DEFAULTS, INTEGRATOR_ONLY_KEYS } from '@mermaid-js/core/config';
import { get as lodashGet, isEqual } from 'lodash-es';
import type { MermaidConfig } from '@mermaid-js/mermaid-max';
import { formatJSON } from './serde';

/**
 * Gets a list of paths that contain unsafe keys which might pose security risks.
 *
 * @param object - The object to check for unsafe keys.
 * @param unsafeKeys - List of unsafe keys.
 * @param path - The current path being checked (used for recursion).
 * @returns List of unsafe paths.
 */
function getUnsafePaths(object: object, unsafeKeys: string[], path: string[] = []) {
  const unsafePaths = new Array<string[]>();
  for (const key of unsafeKeys) {
    // Copied from mermaid's sanitize function in case there's non-enumerable keys
    if (Object.hasOwn(object, key)) {
      unsafePaths.push([...path, key]);
      continue;
    }
  }
  Object.keys(object).forEach((key) => {
    const value = (object as Record<string, unknown>)[key];
    const currentPath = [...path, key];
    // Prototype pollution check.
    if (key.startsWith('__')) {
      unsafePaths.push(currentPath);
      return;
    }
    if (typeof value === 'object' && value !== null) {
      unsafePaths.push(...getUnsafePaths(value as object, unsafeKeys, currentPath));
    } else if (
      typeof value === 'string' &&
      // XSS prevention checks -- See mermaid `sanitize` function for reference.
      (value.includes('<') || value.includes('>') || value.includes('url(data:'))
    ) {
      unsafePaths.push(currentPath);
    }
  });
  return unsafePaths;
}

// Safe defaults for Mermaid core plus the plugins pre-registered in Mermaid Max
// (`@mermaid-js/plugin-html-labels` defaults to off; `@mermaid-js/plugin-interactions`
// defaults `foldToggle` to true).
const SAFE_CONFIG_DEFAULTS: Record<string, unknown> = {
  ...CORE_DEFAULTS,
  class: { ...(CORE_DEFAULTS as Record<string, object>).class, htmlLabels: false },
  flowchart: { ...(CORE_DEFAULTS as Record<string, object>).flowchart, htmlLabels: false },
  html: { labels: false },
  htmlLabels: false,
  interactions: { foldToggle: true }
};

/**
 * Finds unsafe paths in the config that differ from mermaid's own defaults.
 *
 * @param config - The Mermaid configuration to check.
 * @returns List of unsafe paths.
 */
export const findUnsafeConfigPaths = (config: MermaidConfig): string[][] => {
  // Mermaid Max also reserves the HTML labels and interactions plugins' settings for the integrator.
  const secureKeys = [...INTEGRATOR_ONLY_KEYS, 'html', 'htmlLabels', 'interactions'];
  return getUnsafePaths(config, secureKeys).filter((path) => {
    return !isEqual(lodashGet(config, path), lodashGet(SAFE_CONFIG_DEFAULTS, path));
  });
};

/**
 * Deletes the given paths from the config, mutating it in place.
 *
 * @param config - The Mermaid configuration to strip.
 * @param paths - Paths to delete, as returned by {@link findUnsafeConfigPaths}.
 */
export const stripConfigPaths = (config: MermaidConfig, paths: string[][]): void => {
  for (const unsafePath of paths) {
    const pathToObject = [...unsafePath];
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- We know this exists since it was found in `findUnsafeConfigPaths`
    const lastKey = pathToObject.pop()!;
    const lastObject = (
      pathToObject.length === 0 ? config : lodashGet(config, pathToObject)
    ) as Record<string, unknown>;
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- Copied from mermaid code
    delete lastObject[lastKey];
  }
};

export type Confirm = (message: string) => boolean;

const describePaths = (config: MermaidConfig, paths: string[][]): string =>
  paths
    .map((path) => `${JSON.stringify(path.join('.'))}: ${JSON.stringify(lodashGet(config, path))}`)
    .join(',\n');

/**
 * Asks the user for confirmation if the config contains settings that might
 * pose security risks, such as a relaxed `securityLevel`, and strips them
 * unless the user trusts the source.
 *
 * @param config - The Mermaid configuration to sanitize; empty means the default.
 * Links made by older editors and third-party tools hold it as an object
 * instead of a JSON string, so both are accepted.
 * @param confirm - Asks the user; returns true to strip the unsafe settings.
 * @returns The sanitized Mermaid configuration as a JSON string.
 * @throws If `config` is not valid JSON.
 */
export const sanitizeConfig = (
  config: string | MermaidConfig | undefined,
  confirm: Confirm
): string => {
  const mermaidConfig =
    typeof config === 'object' && config !== null
      ? config
      : (JSON.parse(config || defaultState.mermaid) as MermaidConfig);
  const unsafePaths = findUnsafeConfigPaths(mermaidConfig);
  if (
    unsafePaths.length > 0 &&
    confirm(
      `Removing ${describePaths(mermaidConfig, unsafePaths)} from the config for safety.\nClick Cancel if you trust the source of this Diagram.`
    )
  ) {
    stripConfigPaths(mermaidConfig, unsafePaths);
  }
  return formatJSON(mermaidConfig);
};

/**
 * Non-interactive variant of `sanitizeConfig`: always strips unsafe settings
 * without asking the user. Used where a blocking confirm dialog is not an
 * option, such as the public /embed widget.
 *
 * @param config - The Mermaid configuration (JSON string or object).
 * @returns The sanitized Mermaid configuration object.
 */
export const silentlySanitizeConfig = (
  config: string | MermaidConfig | undefined
): MermaidConfig => {
  let parsed: MermaidConfig = {};
  if (typeof config === 'string') {
    try {
      parsed = JSON.parse(config) as MermaidConfig;
    } catch {
      parsed = {};
    }
  } else if (config) {
    parsed = config;
  }
  stripConfigPaths(parsed, findUnsafeConfigPaths(parsed));
  return parsed;
};

/** Whether a JSON config string holds unsafe settings; invalid JSON counts as safe. */
export const hasUnsafeConfig = (config: string): boolean => {
  try {
    return findUnsafeConfigPaths(JSON.parse(config) as MermaidConfig).length > 0;
  } catch {
    return false;
  }
};

/** String-in, string-out {@link silentlySanitizeConfig}. */
export const stripUnsafeConfig = (config: string): string =>
  formatJSON(silentlySanitizeConfig(config));
