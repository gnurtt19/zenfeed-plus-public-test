(function (root) {
  "use strict";

  // Development use: set window.__ZENFEED_PLUS_DEBUG__ = true before the content script boots,
  // then read window.__ZENFEED_PLUS_DIAGNOSTICS__ or call ZenFeedPlus.Diagnostics.snapshot().

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const counters = {
    scanned: 0, detected: 0, sponsoredDetected: 0, suggestionsDetected: 0,
    hidden: 0, restored: 0, unknownCandidates: 0
  };
  const recentDecisions = [];

  function snapshot() {
    if (!enabled()) return null;
    const result = {
      counters: Object.assign({}, counters),
      recentDecisions: recentDecisions.map(item => Object.assign({}, item, { ruleIds: item.ruleIds.slice(), matchedRules: item.matchedRules.map(rule => ({ ...rule })) }))
    };
    root.__ZENFEED_PLUS_DIAGNOSTICS__ = result;
    return result;
  }

  function enabled() {
    return root.__ZENFEED_PLUS_DEBUG__ === true;
  }

  function enable() {
    root.__ZENFEED_PLUS_DEBUG__ = true;
    for (const key of Object.keys(counters)) counters[key] = 0;
    recentDecisions.length = 0;
    if (api.ContentRuntime && typeof api.ContentRuntime.reapply === "function") api.ContentRuntime.reapply();
    return snapshot();
  }

  function emit(event) {
    if (!enabled() || !root.console || typeof root.console.debug !== "function") return;
    const safe = {
      event: event && event.event ? String(event.event) : "engine_event",
      ruleIds: Array.isArray(event && event.ruleIds) ? event.ruleIds.map(String) : [],
      candidateType: event && event.candidateType ? String(event.candidateType) : undefined,
      count: Number.isFinite(event && event.count) ? event.count : undefined
    };
    root.console.debug("[ZenFeed Plus]", safe);
    snapshot();
  }

  function recordEvaluation(result) {
    if (!enabled() || !result) return;
    counters.scanned += 1;
    const matched = result.matchedEvidence || [];
    if (matched.length) counters.detected += 1;
    if (matched.some(item => item.category === "sponsored")) counters.sponsoredDetected += 1;
    if (matched.some(item => item.category !== "sponsored")) counters.suggestionsDetected += 1;
    if (result.unknown) counters.unknownCandidates += 1;
    recentDecisions.push({
      decision: result.hide ? "hidden" : "visible",
      matchedRules: api.RuleDiagnostics.explain(result),
      ruleIds: (result.hide ? result.evidence : result.matchedEvidence || []).map(item => item.ruleId)
    });
    if (recentDecisions.length > 50) recentDecisions.shift();
    if (result.unknown) {
      emit({ event: "unknown_candidate", candidateType: result.candidateType });
    } else {
      snapshot();
    }
  }

  function recordHidden(evidence) {
    if (!enabled()) return;
    counters.hidden += 1;
    emit({ event: "hidden", ruleIds: (evidence || []).map(item => item.ruleId) });
  }

  function recordRestored(count) {
    if (!enabled()) return;
    counters.restored += Number.isFinite(count) ? count : 1;
    snapshot();
  }

  api.Diagnostics = Object.freeze({ enabled, enable, emit, recordEvaluation, recordHidden, recordRestored, snapshot });
})(typeof globalThis !== "undefined" ? globalThis : window);
