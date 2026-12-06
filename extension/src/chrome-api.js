(function (root) {
  "use strict";

  const api = root.ZenFeedPlus = root.ZenFeedPlus || {};

  function call(receiver, method, ...args) {
    return new Promise((resolve, reject) => {
      receiver[method](...args, value => {
        const error = root.chrome.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve(value);
      });
    });
  }

  api.ChromeApi = Object.freeze({ call });
})(globalThis);
