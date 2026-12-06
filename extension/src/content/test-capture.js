(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const SESSION_MS = 10 * 60 * 1000;
  const PICK_MS = 20000;
  const MAX_EVENTS = 64;
  const PRESS_EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup"];
  const FILTERS = ["master", "sponsored", "suggestedPosts", "groups", "pages", "people", "stories"];
  const ISSUES = new Set(["missed", "incorrectly_hidden", "other"]);
  const CATEGORIES = new Set([...FILTERS.slice(1), "unknown"]);
  const PHASES = new Set(["initial", "mutation", "hydration", "reconcile", "settings", "navigation", "tester"]);
  const REASONS = new Set(["hidden", "filter_off", "no_rule_match", "unknown_ad_structure", "unsafe_container", "incomplete_card"]);
  const MODULE_CATEGORIES = new Set(["groups", "pages", "people"]);
  const MODULE_REASONS = new Set(["matched", "missing_controls", "missing_card_structure", "ambiguous_container",
    "contains_organic_content", "missing_header_label", "missing_entity_links", "missing_heading", "not_recommendation"]);
  const MATCH_SOURCES = new Set(["header_text", "header_aria_label", "header_title",
    "post_header_label_reference", "post_header_ad_link", "post_header_ad_badge",
    "post_header_ad_disclosure", "paid_placement_markers", "heading_and_group_links", "heading_and_page_controls",
    "heading_and_friend_controls", "heading_and_people_controls", "heading_and_people_links",
    "heading_and_person_cards", "heading_and_group_controls", "heading_and_page_links", "heading_and_recommendation_structure"]);
  const CRITERIA = new Set(["headerLabel", "headerAdLink", "headerAdDestination", "adStructure", "groupsModule", "pagesModule", "peopleModule"]);
  const TAGS = new Set(["a", "article", "aside", "button", "div", "h1", "h2", "h3", "h4", "h5",
    "h6", "header", "li", "main", "section", "span", "ul"]);
  const ROLES = new Set(["article", "button", "complementary", "feed", "group", "heading", "link", "list", "listitem", "main", "region"]);
  const ATTRIBUTES = ["aria-label", "aria-labelledby", "aria-posinset", "aria-roledescription",
    "data-pagelet", "data-ad-preview", "data-ad-comet-preview", "data-ad-rendering-role", "data-virtualized", "data-visualcompletion", "attributionsrc", "target", "rel"];
  const COUNT_SELECTORS = {
    headings: "h1,h2,h3,h4,h5,h6,[role=heading]",
    links: "a[href]",
    buttons: "button,[role=button]",
    articles: "article,[role=article]",
    lists: "ul,ol,[role=list]"
  };
  const PAGE_LANGUAGES = new Set(["de", "en", "es", "fr", "ja", "ko", "pt", "vi", "zh"]);
  const PLATFORMS = new Map([
    ["Windows", "windows"], ["macOS", "macos"], ["Chrome OS", "chromeos"],
    ["Android", "android"], ["iOS", "ios"], ["Linux", "linux"]
  ]);
  const LEGACY_PLATFORMS = [
    [/\b(?:iPhone|iPad|iPod)\b/i, "ios"], [/\bAndroid\b/i, "android"],
    [/\bCrOS\b/i, "chromeos"], [/\bWindows\b/i, "windows"],
    [/\bMacintosh\b/i, "macos"], [/\bLinux\b/i, "linux"]
  ];
  const TOTAL_FIELDS = ["scanned", "sponsoredDetected", "sponsoredHidden", "suggestedDetected", "suggestedHidden",
    "suggestedPostsHidden", "groupsHidden", "pagesHidden", "peopleHidden", "currentlyHidden", "sidebarHidden"];

  function version(value) {
    return typeof value === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value) ? value : null;
  }

  function browserMajor(value) {
    const major = typeof value === "string" && /^([1-9]\d{0,3})(?:\.\d{1,12}){0,3}$/.exec(value)?.[1];
    return major ? Number(major) : null;
  }

  function browserEnvironment(navigator) {
    const hints = navigator?.userAgentData;
    const brands = Array.isArray(hints?.brands) ? hints.brands : [];
    const brandMajor = name => browserMajor(brands.find(entry => entry?.brand === name)?.version);
    const ua = typeof navigator?.userAgent === "string" ? navigator.userAgent.slice(0, 1024) : "";
    const edgeMajor = brandMajor("Microsoft Edge") || browserMajor(ua.match(/\bEdg(?:A|iOS)?\/([1-9]\d{0,3})(?=[.\s]|$)/)?.[1]);
    const chromeMajor = brandMajor("Google Chrome");
    const chromiumMajor = brandMajor("Chromium") ||
      browserMajor(ua.match(/\b(?:Chrome|Chromium)\/([1-9]\d{0,3})(?=[.\s]|$)/)?.[1]);
    return {
      browserFamily: edgeMajor ? "edge" : chromeMajor ? "chrome" : chromiumMajor ? "chromium" : "other",
      browserMajor: edgeMajor || chromeMajor || chromiumMajor,
      chromiumMajor: chromiumMajor || chromeMajor,
      platformFamily: PLATFORMS.get(hints?.platform) || LEGACY_PLATFORMS.find(([pattern]) => pattern.test(ua))?.[1] || "other"
    };
  }

  function describeNode(node) {
    const tag = node.localName;
    const role = node.getAttribute("role");
    return {
      tag: TAGS.has(tag) ? tag : "other",
      role: ROLES.has(role) ? role : null,
      attributes: ATTRIBUTES.filter(name => node.hasAttribute(name))
    };
  }

  function shape(node, includePath = false) {
    if (!node || node.nodeType !== 1) return null;
    const result = describeNode(node);
    if (!includePath) return result;
    result.ancestors = [];
    for (let current = node.parentElement; current && result.ancestors.length < 16; current = current.parentElement) {
      if (current === node.ownerDocument.body) break;
      result.ancestors.push(describeNode(current));
    }
    const counters = {};
    for (const key of Object.keys(COUNT_SELECTORS)) counters[key] = 0;
    // Cap both traversal and values. Only this user-selected area is sampled.
    const walker = node.ownerDocument.createTreeWalker(node, 1);
    let traversed = 0;
    for (; traversed < 160; traversed += 1) {
      const element = walker.nextNode();
      if (!element) break;
      for (const [key, selector] of Object.entries(COUNT_SELECTORS)) {
        if (counters[key] < 12 && element.matches(selector)) counters[key] += 1;
      }
    }
    result.sample = { ...counters, capped: traversed === 160 };
    return result;
  }

  function moduleDiagnostic(context) {
    const signal = context?.moduleDiagnostic;
    if (!MODULE_CATEGORIES.has(signal?.category) || !MODULE_REASONS.has(signal?.reason)) return null;
    return { category: signal.category, reason: signal.reason };
  }

  function safeDecision({ card, context, result, phase, skipped }) {
    const knownRules = api.RuleRegistry.active()?.rules || [];
    const matched = result?.matchedEvidence || [];
    const reason = skipped || (result?.hide ? "hidden" : matched.length ? "filter_off" :
      result?.unknown ? "unknown_ad_structure" : "no_rule_match");
    const rules = [];
    for (const item of matched) {
      const rule = knownRules.find(entry => entry.id === item.ruleId);
      if (!rule || !CATEGORIES.has(rule.category)) continue;
      rules.push({ id: rule.id, category: rule.category, applied: !!result.evidence?.some(entry => entry.ruleId === rule.id),
        source: MATCH_SOURCES.has(item.source) ? item.source : null });
      if (rules.length === 8) break;
    }
    return {
      phase: PHASES.has(phase) ? phase : "initial",
      reason: REASONS.has(reason) ? reason : "no_rule_match",
      card: shape(card),
      header: !!context?.hasHeader,
      body: !!context?.body,
      labelledReferences: Math.min(8, context?.referenceIds?.size || 0),
      module: moduleDiagnostic(context),
      adSignals: ["disclosure", "trackingOnlyLink", "unresolvedReference", "vectorLabel"].filter(signal =>
        context?.adDiagnostic?.[signal] === true),
      rules
    };
  }

  function create(options) {
    const doc = options.document;
    const now = options.now || Date.now;
    let session;
    let expiry;
    let selectionTimer;
    let pickExpiresAt;
    let noticeTimer;
    let notice;
    let picked;

    function removeNotice() {
      root.clearTimeout(noticeTimer);
      notice?.remove();
      notice = undefined;
    }

    function showNotice(text, duration) {
      removeNotice();
      notice = doc.createElement("div");
      notice.className = "zfp-diagnostic-notice";
      notice.setAttribute("role", "status");
      notice.textContent = text;
      (doc.body || doc.documentElement).append(notice);
      if (duration) noticeTimer = root.setTimeout(removeNotice, duration);
    }

    function stopPicking() {
      if (selectionTimer === undefined) return;
      root.clearTimeout(selectionTimer);
      selectionTimer = undefined;
      pickExpiresAt = undefined;
      removeNotice();
    }

    function stop() {
      stopPicking();
      removeNotice();
      root.clearTimeout(expiry);
      session = undefined;
      picked = undefined;
    }

    function active() {
      if (session && now() >= session.expiresAt) stop();
      return !!session;
    }

    function picking() {
      if (selectionTimer === undefined) return false;
      if (now() < pickExpiresAt) return true;
      stopPicking();
      return false;
    }

    function onVisibility() {
      if (doc.hidden) stopPicking();
    }

    function onPress(event) {
      if (!picking() || !event.isTrusted || event.button !== 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    function onEscape(event) {
      if (!picking() || event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      stopPicking();
    }

    function onPick(event) {
      if (!picking() || !event.isTrusted || event.button !== 0) return;
      const origin = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      if (!origin || !active() || !options.isFeed()) {
        stopPicking();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      stopPicking();
      let candidate;
      let expectedDecision = null;
      let previewFailed = false;
      try {
        candidate = options.resolve(origin);
        if (candidate) expectedDecision = safeDecision(options.preview(candidate));
      } catch {
        previewFailed = true;
      }
      const inSidebar = !!options.inSidebar?.(origin);
      picked = {
        area: inSidebar ? "sidebar" : "feed",
        resolved: !!candidate,
        target: shape(origin, true),
        card: shape(candidate, true),
        hiddenByZenFeed: !!candidate?.classList?.contains("zfp-hidden"),
        expectedDecision, previewFailed
      };
      showNotice("Đã chọn thẻ · Card selected", 1800);
    }

    function record(event) {
      if (!active()) return;
      const decision = safeDecision(event);
      session.counts[decision.reason] = (session.counts[decision.reason] || 0) + 1;
      if (decision.module) {
        const key = decision.module.category + "." + decision.module.reason;
        session.moduleCounts[key] = (session.moduleCounts[key] || 0) + 1;
      }
      session.events.push({ atMs: Math.max(0, now() - session.startedAt), ...decision });
      if (session.events.length > MAX_EVENTS) session.events.shift();
    }

    function status() {
      const running = active();
      const choosing = running && picking();
      return { ok: true, active: running, picking: choosing,
        selected: running && !!picked, ...(running ? { expiresAt: session.expiresAt } : {}),
        ...(choosing ? { pickExpiresAt } : {}) };
    }

    function report(message) {
      const snapshot = options.snapshot();
      const settings = options.settings();
      const pageLanguage = doc.documentElement?.lang?.split("-")[0]?.toLowerCase();
      return {
        schemaVersion: 1,
        extensionVersion: version(options.extensionVersion),
        ruleVersion: version(api.RuleRegistry.active()?.version),
        surface: "newsFeed",
        pageLanguage: PAGE_LANGUAGES.has(pageLanguage) ? pageLanguage : "other",
        environment: browserEnvironment(root.navigator),
        elapsedSeconds: Math.max(0, Math.floor((now() - session.startedAt) / 1000)),
        issue: ISSUES.has(message.issue) ? message.issue : "other",
        category: CATEGORIES.has(message.category) ? message.category : "unknown",
        engineState: ["active", "paused", "loading"].includes(snapshot.status) ? snapshot.status : "unknown",
        filters: Object.fromEntries(FILTERS.map(key => [key, settings[key] === true])),
        totals: Object.fromEntries(TOTAL_FIELDS.map(key => [key,
          Number.isSafeInteger(snapshot[key]) && snapshot[key] >= 0 ? snapshot[key] : 0])),
        counts: { ...session.counts },
        moduleCounts: { ...session.moduleCounts },
        ruleErrors: (api.RuleDiagnostics?.failures() || []).filter(criterion => CRITERIA.has(criterion)),
        recentDecisions: session.events.slice(),
        selection: picked || null
      };
    }

    function handle(message) {
      if (!options.isFeed()) {
        stop();
        return { ok: false, reason: "not_feed" };
      }
      if (message.type === "zfp.debug.status") return status();
      if (message.type === "zfp.debug.stop") {
        stop();
        return status();
      }
      if (message.type === "zfp.debug.start") {
        if (active()) return status();
        const startedAt = now();
        session = { startedAt, expiresAt: startedAt + SESSION_MS, events: [], counts: {}, moduleCounts: {} };
        expiry = root.setTimeout(stop, SESSION_MS);
        try {
          options.scan();
        } catch {
          stop();
          return { ok: false, reason: "unavailable" };
        }
        return status();
      }
      if (!active()) return { ok: false, reason: "inactive" };
      if (message.type === "zfp.debug.pick") {
        stopPicking();
        pickExpiresAt = now() + PICK_MS;
        selectionTimer = root.setTimeout(stopPicking, PICK_MS);
        showNotice("Chọn một thẻ · Select a card · Esc");
        return status();
      }
      if (message.type === "zfp.debug.report") return { ...status(), report: report(message) };
      return { ok: false, reason: "unavailable" };
    }

    // Register before the page's document listeners. Work only while the tester
    // has explicitly armed the one-click picker.
    for (const type of PRESS_EVENTS) root.addEventListener(type, onPress, { capture: true, passive: false });
    root.addEventListener("click", onPick, true);
    root.addEventListener("keydown", onEscape, true);
    doc.addEventListener("visibilitychange", onVisibility);

    function dispose() {
      stop();
      for (const type of PRESS_EVENTS) root.removeEventListener(type, onPress, true);
      root.removeEventListener("click", onPick, true);
      root.removeEventListener("keydown", onEscape, true);
      doc.removeEventListener("visibilitychange", onVisibility);
    }

    return Object.freeze({ handle, record, stop, stopPicking, dispose });
  }

  api.TestCapture = Object.freeze({ create });
})(globalThis);
