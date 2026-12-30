/**
 * DOM parsers for Royal Road pages (Chapter, Follows/Favorites, Fiction Overview).
 */
(() => {
  const RRParsers = {};

  RRParsers.detectPageType = function detectPageType(pathname = window.location.pathname) {
    if (/\/fiction\/\d+(?:\/[^/]+)?\/chapter\/\d+/i.test(pathname)) {
      return "chapter";
    }
    if (/^\/fiction\/\d+(?:\/[^/]+)?\/?$/i.test(pathname)) {
      return "fiction";
    }
    if (/^\/my\/(follows|favorites|readlater)\b/i.test(pathname)) {
      return "follows";
    }
    return "other";
  };

  RRParsers.extractFictionId = function extractFictionId(urlOrPath) {
    const m = /\/fiction\/(\d+)/i.exec(urlOrPath || "");
    return m ? m[1] : null;
  };

  RRParsers.extractSiteLogoUrl = function extractSiteLogoUrl(doc = document) {
    const logoImg =
      doc.querySelector(".page-logo img") ||
      doc.querySelector("a.logo img") ||
      doc.querySelector(".navbar-brand img") ||
      doc.querySelector("img[src*='rr-logo' i]") ||
      doc.querySelector("header img[alt*='Royal Road' i]") ||
      doc.querySelector("header img[src*='logo' i]") ||
      doc.querySelector("img[alt*='Royal Road' i]");
    return logoImg?.src || "";
  };

  /**
   * Computes days elapsed from <time> unixtime/datetime or relative text like "42 days ago" / "2 months ago".
   */
  RRParsers.parseDaysSinceUpdate = function parseDaysSinceUpdate(timeEl, fallbackText = "") {
    if (timeEl) {
      const unix = timeEl.getAttribute("unixtime");
      if (unix && /^\d+$/.test(unix.trim())) {
        const ms = Number(unix.trim()) * 1000;
        const diffDays = (Date.now() - ms) / (1000 * 60 * 60 * 24);
        if (Number.isFinite(diffDays) && diffDays >= 0) return Math.floor(diffDays);
      }
      const dt = timeEl.getAttribute("datetime") || timeEl.getAttribute("title");
      if (dt) {
        const parsed = Date.parse(dt);
        if (!Number.isNaN(parsed)) {
          const diffDays = (Date.now() - parsed) / (1000 * 60 * 60 * 24);
          if (diffDays >= 0) return Math.floor(diffDays);
        }
      }
    }

    const txt = (timeEl?.textContent || fallbackText || "").toLowerCase();
    const m = /(\d+)\s*(second|minute|hour|day|week|month|year)s?(?:\s*ago)?/.exec(txt);
    if (!m) return 0;
    const val = Number(m[1]);
    switch (m[2]) {
      case "second":
      case "minute":
      case "hour":
        return 0;
      case "day":
        return val;
      case "week":
        return val * 7;
      case "month":
        return val * 30;
      case "year":
        return val * 365;
      default:
        return 0;
    }
  };

  RRParsers.toAuthorFavoritesUrl = function toAuthorFavoritesUrl(rawHref) {
    if (!rawHref) return "";
    const resolved = String(rawHref).trim();
    try {
      const base = (typeof window !== "undefined" && window.location?.href) ? window.location.href : "https://www.royalroad.com/";
      const u = new URL(resolved, base);
      const profMatch = /^\/profile\/(\d+)/i.exec(u.pathname);
      if (profMatch) {
        u.pathname = `/profile/${profMatch[1]}/favorites`;
        u.search = "";
        u.hash = "";
        return u.href;
      }
      return u.href;
    } catch (_) {
      const m = /(\/profile\/\d+)/i.exec(resolved);
      return m ? `${m[1]}/favorites` : resolved;
    }
  };

  RRParsers.computeChaptersLeft = function computeChaptersLeft(chapterIds, currentChapterId, nextChapterId = null, prevChapterId = null) {
    if (!Array.isArray(chapterIds) || chapterIds.length === 0 || !currentChapterId) return null;
    const target = String(currentChapterId);
    const ids = chapterIds.map((id) => String(id)).filter(Boolean);
    const idx = ids.indexOf(target);
    if (idx < 0) return null;

    // 1. Most reliable: compare adjacent entries against the chapter's actual Next/Prev links
    if (nextChapterId) {
      const nextStr = String(nextChapterId);
      if (ids[idx + 1] === nextStr) return Math.max(0, ids.length - 1 - idx);
      if (ids[idx - 1] === nextStr) return idx;
    }
    if (prevChapterId) {
      const prevStr = String(prevChapterId);
      if (ids[idx - 1] === prevStr) return Math.max(0, ids.length - 1 - idx);
      if (ids[idx + 1] === prevStr) return idx;
    }

    // 2. Majority trend across adjacent chapter IDs (immune to single re-uploaded prologue/epilogue ID)
    let asc = 0;
    let desc = 0;
    for (let i = 1; i < ids.length; i++) {
      const a = Number(ids[i - 1]);
      const b = Number(ids[i]);
      if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0 && a !== b) {
        if (b > a) asc++;
        else desc++;
      }
    }
    const isOldestFirst = asc >= desc;
    return isOldestFirst ? Math.max(0, ids.length - 1 - idx) : idx;
  };

  RRParsers.parseChapterPage = function parseChapterPage(doc = document) {
    const fictionId = RRParsers.extractFictionId(window.location.pathname);

    const chapterTitleEl =
      doc.querySelector(".fic-header h1") ||
      doc.querySelector("h1.font-white") ||
      doc.querySelector("h1");
    const chapterTitle = chapterTitleEl?.textContent?.trim() || doc.title || "Chapter";

    // Match the actual fiction link by numeric fiction ID (never navbar "Surprise me!" /fiction/random)
    const idLinkSelector = fictionId
      ? `a[href*='/fiction/${fictionId}']:not([href*='/chapter/'])`
      : "a[href*='/fiction/']:not([href*='/chapter/']):not([href*='/fiction/random'])";

    const fictionLinkEl =
      doc.querySelector(`.fic-header ${idLinkSelector}`) ||
      doc.querySelector(`.fic-header h2 a`) ||
      doc.querySelector(idLinkSelector);

    // Royal Road chapter header puts fiction title in .fic-header h2 (not always inside an <a>)
    const headerTitleEl =
      doc.querySelector(".fic-header h2") ||
      doc.querySelector(".fic-header .fic-title") ||
      doc.querySelector(".fic-header h4:not(:has(a[href*='/profile/']))");

    let fictionTitle = headerTitleEl?.textContent?.trim() || "";
    if (!fictionTitle && fictionLinkEl && !/fiction page|back to fiction/i.test(fictionLinkEl.textContent)) {
      fictionTitle = fictionLinkEl.textContent.trim();
    }
    if (!fictionTitle && doc.title) {
      // Tab title format: "<Chapter Title> - <Fiction Title> | Royal Road"
      const cleaned = doc.title.replace(/\s*\|\s*Royal Road\s*$/i, "");
      const prefix = `${chapterTitle} - `;
      if (cleaned.startsWith(prefix)) {
        fictionTitle = cleaned.slice(prefix.length).trim();
      } else {
        const parts = cleaned.split(" - ");
        if (parts.length > 1) fictionTitle = parts[parts.length - 1].trim();
      }
    }
    if (!fictionTitle) fictionTitle = "Fiction";

    const fictionUrl =
      fictionLinkEl?.href ||
      (window.location.pathname.includes("/chapter/")
        ? `${window.location.origin}${window.location.pathname.replace(/\/chapter\/.*$/, "")}`
        : "/my/follows");

    const contentEl =
      doc.querySelector(".chapter-inner.chapter-content") ||
      doc.querySelector(".chapter-content");

    // Extract Author's Notes across both classic (.author-note-portlet) and modern (.author-note / heading) layouts
    const rawNoteContainers = Array.from(
      doc.querySelectorAll(".author-note-portlet, .author-note, [data-author-note]")
    ).filter((el) => !el.closest?.("#rr-hud-root, .comments, #comments"));

    if (rawNoteContainers.length === 0) {
      Array.from(doc.querySelectorAll("div, section, aside, h2, h3, h4, h5")).forEach((el) => {
        if (el.closest?.("#rr-hud-root, .comments, #comments, .chapter-content, .chapter-inner")) return;
        const txt = String(el.textContent || "").replace(/\s+/g, " ").trim();
        if (txt.length > 0 && txt.length < 80 && /^(?:a\s+note\s+from|author'?s?(?:\s+post-chapter)?\s+note)\b/i.test(txt)) {
          const box = el.closest?.(".portlet, section, aside, .card, .panel") || el.parentElement;
          if (box && box !== doc.body && !box.querySelector?.(".chapter-content")) {
            rawNoteContainers.push(box);
          }
        }
      });
    }

    const noteSet = new Set(rawNoteContainers);
    const notePortlets = rawNoteContainers.filter((el) => {
      let cur = el.parentElement;
      while (cur) {
        if (noteSet.has(cur)) return false;
        cur = cur.parentElement;
      }
      return true;
    });

    const preNotes = [];
    const postNotes = [];
    notePortlets.forEach((portlet) => {
      const noteBody = portlet.querySelector?.(".author-note") || portlet.querySelector?.(".portlet-body") || portlet;
      const html = noteBody?.innerHTML?.trim();
      if (!html) return;
      if (contentEl && portlet.compareDocumentPosition) {
        const pos = portlet.compareDocumentPosition(contentEl);
        if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
          preNotes.push(html);
        } else {
          postNotes.push(html);
        }
      } else {
        preNotes.push(html);
      }
      // If a standalone author note lived inside contentEl, remove it so it only renders in the dropdown
      if (contentEl && contentEl !== portlet && contentEl.contains?.(portlet)) {
        portlet.remove?.();
      }
    });

    // Previous / Next navigation links
    let prevUrl = null;
    let nextUrl = null;
    const navLinks = Array.from(doc.querySelectorAll(".nav-buttons a[href], a.btn[href*='/chapter/'], a[href*='/chapter/']"));
    navLinks.forEach((a) => {
      const text = a.textContent.toLowerCase();
      if (!prevUrl && (text.includes("previous") || text.includes("prev"))) {
        prevUrl = a.href;
      } else if (!nextUrl && text.includes("next")) {
        nextUrl = a.href;
      }
    });

    const plainText = contentEl?.textContent?.trim() || "";
    const wordCount = plainText ? plainText.split(/\s+/).length : 0;
    const readMinutes = Math.max(1, Math.round(wordCount / 250));

    // Detect Royal Road's "Set Progress" banner button when user skipped chapters
    const setProgressBtn = Array.from(doc.querySelectorAll("button, a, input[type='submit']"))
      .find((el) => {
        if (el.closest("#rr-hud-root")) return false;
        const txt = (el.value || el.textContent || "").trim();
        return /^set\s*progress$/i.test(txt) || /set-?progress/i.test(el.getAttribute("href") || el.id || "");
      }) || null;

    let setProgressPrompt = "";
    if (setProgressBtn) {
      const box = setProgressBtn.closest(".alert, .note, .portlet-body, .row, div");
      const rawPrompt = (box?.textContent || "").replace(/\s+/g, " ").replace(/set\s*progress/gi, "").trim();
      setProgressPrompt = rawPrompt || "You seem to have skipped some chapters! Move your Reading Progress to this chapter?";
    }

    // Chapters left from the single native "Select a chapter..." dropdown containing this chapter
    const chapMatch = /\/chapter\/(\d+)/i.exec(window.location.pathname || "");
    const chapterId = chapMatch ? chapMatch[1] : null;
    const nextChapId = (/\/chapter\/(\d+)/i.exec(nextUrl || "") || [])[1] || null;
    const prevChapId = (/\/chapter\/(\d+)/i.exec(prevUrl || "") || [])[1] || null;
    let chaptersLeft = null;
    let totalChapters = null;
    if (chapterId) {
      const selects = Array.from(doc.querySelectorAll?.("select") || []);
      const chapSelect = selects.find((sel) =>
        Array.from(sel.querySelectorAll?.("option[value*='/chapter/'], option[data-url*='/chapter/']") || [])
          .some((opt) => (opt.getAttribute?.("value") || opt.getAttribute?.("data-url") || "").includes(`/chapter/${chapterId}`))
      );
      if (chapSelect) {
        const seenOptIds = new Set();
        const optIds = [];
        Array.from(chapSelect.querySelectorAll?.("option[value*='/chapter/'], option[data-url*='/chapter/']") || []).forEach((opt) => {
          const raw = opt.getAttribute?.("value") || opt.getAttribute?.("data-url") || "";
          const m = /\/chapter\/(\d+)/i.exec(raw);
          if (m && !seenOptIds.has(m[1])) {
            seenOptIds.add(m[1]);
            optIds.push(m[1]);
          }
        });
        if (optIds.length > 0) {
          totalChapters = optIds.length;
          chaptersLeft = RRParsers.computeChaptersLeft(optIds, chapterId, nextChapId, prevChapId);
        }
      }
    }

    return {
      siteLogoUrl: RRParsers.extractSiteLogoUrl(doc),
      fictionId,
      fictionTitle,
      fictionUrl,
      chapterId,
      nextChapId,
      prevChapId,
      chapterTitle,
      chapterUrl: window.location.href,
      contentEl,
      preNotes,
      postNotes,
      prevUrl,
      nextUrl,
      wordCount,
      readMinutes,
      chaptersLeft,
      totalChapters,
      setProgressBtn,
      setProgressPrompt,
      commentsEl: doc.querySelector("#comments") || doc.querySelector(".comments-container")
    };
  };

  RRParsers.computeUnreadInfo = function computeUnreadInfo({ latestChapter, lastReadLabel, latestHref, lastReadHref, badgeCount, hasUnreadDot }) {
    if (typeof badgeCount === "number" && badgeCount > 0) {
      return { isUnread: true, unreadCount: badgeCount };
    }

    const linksDiffer = Boolean(latestHref && lastReadHref && latestHref !== lastReadHref);

    const extractChapInfo = (text) => {
      if (!text) return null;
      const trimmed = text.trim();
      // Match dotted/arc chapter numbering first (e.g. "5.43 Compounding", "2.2.20 - Off With The Head")
      const dottedMatch = /^((?:\d+\.)+)(\d+)\b/.exec(trimmed);
      if (dottedMatch) {
        return { prefix: dottedMatch[1], num: Number(dottedMatch[2]) };
      }
      const chapMatch = /^(.*?)\b(?:chapter|ch\.?)\s*(\d+)\b/i.exec(trimmed);
      if (chapMatch) {
        return { prefix: chapMatch[1].trim().toLowerCase(), num: Number(chapMatch[2]) };
      }
      const leadMatch = /^(\d+)(?!\.\d|%)(?=\s|[.:-])/.exec(trimmed);
      if (leadMatch) {
        return { prefix: "", num: Number(leadMatch[1]) };
      }
      return null;
    };

    const latestInfo = extractChapInfo(latestChapter);
    const lastReadInfo = extractChapInfo(lastReadLabel);

    if (latestInfo && lastReadInfo && latestInfo.prefix === lastReadInfo.prefix) {
      const diff = latestInfo.num - lastReadInfo.num;
      if (diff > 0) {
        return { isUnread: true, unreadCount: diff };
      }
      if (diff === 0 && !hasUnreadDot && !linksDiffer) {
        return { isUnread: false, unreadCount: 0 };
      }
    }

    if (hasUnreadDot || linksDiffer) {
      return { isUnread: true, unreadCount: null };
    }

    return { isUnread: false, unreadCount: 0 };
  };

  RRParsers.cleanChapterLinkText = function cleanChapterLinkText(a) {
    if (!a) return "";
    const clone = a.cloneNode(true);
    clone.querySelectorAll("time").forEach((t) => {
      const parent = t.parentElement;
      if (parent && parent !== clone && /^\s*[\d\w\s]+ago\s*$/i.test(parent.textContent)) {
        parent.remove();
        return;
      }
      if (t.nextSibling && t.nextSibling.nodeType === 3) {
        t.nextSibling.textContent = t.nextSibling.textContent.replace(/^\s*ago\b/i, "");
      }
      t.remove();
    });
    return clone.textContent.replace(/\s+/g, " ").trim();
  };

  RRParsers.parseFollowsPage = function parseFollowsPage(doc = document, favoritesMap = {}) {
    const pathname = window.location.pathname.toLowerCase();
    const pageKind = pathname.includes("favorites")
      ? "favorites"
      : pathname.includes("readlater")
        ? "readlater"
        : "follows";

    function countUniqueFictionIds(el) {
      const ids = new Set();
      el.querySelectorAll("a[href*='/fiction/']").forEach((a) => {
        if (a.closest(".description, .hidden-content, p")) return;
        const href = a.getAttribute("href") || "";
        if (!/\/fiction\/\d+/i.test(href) || /\/chapter\//i.test(href)) return;
        const fid = RRParsers.extractFictionId(href);
        if (fid) ids.add(fid);
      });
      return ids.size;
    }

    let items = Array.from(doc.querySelectorAll(".fiction-list-item")).filter(
      (el) => el.querySelector("a[href*='/fiction/']")
    );

    if (items.length === 0 || (pageKind === "follows" && items.every((el) => !el.querySelector("time, a[href*='/chapter/']")))) {
      items = [];
      const contentScope =
        doc.querySelector(".page-content-inner") ||
        doc.querySelector(".page-content") ||
        doc.querySelector(".portlet-body") ||
        doc.querySelector("main") ||
        doc.body;

      const seenIds = new Set();
      const candidateLinks = Array.from(contentScope.querySelectorAll("a[href*='/fiction/']"))
        .filter((a) => {
          if (a.closest("header, nav, .page-header, .page-sidebar, .navbar, .description, .hidden-content, p")) return false;
          const href = a.getAttribute("href") || "";
          return /\/fiction\/\d+/i.test(href) && !/\/chapter\//i.test(href);
        });

      candidateLinks.forEach((a) => {
        const id = RRParsers.extractFictionId(a.getAttribute("href"));
        if (!id || seenIds.has(id)) return;
        seenIds.add(id);

        // Walk up to the highest single-fiction card container so cover, time, and chapter links are included
        let card = a.parentElement;
        while (
          card &&
          card.parentElement &&
          card.parentElement !== contentScope &&
          card.parentElement.tagName !== "BODY" &&
          card.parentElement.tagName !== "MAIN" &&
          countUniqueFictionIds(card.parentElement) === 1
        ) {
          card = card.parentElement;
        }
        if (card && !items.includes(card)) {
          items.push(card);
        }
      });
    }

    const resolveHref = (raw) => {
      if (!raw) return "";
      try {
        return new URL(raw, window.location.href).href;
      } catch (_) {
        return raw;
      }
    };

    const stories = [];
    const seenStoryIds = new Set();

    items.forEach((item) => {
      const allFictionLinks = Array.from(item.querySelectorAll("a[href*='/fiction/']"))
        .filter((a) => !a.closest(".description, .hidden-content, p") && /\/fiction\/\d+/i.test(a.getAttribute("href") || "") && !/\/chapter\//i.test(a.getAttribute("href") || ""));

      const titleLink =
        item.querySelector(".fiction-title a[href*='/fiction/']") ||
        item.querySelector("h2 a[href*='/fiction/'], h3 a[href*='/fiction/'], h4 a[href*='/fiction/']") ||
        allFictionLinks.find((a) => a.textContent.trim().length > 0) ||
        allFictionLinks[0];
      if (!titleLink) return;

      const title = titleLink.textContent.trim() || titleLink.getAttribute("title") || "Untitled";
      const url = resolveHref(titleLink.getAttribute("href")) || titleLink.href;
      const id = RRParsers.extractFictionId(url) || url;
      if (seenStoryIds.has(id)) return;
      seenStoryIds.add(id);

      const authorEl =
        item.querySelector("a[href*='/profile/']") ||
        item.querySelector("a[href*='/user/']") ||
        item.querySelector(".author");
      const authorLinkEl = authorEl?.getAttribute?.("href")
        ? authorEl
        : authorEl?.querySelector?.("a[href*='/profile/'], a[href*='/user/']");
      const author = authorEl?.textContent?.trim().replace(/^by\s+/i, "") || "";
      const authorUrl = RRParsers.toAuthorFavoritesUrl(resolveHref(authorLinkEl?.getAttribute?.("href")));

      const coverEl = item.querySelector("img");
      const rawCover = coverEl?.getAttribute("src") || coverEl?.getAttribute("data-src") || coverEl?.src || "";
      const coverUrl = resolveHref(rawCover);

      const cleanChapterText = RRParsers.cleanChapterLinkText;

      const chapterLinks = Array.from(item.querySelectorAll("a[href*='/chapter/']"));
      const nextBtnLink = chapterLinks.find((a) =>
        a.classList.contains("btn") || /continue|next|read/i.test(a.textContent)
      );
      const latestLink = chapterLinks.find((a) => a !== nextBtnLink) || chapterLinks[0] || null;
      const lastReadLink = chapterLinks.find((a) => a !== nextBtnLink && a !== latestLink) || null;
      const continueLink = nextBtnLink || lastReadLink || latestLink;

      const latestChapter = cleanChapterText(latestLink) || "View Fiction";
      const latestUrl = resolveHref(latestLink?.getAttribute("href")) || url;
      const continueUrl = resolveHref(continueLink?.getAttribute("href")) || url;
      const lastReadLabel = lastReadLink
        ? cleanChapterText(lastReadLink)
        : (continueLink && continueLink !== latestLink ? cleanChapterText(continueLink) : "");
      const lastReadUrl = resolveHref(lastReadLink?.getAttribute("href")) || (continueUrl !== latestUrl ? continueUrl : "");

      const timeEl = item.querySelector("time");
      const rawTime = timeEl?.textContent?.trim() || "";
      const relMatch = /(\d+\s*(?:second|minute|hour|day|week|month|year)s?)\b/i.exec(item.textContent || "");
      let updatedText = rawTime || (relMatch ? relMatch[1] : "");
      if (/^\d+\s+(?:second|minute|hour|day|week|month|year)s?$/i.test(updatedText)) {
        updatedText = `${updatedText} ago`;
      }
      const daysSinceUpdate = RRParsers.parseDaysSinceUpdate(timeEl, item.textContent);

      // Detect unread state & exact chapter delta when sequentially numbered
      let badgeCount = null;
      const badgeEl = item.querySelector(".badge, .label-info, .label-warning, .label-primary");
      if (badgeEl) {
        const numMatch = /\d+/.exec(badgeEl.textContent);
        if (numMatch) badgeCount = Number(numMatch[0]);
      }

      const hasUnreadDot = Boolean(
        item.classList.contains("unread") ||
        item.querySelector(".fa-circle, .unread, .font-red, .font-red-mint, .bg-red, .label-danger, [data-unread='true']")
      );

      const { isUnread, unreadCount } = RRParsers.computeUnreadInfo({
        latestChapter,
        lastReadLabel,
        latestHref: resolveHref(latestLink?.getAttribute("href")),
        lastReadHref: resolveHref(lastReadLink?.getAttribute("href")),
        badgeCount,
        hasUnreadDot
      });

      const tags = Array.from(item.querySelectorAll(".tags a, .tags .label, .fiction-tag, a[href*='tagsAdd=']"))
        .map((t) => t.textContent.trim())
        .filter(Boolean);

      const itemText = item.textContent || "";
      let chapterCount = null;
      const chapCountMatch = /(\d[\d,]*)\s*Chapters?\b/i.exec(itemText);
      if (chapCountMatch) {
        chapterCount = Number(chapCountMatch[1].replace(/,/g, ""));
      } else {
        const chapNumFallback = /(?:^|\b)(?:chapter|ch\.?)\s*(\d+)\b|^(\d+)(?!\.\d|%)(?=\s|[.:-])/i.exec(latestChapter || "");
        if (chapNumFallback) {
          chapterCount = Number(chapNumFallback[1] || chapNumFallback[2]);
        }
      }

      const statusLabel = Array.from(item.querySelectorAll(".label, .badge, span"))
        .map((el) => el.textContent.trim())
        .find((t) => /^(ongoing|completed|hiatus|stub|dropped)$/i.test(t)) || "";

      const ratingEl = item.querySelector(".star, [data-content], [aria-label*='star' i]");
      let rating = "";
      if (ratingEl) {
        const rRaw = ratingEl.getAttribute("data-content") ||
          ratingEl.getAttribute("data-original-title") ||
          ratingEl.getAttribute("aria-label") ||
          ratingEl.getAttribute("title") || "";
        const rM = /(\d+(?:\.\d+)?)/.exec(rRaw);
        if (rM) {
          rating = rM[1];
        } else {
          const starCls = /\bstars?-(\d{2})\b/i.exec(ratingEl.className || "");
          if (starCls) rating = (Number(starCls[1]) / 10).toFixed(1);
        }
      }

      const descSnippet = (item.querySelector(".hidden-content, .description, p")?.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);

      stories.push({
        id,
        title,
        url,
        author,
        authorUrl,
        coverUrl,
        latestChapter,
        latestUrl,
        continueUrl,
        lastReadLabel,
        lastReadUrl,
        updatedText,
        daysSinceUpdate,
        isUnread,
        unreadCount,
        chapterCount,
        statusLabel,
        rating,
        descSnippet,
        tags,
        favorite: pageKind === "favorites" || Boolean(favoritesMap[id])
      });
    });

    const pageAnchors = Array.from(
      doc.querySelectorAll("ul.pagination a[href], .pagination a[href], a[href*='?page='], a[href*='&page=']")
    );
    const seenPageHrefs = new Set();
    const pagination = [];
    pageAnchors.forEach((a) => {
      const raw = (a.getAttribute("href") || "").trim();
      if (!raw || raw.startsWith("#") || /^javascript:/i.test(raw)) return;
      const label = a.textContent.trim();
      const href = resolveHref(raw);
      if (!label || !href || seenPageHrefs.has(`${label}:${href}`)) return;
      seenPageHrefs.add(`${label}:${href}`);
      pagination.push({
        label,
        href,
        active: Boolean(a.closest(".active"))
      });
    });

    return { pageKind, stories, pagination, siteLogoUrl: RRParsers.extractSiteLogoUrl(doc) };
  };

  RRParsers.parseStatsBlock = function parseStatsBlock(statsBox) {
    const out = {};
    if (!statsBox) return out;

    const extractStarValue = (el) => {
      if (!el) return null;
      const attrs = ["data-content", "data-original-title", "data-bs-original-title", "aria-label", "title", "data-rating", "data-score"];
      for (const attr of attrs) {
        const direct = el.getAttribute?.(attr);
        if (direct) {
          const m = /(\d+(?:\.\d+)?)/.exec(direct);
          if (m && Number(m[1]) > 0 && Number(m[1]) <= 5) return m[1];
        }
        const child = el.querySelector?.(`[${attr}]`)?.getAttribute(attr);
        if (child) {
          const m = /(\d+(?:\.\d+)?)/.exec(child);
          if (m && Number(m[1]) > 0 && Number(m[1]) <= 5) return m[1];
        }
      }
      // Check Royal Road star sprite classes such as "star-47" (4.7) or "star-50" (5.0)
      const clsStr = `${el.className || ""} ${el.querySelector?.("[class*='star-']")?.className || ""}`;
      const clsMatch = /\bstars?-(\d{2})\b/i.exec(clsStr);
      if (clsMatch) {
        return (Number(clsMatch[1]) / 10).toFixed(1);
      }
      if (typeof RRParsers.extractCardRating === "function") {
        const cardStar = RRParsers.extractCardRating(el);
        if (cardStar) return cardStar.replace(/\s*★$/, "").trim();
      }
      const mTxt = /(\d+(?:\.\d+)?)\s*(?:\/\s*5|stars?)?/i.exec((el.textContent || "").trim());
      if (mTxt && Number(mTxt[1]) > 0 && Number(mTxt[1]) <= 5) return mTxt[1];
      return null;
    };

    const scoreMap = [
      ["overall", /^overall(?:\s*score)?$/i, /overall\s*score/i],
      ["style", /^style(?:\s*score)?$/i, /style\s*score/i],
      ["story", /^story(?:\s*score)?$/i, /story\s*score/i],
      ["grammar", /^grammar(?:\s*score)?$/i, /grammar\s*score/i],
      ["character", /^character(?:\s*score)?$/i, /character\s*score/i]
    ];

    const items = Array.from(statsBox.querySelectorAll?.("li, tr, dt, .row > div, .stat-item, div, span, p, strong") || []);
    for (let i = 0; i < items.length; i++) {
      const cur = items[i];
      const next = items[i + 1];
      const txt = String(cur.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt || txt.length > 50 || /distribution/i.test(txt)) continue;
      for (const [key, exactRx, looseRx] of scoreMap) {
        if (out[key]) continue;
        if (!exactRx.test(txt) && !looseRx.test(txt)) continue;
        const parentEl = cur.parentElement;
        const parentIsSingleScore = parentEl && parentEl !== statsBox && String(parentEl.textContent || "").length < 80;
        const val =
          extractStarValue(cur) ||
          extractStarValue(cur.nextElementSibling || next) ||
          (parentIsSingleScore ? extractStarValue(parentEl) : null);
        if (val) out[key] = val;
      }
    }

    // Tag-agnostic scan for numeric stats (handles both classic "Label : 123" and modern "123 Label" tiles)
    const lines = (statsBox.textContent || "")
      .replace(/\r/g, "")
      .split("\n")
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter(Boolean);

    const numMap = [
      ["totalViews", /\btotal\s*views\b/i, /(?:total\s*views\s*[:\s]*([\d,]+)|([\d,]+)\s+total\s*views\b)/i],
      ["avgViews", /\b(?:average|avg\.?)\s*views\b/i, /(?:(?:average|avg\.?)\s*views\s*[:\s]*([\d,]+)|([\d,]+)\s+(?:average|avg\.?)\s*views\b)/i],
      ["followers", /\bfollowers\b/i, /(?:followers\s*[:\s]*([\d,]+)|([\d,]+)\s+followers\b)/i],
      ["favorites", /\bfavorites\b/i, /(?:favorites\s*[:\s]*([\d,]+)|([\d,]+)\s+favorites\b)/i],
      ["ratings", /\bratings\b/i, /(?:ratings\s*[:\s]*([\d,]+)|([\d,]+)\s+ratings\b)/i],
      ["pages", /\b(?:total\s*)?pages\b/i, /(?:(?:total\s*)?pages\s*(?:\([^)]*\))?\s*[?:~\u2248\s]*([\d,]+)|([\d,]+)\s+(?:total\s*)?pages\b)/i]
    ];

    const matchingKeysFor = (text) =>
      numMap.filter(([, labelRx]) => labelRx.test(text)).map(([key]) => key);

    // 1. Self-contained stat tiles / rows (handles both "2,379,144 Total Views" and "Total Views : 2,379,144")
    const statNodes = Array.from(statsBox.querySelectorAll?.("li, tr, dt, dd, div, span") || []);
    for (let i = 0; i < statNodes.length; i++) {
      const node = statNodes[i];
      if (!node || node.closest?.(".popover, [role='tooltip']")) continue;
      const txt = String(node.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt || txt.length > 100) continue;

      const matchedKeys = matchingKeysFor(txt);
      if (matchedKeys.length !== 1) continue;

      const key = matchedKeys[0];
      if (out[key]) continue;
      const [, labelRx] = numMap.find(([k]) => k === key);

      // Same-element match: either "<number> <label>" or "<label> ... <number>"
      const beforeLabel = txt.split(labelRx)[0].trim();
      const numBefore = /([\d,]+)\s*$/.exec(beforeLabel);
      if (numBefore) {
        out[key] = numBefore[1];
        continue;
      }
      const afterLabel = txt.replace(labelRx, "").trim();
      const numAfter = /^[?:~\u2248\-\s]*([\d,]+)\b/.exec(afterLabel);
      if (numAfter && !/words\s*per\s*page/i.test(afterLabel)) {
        out[key] = numAfter[1];
        continue;
      }

      // Check previous sibling inside a single-stat tile (modern RR: <div>2,379,144</div><div>Total Views</div>)
      const parentEl = node.parentElement;
      const parentMatches = parentEl ? matchingKeysFor(String(parentEl.textContent || "")) : [];
      if (parentEl && parentEl !== statsBox && parentMatches.length === 1) {
        let prev = node.previousElementSibling;
        while (prev) {
          const prevTxt = String(prev.textContent || "").replace(/\s+/g, " ").trim();
          const prevNum = /^[~≈]?\s*([\d,]+)\b/.exec(prevTxt);
          if (prevNum) {
            out[key] = prevNum[1];
            break;
          }
          prev = prev.previousElementSibling;
        }
        if (out[key]) continue;
      }

      // Check next sibling ONLY for classic label -> value pairs (stopping if sibling is another label/word)
      let sib = node.nextElementSibling;
      let hops = 0;
      while (sib && hops < 3) {
        const sibTxt = String(sib.textContent || "").replace(/\s+/g, " ").trim();
        if (sibTxt && !/words\s*per\s*page/i.test(sibTxt)) {
          if (matchingKeysFor(sibTxt).length > 0) break;
          const sibNum = /^[?:~\u2248\s]*([\d,]+)\b/.exec(sibTxt);
          if (sibNum) {
            out[key] = sibNum[1];
            break;
          }
          if (!/^[?:.\-~\u2248\s]+$/.test(sibTxt)) break;
        }
        sib = sib.nextElementSibling;
        hops++;
      }
    }

    // 2. Line-scan fallback with automatic detection of "Number above Label" vs "Label above Number"
    const isNumberFirstLayout = (() => {
      for (let i = 1; i < lines.length; i++) {
        if (matchingKeysFor(lines[i]).length === 1 && /^[~≈]?\s*[\d,]+$/.test(lines[i - 1])) {
          return true;
        }
        if (matchingKeysFor(lines[i - 1]).length === 1 && /^[~≈]?\s*[\d,]+$/.test(lines[i])) {
          return false;
        }
      }
      return false;
    })();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const matchedKeys = matchingKeysFor(line);
      if (matchedKeys.length !== 1) continue;
      const key = matchedKeys[0];
      if (out[key]) continue;

      const [, labelRx] = numMap.find(([k]) => k === key);
      const beforeNum = /([\d,]+)\s*$/.exec(line.split(labelRx)[0].trim());
      const afterNum = /^[?:~\u2248\-\s]*([\d,]+)\b/.exec(line.replace(labelRx, "").trim());
      if (beforeNum) {
        out[key] = beforeNum[1];
      } else if (afterNum) {
        out[key] = afterNum[1];
      } else if (isNumberFirstLayout && i > 0 && matchingKeysFor(lines[i - 1]).length === 0) {
        const prevLineNum = /^[~≈]?\s*([\d,]+)\b/.exec(lines[i - 1]);
        if (prevLineNum) out[key] = prevLineNum[1];
      } else if (!isNumberFirstLayout) {
        for (let offset = 1; offset <= 2; offset++) {
          const candLine = lines[i + offset];
          if (!candLine) break;
          if (/words\s*per\s*page/i.test(candLine)) continue;
          if (matchingKeysFor(candLine).length > 0) break;
          const nextLineNum = /^[~≈]?\s*([\d,]+)\b/.exec(candLine);
          if (nextLineNum) {
            out[key] = nextLineNum[1];
            break;
          }
          if (!/^[?:.\-\s]+$/.test(candLine)) break;
        }
      }
    }

    // 3. Flat-text fallback
    const flatText = (statsBox.textContent || "").replace(/\s+/g, " ");
    for (const [key, , flatRx] of numMap) {
      if (!out[key]) {
        const m = flatRx.exec(flatText);
        const val = m?.[1] || m?.[2];
        if (val) out[key] = val;
      }
    }

    return out;
  };

  const KNOWN_RR_WARNING_RE = /^(?:graphic violence|profanity|sexual content|sensitive content|traumati[sz]ing content|gore|ai[- ]assisted(?: content)?|ai[- ]generated(?: content)?|ai[- ]translated(?: content)?)$/i;
  const WARNING_NOISE_RE = /^(?:ongoing|completed|hiatus|stub|dropped|inactive|fiction|original|fan ?fiction|warnings?|content warnings?|this fiction contains:?|contains:?|no warnings?|none|n\/a|report(?: fiction| chapter)?|rate it!?|follow|favorite|read later|not interested|add to collection)$/i;

  function cleanWarningCandidate(raw) {
    if (!raw) return "";
    let s = String(raw).replace(/\s+/g, " ").trim();
    s = s.replace(/^[-•*:\u2022,]+\s*/, "").replace(/:\s*$/, "").trim();
    s = s.replace(/^(?:content\s*)?warnings?\s*[,:\-–—]?\s*/i, "").trim();
    s = s.replace(/^this\s+fiction\s+contains\s*[,:\-–—]?\s*/i, "").trim();
    if (!s || WARNING_NOISE_RE.test(s)) return "";
    return s;
  }

  function isIgnoredWarningNode(el, allowTagsAncestor = false) {
    if (!el || typeof el.closest !== "function") return false;
    const ignoreSel = allowTagsAncestor
      ? ".description, .fiction-stats, .fic-buttons, #similar-fictions, .similar-fictions, .reviews, a.fiction-tag, header, nav, form, button, a.btn, h1, h2, h3, a[href*='/profile/'], a[href*='/user/']"
      : ".description, .fiction-stats, .fic-buttons, #similar-fictions, .similar-fictions, .reviews, .tags, a.fiction-tag, header, nav, form, button, a.btn, h1, h2, h3, a[href*='/profile/'], a[href*='/user/']";
    return Boolean(el.closest(ignoreSel));
  }

  function isSafeWarningWrapper(el, scopeRoot) {
    if (!el || el === scopeRoot || isIgnoredWarningNode(el)) return false;
    if (String(el.textContent || "").length > 400) return false;
    if (el.querySelector?.("h1, .tags, a.fiction-tag, .fic-buttons, .description")) return false;
    return true;
  }

  RRParsers.extractFictionWarnings = function extractFictionWarnings(doc) {
    if (!doc) return [];
    const scopes = [];
    const headerEl = doc.querySelector?.(".fic-header");
    const infoEl = doc.querySelector?.(".fiction-info");
    if (headerEl) scopes.push(headerEl);
    if (infoEl && infoEl !== headerEl) scopes.push(infoEl);
    if (scopes.length === 0) scopes.push(doc);

    const seen = new Set();
    const results = [];

    const pushWarning = (raw) => {
      const cleaned = cleanWarningCandidate(raw);
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      results.push(cleaned);
    };

    const extractFromContainer = (container) => {
      if (!container || isIgnoredWarningNode(container)) return;
      const listItems = Array.from(container.querySelectorAll?.("li") || []);
      if (listItems.length > 0) {
        listItems.forEach((li) => {
          if (!isIgnoredWarningNode(li)) pushWarning(li.textContent);
        });
        return;
      }

      const pillItems = Array.from(container.querySelectorAll?.("span, .label, .badge, a") || []).filter((el) => {
        if (isIgnoredWarningNode(el)) return false;
        const nestedPills = el.querySelectorAll?.("span, .label, .badge, a, li") || [];
        return nestedPills.length === 0;
      });
      if (pillItems.length > 0) {
        let added = 0;
        pillItems.forEach((pill) => {
          const before = results.length;
          pushWarning(pill.textContent);
          if (results.length > before) added++;
        });
        if (added > 0) return;
      }

      const rawText = String(container.textContent || "");
      const stripped = rawText
        .replace(/^\s*(?:content\s*)?warnings?\b\s*[,:\-–—]?\s*/i, "")
        .replace(/^\s*this\s+fiction\s+contains\b\s*[,:\-–—]?\s*/i, "")
        .trim();
      if (!stripped) return;
      const parts = /[\n,•|]/.test(stripped) ? stripped.split(/[\n,•|]+/) : [stripped];
      parts.forEach((part) => pushWarning(part));
    };

    scopes.forEach((scope) => {
      // 1. Explicit warning/danger styled blocks and badges
      const styledEls = Array.from(
        scope.querySelectorAll?.(
          ".font-red-sunglo, .font-red-intense, .font-red, .text-danger, .label-warning, .label-danger, .badge-warning, .badge-danger, .alert-warning, .alert-danger"
        ) || []
      );
      styledEls.forEach((el) => {
        if (isIgnoredWarningNode(el)) return;
        const text = String(el.textContent || "").replace(/\s+/g, " ").trim();
        if (!text) return;
        if (!cleanWarningCandidate(text) && /^(?:content\s*)?warnings?|this\s+fiction\s+contains/i.test(text)) {
          const parentBlock = el.closest?.(".margin-bottom-10, .text-center, div, p, section") || el.parentElement;
          if (isSafeWarningWrapper(parentBlock, scope)) {
            extractFromContainer(parentBlock);
            return;
          }
          const nextEl = el.nextElementSibling;
          if (nextEl) extractFromContainer(nextEl);
          return;
        }
        extractFromContainer(el);
      });

      // 2. Semantic "Warning, this fiction contains:" / "Warning:" blocks anywhere in header/info
      const textBlocks = Array.from(scope.querySelectorAll?.("div, p, section, span, strong") || []);
      textBlocks.forEach((el) => {
        if (isIgnoredWarningNode(el)) return;
        if (el.querySelector?.("h1, .tags, a.fiction-tag, .fic-buttons, .description")) return;
        const text = String(el.textContent || "").replace(/\s+/g, " ").trim();
        if (!text || text.length > 400) return;
        if (!/(?:^|\b)(?:content\s*)?warnings?\s*,?\s*this\s+fiction\s+contains\b|^(?:content\s*)?warnings?\b|^\s*this\s+fiction\s+contains\b/i.test(text)) {
          return;
        }

        const innerList = el.querySelectorAll?.("li") || [];
        if (innerList.length > 0) {
          extractFromContainer(el);
          return;
        }
        const innerPills = Array.from(el.querySelectorAll?.("span, .label, .badge, a") || []).filter((p) => {
          if (isIgnoredWarningNode(p)) return false;
          return (p.querySelectorAll?.("span, .label, .badge, a, li") || []).length === 0 && Boolean(cleanWarningCandidate(p.textContent));
        });
        if (innerPills.length > 0) {
          innerPills.forEach((p) => pushWarning(p.textContent));
          return;
        }

        const parentBlock = el.parentElement;
        if (isSafeWarningWrapper(parentBlock, scope)) {
          extractFromContainer(parentBlock);
          return;
        }
        let sib = el.nextElementSibling;
        let walked = 0;
        let extractedSibs = false;
        while (sib && walked < 8) {
          if (isIgnoredWarningNode(sib) || sib.querySelector?.("h1, .tags, a.fiction-tag, .fic-buttons")) break;
          if (/^(?:UL|OL|DIV|P)$/.test(sib.tagName || "")) {
            extractFromContainer(sib);
            extractedSibs = true;
            break;
          }
          const sibCleaned = cleanWarningCandidate(sib.textContent);
          if (sibCleaned) {
            pushWarning(sibCleaned);
            extractedSibs = true;
          } else {
            break;
          }
          sib = sib.nextElementSibling;
          walked++;
        }
        if (extractedSibs) return;
        extractFromContainer(el);
      });

      // 3. Fallback: known RR warning / AI-content leaf pills in .fic-header or .fiction-info
      const fallbackScope = Array.from(scope.querySelectorAll?.("ul li, ol li, span, a, .label, .badge") || []);
      fallbackScope.forEach((el) => {
        if (isIgnoredWarningNode(el, true)) return;
        if ((el.querySelectorAll?.("span, .label, .badge, a, li, div") || []).length > 0) return;
        const cleaned = cleanWarningCandidate(el.textContent);
        if (cleaned && KNOWN_RR_WARNING_RE.test(cleaned)) {
          pushWarning(cleaned);
        }
      });
    });

    return results;
  };

  RRParsers.isNativeActionVisible = function isNativeActionVisible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    const getAttr = (name) => (typeof el.getAttribute === "function" ? el.getAttribute(name) : null);
    if (getAttr("aria-hidden") === "true" || getAttr("hidden") !== null) return false;
    const cls = String(el.className || "").toLowerCase();
    if (/\b(?:d-none|hidden|sr-only|visually-hidden)\b/.test(cls)) return false;
    const style = String(getAttr("style") || "").toLowerCase();
    if (/display\s*:\s*none|visibility\s*:\s*hidden/.test(style)) return false;
    if (typeof el.closest === "function") {
      const hiddenAnc = el.closest("[hidden], [aria-hidden='true'], .d-none, .hidden");
      if (hiddenAnc && !hiddenAnc.closest?.("#rr-hud-root, #rr-native-actions")) return false;
    }
    return true;
  };

  RRParsers.findNativeFictionActions = function findNativeFictionActions(doc = document) {
    const excludedAncestorSel = "#rr-hud-root, .fiction-stats, .stats-content, .tags, #chapters, .reviews-container, #reviews, .comments, #comments, #similar-fictions, .similar-fictions, header, nav, footer";
    const filterCandidates = (list) =>
      Array.from(list || []).filter((el) => {
        if (!el || el.closest?.(excludedAncestorSel)) return false;
        if (el.tagName === "A") {
          const href = String(el.getAttribute?.("href") || "");
          if (/\/profile\/|\/user\/|\/chapter\//i.test(href)) return false;
        }
        return true;
      });

    const primaryScope = filterCandidates(
      doc.querySelectorAll?.(
        ".fic-buttons button, .fic-buttons input[type='submit'], .fic-buttons input[type='button'], .fic-buttons a, .fic-header button, .fic-header input[type='submit'], .fic-header a, .fiction-actions button, .fiction-actions input[type='submit'], .fiction-actions a, .fiction-info button, .fiction-info a.btn"
      )
    );
    const fallbackScope = filterCandidates(
      doc.querySelectorAll?.("button, input[type='submit'], input[type='button'], a.btn, [role='button'], [data-url]")
    );

    const orderedScope = Array.from(new Set([...primaryScope, ...fallbackScope])).sort((a, b) => {
      const visA = RRParsers.isNativeActionVisible(a) ? 0 : 1;
      const visB = RRParsers.isNativeActionVisible(b) ? 0 : 1;
      if (visA !== visB) return visA - visB;
      const score = (el) => {
        const tag = (el.tagName || "").toUpperCase();
        if (tag === "BUTTON" || tag === "INPUT") return 0;
        if (el.classList?.contains("btn") || el.getAttribute?.("role") === "button") return 1;
        return 2;
      };
      return score(a) - score(b);
    });

    const getBtnLabel = (el) =>
      String(
        el.textContent ||
        el.value ||
        el.getAttribute?.("aria-label") ||
        el.getAttribute?.("title") ||
        el.getAttribute?.("data-original-title") ||
        el.getAttribute?.("data-bs-original-title") ||
        ""
      ).replace(/\s+/g, " ").trim();
    const getBtnTargetUrl = (el) =>
      String(el.getAttribute?.("href") || el.getAttribute?.("data-url") || el.getAttribute?.("formaction") || el.closest?.("form")?.getAttribute?.("action") || "");
    const getBtnMeta = (el) =>
      String(
        el.getAttribute?.("id") ||
        ""
      ) + " " + String(el.getAttribute?.("name") || "") + " " + String(el.getAttribute?.("data-action") || "");

    const nativeFollowBtn = orderedScope.find((el) => {
      const lbl = getBtnLabel(el);
      const url = getBtnTargetUrl(el);
      return (!/\bfollowers?\b/i.test(lbl) && /\b(?:follow(?:ing|ed)?|unfollow)\b/i.test(lbl)) ||
        /\/fictions?\/follow|togglefollow/i.test(url);
    }) || null;

    const nativeFavoriteBtn = orderedScope.find((el) => {
      const lbl = getBtnLabel(el);
      const url = getBtnTargetUrl(el);
      return (!/^\s*\d[\d,]*\s*favorites?\s*$/i.test(lbl) && /\b(?:favorit(?:e|ed|es)?|unfavorite)\b/i.test(lbl)) ||
        /\/fictions?\/favou?rite|togglefav/i.test(url);
    }) || null;

    const nativeReadLaterBtn = orderedScope.find((el) => {
      const lbl = getBtnLabel(el);
      const url = getBtnTargetUrl(el);
      const meta = getBtnMeta(el);
      return /\b(?:read[\s-]*later|reading\s*list|queued?|unqueue)\b/i.test(lbl) ||
        /\/fictions?\/(?:set)?read[-_]?later|toggleread[-_]?later|read[-_]?later/i.test(url) ||
        /\bread[-_]?later\b/i.test(meta);
    }) || null;

    return { nativeFollowBtn, nativeFavoriteBtn, nativeReadLaterBtn };
  };

  RRParsers.findNativeRatingControls = function findNativeRatingControls(doc = document) {
    const excludedSel = "#rr-hud-root, .reviews-container, #reviews, .comments, #comments, #similar-fictions, .similar-fictions, .description, header, nav, footer";
    const filterValid = (list) => Array.from(list || []).filter((el) => el && !el.closest?.(excludedSel));

    const nativeRateForm = filterValid(
      doc.querySelectorAll?.("form[action*='rate' i], form[action*='rating' i], form[id*='rate' i], form[id*='rating' i]")
    )[0] || null;

    const btnScope = filterValid(
      doc.querySelectorAll?.(".fic-header button, .fic-header a, .fic-buttons button, .fic-buttons a, .fiction-info button, .fiction-info a.btn, button, a.btn")
    );
    const nativeRateBtn = btnScope.find((el) => {
      const txt = String(el.textContent || el.value || el.getAttribute?.("aria-label") || el.getAttribute?.("title") || "").replace(/\s+/g, " ").trim();
      if (/^ratings?$/i.test(txt)) return false;
      return /\brate\s*(?:it|this|now)?\b/i.test(txt) || /\b(?:change|update|edit)\s+rating\b/i.test(txt);
    }) || null;

    const inputScope = filterValid(
      (nativeRateForm || doc).querySelectorAll?.(
        "input[type='radio'][name*='rating' i], input[type='radio'][name*='score' i], input[type='range'][name*='rating' i], [data-user-rating], [data-rating][role='button'], [data-value].star, .rating-star[data-value], .star-rating [data-rating]"
      )
    );

    let userRating = 0;
    for (const inp of inputScope) {
      const attrRating = parseFloat(inp.getAttribute?.("data-user-rating") || "");
      if (Number.isFinite(attrRating) && attrRating > 0 && attrRating <= 5) {
        userRating = attrRating;
        break;
      }
      if ((inp.tagName || "").toUpperCase() === "INPUT") {
        const type = String(inp.getAttribute?.("type") || inp.type || "").toLowerCase();
        if ((type === "radio" && inp.checked) || type === "range") {
          const val = parseFloat(inp.value || inp.getAttribute?.("value") || "");
          if (Number.isFinite(val) && val > 0 && val <= 5) {
            userRating = val;
            break;
          }
        }
      }
    }

    return {
      nativeRateForm,
      nativeRateBtn,
      nativeRatingInputs: inputScope,
      userRating
    };
  };

  RRParsers.detectNativeActionState = function detectNativeActionState(el, activeTextRe) {
    if (!el) return false;
    const getAttr = (name) => (typeof el.getAttribute === "function" ? el.getAttribute(name) : null);
    const text = String(
      el.textContent ||
      el.value ||
      getAttr("aria-label") ||
      getAttr("title") ||
      getAttr("data-original-title") ||
      getAttr("data-bs-original-title") ||
      ""
    ).replace(/\s+/g, " ").trim();

    if (
      getAttr("aria-pressed") === "false" ||
      getAttr("data-active") === "false" ||
      getAttr("data-followed") === "false" ||
      getAttr("data-favorited") === "false" ||
      getAttr("data-read-later") === "false" ||
      getAttr("data-state") === "inactive"
    ) {
      return false;
    }

    if (activeTextRe && activeTextRe.test(text)) return true;

    if (
      getAttr("aria-pressed") === "true" ||
      getAttr("data-active") === "true" ||
      getAttr("data-followed") === "true" ||
      getAttr("data-favorited") === "true" ||
      getAttr("data-read-later") === "true" ||
      getAttr("data-state") === "active"
    ) {
      return true;
    }

    // Don't treat an explicit "Add to ..." label as active just because it has a primary/accent button class
    if (/^\s*\+?\s*add\s+to\b/i.test(text)) return false;

    const cls = String(el.className || "").toLowerCase();
    if (/\b(?:active|followed|favorited|selected|btn-primary|btn-success|btn-info|btn-warning|btn-danger|bg-green|bg-blue)\b/.test(cls)) {
      return true;
    }

    const hasCheckIcon = Boolean(el.querySelector?.(".fa-check, .fa-check-circle, [data-icon='check']"));
    return hasCheckIcon;
  };

  RRParsers.extractCardRating = function extractCardRating(card) {
    if (!card) return "";

    const formatNum = (num) => {
      if (!Number.isFinite(num) || num <= 0 || num > 5) return "";
      const rounded = Number(num.toFixed(2));
      return `${Number.isInteger(rounded) ? rounded.toFixed(1) : rounded} ★`;
    };

    const parseRatingFromStr = (str, requireExplicit = false) => {
      if (!str) return "";
      const s = String(str).trim();
      const slash = /(\d+(?:\.\d+)?)\s*(?:\/\s*5\b|out\s+of\s+5\b)/i.exec(s);
      if (slash) return formatNum(parseFloat(slash[1]));
      const cleaned = s.replace(/(?:out\s+of|\/)\s*5\b/gi, "").trim();
      if (!cleaned) return "";
      if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
        return formatNum(parseFloat(cleaned));
      }
      if (!requireExplicit && /\b(?:stars?|rating|score)\b/i.test(cleaned)) {
        const num = /(\d+\.\d+)\b|\b([1-5](?:\.\d+)?)\s*(?:stars?|rating)\b/i.exec(cleaned);
        const val = num?.[1] || num?.[2];
        if (val) return formatNum(parseFloat(val));
      }
      return "";
    };

    // 1. Explicit rating attributes on star/rating nodes first, then card attributes (requiring explicit rating syntax on non-star nodes)
    const explicitAttrNames = ["data-rating", "data-score", "data-content", "data-original-title", "data-bs-original-title", "aria-label", "title"];
    const starNodes = Array.from(
      card.querySelectorAll?.(
        "[data-rating], [data-score], [data-content], [data-original-title], [data-bs-original-title], .star, [class*='star'], [class*='rating'], [aria-label*='star' i], [aria-label*='rating' i], [title*='star' i], [title*='rating' i]"
      ) || []
    );
    for (const el of starNodes) {
      for (const attr of explicitAttrNames) {
        const parsed = parseRatingFromStr(el.getAttribute?.(attr), false);
        if (parsed) return parsed;
      }
    }
    for (const attr of explicitAttrNames) {
      const parsed = parseRatingFromStr(card.getAttribute?.(attr), true);
      if (parsed) return parsed;
    }

    // 2. Royal Road sprite classes such as "star-47" / "stars-45"
    const clsNodes = [card, ...Array.from(card.querySelectorAll?.("[class*='star']") || [])];
    for (const el of clsNodes) {
      const m = /\bstars?-(\d{2})\b/i.exec(String(el.className || ""));
      if (m) {
        const parsed = formatNum(Number(m[1]) / 10);
        if (parsed) return parsed;
      }
    }

    // 3. Percentage-width filled star bars (ONLY on star/rating tracks or clipped star overlays, NEVER on <img> or layout wrappers)
    const allWidthCandidates = Array.from(card.querySelectorAll?.("[style*='width']") || [])
      .filter((el) => {
        if ((el.tagName || "").toUpperCase() === "IMG") return false;
        const styleStr = String(el.getAttribute?.("style") || "").toLowerCase();
        const clsStr = String(el.className || "").toLowerCase();
        const hasStarParent = Boolean(el.closest?.(".star, [class*='star'], [class*='rating'], [aria-label*='star' i], [title*='star' i]"));
        const hasStarsInside = (el.querySelectorAll?.("svg, i") || []).length >= 1 || /★/.test(el.textContent || "");
        const isClippedOverlay = /overflow\s*:\s*hidden|clip/i.test(styleStr) || /\boverflow-hidden\b/.test(clsStr);
        return hasStarParent || (hasStarsInside && isClippedOverlay);
      });

    // Exclude outer track elements that wrap another percentage-width element inside themselves
    const leafWidthBars = allWidthCandidates.filter((el) => {
      const nested = Array.from(el.querySelectorAll?.("[style*='width']") || []);
      return nested.length === 0;
    });

    const parsedBars = leafWidthBars
      .map((el) => {
        const w = /width\s*:\s*([\d.]+)%/i.exec(el.getAttribute?.("style") || "");
        if (!w) return null;
        const pct = Number(w[1]);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
        const iconsInBar = (el.querySelectorAll?.("svg, i") || []).length;
        return { el, pct, iconsInBar };
      })
      .filter(Boolean);

    if (parsedBars.length >= 2 && parsedBars.length <= 5 && parsedBars.every((b) => b.iconsInBar <= 1)) {
      // Per-star overlay bars (e.g. 5 individual stars with [100%, 100%, 100%, 100%, 0.8%] -> 4.01)
      const total = parsedBars.reduce((acc, b) => acc + b.pct, 0) / 100;
      const formatted = formatNum(total);
      if (formatted) return formatted;
    } else if (parsedBars.length >= 1) {
      // Single continuous 0-100% bar covering all 5 stars
      const fullRowBar = parsedBars.find((b) => b.iconsInBar === 5) ||
        parsedBars.find((b) => b.pct > 0 && b.pct < 100) ||
        parsedBars.find((b) => b.pct > 0);
      if (fullRowBar) {
        const formatted = formatNum(fullRowBar.pct / 20);
        if (formatted) return formatted;
      }
    }

    // 4. Individual 5-star icon rows (e.g. 4 blue/yellow stars + 1 gray star)
    const iconGroups = new Map();
    Array.from(card.querySelectorAll?.("svg, i") || []).forEach((icon) => {
      const p = icon.parentElement;
      if (!p) return;
      const pStyle = String(p.getAttribute?.("style") || "").toLowerCase();
      const pCls = String(p.className || "").toLowerCase();
      if (/width\s*:\s*[\d.]+%/.test(pStyle) || /\boverflow-hidden\b/.test(pCls)) return;
      if (!iconGroups.has(p)) iconGroups.set(p, []);
      iconGroups.get(p).push(icon);
    });
    for (const icons of iconGroups.values()) {
      if (icons.length !== 5) continue;
      let total = 0;
      let recognized = 0;
      icons.forEach((icon) => {
        const cls = String(icon.getAttribute?.("class") || icon.className || "").toLowerCase();
        const style = String(icon.getAttribute?.("style") || "").toLowerCase();
        const fill = String(icon.getAttribute?.("fill") || "").toLowerCase();
        let computedOpacity = 1;
        let computedColor = "";
        if (typeof window !== "undefined" && typeof window.getComputedStyle === "function" && icon.nodeType === 1) {
          try {
            const cs = window.getComputedStyle(icon);
            computedOpacity = parseFloat(cs.opacity || "1");
            computedColor = String(cs.color || cs.fill || "");
          } catch (_) {}
        }

        let isAchromaticRgb = false;
        const rgbM = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(computedColor);
        if (rgbM) {
          const r = Number(rgbM[1]);
          const g = Number(rgbM[2]);
          const b = Number(rgbM[3]);
          isAchromaticRgb = (Math.max(r, g, b) - Math.min(r, g, b)) < 22;
        }

        const isHalf = /half/.test(cls) || Boolean(icon.querySelector?.("linearGradient, clipPath"));
        const isEmptyClass =
          fill === "none" ||
          computedOpacity < 0.75 ||
          isAchromaticRgb ||
          /\b(?:text-gray|text-slate|text-zinc|text-neutral|text-muted|text-secondary|text-dim|fa-star-o|far|fa-regular|empty|inactive)\b|opacity-|text-white\/\d|text-black\/\d/.test(cls);

        if (isHalf) {
          total += 0.5;
          recognized++;
        } else if (isEmptyClass) {
          recognized++;
        } else if (
          /\b(?:text-blue|text-sky|text-indigo|text-cyan|text-primary|text-amber|text-yellow|text-gold|text-warning|fas|fa-solid)\b|text-\[/.test(cls) ||
          /color\s*:/.test(style) ||
          (fill && fill !== "none") ||
          computedColor
        ) {
          total += 1;
          recognized++;
        }
      });
      if (recognized === 5 && total > 0) {
        return formatNum(total);
      }
    }

    // 5. Explicit numeric rating element text (e.g. <span class="rating">4.65</span>)
    const ratingTextEls = Array.from(card.querySelectorAll?.("[class*='rating'], [class*='score']") || []);
    for (const el of ratingTextEls) {
      const parsed = parseRatingFromStr(el.textContent, true);
      if (parsed) return parsed;
    }

    return "";
  };

  RRParsers.extractNextChapterNotice = function extractNextChapterNotice(doc = document) {
    if (!doc) return "";
    const excludedSel = "#rr-hud-root, #chapters, .description, .reviews-container, #reviews, .comments, #comments, #similar-fictions, .similar-fictions, script, style";
    const candidates = [];

    if (typeof doc.createTreeWalker === "function" && doc.body && typeof NodeFilter !== "undefined") {
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const val = node.nodeValue;
        if (!val || val.length > 200 || !/\bnext\s+chapter\s*:/i.test(val)) continue;
        const el = node.parentElement;
        if (!el || el.closest?.(excludedSel)) continue;
        candidates.push(el);
      }
    } else {
      Array.from(doc.querySelectorAll?.(".alert, .portlet-body div, .portlet-body p, div, p, span") || []).forEach((el) => {
        if (el.closest?.(excludedSel) || el.querySelector?.("#chapters")) return;
        const txt = String(el.textContent || "").trim();
        if (txt.length > 0 && txt.length < 200 && /\bnext\s+chapter\s*:/i.test(txt)) {
          candidates.push(el);
        }
      });
    }

    for (const el of candidates) {
      let box = el;
      while (
        box &&
        box.parentElement &&
        box.parentElement !== doc.body &&
        !box.parentElement.querySelector?.("#chapters") &&
        String(box.textContent || "").length < 180 &&
        !/\d|am|pm|minute|hour|day/i.test(box.textContent || "")
      ) {
        box = box.parentElement;
      }
      if (box?.closest?.(excludedSel) || box?.querySelector?.("#chapters")) continue;
      const raw = String(box?.textContent || "")
        .replace(/\s+/g, " ")
        .replace(/\(\s+/g, "(")
        .replace(/\s+\)/g, ")")
        .trim();
      const m = /(next\s+chapter\s*:\s*.+)/i.exec(raw);
      if (m && m[1].length > "Next Chapter:".length && m[1].length <= 180) {
        return m[1].replace(/^next\s+chapter/i, "Next Chapter");
      }
    }
    return "";
  };

  RRParsers.extractOthersAlsoLiked = function extractOthersAlsoLiked(doc = document, currentId = "") {
    if (!doc) return [];

    const countCardFictionIds = (el) => {
      if (!el || !el.querySelectorAll) return 0;
      const ids = new Set();
      el.querySelectorAll("a[href*='/fiction/']").forEach((a) => {
        if (a.closest?.("#rr-hud-root")) return;
        const href = a.getAttribute("href") || "";
        if (!/\/fiction\/\d+/i.test(href) || /\/chapter\//i.test(href)) return;
        const fid = RRParsers.extractFictionId(href);
        if (fid && fid !== currentId) ids.add(fid);
      });
      return ids.size;
    };

    const isSafeRecoContainer = (el) => {
      if (!el || el.closest?.("#rr-hud-root")) return false;
      if (el.tagName === "BODY" || el.tagName === "HTML") return false;
      if (el.querySelector?.("h1, #chapters")) return false;
      return countCardFictionIds(el) > 0;
    };

    let recoContainer = Array.from(
      doc.querySelectorAll?.("#similar-fictions, .similar-fictions, [data-similar-fictions]") || []
    ).find((el) => isSafeRecoContainer(el)) || null;

    if (!recoContainer) {
      // Match ANY element whose own/short text says "Others Also Liked" / "Similar Fictions"
      // using zero-allocation TreeWalker when available, with selector fallback for mock DOM tests.
      const headingEls = [];
      if (typeof doc.createTreeWalker === "function" && doc.body && typeof NodeFilter !== "undefined") {
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const val = node.nodeValue;
          if (!val || val.length > 90 || !/others\s*also\s*liked|similar\s*fictions?|you\s*might\s*also\s*like/i.test(val)) continue;
          const el = node.parentElement;
          if (!el || el.closest?.("#rr-hud-root, script, style, svg")) continue;
          headingEls.push(el);
        }
      } else {
        const allEls = Array.from(
          doc.querySelectorAll?.(".portlet-title, .caption, .caption-subject, h2, h3, h4, h5, h6, strong, .title, .font-bold, div, span, p, header, label") || []
        );
        allEls.forEach((el) => {
          if (el.closest?.("#rr-hud-root, script, style, svg")) return;
          const txt = String(el.textContent || "").replace(/\s+/g, " ").trim();
          if (txt.length > 0 && txt.length < 90 && /others\s*also\s*liked|similar\s*fictions?|you\s*might\s*also\s*like/i.test(txt)) {
            headingEls.push(el);
          }
        });
      }
      headingEls.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);

      for (const h of headingEls) {
        const candidates = [];
        let cur = h;
        for (let depth = 0; cur && depth < 5; depth++) {
          if (cur.nextElementSibling) candidates.push(cur.nextElementSibling);
          candidates.push(cur);
          cur = cur.parentElement;
        }
        const match = candidates.find((cand) => isSafeRecoContainer(cand));
        if (match) {
          recoContainer = match;
          break;
        }
      }
    }

    const othersLiked = [];
    if (!recoContainer) return othersLiked;

    const seenReco = new Set(currentId ? [currentId] : []);
    Array.from(recoContainer.querySelectorAll?.("a[href*='/fiction/']") || []).forEach((link) => {
      if (link.closest?.("#rr-hud-root")) return;
      const href = link.getAttribute("href") || "";
      if (!/\/fiction\/\d+/i.test(href) || /\/chapter\//i.test(href)) return;
      const rid = RRParsers.extractFictionId(href);
      if (!rid || seenReco.has(rid)) return;

      // Walk up from link itself to the single-fiction recommendation card wrapper
      let card = link;
      while (
        card &&
        card.parentElement &&
        card !== recoContainer &&
        card.parentElement !== recoContainer &&
        countCardFictionIds(card.parentElement) === 1
      ) {
        card = card.parentElement;
      }
      if (!card) card = link;

      const descendantLinks = Array.from(card?.querySelectorAll?.(`a[href*='/fiction/${rid}']`) || []);
      const matchingLinks = card === link ? [link, ...descendantLinks] : descendantLinks;
      const longestTextLink = matchingLinks
        .map((a) => String(a.textContent || "").replace(/\s+/g, " ").trim())
        .filter((t) => t && !/^(?:read|open|view|chapter)$/i.test(t))
        .sort((a, b) => b.length - a.length)[0] || "";
      const imgEl = card?.querySelector?.("img");
      const rTitle =
        card?.querySelector?.(".fiction-title, .title, h2, h3, h4, h5")?.textContent?.trim() ||
        longestTextLink ||
        card?.querySelector?.(".bold, strong")?.textContent?.trim() ||
        imgEl?.getAttribute?.("alt")?.trim() ||
        "";
      if (!rTitle) return;

      seenReco.add(rid);
      const img =
        imgEl?.getAttribute?.("data-src") ||
        imgEl?.getAttribute?.("data-lazy") ||
        imgEl?.getAttribute?.("data-original") ||
        imgEl?.currentSrc ||
        imgEl?.src ||
        imgEl?.getAttribute?.("src") ||
        "";
      const rAuthor = card?.querySelector?.("a[href*='/profile/'], a[href*='/user/']")?.textContent?.trim() || "";
      const ratingText = RRParsers.extractCardRating(card);
      const rTags = Array.from(card?.querySelectorAll?.(".label, .fiction-tag") || [])
        .map((t) => t.textContent.trim())
        .filter(Boolean)
        .slice(0, 3);

      let resolvedUrl = link.href || href;
      try {
        resolvedUrl = new URL(href, window.location.href).href;
      } catch (_) {}

      othersLiked.push({
        title: rTitle,
        url: resolvedUrl,
        coverUrl: img,
        author: rAuthor,
        rating: ratingText,
        tags: rTags
      });
    });

    return othersLiked;
  };

  RRParsers.parseFictionPage = function parseFictionPage(doc = document, favoritesMap = {}) {
    const id = RRParsers.extractFictionId(window.location.pathname) || window.location.pathname;
    const title = doc.querySelector(".fic-header h1")?.textContent?.trim() || doc.title;

    // Parse JSON-LD metadata if present for reliable author & rating fallbacks
    let jsonLd = null;
    doc.querySelectorAll("script[type='application/ld+json']").forEach((sc) => {
      if (jsonLd) return;
      try {
        const parsed = JSON.parse(sc.textContent);
        if (parsed && (parsed["@type"] === "Book" || parsed.name || parsed.author)) {
          jsonLd = parsed;
        }
      } catch (_) {}
    });

    const authorEl =
      doc.querySelector(".fic-header a[href*='/profile/']") ||
      doc.querySelector(".fic-header a[href*='/user/']") ||
      doc.querySelector(".fic-title a[href*='/profile/']") ||
      doc.querySelector(".fic-title a[href*='/user/']") ||
      doc.querySelector(".fiction-info a[href*='/profile/']") ||
      doc.querySelector("[property='books:author']") ||
      doc.querySelector("a[href*='/profile/']:not(header a):not(nav a):not(.reviews-container a):not(.review a):not(#similar-fictions a)");
    const authorLinkEl =
      (authorEl?.getAttribute?.("href") ? authorEl : authorEl?.querySelector?.("a[href*='/profile/'], a[href*='/user/']")) ||
      doc.querySelector(".fic-header a[href*='/profile/'], .fic-header a[href*='/user/'], .fic-title a[href*='/profile/'], .fic-title a[href*='/user/']");
    const author =
      authorEl?.textContent?.trim() ||
      authorEl?.getAttribute("content")?.trim() ||
      jsonLd?.author?.name ||
      doc.querySelector("meta[name='author']")?.getAttribute("content")?.trim() ||
      "Unknown";
    const rawAuthorHref = authorLinkEl?.getAttribute?.("href") || authorLinkEl?.href || jsonLd?.author?.url || "";
    const authorUrl = RRParsers.toAuthorFavoritesUrl(rawAuthorHref);

    const coverUrl =
      doc.querySelector(".fic-header img, .cover-art-container img")?.src ||
      doc.querySelector("meta[property='og:image']")?.getAttribute("content") ||
      "";

    const statusBadge = Array.from(doc.querySelectorAll(".fiction-info .label, .fic-header .label"))
      .map((el) => el.textContent.trim())
      .find((t) => /ongoing|completed|hiatus|stub|dropped/i.test(t)) || "Ongoing";

    const tagLinks = [];
    const seenTagLabels = new Set();
    Array.from(doc.querySelectorAll(".fiction-info .tags a, .tags a.fiction-tag, .tags a.label, a.fiction-tag, a[href*='tagsAdd=']"))
      .filter((el) => !el.closest("header, nav, .page-header, #similar-fictions"))
      .forEach((el) => {
        const label = String(el.textContent || "").trim();
        if (!label || seenTagLabels.has(label.toLowerCase())) return;
        seenTagLabels.add(label.toLowerCase());
        const rawHref = el.getAttribute?.("href") || el.href || "";
        let url = "";
        if (rawHref && rawHref !== "#") {
          try {
            url = new URL(rawHref, window.location.href).href;
          } catch (_) {
            url = rawHref;
          }
        }
        tagLinks.push({ label, url });
      });
    const tags = tagLinks.map((t) => t.label);

    const warnings = RRParsers.extractFictionWarnings(doc);

    // About / Blurb: match visible/hidden description blocks in body (never <meta> tags),
    // reveal .hidden-content, and prefer full JSON-LD description over truncated og:description
    let rawDescEl =
      doc.querySelector(".fiction-info .description") ||
      doc.querySelector("div.description, section.description, .portlet-body .description") ||
      doc.querySelector("div[property='description'], section[property='description'], span[property='description']") ||
      doc.querySelector(".fiction-info .hidden-content");

    if (!rawDescEl) {
      const ficInfo = doc.querySelector(".fiction-info");
      if (ficInfo) {
        const candidates = Array.from(ficInfo.querySelectorAll("div"))
          .filter((d) => !d.closest(".tags, .fiction-stats, .fic-buttons") && d.querySelector("p") && d.textContent.trim().length > 80)
          .sort((a, b) => b.textContent.trim().length - a.textContent.trim().length);
        if (candidates[0]) rawDescEl = candidates[0];
      }
    }

    let aboutHtml = "";
    if (rawDescEl) {
      const descClone = rawDescEl.cloneNode(true);
      descClone.querySelectorAll("script, iframe, input[type='checkbox'], .showmore, label.showmore, .btn-showmore").forEach((el) => el.remove());
      descClone.querySelectorAll(".hidden-content, .hidden, .collapse, [style]").forEach((el) => {
        el.classList.remove("hidden-content", "hidden", "collapse");
        el.style.removeProperty("display");
        el.style.removeProperty("max-height");
        el.style.removeProperty("height");
        el.style.removeProperty("overflow");
      });
      aboutHtml = descClone.innerHTML.trim();
    }
    if (!aboutHtml && jsonLd?.description) {
      let rawJsonDesc = String(jsonLd.description).trim();
      if (/&lt;(?:p|br|div|span|strong|em|ul|ol|li)\b/i.test(rawJsonDesc)) {
        const dec = doc.createElement("textarea");
        dec.innerHTML = rawJsonDesc;
        rawJsonDesc = dec.value;
      }
      if (/<(?:p|br|div|span|strong|em|ul|ol|li)\b/i.test(rawJsonDesc)) {
        const tmp = doc.createElement("div");
        tmp.innerHTML = rawJsonDesc;
        tmp.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());
        tmp.querySelectorAll("*").forEach((el) => {
          Array.from(el.attributes).forEach((attr) => {
            if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
          });
        });
        aboutHtml = tmp.innerHTML.trim();
      } else {
        aboutHtml = rawJsonDesc
          .split(/\n{2,}/)
          .map((para) => `<p>${para.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
          .join("");
      }
    }
    if (!aboutHtml) {
      const ogDesc = doc.querySelector("meta[property='og:description']")?.getAttribute("content");
      if (ogDesc) aboutHtml = `<p>${ogDesc.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
    }

    // Statistics
    const stats = {
      overall: jsonLd?.aggregateRating?.ratingValue ? String(jsonLd.aggregateRating.ratingValue) : "—",
      style: "—",
      story: "—",
      grammar: "—",
      character: "—",
      totalViews: "—",
      avgViews: "—",
      followers: "—",
      favorites: "—",
      ratings: jsonLd?.aggregateRating?.ratingCount
        ? (Number.isFinite(Number(jsonLd.aggregateRating.ratingCount))
          ? Number(jsonLd.aggregateRating.ratingCount).toLocaleString("en-US")
          : String(jsonLd.aggregateRating.ratingCount))
        : "—",
      pages: "—"
    };

    let statsBox = doc.querySelector(".fiction-stats") || doc.querySelector(".stats-content");
    if (!statsBox || !/total\s*views/i.test(statsBox.textContent || "") || !/pages/i.test(statsBox.textContent || "")) {
      const candidates = Array.from(doc.querySelectorAll(".portlet, section, div"))
        .filter((el) => {
          if (el.tagName === "BODY" || el.classList.contains("page-content") || el.classList.contains("page-content-inner")) return false;
          const txt = el.textContent || "";
          return /total\s*views/i.test(txt) && /followers/i.test(txt) && /pages/i.test(txt) && txt.length < 3000;
        })
        .sort((a, b) => a.textContent.length - b.textContent.length);
      if (candidates[0]) statsBox = candidates[0];
    }

    if (statsBox) {
      const parsedStats = RRParsers.parseStatsBlock(statsBox);
      Object.entries(parsedStats).forEach(([k, v]) => {
        if (v && v !== "—") stats[k] = v;
      });
    }

    if (stats.ratings === "—" || !stats.ratings) {
      const headerTxt = String(doc.querySelector(".fic-header")?.textContent || "").replace(/\s+/g, " ");
      const votesMatch = /\(\s*([\d,]+)\s*(?:votes?|ratings?)\s*\)|\b([\d,]+)\s*(?:votes?|ratings?)\b/i.exec(headerTxt);
      const foundVotes = votesMatch?.[1] || votesMatch?.[2];
      if (foundVotes) stats.ratings = foundVotes;
    }

    if (stats.pages === "—" || !stats.pages) {
      if (jsonLd?.numberOfPages) {
        const num = Number(String(jsonLd.numberOfPages).replace(/,/g, ""));
        stats.pages = Number.isFinite(num) && num > 0 ? num.toLocaleString("en-US") : String(jsonLd.numberOfPages);
      } else {
        const pageScanScope = [doc.querySelector(".fic-header"), doc.querySelector(".fiction-info")].filter(Boolean);
        for (const sc of pageScanScope) {
          const flat = String(sc.textContent || "").replace(/\s+/g, " ");
          const m = /(?:total\s*)?pages\s*(?:\([^)]*\))?\s*[?:~\u2248\s]*([\d,]+)\b|\b([\d,]+)\s+(?:total\s*)?pages\b/i.exec(flat);
          const found = m?.[1] || m?.[2];
          if (found) {
            stats.pages = found;
            break;
          }
        }
      }
    }

    // Chapters
    const chapterRows = Array.from(doc.querySelectorAll("#chapters tbody tr"));
    const chapters = chapterRows.map((row) => {
      const link = row.querySelector("a[href*='/chapter/']");
      if (!link) return null;
      const timeEl = row.querySelector("time");
      const firstCell = link.closest?.("td") || row;
      const hasCaretMarker = Boolean(
        row.classList?.contains("active") ||
        row.classList?.contains("current") ||
        row.classList?.contains("last-read") ||
        link.classList?.contains("active") ||
        link.classList?.contains("last-read") ||
        row.querySelector?.(".fa-caret-right, .fa-play, .fa-chevron-right, [data-icon='caret-right'], [data-icon='play']") ||
        firstCell.querySelector?.("i[class*='caret'], svg[data-icon*='caret']")
      );
      return {
        title: link.textContent.trim(),
        url: link.href,
        date: timeEl?.textContent?.trim() || "",
        isRrLastRead: hasCaretMarker,
        read: hasCaretMarker ||
          row.classList.contains("read") ||
          row.classList.contains("chapter-row-read") ||
          Boolean(row.querySelector(".fa-check, .fa-check-circle, .fa-bookmark, .fa-eye, .text-success, [title*='read' i]")) ||
          row.getAttribute("data-read") === "true"
      };
    }).filter(Boolean);

    // Primary Reading CTA ("Continue Reading" / "Start Reading" / "Continue >" / "Start >")
    const readBtn =
      doc.querySelector(".fic-buttons a.btn-primary[href*='/chapter/']") ||
      Array.from(doc.querySelectorAll("a[href*='/chapter/']")).find(
        (a) => !a.closest?.("#chapters, #rr-hud-root") && /\b(?:continue|start)(?:\s*reading)?\b/i.test(a.textContent || "")
      ) ||
      doc.querySelector(".fic-header a.btn-primary[href*='/chapter/']") ||
      doc.querySelector("a.btn-primary[href*='/chapter/']") ||
      doc.querySelector("a[href*='/chapter/']");
    const continueUrl = readBtn?.href || chapters[0]?.url || window.location.href;
    const continueLabel = readBtn?.textContent?.trim() || "Start Reading";

    // Native action buttons for live Follow / Favorite / Read Later triggers
    const { nativeFollowBtn, nativeFavoriteBtn, nativeReadLaterBtn } = RRParsers.findNativeFictionActions(doc);

    const isFollowing = RRParsers.detectNativeActionState(
      nativeFollowBtn,
      /\bfollowing\b|\bunfollow\b|\bremove\b/i
    );
    const isFavorite = Boolean(
      RRParsers.detectNativeActionState(nativeFavoriteBtn, /\bfavorited\b|\bunfavorite\b|\bremove\b/i) ||
      (!nativeFavoriteBtn && favoritesMap[id])
    );
    const isReadLater = RRParsers.detectNativeActionState(
      nativeReadLaterBtn,
      /\bin\s*read\s*later\b|\badded\b|\bqueued?\b|\bsaved\b|\bremove\b|\bunqueue\b/i
    );

    // Native rating controls (stars / "Rate it!" / rating form)
    const { nativeRateForm, nativeRateBtn, nativeRatingInputs, userRating } = RRParsers.findNativeRatingControls(doc);

    // Reviews (deduplicate nested review containers such as #review-123 > .review and repeated responsive blocks)
    const rawReviewEls = Array.from(
      doc.querySelectorAll(".reviews-container .review, div[id^='review-'], .review-item, .review")
    ).filter((el) => {
      if (el.closest?.("form, #rr-hud-root")) return false;
      return Boolean(el.querySelector?.(".review-content, p") || el.querySelector?.("a[href*='/profile/']"));
    });
    const reviewElSet = new Set(rawReviewEls);
    const reviewEls = rawReviewEls.filter((el) => {
      let cur = el.parentElement;
      while (cur) {
        if (reviewElSet.has(cur)) return false;
        cur = cur.parentElement;
      }
      return true;
    });

    const seenReviewKeys = new Set();
    const reviews = [];
    for (const rev of reviewEls) {
      if (reviews.length >= 20) break;
      const revAuthor = rev.querySelector("a[href*='/profile/'], a[href*='/user/']")?.textContent?.trim() || "Reader";
      const date = rev.querySelector("time")?.textContent?.trim() || "";
      const bodyEl = rev.querySelector(".review-content") || rev.querySelector(".portlet-body") || rev;
      const body = bodyEl?.innerHTML?.trim() || "";
      const revDomId = rev.getAttribute?.("id") || "";
      const bodySig = String(bodyEl?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 140).toLowerCase();
      const dedupKey = revDomId && /^review-\d+/i.test(revDomId)
        ? revDomId.toLowerCase()
        : `${revAuthor.toLowerCase()}|${date.toLowerCase()}|${bodySig}`;
      if (seenReviewKeys.has(dedupKey)) continue;
      seenReviewKeys.add(dedupKey);

      const ratingRaw = rev.querySelector("[aria-label*='star'], [data-content], .star")?.getAttribute("data-content") ||
        rev.querySelector("[aria-label*='star']")?.getAttribute("aria-label") ||
        rev.querySelector(".star")?.getAttribute("title") ||
        "";
      const cardRating = RRParsers.extractCardRating(rev);
      const overall = parseFloat(ratingRaw) || parseFloat(cardRating) || 5.0;
      const helpfulText = rev.querySelector(".helpful-count, .btn-helpful, .votes")?.textContent || "0";
      const helpful = parseInt(helpfulText.replace(/[^\d]/g, ""), 10) || 0;
      reviews.push({ author: revAuthor, date, body, overall, helpful });
    }

    // Scheduled Next Chapter notice (e.g. "Next Chapter: 12/22/2026, 4:00 PM (25 minutes)")
    const nextChapterNotice = RRParsers.extractNextChapterNotice(doc);

    // Others Also Liked
    const othersLiked = RRParsers.extractOthersAlsoLiked(doc, id);

    return {
      siteLogoUrl: RRParsers.extractSiteLogoUrl(doc),
      id,
      title,
      author,
      authorUrl,
      coverUrl,
      statusBadge,
      tags,
      tagLinks,
      warnings,
      aboutHtml,
      stats,
      chapters,
      nextChapterNotice,
      continueUrl,
      continueLabel,
      isFollowing,
      isFavorite,
      isReadLater,
      nativeFollowBtn,
      nativeFavoriteBtn,
      nativeReadLaterBtn,
      nativeRateForm,
      nativeRateBtn,
      nativeRatingInputs,
      userRating,
      reviews,
      othersLiked
    };
  };

  window.RRParsers = RRParsers;
})();
