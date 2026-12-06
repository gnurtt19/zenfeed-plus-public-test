(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};

  function restoreCard(card) {
    return api.HideManager.restore(card);
  }

  function restoreAll(documentRoot) {
    return api.HideManager.restoreAll(documentRoot);
  }

  function restoreBeforeReevaluation(documentRoot) {
    return restoreAll(documentRoot);
  }

  function pruneDetached() {
    return api.HideManager.pruneDetached();
  }

  api.RestoreManager = Object.freeze({ restoreCard, restoreAll, restoreBeforeReevaluation, pruneDetached });
})(typeof globalThis !== "undefined" ? globalThis : window);
