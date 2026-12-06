(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const DISCLOSURE_SELECTOR = 'a[href*="/ads/about"]';
  const STRUCTURAL_SELECTOR = 'article,[role="article"],[data-ad-rendering-role]';
  const ROW_SELECTOR = '[aria-posinset]';
  const REGION_SELECTOR = ':is([role="region"],section):is([aria-label],[aria-labelledby],[aria-roledescription])';
  const CANDIDATE_SELECTOR = 'article,[role="article"],[data-ad-rendering-role],[data-virtualized],[data-pagelet^="FeedUnit"],' +
    ROW_SELECTOR + "," + REGION_SELECTOR + "," + DISCLOSURE_SELECTOR;
  const ARTICLE_SELECTOR = 'article,[role="article"]';
  const AD_STRUCTURE_SELECTOR = '[data-ad-rendering-role]';
  const VIRTUALIZED_SELECTOR = '[data-virtualized]';
  const FEED_UNIT_SELECTOR = '[data-pagelet^="FeedUnit"]';
  const FEED_BOUNDARY_SELECTOR = '[role="feed"]';
  const HEADER_ROOT_SELECTOR = 'header,[role="heading"],h1,h2,h3,h4,h5,h6';
  const MARKED_BODY_SELECTOR = '[data-ad-preview="message"],[data-ad-comet-preview="message"]';
  const BODY_SELECTOR = MARKED_BODY_SELECTOR + ',[data-ad-rendering-role="story_message"]';
  const AD_PROFILE = '[data-ad-rendering-role="profile_name"]';
  const AD_MESSAGE = '[data-ad-rendering-role="story_message"]';
  const AD_CTA = '[data-ad-rendering-role^="cta-"]';
  const HEADER_BADGE_SELECTOR = 'a,[role="link"],span,b,strong,small,[aria-label],[aria-labelledby],[title],svg,svg use';
  const MAX_BADGE_NODES = 24;
  const SCOPE_GUARD = '[role="complementary"],aside,[role="dialog"],[role="navigation"],nav';
  const CARD_BOUNDARY = ARTICLE_SELECTOR + "," + VIRTUALIZED_SELECTOR + "," + FEED_UNIT_SELECTOR;
  const MAX_MODULE_LINKS = 64;
  const MODULE_RULES = Object.freeze([
    { category: "groups", criterion: "groupsModule" },
    { category: "pages", criterion: "pagesModule" },
    { category: "people", criterion: "peopleModule" }
  ]);
  const MODULE_REASONS = Object.freeze([
    "matched", "missing_controls", "missing_card_structure", "ambiguous_container",
    "contains_organic_content", "missing_header_label"
  ]);
  const MODULE_ROLEDESCRIPTIONS = new Set([
    "suggestion", "suggestions", "recommendation", "recommendations",
    "suggestion module", "recommendation module", "suggested content"
  ]);
  const RESERVED_PROFILE_PATHS = new Set([
    "about", "ads", "business", "events", "friends", "groups", "help", "home.php",
    "login", "marketplace", "messages", "pages", "people", "photo", "photos", "reel",
    "reels", "search", "settings", "story.php", "watch"
  ]);
  const OWN_CLASS = "zfp-hidden";

  function isElement(node) {
    return !!node && node.nodeType === 1;
  }

  function matches(node, selector) {
    return isElement(node) && typeof node.matches === "function" && node.matches(selector);
  }

  function closestAncestor(node, selector) {
    let current = isElement(node) ? node : node && node.parentElement;
    while (current && current !== root.document) {
      if (matches(current, selector)) return current;
      current = current.parentElement;
    }
    return null;
  }

  function singleContentChild(row) {
    if (row.childElementCount !== 1) return null;
    let child = row.firstElementChild;
    for (let depth = 0; child && depth < 5; depth += 1) {
      if (child.matches(CARD_BOUNDARY)) return child.querySelector(ROW_SELECTOR) ? null : child;
      if (child.matches(SCOPE_GUARD + "," + FEED_BOUNDARY_SELECTOR + "," + ROW_SELECTOR) || child.childElementCount !== 1) break;
      child = child.firstElementChild;
    }
    return null;
  }

  // Home Feed can expose numbered rows under main without an ARIA feed.
  // Reject nested cards, other lists and secondary surfaces before using this boundary.
  function isMainFeedRow(row) {
    if (!matches(row, ROW_SELECTOR) || !/^[1-9]\d{0,7}$/.test(row.getAttribute("aria-posinset"))) return false;
    const boundary = row.parentElement?.closest(
      'main,[role="main"],[role="list"],[role="listbox"],[role="grid"],[role="tree"],' +
      SCOPE_GUARD + "," + CARD_BOUNDARY + "," + ROW_SELECTOR
    );
    return matches(boundary, 'main,[role="main"]') && !row.closest(SCOPE_GUARD);
  }

  function isPositionedRow(row) {
    if (!matches(row, ROW_SELECTOR) || !/^[1-9]\d{0,7}$/.test(row.getAttribute("aria-posinset")) ||
        row.closest(SCOPE_GUARD + "," + ARTICLE_SELECTOR)) return false;
    if (singleContentChild(row)) return true;
    // A bare positioned row can sit under layout wrappers. Mixed rows keep
    // their individually resolved children.
    if (row.querySelector(CARD_BOUNDARY + "," + ROW_SELECTOR + "," + FEED_BOUNDARY_SELECTOR)) return false;
    let parent = row.parentElement;
    for (let depth = 0; parent && depth < 4; depth += 1, parent = parent.parentElement) {
      if (matches(parent, FEED_BOUNDARY_SELECTOR)) return true;
      if (matches(parent, CARD_BOUNDARY + "," + ROW_SELECTOR)) break;
    }
    return isMainFeedRow(row);
  }

  function isExplicitModule(element) {
    if (!matches(element, REGION_SELECTOR) || element.closest(SCOPE_GUARD + "," + ARTICLE_SELECTOR)) return false;
    const description = api.RuleRegistry.normalizeLabel(element.getAttribute("aria-roledescription"));
    if (description && MODULE_ROLEDESCRIPTIONS.has(description)) return true;
    let parent = element.parentElement;
    for (let depth = 0; parent && depth < 4; depth += 1, parent = parent.parentElement) {
      if (matches(parent, SCOPE_GUARD + "," + ARTICLE_SELECTOR)) return false;
      if (matches(parent, FEED_BOUNDARY_SELECTOR)) return true;
      if (matches(parent, ROW_SELECTOR) && /^[1-9]\d{0,7}$/.test(parent.getAttribute("aria-posinset"))) return true;
      if (matches(parent, VIRTUALIZED_SELECTOR + "," + FEED_UNIT_SELECTOR)) return true;
    }
    return false;
  }

  function resolveCard(node) {
    let current = isElement(node) ? node : node?.parentElement;
    let outerArticle = null;
    let nearestVirtualized = null;
    let nearestFeedUnit = null;
    let adAnchor = null;
    let slot = null;
    let module = null;
    let directRow = null;
    while (current && current !== root.document.documentElement) {
      if (matches(current, SCOPE_GUARD)) return null;
      if (matches(current, FEED_BOUNDARY_SELECTOR)) break;
      if (matches(current.parentElement, FEED_BOUNDARY_SELECTOR)) directRow = current;
      if (!nearestVirtualized && matches(current, VIRTUALIZED_SELECTOR)) nearestVirtualized = current;
      if (!nearestFeedUnit && matches(current, FEED_UNIT_SELECTOR)) nearestFeedUnit = current;
      if (!adAnchor && matches(current, AD_STRUCTURE_SELECTOR)) adAnchor = current;
      if (!module && isExplicitModule(current)) module = current;
      if (matches(current, ARTICLE_SELECTOR)) outerArticle = current;
      if (!slot && matches(current, ROW_SELECTOR) && isPositionedRow(current)) slot = current;
      current = current.parentElement;
    }
    if (slot && !outerArticle?.contains(slot)) return slot;
    if (module) {
      const boundary = nearestVirtualized || nearestFeedUnit;
      if (boundary && boundary.contains(module) && boundary.childElementCount === 1) return boundary;
      return module;
    }
    if (nearestVirtualized) {
      if (outerArticle?.contains(nearestVirtualized)) return outerArticle;
      return nearestVirtualized;
    }
    if (nearestFeedUnit) return nearestFeedUnit;
    if (outerArticle) return outerArticle;
    if (directRow && isUnmarkedDisclosureRow(directRow)) return directRow;
    return adAnchor ? findActionContainer(adAnchor) : null;
  }

  function exactActionKind(value) {
    const normalized = String(value || "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
    if (["like", "unlike", "thích", "bỏ thích"].includes(normalized)) return "like";
    if (["comment", "bình luận", "viết bình luận"].includes(normalized)) return "comment";
    if (["share", "chia sẻ"].includes(normalized)) return "share";
    return "";
  }

  function hasPostHeader(container) {
    if (!isElement(container)) return false;
    if (matches(container, HEADER_ROOT_SELECTOR)) return true;
    return container.querySelector(HEADER_ROOT_SELECTOR) !== null;
  }

  function hasActionBar(container) {
    if (!isElement(container)) return false;
    const groups = [];
    if (matches(container, '[role="group"]')) groups.push(container);
    for (const group of container.querySelectorAll('[role="group"]')) groups.push(group);
    let qualifyingGroups = 0;
    for (const group of groups) {
      const actions = new Set();
      const controls = [];
      if (matches(group, 'button,[role="button"]')) controls.push(group);
      for (const control of group.querySelectorAll('button,[role="button"]')) controls.push(control);
      for (const control of controls) {
        const label = control.getAttribute("aria-label") || control.getAttribute("title") || "";
        const kind = exactActionKind(label);
        if (kind) actions.add(kind);
      }
      if (actions.size >= 2) qualifyingGroups += 1;
    }
    return qualifyingGroups === 1;
  }

  function findActionContainer(node) {
    let current = isElement(node) ? node : node && node.parentElement;
    for (let depth = 0; current && current !== root.document.body && depth < 14; depth += 1) {
      if (matches(current, FEED_BOUNDARY_SELECTOR)) break;
      const nestedArticles = current.querySelectorAll(ARTICLE_SELECTOR).length;
      if (matches(current, ARTICLE_SELECTOR) || nestedArticles === 0) {
        if (hasPostHeader(current) && hasActionBar(current)) return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  function isHiddenLabelNode(element) {
    return element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true" ||
      element.style?.display === "none" || element.style?.visibility === "hidden";
  }

  function isNavigationalLabel(element) {
    const link = element.closest("a[href]");
    const href = link?.getAttribute("href").trim();
    return !!href && href !== "#";
  }

  function isTrackingOnlyByline(element) {
    const href = element.closest("a[href]")?.getAttribute("href").trim();
    if (!href || !href.startsWith("?") || href.includes("#") || href.length > 4096) return false;
    const keys = [...new URLSearchParams(href).keys()];
    return keys.length > 0 && keys.length <= 6 && keys.every(key => /^(?:__cft__\[\d+\]|__tn__)$/.test(key));
  }

  function headerTextValues(headerRoot, out) {
    if (!isElement(headerRoot)) return;
    // Keep author links, post timestamps and decorative fragments out of header text evidence.
    for (const element of [headerRoot, ...headerRoot.querySelectorAll("*")]) {
      if (element.children.length || isNavigationalLabel(element) || element.closest(AD_PROFILE)) continue;
      let hidden = false;
      for (let current = element; current; current = current.parentElement) {
        if (isHiddenLabelNode(current)) { hidden = true; break; }
        if (current === headerRoot) break;
      }
      const value = !hidden && element.textContent.trim();
      if (value && value.length <= 64) out.push({ value, source: "header_text" });
    }
    if (isNavigationalLabel(headerRoot) || headerRoot.closest(AD_PROFILE) || isHiddenLabelNode(headerRoot)) return;
    const ariaLabel = headerRoot.getAttribute("aria-label")?.trim();
    if (ariaLabel && ariaLabel.length <= 64) out.push({ value: ariaLabel, source: "header_aria_label" });
    const title = headerRoot.getAttribute("title")?.trim();
    if (title && title.length <= 64) out.push({ value: title, source: "header_title" });
  }

  function isInsideNestedCard(element, card) {
    let current = element && element.parentElement;
    while (current && current !== card) {
      if (matches(current, CARD_BOUNDARY + "," + ROW_SELECTOR)) return true;
      current = current.parentElement;
    }
    return false;
  }

  function before(element, next) {
    return !!(element.compareDocumentPosition(next) & 4);
  }

  function labelReferences(element, ids, card, diagnostic) {
    const raw = element.getAttribute("aria-labelledby");
    if (!raw || raw.length > 320) return "";
    const refs = raw.trim().split(/\s+/).filter(Boolean);
    if (refs.length > 4) return "";
    for (const id of refs) ids.add(id);
    const parts = [];
    for (const id of refs) {
      const target = element.ownerDocument.getElementById(id);
      if (!target) {
        diagnostic.unresolvedReference = true;
        return "";
      }
      if (target.contains(card) || target.textContent.length > 64) return "";
      parts.push(target.textContent.trim());
    }
    return parts.join(" ");
  }

  function isPostHeaderBadge(element, heading, body, scope) {
    if (!heading || element.closest(SCOPE_GUARD + "," + AD_PROFILE) || isInsideNestedCard(element, scope)) return false;
    if (body && (!before(element, body) || body.contains(element) || element.contains(body))) return false;
    if (matches(heading, "header")) return element !== heading && heading.contains(element);
    if (heading === element || element.contains(heading)) return false;
    if (heading.contains(element)) return matches(element, 'svg,svg use,[aria-label],[aria-labelledby]') || disclosureLink(element);
    if (!before(heading, element)) return false;
    const titleRow = heading.parentElement;
    for (let header = element.parentElement, depth = 0; header && header !== scope && depth < 9;
        header = header.parentElement, depth += 1) {
      if (!header.contains(heading)) continue;
      if (body) return !header.contains(body);
      return header === titleRow || header === titleRow?.parentElement || matches(header, "header");
    }
    const singleRow = matches(scope, CARD_BOUNDARY) || matches(scope.parentElement, FEED_BOUNDARY_SELECTOR);
    return singleRow && element.parentElement === scope && heading.parentElement === scope && body?.parentElement === scope;
  }

  function disclosureLink(element) {
    if (element.localName !== "a") return false;
    const href = element.getAttribute("href");
    if (!href || !href.includes("/ads/about")) return false;
    try {
      const url = new URL(href, "https://www.facebook.com/");
      return url.protocol === "https:" && !url.username && !url.password &&
        /^(?:www\.)?facebook\.com$/i.test(url.host) && /^\/ads\/about\/?$/.test(url.pathname);
    } catch {
      return false;
    }
  }

  function isUnmarkedDisclosureRow(row) {
    const links = row.querySelectorAll(DISCLOSURE_SELECTOR);
    if (links.length !== 1 || !disclosureLink(links[0]) ||
        row.querySelector(CARD_BOUNDARY + "," + ROW_SELECTOR + "," + FEED_BOUNDARY_SELECTOR)) return false;
    const bodies = row.querySelectorAll(BODY_SELECTOR);
    if (bodies.length !== 1) return false;
    const body = bodies[0];
    const headers = [...row.querySelectorAll(HEADER_ROOT_SELECTOR + "," + AD_PROFILE)].filter(element =>
      before(element, body) && !element.contains(body) && !element.closest(SCOPE_GUARD));
    const header = headers[0];
    return !!header && headers.every(element => element === header || header.contains(element)) &&
      isPostHeaderBadge(links[0], header, body, row);
  }

  function badgeText(element, computedVisibility) {
    let result = "";
    let remaining = MAX_BADGE_NODES;
    function visit(node) {
      if (remaining-- <= 0 || result.length > 64) return;
      if (node.nodeType === 3) result += node.nodeValue;
      if (node.nodeType !== 1 || isHiddenLabelNode(node)) return;
      if (computedVisibility && node !== element && node.hasAttribute("class") && !computedVisibility(node)) return;
      for (let child = node.firstChild; child && remaining > 0; child = child.nextSibling) visit(child);
    }
    visit(element);
    return remaining > 0 && result.length <= 64 ? result : "";
  }

  function svgLabel(element, referenceIds) {
    let source;
    if (element.localName === "svg") {
      source = element;
    } else if (element.localName === "use" && element.ownerSVGElement) {
      const href = element.getAttribute("href") || element.getAttribute("xlink:href");
      if (!href || !/^#[^\s#]{1,80}$/.test(href)) return "";
      const id = href.slice(1);
      referenceIds.add(id);
      const symbol = element.ownerDocument.getElementById(id);
      if (symbol?.localName !== "symbol" || !symbol.ownerSVGElement) return "";
      source = symbol;
    }
    const value = source?.querySelector("title")?.textContent || source?.querySelector("text")?.textContent || "";
    return value.length <= 64 ? value : "";
  }

  function headerBadgeValues(scope, card, heading, body, referenceIds, out, diagnostic) {
    if (!heading) return;
    let styleBudget = 8;
    const visibility = new WeakMap();
    const host = root.location?.hostname === "facebook.com" ? "facebook.com" : "www.facebook.com";
    function add(value, source, criterion = "headerAdLink") {
      if (value && value.length <= 64) out.push({ value, source, criterion });
    }

    function computedVisibility(element) {
      if (visibility.has(element)) return visibility.get(element);
      if (styleBudget <= 0) return true;
      styleBudget -= 1;
      const style = root.getComputedStyle(element);
      const visible = style.display !== "none" && style.visibility !== "hidden";
      visibility.set(element, visible);
      return visible;
    }

    for (const element of scope.querySelectorAll(HEADER_BADGE_SELECTOR)) {
      if (body && !before(element, body) && !element.contains(body)) break;
      if (!isPostHeaderBadge(element, heading, body, scope)) continue;
      if (disclosureLink(element)) {
        diagnostic.disclosure = true;
        add("Facebook ads disclosure", "post_header_ad_disclosure", "headerAdDestination");
      }
      const navigates = isNavigationalLabel(element);
      if (navigates && !isTrackingOnlyByline(element)) continue;
      if (navigates) diagnostic.trackingOnlyLink = true;
      add(labelReferences(element, referenceIds, card, diagnostic), "post_header_label_reference");
      add(element.getAttribute("aria-label") || element.getAttribute("title"), "post_header_ad_link");
      const vectorLabel = svgLabel(element, referenceIds);
      if (vectorLabel) diagnostic.vectorLabel = true;
      add(vectorLabel, "post_header_label_reference");
      if (navigates || !matches(element, 'a,[role="link"],span,b,strong,small') ||
          element.querySelector("a[href]," + AD_PROFILE + "," + SCOPE_GUARD)) continue;
      const text = badgeText(element);
      add(text, "post_header_ad_badge");
      if (styleBudget > 0 && text && element.childElementCount >= 2 && element.querySelector("[class]") &&
          !api.RuleRegistry.matches("headerAdLink", text, host).length) {
        add(badgeText(element, computedVisibility), "post_header_ad_badge");
      }
    }
  }

  function paidPlacement(scope, profile, card) {
    if (!profile || (!scope.closest(FEED_BOUNDARY_SELECTOR) && !isMainFeedRow(card))) return false;
    const markers = selector => [...scope.querySelectorAll(selector)].filter(element =>
      !element.closest(SCOPE_GUARD) && !isInsideNestedCard(element, scope));
    const profiles = markers(AD_PROFILE);
    const messages = markers(AD_MESSAGE);
    if (profiles.length !== 1 || messages.length !== 1 || !before(profile, messages[0]) ||
        profile.contains(messages[0])) return false;
    const message = messages[0];
    return markers(AD_CTA).some(cta => before(message, cta) && !message.contains(cta) && !profile.contains(cta) &&
      cta.getAttribute("data-ad-rendering-role").length > 4);
  }

  function moduleScopes(scope) {
    const regions = [];
    if (matches(scope, REGION_SELECTOR) && isExplicitModule(scope)) regions.push(scope);
    for (const region of scope.querySelectorAll(REGION_SELECTOR)) {
      if (isExplicitModule(region)) regions.push(region);
    }
    return regions.length ? regions : [scope];
  }

  function sameFeedScope(container, target) {
    if (!target || target.closest(SCOPE_GUARD + "," + ARTICLE_SELECTOR)) return false;
    const boundarySelector = FEED_BOUNDARY_SELECTOR + "," + ROW_SELECTOR + "," + VIRTUALIZED_SELECTOR + "," + FEED_UNIT_SELECTOR;
    const containerBoundary = closestAncestor(container, boundarySelector);
    const targetBoundary = closestAncestor(target, boundarySelector);
    return !!containerBoundary && containerBoundary === targetBoundary;
  }

  function addReferencedHeadings(container, referenceIds, out) {
    const linkedBy = container.getAttribute("aria-labelledby") || "";
    const controlled = new Set((container.getAttribute("aria-controls") || "").slice(0, 320).trim().split(/\s+/).filter(Boolean).slice(0, 4));
    if (container.id) controlled.add(container.id);
    const ids = linkedBy.slice(0, 320).trim().split(/\s+/).filter(Boolean).slice(0, 4);
    for (const id of ids) {
      referenceIds.add(id);
      const target = container.ownerDocument.getElementById(id);
      if (target && matches(target, HEADER_ROOT_SELECTOR) && sameFeedScope(container, target)) out.add(target);
    }
    if (controlled.size) {
      let parent = container.parentElement;
      for (let depth = 0; parent && depth < 3; depth += 1, parent = parent.parentElement) {
        for (const candidate of parent.querySelectorAll(HEADER_ROOT_SELECTOR)) {
          const targets = (candidate.getAttribute("aria-controls") || "").trim().split(/\s+/).filter(Boolean);
          if (targets.some(id => controlled.has(id)) && sameFeedScope(container, candidate)) out.add(candidate);
        }
        if (matches(parent, FEED_BOUNDARY_SELECTOR)) break;
      }
    }
  }

  function moduleHeadingEntries(container, referenceIds) {
    const entries = [];
    const nodes = new Set();
    if (matches(container, HEADER_ROOT_SELECTOR)) nodes.add(container);
    for (const node of container.querySelectorAll(HEADER_ROOT_SELECTOR)) {
      if (!isInsideNestedCard(node, container)) nodes.add(node);
    }
    if (matches(container, REGION_SELECTOR) && container.hasAttribute("aria-label")) nodes.add(container);
    addReferencedHeadings(container, referenceIds, nodes);
    const hostname = root.location?.hostname || "www.facebook.com";
    const host = /^(?:www\.)?facebook\.com$/i.test(hostname) ? hostname : "www.facebook.com";
    for (const node of nodes) {
      const values = [node.getAttribute("aria-label") || ""];
      if (matches(node, HEADER_ROOT_SELECTOR)) values.push(node.textContent.trim(), node.getAttribute("title") || "");
      for (const value of values) {
        if (!value || value.length > 64) continue;
        for (const item of MODULE_RULES) {
          const match = api.RuleRegistry.matches(item.criterion, value, host)[0];
          if (match) entries.push({ category: item.category, criterion: item.criterion, value: match.matchedLabel, node });
        }
      }
    }
    return entries.filter((item, index, all) => all.findIndex(other =>
      other.category === item.category && other.value === item.value) === index);
  }

  function hasOrganicContent(container) {
    return matches(container, ARTICLE_SELECTOR) || container.querySelector(ARTICLE_SELECTOR) !== null ||
      matches(container, BODY_SELECTOR) || container.querySelector(BODY_SELECTOR) !== null;
  }

  function isModuleBoundary(container, card) {
    return isPositionedRow(card) || isExplicitModule(container) ||
      matches(container, FEED_UNIT_SELECTOR + "," + VIRTUALIZED_SELECTOR);
  }

  function profileKey(url) {
    if (url.pathname === "/profile.php") {
      const id = url.searchParams.get("id");
      return id && /^[\w.-]{1,80}$/.test(id) ? "profile:" + id : "";
    }
    const person = url.pathname.match(/^\/people\/([\w.-]+)\/([\w.-]+)\/?$/i);
    if (person) return "person:" + person[2];
    const username = url.pathname.match(/^\/([\w.-]+)\/?$/)?.[1];
    if (username && !RESERVED_PROFILE_PATHS.has(username.toLowerCase())) return "profile:" + username.toLowerCase();
    return "";
  }

  function inspectModuleStructure(container, headingNodes) {
    const groupLinks = new Set();
    const pageLinks = new Set();
    const peopleLinks = new Set();
    let join = 0;
    let follow = 0;
    let addFriend = 0;
    for (const link of [...container.querySelectorAll("a[href]")].slice(0, MAX_MODULE_LINKS)) {
      if (headingNodes.length && !headingNodes.some(heading => before(heading, link))) continue;
      let url;
      try { url = new URL(link.getAttribute("href"), "https://www.facebook.com/"); } catch { continue; }
      if (!/^(?:www\.)?facebook\.com$/i.test(url.hostname)) continue;
      const group = url.pathname.match(/^\/groups\/([\w.-]+)\/?$/i)?.[1];
      if (group && !/^(?:feed|discover|joins|create|your_groups)$/i.test(group)) groupLinks.add(group.toLowerCase());
      const page = url.pathname.match(/^\/pages\/(?:category\/)?[\w.-]+(?:\/[\w.-]+)?\/?$/i);
      const pageId = url.pathname === "/profile.php" && url.searchParams.get("id");
      if (page || pageId) pageLinks.add(pageId || url.pathname.toLowerCase());
      const person = profileKey(url);
      if (person) peopleLinks.add(person);
    }
    for (const button of [...container.querySelectorAll('button,[role="button"]')].slice(0, 32)) {
      const labels = [button.getAttribute("aria-label"), button.getAttribute("title"), button.textContent]
        .map(api.RuleRegistry.normalizeLabel).filter(label => label.length <= 120);
      if (labels.some(label => ["join group", "join", "tham gia nhóm", "tham gia"].includes(label))) join += 1;
      if (labels.some(label => ["follow page", "follow", "like page", "theo dõi trang", "theo dõi", "thích trang"].includes(label))) follow += 1;
      if (labels.some(label => ["add friend", "thêm bạn bè", "kết bạn", "gửi lời mời kết bạn"].includes(label) ||
          /^add .{1,96} as a friend$/.test(label))) addFriend += 1;
    }
    return { groupLinks, pageLinks, peopleLinks, join, follow, addFriend };
  }

  function moduleStructureMatches(category, counts) {
    if (category === "groups") return counts.groupLinks.size >= 2 || (counts.groupLinks.size >= 1 && counts.join > 0);
    if (category === "pages") return counts.follow > 0 && (counts.pageLinks.size >= 1 ||
      (counts.peopleLinks.size >= 2 && counts.follow >= 2 && counts.addFriend === 0));
    return counts.peopleLinks.size >= 1 && counts.addFriend > 0;
  }

  function inferredModuleCategories(counts) {
    return MODULE_RULES.filter(item => moduleStructureMatches(item.category, counts)).map(item => item.category);
  }

  function moduleCriteria(scope, card, body, referenceIds) {
    const discovered = moduleScopes(scope);
    const nestedCandidates = discovered.filter(candidate => candidate !== scope);
    const candidates = discovered.filter(candidate => candidate === scope || resolveCard(candidate) === card);
    const moduleLabels = [];
    let moduleDiagnostic = null;
    const setDiagnostic = (category, reason) => {
      if (!MODULE_REASONS.includes(reason)) return;
      const next = { category, reason };
      if (!moduleDiagnostic || reason === "matched" ||
          (moduleDiagnostic.reason === "missing_header_label" && reason !== "missing_header_label")) moduleDiagnostic = next;
    };

    if (nestedCandidates.length && !candidates.some(candidate => candidate !== scope)) {
      const categories = new Set(nestedCandidates.flatMap(candidate => moduleHeadingEntries(candidate, referenceIds).map(item => item.category)));
      const category = MODULE_RULES.find(item => categories.has(item.category))?.category;
      if (category) setDiagnostic(category, "ambiguous_container");
      return { moduleLabels, moduleDiagnostic };
    }

    if (candidates.length > 1) {
      const categories = new Set(candidates.flatMap(candidate => moduleHeadingEntries(candidate, referenceIds).map(item => item.category)));
      const category = MODULE_RULES.find(item => categories.has(item.category))?.category;
      if (category) setDiagnostic(category, "ambiguous_container");
      return { moduleLabels, moduleDiagnostic };
    }

    const candidate = candidates[0] || scope;
    const entries = moduleHeadingEntries(candidate, referenceIds);
    const categories = new Set(entries.map(item => item.category));
    const organic = !!body || [...new Set([candidate, scope, card])].some(hasOrganicContent);
    const structural = isModuleBoundary(candidate, card);
    if (categories.size > 1) {
      setDiagnostic(MODULE_RULES.find(item => categories.has(item.category)).category, "ambiguous_container");
      return { moduleLabels, moduleDiagnostic };
    }
    if (categories.size === 0) {
      if (isExplicitModule(candidate) && !organic) {
        const counts = inspectModuleStructure(candidate, []);
        const inferred = inferredModuleCategories(counts);
        if (inferred.length === 1) setDiagnostic(inferred[0], "missing_header_label");
        else if (inferred.length > 1) setDiagnostic(inferred[0], "ambiguous_container");
      }
      return { moduleLabels, moduleDiagnostic };
    }

    const category = categories.values().next().value;
    const criterion = MODULE_RULES.find(item => item.category === category).criterion;
    if (organic) {
      setDiagnostic(category, "contains_organic_content");
      return { moduleLabels, moduleDiagnostic };
    }
    if (!structural) {
      setDiagnostic(category, "missing_card_structure");
      return { moduleLabels, moduleDiagnostic };
    }
    const headingNodes = [...new Set(entries.map(item => item.node))];
    const counts = inspectModuleStructure(candidate, headingNodes);
    if (!moduleStructureMatches(category, counts)) {
      setDiagnostic(category, "missing_controls");
      return { moduleLabels, moduleDiagnostic };
    }
    const entry = entries[0];
    moduleLabels.push({ criterion, value: entry.value, source: "heading_and_recommendation_structure" });
    setDiagnostic(category, "matched");
    return { moduleLabels, moduleDiagnostic };
  }

  function extractHeaderContext(card) {
    const headerLabels = [];
    const referenceIds = new Set();
    const adDiagnostic = { disclosure: false, trackingOnlyLink: false, unresolvedReference: false, vectorLabel: false };
    if (!isElement(card)) return { headerLabels, referenceIds, hasHeader: false };
    const scope = matches(card, ROW_SELECTOR) ? singleContentChild(card) || card : card;
    const body = [...scope.querySelectorAll(BODY_SELECTOR)].find(element =>
      !isInsideNestedCard(element, scope) && (matches(element, MARKED_BODY_SELECTOR) || element.firstChild));
    const roots = [...scope.querySelectorAll(HEADER_ROOT_SELECTOR)].filter(element =>
      !isInsideNestedCard(element, scope) && (!body || (before(element, body) && !element.contains(body))));
    if (matches(scope, HEADER_ROOT_SELECTOR)) roots.unshift(scope);
    const profile = [...scope.querySelectorAll(AD_PROFILE)].find(element =>
      !element.closest(SCOPE_GUARD) && !isInsideNestedCard(element, scope));
    const heading = roots.find(element => !matches(element, "header")) || profile;
    const firstHeader = roots[0];
    if (firstHeader) headerTextValues(firstHeader, headerLabels);
    headerBadgeValues(scope, card, heading || firstHeader, body, referenceIds, headerLabels, adDiagnostic);
    const structure = paidPlacement(scope, profile, card);
    if (structure) headerLabels.push({ value: "Paid feed placement", source: "paid_placement_markers", criterion: "adStructure" });
    const { moduleLabels, moduleDiagnostic } = moduleCriteria(scope, card, body, referenceIds);
    return { headerLabels, moduleLabels, moduleDiagnostic, adDiagnostic, referenceIds, heading, body,
      hasHeader: roots.length > 0 || !!profile || moduleLabels.length > 0 };
  }

  function postIdentity(card, { body, heading }) {
    const postId = card.getAttribute("data-post-id") || singleContentChild(card)?.getAttribute("data-post-id");
    if (postId && /^\d+$/.test(postId)) return "id:" + postId;
    const header = heading?.closest("header") || heading?.parentElement;
    const links = header?.querySelectorAll("a[href]") || [];
    for (const link of links) {
      if (body && !before(link, body)) continue;
      let url;
      try { url = new URL(link.getAttribute("href"), root.location.href); } catch { continue; }
      if (!/^(?:www\.)?facebook\.com$/i.test(url.hostname)) continue;
      const id = url.pathname.match(/\/(?:posts|permalink)\/(\d+|pfbid[A-Za-z0-9]+)/)?.[1] ||
        (url.pathname === "/story.php" || url.pathname === "/permalink.php" ? url.searchParams.get("story_fbid") : "");
      if (id && /^(?:\d+|pfbid[A-Za-z0-9]+)$/.test(id)) return "id:" + id;
    }
    if (!body) return "";
    const walker = card.ownerDocument.createTreeWalker(body, 4);
    let text = "";
    for (let node = walker.nextNode(); node && text.length < 200; node = walker.nextNode()) text += node.nodeValue.slice(0, 200 - text.length);
    const normalized = api.RuleRegistry.normalizeLabel(text);
    if (!normalized) return "";
    let hash = 2166136261;
    for (const character of normalized) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    return "body:" + (hash >>> 0).toString(36);
  }

  function collectCards(node, out) {
    const cards = out || new Set();
    if (!node) return cards;
    const ownCard = resolveCard(node);
    if (ownCard) cards.add(ownCard);
    if (isElement(node)) {
      if (matches(node, STRUCTURAL_SELECTOR)) {
        const resolved = resolveCard(node);
        if (resolved) cards.add(resolved);
      }
      for (const candidate of node.querySelectorAll(CANDIDATE_SELECTOR)) {
        const resolved = resolveCard(candidate);
        if (resolved) cards.add(resolved);
      }
    }
    return cards;
  }

  function signature(card, context = extractHeaderContext(card)) {
    const labels = [...context.headerLabels, ...(context.moduleLabels || [])].map(item => `${item.source}:${item.value}`).sort();
    const role = card.getAttribute("role") || "";
    const adRole = card.getAttribute("data-ad-rendering-role") || "";
    return `${role}|${adRole}|${labels.join("\u001f")}`;
  }

  function isUnknownStructuralCandidate(card) {
    return !!(isElement(card) && (card.hasAttribute("data-ad-rendering-role") || card.querySelector(AD_STRUCTURE_SELECTOR)));
  }

  api.PostResolver = Object.freeze({
    STRUCTURAL_SELECTOR,
    CANDIDATE_SELECTOR,
    OWN_CLASS,
    resolveCard,
    collectCards,
    extractHeaderContext,
    postIdentity,
    countNode: card => matches(card, ROW_SELECTOR) ? singleContentChild(card) || card : card,
    signature,
    isUnknownStructuralCandidate,
    closestAncestor
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
