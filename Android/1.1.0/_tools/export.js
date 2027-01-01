(function () {
  'use strict';

  if (typeof Mp4Muxer === 'undefined') {
    console.warn('[export] mp4-muxer 未加载，请检查 ./_tools/mp4-muxer.min.js');
  }

  /* ============================================================
     元素获取
     ============================================================ */
  const previewCanvas = document.getElementById('previewCanvas');
  if (!previewCanvas) return;
  const previewCtx = previewCanvas.getContext('2d');

  const statusEl = document.getElementById('status');
  const exportProgress = document.getElementById('exportProgress');
  const exportProgressFill = document.getElementById('exportProgressFill');
  const exportResult = document.getElementById('exportResult');
  const exportResultMeta = document.getElementById('exportResultMeta');

  const btnPreview = document.getElementById('btnPreview');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnExportVideo = document.getElementById('btnExportVideo');
  const btnExportHR = document.getElementById('btnExportHR');
  const btnExportTable = document.getElementById('btnExportTable');

  /* ============================================================
     状态
     ============================================================ */
  let isPlaying = false;
  let rafId = null;
  let startTime = 0;
  let pausedAt = 0;
  let activeRows = [];
  let lastMode = 'realtime';
  let lastDuration = 15;
  let lastContentMode = 'hr';
  let lastMeta = {};
  let isExporting = false;

  /* ============================================================
     运行时设置
     ============================================================ */
  function getRuntime() {
    return window.RISE_RUNTIME || {
      animSpeed: 1,
      texSpeed: 1,
      tex1Alpha: 0.44, tex1Scale: 2.4,
      tex2Alpha: 0.20, tex2Scale: 2.8,
      grainSize: 1, grainContrast: 1,
      starBaseSize: 1,
      glowScale: 1.75, glowStartAlpha: 0.75, glowEndAlpha: 0,
      innerGlowScale: 1, innerStartAlpha: 0, innerEndAlpha: 1,
      colorMode: 'blackbody'
    };
  }

  /* ============================================================
     工具函数
     ============================================================ */
  function setStatus(text, color) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = color || 'var(--text-sub)';
  }

  function setProgress(pct) {
    if (!exportProgressFill) return;
    exportProgressFill.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
  }

  function showExportProgress(show) {
    if (!exportProgress) return;
    exportProgress.classList.toggle('visible', !!show);
    if (show) setProgress(0);
  }

  function computeSpinPhases(rows) {
    if (!rows || !rows.length) return;
    const rt = getRuntime();
    const texSpeed = rt.texSpeed ?? 1;

    let phase = 0;
    let prevTev = rows[0].Tev || 0;
    rows[0]._spinPhase = 0;

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const dt = Math.max(0, (r.Tev || 0) - prevTev);
      const radiusFactor = 1 / (1 + Math.max(0, r.logR) * 0.65);
      const tempFactor = 0.7 + Math.min(1.6, Math.max(0, (r.T - 3000) / 30000));
      const speed = 0.06 * radiusFactor * tempFactor * texSpeed;
      phase += dt * speed;
      r._spinPhase = phase;
      prevTev = r.Tev || 0;
    }
  }

  /* ============================================================
     时间轴压缩
     ============================================================ */
  function timeToNorm(tev, startTev, endTev) {
    const span = Math.max(1e-9, endTev - startTev);
    const u = Math.max(0, Math.min(1, (tev - startTev) / span));
    return Math.log1p(u * 9) / Math.log(10);
  }

  function normToTime(norm, startTev, endTev) {
    const span = Math.max(1e-9, endTev - startTev);
    const u = (Math.pow(10, Math.max(0, Math.min(1, norm))) - 1) / 9;
    return startTev + u * span;
  }

  /* ============================================================
     按 Tev 插值
     ============================================================ */
  function interpolateRowByTev(rows, targetTev) {
    if (!rows.length) return null;
    if (targetTev <= rows[0].Tev) return { row: rows[0], index: 0 };
    const last = rows.length - 1;
    if (targetTev >= rows[last].Tev) return { row: rows[last], index: last };

    let lo = 0, hi = last;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (rows[mid].Tev <= targetTev) lo = mid;
      else hi = mid;
    }

    const r1 = rows[lo];
    const r2 = rows[hi];
    const dt = Math.max(1e-12, r2.Tev - r1.Tev);
    const f = Math.max(0, Math.min(1, (targetTev - r1.Tev) / dt));

    const lerp = (a, b) => a + (b - a) * f;

    const logL = lerp(r1.logL, r2.logL);
    const logT = lerp(r1.logT, r2.logT);
    const logR = lerp(r1.logR, r2.logR);
    const L = Math.pow(10, logL);
    const T = Math.pow(10, logT);
    const R = Math.pow(10, logR);

    const row = {
      ...r1,
      Tev: targetTev,
      age: targetTev,
      L, R, T, logL, logT, logR,
      lum: L,
      rad: R,
      temp: T,
      totalMass: lerp(r1.totalMass, r2.totalMass),
      mass: lerp(r1.mass, r2.mass),
      coreMass: lerp(r1.coreMass, r2.coreMass),
      type: r1.type,
      _spinPhase: lerp(
        Number.isFinite(r1._spinPhase) ? r1._spinPhase : 0,
        Number.isFinite(r2._spinPhase) ? r2._spinPhase : 0
      )
    };

    return { row, index: lo };
  }

  async function saveWithBridge(blob, filename) {
    if (!window.CustomNative || typeof window.CustomNative.saveBase64 !== 'function') {
      return false;
    }
    try {
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      const b64 = btoa(binary);
      return window.CustomNative.saveBase64(b64, filename, blob.type || 'application/octet-stream');
    } catch (e) {
      console.warn('[export] CustomNative.saveBase64 失败', e);
      return false;
    }
  }

  /* ============================================================
     黑体辐射色 + 阶段名
     ============================================================ */
  // 高饱和度粗略光谱渐变：M红 → K橙 → G黄 → F黄白 → A纯白 → B蓝 → O深蓝
  const SPECTRAL_STOPS = [
    [2800,  [255, 40, 40]],    // M：红
    [3800,  [255, 130, 20]],   // K：橙
    [5200,  [255, 220, 60]],   // G：黄
    [6800,  [255, 250, 220]],  // F：黄白
    [9000,  [255, 255, 255]],  // A：纯白
    [20000, [80, 150, 255]],   // B：蓝
    [35000, [30, 70, 220]]     // O：深蓝
  ];

  function spectralColor(T) {
    if (!Number.isFinite(T) || T <= 0) return 'rgb(255,255,255)';
    const t = Math.max(2500, Math.min(40000, T));
    for (let i = 1; i < SPECTRAL_STOPS.length; i++) {
      const [t2, c2] = SPECTRAL_STOPS[i];
      const [t1, c1] = SPECTRAL_STOPS[i - 1];
      if (t <= t2) {
        const f = (Math.log(t) - Math.log(t1)) / (Math.log(t2) - Math.log(t1));
        const r = Math.round(c1[0] + (c2[0] - c1[0]) * f);
        const g = Math.round(c1[1] + (c2[1] - c1[1]) * f);
        const b = Math.round(c1[2] + (c2[2] - c1[2]) * f);
        return `rgb(${r}, ${g}, ${b})`;
      }
    }
    const last = SPECTRAL_STOPS[SPECTRAL_STOPS.length - 1][1];
    return `rgb(${last[0]}, ${last[1]}, ${last[2]})`;
  }

  function tempToColor(T) {
    const rt = getRuntime();
    if (rt.colorMode === 'spectral') return spectralColor(T);

    if (!T || !Number.isFinite(T) || T <= 0) return 'rgb(255,255,255)';
    let temp = T / 100, r, g, b;
    if (temp <= 66) r = 255;
    else { r = temp - 60; r = 329.698727446 * Math.pow(r, -0.1332047592); r = Math.max(0, Math.min(255, r)); }
    if (temp <= 66) { g = temp; g = 99.4708025861 * Math.log(g) - 161.1195681661; g = Math.max(0, Math.min(255, g)); }
    else { g = temp - 60; g = 288.1221695283 * Math.pow(g, -0.0755148492); g = Math.max(0, Math.min(255, g)); }
    if (temp >= 66) b = 255;
    else if (temp <= 19) b = 0;
    else { b = temp - 10; b = 138.5177312231 * Math.log(b) - 305.0447927307; b = Math.max(0, Math.min(255, b)); }
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }

  function getStageNameCN(type, is2100 = false) {
    const customMap = window.RISE_STAGE_MAP || {};
    if (customMap[String(type)]) return customMap[String(type)];

    if (is2100) {
      const cn = { 11:'主序星',12:'主序钩',21:'亚巨星',22:'赫氏间隙',30:'第一巨星分支',41:'核心氦燃烧(红)',42:'次红团簇',43:'蓝回环',44:'红超巨星',51:'早期AGB',52:'热脉冲AGB',61:'裸氦主序',62:'裸氦赫氏间隙',63:'裸氦巨星/WR',91:'后AGB',92:'行星状星云',93:'超新星遗迹',101:'氦白矮星',102:'碳氧白矮星',103:'氧氖白矮星',104:'中子星',105:'黑洞' };
      if (cn[type]) return cn[type];
    }
    const arr = ['低质量主序','主序星','赫氏间隙','第一巨星分支','核心氦燃烧','早期AGB','热脉冲AGB','裸氦主序','裸氦赫氏间隙','裸氦巨星','氦白矮星','碳氧白矮星','氧氖白矮星','中子星','黑洞','无质量超新星'];
    return arr[type] || `阶段 ${type}`;
  }

  function getStageName(type, is2100 = false) {
    if (is2100) {
      const en = { 11:'Main Sequence',12:'MS Hook',21:'Subgiant',22:'Hertzsprung Gap',30:'First Giant Branch',41:'CHeB (Red)',42:'CHeB (Secondary Red)',43:'CHeB (Blue Loop)',44:'Red Supergiant',51:'Early AGB',52:'TPAGB',61:'Naked He MS',62:'Naked He HG',63:'Naked He GB / WR',91:'Post-AGB',92:'Planetary Nebula',93:'Supernova',101:'He WD',102:'C/O WD',103:'O/Ne WD',104:'Neutron Star',105:'Black Hole' };
      if (en[type]) return en[type];
    }
    const arr = ['Low MS','Main Sequence','Hertzsprung Gap','First Giant Branch','Core He Burning','Early AGB','TPAGB','Naked He MS','Naked He HG','Naked He GB','He WD','C/O WD','O/Ne WD','Neutron Star','Black Hole','Massless SN'];
    return arr[type] || `Stage ${type}`;
  }

  /* ============================================================
     绘制函数
     ============================================================ */
  function drawRainmanHR(ctx, rows, currentIndex, x, y, w, h, scale) {
    ctx.save(); ctx.translate(x, y);
    const pad = { l: 0, r: 62 * scale, t: 16 * scale, b: 42 * scale };
    const plotW = w - pad.l - pad.r, plotH = h - pad.t - pad.b;
    const xmin = 3.3, xmax = 4.7, ymin = -3, ymax = 7;
    const tx = val => pad.l + ((xmax - val) / (xmax - xmin)) * plotW;
    const ty = val => pad.t + ((ymax - val) / (ymax - ymin)) * plotH;

    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 * scale;
    ctx.strokeRect(pad.l, pad.t, plotW, plotH);

    ctx.strokeStyle = '#777'; ctx.fillStyle = '#ddd';
    ctx.lineWidth = 1 * scale;
    ctx.font = `${20 * scale}px monospace`;

    ctx.textAlign = 'left';
    for (let ll = -3; ll <= 7.001; ll += 0.2) {
      const py = ty(ll);
      const isMajor = Math.abs(ll - Math.round(ll)) < 1e-6;
      const len = isMajor ? 5 : 2.2;
      ctx.beginPath();
      ctx.moveTo(pad.l + plotW, py);
      ctx.lineTo(pad.l + plotW + len * scale, py);
      ctx.stroke();
      if (isMajor) ctx.fillText(`${Math.round(ll)}`, pad.l + plotW + 8 * scale, py + 3 * scale);
    }

    ctx.textAlign = 'center';
    for (let lt = 3.3; lt <= 4.7001; lt += 0.05) {
      const px = tx(lt);
      const isMajor = Math.abs((lt * 10) - Math.round(lt * 10)) < 1e-6;
      const len = isMajor ? 5 : 2.2;
      ctx.beginPath();
      ctx.moveTo(px, pad.t + plotH);
      ctx.lineTo(px, pad.t + plotH + len * scale);
      ctx.stroke();
      if (isMajor) ctx.fillText(lt.toFixed(1), px, pad.t + plotH + 14 * scale);
    }

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${20 * scale}px "Times New Roman", serif`;
    ctx.fillText('log T (K)', pad.l + plotW / 2, pad.t + plotH + 32 * scale);
    ctx.save();
    ctx.translate(pad.l + plotW + 46 * scale, pad.t + plotH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('log L (L☉)', 0, 0);
    ctx.restore();

    ctx.beginPath(); ctx.rect(pad.l, pad.t, plotW, plotH); ctx.clip();
    for (let i = 1; i <= currentIndex; i++) {
      const r1 = rows[i - 1], r2 = rows[i];
      if (!r1 || !r2 || !Number.isFinite(r1.logT) || !Number.isFinite(r2.logT)) continue;
      ctx.strokeStyle = tempToColor(r2.T);
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(tx(r1.logT), ty(r1.logL));
      ctx.lineTo(tx(r2.logT), ty(r2.logL));
      ctx.stroke();
    }
    const cur = rows[currentIndex];
    if (cur) {
      ctx.fillStyle = tempToColor(cur.T);
      ctx.beginPath();
      ctx.arc(tx(cur.logT), ty(cur.logL), 3.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1 * scale;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCombinedInfo(ctx, row, extInfo, x, y, w, h, scale) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#cccccc'; ctx.textAlign = 'left';
    ctx.font = `${11 * scale}px monospace`;

    const L = Number.isFinite(row?.L) ? (row.L >= 1e3 ? row.L.toExponential(3) : row.L.toFixed(3)) : '-';
    const R = Number.isFinite(row?.R) ? (row.R >= 1e3 ? row.R.toExponential(3) : row.R.toFixed(3)) : '-';
    const Tev = Number.isFinite(row?.Tev) ? row.Tev.toFixed(4) : '-';
    const T = Number.isFinite(row?.T) ? row.T.toFixed(1) : '-';
    const totalMass = Number.isFinite(row?.totalMass) ? row.totalMass.toFixed(4) : '-';
    const coreMass = Number.isFinite(row?.coreMass) ? row.coreMass.toFixed(4) : '-';

    const lines = [
      `阶段: ${extInfo.stageCN} (${extInfo.stageEN})`,
      `时间 (Myr): ${Tev}   温度 (K): ${T}`,
      `光度 (L☉): ${L}   半径 (R☉): ${R}`,
      `总质量: ${totalMass} M☉   核心质量: ${coreMass} M☉`,
      `零龄质量 ZAMS: ${extInfo.zams} M☉   零龄金属丰度 Z: ${extInfo.z}`,
      `演化总时长: ${Number(extInfo.totalTev).toFixed(2)} Myr   质量损失率: ${Number(extInfo.mdot).toExponential(2)} M☉/Myr`,
      `步长 pts1/2/3: ${extInfo.pts1} / ${extInfo.pts2} / ${extInfo.pts3}`
    ];

    const lineH = Math.max(13 * scale, Math.min(20 * scale, h / lines.length));
    let curY = 14 * scale;
    for (const line of lines) {
      ctx.fillText(line, 0, curY);
      curY += lineH;
    }
    ctx.restore();
  }

  function drawProgressBar(ctx, row, currentIndex, totalRows, x, y, w, h, scale, forcedProgress) {
    ctx.save();
    ctx.translate(x, y);
    const progress = Number.isFinite(forcedProgress)
      ? Math.max(0, Math.min(1, forcedProgress))
      : (totalRows > 1 ? Math.max(0, Math.min(1, currentIndex / (totalRows - 1))) : 0);
    const bw = Math.min(w * 0.25, 180 * scale);
    const bh = Math.max(8 * scale, 10 * scale);

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, bw, bh);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2 * scale;
    ctx.strokeRect(0, 0, bw, bh);

    ctx.fillStyle = '#5fd35f';
    ctx.fillRect(1.5 * scale, 1.5 * scale, Math.max(0, (bw - 3 * scale) * progress), bh - 3 * scale);
    ctx.restore();
  }

  function drawDisclaimer(ctx, text, x, y, w, scale) {
    ctx.save();
    ctx.fillStyle = '#888'; ctx.font = `${10 * scale}px monospace`; ctx.textAlign = 'left';
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      ctx.fillText(line, x, y - (lines.length - 1 - i) * 13 * scale);
    });
    ctx.restore();
  }

  /* ============================================================
     程序化恒星表面循环贴图
     ============================================================ */
  let starTextureCanvas = null;
  let starTextureCtx = null;
  let starTextureCanvas2 = null;
  let starTextureCtx2 = null;
  let starTextureKey = '';

  function buildStarTexture(seed, W, H, grainSize, grainContrast) {
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');

    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, W, H);

    const rng = (n) => {
      const v = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };

    // 粗斑块
    for (let i = 0; i < 140; i++) {
      const cx = rng(i * 3.1) * W;
      const cy = rng(i * 7.7 + 5) * H;
      const r = (28 + rng(i * 11.3) * 90) * grainSize;
      const a = Math.min(1, (0.28 + rng(i * 13.7) * 0.45) * grainContrast);
      const bright = rng(i * 17.1) > 0.42;

      [cx - W, cx, cx + W].forEach(x => {
        const g = ctx.createRadialGradient(x, cy, r * 0.12, x, cy, r);
        if (bright) {
          g.addColorStop(0, `rgba(255,255,255,${a})`);
          g.addColorStop(0.55, `rgba(210,210,210,${a * 0.45})`);
          g.addColorStop(1, 'rgba(128,128,128,0)');
        } else {
          g.addColorStop(0, `rgba(0,0,0,${a})`);
          g.addColorStop(1, 'rgba(128,128,128,0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 细米粒
    for (let i = 0; i < 700; i++) {
      const cx = rng(i * 19.3 + 77) * W;
      const cy = rng(i * 23.7 + 99) * H;
      const r = (3 + rng(i * 29.1) * 12) * grainSize;
      const a = Math.min(1, (0.10 + rng(i * 31.3) * 0.18) * grainContrast);
      [cx - W, cx, cx + W].forEach(x => {
        ctx.fillStyle = rng(i * 37.9) > 0.5
          ? `rgba(255,255,255,${a})`
          : `rgba(0,0,0,${a})`;
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    return cvs;
  }

  function ensureStarTexture() {
    const rt = getRuntime();
    const key = `${rt.grainSize ?? 1}|${rt.grainContrast ?? 1}`;
    if (starTextureCanvas && starTextureKey === key) return;

    const W = 1024, H = 512;
    const gs = rt.grainSize ?? 1;
    const gc = rt.grainContrast ?? 1;
    starTextureCanvas = buildStarTexture(1337, W, H, gs, gc);
    starTextureCtx = starTextureCanvas.getContext('2d');
    starTextureCanvas2 = buildStarTexture(9021, W, H, gs, gc);
    starTextureCtx2 = starTextureCanvas2.getContext('2d');
    starTextureKey = key;
  }

  function drawRainmanStar(ctx, row, cx, cy, maxRadius, scale, rotPhase = 0) {
    ensureStarTexture();
    const rt = getRuntime();

    const lr = Number.isFinite(row.logR) ? row.logR : 0;
    const tRad = Math.max(0, Math.min(1, (lr + 3) / 6));
    const smooth = tRad * tRad * (3 - 2 * tRad);
    const radiusFactor = (0.10 + smooth * 0.85) * (rt.starBaseSize ?? 1);
    const visualRadius = Math.max(6 * scale, Math.min(maxRadius, maxRadius * radiusFactor));

    const color = tempToColor(row.T);
    const rgbMatch = color.match(/\d+/g) || [255, 255, 255];
    const [cr, cg, cb] = rgbMatch.map(Number);

    // --- 外光晕 ---
    const glowScale = rt.glowScale ?? 1.75;
    const glowStart = rt.glowStartAlpha ?? 0.75;
    const glowEnd = rt.glowEndAlpha ?? 0;
    if (glowScale > 1 && (glowStart > 0 || glowEnd > 0)) {
      const glowRadius = visualRadius * glowScale;
      const glowGrad = ctx.createRadialGradient(cx, cy, visualRadius * 0.95, cx, cy, glowRadius);
      glowGrad.addColorStop(0, `rgba(${cr},${cg},${cb},${glowStart})`);
      glowGrad.addColorStop(1, `rgba(${cr},${cg},${cb},${glowEnd})`);
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, visualRadius, 0, Math.PI * 2);
    ctx.clip();

    // 黑体底色
    ctx.fillStyle = color;
    ctx.fillRect(cx - visualRadius, cy - visualRadius, visualRadius * 2, visualRadius * 2);

    // --- 贴图 ---
    const texW = starTextureCanvas.width;
    const texH = starTextureCanvas.height;
    const tileW = visualRadius * (rt.tex1Scale ?? 2.4);

    const spinT = rotPhase;
    const offsetX1 = (((spinT) % 1) + 1) % 1 * tileW;
    const offsetX2 = (((-spinT * 0.63 + 0.27) % 1) + 1) % 1 * tileW;
    const offsetY2 = Math.sin(spinT * Math.PI * 2) * visualRadius * 0.08;
    const scale2 = 1.1 + 0.08 * Math.sin(spinT * Math.PI * 4);

    ctx.globalCompositeOperation = 'overlay';

    // 上贴图
    ctx.globalAlpha = rt.tex1Alpha ?? 0.44;
    for (let k = -1; k <= 1; k++) {
      const x = cx - tileW / 2 + k * tileW - offsetX1;
      ctx.drawImage(starTextureCanvas, 0, 0, texW, texH, x, cy - visualRadius, tileW, visualRadius * 2);
    }

    // 下贴图
    const tileW2 = visualRadius * (rt.tex2Scale ?? 2.8);
    ctx.globalAlpha = rt.tex2Alpha ?? 0.20;
    for (let k = -1; k <= 1; k++) {
      const x = cx - tileW2 / 2 + k * tileW2 - offsetX2;
      ctx.drawImage(
        starTextureCanvas2,
        0, 0, texW, texH,
        x, cy - visualRadius * scale2 + offsetY2,
        tileW2, visualRadius * 2 * scale2
      );
    }

    // --- 内光晕：黑体色径向遮罩，遮住边缘贴图 ---
    ctx.globalCompositeOperation = 'source-over';
    const innerScale = rt.innerGlowScale ?? 1;
    const innerStart = rt.innerStartAlpha ?? 0;
    const innerEnd = rt.innerEndAlpha ?? 1;
    if (innerScale > 0 && innerEnd > 0) {
      const rInner = visualRadius * innerScale;
      const innerGrad = ctx.createRadialGradient(cx, cy, visualRadius * 0.55, cx, cy, rInner);
      innerGrad.addColorStop(0, `rgba(${cr},${cg},${cb},${innerStart})`);
      innerGrad.addColorStop(1, `rgba(${cr},${cg},${cb},${innerEnd})`);
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderFrame(ctx, W, H, row, currentIndex, contentMode, meta, srcRows, displayProgress) {
    const src = srcRows || activeRows;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const scale = W / 1280;
    const pad = 24 * scale;
    const disclaimer = '本次结果由 Hurley 2000/2100 恒星演化模型拟合。\n结果仅供参考，切勿作为唯一标准。';

    const totalTev = src.length ? (src[src.length - 1].Tev - src[0].Tev) : 0;
    const prevRow = currentIndex > 0 ? src[currentIndex - 1] : row;
    const dt = Math.max(1e-9, row.Tev - prevRow.Tev);
    const mdot = (prevRow.totalMass - row.totalMass) / dt;

    const extInfo = {
      stageCN: getStageNameCN(row?.type ?? 0, meta?.engine === 'Hurley 2100') || '未知',
      stageEN: getStageName(row?.type ?? 0, meta?.engine === 'Hurley 2100') || 'Unknown',
      zams: meta?.mass ?? '1.0',
      z: meta?.z ?? '0.02',
      totalTev: Number.isFinite(totalTev) ? totalTev : 0,
      mdot: Number.isFinite(mdot) ? mdot : 0,
      pts1: meta?.pts1 ?? '0.05',
      pts2: meta?.pts2 ?? '0.01',
      pts3: meta?.pts3 ?? '0.03'
    };

    const disclaimerH = 32 * scale;
    const progressH = 12 * scale;
    const bottomReserve = disclaimerH + progressH + 14 * scale;
    const progressY = H - pad - disclaimerH - progressH - 4 * scale;

    if (contentMode === 'hr') {
      const size = Math.min(W - pad * 2, H - pad * 2 - bottomReserve);
      const x = (W - size) / 2;
      drawRainmanHR(ctx, src, currentIndex, x, pad, size, size, scale);
      drawProgressBar(ctx, row, currentIndex, src.length, x, progressY, size, progressH, scale, displayProgress);
      drawDisclaimer(ctx, disclaimer, pad, H - pad, W - pad * 2, scale);
      return;
    }

    if (contentMode === 'info') {
      drawCombinedInfo(ctx, row, extInfo, pad, pad, W - pad * 2, H - pad * 2 - bottomReserve, scale);
      drawProgressBar(ctx, row, currentIndex, src.length, pad, progressY, W - pad * 2, progressH, scale, displayProgress);
      drawDisclaimer(ctx, disclaimer, pad, H - pad, W - pad * 2, scale);
      return;
    }

    const infoBlockH = 140 * scale;
    const hrSize = Math.min(W * 0.50, H - pad * 2 - infoBlockH - bottomReserve - 20 * scale);
    const hrX = pad, hrY = pad;

    drawRainmanHR(ctx, src, currentIndex, hrX, hrY, hrSize, hrSize, scale);

    const infoY = hrY + hrSize + 12 * scale;
    drawCombinedInfo(ctx, row, extInfo, hrX, infoY, hrSize, infoBlockH, scale);

    const rightX = hrX + hrSize + 28 * scale;
    const rightW = W - rightX - pad;

    if (contentMode === 'all') {
      const cy = pad + (H - pad * 2) * 0.48;
      const cx = rightX + rightW / 2;
      const maxRadius = Math.min(rightW, H * 0.5) * 0.5;
      const spin = Number.isFinite(row._spinPhase) ? row._spinPhase : (currentIndex * 0.006);
      drawRainmanStar(ctx, row, cx, cy, maxRadius, scale, spin);
    }

    drawProgressBar(ctx, row, currentIndex, src.length, hrX, progressY, hrSize, progressH, scale, displayProgress);
    drawDisclaimer(ctx, disclaimer, pad, H - pad, W - pad * 2, scale);
  }

  /* ============================================================
     设置与播放
     ============================================================ */
  function loadSettings() {
    const simData = window.RISE?.getData() || [];
    const simMeta = window.RISE?.getMeta() || {};

    lastMeta = simMeta;
    lastContentMode = document.querySelector('input[name="contentMode"]:checked')?.value || 'hr';
    lastMode = document.getElementById('mode')?.value || 'realtime';
    lastDuration = Math.max(5, Math.min(60, parseFloat(document.getElementById('duration')?.value) || 15));
    const skipMS = document.getElementById('skipMS')?.checked || false;

    let rows = simData;
    if (skipMS) {
      const firstNonMS = simData.findIndex(r => r.type > 1);
      if (firstNonMS > 0) {
        const startIndex = Math.max(0, firstNonMS - Math.floor(simData.length * 0.15));
        rows = simData.slice(startIndex);
      }
    }
    activeRows = rows;
    computeSpinPhases(activeRows);
    return { simData, simMeta };
  }

  function renderAtProgress(progress) {
    const targetW = 1280;
    const targetH = 720;
    if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
      previewCanvas.width = targetW;
      previewCanvas.height = targetH;
    }

    if (!activeRows.length) {
      previewCtx.fillStyle = '#000';
      previewCtx.fillRect(0, 0, targetW, targetH);
      previewCtx.fillStyle = '#666';
      previewCtx.font = '16px "Roboto", sans-serif';
      previewCtx.textAlign = 'center';
      previewCtx.fillText('暂无数据，请先运行模拟', targetW / 2, targetH / 2);
      return;
    }

    const p = Math.max(0, Math.min(1, progress));
    const startTev = activeRows[0].Tev;
    const endTev = activeRows[activeRows.length - 1].Tev;

    let row, index;
    if (lastMode === 'realtime') {
      const targetTev = normToTime(p, startTev, endTev);
      const res = interpolateRowByTev(activeRows, targetTev);
      row = res.row;
      index = res.index;
    } else {
      const exact = p * (activeRows.length - 1);
      const i1 = Math.floor(exact);
      const i2 = Math.min(activeRows.length - 1, i1 + 1);
      const f = exact - i1;
      const r1 = activeRows[i1];
      const r2 = activeRows[i2];
      if (f < 1e-6 || i1 === i2) {
        row = r1;
      } else {
        const targetTev = r1.Tev + (r2.Tev - r1.Tev) * f;
        row = interpolateRowByTev(activeRows, targetTev).row;
      }
      index = i1;
    }

    renderFrame(previewCtx, targetW, targetH, row, index, lastContentMode, lastMeta, activeRows, p);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    isPlaying = false;
    if (btnPlayPause) btnPlayPause.textContent = '播放';
  }

  function playLoop(now) {
    if (!isPlaying) return;
    const rt = getRuntime();
    const animSpeed = rt.animSpeed ?? 1;

    if (!startTime) startTime = now - pausedAt * lastDuration * 1000;

    const elapsed = ((now - startTime) / 1000) * animSpeed;
    const progress = (elapsed % lastDuration) / lastDuration;

    renderAtProgress(progress);
    setProgress(progress * 100);

    const startTev = activeRows[0].Tev;
    const endTev = activeRows[activeRows.length - 1].Tev;
    const curTev = lastMode === 'realtime'
      ? normToTime(progress, startTev, endTev)
      : (() => {
          const exact = progress * (activeRows.length - 1);
          const i1 = Math.floor(exact);
          const i2 = Math.min(activeRows.length - 1, i1 + 1);
          const f = exact - i1;
          return activeRows[i1].Tev + (activeRows[i2].Tev - activeRows[i1].Tev) * f;
        })();

    if (activeRows.length) {
      const idx = Math.floor(progress * (activeRows.length - 1));
      const row = activeRows[Math.min(activeRows.length - 1, idx)];
      setStatus(`播放中 · 阶段 ${getStageNameCN(row.type)} · ${curTev.toFixed(1)} Myr`, 'var(--primary)');
    }

    rafId = requestAnimationFrame(playLoop);
  }

  function startPlayback(reset = true) {
    const { simData } = loadSettings();
    if (!simData.length) {
      setStatus('没有可用的模拟数据，请先返回模拟器运行一次。', 'var(--text-sub)');
      stopLoop();
      renderAtProgress(1);
      return;
    }

    stopLoop();
    if (reset) {
      pausedAt = 0;
      startTime = 0;
      setProgress(0);
    } else {
      startTime = 0;
    }

    isPlaying = true;
    if (btnPlayPause) btnPlayPause.textContent = '暂停';
    setStatus('播放中...', 'var(--primary)');
    rafId = requestAnimationFrame(playLoop);
  }

  function togglePlayPause() {
    if (isPlaying) {
      if (startTime) {
        const elapsed = (performance.now() - startTime) / 1000;
        pausedAt = (elapsed % lastDuration) / lastDuration;
      }
      stopLoop();
      setStatus('已暂停', 'var(--text-sub)');
    } else {
      startPlayback(false);
    }
  }

  /* ============================================================
     PNG / CSV / MP4 导出
     ============================================================ */
  if (btnExportHR) {
    btnExportHR.onclick = async () => {
      loadSettings();
      if (!activeRows.length) { setStatus('无数据', 'red'); return; }

      const tmp = document.createElement('canvas');
      const size = 1200;
      tmp.width = size; tmp.height = size;
      const ctx = tmp.getContext('2d');
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
      const scale = size / 1280;
      drawRainmanHR(ctx, activeRows, activeRows.length - 1, 20, 20, size - 40, size - 40, scale);
      drawDisclaimer(ctx, '本次结果由 Hurley 2000/2100 恒星演化模型拟合。\n结果仅供参考，切勿作为唯一标准。', 24, size - 24, size - 48, scale);

      const blob = await new Promise(res => tmp.toBlob(res, 'image/png'));
      const filename = `HR_Diagram_${Date.now()}.png`;
      const saved = await saveWithBridge(blob, filename);

      setStatus(saved ? `已保存 PNG 到相册/媒体库` : '已生成 PNG（无原生保存桥）', 'var(--primary)');
    };
  }

  if (btnExportTable) {
    btnExportTable.onclick = async () => {
      loadSettings();
      if (!activeRows.length) { setStatus('无数据', 'red'); return; }
      const is2100 = lastMeta.engine === 'Hurley 2100';
      const header = 'Tev(Myr),Type,TypeName,Mt(Msun),Mc(Msun),L(Lsun),R(Rsun),T(K)\n';
      const body = activeRows.map(r => [
        r.Tev.toFixed(4),
        r.type,
        getStageName(r.type, is2100),
        r.totalMass.toFixed(4),
        r.coreMass.toFixed(4),
        r.L.toExponential(3),
        r.R.toExponential(3),
        r.T.toFixed(1)
      ].join(',')).join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
      const filename = `RASL_Data_${Date.now()}.csv`;
      const saved = await saveWithBridge(blob, filename);
      setStatus(saved ? `已保存 CSV 到 Download/RISE` : '已生成 CSV（无原生保存桥）', 'var(--primary)');
    };
  }

  if (btnExportVideo) {
    btnExportVideo.onclick = async () => {
      if (isExporting) return;

      const { simData, simMeta } = loadSettings();
      if (!simData.length) { setStatus('无数据', 'red'); return; }
      if (typeof VideoEncoder === 'undefined' || typeof Mp4Muxer === 'undefined') {
        setStatus('当前 WebView 不支持 WebCodecs 或 mp4-muxer 未加载', 'red');
        return;
      }

      const contentMode = document.querySelector('input[name="contentMode"]:checked')?.value || 'hr';
      const resEl = document.getElementById('res');
      const bitrateEl = document.getElementById('bitrate');
      const [videoW, videoH] = (resEl?.value || '1280x720').split('x').map(Number);
      const bitrate = parseInt(bitrateEl?.value || '1000000');
      const fps = 30;
      const totalFrames = Math.max(2, Math.round(lastDuration * fps));
      const isRealtime = lastMode === 'realtime';

      if (!activeRows.length) { setStatus('无数据', 'red'); return; }

      isExporting = true;
      stopLoop();
      btnExportVideo.disabled = true;
      showExportProgress(true);
      setStatus('编码中... 0%', 'var(--primary)');

      const off = document.createElement('canvas');
      off.width = videoW; off.height = videoH;
      const offCtx = off.getContext('2d');

      const muxer = new Mp4Muxer.Muxer({
        target: new Mp4Muxer.ArrayBufferTarget(),
        video: { codec: 'avc', width: videoW, height: videoH },
        fastStart: 'in-memory'
      });

      let configCodec = 'avc1.42001f';
      try {
        const support = await VideoEncoder.isConfigSupported({
          codec: configCodec, width: videoW, height: videoH,
          bitrate, framerate: fps, latencyMode: 'realtime'
        });
        if (!support.supported) {
          configCodec = 'avc1.4d0028';
          const s2 = await VideoEncoder.isConfigSupported({
            codec: configCodec, width: videoW, height: videoH,
            bitrate, framerate: fps, latencyMode: 'realtime'
          });
          if (!s2.supported) throw new Error('WebView 不支持 H.264 编码');
        }
      } catch (e) {
        setStatus('编码器检测失败: ' + e.message, 'red');
        isExporting = false;
        btnExportVideo.disabled = false;
        showExportProgress(false);
        return;
      }

      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: e => {
          console.error(e);
          setStatus('编码错误: ' + e.message, 'red');
        }
      });
      encoder.configure({
        codec: configCodec, width: videoW, height: videoH,
        bitrate, framerate: fps, latencyMode: 'realtime'
      });

      const startTev = activeRows[0].Tev;
      const endTev = activeRows[activeRows.length - 1].Tev;
      const frameDurUs = Math.round(1_000_000 / fps);

      try {
        for (let i = 0; i < totalFrames; i++) {
          const progress = totalFrames > 1 ? i / (totalFrames - 1) : 0;

          let row, index;
          if (isRealtime) {
            const targetTev = normToTime(progress, startTev, endTev);
            const res = interpolateRowByTev(activeRows, targetTev);
            row = res.row;
            index = res.index;
          } else {
            const exact = progress * (activeRows.length - 1);
            const i1 = Math.floor(exact);
            const i2 = Math.min(activeRows.length - 1, i1 + 1);
            const f = exact - i1;
            const r1 = activeRows[i1];
            const r2 = activeRows[i2];
            if (f < 1e-6 || i1 === i2) {
              row = r1;
            } else {
              const targetTev = r1.Tev + (r2.Tev - r1.Tev) * f;
              row = interpolateRowByTev(activeRows, targetTev).row;
            }
            index = i1;
          }

          renderFrame(offCtx, videoW, videoH, row, index, contentMode, simMeta, activeRows, progress);

          const timestampUs = Math.round(i * frameDurUs);
          const frame = new VideoFrame(off, { timestamp: timestampUs, duration: frameDurUs });
          encoder.encode(frame, { keyFrame: i % fps === 0 });
          frame.close();

          if (encoder.encodeQueueSize > 80) await new Promise(r => setTimeout(r, 2));

          if (i % 3 === 0 || i === totalFrames - 1) {
            const pct = totalFrames > 1 ? (i / (totalFrames - 1)) * 100 : 100;
            setStatus(`编码中... ${pct.toFixed(0)}%`, 'var(--primary)');
            setProgress(pct);
            await new Promise(r => setTimeout(r, 0));
          }
        }

        await encoder.flush();
        encoder.close();
        muxer.finalize();

        const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
        const filename = `RISE_Export_${Date.now()}.mp4`;
        const sizeMB = (blob.size / 1024 / 1024).toFixed(2);

        const saved = await saveWithBridge(blob, filename);
        if (saved) {
          setStatus(`已保存 MP4 (${sizeMB} MB) 到相册/媒体库`, 'var(--primary)');
        } else {
          setStatus(`编码完成 (${sizeMB} MB)，但未检测到 CustomNative 保存桥`, 'red');
        }

        if (exportResultMeta) {
          exportResultMeta.textContent =
            `${videoW}×${videoH} · ${fps} fps · ${lastDuration}s · ${isRealtime ? '真实时间轴' : '均匀帧采样'} · ${configCodec} · ${sizeMB} MB`;
        }
        if (exportResult) exportResult.classList.add('visible');
        setProgress(100);
      } catch (err) {
        setStatus('导出失败: ' + err.message, 'red');
      } finally {
        isExporting = false;
        btnExportVideo.disabled = false;
      }
    };
  }

  /* ============================================================
     按钮与接口
     ============================================================ */
  if (btnPreview) btnPreview.onclick = () => startPlayback(true);
  if (btnPlayPause) btnPlayPause.onclick = togglePlayPause;
  if (btnFullscreen) {
    btnFullscreen.onclick = () => {
      if (previewCanvas.requestFullscreen) previewCanvas.requestFullscreen();
      else if (previewCanvas.webkitRequestFullscreen) previewCanvas.webkitRequestFullscreen();
    };
  }

  document.querySelectorAll('input[name="contentMode"]').forEach(r => {
    r.addEventListener('change', () => {
      loadSettings();
      if (!isPlaying) renderAtProgress(pausedAt);
    });
  });

  ['mode', 'duration', 'skipMS'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      loadSettings();
      if (!isPlaying) renderAtProgress(pausedAt);
    });
  });

  window.RISE_EXPORT = {
    onShow: () => {
      loadSettings();
      renderAtProgress(0);
      startPlayback(true);
    },
    refresh: () => {
      loadSettings();
      if (!isPlaying) renderAtProgress(pausedAt);
    }
  };

  window.addEventListener('load', () => {
    if (document.getElementById('exp')?.classList.contains('active')) {
      window.RISE_EXPORT.onShow();
    }
  });

})();