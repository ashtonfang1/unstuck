// Unstuck is a static single-page app. The Worker only serves the built assets.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
