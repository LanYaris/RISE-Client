(function () {
  'use strict';

  const themes = {
    blue:   { '--primary': '#1677ff', '--primary-dark': '#0d5fd6', '--primary-light': '#e6f0ff', '--ripple-color': 'rgba(22,119,255,0.22)' },
    coral:  { '--primary': '#ff7b5c', '--primary-dark': '#e56344', '--primary-light': '#fff0ec', '--ripple-color': 'rgba(255,123,92,0.22)' },
    green:  { '--primary': '#4f8a6b', '--primary-dark': '#3d6f54', '--primary-light': '#e8f3ec', '--ripple-color': 'rgba(79,138,107,0.22)' },
    purple: { '--primary': '#8b6bb8', '--primary-dark': '#7554a3', '--primary-light': '#f0eaf9', '--ripple-color': 'rgba(139,107,184,0.22)' }
  };

  function applyTheme(name) {
    const t = themes[name];
    if (!t) return;
    Object.entries(t).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  }

  document.querySelectorAll('.theme-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('.theme-dot').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      applyTheme(dot.dataset.theme);
      if (window.RISE?.redrawChart) window.RISE.redrawChart();
      if (window.RISE_EXPORT?.refresh) window.RISE_EXPORT.refresh();
    });
  });

  window.RISE_THEME = { applyTheme };
})();