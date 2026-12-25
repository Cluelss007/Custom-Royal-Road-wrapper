/**
 * Color engine for Royal Road HUD Reader.
 * Preserves purposefully colored author/LitRPG text (skills, tiers, status effects)
 * while stripping accidental black/white inline styles pasted from word processors.
 */
(() => {
  const RRColor = {};

  RRColor.THEME_PRESETS = {
    charcoal: { bg: "#1e1e1e", text: "#d6d6d6" },
    oled:     { bg: "#060709", text: "#d4d8e0" },
    paper:    { bg: "#faf8f5", text: "#1f2328" },
    sepia:    { bg: "#f4ecd8", text: "#3b2f22" }
  };

  let probeEl = null;
  const colorCache = new Map();
  const MAX_COLOR_CACHE = 400;
  function cacheColor(key, val) {
    if (colorCache.size >= MAX_COLOR_CACHE) colorCache.clear();
    colorCache.set(key, val);
    return val;
  }
  const NAMED_COLORS = {
    black: { r: 0, g: 0, b: 0, a: 1 },
    white: { r: 255, g: 255, b: 255, a: 1 },
    gray: { r: 128, g: 128, b: 128, a: 1 },
    grey: { r: 128, g: 128, b: 128, a: 1 },
    silver: { r: 192, g: 192, b: 192, a: 1 },
    red: { r: 255, g: 0, b: 0, a: 1 },
    blue: { r: 0, g: 0, b: 255, a: 1 },
    green: { r: 0, g: 128, b: 0, a: 1 },
    yellow: { r: 255, g: 255, b: 0, a: 1 },
    orange: { r: 255, g: 165, b: 0, a: 1 },
    purple: { r: 128, g: 0, b: 128, a: 1 },
    gold: { r: 255, g: 215, b: 0, a: 1 },
    cyan: { r: 0, g: 255, b: 255, a: 1 },
    magenta: { r: 255, g: 0, b: 255, a: 1 }
  };

  RRColor.parseCssColor = function parseCssColor(raw) {
    if (!raw || typeof raw !== "string") return null;
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || trimmed === "inherit" || trimmed === "initial" || trimmed === "transparent") {
      return null;
    }
    if (colorCache.has(trimmed)) return colorCache.get(trimmed);
    if (NAMED_COLORS[trimmed]) {
      colorCache.set(trimmed, NAMED_COLORS[trimmed]);
      return NAMED_COLORS[trimmed];
    }

    // Fast hex path
    const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
    if (hexMatch) {
      let hex = hexMatch[1];
      if (hex.length === 3) {
        hex = hex.split("").map((c) => c + c).join("");
      }
      const num = parseInt(hex, 16);
      return cacheColor(trimmed, { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255, a: 1 });
    }

    // Fast rgb/rgba path
    const rgbMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(trimmed);
    if (rgbMatch) {
      return cacheColor(trimmed, {
        r: Math.round(Number(rgbMatch[1])),
        g: Math.round(Number(rgbMatch[2])),
        b: Math.round(Number(rgbMatch[3])),
        a: rgbMatch[4] === undefined ? 1 : Number(rgbMatch[4])
      });
    }

    // Fallback via DOM computed style for rare named colors
    if (typeof document !== "undefined" && document.body) {
      if (!probeEl) {
        probeEl = document.createElement("span");
        probeEl.style.display = "none";
        document.body.appendChild(probeEl);
      }
      probeEl.style.color = "";
      probeEl.style.color = trimmed;
      if (probeEl.style.color) {
        const computed = getComputedStyle(probeEl).color;
        const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(computed);
        if (m) {
          return cacheColor(trimmed, {
            r: Math.round(Number(m[1])),
            g: Math.round(Number(m[2])),
            b: Math.round(Number(m[3])),
            a: m[4] === undefined ? 1 : Number(m[4])
          });
        }
      }
    }
    return cacheColor(trimmed, null);
  };

  RRColor.rgbToHex = function rgbToHex({ r, g, b }) {
    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  };

  RRColor.rgbToHsl = function rgbToHsl({ r, g, b }) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
        case gn: h = (bn - rn) / d + 2; break;
        case bn: h = (rn - gn) / d + 4; break;
      }
      h /= 6;
    }
    return { h, s, l };
  };

  RRColor.hslToRgb = function hslToRgb({ h, s, l }) {
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v };
    }
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hue2rgb(p, q, h) * 255),
      b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
    };
  };

  RRColor.hslToCss = function hslToCss({ h, s, l }) {
    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  };

  RRColor.relativeLuminance = function relativeLuminance({ r, g, b }) {
    const toLin = (v) => {
      const vn = v / 255;
      return vn <= 0.03928 ? vn / 12.92 : Math.pow((vn + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  };

  RRColor.contrastRatio = function contrastRatio(rgb1, rgb2) {
    const l1 = RRColor.relativeLuminance(rgb1);
    const l2 = RRColor.relativeLuminance(rgb2);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  };

  RRColor.isAchromatic = function isAchromatic(rgb) {
    if (!rgb) return true;
    const chroma = Math.max(rgb.r, rgb.g, rgb.b) - Math.min(rgb.r, rgb.g, rgb.b);
    const { s } = RRColor.rgbToHsl(rgb);
    return chroma < 20 || s < 0.12;
  };

  /**
   * Walks cloned/live chapter content once to tag purposefully colored spans
   * and strip accidental black/white/gray word-processor inline styles.
   */
  RRColor.normalizeChapterColors = function normalizeChapterColors(root) {
    if (!root) return;
    const elements = root.querySelectorAll("[style], font[color]");
    elements.forEach((el) => {
      const rawColor = el.style?.color || el.getAttribute("color");
      if (rawColor) {
        const parsed = RRColor.parseCssColor(rawColor);
        if (parsed && parsed.a > 0.05) {
          if (RRColor.isAchromatic(parsed)) {
            el.style.removeProperty("color");
            if (el.tagName === "FONT") el.removeAttribute("color");
          } else {
            el.dataset.rrAuthorColor = RRColor.rgbToHex(parsed);
            el.classList.add("rr-author-colored");
          }
        }
      }

      // Strip pasted white/black background highlights unless genuinely colored
      const rawBg = el.style?.backgroundColor;
      if (rawBg) {
        const bgParsed = RRColor.parseCssColor(rawBg);
        if (!bgParsed || bgParsed.a < 0.05 || RRColor.isAchromatic(bgParsed)) {
          el.style.removeProperty("background-color");
        }
      }
    });
  };

  /**
   * Applies Contrast Guard to all preserved author-colored elements against bgHex.
   */
  RRColor.applyAuthorColors = function applyAuthorColors(root, bgHex, contrastGuard) {
    if (!root) return;
    const bgRgb = RRColor.parseCssColor(bgHex) || { r: 6, g: 7, b: 9, a: 1 };
    const bgIsDark = RRColor.relativeLuminance(bgRgb) < 0.35;

    root.querySelectorAll(".rr-author-colored").forEach((el) => {
      const rawHex = el.dataset.rrAuthorColor;
      if (!rawHex) return;
      if (!contrastGuard) {
        el.style.setProperty("color", rawHex, "important");
        return;
      }
      const fgRgb = RRColor.parseCssColor(rawHex);
      if (!fgRgb || RRColor.contrastRatio(fgRgb, bgRgb) >= 4.2) {
        el.style.setProperty("color", rawHex, "important");
        return;
      }
      const hsl = RRColor.rgbToHsl(fgRgb);
      const step = bgIsDark ? 0.04 : -0.04;
      for (let i = 0; i < 18; i++) {
        hsl.l = Math.max(0.14, Math.min(0.88, hsl.l + step));
        if (RRColor.contrastRatio(RRColor.hslToRgb(hsl), bgRgb) >= 4.5) break;
      }
      el.style.setProperty("color", RRColor.hslToCss(hsl), "important");
    });
  };

  window.RRColor = RRColor;
})();
