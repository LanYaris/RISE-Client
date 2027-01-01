(function () {
  'use strict';

  const DEFAULTS = {
    animSpeed: 1,
    themeColor: '#1677ff',
    stageMap: '',

    texSpeed: 1,
    tex1Alpha: 0.44,
    tex1Scale: 2.4,
    tex2Alpha: 0.20,
    tex2Scale: 2.8,
    grainSize: 1,
    grainContrast: 1,
    starBaseSize: 1,

    glowScale: 1.75,
    glowStartAlpha: 0.75,
    glowEndAlpha: 0,

    innerGlowScale: 1.0,
    innerStartAlpha: 0,
    innerEndAlpha: 1,

    colorMode: 'blackbody',
    exportDir: '相册 Movies/RISE · 图片 Pictures/RISE · 表格 Download/RISE'
  };

  function $(id) { return document.getElementById(id); }

  function readUI() {
    return {
      animSpeed: parseFloat($('setAnimSpeed')?.value) || 1,
      themeColor: $('setThemeColor')?.value || DEFAULTS.themeColor,
      stageMap: $('setStageMap')?.value || '',

      texSpeed: parseFloat($('setTexSpeed')?.value) || 1,
      tex1Alpha: parseFloat($('setTex1Alpha')?.value) ?? DEFAULTS.tex1Alpha,
      tex1Scale: parseFloat($('setTex1Scale')?.value) || DEFAULTS.tex1Scale,
      tex2Alpha: parseFloat($('setTex2Alpha')?.value) ?? DEFAULTS.tex2Alpha,
      tex2Scale: parseFloat($('setTex2Scale')?.value) || DEFAULTS.tex2Scale,
      grainSize: parseFloat($('setGrainSize')?.value) || 1,
      grainContrast: parseFloat($('setGrainContrast')?.value) ?? 1,
      starBaseSize: parseFloat($('setStarBaseSize')?.value) || 1,

      glowScale: parseFloat($('setGlowScale')?.value) || DEFAULTS.glowScale,
      glowStartAlpha: parseFloat($('setGlowStartAlpha')?.value) ?? DEFAULTS.glowStartAlpha,
      glowEndAlpha: parseFloat($('setGlowEndAlpha')?.value) ?? DEFAULTS.glowEndAlpha,

      innerGlowScale: parseFloat($('setInnerGlowScale')?.value) || 1,
      innerStartAlpha: parseFloat($('setInnerStartAlpha')?.value) ?? 0,
      innerEndAlpha: parseFloat($('setInnerEndAlpha')?.value) ?? 1,

      colorMode: $('setColorMode')?.value || 'blackbody',
      exportDir: $('setExportDir')?.value || DEFAULTS.exportDir
    };
  }

  function writeUI(s) {
    const set = (id, v) => { const el = $(id); if (el) el.value = v; };
    set('setAnimSpeed', s.animSpeed);
    set('setThemeColor', s.themeColor);
    set('setStageMap', s.stageMap);
    set('setTexSpeed', s.texSpeed);
    set('setTex1Alpha', s.tex1Alpha);
    set('setTex1Scale', s.tex1Scale);
    set('setTex2Alpha', s.tex2Alpha);
    set('setTex2Scale', s.tex2Scale);
    set('setGrainSize', s.grainSize);
    set('setGrainContrast', s.grainContrast);
    set('setStarBaseSize', s.starBaseSize);
    set('setGlowScale', s.glowScale);
    set('setGlowStartAlpha', s.glowStartAlpha);
    set('setGlowEndAlpha', s.glowEndAlpha);
    set('setInnerGlowScale', s.innerGlowScale);
    set('setInnerStartAlpha', s.innerStartAlpha);
    set('setInnerEndAlpha', s.innerEndAlpha);
    set('setColorMode', s.colorMode);
    set('setExportDir', s.exportDir);
  }

  function parseStageMap(raw) {
    if (!raw || !raw.trim()) return {};
    try {
      const arr = JSON.parse(raw);
      const map = {};
      if (Array.isArray(arr)) {
        arr.forEach(obj => {
          if (obj && typeof obj === 'object') {
            Object.entries(obj).forEach(([k, v]) => { map[String(k)] = String(v); });
          }
        });
      }
      return map;
    } catch (e) {
      return null;
    }
  }

  function applySettings(s, opts = {}) {
    window.RISE_RUNTIME = s;

    if (window.RISE_THEME?.applyColor && s.themeColor) {
      window.RISE_THEME.applyColor(s.themeColor);
    }

    if (!opts.skipStageMap) {
      const map = parseStageMap(s.stageMap);
      if (map === null) {
        const st = $('settingsStatus');
        if (st) { st.textContent = '阶段映射 JSON 格式错误，请检查'; st.style.color = 'red'; }
      } else {
        window.RISE_STAGE_MAP = map;
      }
    }

    if (window.RISE_EXPORT?.refresh) window.RISE_EXPORT.refresh();
  }

  function liveUpdate() {
    applySettings(readUI(), { skipStageMap: true });
  }

  async function saveSettings() {
    const s = readUI();
    const map = parseStageMap(s.stageMap);
    if (map === null) {
      const st = $('settingsStatus');
      if (st) { st.textContent = '阶段映射 JSON 格式错误，未保存'; st.style.color = 'red'; }
      return;
    }

    const json = JSON.stringify(s);
    let ok = false;
    if (window.CustomNative?.saveSettings) {
      try { ok = window.CustomNative.saveSettings(json); } catch (_) {}
    }
    try { localStorage.setItem('rise_settings_v2', json); } catch (_) {}

    applySettings(s, { skipStageMap: true });

    const st = $('settingsStatus');
    if (st) {
      st.textContent = '设置已保存（阶段映射将在下次启动生效）';
      st.style.color = 'var(--primary)';
    }
  }

  function loadSettings() {
    let raw = '';
    if (window.CustomNative?.loadSettings) {
      try { raw = window.CustomNative.loadSettings() || ''; } catch (_) {}
    }
    if (!raw) {
      try { raw = localStorage.getItem('rise_settings_v2') || ''; } catch (_) {}
    }
    let s = { ...DEFAULTS };
    if (raw) {
      try { s = { ...DEFAULTS, ...JSON.parse(raw) }; } catch (_) {}
    }
    writeUI(s);
    applySettings(s);
  }

  function resetSettings() {
    writeUI(DEFAULTS);
    applySettings(DEFAULTS);
    saveSettings();
  }

  function init() {
    if ($('btnSaveSettings')) $('btnSaveSettings').onclick = saveSettings;
    if ($('btnResetSettings')) $('btnResetSettings').onclick = resetSettings;

    const liveIds = [
      'setAnimSpeed', 'setThemeColor',
      'setTexSpeed', 'setTex1Alpha', 'setTex1Scale',
      'setTex2Alpha', 'setTex2Scale',
      'setGrainSize', 'setGrainContrast', 'setStarBaseSize',
      'setGlowScale', 'setGlowStartAlpha', 'setGlowEndAlpha',
      'setInnerGlowScale', 'setInnerStartAlpha', 'setInnerEndAlpha',
      'setColorMode'
    ];
    liveIds.forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', liveUpdate);
      el.addEventListener('change', liveUpdate);
    });

    loadSettings();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.RISE_SETTINGS = {
    load: loadSettings,
    save: saveSettings,
    reset: resetSettings,
    getRuntime: () => window.RISE_RUNTIME || DEFAULTS
  };
})();