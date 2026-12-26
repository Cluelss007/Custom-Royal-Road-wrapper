/**
 * Style 3 Deep OLED LitRPG HUD — Follows, Favorites & Read Later View
 */
(() => {
  const RRFollowsView = {};

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isStaleStory(story) {
    return story.daysSinceUpdate >= 30;
  }

  RRFollowsView.render = function render(root, parsed, state, onDisableHud) {
    const stories = [...parsed.stories];
    const isPlanToRead = parsed.pageKind === "readlater";
    const initialActiveCount = stories.filter((s) => !isStaleStory(s)).length;
    const initialStaleCount = stories.filter(isStaleStory).length;
    let activeTab = parsed.pageKind === "favorites"
      ? "favorites"
      : isPlanToRead
        ? "all"
        : (initialActiveCount === 0 && initialStaleCount > 0 ? "stale" : "all");
    let searchQuery = "";
    let sortMode = "default";
    let visibleLimit = 30;
    const ac = new AbortController();
    root._rrCleanup = () => ac.abort();

    const cacheKey = `rr_follows_v2_cache_${parsed.pageKind}`;
    const page1Ids = new Set(parsed.stories.map((s) => s.id));
    try {
      const rawCache = window.sessionStorage.getItem(cacheKey);
      if (rawCache && parsed.stories.length > 0) {
        const cached = JSON.parse(rawCache);
        if (
          cached &&
          Date.now() - cached.ts < 90000 &&
          Array.isArray(cached.extraStories) &&
          cached.firstId === parsed.stories[0]?.id
        ) {
          cached.extraStories.forEach((s) => {
            if (!page1Ids.has(s.id)) {
              page1Ids.add(s.id);
              stories.push({ ...s, favorite: s.favorite || Boolean(state.favorites?.[s.id]) });
            }
          });
        }
      }
    } catch (_) {}

    // If visiting /my/follows, sync Royal Road's server-reported "Last read" chapters for Fiction Overview
    function syncRrLastRead(storyList) {
      if (parsed.pageKind !== "follows" || !storyList.length) return;
      const rrMap = { ...(state.rrLastReadByFiction || {}) };
      let changed = false;
      storyList.forEach((s) => {
        if (s.id && s.lastReadUrl) {
          rrMap[s.id] = {
            chapterUrl: s.lastReadUrl,
            chapterTitle: s.lastReadLabel || "",
            updatedAt: Date.now()
          };
          changed = true;
        }
      });
      if (changed) {
        state.rrLastReadByFiction = rrMap;
        RRStorage.setState({ rrLastReadByFiction: rrMap });
      }
    }
    syncRrLastRead(stories);
    // If visiting /my/favorites, merge these favorites into local storage so /my/follows knows them
    if (parsed.pageKind === "favorites" && stories.length > 0) {
      const favPatch = { ...(state.favorites || {}) };
      stories.forEach((s) => {
        favPatch[s.id] = { id: s.id, title: s.title, url: s.url, author: s.author, tags: s.tags, updatedAt: Date.now() };
      });
      RRStorage.setState({ favorites: favPatch });
    }

    const logoMarkup = parsed.siteLogoUrl
      ? `<a class="rr-site-logo" href="/" title="Royal Road Home"><img src="${escapeHtml(parsed.siteLogoUrl)}" alt="Royal Road" /></a>`
      : `<a class="rr-site-logo-text" href="/">ROYAL ROAD</a>`;

    root.innerHTML = `
      <header class="rr-topbar">
        <nav class="rr-breadcrumb">
          ${logoMarkup}
          <span class="rr-crumb-sep">›</span>
          <span class="rr-crumb-current">${parsed.pageKind === "favorites" ? "Favorites" : parsed.pageKind === "readlater" ? "Read Later" : "Follows & Library"}</span>
        </nav>
        <div class="rr-topbar-actions">
          <a class="rr-btn ${parsed.pageKind === "follows" ? "rr-btn-gold-outline" : ""}" href="/my/follows">Follows</a>
          <a class="rr-btn ${parsed.pageKind === "favorites" ? "rr-btn-gold-outline" : ""}" href="/my/favorites">Favorites</a>
          <a class="rr-btn ${isPlanToRead ? "rr-btn-gold-outline" : ""}" href="/my/readlater">Read Later</a>
          <button id="rr-native-follows-btn" type="button" class="rr-btn">Original UI</button>
        </div>
      </header>

      <main class="rr-page-wrap">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">
          <div>
            <h1 class="rr-gold" style="margin:0;font-size:22px;letter-spacing:0.05em;text-transform:uppercase;">
              ${isPlanToRead ? "Plan to Read" : parsed.pageKind === "favorites" ? "Favorites" : "Follows &amp; Reading List"}
            </h1>
            <p id="rr-follows-status" style="margin:5px 0 0;font-size:13.5px;color:var(--rr-muted);">
              ${isPlanToRead
                ? "Queued fictions you haven't started yet — filter by status or sort by chapter count."
                : "Stories inactive for 30+ days are moved out of All into their own tab."}
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
            <select id="rr-follows-sort" class="rr-select" style="width:auto;padding:9px 12px;font-size:13.5px;">
              <option value="default">Sort: Default</option>
              ${!isPlanToRead ? `
                <option value="unread-desc">Sort: Unread Chapters (High → Low)</option>
                <option value="unread-asc">Sort: Unread Chapters (Low → High)</option>
              ` : ""}
              <option value="chapters-desc">Sort: Chapters (High → Low)</option>
              <option value="chapters-asc">Sort: Chapters (Low → High)</option>
              <option value="updated">Sort: Recently Updated</option>
            </select>
            <input id="rr-follows-search" class="rr-input" style="width:260px;max-width:100%;padding:9px 12px;font-size:13.5px;" type="text"
              placeholder="Filter by title, author, or tag..." />
          </div>
        </div>

        <div id="rr-follows-tabs" class="rr-tabs-row">
          ${isPlanToRead ? `
            <button type="button" data-tab="all" class="rr-tab-pill"></button>
            <button type="button" data-tab="favorites" class="rr-tab-pill"></button>
            <button type="button" data-tab="ongoing" class="rr-tab-pill"></button>
            <button type="button" data-tab="completed" class="rr-tab-pill"></button>
            <button type="button" data-tab="long" class="rr-tab-pill"></button>
          ` : `
            <button type="button" data-tab="all" class="rr-tab-pill"></button>
            <button type="button" data-tab="favorites" class="rr-tab-pill"></button>
            <button type="button" data-tab="unread" class="rr-tab-pill"></button>
            <button type="button" data-tab="caughtup" class="rr-tab-pill"></button>
            <button type="button" data-tab="stale" class="rr-tab-pill"></button>
          `}
        </div>

        <div id="rr-follows-grid" class="rr-grid-2"></div>

        ${parsed.pagination?.length > 0 ? `
          <div id="rr-follows-pagination" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding-top:8px;">
            ${parsed.pagination.map((p) => `
              <a class="rr-btn ${p.active ? "rr-btn-gold" : ""}" href="${escapeHtml(p.href)}">${escapeHtml(p.label)}</a>
            `).join("")}
          </div>
        ` : ""}
      </main>
    `;

    const searchInput = root.querySelector("#rr-follows-search");
    const sortSelect = root.querySelector("#rr-follows-sort");
    const gridEl = root.querySelector("#rr-follows-grid");

    function renderGrid() {
      const q = searchQuery.trim().toLowerCase();
      const activeStories = stories.filter((s) => !isStaleStory(s));
      const staleStories = stories.filter(isStaleStory);

      const counts = isPlanToRead
        ? {
            all: stories.length,
            favorites: stories.filter((s) => s.favorite).length,
            ongoing: stories.filter((s) => /ongoing/i.test(s.statusLabel || "")).length,
            completed: stories.filter((s) => /completed/i.test(s.statusLabel || "")).length,
            long: stories.filter((s) => (s.chapterCount || 0) >= 100).length
          }
        : {
            all: activeStories.length,
            favorites: stories.filter((s) => s.favorite).length,
            unread: activeStories.filter((s) => s.isUnread).length,
            caughtup: activeStories.filter((s) => !s.isUnread).length,
            stale: staleStories.length
          };

      const labels = isPlanToRead
        ? {
            all: `All (${counts.all})`,
            favorites: `★ Favorites (${counts.favorites})`,
            ongoing: `Ongoing (${counts.ongoing})`,
            completed: `Completed (${counts.completed})`,
            long: `100+ Chapters (${counts.long})`
          }
        : {
            all: `All (${counts.all})`,
            favorites: `★ Favorites (${counts.favorites})`,
            unread: `Unread Updates (${counts.unread})`,
            caughtup: `Caught Up (${counts.caughtup})`,
            stale: `Inactive (30d+) (${counts.stale})`
          };

      root.querySelectorAll("#rr-follows-tabs .rr-tab-pill").forEach((btn) => {
        const key = btn.dataset.tab;
        btn.textContent = labels[key];
        btn.classList.toggle("is-active", key === activeTab);
      });

      const filtered = stories.filter((s) => {
        const matchQ =
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.author.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchQ) return false;
        if (isPlanToRead) {
          if (activeTab === "favorites") return s.favorite;
          if (activeTab === "ongoing") return /ongoing/i.test(s.statusLabel || "");
          if (activeTab === "completed") return /completed/i.test(s.statusLabel || "");
          if (activeTab === "long") return (s.chapterCount || 0) >= 100;
          return true;
        }
        if (activeTab === "stale") return isStaleStory(s);
        if (activeTab === "favorites") return s.favorite;
        if (isStaleStory(s)) return false;
        if (activeTab === "unread") return s.isUnread;
        if (activeTab === "caughtup") return !s.isUnread;
        return true;
      });

      if (sortMode === "unread-desc") {
        const score = (s) => (s.isUnread ? (s.unreadCount ?? 0.5) : -1);
        filtered.sort((a, b) => score(b) - score(a));
      } else if (sortMode === "unread-asc") {
        const score = (s) => (s.isUnread ? (s.unreadCount ?? 999999) : Number.MAX_SAFE_INTEGER);
        filtered.sort((a, b) => score(a) - score(b));
      } else if (sortMode === "chapters-desc") {
        filtered.sort((a, b) => (b.chapterCount ?? -1) - (a.chapterCount ?? -1));
      } else if (sortMode === "chapters-asc") {
        filtered.sort((a, b) => (a.chapterCount ?? Number.MAX_SAFE_INTEGER) - (b.chapterCount ?? Number.MAX_SAFE_INTEGER));
      } else if (sortMode === "updated") {
        filtered.sort((a, b) => (a.daysSinceUpdate ?? 9999) - (b.daysSinceUpdate ?? 9999));
      }

      if (filtered.length === 0) {
        gridEl.innerHTML = stories.length === 0
          ? `<div class="rr-panel" style="grid-column:1/-1;text-align:center;color:var(--rr-muted);padding:28px;display:flex;flex-direction:column;align-items:center;gap:10px;">
               <div>No stories found on this page (make sure you are signed in to Royal Road).</div>
               <button id="rr-empty-native-btn" type="button" class="rr-btn">View Original Page</button>
             </div>`
          : `<div class="rr-panel" style="grid-column:1/-1;text-align:center;color:var(--rr-muted);padding:28px;">No matching stories in this tab.</div>`;
        gridEl.querySelector("#rr-empty-native-btn")?.addEventListener("click", () => onDisableHud?.());
        return;
      }

      const visibleList = filtered.slice(0, visibleLimit);
      const remaining = filtered.length - visibleList.length;

      gridEl.innerHTML = visibleList.map((s) => `
        <article class="rr-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:flex-start;gap:14px;min-width:0;">
              ${s.coverUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(s.coverUrl)}" alt="" style="width:68px;height:98px;object-fit:cover;border-radius:8px;border:1px solid var(--rr-border);flex-shrink:0;" />` : ""}
              <div style="min-width:0;display:flex;flex-direction:column;gap:4px;">
                <a href="${escapeHtml(s.url)}" style="font-size:16.5px;font-weight:700;color:#eef1f6;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                  ${escapeHtml(s.title)}
                </a>
                <div style="font-size:13px;color:var(--rr-muted);">
                  ${s.author
                    ? `by ${s.authorUrl
                      ? `<a class="rr-inline-chap-link" href="${escapeHtml(s.authorUrl)}" style="color:#d6d6d6;">${escapeHtml(s.author)}</a>`
                      : `<span style="color:#d6d6d6;">${escapeHtml(s.author)}</span>`} • `
                    : ""}${s.updatedText ? `Updated ${escapeHtml(s.updatedText)}` : "Followed"}
                </div>
                ${!isPlanToRead && s.lastReadLabel && s.lastReadLabel !== "Open" ? `
                  <div style="font-size:12.5px;color:var(--rr-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    Last read: ${s.lastReadUrl
                      ? `<a class="rr-inline-chap-link" href="${escapeHtml(s.lastReadUrl)}">${escapeHtml(s.lastReadLabel)}</a>`
                      : `<span style="color:#d6d6d6;">${escapeHtml(s.lastReadLabel)}</span>`}
                  </div>
                ` : ""}
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              <button type="button" data-fav-id="${escapeHtml(s.id)}"
                class="rr-btn ${s.favorite ? "rr-gold-pill" : ""}"
                style="padding:5px 10px;min-width:34px;font-size:13px;"
                title="${s.favorite ? "Remove from Favorites" : "Add to Favorites"}">
                ${s.favorite ? "★" : "☆"}
              </button>
              ${isPlanToRead
                ? `${s.chapterCount ? `<span class="rr-gold-pill">${s.chapterCount.toLocaleString()} Ch</span>` : `<span class="rr-muted-pill">${escapeHtml(s.statusLabel || "Queued")}</span>`}`
                : isStaleStory(s)
                  ? `<span class="rr-stale-pill">30d+ inactive</span>`
                  : s.isUnread
                    ? `<span class="rr-gold-pill">${s.unreadCount ? `+${s.unreadCount} new` : "New"}</span>`
                    : `<span class="rr-muted-pill">Caught up</span>`}
            </div>
          </div>

          ${isPlanToRead && s.descSnippet ? `
            <p style="margin:0;font-size:12.5px;line-height:1.5;color:var(--rr-muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
              ${escapeHtml(s.descSnippet)}
            </p>
          ` : ""}

          ${s.tags.length > 0 ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${s.tags.slice(0, 5).map((t) => `
                <button type="button" data-tag="${escapeHtml(t)}" class="rr-tag-chip">${escapeHtml(t)}</button>
              `).join("")}
            </div>
          ` : ""}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:12px;border-top:1px solid #242429;font-size:13px;">
            <span style="color:var(--rr-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${isPlanToRead
                ? [
                    s.rating ? `<strong class="rr-gold">${escapeHtml(s.rating)} ★</strong>` : "",
                    s.statusLabel ? escapeHtml(s.statusLabel) : "",
                    s.chapterCount ? `${s.chapterCount.toLocaleString()} Chapters` : ""
                  ].filter(Boolean).join(" • ") || "Ready to start"
                : `Latest: <a class="rr-inline-chap-link" href="${escapeHtml(s.latestUrl || s.url)}">${escapeHtml(s.latestChapter)}</a>`}
            </span>
            <a class="rr-btn ${isPlanToRead || s.isUnread ? "rr-btn-gold" : ""}" style="padding:7px 14px;font-size:13px;flex-shrink:0;" href="${escapeHtml(isPlanToRead ? s.url : s.continueUrl)}">
              ${isPlanToRead ? "Open Fiction →" : (s.isUnread ? "Continue →" : "Open")}
            </a>
          </div>
        </article>
      `).join("") + (remaining > 0 ? `
        <div style="grid-column:1/-1;display:flex;justify-content:center;padding-top:8px;">
          <button id="rr-follows-show-more" type="button" class="rr-btn rr-btn-gold-outline" style="padding:9px 20px;">
            Show ${Math.min(30, remaining)} more (${remaining} remaining)
          </button>
        </div>
      ` : "");

      gridEl.querySelector("#rr-follows-show-more")?.addEventListener("click", () => {
        visibleLimit += 30;
        renderGrid();
      });

      gridEl.querySelectorAll("[data-fav-id]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const target = stories.find((st) => st.id === btn.dataset.favId);
          if (!target) return;
          target.favorite = await RRStorage.toggleFavorite(target);
          renderGrid();
        });
      });

      gridEl.querySelectorAll("[data-tag]").forEach((chip) => {
        chip.addEventListener("click", () => {
          searchQuery = chip.dataset.tag;
          searchInput.value = searchQuery;
          renderGrid();
        });
      });
    }

    root.querySelectorAll("#rr-follows-tabs .rr-tab-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        visibleLimit = 30;
        renderGrid();
      });
    });

    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      visibleLimit = 30;
      renderGrid();
    });

    sortSelect.addEventListener("change", () => {
      sortMode = sortSelect.value;
      visibleLimit = 30;
      renderGrid();
    });

    root.querySelector("#rr-native-follows-btn").addEventListener("click", () => onDisableHud?.());

    renderGrid();

    // Auto-load remaining pages (page 2, 3, ...) when starting on page 1 so all follows & 30d+ inactive stories appear
    async function loadRemainingPages() {
      const currentUrl = new URL(window.location.href);
      const currentPage = Number(currentUrl.searchParams.get("page") || "1");
      if (currentPage !== 1 || stories.length === 0) return;

      const statusEl = root.querySelector("#rr-follows-status");
      const seenIds = new Set(parsed.stories.map((s) => s.id));
      const extraCollected = [];
      let pagesLoaded = 1;

      const findNextUrl = (paginationList, targetPage) => {
        if (!Array.isArray(paginationList)) return null;
        const exact = paginationList.find((p) => {
          try {
            const u = new URL(p.href, window.location.origin);
            return Number(u.searchParams.get("page")) === targetPage;
          } catch (_) {
            return false;
          }
        });
        if (exact) return exact.href;
        const nextLink = paginationList.find((p) => /next|›|»/i.test(p.label));
        return nextLink ? nextLink.href : null;
      };

      let nextUrl = findNextUrl(parsed.pagination, 2);
      if (!nextUrl && stories.length >= 25) {
        const probe = new URL(window.location.href);
        probe.searchParams.set("page", "2");
        nextUrl = probe.href;
      }

      for (let page = 2; page <= 5 && nextUrl && !ac.signal.aborted; page++) {
        try {
          if (statusEl) {
            statusEl.textContent = `Loading page ${page}... (${stories.length} stories loaded)`;
          }
          const resp = await fetch(nextUrl, { credentials: "same-origin", signal: ac.signal });
          if (!resp.ok) break;
          const html = await resp.text();
          const nextDoc = new DOMParser().parseFromString(html, "text/html");
          const nextParsed = RRParsers.parseFollowsPage(nextDoc, state.favorites || {});
          const fresh = nextParsed.stories.filter((s) => !seenIds.has(s.id));
          if (fresh.length === 0) break;

          fresh.forEach((s) => {
            seenIds.add(s.id);
            extraCollected.push(s);
            const existingIdx = stories.findIndex((x) => x.id === s.id);
            if (existingIdx >= 0) {
              stories[existingIdx] = s;
            } else {
              stories.push(s);
            }
          });
          pagesLoaded = page;

          if (parsed.pageKind === "favorites") {
            const favPatch = { ...(state.favorites || {}) };
            fresh.forEach((s) => {
              favPatch[s.id] = { id: s.id, title: s.title, url: s.url, author: s.author, tags: s.tags, updatedAt: Date.now() };
            });
            state.favorites = favPatch;
            await RRStorage.setState({ favorites: favPatch });
          } else if (parsed.pageKind === "follows") {
            syncRrLastRead(fresh);
          }

          renderGrid();

          nextUrl = findNextUrl(nextParsed.pagination, page + 1);
          if (!nextUrl && fresh.length >= 25) {
            const probe = new URL(window.location.href);
            probe.searchParams.set("page", String(page + 1));
            nextUrl = probe.href;
          }
        } catch (_) {
          break;
        }
      }

      if (statusEl && !ac.signal.aborted) {
        try {
          if (extraCollected.length <= 150) {
            window.sessionStorage.setItem(cacheKey, JSON.stringify({
              ts: Date.now(),
              firstId: parsed.stories[0]?.id || "",
              extraStories: extraCollected
            }));
          }
        } catch (_) {}
        if (pagesLoaded > 1) {
          root.querySelector("#rr-follows-pagination")?.classList.add("rr-hidden");
        }
        if (isPlanToRead) {
          statusEl.textContent = pagesLoaded > 1
            ? `Loaded ${stories.length} queued fictions across ${pagesLoaded} pages.`
            : "Queued fictions you haven't started yet — filter by status or sort by chapter count.";
        } else {
          statusEl.textContent = pagesLoaded > 1
            ? `Loaded ${stories.length} stories across ${pagesLoaded} pages • Stories inactive 30+ days are in Inactive (30d+).`
            : "Stories inactive for 30+ days are moved out of All into their own tab.";
        }
      }
    }

    loadRemainingPages();
  };

  window.RRFollowsView = RRFollowsView;
})();
