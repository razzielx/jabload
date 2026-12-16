// The router lives in its own module so src/App.tsx and any future route
// helpers share one instance. Static client build: no server collector.
import { pageRoutes } from 'virtual:file-routes';
import { createRouter, intentPreload } from '@solidjs/router';
import { fileRoutes } from '@solidjs/router/fs';

// Link preloading is opt-in. intentPreload() is the hover/focus/touch
// strategy: resting on a link warms its code and runs its preload, which is
// what makes navigation feel instant once the data lives on the server.
export const Router = createRouter({
  routes: fileRoutes(pageRoutes),
  // The site is served from the repo path on GitHub Pages (vite `base`);
  // without it, '/jabload/' matches no route and the page renders empty.
  base: import.meta.env.BASE_URL,
  preloadLinks: intentPreload(),
});

export const { paths } = Router;
