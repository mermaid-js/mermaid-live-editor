// @vitest-environment node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const viteConfigUrl = pathToFileURL(path.resolve('vite.config.js')).href;
const viteUrl = import.meta.resolve('vite');

interface SubprocessOptions {
  envFiles: Record<string, string>;
  extraEnv?: Record<string, string>;
  script: string;
}

const runInTempDir = <T>({ envFiles, extraEnv = {}, script }: SubprocessOptions): T => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mermaid-live-editor-env-'));

  try {
    for (const [filename, content] of Object.entries(envFiles)) {
      fs.writeFileSync(path.join(tempDir, filename), content, 'utf8');
    }

    const sanitizedEnv: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (!key.startsWith('MERMAID_')) {
        sanitizedEnv[key] = value;
      }
    }

    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: tempDir,
      encoding: 'utf8',
      env: { ...sanitizedEnv, ...extraEnv }
    });

    return JSON.parse(stdout) as T;
  } finally {
    fs.rmSync(tempDir, { force: true, recursive: true });
  }
};

describe('vite.config.js environment loading', () => {
  it('does not pollute process.env and lets .env.production override .env', () => {
    const result = runInTempDir<{
      loadedRendererUrl: string | undefined;
      processEnvRendererUrl: string | undefined;
    }>({
      envFiles: {
        '.env': "MERMAID_RENDERER_URL='https://example.com/dev-default'\n",
        '.env.production': "MERMAID_RENDERER_URL=''\n"
      },
      script: `
        const { loadEnv } = await import(${JSON.stringify(viteUrl)});
        const { default: configExport } = await import(${JSON.stringify(viteConfigUrl)});
        if (typeof configExport === 'function') {
          await configExport({ command: 'build', mode: 'production' });
        }
        const loaded = loadEnv('production', process.cwd(), 'MERMAID_');
        process.stdout.write(JSON.stringify({
          loadedRendererUrl: loaded.MERMAID_RENDERER_URL,
          processEnvRendererUrl: process.env.MERMAID_RENDERER_URL
        }));
      `
    });

    expect(result.processEnvRendererUrl).toBeUndefined();
    expect(result.loadedRendererUrl).toBe('');
  });

  it('lets .env.local override .env in development mode', () => {
    const result = runInTempDir<{
      loadedRendererUrl: string | undefined;
      processEnvRendererUrl: string | undefined;
    }>({
      envFiles: {
        '.env': "MERMAID_RENDERER_URL='https://example.com/dev-default'\n",
        '.env.local': "MERMAID_RENDERER_URL='https://example.com/local-override'\n"
      },
      script: `
        const { loadEnv } = await import(${JSON.stringify(viteUrl)});
        const { default: configExport } = await import(${JSON.stringify(viteConfigUrl)});
        if (typeof configExport === 'function') {
          await configExport({ command: 'serve', mode: 'development' });
        }
        const loaded = loadEnv('development', process.cwd(), 'MERMAID_');
        process.stdout.write(JSON.stringify({
          loadedRendererUrl: loaded.MERMAID_RENDERER_URL,
          processEnvRendererUrl: process.env.MERMAID_RENDERER_URL
        }));
      `
    });

    expect(result.processEnvRendererUrl).toBeUndefined();
    expect(result.loadedRendererUrl).toBe('https://example.com/local-override');
  });

  describe('MERMAID_BASE_PATH precedence in sveltekit({ paths: { base } })', () => {
    const captureBasePath = (
      mode: string,
      envFiles: Record<string, string>,
      extraEnv?: Record<string, string>
    ): string | undefined => {
      const result = runInTempDir<{ base: string | undefined }>({
        envFiles,
        extraEnv,
        script: `
          import { registerHooks } from 'node:module';

          registerHooks({
            resolve(specifier, context, nextResolve) {
              if (specifier === '@sveltejs/kit/vite') {
                return { shortCircuit: true, url: 'mock:sveltekit-vite' };
              }
              return nextResolve(specifier, context);
            },
            load(url, context, nextLoad) {
              if (url === 'mock:sveltekit-vite') {
                return {
                  format: 'module',
                  shortCircuit: true,
                  source: \`
                    export function sveltekit(options) {
                      globalThis.__capturedSveltekitOptions = options;
                      return [];
                    }
                  \`
                };
              }
              return nextLoad(url, context);
            }
          });

          const { default: configExport } = await import(${JSON.stringify(viteConfigUrl)});
          if (typeof configExport === 'function') {
            await configExport({ command: 'build', mode: ${JSON.stringify(mode)} });
          }
          const base = globalThis.__capturedSveltekitOptions?.paths?.base;
          process.stdout.write(JSON.stringify({ base }));
        `
      });

      return result.base;
    };

    it('lets .env.production override .env in production mode', () => {
      const base = captureBasePath('production', {
        '.env': "MERMAID_BASE_PATH='/dev'\n",
        '.env.production': "MERMAID_BASE_PATH='/prod'\n"
      });

      expect(base).toBe('/prod');
    });

    it('lets process.env override both .env and .env.production', () => {
      const base = captureBasePath(
        'production',
        {
          '.env': "MERMAID_BASE_PATH='/dev'\n",
          '.env.production': "MERMAID_BASE_PATH='/prod'\n"
        },
        { MERMAID_BASE_PATH: '/from-env' }
      );

      expect(base).toBe('/from-env');
    });

    it('falls back to empty string when MERMAID_BASE_PATH is unset everywhere', () => {
      const base = captureBasePath('production', {});

      expect(base).toBe('');
    });
  });
});
