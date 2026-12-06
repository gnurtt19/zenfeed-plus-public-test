(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const { validate, compare } = api.RuleValidator;
  const KEY = "zfp.rules";
  const bundled = api.BundledRules;

  function normalizeLabel(value) {
    return String(value || "").normalize("NFKC").replace(/[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, "")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }

  function select(stored, candidate = bundled, now = Date.now()) {
    const current = validate(stored?.bundle) ? stored.bundle : null;
    if (!validate(candidate)) return {
      bundle: current || (validate(bundled) ? bundled : null),
      updatedAt: current ? stored.updatedAt : null, status: "invalid"
    };
    if (current && compare(current.version, candidate.version) >= 0) return {
      bundle: current,
      updatedAt: stored.updatedAt,
      status: compare(current.version, candidate.version) > 0 ? "olderBundle" : "current"
    };
    return { bundle: candidate, updatedAt: now, status: current ? "updated" : "bundled" };
  }

  let active;
  let byCriterion;
  function activate(state) {
    const next = select(state).bundle;
    if (!next || active === next || active?.version === next.version) return false;
    active = next;
    byCriterion = new Map();
    for (const rule of active.rules) {
      if (!rule.enabled) continue;
      const labels = new Map(Object.values(rule.languages).flat().map(label => [normalizeLabel(label), label]));
      const entries = byCriterion.get(rule.criterion) || [];
      entries.push({ rule, labels });
      byCriterion.set(rule.criterion, entries);
    }
    return true;
  }

  activate(null);

  function matches(criterion, value, host) {
    const normalized = normalizeLabel(value);
    const result = [];
    for (const { rule, labels } of byCriterion?.get(criterion) || []) {
      if (rule.supportedHost.includes(host) && labels.has(normalized)) {
        result.push({ ruleId: rule.id, category: rule.category, matchedLabel: labels.get(normalized), reason: rule.evidence });
      }
    }
    return result;
  }

  api.RuleRegistry = Object.freeze({ KEY, normalizeLabel, select, activate, matches, active: () => active });
})(globalThis);
