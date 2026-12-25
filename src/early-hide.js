/**
 * Runs at document_start before Royal Road paints.
 * Hides native UI immediately on supported routes and pre-warms chrome.storage.
 */
(() => {
  const path = window.location.pathname;
  const isTarget =
    /\/fiction\/\d+(?:\/[^/]+)?\/chapter\/\d+/i.test(path) ||
    /^\/fiction\/\d+(?:\/[^/]+)?\/?$/i.test(path) ||
    /^\/my\/(follows|favorites|readlater)\b/i.test(path);

  if (!isTarget) return;

  try {
    if (window.localStorage.getItem("rr_hud_enabled") === "false") {
      return;
    }
  } catch (_) {}

  document.documentElement.classList.add("rr-hud-pending");

  // Pre-warm storage promise so document_end mounts with zero storage wait
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    window.__rrEarlyStatePromise = chrome.storage.local.get(null).then((data) => {
      const enabled = data.enabled !== false;
      try {
        window.localStorage.setItem("rr_hud_enabled", enabled ? "true" : "false");
      } catch (_) {}
      if (!enabled) {
        document.documentElement.classList.remove("rr-hud-pending");
      }
      return data;
    }).catch(() => null);
  }

  // Safety timeout: never leave page hidden if content script fails to mount
  window.setTimeout(() => {
    if (!document.documentElement.classList.contains("rr-hud-active")) {
      document.documentElement.classList.remove("rr-hud-pending");
    }
  }, 2500);
})();
