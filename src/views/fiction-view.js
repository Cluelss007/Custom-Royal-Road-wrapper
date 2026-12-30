/**
 * Style 3 Deep OLED LitRPG HUD — Fiction Overview View
 */
(() => {
  const RRFictionView = {};

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function scorePct(val) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, (n / 5) * 100));
  }

  RRFictionView.render = function render(root, data, state, onDisableHud) {
    let chapOrderLatest = true;
    let chapQuery = "";
    let reviewSort = "helpful";

    const logoMarkup = data.siteLogoUrl
      ? `<a class="rr-site-logo" href="/" title="Royal Road Home"><img src="${escapeHtml(data.siteLogoUrl)}" alt="Royal Road" /></a>`
      : `<a class="rr-site-logo-text" href="/">ROYAL ROAD</a>`;

    root.innerHTML = `
      <header class="rr-topbar">
        <nav class="rr-breadcrumb">
          ${logoMarkup}
          <span class="rr-crumb-sep">›</span>
          <a class="rr-crumb-link" href="/my/follows">Follows</a>
          <span class="rr-crumb-sep">›</span>
          <span class="rr-crumb-current">${escapeHtml(data.title)}</span>
        </nav>
        <div class="rr-topbar-actions">
          <a class="rr-btn" href="/my/follows">Follows</a>
          <a class="rr-btn" href="/my/favorites">★ Favorites</a>
          <a class="rr-btn" href="/my/readlater">Read Later</a>
          <button id="rr-native-fiction-btn" type="button" class="rr-btn">Original UI</button>
        </div>
      </header>

      <main class="rr-page-wrap">
        <!-- Hero Card -->
        <section class="rr-panel rr-panel-gold rr-hero">
          ${data.coverUrl
            ? `<img class="rr-cover" loading="lazy" decoding="async" src="${escapeHtml(data.coverUrl)}" alt="${escapeHtml(data.title)}" />`
            : `<div class="rr-cover" style="display:flex;align-items:center;justify-content:center;color:var(--rr-gold);font-weight:700;padding:8px;text-align:center;">${escapeHtml(data.title.slice(0, 18))}</div>`}

          <div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
            <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px;">
              <div>
                <h1 style="margin:0;font-size:30px;font-weight:800;line-height:1.18;color:#eef1f6;">${escapeHtml(data.title)}</h1>
                <div style="font-size:15.5px;color:var(--rr-muted);margin-top:6px;">
                  by ${data.authorUrl
                    ? `<a class="rr-inline-chap-link" href="${escapeHtml(data.authorUrl)}" style="font-weight:700;color:#e6e9f0;">${escapeHtml(data.author)}</a>`
                    : `<strong style="color:#e6e9f0;">${escapeHtml(data.author)}</strong>`} • ${escapeHtml(data.statusBadge)} • ${data.chapters.length} Chapters
                </div>
                <div class="rr-rating-bar" style="margin-top:8px;">
                  <div id="rr-rate-stars" class="rr-rate-stars" role="radiogroup" aria-label="Rate this fiction">
                    ${[1, 2, 3, 4, 5].map((n) => `
                      <button type="button" class="rr-rate-star" data-star="${n}" aria-label="Rate ${n} stars">
                        <span class="rr-rate-star-base" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5L2.55 9.07l6.53-.95L12 2.2z"/></svg>
                        </span>
                        <span class="rr-rate-star-fill" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5L2.55 9.07l6.53-.95L12 2.2z"/></svg>
                        </span>
                      </button>
                    `).join("")}
                  </div>
                  <span id="rr-rate-status" class="rr-rate-status">Rate this novel</span>
                  ${data.stats.ratings && data.stats.ratings !== "—"
                    ? `<span style="font-size:12.5px;color:var(--rr-muted);">(${escapeHtml(data.stats.ratings)} ratings)</span>`
                    : ""}
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <span class="rr-gold-pill" style="padding:5px 12px;font-size:14px;">${escapeHtml(data.stats.overall)} ★</span>
                <span class="rr-muted-pill" style="padding:5px 12px;font-size:14px;">${escapeHtml(data.stats.pages)} Pages</span>
              </div>
            </div>

            ${data.tags.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${(data.tagLinks || data.tags.map((t) => ({ label: t, url: "" }))).map((t) => (
                t.url
                  ? `<a class="rr-tag-chip" href="${escapeHtml(t.url)}" style="padding:4px 11px;font-size:13px;">${escapeHtml(t.label)}</a>`
                  : `<span class="rr-tag-chip" style="padding:4px 11px;font-size:13px;">${escapeHtml(t.label)}</span>`
              )).join("")}
            </div>` : ""}

            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:8px;">
              <button id="rr-warnings-toggle" type="button" aria-expanded="false"
                class="${data.warnings.length > 0 ? "rr-warning-pill" : "rr-muted-pill"}"
                style="cursor:pointer;${data.warnings.length === 0 ? "padding:4px 11px;font-size:13px;border-color:#1e2d24;background:#0c1410;color:#6ee7b7;" : ""}">
                ${data.warnings.length > 0
                  ? `&#9888; Warnings (${data.warnings.length}) <span id="rr-warnings-chevron">&#9662;</span>`
                  : `No Warnings <span id="rr-warnings-chevron">&#9662;</span>`}
              </button>
              <div id="rr-warnings-body" class="rr-hidden" style="display:flex;flex-wrap:wrap;gap:8px;">
                ${data.warnings.length > 0
                  ? data.warnings.map((w) => `<span class="rr-warning-pill">&#9888; ${escapeHtml(w)}</span>`).join("")
                  : `<span class="rr-muted-pill" style="padding:4px 11px;font-size:13px;border-color:#1e2d24;background:#0c1410;color:#6ee7b7;">No content warnings listed for this fiction.</span>`}
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:10px;padding-top:4px;">
              <a class="rr-btn rr-btn-gold" style="padding:10px 20px;font-size:14.5px;" href="${escapeHtml(data.continueUrl)}">${escapeHtml(data.continueLabel)}</a>
              <button id="rr-fic-follow" type="button" aria-pressed="${data.isFollowing ? "true" : "false"}"
                class="rr-btn rr-action-btn rr-btn-follow ${data.isFollowing ? "is-active" : ""}">
                ${data.isFollowing ? "✓ Following" : "+ Follow"}
              </button>
              <button id="rr-fic-fav" type="button" aria-pressed="${data.isFavorite ? "true" : "false"}"
                class="rr-btn rr-action-btn rr-btn-fav ${data.isFavorite ? "is-active" : ""}">
                ${data.isFavorite ? "★ Favorited" : "☆ Favorite"}
              </button>
              <button id="rr-fic-readlater" type="button" aria-pressed="${data.isReadLater ? "true" : "false"}"
                class="rr-btn rr-action-btn rr-btn-readlater ${data.isReadLater ? "is-active" : ""}">
                ${data.isReadLater ? "✓ In Read Later" : "◷ Read Later"}
              </button>
            </div>
          </div>
        </section>

        <!-- About Fiction & Statistics -->
        <section class="rr-about-grid">
          <div class="rr-panel" style="display:flex;flex-direction:column;gap:12px;">
            <div class="rr-section-label">About This Fiction</div>
            <div id="rr-about-body" style="font-size:14.5px;line-height:1.7;color:#cfd5e0;"></div>
          </div>

          <div class="rr-panel" style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span class="rr-section-label">Statistics</span>
              <span class="rr-gold" style="font-weight:700;font-size:14px;">${escapeHtml(data.stats.overall)} ★</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
              ${[
                ["Style", data.stats.style],
                ["Story", data.stats.story],
                ["Grammar", data.stats.grammar],
                ["Character", data.stats.character]
              ].map(([label, val]) => `
                <div style="display:flex;align-items:center;gap:10px;">
                  <span style="width:74px;color:var(--rr-muted);">${label}</span>
                  <div class="rr-stat-bar-track"><div class="rr-stat-bar-fill" style="width:${scorePct(val)}%;"></div></div>
                  <span style="width:32px;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(val)}</span>
                </div>
              `).join("")}
            </div>

            <div class="rr-stats-grid" style="font-size:13px;">
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Total Views</div><strong>${escapeHtml(data.stats.totalViews)}</strong></div>
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Avg. Views</div><strong>${escapeHtml(data.stats.avgViews)}</strong></div>
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Followers</div><strong>${escapeHtml(data.stats.followers)}</strong></div>
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Favorites</div><strong>${escapeHtml(data.stats.favorites)}</strong></div>
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Ratings</div><strong>${escapeHtml(data.stats.ratings)}</strong></div>
              <div class="rr-stat-tile"><div style="color:var(--rr-muted);">Pages</div><strong>${escapeHtml(data.stats.pages)}</strong></div>
            </div>
          </div>
        </section>

        <!-- Chapters -->
        <section class="rr-panel" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="rr-section-label">Chapters</span>
              <span class="rr-muted-pill">${data.chapters.length} total</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button id="rr-jump-last-read" type="button" class="rr-btn rr-btn-gold-outline rr-hidden">Jump to Last Read</button>
              <input id="rr-chap-search" class="rr-input" style="width:170px;" type="text" placeholder="Jump to chapter..." />
              <button id="rr-chap-sort" type="button" class="rr-btn">Order: Latest</button>
            </div>
          </div>
          ${data.nextChapterNotice ? `
            <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:8px;border:1px solid rgba(168, 85, 247, 0.5);background:rgba(168, 85, 247, 0.09);color:#e9d5ff;font-size:13.5px;font-weight:500;">
              <span style="display:inline-flex;align-items:center;justify-content:center;color:#c084fc;flex-shrink:0;" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 10.41 3.3 1.9-.75 1.3L11.5 13.2V7H13z"/></svg>
              </span>
              <span>${escapeHtml(data.nextChapterNotice)}</span>
            </div>
          ` : ""}
          <div id="rr-chapter-list" class="rr-chapter-scroll"></div>
        </section>

        <!-- Others Also Liked -->
        <section id="rr-others-liked-section" class="rr-panel rr-panel-gold" style="display:flex;flex-direction:column;gap:16px;padding:20px 22px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="rr-section-label" style="font-size:13.5px;">Others Also Liked</span>
            <span id="rr-others-liked-hint" style="font-size:13px;color:var(--rr-muted);">${data.othersLiked.length > 0 ? "Drag or scroll →" : ""}</span>
          </div>
          <div id="rr-others-liked-body"></div>
        </section>

        <!-- Reviews Dropdown -->
        <section class="rr-panel" style="padding:0;overflow:hidden;">
          <button id="rr-reviews-toggle" type="button" aria-expanded="false"
            style="width:100%;padding:14px 18px;background:transparent;border:none;color:inherit;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;text-align:left;">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="rr-section-label">Reviews</span>
              <span class="rr-gold-pill">${escapeHtml(data.stats.overall)} ★ (${data.reviews.length} loaded)</span>
            </div>
            <span id="rr-reviews-chevron" class="rr-btn">Show Reviews ▾</span>
          </button>

          <div id="rr-reviews-body" class="rr-hidden" style="padding:14px 18px;border-top:1px solid #1e2430;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
              <span style="color:var(--rr-muted);">Community reviews</span>
              <select id="rr-review-sort" class="rr-select" style="width:auto;">
                <option value="helpful">Sort: Most Helpful</option>
                <option value="highest">Sort: Highest Rated</option>
              </select>
            </div>
            <div id="rr-reviews-list" style="display:flex;flex-direction:column;gap:10px;"></div>
          </div>
        </section>
      </main>
    `;

    // About HTML (sanitized)
    const aboutContainer = root.querySelector("#rr-about-body");
    if (data.aboutHtml) {
      aboutContainer.innerHTML = data.aboutHtml;
      aboutContainer.querySelectorAll("script, iframe").forEach((el) => el.remove());
    } else {
      aboutContainer.textContent = "No description provided.";
    }

    // Chapters rendering + Last Read bookmark marker
    const chapListEl = root.querySelector("#rr-chapter-list");
    const extractChapId = (url) => {
      const m = /\/chapter\/(\d+)/i.exec(url || "");
      return m ? m[1] : null;
    };

    // Base Last Read on Royal Road's own progress first:
    // 1) Caret/last-read row marker in #chapters, 2) Continue Reading target directly,
    // 3) Last chapter marked read in #chapters, 4) RR Follows Last read, 5) local history
    let lastReadChapId = null;

    if (data.chapters.length > 0) {
      const explicitLastRead = [...data.chapters].reverse().find((c) => c.isRrLastRead);
      const lastMarkedRead = explicitLastRead || [...data.chapters].reverse().find((c) => c.read);
      if (lastMarkedRead) {
        lastReadChapId = extractChapId(lastMarkedRead.url);
      } else if (/continue/i.test(data.continueLabel)) {
        lastReadChapId = extractChapId(data.continueUrl);
      }
    }

    if (!lastReadChapId) {
      const rrLastUrl = state?.rrLastReadByFiction?.[data.id]?.chapterUrl;
      lastReadChapId = extractChapId(rrLastUrl);
    }

    if (!lastReadChapId) {
      const storedLastUrl = state?.lastReadByFiction?.[data.id]?.chapterUrl ||
        (state?.lastRead?.fictionId === data.id ? state.lastRead.chapterUrl : "");
      lastReadChapId = extractChapId(storedLastUrl);
    }

    const lastReadChronoIdx = lastReadChapId
      ? data.chapters.findIndex((c) => extractChapId(c.url) === lastReadChapId)
      : -1;
    const isDomOldestFirst = data.chapters.length < 2 ||
      Number(extractChapId(data.chapters[0].url) || 0) <= Number(extractChapId(data.chapters[data.chapters.length - 1].url) || 0);

    const bookmarkSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3a2 2 0 0 0-2 2v16l8-4 8 4V5a2 2 0 0 0-2-2H6z"/></svg>`;

    let chapVisibleLimit = 60;
    const jumpLastBtn = root.querySelector("#rr-jump-last-read");
    if (lastReadChapId && jumpLastBtn) {
      jumpLastBtn.classList.remove("rr-hidden");
      jumpLastBtn.addEventListener("click", () => {
        const q = chapQuery.trim().toLowerCase();
        let fullList = data.chapters.filter((c) => !q || c.title.toLowerCase().includes(q));
        if (chapOrderLatest) fullList = [...fullList].reverse();
        const idx = fullList.findIndex((c) => extractChapId(c.url) === lastReadChapId);
        if (idx >= chapVisibleLimit) {
          chapVisibleLimit = idx + 15;
          renderChapters();
        }
        const target = chapListEl.querySelector("[data-last-read='true']");
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }

    function renderChapters() {
      const q = chapQuery.trim().toLowerCase();
      let list = data.chapters
        .map((c, idx) => {
          const readBeforeOrAt = lastReadChronoIdx >= 0 && (isDomOldestFirst ? idx <= lastReadChronoIdx : idx >= lastReadChronoIdx);
          return { ...c, _isRead: Boolean(c.read || readBeforeOrAt) };
        })
        .filter((c) => !q || c.title.toLowerCase().includes(q));
      if (chapOrderLatest) list = [...list].reverse();

      const visibleList = list.slice(0, chapVisibleLimit);
      const remaining = list.length - visibleList.length;

      chapListEl.innerHTML = visibleList.map((c) => {
        const isLastRead = Boolean(lastReadChapId && extractChapId(c.url) === lastReadChapId);
        return `
          <div class="rr-chapter-row" ${isLastRead ? `data-last-read="true" style="background-color:rgba(212,170,82,0.09);border-radius:6px;padding-left:10px;padding-right:10px;"` : ""}>
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              ${isLastRead
                ? `<span class="rr-gold" style="display:inline-flex;align-items:center;flex-shrink:0;" title="Last read chapter">${bookmarkSvg}</span>`
                : `<span style="width:7px;height:7px;border-radius:999px;flex-shrink:0;background:${c._isRead ? "#2a3244" : "#c59b48"};"></span>`}
              <a href="${escapeHtml(c.url)}" class="${isLastRead ? "rr-gold" : ""}" style="font-weight:${isLastRead ? "700" : "400"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.title)}</a>
              ${isLastRead ? `<span class="rr-gold-pill" style="padding:2px 8px;font-size:11px;flex-shrink:0;">Last Read</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
              <span style="color:var(--rr-muted);">${escapeHtml(c.date)}</span>
              <a class="rr-btn ${isLastRead ? "rr-btn-gold" : ""}" style="padding:3px 9px;font-size:11.5px;" href="${escapeHtml(c.url)}">${isLastRead ? "Resume" : "Read"}</a>
            </div>
          </div>
        `;
      }).join("") + (remaining > 0 ? `
        <div style="padding:12px 0 4px;display:flex;justify-content:center;">
          <button id="rr-chaps-show-more" type="button" class="rr-btn rr-btn-gold-outline">
            Show ${Math.min(60, remaining)} more (${remaining} remaining)
          </button>
        </div>
      ` : "") || `<div style="color:var(--rr-muted);padding:12px 0;">No chapters match "${escapeHtml(chapQuery)}".</div>`;

      chapListEl.querySelector("#rr-chaps-show-more")?.addEventListener("click", () => {
        chapVisibleLimit += 60;
        renderChapters();
      });
    }

    root.querySelector("#rr-chap-search").addEventListener("input", (e) => {
      chapQuery = e.target.value;
      renderChapters();
    });
    root.querySelector("#rr-chap-sort").addEventListener("click", (e) => {
      chapOrderLatest = !chapOrderLatest;
      e.target.textContent = chapOrderLatest ? "Order: Latest" : "Order: Oldest";
      renderChapters();
    });
    renderChapters();

    // Reviews dropdown
    const revBtn = root.querySelector("#rr-reviews-toggle");
    const revBody = root.querySelector("#rr-reviews-body");
    const revList = root.querySelector("#rr-reviews-list");
    function renderReviews() {
      const sorted = [...data.reviews].sort((a, b) => {
        if (reviewSort === "highest") return b.overall - a.overall || b.helpful - a.helpful;
        return b.helpful - a.helpful;
      });
      revList.innerHTML = sorted.map((r) => `
        <div style="padding:12px;border-radius:8px;border:1px solid #1e2430;background:#080a0f;font-size:12.5px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <div><strong style="color:#e6e9f0;">${escapeHtml(r.author)}</strong> <span style="color:var(--rr-muted);">• ${escapeHtml(r.date)}</span></div>
            <span class="rr-gold-pill">${r.overall.toFixed(1)} ★</span>
          </div>
          <div style="line-height:1.6;color:#cfd5e0;">${r.body}</div>
        </div>
      `).join("") || `<div style="color:var(--rr-muted);font-size:12px;">No reviews found on this page.</div>`;
      revList.querySelectorAll("script, iframe").forEach((el) => el.remove());
    }

    let reviewsRendered = false;
    revBtn.addEventListener("click", () => {
      const hidden = revBody.classList.toggle("rr-hidden");
      if (!hidden && !reviewsRendered) {
        reviewsRendered = true;
        renderReviews();
      }
      revBtn.setAttribute("aria-expanded", String(!hidden));
      root.querySelector("#rr-reviews-chevron").textContent = hidden ? "Show Reviews ▾" : "Hide Reviews ▴";
    });
    root.querySelector("#rr-review-sort").addEventListener("change", (e) => {
      reviewSort = e.target.value;
      if (reviewsRendered) renderReviews();
    });

    // Warnings dropdown
    const warnBtn = root.querySelector("#rr-warnings-toggle");
    const warnBody = root.querySelector("#rr-warnings-body");
    const warnChevron = root.querySelector("#rr-warnings-chevron");
    warnBtn?.addEventListener("click", () => {
      const hidden = warnBody.classList.toggle("rr-hidden");
      warnBtn.setAttribute("aria-expanded", String(!hidden));
      if (warnChevron) warnChevron.innerHTML = hidden ? "&#9662;" : "&#9652;";
    });

    // Interactive Star Rating (half-star precision, hooked to Royal Road's native rating controls)
    const rateStarsWrap = root.querySelector("#rr-rate-stars");
    const rateStatusEl = root.querySelector("#rr-rate-status");
    const starBtns = Array.from(root.querySelectorAll("#rr-rate-stars .rr-rate-star"));
    const storedRating = Number(state?.userRatingsByFiction?.[data.id] || 0);
    let currentUserRating = Number(data.userRating || storedRating || 0);

    function renderRateStars(val, isPreview = false) {
      starBtns.forEach((btn, idx) => {
        const starNum = idx + 1;
        const pct = Math.max(0, Math.min(100, (val - (starNum - 1)) * 100));
        const fill = btn.querySelector(".rr-rate-star-fill");
        if (fill) fill.style.width = `${pct}%`;
      });
      if (rateStatusEl) {
        if (val > 0) {
          const display = Number.isInteger(val) ? val.toFixed(1) : String(val);
          rateStatusEl.textContent = isPreview ? `Rate ${display} ★` : `Your rating: ${display} ★`;
          rateStatusEl.classList.toggle("is-rated", !isPreview);
        } else {
          rateStatusEl.textContent = "Rate this novel";
          rateStatusEl.classList.remove("is-rated");
        }
      }
    }

    function applyNativeRating(targetVal, scopeDoc = document) {
      const fresh = RRParsers.findNativeRatingControls(scopeDoc);
      const inputs = (data.nativeRatingInputs || []).filter((el) => el && el.isConnected);
      const pool = inputs.length > 0 ? inputs : fresh.nativeRatingInputs;
      const form = (data.nativeRateForm && data.nativeRateForm.isConnected) ? data.nativeRateForm : fresh.nativeRateForm;

      // 1. Radio / range inputs inside native rating form or page
      const radioMatch = pool.find((el) => {
        if ((el.tagName || "").toUpperCase() !== "INPUT") return false;
        const t = String(el.getAttribute?.("type") || el.type || "").toLowerCase();
        if (t !== "radio") return false;
        const v = parseFloat(el.value || el.getAttribute?.("value") || "");
        return Number.isFinite(v) && Math.abs(v - targetVal) < 0.01;
      });
      if (radioMatch) {
        radioMatch.checked = true;
        radioMatch.dispatchEvent(new Event("input", { bubbles: true }));
        radioMatch.dispatchEvent(new Event("change", { bubbles: true }));
        radioMatch.click();
        const submitBtn = form?.querySelector("button[type='submit'], input[type='submit']");
        if (submitBtn) submitBtn.click();
        else if (typeof form?.requestSubmit === "function") form.requestSubmit();
        return true;
      }

      const rangeInput = pool.find((el) => String(el.type || el.getAttribute?.("type") || "").toLowerCase() === "range");
      if (rangeInput) {
        rangeInput.value = String(targetVal);
        rangeInput.dispatchEvent(new Event("input", { bubbles: true }));
        rangeInput.dispatchEvent(new Event("change", { bubbles: true }));
        const submitBtn = form?.querySelector("button[type='submit'], input[type='submit']");
        if (submitBtn) submitBtn.click();
        else if (typeof form?.requestSubmit === "function") form.requestSubmit();
        return true;
      }

      // 2. Clickable star elements carrying data-value / data-rating
      const starMatch = pool.find((el) => {
        const v = parseFloat(el.getAttribute?.("data-value") || el.getAttribute?.("data-rating") || "");
        return Number.isFinite(v) && Math.abs(v - targetVal) < 0.01;
      });
      if (starMatch) {
        starMatch.click();
        return true;
      }

      return false;
    }

    function getStarValueFromPointer(btn, clientX) {
      const n = Number(btn.dataset.star || 1);
      const rect = btn.getBoundingClientRect();
      if (rect.width > 0 && clientX - rect.left < rect.width / 2) {
        return Math.max(0.5, n - 0.5);
      }
      return n;
    }

    renderRateStars(currentUserRating);

    starBtns.forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        renderRateStars(getStarValueFromPointer(btn, e.clientX), true);
      });
      btn.addEventListener("focus", () => {
        renderRateStars(Number(btn.dataset.star || 1), true);
      });
      btn.addEventListener("click", async (e) => {
        const chosen = getStarValueFromPointer(btn, e.clientX);
        currentUserRating = chosen;
        renderRateStars(chosen, false);

        const nextRatings = { ...(state.userRatingsByFiction || {}), [data.id]: chosen };
        state.userRatingsByFiction = nextRatings;
        await RRStorage.setState({ userRatingsByFiction: nextRatings });

        const applied = applyNativeRating(chosen);
        if (!applied) {
          const rateTrigger = (data.nativeRateBtn && data.nativeRateBtn.isConnected)
            ? data.nativeRateBtn
            : RRParsers.findNativeRatingControls(document).nativeRateBtn;
          if (rateTrigger) {
            rateTrigger.click();
            window.setTimeout(() => {
              const appliedAfterOpen = applyNativeRating(chosen);
              if (!appliedAfterOpen && rateStatusEl) {
                const display = Number.isInteger(chosen) ? chosen.toFixed(1) : String(chosen);
                rateStatusEl.textContent = `Saved ${display} ★ — finish rating in Royal Road dialog`;
              }
            }, 150);
          } else if (rateStatusEl) {
            const display = Number.isInteger(chosen) ? chosen.toFixed(1) : String(chosen);
            rateStatusEl.textContent = `Saved ${display} ★ locally (use Original UI to submit on RR)`;
          }
        }
      });
    });

    rateStarsWrap?.addEventListener("mouseleave", () => renderRateStars(currentUserRating, false));
    rateStarsWrap?.addEventListener("focusout", (e) => {
      if (!rateStarsWrap.contains(e.relatedTarget)) {
        renderRateStars(currentUserRating, false);
      }
    });

    // Native action proxies with distinct active/inactive visuals
    let followingState = Boolean(data.isFollowing);
    let favoriteState = Boolean(data.isFavorite);
    let readLaterState = Boolean(data.isReadLater);

    const followBtn = root.querySelector("#rr-fic-follow");
    const favBtn = root.querySelector("#rr-fic-fav");
    const readLaterBtn = root.querySelector("#rr-fic-readlater");

    function applyActionVisual(btn, active, activeText, inactiveText) {
      if (!btn) return;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.textContent = active ? activeText : inactiveText;
    }

    function getLiveNativeBtn(kind, initialEl) {
      if (initialEl && initialEl.isConnected && RRParsers.isNativeActionVisible(initialEl)) {
        return initialEl;
      }
      const fresh = RRParsers.findNativeFictionActions(document);
      const candidate = kind === "follow"
        ? fresh.nativeFollowBtn
        : kind === "favorite"
          ? fresh.nativeFavoriteBtn
          : kind === "readlater"
            ? fresh.nativeReadLaterBtn
            : null;
      return candidate || (initialEl && initialEl.isConnected ? initialEl : null);
    }

    followBtn?.addEventListener("click", () => {
      const nativeEl = getLiveNativeBtn("follow", data.nativeFollowBtn);
      if (!nativeEl) return;
      nativeEl.click();
      followingState = !followingState;
      applyActionVisual(followBtn, followingState, "✓ Following", "+ Follow");
    });

    favBtn?.addEventListener("click", async () => {
      const nativeEl = getLiveNativeBtn("favorite", data.nativeFavoriteBtn);
      if (!nativeEl) return;
      nativeEl.click();
      favoriteState = !favoriteState;
      applyActionVisual(favBtn, favoriteState, "★ Favorited", "☆ Favorite");
      await RRStorage.setFavoriteExplicit({
        id: data.id,
        title: data.title,
        url: window.location.href,
        author: data.author,
        tags: data.tags
      }, favoriteState);
    });

    readLaterBtn?.addEventListener("click", () => {
      const nativeEl = getLiveNativeBtn("readlater", data.nativeReadLaterBtn);
      if (!nativeEl) return;
      nativeEl.click();
      readLaterState = !readLaterState;
      applyActionVisual(readLaterBtn, readLaterState, "✓ In Read Later", "◷ Read Later");
    });

    // Keep HUD buttons in sync when Royal Road updates, replaces, or swaps visibility of native buttons after AJAX
    const watchedActions = [
      {
        kind: "follow",
        el: data.nativeFollowBtn,
        rx: /\bfollowing\b|\bunfollow\b|\bremove\b/i,
        onUpdate: (active) => {
          followingState = active;
          applyActionVisual(followBtn, active, "✓ Following", "+ Follow");
        }
      },
      {
        kind: "favorite",
        el: data.nativeFavoriteBtn,
        rx: /\bfavorited\b|\bunfavorite\b|\bremove\b/i,
        onUpdate: (active) => {
          favoriteState = active;
          applyActionVisual(favBtn, active, "★ Favorited", "☆ Favorite");
        }
      },
      {
        kind: "readlater",
        el: data.nativeReadLaterBtn,
        rx: /\bin\s*read\s*later\b|\badded\b|\bqueued?\b|\bsaved\b|\bremove\b|\bunqueue\b/i,
        onUpdate: (active) => {
          readLaterState = active;
          applyActionVisual(readLaterBtn, active, "✓ In Read Later", "◷ Read Later");
        }
      }
    ].filter((w) => Boolean(w.el));

    const cleanupFns = [];
    root._rrCleanup = () => cleanupFns.forEach((fn) => { try { fn(); } catch (_) {} });

    // Others Also Liked renderer + live observer if Royal Road populates it asynchronously after mount
    const recoBody = root.querySelector("#rr-others-liked-body");
    const recoHint = root.querySelector("#rr-others-liked-hint");
    let recoDragCleanup = null;
    cleanupFns.push(() => {
      recoDragCleanup?.();
      recoDragCleanup = null;
    });

    function wireRecoDragScroll(strip) {
      recoDragCleanup?.();
      recoDragCleanup = null;
      if (!strip) return;

      let isDown = false;
      let didDrag = false;
      let startX = 0;
      let startScroll = 0;
      let dragScale = 1;

      const onDragStart = (e) => e.preventDefault();
      const onPointerDown = (e) => {
        if (e.button !== 0 || e.pointerType === "touch") return;
        isDown = true;
        didDrag = false;
        startX = e.clientX;
        startScroll = strip.scrollLeft;
        const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
        const span = Math.max(strip.clientWidth * 0.75, 1);
        dragScale = maxScroll > 0 ? Math.max(1.8, maxScroll / span) : 1;
      };
      const onMouseMove = (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        if (!didDrag && Math.abs(dx) > 5) {
          didDrag = true;
          strip.classList.add("is-dragging");
        }
        if (didDrag) {
          e.preventDefault();
          strip.scrollLeft = startScroll - dx * dragScale;
        }
      };
      const onMouseUp = () => {
        if (!isDown) return;
        isDown = false;
        strip.classList.remove("is-dragging");
        window.setTimeout(() => { didDrag = false; }, 0);
      };
      const onClickCapture = (e) => {
        if (didDrag) {
          e.preventDefault();
          e.stopPropagation();
          didDrag = false;
        }
      };

      strip.addEventListener("dragstart", onDragStart);
      strip.addEventListener("pointerdown", onPointerDown);
      strip.addEventListener("click", onClickCapture, true);
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);

      recoDragCleanup = () => {
        strip.removeEventListener("dragstart", onDragStart);
        strip.removeEventListener("pointerdown", onPointerDown);
        strip.removeEventListener("click", onClickCapture, true);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };
    }

    function renderOthersLiked(items) {
      if (!recoBody) return;
      if (recoHint) recoHint.textContent = items.length > 0 ? "Drag or scroll →" : "";
      if (items.length === 0) {
        recoDragCleanup?.();
        recoDragCleanup = null;
        recoBody.innerHTML = `<div style="font-size:13px;color:var(--rr-muted);">No recommendations listed for this fiction yet.</div>`;
        return;
      }
      recoBody.innerHTML = `
        <div class="rr-reco-strip">
          ${items.map((item) => `
            <a class="rr-reco-card" draggable="false" href="${escapeHtml(item.url)}">
              <div style="display:flex;gap:16px;align-items:flex-start;">
                ${item.coverUrl
                  ? `<img loading="lazy" decoding="async" draggable="false" src="${escapeHtml(item.coverUrl)}" alt="" style="width:112px;height:162px;object-fit:cover;border-radius:8px;border:1px solid var(--rr-gold-border);display:block;flex-shrink:0;" />`
                  : `<div style="width:112px;height:162px;border-radius:8px;border:1px solid var(--rr-gold-border);background:#0d1119;flex-shrink:0;"></div>`}
                <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;padding-top:2px;">
                  <div style="font-size:18px;font-weight:700;line-height:1.3;color:#eef1f6;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(item.title)}</div>
                  ${item.author ? `<div style="font-size:14.5px;color:var(--rr-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">by ${escapeHtml(item.author)}</div>` : ""}
                  ${item.rating ? `<span class="rr-gold-pill" style="font-size:13.5px;padding:3px 10px;align-self:flex-start;margin-top:2px;">${escapeHtml(item.rating)}</span>` : ""}
                </div>
              </div>
              ${item.tags.length > 0 ? `
                <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:12px;border-top:1px solid #1b212e;">
                  ${item.tags.map((t) => `<span class="rr-tag-chip" style="font-size:12.5px;padding:4px 10px;">${escapeHtml(t)}</span>`).join("")}
                </div>
              ` : ""}
            </a>
          `).join("")}
        </div>
      `;
      wireRecoDragScroll(recoBody.querySelector(".rr-reco-strip"));
    }

    renderOthersLiked(data.othersLiked);

    if (data.othersLiked.length === 0) {
      let resolvedRecos = false;
      const tryRefreshRecos = () => {
        if (resolvedRecos || !root.isConnected) return false;
        const fresh = RRParsers.extractOthersAlsoLiked(document, data.id);
        if (fresh.length > 0) {
          resolvedRecos = true;
          document.documentElement.classList.remove("rr-awaiting-recos");
          renderOthersLiked(fresh);
          return true;
        }
        return false;
      };

      const recoUrlEl = document.querySelector("#similar-fictions[data-url], .similar-fictions[data-url], [data-url*='similar'], [hx-get*='similar']");
      const lazyRecoUrl = recoUrlEl?.getAttribute("data-url") || recoUrlEl?.getAttribute("hx-get");
      if (lazyRecoUrl) {
        fetch(new URL(lazyRecoUrl, window.location.origin).href, { credentials: "same-origin" })
          .then((res) => (res.ok ? res.text() : ""))
          .then((html) => {
            if (!html || resolvedRecos || !root.isConnected) return;
            const fragDoc = new DOMParser().parseFromString(`<div id="similar-fictions">${html}</div>`, "text/html");
            const fetched = RRParsers.extractOthersAlsoLiked(fragDoc, data.id);
            if (fetched.length > 0) {
              resolvedRecos = true;
              document.documentElement.classList.remove("rr-awaiting-recos");
              renderOthersLiked(fetched);
            }
          })
          .catch(() => {});
      }

      if (typeof MutationObserver !== "undefined" && document.body) {
        let debounceId = null;
        const recoObserver = new MutationObserver((mutations) => {
          if (resolvedRecos) {
            recoObserver.disconnect();
            return;
          }
          const hasNativeMutation = mutations.some((m) => !m.target?.closest?.("#rr-hud-root"));
          if (!hasNativeMutation || debounceId) return;
          debounceId = window.setTimeout(() => {
            debounceId = null;
            if (tryRefreshRecos()) {
              recoObserver.disconnect();
            }
          }, 250);
        });
        recoObserver.observe(document.body, { childList: true, subtree: true });
        const poll1 = window.setTimeout(() => tryRefreshRecos(), 400);
        const timerId = window.setTimeout(() => {
          recoObserver.disconnect();
          document.documentElement.classList.remove("rr-awaiting-recos");
        }, 3000);
        const onLoadRecos = () => tryRefreshRecos();
        window.addEventListener("load", onLoadRecos, { once: true });
        cleanupFns.push(() => {
          recoObserver.disconnect();
          if (debounceId) window.clearTimeout(debounceId);
          window.clearTimeout(poll1);
          window.clearTimeout(timerId);
          window.removeEventListener("load", onLoadRecos);
        });
      }
    }

    if (watchedActions.length > 0 && typeof MutationObserver !== "undefined") {
      const observedTargets = new Set();
      watchedActions.forEach(({ el }) => {
        const container = el.closest?.(".fic-buttons, .fiction-actions, form");
        observedTargets.add(container || el);
      });
      const observers = Array.from(observedTargets).map((target) => {
        const obs = new MutationObserver(() => {
          watchedActions.forEach(({ kind, el, rx, onUpdate }) => {
            const liveEl = getLiveNativeBtn(kind, el);
            if (liveEl) {
              onUpdate(RRParsers.detectNativeActionState(liveEl, rx));
            }
          });
        });
        obs.observe(target, { attributes: true, childList: true, characterData: true, subtree: true });
        return obs;
      });
      cleanupFns.push(() => observers.forEach((obs) => obs.disconnect()));
    }

    root.querySelector("#rr-native-fiction-btn").addEventListener("click", () => onDisableHud?.());
  };

  window.RRFictionView = RRFictionView;
})();
