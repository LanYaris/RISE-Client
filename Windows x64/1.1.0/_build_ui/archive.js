(function () {
  'use strict';

  const container = document.getElementById('archiveContent');
  if (!container) return;

  /* ============================================================
     模块一：萌新入门——恒星演化基础
     ============================================================ */
  const guideBeginner = [
    {
      id: 'what-is-hr',
      title: '1. 什么是赫罗图（H-R Diagram）',
      body: `
        <p>赫罗图是恒星天文学最核心的“地图”。它把恒星的<strong>表面温度</strong>（或光谱型）作为横轴、<strong>光度</strong>（或绝对星等）作为纵轴，把每一颗恒星画成一个点。</p>
        <p>本工具中横轴用 <code>log T (K)</code>，注意<strong>温度向左增大</strong>（高温蓝星在左，低温红星在右）；纵轴用 <code>log L (L☉)</code>，以太阳光度为 1。</p>
        <ul class="guide-list">
          <li><strong>主序带</strong>：从左上方（高温高光度）斜向右下方（低温低光度），绝大多数恒星一生的大部分时间都在这里。</li>
          <li><strong>巨星支 / 红巨星</strong>：右上方，温度低但光度很高——因为半径巨大。</li>
          <li><strong>白矮星区</strong>：左下方，温度高但光度很低——因为半径很小。</li>
        </ul>
        <p class="guide-tip">💡 在模拟页运行一次后，左侧图表就是这张图。轨迹上的颜色对应黑体辐射色温。</p>
      `
    },
    {
      id: 'mass-life',
      title: '2. 质量决定一切：恒星的一生',
      body: `
        <p>恒星的初始质量（ZAMS 质量）几乎决定了它的全部命运：寿命、光度、最终产物。</p>
        <table class="guide-table">
          <thead>
            <tr><th>初始质量 (M☉)</th><th>寿命量级</th><th>最终结局</th></tr>
          </thead>
          <tbody>
            <tr><td>&lt; 0.08</td><td>—</td><td>褐矮星（未点燃氢聚变）</td></tr>
            <tr><td>0.08 – 0.5</td><td>&gt; 1000 亿年</td><td>氦白矮星</td></tr>
            <tr><td>0.5 – 8</td><td>百亿 – 千亿年</td><td>碳氧白矮星</td></tr>
            <tr><td>8 – 25</td><td>千万 – 亿年</td><td>中子星（超新星爆发）</td></tr>
            <tr><td>&gt; 25</td><td>百万 – 千万年</td><td>黑洞</td></tr>
          </tbody>
        </table>
        <p class="guide-tip">💡 质量越大，引力越强，核心温度压力越高，核聚变越猛烈——所以越亮、寿命反而越短。</p>
      `
    },
    {
      id: 'params',
      title: '3. 参数怎么填？',
      body: `
        <ul class="guide-list">
          <li><strong>初始质量 (M☉)</strong>：太阳填 1.00；想试红巨星可以填 1.5–3；想试中子星/黑洞填 10–25。</li>
          <li><strong>金属丰度 Z</strong>：太阳约 0.02；贫金属星系可试 0.001。Z 越低，恒星演化轨迹越偏向“蓝回环”。</li>
          <li><strong>最大演化时间 (Myr)</strong>：百万年为单位。太阳寿命约 10000 Myr，默认 15000 足够；大质量恒星 10–50 即可。</li>
          <li><strong>时间步长 P1 / P2 / P3</strong>：越小越精细但越慢。默认 0.05 / 0.01 / 0.02 适合大多数情况。</li>
          <li><strong>Reimers Neta</strong>：质量损失效率，默认 0.5。调大能让巨星更快丢质量。</li>
        </ul>
        <p class="guide-tip">💡 第一次用：保持默认参数直接点「开始模拟计算」，看太阳走完一生到白矮星。</p>
      `
    },
    {
      id: 'how-to-read',
      title: '4. 如何读模拟结果',
      body: `
        <ul class="guide-list">
          <li><strong>赫罗图轨迹</strong>：从左上到右下的长线是主序；之后向右上方拐去是巨星分支；再向左下方收尾是白矮星冷却。</li>
          <li><strong>数据表</strong>：按时间升序排列，第 1 行是 0 Myr（零龄主序），最后一行是模拟终点。可滚动查看全部行。</li>
          <li><strong>光度 L</strong>：1 L☉ = 太阳光度；<strong>半径 R</strong>：1 R☉ = 太阳半径；<strong>温度 T</strong>：开尔文。</li>
          <li><strong>视频导出</strong>：到「视频导出」页，可选仅赫罗图 / 仅信息栏 / 组合 / 全要素，按真实演化时间轴生成 MP4。</li>
        </ul>
      `
    }
  ];

  /* ============================================================
     模块二：进阶恒星演化
     ============================================================ */
  const guideAdvanced = [
    {
      id: 'main-sequence',
      title: '1. 主序阶段：核心氢燃烧',
      body: `
        <p>主序星处于流体静力学平衡：引力向内、辐射压与气体压向外。核心通过质子-质子链（pp 链）或碳氮氧循环（CNO 循环）将氢聚变为氦。</p>
        <ul class="guide-list">
          <li><strong>低质量星（&lt; 1.3 M☉）</strong>：以 pp 链为主，光度低、寿命长。</li>
          <li><strong>中高质量星（&gt; 1.3 M☉）</strong>：以 CNO 循环为主，温度敏感度极高，光度 ∝ M³~M⁴。</li>
          <li><strong>主序钩（MS Hook）</strong>：大质量恒星在核心氢耗尽前夕，核心收缩、外层略微膨胀，在赫罗图上形成一个钩状转折（type 12）。</li>
        </ul>
        <p class="guide-tip">💡 主序带并非一条直线：低质量端偏红暗，高质量端偏蓝亮，中间有轻微弯曲。</p>
      `
    },
    {
      id: 'red-giant',
      title: '2. 离开主序：亚巨星与红巨星分支',
      body: `
        <p>核心氢耗尽后，核心收缩升温，外层包层膨胀冷却——恒星向右上方移动，进入<strong>亚巨星（21）</strong>与<strong>赫氏间隙（22）</strong>，随后登上<strong>第一巨星分支（30）</strong>。</p>
        <ul class="guide-list">
          <li><strong>氢壳层燃烧</strong>：核心外围形成氢燃烧壳层，继续提供能量。</li>
          <li><strong>氦闪</strong>：低质量星（&lt; 2.3 M☉）核心氦在简并状态下突然点燃，产生短暂剧烈能量释放；本模型对其做了平滑近似。</li>
          <li><strong>红团簇 / 核心氦燃烧（41/42）</strong>：氦聚变为碳氧，恒星在赫罗图上短暂回到较蓝、较稳定的位置。</li>
        </ul>
      `
    },
    {
      id: 'agb-wd',
      title: '3. AGB、行星状星云与白矮星',
      body: `
        <p>核心氦耗尽后进入<strong>渐近巨星分支（AGB，51/52）</strong>：碳氧核心收缩，氦壳层与氢壳层交替燃烧，外层包层被强烈星风吹散。</p>
        <ul class="guide-list">
          <li><strong>热脉冲 AGB（52）</strong>：壳层燃烧不稳定，产生周期性热脉冲，质量损失率剧增。</li>
          <li><strong>后 AGB（91）与行星状星云（92）</strong>：包层抛射形成星云，核心裸露并升温。</li>
          <li><strong>白矮星（101–103）</strong>：剩余碳氧/氧氖核心，靠电子简并压支撑，逐渐冷却变暗，沿赫罗图左下方滑落。</li>
        </ul>
        <p class="guide-tip">💡 太阳的最终结局是碳氧白矮星，质量约 0.5–0.6 M☉，半径接近地球。</p>
      `
    },
    {
      id: 'massive-end',
      title: '4. 大质量恒星：超巨星、超新星与致密残骸',
      body: `
        <p>初始质量 &gt; 8 M☉ 的恒星演化极快，经历多层壳层燃烧（氢、氦、碳、氖、氧、硅），最终形成铁核。</p>
        <ul class="guide-list">
          <li><strong>红超巨星（44）</strong>：半径可达数百至上千 R☉，光度 10⁴–10⁶ L☉。</li>
          <li><strong>核坍缩超新星（93）</strong>：铁核无法通过聚变产能，坍缩后反弹，抛射外层。</li>
          <li><strong>中子星（104）</strong>：质量约 1.4–2.1 M☉，半径 ~10 km，靠中子简并压支撑。</li>
          <li><strong>黑洞（105）</strong>：残骸质量超过 TOV 极限（约 2–3 M☉），无稳定支撑。</li>
        </ul>
      `
    },
    {
      id: 'metallicity',
      title: '5. 金属丰度 Z 的影响',
      body: `
        <p>金属丰度 Z 指比氦重的元素质量占比。它通过<strong>不透明度</strong>和<strong>质量损失率</strong>深刻影响演化轨迹：</p>
        <ul class="guide-list">
          <li><strong>高 Z（如 0.02）</strong>：包层不透明度高，恒星更红、更膨胀，星风质量损失更强。</li>
          <li><strong>低 Z（如 0.001）</strong>：不透明度低，恒星更蓝更热；大质量星更容易保留质量，演化出蓝回环（43）甚至 WR 阶段（63）。</li>
          <li><strong>质量损失 Reimers Neta</strong>：经验公式 \`Ṁ = η · (L R / M) · 4×10⁻¹³ M☉/yr\`，η 越大，巨星越快剥离包层。</li>
        </ul>
        <p class="guide-tip">💡 试着把 Z 从 0.02 改成 0.001，同质量恒星的轨迹会明显左移、出现更多蓝回环。</p>
      `
    },
    {
      id: 'numerics',
      title: '6. 数值方法与模型局限',
      body: `
        <p>本引擎基于 Hurley et al. (2000 / 2100) 的<strong>快速解析拟合</strong>，不是逐时步求解恒星结构方程。</p>
        <ul class="guide-list">
          <li><strong>优点</strong>：毫秒级算出整条演化轨迹，适合交互演示与参数扫描。</li>
          <li><strong>局限</strong>：不解析对流超射、磁场、自转混合、双星相互作用；热脉冲、氦闪等细节被参数化处理。</li>
          <li><strong>步长 P1/P2/P3</strong>：控制不同演化阶段的时间采样密度；步长过大会跳过蓝回环等快速阶段。</li>
          <li><strong>科研用途</strong>：请使用 MESA、GARSTEC、BSE 等完整演化/双星程序。</li>
        </ul>
      `
    }
  ];

  /* ============================================================
     模块三：恒星演化阶段说明
     ============================================================ */
  const guideStages = [
    {
      id: 'stage-ms',
      title: '主序与主序后期（11 / 12 / 21 / 22）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>物理特征</th><th>赫罗图位置</th></tr></thead>
          <tbody>
            <tr><td>11</td><td>主序星</td><td>核心氢聚变，流体静力学平衡</td><td>左上到右下主序带</td></tr>
            <tr><td>12</td><td>主序钩</td><td>大质量星核心氢耗尽前的钩状转折</td><td>主序上端短暂右拐</td></tr>
            <tr><td>21</td><td>亚巨星</td><td>氢壳层燃烧开始，核心收缩</td><td>主序右侧、巨星支下方</td></tr>
            <tr><td>22</td><td>赫氏间隙</td><td>包层快速膨胀冷却的过渡阶段</td><td>向右上方快速穿越</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'stage-giant',
      title: '巨星分支与核心氦燃烧（30 / 41 / 42 / 43 / 44）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>物理特征</th><th>备注</th></tr></thead>
          <tbody>
            <tr><td>30</td><td>第一巨星分支</td><td>氢壳层燃烧，包层大幅膨胀</td><td>低质量星氦闪前阶段</td></tr>
            <tr><td>41</td><td>核心氦燃烧（红）</td><td>核心氦聚变为碳氧</td><td>红团簇</td></tr>
            <tr><td>42</td><td>次红团簇</td><td>氦燃烧中后期</td><td>中等质量星常见</td></tr>
            <tr><td>43</td><td>蓝回环</td><td>包层收缩、表面升温</td><td>低 Z 或中等质量星明显</td></tr>
            <tr><td>44</td><td>红超巨星</td><td>大质量星晚期，半径极大</td><td>光度可达 10⁵–10⁶ L☉</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'stage-agb',
      title: 'AGB 与后 AGB（51 / 52 / 91 / 92 / 93）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>物理特征</th><th>备注</th></tr></thead>
          <tbody>
            <tr><td>51</td><td>早期 AGB</td><td>氦壳层燃烧，包层开始流失</td><td>光度缓升</td></tr>
            <tr><td>52</td><td>热脉冲 AGB</td><td>壳层交替燃烧，热脉冲与强星风</td><td>质量损失率峰值</td></tr>
            <tr><td>91</td><td>后 AGB</td><td>包层几乎剥离，核心升温</td><td>向蓝端快速移动</td></tr>
            <tr><td>92</td><td>行星状星云</td><td>抛射包层被电离发光</td><td>短暂阶段</td></tr>
            <tr><td>93</td><td>超新星遗迹</td><td>大质量星核坍缩爆发后遗迹</td><td>与致密残骸形成相关</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'stage-remnant',
      title: '致密残骸与特殊阶段（61–63 / 101–105）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>物理特征</th><th>支撑机制</th></tr></thead>
          <tbody>
            <tr><td>61</td><td>裸氦主序</td><td>氦星核心氦燃烧</td><td>热压</td></tr>
            <tr><td>62</td><td>裸氦赫氏间隙</td><td>氦星离开主序过渡</td><td>—</td></tr>
            <tr><td>63</td><td>裸氦巨星 / WR</td><td>强星风、宽发射线</td><td>辐射压主导</td></tr>
            <tr><td>101</td><td>氦白矮星</td><td>低质量残骸，主要成分为氦</td><td>电子简并压</td></tr>
            <tr><td>102</td><td>碳氧白矮星</td><td>太阳质量恒星典型结局</td><td>电子简并压</td></tr>
            <tr><td>103</td><td>氧氖白矮星</td><td>较高残骸质量</td><td>电子简并压</td></tr>
            <tr><td>104</td><td>中子星</td><td>半径 ~10 km，极高密度</td><td>中子简并压</td></tr>
            <tr><td>105</td><td>黑洞</td><td>超过 TOV 极限，无稳定支撑</td><td>时空曲率</td></tr>
          </tbody>
        </table>
        <p class="guide-tip">💡 表格中的「类型」列即上述编号；在导出视频时，信息栏会同时显示中文与英文阶段名。</p>
      `
    }
  ];

  /* ============================================================
     已保存档案（占位）
     ============================================================ */
  const savedItems = [
    { icon: '⭐', title: '1.0 M☉ · Z=0.02', desc: '太阳质量恒星 · 演化至白矮星', tag: '示例' },
    { icon: '🌟', title: '5.0 M☉ · Z=0.02', desc: '中质量恒星 · 演化至中子星', tag: '示例' },
    { icon: '✨', title: '25.0 M☉ · Z=0.001', desc: '大质量低金属丰度 · 演化至黑洞', tag: '示例' }
  ];

  function renderAccordion(id, title, subtitle, sections, defaultOpenIdx = -1) {
    return `
      <div class="archive-block">
        <div class="archive-block-title">
          <span>${title}</span>
          <small>${subtitle}</small>
        </div>
        <div class="guide-accordion" id="${id}">
          ${sections.map((sec, idx) => `
            <div class="guide-item ${idx === defaultOpenIdx ? 'open' : ''}" data-guide="${sec.id}">
              <button class="guide-header" type="button">
                <span class="guide-title">${sec.title}</span>
                <span class="guide-arrow">▾</span>
              </button>
              <div class="guide-body">${sec.body}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderSaved() {
    return `
      <div class="archive-block">
        <div class="archive-block-title">
          <span>已保存档案</span>
          <small>占位 · 后续接本地存储</small>
        </div>
        <div class="archive-list">
          ${savedItems.map(it => `
            <div class="archive-item">
              <div class="archive-icon">${it.icon}</div>
              <div class="archive-info">
                <strong>${it.title}</strong>
                <small>${it.desc}</small>
              </div>
              <div class="archive-tag">${it.tag}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function render() {
    container.innerHTML =
      renderAccordion('guideBeginner', '萌新入门 · 恒星演化基础', `${guideBeginner.length} 节`, guideBeginner, 0) +
      `<div class="guide-actions" style="margin:0 0 16px 0;max-width:860px;">
         <button class="btn-primary btn-ripple" id="guideGoSim">前往模拟页试一下</button>
       </div>` +
      renderAccordion('guideAdvanced', '进阶恒星演化', `${guideAdvanced.length} 节`, guideAdvanced, -1) +
      renderAccordion('guideStages', '恒星演化阶段说明', `${guideStages.length} 节`, guideStages, -1) +
      renderSaved();

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('.guide-header').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.guide-item');
        if (item) item.classList.toggle('open');
      });
    });

    const goSim = document.getElementById('guideGoSim');
    if (goSim) {
      goSim.addEventListener('click', () => {
        if (window.RISE_LAYOUT?.switchPage) window.RISE_LAYOUT.switchPage('sim');
      });
    }
  }

  render();

  window.RISE_ARCHIVE = { render };
})();