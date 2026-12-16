# Deploy folder

Unstuck is a static single-page app built to `dist/`. The Worker in `worker.js`
only hands requests to the static asset binding:

```js
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
```

There is no server-side code, database, or secret.
