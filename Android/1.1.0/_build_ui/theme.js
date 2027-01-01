(function () {
  'use strict';

  const STORAGE_KEY = 'rise_theme_color';
  const DEFAULT_COLOR = '#1677ff';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const num = parseInt(full, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h, s, l };
  }

  function hslToRgb(h, s, l) {
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  function rgbToHex(r, g, b) {
    const toHex = x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function deriveTheme(hex) {
    const { r, g, b } = hexToRgb(hex);
    const { h, s, l } = rgbToHsl(r, g, b);

    const sNorm = clamp(s, 0.35, 0.95);
    const lNorm = clamp(l, 0.32, 0.68);

    const primaryRgb = hslToRgb(h, sNorm, lNorm);
    const primaryDarkRgb = hslToRgb(h, sNorm, clamp(lNorm - 0.12, 0.18, 0.55));
    const primaryLightRgb = hslToRgb(h, clamp(sNorm * 0.75, 0.25, 0.85), 0.93);

    return {
      '--primary': rgbToHex(primaryRgb.r, primaryRgb.g, primaryRgb.b),
      '--primary-dark': rgbToHex(primaryDarkRgb.r, primaryDarkRgb.g, primaryDarkRgb.b),
      '--primary-light': rgbToHex(primaryLightRgb.r, primaryLightRgb.g, primaryLightRgb.b),
      '--ripple-color': `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.22)`
    };
  }

  function applyColor(hex) {
    const vars = deriveTheme(hex);
    Object.entries(vars).forEach(([k, v]) => {
      document.documentElement.style.setProperty(k, v);
    });

    const picker = document.getElementById('themePicker');
    if (picker) picker.value = hex;

    try { localStorage.setItem(STORAGE_KEY, hex); } catch (_) {}

    if (window.RISE?.redrawChart) window.RISE.redrawChart();
    if (window.RISE_EXPORT?.refresh) window.RISE_EXPORT.refresh();
  }

  function init() {
    const picker = document.getElementById('themePicker');
    const resetBtn = document.getElementById('themeReset');

    let saved = '';
    try { saved = localStorage.getItem(STORAGE_KEY) || ''; } catch (_) {}

    const initial = /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : DEFAULT_COLOR;
    applyColor(initial);

    if (picker) {
      picker.addEventListener('input', () => {
        applyColor(picker.value);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        applyColor(DEFAULT_COLOR);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.RISE_THEME = { applyColor, deriveTheme };
})();