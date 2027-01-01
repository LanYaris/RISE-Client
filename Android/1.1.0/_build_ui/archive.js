(function () {
  'use strict';

  const container = document.getElementById('archiveContent');
  if (!container) return;

  /* ============================================================
     模块一：萌新入门 —— 恒星演化基础
     ============================================================ */
  const guideBeginner = [
    {
      id: 'what-is-hr',
      title: '1. 赫罗图：恒星演化的相空间',
      body: `
        <p>赫罗图把恒星的<strong>有效温度</strong>（或光谱型）与<strong>光度</strong>画在二维平面上。本工具采用天文学惯例：<strong>横轴为反向对数温度 <code>log₁₀(T/K)</code></strong>（左热右冷），纵轴为<strong>对数光度 <code>log₁₀(L/L☉)</code></strong>。</p>
        <p>恒星不是孤立点，而是沿轨迹演化。轨迹上的每一步由流体静力学平衡、产能率与能量传输方式共同决定。</p>
        <ul class="guide-list">
          <li><strong>主序带</strong>：核心氢燃烧阶段。质量-光度关系近似 <code>L ∝ M³~M⁴</code>，半径近似 <code>R ∝ M^0.6~0.8</code>。</li>
          <li><strong>巨星分支</strong>：氢壳层燃烧，核心氦简并或正在氦燃烧；外包层极度膨胀，表面温度低但光度高。</li>
          <li><strong>白矮星冷却轨</strong>：电子简并核心，半径约 0.01 R☉ 量级，随冷却沿左下方变暗。</li>
          <li><strong>蓝回环</strong>：中高质量恒星氦燃烧期间外包层收缩再膨胀形成的回折。</li>
        </ul>
        <p class="guide-tip">💡 记住口诀：<strong>主序看质量，巨星看壳层，残骸看简并压</strong>。</p>
      `
    },
    {
      id: 'physical-quantities',
      title: '2. 表格里的物理量都是什么',
      body: `
        <table class="guide-table">
          <thead><tr><th>字段</th><th>单位</th><th>物理含义</th></tr></thead>
          <tbody>
            <tr><td>Tev</td><td>Myr</td><td>自零龄主序起的演化时间，百万年</td></tr>
            <tr><td>type</td><td>—</td><td>演化阶段编号（见「阶段说明」表）</td></tr>
            <tr><td>Mt / totalMass</td><td>M☉</td><td>当前总质量（含包层与星风损失后的即时值）</td></tr>
            <tr><td>Mc / coreMass</td><td>M☉</td><td>核心质量（简并核或燃烧核心边界内质量）</td></tr>
            <tr><td>L</td><td>L☉</td><td>总光度，1 L☉ ≈ 3.828×10²⁶ W</td></tr>
            <tr><td>R</td><td>R☉</td><td>恒星半径，1 R☉ ≈ 6.957×10⁸ m</td></tr>
            <tr><td>T</td><td>K</td><td>有效温度，由斯特藩-玻尔兹曼定律 <code>L = 4πR²σT⁴</code> 与半径、光度自洽</td></tr>
            <tr><td>logT / logL</td><td>dex</td><td>以 10 为底的对数，用于赫罗图定位</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'mass-fate',
      title: '3. 初始质量决定终局',
      body: `
        <table class="guide-table">
          <thead><tr><th>ZAMS 质量 (M☉)</th><th>主序寿命量级</th><th>关键物理过程</th><th>终局</th></tr></thead>
          <tbody>
            <tr><td>&lt; 0.08</td><td>—</td><td>核心温度不足以点燃氢聚变</td><td>褐矮星</td></tr>
            <tr><td>0.08 – 0.5</td><td>&gt; 1000 亿年</td><td>完全对流，氦在简并核中积累</td><td>氦白矮星</td></tr>
            <tr><td>0.5 – 8</td><td>百亿 – 千亿年</td><td>红巨星支 + 氦闪 + AGB 热脉冲</td><td>碳氧白矮星（≤1.4 M☉）</td></tr>
            <tr><td>8 – 25</td><td>千万 – 亿年</td><td>多层壳层燃烧，铁核坍缩</td><td>中子星（1.4–2.1 M☉）</td></tr>
            <tr><td>&gt; 25</td><td>百万 – 千万年</td><td>强星风剥离包层，核坍缩/直接坍缩</td><td>黑洞</td></tr>
          </tbody>
        </table>
        <p class="guide-tip">💡 寿命粗略关系：<code>t_MS ≈ 10¹⁰ yr · (M/M☉)^(-2.5)</code>。质量翻 10 倍，寿命缩短约 300 倍。</p>
      `
    },
    {
      id: 'how-read-result',
      title: '4. 如何读本工具的输出',
      body: `
        <ul class="guide-list">
          <li><strong>赫罗图轨迹</strong>：灰线是完整演化路径，彩色部分是当前已播放进度，圆点为当前状态。</li>
          <li><strong>信息栏</strong>：阶段中英文、时间、T/L/R、总质量/核质量、ZAMS 质量、金属丰度 Z、演化总时长、质量损失率、步长参数。</li>
          <li><strong>质量比条</strong>：<code>Mc/Mt</code> 直观显示核心占比，AGB/超巨星阶段包层流失时会明显变化。</li>
          <li><strong>恒星渲染</strong>：颜色由有效温度黑体辐射色决定，明暗纹理仅作表面对流示意，不改变色温。</li>
        </ul>
      `
    }
  ];

  /* ============================================================
     模块二：进阶恒星演化（硬核）
     ============================================================ */
  const guideAdvanced = [
    {
      id: 'nuclear-chains',
      title: '1. 产能机制：pp 链与 CNO 循环',
      body: `
        <p>主序阶段核心氢聚变有两条主路径，分界大约在 <code>1.3 M☉</code> 附近：</p>
        <ul class="guide-list">
          <li><strong>质子-质子链（pp 链）</strong>：<code>4¹H → ⁴He + 2e⁺ + 2ν + 26.73 MeV</code>。温度敏感度较低（<code>ε ∝ T⁴</code>），主导低质量恒星，核心温度约 1.5×10⁷ K。</li>
          <li><strong>CNO 循环</strong>：以 ¹²C 为催化剂的四步循环，温度敏感度极高（<code>ε ∝ T¹⁶~T²⁰</code>），主导中高质量恒星核心，形成对流核心。</li>
          <li><strong>氦燃烧</strong>：三阿尔法过程 <code>3⁴He → ¹²C + 7.275 MeV</code>，温度约 10⁸ K；后续 <code>¹²C + ⁴He → ¹⁶O</code>。</li>
          <li><strong>高级燃烧</strong>：大质量星依次经历碳、氖、氧、硅燃烧，直至铁峰核，无法再通过聚变放能。</li>
        </ul>
      `
    },
    {
      id: 'degeneracy',
      title: '2. 简并压、氦闪与热脉冲',
      body: `
        <p>当电子数密度极高、费米能远超热能时，电子气体进入<strong>简并态</strong>，压强几乎不依赖温度。这是低质量恒星晚期结构的核心：</p>
        <ul class="guide-list">
          <li><strong>氦闪</strong>：< 2.3 M☉ 恒星在第一巨星分支顶端，核心氦在简并状态下突然点火，热核 runaway 在数秒到数小时内释放巨量能量，但被包层吸收，表面几乎看不到爆发。</li>
          <li><strong>红团簇 / 次红团簇</strong>：氦燃烧稳定后核心去简并，恒星在赫罗图上短暂蓝移并稳定在红团簇（41）或次红团簇（42）。</li>
          <li><strong>热脉冲 AGB</strong>：氦壳层与氢壳层交替点燃，产生周期性热脉冲（52），包层被强烈星风剥离，最终形成行星状星云（92）与白矮星（101–103）。</li>
          <li><strong>白矮星支撑</strong>：电子简并压支撑，质量上限约 1.4 M☉（钱德拉塞卡极限），半径约 0.01 R☉，温度高但光度低。</li>
        </ul>
      `
    },
    {
      id: 'mass-loss',
      title: '3. 星风与质量损失率',
      body: `
        <p>质量损失决定巨星包层能保留多少，也直接改变最终残骸质量。本引擎用 Reimers 型经验公式近似：</p>
        <p style="background:var(--bg-panel);border-left:3px solid var(--primary);padding:8px 12px;font-family:monospace;">Ṁ ≈ η · (L·R / M) · 4×10⁻¹³ M☉/yr</p>
        <ul class="guide-list">
          <li><strong>Reimers Neta (η)</strong>：默认 0.5；调大后红巨星/AGB 阶段包层流失更快，核质量占比更快上升。</li>
          <li><strong>AGB 超风</strong>：热脉冲阶段质量损失率可达 10⁻⁵–10⁻⁴ M☉/yr，包层几乎全部抛射。</li>
          <li><strong>大质量星</strong>：辐射压驱动星风，低金属丰度 Z 下星风减弱，恒星更容易保留包层并演化出蓝回环或 WR 阶段。</li>
        </ul>
        <p class="guide-tip">💡 在信息栏里看 <code>质量损失率</code>，它等于相邻两行总质量差除以时间差。</p>
      `
    },
    {
      id: 'metallicity',
      title: '4. 金属丰度 Z 的物理效应',
      body: `
        <p>金属丰度 Z 指除 H、He 外的元素质量占比，太阳约 0.02。它通过三条渠道改变演化：</p>
        <ul class="guide-list">
          <li><strong>不透明度</strong>：高 Z 包层不透明度高，恒星更红、更膨胀；低 Z 更蓝更热，主序带整体左移。</li>
          <li><strong>质量损失</strong>：高 Z 星风更强，巨星包层更容易被剥离，残骸质量更小。</li>
          <li><strong>CNO 催化剂</strong>：低 Z 时 CNO 循环效率下降，大质量星核心更依赖高温，结构调整明显。</li>
        </ul>
        <p class="guide-tip">💡 对比实验：同样 5 M☉，Z=0.02 与 Z=0.001 的轨迹形状差异非常明显，后者蓝回环更深。</p>
      `
    },
    {
      id: 'supernova-remnants',
      title: '5. 超新星、中子星与黑洞',
      body: `
        <ul class="guide-list">
          <li><strong>铁核坍缩</strong>：铁峰核无法聚变放能，电子俘获与光致蜕变导致核心失稳，坍缩时间尺度约秒级。</li>
          <li><strong>超新星（93）</strong>：反弹激波抛射外层，典型能量 10⁵¹ erg；本模型仅作为阶段标记，不做流体力学模拟。</li>
          <li><strong>中子星（104）</strong>：质量约 1.4–2.1 M☉，半径 ~10 km，靠中子简并压与强相互作用支撑。</li>
          <li><strong>黑洞（105）</strong>：残骸超过 TOV 极限（约 2–3 M☉）时无稳定支撑，直接形成黑洞。</li>
        </ul>
      `
    },
    {
      id: 'numerics',
      title: '6. 数值方法：Hurley 快速拟合',
      body: `
        <p>本引擎基于 <strong>Hurley et al. (2000, 2002)</strong> 的快速恒星演化拟合公式（BSE 系列），不是逐时步求解恒星结构方程。</p>
        <ul class="guide-list">
          <li><strong>解析拟合</strong>：把主序、巨星支、AGB、残骸等阶段的 L、R、T、Mc 写成质量、金属丰度与时间的解析/分段拟合式。</li>
          <li><strong>时间步长 P1/P2/P3</strong>：控制不同阶段采样密度；步长过大可能跳过蓝回环、氦闪等快速阶段。</li>
          <li><strong>不包含</strong>：双星相互作用、自转混合、磁场、对流超射细节、三维流体力学。</li>
          <li><strong>适用场景</strong>：教学演示、参数扫描、量级估算；科研级请用 MESA / GARSTEC / BSE 完整版。</li>
        </ul>
        <p class="guide-tip">💡 结果仅供参考，切勿作为科研唯一依据。</p>
      `
    }
  ];

  /* ============================================================
     模块三：恒星演化阶段说明（Hurley 编号对照）
     ============================================================ */
  const guideStages = [
    {
      id: 'stage-ms',
      title: '主序与主序后期（11 / 12 / 21 / 22）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>核心状态</th><th>赫罗图位置 / 去向</th></tr></thead>
          <tbody>
            <tr><td>11</td><td>主序星</td><td>核心氢燃烧（pp 链/CNO）</td><td>主序带；氢耗尽后进入 12 或 21</td></tr>
            <tr><td>12</td><td>主序钩</td><td>大质量星核心氢耗尽前收缩</td><td>主序上端短暂右拐，随后进入 21/22</td></tr>
            <tr><td>21</td><td>亚巨星</td><td>氢壳层燃烧开始，核心收缩</td><td>主序右侧，向巨星支过渡</td></tr>
            <tr><td>22</td><td>赫氏间隙</td><td>包层快速膨胀冷却</td><td>向右上方快速穿越</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'stage-giant',
      title: '巨星分支与核心氦燃烧（30 / 41 / 42 / 43 / 44）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>核心/壳层物理</th><th>备注</th></tr></thead>
          <tbody>
            <tr><td>30</td><td>第一巨星分支</td><td>氢壳层燃烧，氦核简并积累</td><td>低质量星氦闪前阶段</td></tr>
            <tr><td>41</td><td>核心氦燃烧（红）</td><td>三阿尔法过程稳定</td><td>红团簇</td></tr>
            <tr><td>42</td><td>次红团簇</td><td>氦燃烧中后期，包层结构变化</td><td>中等质量星常见</td></tr>
            <tr><td>43</td><td>蓝回环</td><td>包层收缩、表面升温</td><td>低 Z 或中等质量星明显</td></tr>
            <tr><td>44</td><td>红超巨星</td><td>大质量星晚期，多层燃烧</td><td>光度可达 10⁵–10⁶ L☉</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'stage-agb',
      title: 'AGB 与后 AGB（51 / 52 / 91 / 92 / 93）',
      body: `
        <table class="guide-table">
          <thead><tr><th>编号</th><th>名称</th><th>物理过程</th><th>去向</th></tr></thead>
          <tbody>
            <tr><td>51</td><td>早期 AGB</td><td>氦壳层燃烧，包层开始流失</td><td>进入 52 或后 AGB</td></tr>
            <tr><td>52</td><td>热脉冲 AGB</td><td>壳层交替燃烧，热脉冲 + 强星风</td><td>包层剥离后进入 91</td></tr>
            <tr><td>91</td><td>后 AGB</td><td>包层几乎剥离，核心升温</td><td>向蓝端快速移动，进入 92/101+</td></tr>
            <tr><td>92</td><td>行星状星云</td><td>抛射包层被电离发光</td><td>短暂阶段，核心成白矮星</td></tr>
            <tr><td>93</td><td>超新星遗迹</td><td>大质量星核坍缩爆发</td><td>残骸进入 104/105</td></tr>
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
        <p class="guide-tip">💡 表格「类型」列即上述编号；可视化信息栏同时显示中英文阶段名。</p>
      `
    }
  ];

  /* ============================================================
     已保存档案（占位）
     ============================================================ */
  const savedItems = [
    { icon: '⭐', title: '1.0 M☉ · Z=0.02', desc: '太阳质量恒星 · 演化至碳氧白矮星', tag: '示例' },
    { icon: '🌟', title: '5.0 M☉ · Z=0.02', desc: '中质量恒星 · 核心氦燃烧 + 蓝回环', tag: '示例' },
    { icon: '✨', title: '25.0 M☉ · Z=0.001', desc: '大质量贫金属 · 中子星/黑洞残骸', tag: '示例' }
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