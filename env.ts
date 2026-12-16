import * as v from 'valibot';

// Typed env schema (probed by the plugin from the project root). Only
// VITE_-prefixed public client vars remain: this is a static client-side app
// (GitHub Pages), so there is no server env. Client vars are validated and
// baked into the bundle at build time via `virtual:solid-env/client`.
export default {
  client: {
    VITE_APP_NAME: v.optional(v.pipe(v.string(), v.minLength(1)), 'LoadPilot'),
  },
};
