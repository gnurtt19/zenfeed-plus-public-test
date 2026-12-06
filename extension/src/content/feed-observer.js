(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const OBSERVED_ATTRIBUTES = [
    "aria-label", "aria-labelledby", "aria-posinset", "aria-controls", "aria-roledescription", "title", "role", "data-ad-rendering-role",
    "data-ad-preview", "data-ad-comet-preview", "data-pagelet", "data-virtualized", "data-post-id", "href", "id", "class", "aria-hidden", "hidden", "style",
    "attributionsrc", "target", "rel", "data-visualcompletion"
  ];
  const PERIOD_MS = 12000;
  const MAX_EARLY_NODES = 300;
  const MAX_RECONCILIATION_NODES = 900;
  const FRONT_CARDS = 24;
  const FRONT_ELEMENTS = 1800;
  const HYDRATION_DELAYS = [150, 550, 1600];

  function withoutHideClasses(value) {
    return (value || "").split(/\s+/).filter(name => name && name !== api.HideManager.OWN_CLASS &&
      name !== api.SidebarAds.HIDDEN_CLASS).join(" ");
  }

  function create(options = {}) {
    const documentRoot = options.document || root.document;
    const currentLocation = options.routeProvider || (() => root.location);
    const stats = api.SessionStats.create(options.report);
    const sidebar = api.SidebarAds.create(documentRoot);
    let sidebarDirty = true;
    let sidebarHidden = 0;
    const signatures = new WeakMap();
    const idsByCard = new WeakMap();
    const cardsById = new Map();
    const queue = new Set();
    const earlyNodes = new Set();
    let settings = options.waitForSettings ? null : api.Settings.normalize(options.settings);
    let href = currentLocation().href;
    let active = onFeed();
    let observer;
    let observedRoot;
    let timer;
    let flushTimer;
    let idle;
    let walker;
    let scrollTimer;
    const hydrationTimers = new Set();
    let stopped = false;
    const capture = api.TestCapture.create({
      document: documentRoot,
      extensionVersion: options.extensionVersion,
      isFeed: () => !stopped && active && onFeed(),
      resolve: node => api.PostResolver.resolveCard(node),
      inSidebar: node => api.SidebarAds.contains(node),
      preview: previewDecision,
      scan: () => scanFront("tester", true),
      settings: () => settings || api.Settings.DEFAULTS,
      snapshot
    });

    function snapshot() {
      return stats.snapshot(status(), api.HideManager.hidden.size, sidebarHidden);
    }

    function evaluate(card, context) {
      const host = currentLocation().hostname || "www.facebook.com";
      return api.RuleEngine.evaluate(card, settings || api.Settings.DEFAULTS, context, host);
    }

    function previewDecision(card) {
      const context = api.PostResolver.extractHeaderContext(card);
      return { card, context, phase: "tester", result: evaluate(card, context) };
    }

    function onFeed() {
      return options.forceActive || api.ContentRuntime.isNewsFeedRoute(currentLocation().pathname);
    }

    function status() {
      if (!active) return "outside";
      if (!settings) return "loading";
      return settings.master && Object.keys(api.Settings.DEFAULTS).some(key =>
        key !== "master" && key !== "language" && settings[key]) ? "active" : "paused";
    }

    function publish(immediate) {
      stats.publish(status(), api.HideManager.hidden.size, immediate, sidebarHidden);
    }

    function scanSidebar(force = false) {
      if (!settings || (!sidebarDirty && !force)) return;
      sidebarDirty = false;
      sidebarHidden = sidebar.scan(active && settings.master && settings.sponsored);
    }

    function indexReferences(card, ids) {
      const previous = idsByCard.get(card) || [];
      for (const id of previous) {
        if (ids.has(id)) continue;
        const cards = cardsById.get(id);
        cards?.delete(card);
        if (!cards?.size) cardsById.delete(id);
      }
      for (const id of ids) {
        if (!cardsById.has(id)) cardsById.set(id, new Set());
        cardsById.get(id).add(card);
      }
      idsByCard.set(card, ids);
    }

    function processCard(card, force, phase) {
      if (!settings || !active || !card.isConnected) return;
      const resolver = api.PostResolver;
      const anchor = card.querySelector('[data-ad-rendering-role]');
      if (resolver.resolveCard(card) !== card && (!anchor || resolver.resolveCard(anchor) !== card)) {
        api.HideManager.restore(card);
        indexReferences(card, new Set());
        capture.record({ card, phase, skipped: "unsafe_container" });
        return;
      }
      const context = resolver.extractHeaderContext(card);
      if (!context.hasHeader && !context.body && !card.hasAttribute("data-post-id")) {
        api.HideManager.restore(card);
        indexReferences(card, context.referenceIds);
        capture.record({ card, context, phase, skipped: "incomplete_card" });
        return;
      }
      const identity = resolver.postIdentity(card, context);
      const signature = JSON.stringify([identity, resolver.signature(card, context), resolver.isUnknownStructuralCandidate(card),
        context.moduleDiagnostic?.category, context.moduleDiagnostic?.reason]);
      indexReferences(card, context.referenceIds);
      if (!force && signatures.get(card) === signature) return;
      const result = evaluate(card, context);
      const countNode = resolver.countNode(card);
      signatures.set(card, signature);
      if (result.hide) api.HideManager.hide(card, result.evidence);
      else api.HideManager.restore(card);
      if (countNode !== card && api.HideManager.hidden.has(countNode)) api.HideManager.restore(countNode);
      stats.record(countNode, identity, result);
      api.Diagnostics.recordEvaluation(result);
      capture.record({ card, context, result, phase });
    }

    function prune() {
      api.HideManager.pruneDetached();
      for (const [id, cards] of cardsById) {
        for (const card of cards) if (!card.isConnected) cards.delete(card);
        if (!cards.size) cardsById.delete(id);
      }
    }

    function scanFront(phase = "initial", force = false) {
      scanSidebar(true);
      const scope = documentRoot.querySelector('[role="feed"],main,[role="main"]') || documentRoot.body;
      if (!scope || !settings || !active) return;
      const resolver = api.PostResolver;
      const cursor = documentRoot.createTreeWalker(scope, 1);
      const cards = new Set();
      for (let index = 0; index < FRONT_ELEMENTS && cards.size < FRONT_CARDS; index += 1) {
        const node = cursor.nextNode();
        if (!node) break;
        if (!node.matches(resolver.CANDIDATE_SELECTOR)) continue;
        const card = resolver.resolveCard(node);
        if (card) cards.add(card);
      }
      // DOM order identifies the first rows even before layout is available.
      // Read positions together once to promote rows in the current viewport.
      const ranked = [...cards].map(card => {
        const box = card.getBoundingClientRect();
        return { card, visible: box.height > 0 && box.bottom > 0 && box.top < root.innerHeight };
      });
      for (const { card } of ranked.filter(item => item.visible)) processCard(card, force, phase);
      for (const { card } of ranked.filter(item => !item.visible)) processCard(card, force, phase);
      publish();
    }

    function scheduleHydration() {
      for (const timerId of hydrationTimers) root.clearTimeout(timerId);
      hydrationTimers.clear();
      for (const delay of HYDRATION_DELAYS) {
        const timerId = root.setTimeout(() => {
          hydrationTimers.delete(timerId);
          if (status() === "active" && !documentRoot.hidden) scanFront("hydration");
        }, delay);
        hydrationTimers.add(timerId);
      }
    }

    function onScroll() {
      if (scrollTimer !== undefined || status() !== "active" || documentRoot.hidden) return;
      scrollTimer = root.setTimeout(() => {
        scrollTimer = undefined;
        scheduleReconciliation();
      }, 200);
    }

    function scanDocument(force, phase = "initial") {
      const scope = documentRoot.body || documentRoot.documentElement;
      if (!scope || !active || !settings) return;
      scanSidebar(force);
      walker = undefined;
      const cards = api.PostResolver.collectCards(scope);
      for (const card of cards) processCard(card, force, phase);
      prune();
      publish();
    }

    function reapply(phase = "settings") {
      scanDocument(true, phase);
      publish();
    }

    function applySettings(patch) {
      const initial = !settings;
      settings = api.Settings.normalize({ ...settings, ...patch });
      if (initial) {
        scanFront();
        for (const node of earlyNodes) if (node.isConnected) queueNode(node, true);
        earlyNodes.clear();
        flush();
        scanDocument(false);
        scheduleHydration();
      } else {
        reapply();
      }
      publish();
    }

    function checkRoute() {
      const next = currentLocation().href;
      if (href === next) return;
      href = next;
      active = onFeed();
      walker = undefined;
      capture.stopPicking();
      if (active) {
        scanFront("navigation");
        reapply("navigation");
        scheduleHydration();
      } else {
        queue.clear();
        earlyNodes.clear();
        capture.stop();
        api.HideManager.restoreAll(documentRoot);
        scanSidebar(true);
        publish();
      }
    }

    function queueNode(node, subtree) {
      if (settings) {
        // Coalesce card identity before evaluating a batch.
        const card = api.PostResolver.resolveCard(node);
        if (card) queue.add(card);
        else {
          // A mutation can remove the evidence that made this row resolvable.
          const element = node.nodeType === 1 ? node : node.parentElement;
          for (let former = element; former; former = former.parentElement) {
            if (!signatures.has(former)) continue;
            queue.add(former);
            break;
          }
        }
        if (subtree && node.nodeType === 1) api.PostResolver.collectCards(node, queue);
      } else if (earlyNodes.size < MAX_EARLY_NODES) {
        earlyNodes.add(node);
      }
    }

    function flush() {
      clearTimeout(flushTimer);
      flushTimer = undefined;
      if (!settings || !active || stopped) return;
      scanSidebar();
      const cards = [...queue];
      queue.clear();
      for (const card of cards) processCard(card, false, "mutation");
      prune();
      publish();
    }

    function queueReferences(node, subtree) {
      const element = node.nodeType === 1 ? node : node.parentElement;
      if (!element || !cardsById.size) return;
      for (let current = element; current && current !== documentRoot.body; current = current.parentElement) {
        if (current.id) for (const card of cardsById.get(current.id) || []) queue.add(card);
      }
      if (subtree) {
        for (const target of element.querySelectorAll("[id]")) {
          for (const card of cardsById.get(target.id) || []) queue.add(card);
        }
      }
    }

    function queueControlledRegion(node, controls) {
      if (!node.matches?.('h1,h2,h3,h4,h5,h6,[role="heading"]')) return;
      const ids = (controls || "").slice(0, 320).trim().split(/\s+/).filter(Boolean);
      for (const id of ids.slice(0, 4)) {
        const region = documentRoot.getElementById(id);
        if (region) queueNode(region, false);
      }
    }

    function onMutations(records) {
      observeRoot();
      checkRoute();
      if (!active) return;
      // All records in this delivery see the same final DOM. Resolve each
      // affected node once, retaining subtree discovery for every insertion.
      const changedNodes = new Map();
      let changed = false;
      for (const record of records) {
        if (record.type === "attributes" && record.attributeName === "class") {
          api.HideManager.reassert(record.target);
          sidebar.reassert(record.target);
          if (withoutHideClasses(record.oldValue) === withoutHideClasses(record.target.getAttribute("class"))) continue;
        }
        changed = true;
        if (!sidebarDirty && record.attributeName !== "class" && (api.SidebarAds.affects(record.target) ||
            (record.attributeName === "id" && record.oldValue === "right_rail_container") ||
            (record.attributeName === "role" && record.oldValue === "complementary"))) sidebarDirty = true;
        if (!changedNodes.has(record.target)) changedNodes.set(record.target, false);
        queueReferences(record.target, false);
        if (record.attributeName === "aria-controls") {
          queueControlledRegion(record.target, record.target.getAttribute("aria-controls"));
          queueControlledRegion(record.target, record.oldValue);
        }
        if (record.attributeName === "id" && record.oldValue) {
          for (const card of cardsById.get(record.oldValue) || []) queue.add(card);
        }
        for (const node of record.addedNodes || []) {
          if (!sidebarDirty && api.SidebarAds.affects(node, true)) sidebarDirty = true;
          changedNodes.set(node, true);
          queueReferences(node, true);
          if (node.nodeType === 1 && node.hasAttribute("aria-controls")) {
            queueControlledRegion(node, node.getAttribute("aria-controls"));
          }
        }
        for (const node of record.removedNodes || []) {
          if (!sidebarDirty && api.SidebarAds.affects(node, true)) sidebarDirty = true;
          queueReferences(node, true);
        }
      }
      for (const [node, subtree] of changedNodes) queueNode(node, subtree);
      if (changed && settings && flushTimer === undefined) flushTimer = root.setTimeout(flush, 16);
    }

    function reconcile(deadline) {
      idle = undefined;
      checkRoute();
      const scope = documentRoot.querySelector('[role="feed"]') || documentRoot.body;
      if (stopped || documentRoot.hidden || status() !== "active" || !scope) return;
      if (!walker || walker.root !== scope || !walker.currentNode.isConnected) walker = documentRoot.createTreeWalker(scope, 1);
      const candidates = new Set();
      for (let index = 0; index < MAX_RECONCILIATION_NODES; index += 1) {
        if (index && deadline && !deadline.didTimeout && deadline.timeRemaining() < 2) break;
        const node = walker.nextNode();
        if (!node) { walker = undefined; break; }
        if (!node.matches(api.PostResolver.CANDIDATE_SELECTOR)) continue;
        const card = api.PostResolver.resolveCard(node);
        if (card) candidates.add(card);
      }
      for (const card of candidates) processCard(card, false, "reconcile");
      prune();
      publish();
    }

    function scheduleReconciliation() {
      if (idle !== undefined || documentRoot.hidden || status() !== "active") return;
      if (typeof root.requestIdleCallback === "function") {
        idle = root.requestIdleCallback(reconcile, { timeout: 1500 });
      } else {
        reconcile();
      }
    }

    function onVisibility() {
      checkRoute();
      if (!documentRoot.hidden) scheduleReconciliation();
    }

    function onPageShow(event) {
      if (event.persisted) stats.resume();
      checkRoute();
      reapply("navigation");
      publish(true);
    }

    function onNavigate(event) {
      // The Navigation API can announce the destination before location updates.
      if (event.destination?.sameDocument) root.setTimeout(checkRoute, 0);
    }

    function observeRoot() {
      const element = documentRoot.documentElement;
      if (!element || observedRoot === element) return;
      if (observedRoot) {
        observer.disconnect();
        observer.observe(documentRoot, { childList: true });
      }
      observedRoot = element;
      observer.observe(element, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeOldValue: true, attributeFilter: OBSERVED_ATTRIBUTES
      });
    }

    function start() {
      if (observer || stopped) return;
      observer = new root.MutationObserver(onMutations);
      observer.observe(documentRoot, { childList: true });
      observeRoot();
      publish(true);
      if (settings) {
        scanFront();
        scanDocument(true);
        scheduleHydration();
      }
      timer = root.setInterval(scheduleReconciliation, PERIOD_MS);
      root.addEventListener("popstate", checkRoute);
      root.addEventListener("hashchange", checkRoute);
      root.addEventListener("pageshow", onPageShow);
      root.addEventListener("pagehide", capture.stop);
      root.addEventListener("scroll", onScroll, { passive: true, capture: true });
      root.navigation?.addEventListener("navigate", onNavigate);
      documentRoot.addEventListener("visibilitychange", onVisibility);
    }

    function stop() {
      stopped = true;
      observer?.disconnect();
      root.clearInterval(timer);
      root.clearTimeout(flushTimer);
      root.clearTimeout(scrollTimer);
      for (const timerId of hydrationTimers) root.clearTimeout(timerId);
      hydrationTimers.clear();
      if (idle !== undefined) root.cancelIdleCallback(idle);
      root.removeEventListener("popstate", checkRoute);
      root.removeEventListener("hashchange", checkRoute);
      root.removeEventListener("pageshow", onPageShow);
      root.removeEventListener("pagehide", capture.stop);
      root.removeEventListener("scroll", onScroll, true);
      root.navigation?.removeEventListener("navigate", onNavigate);
      documentRoot.removeEventListener("visibilitychange", onVisibility);
      queue.clear();
      earlyNodes.clear();
      cardsById.clear();
      api.HideManager.restoreAll(documentRoot);
      sidebar.restore();
      sidebarHidden = 0;
      capture.dispose();
      stats.stop();
    }

    return Object.freeze({
      start, stop, reapply, applySettings, checkRoute,
      isActive: () => active, getSettings: () => ({ ...settings }),
      snapshot, handleTester: capture.handle
    });
  }

  api.FeedObserver = Object.freeze({ create });
})(globalThis);
