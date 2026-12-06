(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};
  let runtime = null;
  let unsubscribeSettings = null;
  let unsubscribeRules = null;
  let unsubscribeTester = null;
  let bootRequested = false;

  function isFacebookHost() {
    const hostname = root.location && root.location.hostname ? root.location.hostname.toLowerCase() : "";
    return hostname === "facebook.com" || hostname.endsWith(".facebook.com");
  }

  function isNewsFeedRoute(pathname) {
    const path = String(pathname || "").split(/[?#]/, 1)[0] || "/";
    return path === "/" || path === "/home.php";
  }

  function start(options) {
    if (runtime) return runtime;
    const initial = options && options.settings ? api.Settings.normalize(options.settings) : api.Settings.DEFAULTS;
    runtime = api.FeedObserver.create({
      settings: initial,
      document: options && options.document,
      routeProvider: options && options.routeProvider,
      forceActive: options && options.forceActive,
      waitForSettings: options && options.waitForSettings,
      report: options && options.report,
      extensionVersion: options && options.extensionVersion
    });
    runtime.start();
    if (!(options && (options.noStorage || options.waitForSettings))) {
      unsubscribeSettings = api.Settings.subscribe(patch => runtime && runtime.applySettings(patch));
    }
    return runtime;
  }

  function stop() {
    if (unsubscribeSettings) unsubscribeSettings();
    if (unsubscribeRules) unsubscribeRules();
    if (unsubscribeTester) unsubscribeTester();
    unsubscribeTester = null;
    unsubscribeRules = null;
    unsubscribeSettings = null;
    if (runtime) runtime.stop();
    runtime = null;
  }

  function reapply() {
    return runtime ? runtime.reapply() : false;
  }

  function boot() {
    if (bootRequested || !isFacebookHost() || !root.document) return;
    bootRequested = true;
    const chromeRuntime = root.chrome?.runtime;
    const report = message => {
      try { chromeRuntime?.sendMessage(message, () => void chromeRuntime.lastError); } catch {
        // A previously injected context is invalidated when the extension reloads.
      }
    };
    const observer = start({ waitForSettings: true, report, extensionVersion: chromeRuntime?.getManifest().version });
    let loaded = false;
    const pending = {};
    unsubscribeSettings = api.Settings.subscribe(patch => {
      if (loaded) observer.applySettings(patch);
      else Object.assign(pending, patch);
    });
    api.Settings.read(stored => {
      if (runtime !== observer) return;
      loaded = true;
      observer.applySettings({ ...stored, ...pending });
    });

    if (chromeRuntime) {
      const actions = new Set(["status", "start", "stop", "pick", "report"].map(action => "zfp.debug." + action));
      const popupUrl = chromeRuntime.getURL("src/popup/popup.html");
      const onTester = (message, sender, respond) => {
        if (!actions.has(message?.type) || sender.id !== chromeRuntime.id || sender.url !== popupUrl) return;
        try {
          respond(observer.handleTester(message));
        } catch {
          respond({ ok: false, reason: "unavailable" });
        }
      };
      chromeRuntime.onMessage.addListener(onTester);
      unsubscribeTester = () => chromeRuntime.onMessage.removeListener(onTester);
    }

    const storage = root.chrome?.storage;
    if (!storage?.local) return;
    const rulesKey = api.RuleRegistry.KEY;
    function useRules(state) {
      if (runtime === observer && api.RuleRegistry.activate(state)) observer.reapply();
    }
    let receivedUpdate = false;
    const onRules = (changes, area) => {
      if (area !== "local" || !changes[rulesKey]) return;
      receivedUpdate = true;
      useRules(changes[rulesKey].newValue);
    };
    if (storage.onChanged) {
      storage.onChanged.addListener(onRules);
      unsubscribeRules = () => storage.onChanged.removeListener(onRules);
    }
    try {
      storage.local.get(rulesKey, values => {
        if (chromeRuntime?.lastError || receivedUpdate) return;
        useRules(values?.[rulesKey]);
      });
    } catch {
      // Packaged rules are already active if extension storage becomes unavailable.
    }
  }

  api.ContentRuntime = Object.freeze({ start, stop, boot, reapply, isFacebookHost, isNewsFeedRoute });

  boot();
})(typeof globalThis !== "undefined" ? globalThis : window);
