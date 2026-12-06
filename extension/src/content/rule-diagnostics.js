(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const reported = new Set();

  function explain(decision) {
    return (decision.hide ? decision.evidence : decision.matchedEvidence || []).map(item => ({
      ruleId: item.ruleId,
      reason: item.reason || null,
      source: item.source || null
    }));
  }

  function recordFailure(criterion) {
    if (reported.has(criterion)) return;
    reported.add(criterion);
    root.console.warn("ZenFeed Plus skipped a rule criterion", criterion);
  }

  api.RuleDiagnostics = Object.freeze({ explain, recordFailure, failures: () => [...reported] });
})(globalThis);
