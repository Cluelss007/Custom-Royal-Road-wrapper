/**
 * Style 3 Deep OLED LitRPG HUD — Chapter Reader View
 */
(() => {
  const RRReaderView = {};

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeClonedNode(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());
    clone.querySelectorAll("[style]").forEach((el) => {
      if (el.style.position === "fixed") {
        el.style.position = "static";
      }
      const tag = el.tagName;
      if (tag !== "H1" && tag !== "H2" && tag !== "H3" && tag !== "H4" && tag !== "H5" && tag !== "H6") {
        el.style.removeProperty("font-size");
        el.style.removeProperty("font-family");
        el.style.removeProperty("line-height");
      }
    });
    return clone;
  }

  RRReaderView.render = function render(root, data, initialState, onDisableHud) {
    let state = initialState;
    let editorMode = null;
    const ac = new AbortController();
    root._rrCleanup = () => ac.abort();

    RRStorage.saveLastRead({
      fictionId: data.fictionId,
      fictionTitle: data.fictionTitle,
      fictionUrl: data.fictionUrl,
      chapterTitle: data.chapterTitle,
      chapterUrl: data.chapterUrl
    });

    const logoMarkup = data.siteLogoUrl
      ? `<a class="rr-site-logo" href="/" title="Royal Road Home"><img src="${escapeHtml(data.siteLogoUrl)}" alt="Royal Road" /></a>`
      : `<a class="rr-site-logo-text" href="/">ROYAL ROAD</a>`;

    root.innerHTML = `
      <header class="rr-topbar">
        <nav class="rr-breadcrumb" aria-label="Breadcrumb">
          ${logoMarkup}
          <span class="rr-crumb-sep">›</span>
          <a class="rr-crumb-link" href="/my/follows">Follows</a>
          <span class="rr-crumb-sep">›</span>
          <a class="rr-crumb-link" href="${escapeHtml(data.fictionUrl)}">${escapeHtml(data.fictionTitle)}</a>
          <span class="rr-crumb-sep">›</span>
          <span class="rr-crumb-current">${escapeHtml(data.chapterTitle)}</span>
        </nav>

        <div class="rr-topbar-actions">
          <button id="rr-settings-btn" type="button" class="rr-btn rr-btn-gold-outline" style="padding:8px 14px;font-size:13.5px;" aria-expanded="false">
            <span class="rr-gold">⚙</span>
            <span>Settings</span>
            <span id="rr-profile-badge" class="hud-muted"></span>
            <span>▾</span>
          </button>

          <div id="rr-settings-menu" class="rr-dropdown rr-hidden">
            <!-- Profile Slots -->
            <div class="rr-dropdown-section">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span class="rr-section-label">Profile Slots</span>
                <div style="display:flex;gap:6px;">
                  <button id="rr-save-slot" type="button" class="rr-btn rr-btn-gold rr-hidden" style="padding:2px 8px;font-size:11px;">Save</button>
                  <button id="rr-new-slot" type="button" class="rr-btn" style="padding:2px 8px;font-size:11px;">+ Slot</button>
                </div>
              </div>
              <div id="rr-slot-grid" class="rr-slot-grid"></div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;color:var(--rr-muted);">
                <span id="rr-slot-status"></span>
                <div style="display:flex;gap:8px;">
                  <button id="rr-rename-slot" type="button" style="background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;padding:0;font-size:11px;">Rename</button>
                  <button id="rr-delete-slot" type="button" style="background:none;border:none;color:#f87171;text-decoration:underline;cursor:pointer;padding:0;font-size:11px;">Delete</button>
                </div>
              </div>
              <div id="rr-slot-editor" class="rr-hidden" style="display:flex;gap:6px;margin-top:8px;">
                <input id="rr-slot-name-input" class="rr-input" type="text" maxlength="24" placeholder="Slot name..." />
                <button id="rr-slot-confirm" type="button" class="rr-btn rr-btn-gold" style="padding:4px 10px;">OK</button>
                <button id="rr-slot-cancel" type="button" class="rr-btn" style="padding:4px 8px;">✕</button>
              </div>
            </div>

            <!-- Theme Presets & Colors -->
            <div class="rr-dropdown-section">
              <div class="rr-section-label">Theme &amp; Colors</div>
              <div class="rr-theme-grid">
                <button type="button" data-rr-theme="charcoal" class="rr-theme-btn">Charcoal</button>
                <button type="button" data-rr-theme="oled" class="rr-theme-btn">OLED</button>
                <button type="button" data-rr-theme="paper" class="rr-theme-btn">Paper</button>
                <button type="button" data-rr-theme="sepia" class="rr-theme-btn">Sepia</button>
              </div>
              <div class="rr-color-row" style="margin-top:8px;">
                <label class="rr-color-box">
                  <span style="color:var(--rr-muted);">Bg</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span id="rr-bg-hex" style="font-family:monospace;color:var(--rr-muted);"></span>
                    <input id="rr-bg-picker" type="color" />
                  </div>
                </label>
                <label class="rr-color-box">
                  <span style="color:var(--rr-muted);">Text</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span id="rr-text-hex" style="font-family:monospace;color:var(--rr-muted);"></span>
                    <input id="rr-text-picker" type="color" />
                  </div>
                </label>
              </div>
            </div>

            <!-- Width & Typography -->
            <div class="rr-dropdown-section">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="color:var(--rr-muted);">Text Width</span>
                <span id="rr-width-label" class="rr-gold" style="font-weight:600;"></span>
              </div>
              <input id="rr-width-range" class="rr-range" type="range" min="40" max="100" step="1" />

              <div class="rr-color-row" style="margin-top:10px;align-items:end;">
                <label>
                  <span style="display:block;color:var(--rr-muted);margin-bottom:4px;">Font</span>
                  <select id="rr-font-select" class="rr-select">
                    <option value="serif">Serif</option>
                    <option value="sans">Sans</option>
                    <option value="mono">Mono</option>
                  </select>
                </label>
                <label>
                  <div style="display:flex;justify-content:space-between;color:var(--rr-muted);margin-bottom:4px;">
                    <span>Size</span>
                    <span id="rr-size-label" style="color:#e6e9f0;font-weight:600;"></span>
                  </div>
                  <input id="rr-size-range" class="rr-range" type="range" min="12" max="32" step="1" />
                </label>
              </div>
            </div>

            <!-- Toggles & Native Fallback -->
            <div class="rr-dropdown-section">
              <label class="rr-toggle-row" title="Preserves purposefully colored skill names and adjusts contrast only when needed">
                <span>Preserve Skill Colors</span>
                <input id="rr-contrast-toggle" type="checkbox" />
              </label>
              <label class="rr-toggle-row">
                <span>Show Author Notes</span>
                <input id="rr-notes-toggle" type="checkbox" />
              </label>
              <button id="rr-native-view-btn" type="button" class="rr-btn" style="width:100%;margin-top:8px;">
                Switch to Original Royal Road UI
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="rr-reader-canvas">
        <div id="rr-reader-inner">
          <div class="rr-chapter-header">
            <h1 class="rr-chapter-title">${escapeHtml(data.chapterTitle)}</h1>
            <div class="rr-chapter-meta">
              <span>${escapeHtml(data.fictionTitle)}</span>
              <span>•</span>
              <span>~${data.readMinutes} min read (${data.wordCount.toLocaleString()} words)</span>
              <span id="rr-chapters-left-slot"></span>
            </div>
          </div>

          <div id="rr-progress-banner-slot"></div>
          <div id="rr-pre-notes"></div>
          <article id="rr-reader-prose"></article>
          <div id="rr-post-notes"></div>

          <footer class="rr-chapter-footer">
            <div>
              ${data.prevUrl
                ? `<a class="rr-btn" href="${escapeHtml(data.prevUrl)}">← Previous Chapter</a>`
                : `<span class="rr-muted-pill">First Chapter</span>`}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${data.commentsEl
                ? `<button id="rr-comments-btn" type="button" class="rr-btn">Comments ▾</button>`
                : ""}
              ${data.nextUrl
                ? `<a class="rr-btn rr-btn-gold" href="${escapeHtml(data.nextUrl)}">Next Chapter →</a>`
                : `<a class="rr-btn" href="${escapeHtml(data.fictionUrl)}">Back to Fiction</a>`}
            </div>
          </footer>

          <section id="rr-comments-drawer" class="rr-comments-drawer rr-hidden"></section>
        </div>
      </main>
    `;

    // Display chapters left (from fiction overview cache / fetch sorted by release date, with native dropdown fallback)
    const chapLeftSlot = root.querySelector("#rr-chapters-left-slot");
    function renderChaptersLeft(left, total = null) {
      if (!chapLeftSlot || typeof left !== "number" || left < 0) return;
      const label = left === 0
        ? "Latest chapter"
        : `${left.toLocaleString()} chapter${left === 1 ? "" : "s"} left`;
      chapLeftSlot.textContent = ` • ${label}`;
      if (typeof total === "number" && total > 0) {
        const pos = Math.max(1, total - left);
        chapLeftSlot.title = `Chapter ${pos.toLocaleString()} of ${total.toLocaleString()}`;
      }
    }

    if (typeof data.chaptersLeft === "number") {
      renderChaptersLeft(data.chaptersLeft, data.totalChapters);
    }

    if (data.fictionId && data.chapterId && data.fictionUrl) {
      const chapCacheKey = `rr_chap_ids_v2_${data.fictionId}`;
      let resolvedFromCache = false;
      try {
        const raw = window.sessionStorage.getItem(chapCacheKey);
        if (raw) {
          const cached = JSON.parse(raw);
          if (cached && Date.now() - cached.ts < 600000 && Array.isArray(cached.ids)) {
            const left = RRParsers.computeChaptersLeft(cached.ids, data.chapterId, data.nextChapId, data.prevChapId);
            if (left !== null) {
              renderChaptersLeft(left, cached.ids.length);
              resolvedFromCache = true;
            }
          }
        }
      } catch (_) {}

      if (!resolvedFromCache) {
        fetch(data.fictionUrl, { credentials: "same-origin", signal: ac.signal })
          .then((res) => (res.ok ? res.text() : ""))
          .then((html) => {
            if (!html || ac.signal.aborted) return;
            const ficDoc = new DOMParser().parseFromString(html, "text/html");
            const rows = Array.from(ficDoc.querySelectorAll("#chapters tbody tr"));
            const parsedRows = rows.map((row, origIdx) => {
              const a = row.querySelector("a[href*='/chapter/']");
              const m = a ? /\/chapter\/(\d+)/i.exec(a.getAttribute("href") || "") : null;
              if (!m) return null;
              const dtAttr = row.querySelector("time")?.getAttribute("datetime") || "";
              const ts = dtAttr ? Date.parse(dtAttr) : NaN;
              return { id: m[1], ts: Number.isFinite(ts) ? ts : null, origIdx };
            }).filter(Boolean);
            if (parsedRows.length === 0) return;

            // Sort strictly chronologically by <time datetime> when present; otherwise preserve DOM order
            const withTimestamps = parsedRows.filter((r) => r.ts !== null).length;
            if (withTimestamps >= parsedRows.length * 0.8) {
              parsedRows.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0) || a.origIdx - b.origIdx);
            }
            const ids = parsedRows.map((r) => r.id);
            try {
              window.sessionStorage.setItem(chapCacheKey, JSON.stringify({ ts: Date.now(), ids }));
            } catch (_) {}
            const left = RRParsers.computeChaptersLeft(ids, data.chapterId, data.nextChapId, data.prevChapId);
            if (left !== null) renderChaptersLeft(left, ids.length);
          })
          .catch(() => {});
      }
    }

    // Mount Reading Progress ("Set Progress") banner if present
    const progressSlot = root.querySelector("#rr-progress-banner-slot");
    if (progressSlot && data.setProgressBtn) {
      const banner = document.createElement("div");
      banner.className = "rr-progress-banner";
      banner.innerHTML = `
        <span style="flex:1;min-width:220px;">${escapeHtml(data.setProgressPrompt)}</span>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <button id="rr-set-progress-btn" type="button" class="rr-btn rr-btn-gold">↻ Set Progress</button>
          <button id="rr-dismiss-progress-btn" type="button" class="rr-btn" style="padding:6px 10px;" title="Dismiss">✕</button>
        </div>
      `;
      progressSlot.appendChild(banner);

      banner.querySelector("#rr-set-progress-btn").addEventListener("click", async (e) => {
        data.setProgressBtn.click();
        e.currentTarget.textContent = "✓ Progress Updated";
        e.currentTarget.disabled = true;
        if (data.fictionId) {
          const rrMap = { ...(state.rrLastReadByFiction || {}) };
          rrMap[data.fictionId] = {
            chapterUrl: data.chapterUrl,
            chapterTitle: data.chapterTitle,
            updatedAt: Date.now()
          };
          await RRStorage.setState({ rrLastReadByFiction: rrMap });
        }
        window.setTimeout(() => banner.remove(), 1400);
      });
      banner.querySelector("#rr-dismiss-progress-btn").addEventListener("click", () => banner.remove());
    }

    // Mount Author Notes as dropdowns: open by default, auto-close after 2s unless interacted with
    function mountAuthorNoteDropdown(container, label, html) {
      const box = document.createElement("div");
      box.className = "rr-author-note";
      box.innerHTML = `
        <button type="button" class="rr-author-note-toggle" aria-expanded="true">
          <span class="rr-author-note-title">${escapeHtml(label)}</span>
          <span class="rr-author-note-chevron" style="color:var(--rr-gold);font-size:12px;">Hide ▴</span>
        </button>
        <div class="rr-author-note-body"></div>
      `;
      const toggleBtn = box.querySelector(".rr-author-note-toggle");
      const chevronEl = box.querySelector(".rr-author-note-chevron");
      const bodyEl = box.querySelector(".rr-author-note-body");
      bodyEl.innerHTML = html;
      bodyEl.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());

      let userInteracted = false;
      function setOpen(open) {
        bodyEl.classList.toggle("is-collapsed", !open);
        toggleBtn.setAttribute("aria-expanded", String(open));
        chevronEl.textContent = open ? "Hide ▴" : "Show ▾";
      }

      const autoTimer = window.setTimeout(() => {
        if (!userInteracted) setOpen(false);
      }, 2000);

      ac.signal.addEventListener("abort", () => window.clearTimeout(autoTimer), { once: true });

      toggleBtn.addEventListener("click", () => {
        userInteracted = true;
        window.clearTimeout(autoTimer);
        setOpen(bodyEl.classList.contains("is-collapsed"));
      });

      container.appendChild(box);
    }

    const preNotesEl = root.querySelector("#rr-pre-notes");
    data.preNotes.forEach((html) => mountAuthorNoteDropdown(preNotesEl, "Author's Note", html));

    const postNotesEl = root.querySelector("#rr-post-notes");
    data.postNotes.forEach((html) => mountAuthorNoteDropdown(postNotesEl, "Author's Post-Chapter Note", html));

    // Mount sanitized chapter prose directly (moving nodes avoids doubling DOM memory)
    const proseEl = root.querySelector("#rr-reader-prose");
    if (data.contentEl) {
      data.contentEl.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());
      data.contentEl.querySelectorAll("[style]").forEach((el) => {
        if (el.style.position === "fixed") el.style.position = "static";
        const tag = el.tagName;
        if (tag !== "H1" && tag !== "H2" && tag !== "H3" && tag !== "H4" && tag !== "H5" && tag !== "H6") {
          el.style.removeProperty("font-size");
          el.style.removeProperty("font-family");
          el.style.removeProperty("line-height");
        }
      });
      data.contentEl.querySelectorAll("img").forEach((img) => {
        img.loading = "lazy";
        img.decoding = "async";
      });
      data.contentEl.querySelectorAll("table").forEach((tbl) => {
        const wrap = document.createElement("div");
        wrap.className = "rr-table-wrap";
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      });
      while (data.contentEl.firstChild) {
        proseEl.appendChild(data.contentEl.firstChild);
      }
      RRColor.normalizeChapterColors(proseEl);
    } else {
      proseEl.innerHTML = "<p>Unable to extract chapter content on this page.</p>";
    }

    // Mount comments on demand if available (detach immediately so ads/avatars aren't kept in body)
    const commentsBtn = root.querySelector("#rr-comments-btn");
    const commentsDrawer = root.querySelector("#rr-comments-drawer");
    if (data.commentsEl) {
      data.commentsEl.remove();
    }
    if (commentsBtn && data.commentsEl) {
      let commentsMounted = false;
      commentsBtn.addEventListener("click", () => {
        if (!commentsMounted) {
          data.commentsEl.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());
          data.commentsEl.querySelectorAll("img").forEach((img) => {
            img.loading = "lazy";
            img.decoding = "async";
          });
          commentsDrawer.appendChild(data.commentsEl);
          commentsMounted = true;
        }
        const hidden = commentsDrawer.classList.toggle("rr-hidden");
        commentsBtn.textContent = hidden ? "Comments ▾" : "Comments ▴";
      });
    }

    // Settings state helpers
    const canvasEl = root.querySelector("#rr-reader-canvas");
    const innerEl = root.querySelector("#rr-reader-inner");
    const bgPicker = root.querySelector("#rr-bg-picker");
    const textPicker = root.querySelector("#rr-text-picker");
    const widthRange = root.querySelector("#rr-width-range");
    const fontSelect = root.querySelector("#rr-font-select");
    const sizeRange = root.querySelector("#rr-size-range");
    const contrastToggle = root.querySelector("#rr-contrast-toggle");
    const notesToggle = root.querySelector("#rr-notes-toggle");

    let draftSettings = { ...RRStorage.getActiveProfile(state) };
    let isInternalStorageWrite = false;

    window.addEventListener("rr-profile-sync", async () => {
      if (isInternalStorageWrite) return;
      state = await RRStorage.getState();
      draftSettings = { ...RRStorage.getActiveProfile(state) };
      renderSettingsUI();
    }, { signal: ac.signal });

    function settingsMatch(a, b) {
      return a.bg === b.bg &&
        a.text === b.text &&
        Number(a.width) === Number(b.width) &&
        a.font === b.font &&
        Number(a.size) === Number(b.size) &&
        Boolean(a.contrastGuard) === Boolean(b.contrastGuard) &&
        Boolean(a.showNotes) === Boolean(b.showNotes);
    }

    function renderSettingsUI() {
      const active = RRStorage.getActiveProfile(state);
      const dirty = !settingsMatch(active, draftSettings);

      canvasEl.style.setProperty("--rr-bg", draftSettings.bg);
      canvasEl.style.setProperty("--rr-text", draftSettings.text);
      canvasEl.style.backgroundColor = draftSettings.bg;
      canvasEl.style.color = draftSettings.text;

      innerEl.style.width = `${draftSettings.width}%`;
      proseEl.classList.remove("rr-font-serif", "rr-font-sans", "rr-font-mono");
      proseEl.classList.add(`rr-font-${draftSettings.font}`);
      proseEl.style.setProperty("--rr-font-size", `${draftSettings.size}px`);
      proseEl.style.setProperty("font-size", `${draftSettings.size}px`, "important");

      root.querySelectorAll(".rr-author-note").forEach((note) => {
        note.classList.toggle("rr-hidden", !draftSettings.showNotes);
      });

      RRColor.applyAuthorColors(proseEl, draftSettings.bg, draftSettings.contrastGuard);

      bgPicker.value = draftSettings.bg;
      textPicker.value = draftSettings.text;
      root.querySelector("#rr-bg-hex").textContent = draftSettings.bg;
      root.querySelector("#rr-text-hex").textContent = draftSettings.text;
      widthRange.value = String(draftSettings.width);
      root.querySelector("#rr-width-label").textContent = `${draftSettings.width}% of screen`;
      fontSelect.value = draftSettings.font;
      sizeRange.value = String(draftSettings.size);
      root.querySelector("#rr-size-label").textContent = `${draftSettings.size}px`;
      contrastToggle.checked = Boolean(draftSettings.contrastGuard);
      notesToggle.checked = Boolean(draftSettings.showNotes);

      root.querySelectorAll(".rr-theme-btn").forEach((btn) => {
        const preset = RRColor.THEME_PRESETS[btn.dataset.rrTheme];
        const isMatch = preset && preset.bg === draftSettings.bg && preset.text === draftSettings.text;
        btn.classList.toggle("is-active", Boolean(isMatch));
      });

      const slotGrid = root.querySelector("#rr-slot-grid");
      slotGrid.innerHTML = state.profiles.map((p) => `
        <button type="button" data-slot-id="${escapeHtml(p.id)}"
          class="rr-slot-chip ${p.id === active.id ? "is-active" : ""}">
          ${escapeHtml(p.name)}
        </button>
      `).join("");

      slotGrid.querySelectorAll(".rr-slot-chip").forEach((chip) => {
        chip.addEventListener("click", async (e) => {
          e.stopPropagation();
          state.activeProfileId = chip.dataset.slotId;
          draftSettings = { ...RRStorage.getActiveProfile(state) };
          renderSettingsUI();
          isInternalStorageWrite = true;
          try {
            await RRStorage.setState({ activeProfileId: state.activeProfileId });
          } finally {
            isInternalStorageWrite = false;
          }
        });
      });

      root.querySelector("#rr-profile-badge").textContent = `• ${active.name}${dirty ? "*" : ""}`;
      root.querySelector("#rr-slot-status").textContent = dirty
        ? `${active.name} (unsaved)`
        : `Active: ${active.name}`;
      root.querySelector("#rr-save-slot").classList.toggle("rr-hidden", !dirty);
      root.querySelector("#rr-delete-slot").classList.toggle("rr-hidden", state.profiles.length <= 1);
    }

    // Dropdown open/close
    const settingsBtn = root.querySelector("#rr-settings-btn");
    const settingsMenu = root.querySelector("#rr-settings-menu");
    const slotEditor = root.querySelector("#rr-slot-editor");
    const slotNameInput = root.querySelector("#rr-slot-name-input");

    function setMenuOpen(open) {
      settingsMenu.classList.toggle("rr-hidden", !open);
      settingsBtn.setAttribute("aria-expanded", String(open));
      if (!open) {
        editorMode = null;
        slotEditor.classList.add("rr-hidden");
      }
    }

    settingsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setMenuOpen(settingsMenu.classList.contains("rr-hidden"));
    });
    settingsMenu.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => setMenuOpen(false), { signal: ac.signal });

    // Profile slot actions
    function openSlotEditor(mode) {
      editorMode = mode;
      const active = RRStorage.getActiveProfile(state);
      slotNameInput.value = mode === "rename" ? active.name : `Custom ${state.profiles.length + 1}`;
      slotEditor.classList.remove("rr-hidden");
      slotNameInput.focus();
      slotNameInput.select();
    }

    root.querySelector("#rr-save-slot").addEventListener("click", async () => {
      const idx = state.profiles.findIndex((p) => p.id === state.activeProfileId);
      if (idx >= 0) {
        state.profiles[idx] = { ...state.profiles[idx], ...draftSettings, id: state.profiles[idx].id, name: state.profiles[idx].name };
        renderSettingsUI();
        isInternalStorageWrite = true;
        try {
          await RRStorage.setState({ profiles: state.profiles });
        } finally {
          isInternalStorageWrite = false;
        }
      }
    });

    root.querySelector("#rr-new-slot").addEventListener("click", () => openSlotEditor("create"));
    root.querySelector("#rr-rename-slot").addEventListener("click", () => openSlotEditor("rename"));
    root.querySelector("#rr-slot-cancel").addEventListener("click", () => {
      editorMode = null;
      slotEditor.classList.add("rr-hidden");
    });

    async function commitSlotEditor() {
      const name = slotNameInput.value.trim();
      if (!name) return;
      if (editorMode === "create") {
        const newSlot = { ...draftSettings, id: `slot-${Date.now()}`, name };
        state.profiles.push(newSlot);
        state.activeProfileId = newSlot.id;
      } else if (editorMode === "rename") {
        const active = RRStorage.getActiveProfile(state);
        active.name = name;
      }
      editorMode = null;
      slotEditor.classList.add("rr-hidden");
      renderSettingsUI();
      isInternalStorageWrite = true;
      try {
        await RRStorage.setState({ profiles: state.profiles, activeProfileId: state.activeProfileId });
      } finally {
        isInternalStorageWrite = false;
      }
    }

    root.querySelector("#rr-slot-confirm").addEventListener("click", commitSlotEditor);
    slotNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitSlotEditor();
      } else if (e.key === "Escape") {
        e.stopPropagation();
        editorMode = null;
        slotEditor.classList.add("rr-hidden");
      }
    });

    root.querySelector("#rr-delete-slot").addEventListener("click", async () => {
      if (state.profiles.length <= 1) return;
      state.profiles = state.profiles.filter((p) => p.id !== state.activeProfileId);
      state.activeProfileId = state.profiles[0].id;
      draftSettings = { ...state.profiles[0] };
      renderSettingsUI();
      isInternalStorageWrite = true;
      try {
        await RRStorage.setState({ profiles: state.profiles, activeProfileId: state.activeProfileId });
      } finally {
        isInternalStorageWrite = false;
      }
    });

    // Controls
    root.querySelectorAll(".rr-theme-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = RRColor.THEME_PRESETS[btn.dataset.rrTheme];
        if (!preset) return;
        draftSettings.theme = btn.dataset.rrTheme;
        draftSettings.bg = preset.bg;
        draftSettings.text = preset.text;
        renderSettingsUI();
      });
    });

    bgPicker.addEventListener("input", () => {
      draftSettings.bg = bgPicker.value;
      draftSettings.theme = "custom";
      renderSettingsUI();
    });

    textPicker.addEventListener("input", () => {
      draftSettings.text = textPicker.value;
      draftSettings.theme = "custom";
      renderSettingsUI();
    });

    widthRange.addEventListener("input", () => {
      draftSettings.width = Number(widthRange.value);
      renderSettingsUI();
    });

    fontSelect.addEventListener("change", () => {
      draftSettings.font = fontSelect.value;
      renderSettingsUI();
    });

    sizeRange.addEventListener("input", () => {
      draftSettings.size = Number(sizeRange.value);
      renderSettingsUI();
    });

    contrastToggle.addEventListener("change", () => {
      draftSettings.contrastGuard = contrastToggle.checked;
      renderSettingsUI();
    });

    notesToggle.addEventListener("change", () => {
      draftSettings.showNotes = notesToggle.checked;
      renderSettingsUI();
    });

    root.querySelector("#rr-native-view-btn").addEventListener("click", () => {
      onDisableHud?.();
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") setMenuOpen(false);
      else if (e.key === "ArrowLeft" && data.prevUrl) window.location.href = data.prevUrl;
      else if (e.key === "ArrowRight" && data.nextUrl) window.location.href = data.nextUrl;
      else if (e.key.toLowerCase() === "s") setMenuOpen(settingsMenu.classList.contains("rr-hidden"));
      else if (e.key.toLowerCase() === "n") {
        draftSettings.showNotes = !draftSettings.showNotes;
        renderSettingsUI();
      }
    }, { signal: ac.signal });

    renderSettingsUI();
  };

  window.RRReaderView = RRReaderView;
})();
