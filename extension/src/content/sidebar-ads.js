(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const HIDDEN_CLASS = "zfp-sidebar-hidden";
  const RAIL = '#right_rail_container,[role="complementary"]';
  const WRAPPER = '[data-visualcompletion="ignore-dynamic"]';
  const EXCLUDED = 'nav,[role="navigation"],[role="dialog"],[role="feed"]';
  const LINK = 'a[href][target],a[href][attributionsrc]';
  const MENU = 'button[aria-label],[role="button"][aria-label]';
  const FACEBOOK = "https://www.facebook.com/";

  function parseUrl(value) {
    const raw = value?.trim();
    if (!raw || raw.startsWith("#")) return null;
    try {
      const url = new URL(raw, FACEBOOK);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function facebook(url) {
    return url && url.protocol === "https:" && /^(?:www\.|web\.)?facebook\.com$/.test(url.host);
  }

  function disclosure(link) {
    const url = parseUrl(link.getAttribute("href"));
    return facebook(url) && /^\/ads\/about\/?$/.test(url.pathname);
  }

  function isSponsoredMenu(control) {
    if (!control.matches(MENU)) return false;
    return /^open menu for .{1,120} sponsored content$/i.test(control.getAttribute("aria-label").trim());
  }

  function hasSponsoredMenu(wrapper) {
    return [...wrapper.querySelectorAll(MENU)].some(control =>
      control.closest(WRAPPER) === wrapper && !control.closest(EXCLUDED) && isSponsoredMenu(control));
  }

  function hasAdAttribution(link) {
    const raw = (link.getAttribute("attributionsrc") || "").slice(0, 1200).trim();
    const destinations = raw.split(/\s+/, 4);
    return destinations.some(value => {
      const url = parseUrl(value);
      return facebook(url) && url.pathname.startsWith("/privacy_sandbox/comet/register/") && !!url.searchParams.get("eid");
    });
  }

  function adEvidence(link, wrapper) {
    const target = link.getAttribute("target") || "";
    const rel = new Set((link.getAttribute("rel") || "").toLowerCase().split(/\s+/));
    const href = parseUrl(link.getAttribute("href"));
    if (!href || disclosure(link)) return false;

    // Facebook's dedicated right-rail ad target and ad-attribution endpoint
    // remain signals when the visible text uses a different language.
    if (wrapper && /^rhcad[0-9]+$/.test(target) && rel.has("nofollow") && rel.has("noreferrer")) return true;
    if (rel.has("nofollow") && rel.has("noreferrer") && rel.has("external") && hasAdAttribution(link)) return true;

    // Ordinary external links often have attribution, media or tracking.
    // Only use the menu variant with a genuine disclosure in this card.
    if (!wrapper || target !== "_blank" || !rel.has("noreferrer") || !link.querySelector("img,picture")) return false;
    if (!hasSponsoredMenu(wrapper)) return false;
    return [...wrapper.querySelectorAll("a[href]")].some(candidate =>
      candidate.closest(WRAPPER) === wrapper && !candidate.closest(EXCLUDED) && disclosure(candidate));
  }

  function wrapperFor(link, rail) {
    const wrapper = link.closest(WRAPPER);
    return wrapper && wrapper !== rail && rail.contains(wrapper) ? wrapper : null;
  }

  function targetFor(link, wrapper) {
    if (!wrapper || wrapper.querySelector(RAIL + "," + EXCLUDED + "," + WRAPPER)) return link;
    // A shared wrapper can include contacts or other sidebar content.
    const controls = wrapper.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[role="link"],' +
      'h1,h2,h3,h4,h5,h6,[role="heading"],ul,ol,[role="list"]');
    for (const control of controls) {
      if (link.contains(control) || isSponsoredMenu(control) ||
          (control.matches("a[href]") && disclosure(control))) continue;
      return link;
    }
    return wrapper;
  }

  function affects(node, subtree = false) {
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    return !!element && (element.closest(RAIL) !== null || (subtree && element.querySelector(RAIL) !== null));
  }

  function contains(node) {
    return !!node?.closest(RAIL) && !node.closest(EXCLUDED);
  }

  function create(document) {
    let hidden = new Set();

    function scan(enabled) {
      const next = new Set();
      if (enabled) {
        for (const rail of document.querySelectorAll(RAIL)) {
          if (rail.closest(EXCLUDED)) continue;
          for (const link of rail.querySelectorAll(LINK)) {
            if (link.closest(RAIL) !== rail || link.closest(EXCLUDED)) continue;
            const wrapper = wrapperFor(link, rail);
            if (adEvidence(link, wrapper)) next.add(targetFor(link, wrapper));
          }
        }
      }
      for (const element of hidden) if (!next.has(element)) element.classList.remove(HIDDEN_CLASS);
      for (const element of next) if (!element.classList.contains(HIDDEN_CLASS)) element.classList.add(HIDDEN_CLASS);
      hidden = next;
      return next.size;
    }

    function reassert(element) {
      if (hidden.has(element) && !element.classList.contains(HIDDEN_CLASS)) element.classList.add(HIDDEN_CLASS);
    }

    return Object.freeze({ scan, reassert, restore: () => scan(false) });
  }

  api.SidebarAds = Object.freeze({ create, affects, contains, HIDDEN_CLASS });
})(globalThis);
