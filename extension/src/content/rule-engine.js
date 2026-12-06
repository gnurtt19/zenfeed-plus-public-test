(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};

  function evaluate(card, settings, context = api.PostResolver.extractHeaderContext(card), host = "www.facebook.com") {
    const evidence = [];
    const seen = new Set();

    function match(criterion, item) {
      try {
        for (const result of api.RuleRegistry.matches(criterion, item.value, host)) {
          if (seen.has(result.ruleId)) continue;
          seen.add(result.ruleId);
          evidence.push({ ...result, source: item.source });
        }
      } catch {
        api.RuleDiagnostics.recordFailure(criterion);
      }
    }

    for (const item of context.headerLabels) {
      match(item.criterion || "headerLabel", item);
    }
    for (const item of context.moduleLabels || []) match(item.criterion, item);
    const enabled = settings.master ? evidence.filter(item => settings[item.category] === true) : [];
    const unknown = evidence.length === 0 && api.PostResolver.isUnknownStructuralCandidate(card);
    return {
      hide: enabled.length > 0, evidence: enabled, matchedEvidence: evidence, unknown,
      candidateType: unknown ? "unclassified_ad_structure" : null,
      moduleDiagnostic: context.moduleDiagnostic || null
    };
  }

  api.RuleEngine = Object.freeze({ evaluate });
})(globalThis);
