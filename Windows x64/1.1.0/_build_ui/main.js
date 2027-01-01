(function () {
  'use strict';

  let mod = null;
  let simData = [];
  const simMeta = {
    mass: 1.0, z: 0.02,
    pts1: 0.05, pts2: 0.01, pts3: 0.02,
    engine: 'Hurley 2000'
  };

  const runBtn = document.getElementById('runBtn');
  const statusText = document.getElementById('statusText');

  /* ============================================================
     对外接口（供 layout / export 使用）
     ============================================================ */
  window.RISE = {
    getData: () => simData,
    getMeta: () => simMeta,
    redrawChart
  };

  /* ============================================================
     引擎初始化
     ============================================================ */
  window.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!window.RISE_WASI || !window.RISE_WASM_B64) throw new Error('核心模块缺失');
      mod = await window.RISE_WASI.loadRiseModule();

      const loader = document.getElementById('loader');
      loader.style.opacity = '0';
      setTimeout(() => loader.style.display = 'none', 350);

      runBtn.disabled = false;
      statusText.textContent = '引擎已就绪';
      statusText.style.color = 'var(--primary)';
    } catch (e) {
      document.getElementById('loader').innerHTML =
        `<div style="color:red;font-size:13px;">加载失败: ${e.message}</div>`;
      statusText.textContent = '加载失败';
      statusText.style.color = 'red';
    }
  });

  /* ============================================================
     运行模拟
     ============================================================ */
  runBtn.onclick = async () => {
    if (!mod) return;
    runBtn.disabled = true;
    statusText.textContent = '正在计算...';
    statusText.style.color = 'var(--primary)';

    const mVal = document.getElementById('m').value;
    const zVal = document.getElementById('z').value;
    const tVal = document.getElementById('t').value;
    const p1Val = document.getElementById('p1').value;
    const p2Val = document.getElementById('p2').value;
    const p3Val = document.getElementById('p3').value;

    simMeta.mass = parseFloat(mVal) || 1.0;
    simMeta.z = parseFloat(zVal) || 0.02;
    simMeta.pts1 = p1Val;
    simMeta.pts2 = p2Val;
    simMeta.pts3 = p3Val;

    const input = [
      `${mVal} ${zVal} ${tVal}`,
      `${document.getElementById('neta').value} 0 1 190`,
      `0 0 0 1 1.8`,
      `${p1Val} ${p2Val} ${p3Val}`
    ].join('\n') + '\n';

    try {
      const res = await window.RISE_WASI.runRiseWasi(mod, input);
      if (res.exitCode !== 0) throw new Error(res.stderr || '未知错误');
      processResult(res.stdout);
      statusText.textContent = '计算完成';
      statusText.style.color = 'var(--primary)';
      if (window.RISE_EXPORT?.refresh) window.RISE_EXPORT.refresh();
    } catch (err) {
      statusText.textContent = '错误: ' + err.message;
      statusText.style.color = 'red';
    } finally {
      runBtn.disabled = false;
    }
  };

  function processResult(raw) {
    simData.length = 0;
    const lines = raw.split(/\r?\n/);

    lines.forEach(line => {
      const p = line.trim().split(/\s+/);
      if (p.length < 11 || isNaN(p[0])) return;
      const tev = parseFloat(p[0]);
      if (tev < 0) return;

      const logL = parseFloat(p[4]);
      const logT = parseFloat(p[6]);
      if (isNaN(logL) || isNaN(logT)) return;

      simData.push({
        age: tev, Tev: tev,
        type: parseInt(p[1]),
        mass: parseFloat(p[3]), totalMass: parseFloat(p[3]),
        coreMass: parseFloat(p[2]),
        lum: Math.pow(10, logL), L: Math.pow(10, logL),
        rad: Math.pow(10, parseFloat(p[5])), R: Math.pow(10, parseFloat(p[5])),
        logR: parseFloat(p[5]),
        temp: Math.pow(10, logT), T: Math.pow(10, logT),
        logL, logT
      });
    });

    simData.sort((a, b) => a.age - b.age);
    updateTable();
    drawChart();
  }

  /* ============================================================
     表格（全量 + 时间升序）
     ============================================================ */
  function updateTable() {
    const tbody = document.getElementById('dataTableBody');
    document.getElementById('dataCount').textContent = `共 ${simData.length} 行`;

    if (simData.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#999;">无有效数据</td></tr>';
      return;
    }

    tbody.innerHTML = simData.map((d, i) => `
      <tr>
        <td class="col-index">${i + 1}</td>
        <td>${d.age.toFixed(3)}</td>
        <td>${d.type}</td>
        <td>${d.mass.toFixed(4)}</td>
        <td>${d.coreMass.toFixed(4)}</td>
        <td>${d.lum.toExponential(2)}</td>
        <td>${d.rad.toFixed(3)}</td>
        <td>${Math.round(d.temp)}</td>
      </tr>
    `).join('');

    document.getElementById('tableBody').scrollTop = 0;
  }

  /* ============================================================
     主画布赫罗图（动态坐标轴）
     ============================================================ */
  function computeAxisBounds(data) {
    if (!data || data.length < 2) return null;

    let minT = Infinity, maxT = -Infinity;
    let minL = Infinity, maxL = -Infinity;

    data.forEach(d => {
      if (d.logT < minT) minT = d.logT;
      if (d.logT > maxT) maxT = d.logT;
      if (d.logL < minL) minL = d.logL;
      if (d.logL > maxL) maxL = d.logL;
    });

    const tSpan = Math.max(maxT - minT, 0.1);
    const lSpan = Math.max(maxL - minL, 0.1);
    minT -= tSpan * 0.05; maxT += tSpan * 0.05;
    minL -= lSpan * 0.05; maxL += lSpan * 0.05;

    const niceStep = (span) => {
      const raw = span / 5;
      const pow = Math.pow(10, Math.floor(Math.log10(raw)));
      const norm = raw / pow;
      let step;
      if (norm <= 1) step = 1;
      else if (norm <= 2) step = 2;
      else if (norm <= 5) step = 5;
      else step = 10;
      return step * pow;
    };

    const tStep = niceStep(maxT - minT);
    const lStep = niceStep(maxL - minL);

    minT = Math.floor(minT / tStep) * tStep;
    maxT = Math.ceil(maxT / tStep) * tStep;
    minL = Math.floor(minL / lStep) * lStep;
    maxL = Math.ceil(maxL / lStep) * lStep;

    if (maxT - minT < tStep) maxT = minT + tStep;
    if (maxL - minL < lStep) maxL = minL + lStep;

    return { minT, maxT, minL, maxL, tStep, lStep };
  }

  function renderHR(ctx, W, H, data, progress) {
    const pad = { t: 22, r: 22, b: 34, l: 52 };
    ctx.clearRect(0, 0, W, H);

    const bounds = computeAxisBounds(data);
    if (!bounds) {
      ctx.fillStyle = '#9e9e9e';
      ctx.font = '13px "Roboto","SimHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无演化数据', W / 2, H / 2);
      return;
    }

    const { minT, maxT, minL, maxL, tStep, lStep } = bounds;
    const mapX = (v) => pad.l + ((maxT - v) / (maxT - minT)) * (W - pad.l - pad.r);
    const mapY = (v) => H - pad.b - ((v - minL) / (maxL - minL)) * (H - pad.t - pad.b);

    ctx.strokeStyle = '#ececec';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = minT; v <= maxT + 1e-9; v += tStep) {
      const x = mapX(v);
      ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b);
    }
    for (let v = minL; v <= maxL + 1e-9; v += lStep) {
      const y = mapY(v);
      ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#757575';
    ctx.font = '11px "Roboto","SimHei",sans-serif';
    ctx.textAlign = 'center';
    for (let v = minT; v <= maxT + 1e-9; v += tStep) {
      ctx.fillText(v.toFixed(1), mapX(v), H - pad.b + 14);
    }
    ctx.textAlign = 'right';
    for (let v = minL; v <= maxL + 1e-9; v += lStep) {
      ctx.fillText(v.toFixed(1), pad.l - 6, mapY(v) + 3);
    }

    const total = data.length;
    const upto = Math.max(2, Math.floor(total * Math.min(1, Math.max(0, progress))));
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#1677ff';

    ctx.beginPath();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let i = 0; i < upto; i++) {
      const d = data[i];
      if (i === 0) ctx.moveTo(mapX(d.logT), mapY(d.logL));
      else ctx.lineTo(mapX(d.logT), mapY(d.logL));
    }
    ctx.stroke();

    if (upto >= 1) {
      const cur = data[upto - 1];
      ctx.beginPath();
      ctx.arc(mapX(cur.logT), mapY(cur.logL), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = '#757575';
    ctx.textAlign = 'center';
    ctx.font = '11px "Roboto","SimHei",sans-serif';
    ctx.fillText('Log Temperature (K)', W / 2, H - 4);
    ctx.save();
    ctx.translate(14, H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Log Luminosity (L☉)', 0, 0);
    ctx.restore();
  }

  function drawChart() {
    const cvs = document.getElementById('hrChart');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    const rect = cvs.parentElement.getBoundingClientRect();

    const dpr = window.devicePixelRatio || 1;
    cvs.width = Math.max(1, Math.round(rect.width * dpr));
    cvs.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (simData.length < 2) {
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.fillStyle = '#9e9e9e';
      ctx.font = '13px "Roboto","SimHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('运行模拟后显示赫罗图', rect.width / 2, rect.height / 2);
      return;
    }

    renderHR(ctx, rect.width, rect.height, simData, 1);
  }

  function redrawChart() {
    drawChart();
  }

  window.addEventListener('resize', () => {
    if (document.getElementById('sim')?.classList.contains('active')) {
      drawChart();
    }
  });

})();