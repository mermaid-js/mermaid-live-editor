import adapter from '@sveltejs/adapter-static';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { FileSystemIconLoader } from 'unplugin-icons/loaders';
import Icons from 'unplugin-icons/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';
import devtoolsJson from 'vite-plugin-devtools-json';

/**
 * HMR creates state inconsistencies, so we always reload the page.
 * @type {import('vite').PluginOption} PluginOption
 */
const alwaysFullReload = {
  name: 'always-full-reload',
  handleHotUpdate({ server }) {
    server.ws.send({ type: 'full-reload' });
    return [];
  }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'MERMAID_');

  return {
    plugins: [
      tailwindcss(),
      sveltekit({
        adapter: adapter({
          fallback: '404.html',
          pages: 'docs'
        }),
        paths: {
          base: env.MERMAID_BASE_PATH ?? ''
        },
        preprocess: vitePreprocess()
      }),
      Icons({
        compiler: 'svelte',
        customCollections: {
          custom: FileSystemIconLoader('./static/icons')
        }
      }),
      alwaysFullReload,
      devtoolsJson()
    ],
    envPrefix: 'MERMAID_',
    server: { port: 3000, host: true },
    preview: { port: 3000, host: true },
    // Vitest otherwise resolves Svelte's server build, where $effect is a no-op.
    resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
    test: {
      environment: 'jsdom',
      // in-source testing
      includeSource: ['src/**/*.{js,ts,svelte}'],
      // Ignore E2E tests
      exclude: [
        'tests/**/*',
        '**/node_modules/**',
        '**/dist/**',
        '**/.{idea,git,cache,output,temp}/**',
        '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*'
      ],
      coverage: {
        exclude: ['src/mocks', '.svelte-kit', 'src/**/*.test.ts'],
        reporter: ['text', 'json', 'html', 'lcov']
      }
    }
  };
});
