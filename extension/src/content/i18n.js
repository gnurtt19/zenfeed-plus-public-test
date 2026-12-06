(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const MESSAGES = Object.freeze({
    en: Object.freeze({ hidden: "Hidden by ZenFeed Plus", unknown: "Unclassified Facebook post candidate" }),
    vi: Object.freeze({ hidden: "Đã ẩn bởi ZenFeed Plus", unknown: "Bài viết Facebook chưa phân loại" })
  });

  function getLanguage(settings) {
    return settings && settings.language === "vi" ? "vi" : "en";
  }

  function message(key, settings) {
    const language = getLanguage(settings);
    return MESSAGES[language][key] || MESSAGES.en[key] || "";
  }

  api.I18n = Object.freeze({ MESSAGES, getLanguage, message });
})(typeof globalThis !== "undefined" ? globalThis : window);
