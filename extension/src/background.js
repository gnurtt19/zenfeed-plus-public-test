"use strict";

importScripts("chrome-api.js", "content/rules/bundled.js", "content/rule-validator.js", "content/rule-registry.js");

const { RuleRegistry: rules, ChromeApi: { call } } = globalThis.ZenFeedPlus;
const popupUrl = chrome.runtime.getURL("src/popup/popup.html");
let updatePending;

function checkBundledRules() {
  if (updatePending) return updatePending;
  updatePending = (async () => {
    const values = await call(chrome.storage.local, "get", rules.KEY);
    const next = rules.select(values[rules.KEY]);
    await call(chrome.storage.local, "set", { [rules.KEY]: next });
    return next.status;
  })().finally(() => { updatePending = undefined; });
  return updatePending;
}

chrome.runtime.onInstalled.addListener(() => {
  checkBundledRules().catch(error => console.warn("ZenFeed Plus could not load the local rules:", error.message));
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "zfp.checkRules" || sender.url !== popupUrl) return;
  checkBundledRules().then(status => respond({ status }), () => respond({ status: "error" }));
  return true;
});

const writes = new Map();
const prefix = "zfp.tab.";
const sessionStorage = chrome.storage.session;
const volatileStats = new Map();

async function readEntry(key) {
  if (!sessionStorage) return volatileStats.get(key);
  const entries = await call(sessionStorage, "get", key);
  return entries[key];
}

async function storeEntry(key, entry) {
  if (sessionStorage) await call(sessionStorage, "set", { [key]: entry });
  else volatileStats.set(key, entry);
}

async function clearEntry(key) {
  if (sessionStorage) await call(sessionStorage, "remove", key);
  else volatileStats.delete(key);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "zfp.tabStats" || sender.url !== popupUrl || !Number.isInteger(message.tabId)) return;
  const key = prefix + message.tabId;
  readEntry(key).then(entry => respond({ entry }), () => respond({}));
  return true;
});

const fields = ["scanned", "sponsoredDetected", "suggestedDetected", "sponsoredHidden", "suggestedHidden", "suggestedPostsHidden", "groupsHidden", "pagesHidden", "peopleHidden", "currentlyHidden"];
const facebook = /^https:\/\/(?:www\.)?facebook\.com(?:\/|$)/i;

function enqueue(tabId, task) {
  const next = (writes.get(tabId) || Promise.resolve()).then(task).catch(error => {
    console.warn("ZenFeed Plus could not update tab statistics", error.message);
  });
  writes.set(tabId, next);
  next.then(() => { if (writes.get(tabId) === next) writes.delete(tabId); });
}

async function setBadge(tabId, stats) {
  const count = stats && stats.status !== "outside" ? stats.scanned : 0;
  const text = count > 999 ? "999+" : count ? String(count) : "";
  const title = count ? `ZenFeed Plus · ${count} posts scanned` : "ZenFeed Plus";
  await call(chrome.action, "setBadgeText", { tabId, text });
  await call(chrome.action, "setTitle", { tabId, title });
}

chrome.runtime.onMessage.addListener((message, sender) => {
  const tabId = sender.tab?.id;
  if (message?.type !== "zfp.stats" || !Number.isInteger(tabId) || sender.frameId !== 0 || !facebook.test(sender.url || "")) return;
  if (sender.documentLifecycle && sender.documentLifecycle !== "active") return;
  const { generation, revision, stats } = message;
  if (!Number.isFinite(generation) || !Number.isSafeInteger(revision) ||
      !stats || !["loading", "active", "paused", "outside", "unavailable"].includes(stats.status)) return;
  if (fields.some(field => !Number.isSafeInteger(stats[field]) || stats[field] < 0)) return;
  const sidebarHidden = stats.sidebarHidden ?? 0;
  if (!Number.isSafeInteger(sidebarHidden) || sidebarHidden < 0) return;
  const key = prefix + tabId;
  enqueue(tabId, async () => {
    const old = await readEntry(key);
    if (old && (old.generation > generation || (old.generation === generation && old.revision >= revision))) return;
    const data = Object.fromEntries(fields.map(field => [field, stats[field]]));
    data.sidebarHidden = sidebarHidden;
    data.status = stats.status;
    data.lastScan = Number.isFinite(stats.lastScan) ? stats.lastScan : null;
    await storeEntry(key, { generation, revision, stats: data });
    await call(chrome.action, "setBadgeBackgroundColor", { tabId, color: "#176d54" });
    await setBadge(tabId, data);
  });
});

chrome.tabs.onRemoved.addListener(tabId => {
  enqueue(tabId, () => clearEntry(prefix + tabId));
});

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url && !facebook.test(change.url)) {
    enqueue(tabId, async () => {
      await clearEntry(prefix + tabId);
      await setBadge(tabId);
    });
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  const key = prefix + tabId;
  enqueue(tabId, async () => {
    const tab = await call(chrome.tabs, "get", tabId);
    const entry = await readEntry(key);
    await setBadge(tabId, facebook.test(tab.url || "") ? entry?.stats : null);
  });
});
