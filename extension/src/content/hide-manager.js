(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const OWN_CLASS = api.PostResolver.OWN_CLASS;
  const hidden = new Set();
  const evidenceByCard = new WeakMap();

  function hide(card, evidence) {
    if (!card || !card.classList) return false;
    const wasHidden = card.classList.contains(OWN_CLASS);
    card.classList.add(OWN_CLASS);
    hidden.add(card);
    evidenceByCard.set(card, (evidence || []).map(item => ({ ruleId: item.ruleId, category: item.category })));
    if (!wasHidden && api.Diagnostics) api.Diagnostics.recordHidden(evidence);
    return true;
  }

  function restore(card) {
    if (!card || !card.classList) return false;
    const hadClass = card.classList.contains(OWN_CLASS);
    card.classList.remove(OWN_CLASS);
    hidden.delete(card);
    evidenceByCard.delete(card);
    if (hadClass && api.Diagnostics) api.Diagnostics.recordRestored(1);
    return hadClass;
  }

  function reassert(card) {
    if (!hidden.has(card) || !card || !card.classList || card.classList.contains(OWN_CLASS)) return false;
    card.classList.add(OWN_CLASS);
    return true;
  }

  function restoreAll(documentRoot) {
    const scope = documentRoot || root.document;
    let restored = 0;
    if (scope && typeof scope.querySelectorAll === "function") {
      for (const card of scope.querySelectorAll(`.${OWN_CLASS}`)) {
        if (restore(card)) restored += 1;
      }
    }
    for (const card of Array.from(hidden)) {
      if (!card.isConnected) hidden.delete(card);
      else if (restore(card)) restored += 1;
    }
    return restored;
  }

  function getEvidence(card) {
    return (evidenceByCard.get(card) || []).map(item => Object.assign({}, item));
  }

  function pruneDetached() {
    let pruned = 0;
    for (const card of hidden) {
      if (!card.isConnected) {
        restore(card);
        pruned += 1;
      }
    }
    return pruned;
  }

  api.HideManager = Object.freeze({ hide, restore, reassert, restoreAll, pruneDetached, getEvidence, OWN_CLASS, hidden });
})(typeof globalThis !== "undefined" ? globalThis : window);
