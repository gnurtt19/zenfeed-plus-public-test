(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  const MAX_IDENTITIES = 16000;
  const fields = {
    sponsoredDetected: 1, suggestedDetected: 2, sponsoredHidden: 4, suggestedHidden: 8,
    suggestedPostsHidden: 16, groupsHidden: 32, pagesHidden: 64, peopleHidden: 128
  };
  const hiddenFields = { suggestedPosts: fields.suggestedPostsHidden, groups: fields.groupsHidden, pages: fields.pagesHidden, people: fields.peopleHidden };

  function flagsFor(result) {
    let flags = 0;
    for (const item of result.matchedEvidence) flags |= item.category === "sponsored" ? fields.sponsoredDetected : fields.suggestedDetected;
    for (const item of result.evidence) {
      flags |= item.category === "sponsored" ? fields.sponsoredHidden : fields.suggestedHidden;
      flags |= hiddenFields[item.category] || 0;
    }
    return flags;
  }

  function create(report) {
    const identities = new Map();
    const byCard = new WeakMap();
    const totals = { scanned: 0, ...Object.fromEntries(Object.keys(fields).map(field => [field, 0])) };
    let generation = root.performance.timeOrigin;
    let lastScan = null;
    let revision = 0;
    let pending;
    let latest;
    let lastSent;

    function record(card, identity, result) {
      const previous = byCard.get(card);
      const stable = identity.startsWith("id:");
      // An unfinished wrapper becomes a post when Facebook adds its identity.
      let item = identity ? identities.get(identity) : null;
      if (!item && previous && (!identity || !previous.identity || previous.identity === identity)) item = previous;
      if (!item) {
        item = { identity, flags: 0 };
        totals.scanned += 1;
      } else if (identity && !item.identity) {
        item.identity = identity;
      }
      // Only permalink IDs are safe to deduplicate across distinct elements.
      if (stable) {
        identities.delete(identity);
        identities.set(identity, item);
        if (identities.size > MAX_IDENTITIES) identities.delete(identities.keys().next().value);
      }
      byCard.set(card, item);
      const flags = flagsFor(result);
      const added = flags & ~item.flags;
      item.flags |= flags;
      for (const [field, bit] of Object.entries(fields)) {
        if (added & bit) totals[field] += 1;
      }
      lastScan = Date.now();
    }

    function snapshot(status, currentlyHidden, sidebarHidden) {
      return { ...totals, currentlyHidden, sidebarHidden, status, lastScan };
    }

    function publish(status, currentlyHidden, immediate = false, sidebarHidden = 0) {
      if (!report) return;
      latest = snapshot(status, currentlyHidden, sidebarHidden);
      const send = () => {
        clearTimeout(pending);
        pending = undefined;
        const signature = JSON.stringify([generation, latest]);
        if (signature === lastSent && !immediate) return;
        lastSent = signature;
        report({ type: "zfp.stats", generation, revision: ++revision, stats: latest });
      };
      if (immediate) send();
      else if (pending === undefined) pending = setTimeout(send, 200);
    }

    function resume() { generation = Date.now(); }

    function stop() { clearTimeout(pending); }

    return { record, snapshot, publish, resume, stop };
  }

  api.SessionStats = Object.freeze({ create });
})(globalThis);
