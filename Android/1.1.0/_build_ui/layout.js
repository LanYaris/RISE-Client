(function () {
  'use strict';

  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menuBtn');
  const drawerClose = document.getElementById('drawerClose');
  const navItems = document.querySelectorAll('.nav-item');
  const pages = document.querySelectorAll('.page');

  let drawerOpen = false;

  function openDrawer() {
    drawerOpen = true;
    sidebar.classList.add('open');
    overlay.style.display = 'block';
  }
  function closeDrawer() {
    drawerOpen = false;
    sidebar.classList.remove('open');
    overlay.style.display = 'none';
  }
  function toggleDrawer() {
    drawerOpen ? closeDrawer() : openDrawer();
  }

  menuBtn.onclick = toggleDrawer;
  drawerClose.onclick = closeDrawer;
  overlay.onclick = closeDrawer;

  let tsX = null, tsY = null;
  document.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      tsX = e.touches[0].clientX;
      tsY = e.touches[0].clientY;
    }
  }, { passive: true });

  document.addEventListener('touchend', e => {
    if (tsX === null) return;
    const dx = e.changedTouches[0].clientX - tsX;
    const dy = e.changedTouches[0].clientY - tsY;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) {
      if (dx > 0 && tsX < 40) openDrawer();
      if (dx < 0 && drawerOpen) closeDrawer();
    }
    tsX = null;
  }, { passive: true });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawerOpen) closeDrawer();
  });

  function switchPage(pageId) {
    navItems.forEach(n => {
      n.classList.toggle('active', n.dataset.page === pageId);
    });
    pages.forEach(p => {
      p.classList.toggle('active', p.id === pageId);
    });
    closeDrawer();

    if (pageId === 'exp' && window.RISE_EXPORT?.onShow) {
      window.RISE_EXPORT.onShow();
    }
    if (pageId === 'sim' && window.RISE?.redrawChart) {
      window.RISE.redrawChart();
    }
  }

  navItems.forEach(item => {
    item.onclick = () => switchPage(item.dataset.page);
  });

  window.RISE_LAYOUT = { switchPage, openDrawer, closeDrawer };
})();