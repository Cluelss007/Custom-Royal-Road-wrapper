/**
 * Content script entrypoint for Royal Road HUD Reader.
 * Mounts Style 3 UI cleanly over Chapter, Follows/Favorites, and Fiction Overview pages,
 * and reacts live to popup enable/disable or profile slot switches.
 */
(() => {
  const ROOT_ID = "rr-hud-root";

  function pruneNativeDom(preserveEls = [], keepAncestry = false) {
    const tokenNodes = Array.from(
      document.querySelectorAll("#__AjaxAntiForgeryForm, input[name='__RequestVerificationToken']")
    ).filter((el) => !el.closest(`#${ROOT_ID}`));

    const protectedEls = [...preserveEls.filter(Boolean), ...tokenNodes];

    if (keepAncestry && protectedEls.length > 0) {
      // Keep ONLY the minimal ancestor spine down to preserved buttons/forms/CSRF tokens
      // and delete every unrelated sibling subtree (ads, sidebars, chapters, carousels, modals).
      const keepSubtrees = new Set();
      const keepAncestors = new Set([document.body]);
      const hudRoot = document.getElementById(ROOT_ID);
      if (hudRoot) keepSubtrees.add(hudRoot);

      protectedEls.forEach((el) => {
        const actionContainer = el.closest(".fic-buttons, .fiction-actions, form, .alert");
        const leafKeep = (actionContainer && (actionContainer.textContent || "").length < 4000) ? actionContainer : el;
        keepSubtrees.add(leafKeep);
        let cur = leafKeep.parentElement;
        while (cur && cur !== document.documentElement) {
          keepAncestors.add(cur);
          cur = cur.parentElement;
        }
      });

      keepAncestors.forEach((anc) => {
        Array.from(anc.children).forEach((child) => {
          if (!keepSubtrees.has(child) && !keepAncestors.has(child)) {
            child.remove();
          }
        });
      });
      return;
    }

    const keepContainer = document.createElement("div");
    keepContainer.id = "rr-native-actions";
    keepContainer.setAttribute("aria-hidden", "true");
    let hasPreserved = false;

    protectedEls.forEach((el) => {
      const container = el.closest(".fic-buttons, .fiction-actions, form, .alert");
      const targetEl = (container && (container.textContent || "").length < 4000) ? container : el;
      if (targetEl && !keepContainer.contains(targetEl)) {
        keepContainer.appendChild(targetEl);
        hasPreserved = true;
      }
    });

    Array.from(document.body.children).forEach((child) => {
      if (child.id !== ROOT_ID) {
        child.remove();
      }
    });

    if (hasPreserved) {
      document.body.appendChild(keepContainer);
    }
  }

  function schedulePruneNativeDom(preserveEls = [], keepAncestry = false) {
    const runPrune = () => {
      if (!document.getElementById(ROOT_ID)) return;
      document.documentElement.classList.remove("rr-awaiting-recos");
      pruneNativeDom(preserveEls, keepAncestry);
    };
    if (document.readyState === "complete") {
      if (document.documentElement.classList.contains("rr-awaiting-recos")) {
        window.setTimeout(runPrune, 1500);
      } else {
        runPrune();
      }
    } else {
      window.addEventListener("load", () => {
        if (document.documentElement.classList.contains("rr-awaiting-recos")) {
          window.setTimeout(runPrune, 1200);
        } else {
          runPrune();
        }
      }, { once: true });
    }
  }

  function teardownHud() {
    document.documentElement.classList.remove("rr-hud-pending");
    document.documentElement.classList.remove("rr-hud-active");
    document.body.classList.remove("rr-hud-active");
    const existing = document.getElementById(ROOT_ID);
    if (existing) {
      existing._rrCleanup?.();
      existing.remove();
    }
  }

  async function mountHud(forceRebuild = false) {
    const pageType = RRParsers.detectPageType();
    if (pageType === "other") {
      document.documentElement.classList.remove("rr-hud-pending");
      return;
    }

    const state = await RRStorage.getState();
    try {
      window.localStorage.setItem("rr_hud_enabled", state.enabled ? "true" : "false");
    } catch (_) {}

    if (!state.enabled) {
      teardownHud();
      return;
    }

    if (forceRebuild) {
      const existing = document.getElementById(ROOT_ID);
      if (existing) {
        existing._rrCleanup?.();
        existing.remove();
      }
    } else if (document.getElementById(ROOT_ID)) {
      document.documentElement.classList.remove("rr-hud-pending");
      return;
    }

    const root = document.createElement("div");
    root.id = ROOT_ID;
    document.documentElement.classList.add("rr-hud-active");
    document.documentElement.classList.remove("rr-hud-pending");
    document.body.classList.add("rr-hud-active");
    document.body.appendChild(root);

    const disableHud = async () => {
      try {
        window.localStorage.setItem("rr_hud_enabled", "false");
      } catch (_) {}
      await RRStorage.setState({ enabled: false });
      teardownHud();
      window.location.reload();
    };

    if (pageType === "chapter") {
      const data = RRParsers.parseChapterPage(document);
      RRReaderView.render(root, data, state, disableHud);
      schedulePruneNativeDom(data.setProgressBtn ? [data.setProgressBtn] : [], Boolean(data.setProgressBtn));
    } else if (pageType === "follows") {
      const data = RRParsers.parseFollowsPage(document, state.favorites || {});
      RRFollowsView.render(root, data, state, disableHud);
      schedulePruneNativeDom([], false);
    } else if (pageType === "fiction") {
      const data = RRParsers.parseFictionPage(document, state.favorites || {});
      if (data.othersLiked.length === 0) {
        document.documentElement.classList.add("rr-awaiting-recos");
      }
      RRFictionView.render(root, data, state, disableHud);
      schedulePruneNativeDom([
        data.nativeFollowBtn,
        data.nativeFavoriteBtn,
        data.nativeReadLaterBtn,
        data.nativeRateBtn,
        data.nativeRateForm,
        ...(data.nativeRatingInputs || [])
      ], true);
    }
  }

  if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.enabled) {
        try {
          window.localStorage.setItem("rr_hud_enabled", changes.enabled.newValue ? "true" : "false");
        } catch (_) {}
        if (changes.enabled.newValue) {
          window.location.reload();
        } else {
          teardownHud();
          window.location.reload();
        }
      } else if ((changes.activeProfileId || changes.profiles) && RRParsers.detectPageType() === "chapter") {
        window.dispatchEvent(new CustomEvent("rr-profile-sync"));
      }
    });
  }

  mountHud();
})();
