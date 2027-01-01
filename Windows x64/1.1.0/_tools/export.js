(function () {
  'use strict';

  if (typeof Mp4Muxer === 'undefined') {
    console.warn('[export] mp4-muxer 未加载，请检查 ./_tools/mp4-muxer.min.js');
  }

  const previewCanvas = document.getElementById('previewCanvas');
  if (!previewCanvas) return;
  const previewCtx = previewCanvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const exportProgress = document.getElementById('exportProgress');
  const exportProgressFill = document.getElementById('exportProgressFill');
  const exportResult = document.getElementById('exportResult');
  const exportDownloadLink = document.getElementById('exportDownloadLink');
  const exportResultMeta = document.getElementById('exportResultMeta');

  /* ============================================================
     保存文件：WebView 桥接优先，浏览器 <a download> 回退
     ============================================================ */
  async function saveBlob(blob, filename) {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      try {
        const buf = await blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        const b64 = btoa(binary);
        const ok = window.AndroidBridge.saveFile(b64, filename, blob.type || 'application/octet-stream');
        if (ok) {
          return true;
        }
      } catch (e) {
        console.warn('[export] AndroidBridge 保存失败，回退浏览器下载', e);
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }

  /* ============================================================
     黑体辐射色 + 阶段名
     ============================================================ */
  function tempToColor(T) {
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

  function drawProgressBar(ctx, row, currentIndex, totalRows, x, y, w, h, scale) {
    ctx.save(); ctx.translate(x, y);
    const progress = totalRows > 1 ? Math.max(0, Math.min(1, currentIndex / (totalRows - 1))) : 0;

    ctx.fillStyle = '#ccc'; ctx.font = `${11 * scale}px monospace`; ctx.textAlign = 'left';
    ctx.fillText(`演化进度  ${(progress * 100).toFixed(1)}%`, 0, -6 * scale);

    ctx.fillStyle = '#1e1e2e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4aa3ff'; ctx.fillRect(0, 0, w * progress, h);
    ctx.strokeStyle = '#666'; ctx.lineWidth = 1 * scale; ctx.strokeRect(0, 0, w, h);

    ctx.fillStyle = '#000'; ctx.font = `bold ${8 * scale}px monospace`; ctx.textAlign = 'center';
    ctx.fillText('PROGRESS', w * progress / 2, h - 2 * scale);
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

  function drawRainmanStar(ctx, row, cx, cy, maxRadius, scale) {
    let visualRadius;
    if (row.logR <= 0) visualRadius = maxRadius * (0.08 + 0.15 * Math.pow(10, row.logR));
    else visualRadius = maxRadius * (0.25 + 0.75 * Math.pow(row.logR / 3, 0.6));
    visualRadius = Math.max(4 * scale, Math.min(maxRadius, visualRadius));

    const color = tempToColor(row.T);
    const glowRadius = visualRadius * 2.6;
    const glowGrad = ctx.createRadialGradient(cx, cy, visualRadius, cx, cy, glowRadius);
    glowGrad.addColorStop(0, color.replace('rgb', 'rgba').replace(')', ', 0.55)'));
    glowGrad.addColorStop(0.5, color.replace('rgb', 'rgba').replace(')', ', 0.15)'));
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = glowGrad;
    ctx.beginPath(); ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, visualRadius, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, visualRadius, 0, Math.PI * 2); ctx.clip();

    const seed = Math.floor(row.Tev * 13) + Math.floor(row.T * 3);
    const rng = n => {
      const v = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };

    for (let i = 0; i < 90; i++) {
      const a = rng(i) * Math.PI * 2;
      const d = Math.sqrt(rng(i + 100)) * visualRadius;
      const nx = cx + Math.cos(a) * d;
      const ny = cy + Math.sin(a) * d;
      const r = (0.05 + rng(i + 200) * 0.12) * visualRadius;
      const alpha = 0.04 + rng(i + 300) * 0.08;
      ctx.fillStyle = rng(i + 400) > 0.5
        ? `rgba(0,0,0,${alpha})`
        : `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(nx, ny, r, r * (0.4 + rng(i + 500) * 0.6), a, 0, Math.PI * 2);
      ctx.fill();
    }

    const limbGrad = ctx.createRadialGradient(cx, cy, visualRadius * 0.6, cx, cy, visualRadius);
    limbGrad.addColorStop(0, 'rgba(0,0,0,0)');
    limbGrad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = limbGrad;
    ctx.beginPath(); ctx.arc(cx, cy, visualRadius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function renderFrame(ctx, W, H, row, currentIndex, contentMode, meta, srcRows) {
    const src = srcRows || window.RISE?.getData() || [];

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
      drawProgressBar(ctx, row, currentIndex, src.length, x, progressY, size, progressH, scale);
      drawDisclaimer(ctx, disclaimer, pad, H - pad, W - pad * 2, scale);
      return;
    }

    if (contentMode === 'info') {
      drawCombinedInfo(ctx, row, extInfo, pad, pad, W - pad * 2, H - pad * 2 - bottomReserve, scale);
      drawProgressBar(ctx, row, currentIndex, src.length, pad, progressY, W - pad * 2, progressH, scale);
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
      const cy = pad + (H - pad * 2) * 0.26;
      const cx = rightX + rightW / 2;
      const maxRadius = Math.min(rightW, H * 0.42) * 0.24;
      drawRainmanStar(ctx, row, cx, cy, maxRadius, scale);
    }

    drawProgressBar(ctx, row, currentIndex, src.length, hrX, progressY, hrSize, progressH, scale);
    drawDisclaimer(ctx, disclaimer, pad, H - pad, W - pad * 2, scale);
  }

  /* ============================================================
     预览
     ============================================================ */
  function updatePreview() {
    const simData = window.RISE?.getData() || [];
    const simMeta = window.RISE?.getMeta() || {};

    // 固定 16:9 内部分辨率（预览分辨率，不影响导出分辨率）
    const targetW = 1280;
    const targetH = 720;

    if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
      previewCanvas.width = targetW;
      previewCanvas.height = targetH;
    }

    if (!simData.length) {
      statusEl.textContent = '没有可用的模拟数据，请先返回模拟器运行一次。';
      statusEl.style.color = 'var(--text-sub)';
      previewCtx.fillStyle = '#000';
      previewCtx.fillRect(0, 0, targetW, targetH);
      previewCtx.fillStyle = '#666';
      previewCtx.font = '16px "Roboto", sans-serif';
      previewCtx.textAlign = 'center';
      previewCtx.fillText('暂无数据', targetW / 2, targetH / 2);
      return;
    }

    const mode = document.querySelector('input[name="contentMode"]:checked').value;
    renderFrame(
      previewCtx,
      targetW,
      targetH,
      simData[simData.length - 1],
      simData.length - 1,
      mode,
      simMeta,
      simData
    );
  }

  /* ============================================================
     按钮绑定
     ============================================================ */
  document.querySelectorAll('input[name="contentMode"]').forEach(r => {
    r.addEventListener('change', updatePreview);
  });

  document.getElementById('btnPreview').onclick = updatePreview;

  document.getElementById('btnFullscreen').onclick = () => {
    if (previewCanvas.requestFullscreen) previewCanvas.requestFullscreen();
    else if (previewCanvas.webkitRequestFullscreen) previewCanvas.webkitRequestFullscreen();
  };

  document.getElementById('btnExportHR').onclick = async () => {
    const simData = window.RISE?.getData() || [];
    if (!simData.length) { statusEl.textContent = '无数据'; statusEl.style.color = 'red'; return; }

    const tmp = document.createElement('canvas');
    const size = 1200;
    tmp.width = size; tmp.height = size;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
    const scale = size / 1280;
    drawRainmanHR(ctx, simData, simData.length - 1, 20, 20, size - 40, size - 40, scale);
    drawDisclaimer(ctx, '本次结果由 Hurley 2000/2100 恒星演化模型拟合。\n结果仅供参考，切勿作为唯一标准。', 24, size - 24, size - 48, scale);

    tmp.toBlob(async blob => {
      if (!blob) { statusEl.textContent = 'PNG 生成失败'; statusEl.style.color = 'red'; return; }
      await saveBlob(blob, `HR_Diagram_${Date.now()}.png`);
      statusEl.textContent = '赫罗图已导出';
      statusEl.style.color = 'var(--primary)';
    }, 'image/png');
  };

  document.getElementById('btnExportTable').onclick = async () => {
    const simData = window.RISE?.getData() || [];
    const simMeta = window.RISE?.getMeta() || {};
    if (!simData.length) { statusEl.textContent = '无数据'; statusEl.style.color = 'red'; return; }

    const is2100 = simMeta.engine === 'Hurley 2100';
    const header = 'Tev(Myr),Type,TypeName,Mt(Msun),Mc(Msun),L(Lsun),R(Rsun),T(K)\n';
    const body = simData.map(r => [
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
    await saveBlob(blob, `RASL_Data_${Date.now()}.csv`);
    statusEl.textContent = '表格已导出';
    statusEl.style.color = 'var(--primary)';
  };

  /* ============================================================
     MP4 导出
     ============================================================ */
  const btnExportVideo = document.getElementById('btnExportVideo');
  let isExporting = false;

  btnExportVideo.onclick = async () => {
    if (isExporting) return;

    const simData = window.RISE?.getData() || [];
    const simMeta = window.RISE?.getMeta() || {};

    if (!simData.length) {
      statusEl.textContent = '无数据'; statusEl.style.color = 'red';
      return;
    }
    if (typeof VideoEncoder === 'undefined' || typeof Mp4Muxer === 'undefined') {
      statusEl.textContent = '当前 WebView 不支持 WebCodecs 或 mp4-muxer 未加载';
      statusEl.style.color = 'red';
      return;
    }

    const contentMode = document.querySelector('input[name="contentMode"]:checked').value;
    const [videoW, videoH] = document.getElementById('res').value.split('x').map(Number);
    const bitrate = parseInt(document.getElementById('bitrate').value);
    const mode = document.getElementById('mode').value;
    const isRealtime = mode === 'realtime';
    const durationSec = Math.max(5, Math.min(60, parseFloat(document.getElementById('duration').value) || 15));
    const fps = 30;
    const totalFrames = Math.max(2, Math.round(durationSec * fps));
    const skipMS = document.getElementById('skipMS').checked;

    let activeRows = simData;
    if (skipMS) {
      const firstNonMS = simData.findIndex(r => r.type > 1);
      if (firstNonMS > 0) {
        const startIndex = Math.max(0, firstNonMS - Math.floor(simData.length * 0.15));
        activeRows = simData.slice(startIndex);
      }
    }

    isExporting = true;
    btnExportVideo.disabled = true;
    exportResult.classList.remove('visible');
    exportProgress.classList.add('visible');
    exportProgressFill.style.width = '0%';
    statusEl.textContent = '编码中... 0%';
    statusEl.style.color = 'var(--primary)';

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
      statusEl.textContent = '编码器检测失败: ' + e.message;
      statusEl.style.color = 'red';
      isExporting = false;
      btnExportVideo.disabled = false;
      exportProgress.classList.remove('visible');
      return;
    }

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: e => {
        console.error(e);
        statusEl.textContent = '编码错误: ' + e.message;
        statusEl.style.color = 'red';
      }
    });
    encoder.configure({
      codec: configCodec, width: videoW, height: videoH,
      bitrate, framerate: fps, latencyMode: 'realtime'
    });

    const startTev = activeRows[0].Tev;
    const endTev = activeRows[activeRows.length - 1].Tev;
    const spanTev = Math.max(1e-12, endTev - startTev);
    const frameDurUs = Math.round(1_000_000 / fps);

    try {
      for (let i = 0; i < totalFrames; i++) {
        const progress = totalFrames > 1 ? i / (totalFrames - 1) : 0;
        let index;
        if (isRealtime) {
          const targetTev = startTev + progress * spanTev;
          index = activeRows.findIndex(r => r.Tev >= targetTev);
          if (index < 0) index = activeRows.length - 1;
        } else {
          index = Math.floor(progress * (activeRows.length - 1));
        }

        const row = activeRows[index];
        renderFrame(offCtx, videoW, videoH, row, index, contentMode, simMeta, activeRows);

        const timestampUs = Math.round(i * frameDurUs);
        const frame = new VideoFrame(off, {
          timestamp: timestampUs,
          duration: frameDurUs
        });
        encoder.encode(frame, { keyFrame: i % fps === 0 });
        frame.close();

        if (encoder.encodeQueueSize > 80) {
          await new Promise(r => setTimeout(r, 2));
        }

        if (i % 3 === 0 || i === totalFrames - 1) {
          const pct = totalFrames > 1 ? (i / (totalFrames - 1)) * 100 : 100;
          statusEl.textContent = `编码中... ${pct.toFixed(0)}%`;
          exportProgressFill.style.width = pct.toFixed(1) + '%';
          await new Promise(r => setTimeout(r, 0));
        }
      }

      await encoder.flush();
      encoder.close();
      muxer.finalize();

      const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
      const filename = `RISE_Export_${Date.now()}.mp4`;
      await saveBlob(blob, filename);

      if (exportDownloadLink.dataset.oldUrl) {
        URL.revokeObjectURL(exportDownloadLink.dataset.oldUrl);
      }
      const url = URL.createObjectURL(blob);
      exportDownloadLink.href = url;
      exportDownloadLink.dataset.oldUrl = url;
      exportDownloadLink.download = filename;
      exportDownloadLink.textContent = `下载 MP4 (${(blob.size / 1024 / 1024).toFixed(2)} MB)`;

      exportResultMeta.textContent =
        `${videoW}×${videoH} · ${fps} fps · ${durationSec}s · ${isRealtime ? '真实时间轴' : '均匀帧采样'} · ${configCodec}`;
      exportResult.classList.add('visible');

      statusEl.textContent = `导出完成 · ${durationSec}s 成片`;
      statusEl.style.color = 'var(--primary)';
      exportProgressFill.style.width = '100%';
    } catch (err) {
      statusEl.textContent = '导出失败: ' + err.message;
      statusEl.style.color = 'red';
    } finally {
      isExporting = false;
      btnExportVideo.disabled = false;
    }
  };

  /* ============================================================
     对外接口
     ============================================================ */
  window.RISE_EXPORT = {
    onShow: () => updatePreview(),
    refresh: () => updatePreview()
  };

  window.addEventListener('load', () => {
    if (document.getElementById('exp')?.classList.contains('active')) {
      updatePreview();
    }
  });

})();