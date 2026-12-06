(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const HOSTS = ["facebook.com", "www.facebook.com"];
  const LIMIT_BYTES = 32768;
  const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
  const TOKEN = /^[a-z][a-z0-9.-]{0,79}$/;
  const LABEL = /^[\p{L}\p{M}\p{N} .,'’!?&()/-]+$/u;
  const CRITERIA = {
    // Keep `people` here so a stored 1.2.0 last-known-good bundle remains valid.
    headerLabel: ["sponsored", "suggestedPosts", "people", "stories"],
    headerAdLink: ["sponsored"],
    headerAdDestination: ["sponsored"],
    adStructure: ["sponsored"],
    groupsModule: ["groups"],
    pagesModule: ["pages"],
    peopleModule: ["people"]
  };

  const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

  function shape(value, keys) {
    return value !== null && typeof value === "object" && !Array.isArray(value) &&
      Object.keys(value).length === keys.length && keys.every(key => hasOwn(value, key));
  }

  function version(value) {
    return typeof value === "string" && VERSION.test(value);
  }

  function compare(a, b) {
    const left = a.split(".").map(Number);
    const right = b.split(".").map(Number);
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
  }

  function languages(value) {
    if (!value || typeof value !== "object" || Array.isArray(value) || !hasOwn(value, "en") || !hasOwn(value, "vi")) return false;
    const keys = Object.keys(value);
    return keys.length <= 16 && keys.every(key => /^[a-z]{2}$/.test(key) &&
      Array.isArray(value[key]) && value[key].length > 0 && value[key].length <= 16 &&
      value[key].every(label => typeof label === "string" && label.length <= 64 && LABEL.test(label)));
  }

  function validRule(rule, bundleVersion) {
    if (!shape(rule, ["id", "category", "surface", "supportedHost", "criterion", "evidence",
      "targetContainer", "confidence", "languages", "version", "fixture", "enabled"])) return false;
    if (!hasOwn(CRITERIA, rule.criterion) || !CRITERIA[rule.criterion].includes(rule.category)) return false;
    const module = rule.criterion === "groupsModule" || rule.criterion === "pagesModule" || rule.criterion === "peopleModule";
    return typeof rule.id === "string" && TOKEN.test(rule.id) && rule.surface === "newsFeed" &&
      Array.isArray(rule.supportedHost) && rule.supportedHost.length > 0 && rule.supportedHost.length <= HOSTS.length &&
      new Set(rule.supportedHost).size === rule.supportedHost.length && rule.supportedHost.every(host => HOSTS.includes(host)) &&
      rule.evidence === rule.criterion && rule.targetContainer === (module ? "module" : "card") &&
      rule.confidence === "high" && languages(rule.languages) && version(rule.version) &&
      compare(rule.version, bundleVersion) <= 0 && typeof rule.fixture === "string" &&
      TOKEN.test(rule.fixture) && typeof rule.enabled === "boolean";
  }

  function validate(value) {
    if (!shape(value, ["schemaVersion", "version", "changelog", "rules"]) ||
        value.schemaVersion !== 1 || !version(value.version)) return false;
    if (!Array.isArray(value.rules) || value.rules.length < 1 || value.rules.length > 64 ||
        !Array.isArray(value.changelog) || value.changelog.length > 20 ||
        !value.changelog.every(line => typeof line === "string" && line.length <= 240)) return false;
    if (!value.rules.every(rule => validRule(rule, value.version))) return false;
    return new Set(value.rules.map(rule => rule.id)).size === value.rules.length &&
      new TextEncoder().encode(JSON.stringify(value)).length <= LIMIT_BYTES;
  }

  api.RuleValidator = Object.freeze({ validate, compare });
})(globalThis);
