# Deployment notes

Unstuck is a static single-page app. It needs no server code, database, or secrets.

## Build

```bash
npm install
npm run build
```

The output is `dist/`: `index.html`, hashed JavaScript and CSS in `dist/assets/`, `favicon.svg`, and bundled fonts. Fonts ship with the app through `@fontsource`, so there are no runtime requests to font CDNs.

## Hosting

The app runs on any static host. The public demo is hosted on Freebuff Sites:

- Live URL: https://unstuck-mdrm14.freebuff.site
- Preview URL: https://unstuck-mdrm14-preview.freebuff.site

Freebuff Sites serves prebuilt Worker fetch handlers plus static assets. `site/worker.js` only forwards each request to the asset binding:

```js
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
```

The deploy manifest points the entrypoint at `site/worker.js`, sets `assetsDirectory` to the built `dist/` folder, and enables single-page-app fallback. Routes are hash-based (`#/workbench`, `#/mastery`, `#/classroom`, `#/evidence`), so every page loads from `index.html`.

## Verify a deployment

1. Open `https://<host>/#/workbench`, pick problem 4 from the Problem bank, and submit `-2x - 3 + 4x = 14`. The coach should say "A factor skipped a term".
2. Submit `-2x + 6 + 4x = 14`. The step should be accepted and the repair recorded.
3. Open Mastery, switch to "Demo learner", and confirm six concept cards load.
4. Open Classroom and confirm 28 roster rows and the heatmap render.
5. Open Evidence and reload the page. The evaluation table should still render from the hash route.

There is no data migration between hosts: learner progress lives in each browser's `localStorage` under `unstuck.learner.v1`.
