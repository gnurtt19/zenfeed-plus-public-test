(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};

  const DEFAULTS = Object.freeze({
    master: true,
    sponsored: true,
    suggestedPosts: true,
    people: true,
    groups: true,
    pages: true,
    stories: true,
    language: "en"
  });
  const STORAGE_KEYS = Object.freeze({
    master: "extensionEnabled",
    sponsored: "filterSponsored",
    suggestedPosts: "filterSuggestedPosts",
    people: "filterPeopleYouMayKnow",
    groups: "filterSuggestedGroups",
    pages: "filterSuggestedPages",
    stories: "filterSuggestedStories",
    language: "language"
  });
  const KEYS_BY_STORAGE = Object.freeze(Object.fromEntries(Object.entries(STORAGE_KEYS).map(([internal, stored]) => [stored, internal])));

  function normalize(raw) {
    const value = Object.assign({}, DEFAULTS);
    if (!raw || typeof raw !== "object") return value;
    for (const [internal, storageKey] of Object.entries(STORAGE_KEYS)) {
      const rawValue = Object.prototype.hasOwnProperty.call(raw, storageKey) ? raw[storageKey] : raw[internal];
      if (internal === "language") {
        if (rawValue === "en" || rawValue === "vi") value.language = rawValue;
      } else if (typeof rawValue === "boolean") {
        value[internal] = rawValue;
      }
    }
    return value;
  }

  function readStored(callback) {
    const storage = root.chrome && root.chrome.storage && root.chrome.storage.local;
    if (!storage || typeof storage.get !== "function") {
      callback(Object.assign({}, DEFAULTS));
      return;
    }
    try {
      storage.get(Object.values(STORAGE_KEYS), raw => callback(normalize(raw)));
    } catch (error) {
      callback(Object.assign({}, DEFAULTS));
    }
  }

  function subscribe(onChange) {
    const changes = root.chrome && root.chrome.storage && root.chrome.storage.onChanged;
    if (!changes || typeof changes.addListener !== "function") return () => {};
    const listener = (changed, areaName) => {
      if (areaName && areaName !== "local") return;
      const patch = {};
      for (const [stored, change] of Object.entries(changed || {})) {
        const internal = KEYS_BY_STORAGE[stored];
        if (!internal || !change) continue;
        patch[internal] = change.newValue;
      }
      if (Object.keys(patch).length) onChange(patch);
    };
    changes.addListener(listener);
    return () => changes.removeListener && changes.removeListener(listener);
  }

  api.Settings = Object.freeze({ DEFAULTS, STORAGE_KEYS, normalize, read: readStored, subscribe });
})(typeof globalThis !== "undefined" ? globalThis : window);
