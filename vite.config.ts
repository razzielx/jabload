import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  // GitHub Pages project site: the app is served from /jabload/, so asset
  // URLs in the prerendered shell must carry the base.
  base: '/jabload/',
  plugins: [
    // Start mode, client rendering (no `ssr: true`): `vite build` prerenders
    // the document shell once into dist/client/index.html with hashed
    // script/CSS links - a static artifact ready for GitHub Pages. Flip
    // `ssr` back on only if a server is ever needed; App/Document/routes stay.
    solid({
      start: true,
      // Dev-only: capture control at /__solid/diagnostics (see AGENTS.md).
      diagnostics: true,
      // `extensions` makes @solidjs/vite-plugin also compile the `?pick=` route
      // modules the fileRoutes plugin emits (their ids end in a query string).
      extensions: ['.jsx', '.tsx'],
    }),
    // File-system routing under src/routes. No API routes: this is a static
    // site, so httpMethods scanning is not needed.
    fileRoutes({ types: true }),
  ],
  server: {
    port: 3000,
  },
  test: {
    globals: false,
    setupFiles: ['./vitest-setup.ts'],
    // Projects because they need different environments: solver/domain logic
    // is pure TS (node), component tests run in a DOM against the browser
    // build. The server project from the template is kept for future use.
    projects: [
      {
        extends: true,
        test: {
          name: 'solver',
          environment: 'node',
          include: ['src/lib/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
        },
      },
      {
        extends: true,
        test: {
          name: 'server',
          // environment:'node' projects get the server posture from the
          // plugin automatically (server conditions, framework inlined).
          environment: 'node',
          include: ['src/server/**/*.test.ts'],
        },
      },
    ],
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
  },
});
