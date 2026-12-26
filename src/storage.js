/**
 * Chrome storage wrapper for Royal Road HUD Reader.
 * Manages profile slots, extension enable state, favorites cache, and reading progress.
 */
(() => {
  const SCHEMA_VERSION = 2;

  const DEFAULT_PROFILES = [
    {
      id: "slot-1",
      name: "Default Dark",
      theme: "charcoal",
      bg: "#1e1e1e",
      text: "#afafad",
      width: 90,
      font: "sans",
      size: 25,
      contrastGuard: true,
      showNotes: true
    },
    {
      id: "slot-2",
      name: "OLED Night",
      theme: "oled",
      bg: "#060709",
      text: "#d4d8e0",
      width: 68,
      font: "serif",
      size: 18,
      contrastGuard: true,
      showNotes: true
    },
    {
      id: "slot-3",
      name: "System Gold",
      theme: "oled",
      bg: "#0b0e14",
      text: "#e6dcc4",
      width: 74,
      font: "serif",
      size: 17,
      contrastGuard: true,
      showNotes: true
    },
    {
      id: "slot-4",
      name: "exrta dim",
      theme: "charcoal",
      bg: "#1e1e1e",
      text: "#636363",
      width: 90,
      font: "sans",
      size: 25,
      contrastGuard: true,
      showNotes: true
    }
  ];

  const DEFAULT_STATE = {
    schemaVersion: SCHEMA_VERSION,
    enabled: true,
    activeProfileId: "slot-1",
    profiles: DEFAULT_PROFILES,
    favorites: {},
    lastRead: null,
    lastReadByFiction: {},
    rrLastReadByFiction: {},
    readProgress: {},
    userRatingsByFiction: {}
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function hasValidContext() {
    try {
      return typeof chrome !== "undefined" && Boolean(chrome.runtime?.id) && Boolean(chrome.storage?.local);
    } catch (_) {
      return false;
    }
  }

  const RRStorage = {
    DEFAULT_PROFILES,

    async getState() {
      const defaults = cloneDefaults();
      if (!hasValidContext()) {
        return defaults;
      }
      try {
        const preloaded = (typeof window !== "undefined" && window.__rrEarlyStatePromise)
          ? await window.__rrEarlyStatePromise
          : null;
        const data = preloaded
          ? { ...defaults, ...preloaded }
          : await chrome.storage.local.get(defaults);
        if ((data.schemaVersion || 1) < SCHEMA_VERSION) {
          data.profiles = cloneDefaults().profiles;
          data.activeProfileId = "slot-1";
          data.schemaVersion = SCHEMA_VERSION;
          if (hasValidContext()) {
            await chrome.storage.local.set({
              schemaVersion: SCHEMA_VERSION,
              profiles: data.profiles,
              activeProfileId: data.activeProfileId
            });
          }
        }
        if (!Array.isArray(data.profiles) || data.profiles.length === 0) {
          data.profiles = cloneDefaults().profiles;
        }
        if (!data.profiles.some((p) => p.id === data.activeProfileId)) {
          data.activeProfileId = data.profiles[0].id;
        }
        return data;
      } catch (_) {
        return defaults;
      }
    },

    async setState(patch) {
      if (typeof window !== "undefined") {
        window.__rrEarlyStatePromise = null;
      }
      if (!hasValidContext()) return;
      try {
        await chrome.storage.local.set(patch);
      } catch (_) {
        // Ignore invalidated context when an already-open tab predates an extension reload
      }
    },

    getActiveProfile(state) {
      return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
    },

    async saveLastRead(entry) {
      const now = Date.now();
      const state = await RRStorage.getState();
      const byFic = { ...(state.lastReadByFiction || {}) };
      if (entry.fictionId) {
        byFic[entry.fictionId] = {
          chapterUrl: entry.chapterUrl,
          chapterTitle: entry.chapterTitle,
          updatedAt: now
        };
      }
      await RRStorage.setState({
        lastRead: { ...entry, updatedAt: now },
        lastReadByFiction: byFic
      });
    },

    async toggleFavorite(fiction) {
      const state = await RRStorage.getState();
      const favs = { ...(state.favorites || {}) };
      if (favs[fiction.id]) {
        delete favs[fiction.id];
      } else {
        favs[fiction.id] = {
          id: fiction.id,
          title: fiction.title,
          url: fiction.url,
          author: fiction.author || "Unknown",
          tags: fiction.tags || [],
          updatedAt: Date.now()
        };
      }
      await RRStorage.setState({ favorites: favs });
      return Boolean(favs[fiction.id]);
    },

    async setFavoriteExplicit(fiction, isFav) {
      const state = await RRStorage.getState();
      const favs = { ...(state.favorites || {}) };
      if (isFav) {
        favs[fiction.id] = {
          id: fiction.id,
          title: fiction.title,
          url: fiction.url,
          author: fiction.author || "Unknown",
          tags: fiction.tags || [],
          updatedAt: Date.now()
        };
      } else {
        delete favs[fiction.id];
      }
      await RRStorage.setState({ favorites: favs });
    }
  };

  window.RRStorage = RRStorage;
})();
