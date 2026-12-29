(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PCBArtCore = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';
  const DISCLAIMER =
    '预筛只比较输入数值。请另做 CAD 设计规则检查、电气与结构验证、Gerber 复核、工厂 DFM 和实物打样。';
  const PROFILE = {
    id: 'fr4-2l-1oz-screening',
    title: '普通刚性 FR4 · 2 层 · 1 oz',
    description: '按普通双层 FR4、1 oz 铜厚预留余量。厚铜、薄板、柔性板及特殊工艺须另查板厂规格。',
    source: 'jlc',
    date: '2026-12-29',
  };
  const RULES = [
    {
      id: 'copperWidth',
      label: '最细铜线/铜图形宽度',
      unit: 'mm',
      target: 0.15,
      reference: 'JLC 2 层 1 oz 常规走线能力 0.10 mm。艺术图形未保证。',
      source: 'jlc',
      group: '铜层',
      unless: null,
    },
    {
      id: 'copperSpacing',
      label: '最窄铜图形间距',
      unit: 'mm',
      target: 0.15,
      reference: 'JLC 2 层 1 oz 常规走线间距 0.10 mm。同网络走线和网格另列 0.25 mm，需单独复核。',
      source: 'jlc',
      group: '铜层',
      unless: null,
    },
    {
      id: 'exposedWidth',
      label: '最窄露铜图形宽度',
      unit: 'mm',
      target: 0.3,
      reference:
        '自定艺术预筛目标。JLC 对未盖阻焊的 1 oz 线圈列 0.25 mm 宽度及 ENIG 要求，并非普适裸铜规格。',
      source: 'jlc',
      group: '露铜与阻焊',
      unless: 'exposed',
    },
    {
      id: 'exposedSpacing',
      label: '最窄露铜图形间距',
      unit: 'mm',
      target: 0.3,
      reference: '自定艺术预筛目标。JLC 裸铜线圈列 0.25 mm 间距，其他裸露图形需工厂确认。',
      source: 'jlc',
      group: '露铜与阻焊',
      unless: 'exposed',
    },
    {
      id: 'maskBridge',
      label: '最窄阻焊桥',
      unit: 'mm',
      target: 0.2,
      reference: 'JLC 阻焊桥条目给出焊盘间距，1 oz 部分颜色 0.10 mm、黑白 0.13 mm，2 oz 为 0.20 mm。实际桥宽需按开窗复测。',
      source: 'jlc',
      group: '露铜与阻焊',
      unless: 'exposed',
    },
    {
      id: 'silkStroke',
      label: '最细丝印笔画',
      unit: 'mm',
      target: 0.2,
      reference: 'JLC 丝印能力列 0.15 mm。预筛建议更宽。',
      source: 'jlc',
      group: '丝印',
      unless: 'silk',
    },
    {
      id: 'silkTextHeight',
      label: '最小丝印文字高度',
      unit: 'mm',
      target: 1.2,
      reference: 'JLC 标示最低 1.0 mm。无文字可留空，不存在时关闭“含文字”。',
      source: 'jlc',
      group: '丝印',
      unless: 'text',
    },
    {
      id: 'silkPadClearance',
      label: '丝印到焊盘/露铜间距',
      unit: 'mm',
      target: 0.2,
      reference: 'JLC 焊盘到丝印能力列 0.15 mm。露铜区也应避免丝印重叠。',
      source: 'jlc',
      group: '丝印',
      unless: 'silk',
    },
    {
      id: 'copperEdge',
      label: '铜到铣边/槽边最短距离',
      unit: 'mm',
      target: 0.4,
      reference: 'JLC 常规铣边及铣槽铜退让 ≥0.20 mm。按艺术外形留余量。',
      source: 'jlc',
      group: '机械边界',
      unless: null,
    },
    {
      id: 'copperVcut',
      label: '铜到 V-cut 边最短距离',
      unit: 'mm',
      target: 0.5,
      reference: 'JLC V-cut 铜退让 ≥0.40 mm。适用时复核。',
      source: 'jlc',
      group: '机械边界',
      unless: 'vcut',
    },
    {
      id: 'npthSlotWidth',
      label: '最窄非镀通铣槽宽度',
      unit: 'mm',
      target: 1.2,
      reference: 'JLC 列非镀通槽最小宽度 1.0 mm，其他供应商不同。',
      source: 'jlc',
      group: '机械边界',
      unless: 'slots',
    },
    {
      id: 'webWidth',
      label: '切口之间最窄剩余板材梁',
      unit: 'mm',
      target: 1.5,
      reference: '自定概念阶段提醒值，非厂商结构保证。板厚、应力、位置和装配需工程评估。',
      source: 'osh-outline',
      group: '机械边界',
      unless: 'slots',
    },
  ];
  const MANUAL = [
    {
      id: 'outlineClosed',
      label: '外形与内切口为明确闭合轮廓，无重复、自交或孤立线段',
      source: 'osh-outline',
    },
    { id: 'netIsolation', label: '艺术铜、功能网络、天线区与元件之间已核对隔离及 DRC', source: 'kicad' },
    {
      id: 'gerberLayers',
      label: '逐层 Gerber + 钻孔复核：铜、阻焊、丝印、Edge.Cuts、PTH/NPTH',
      source: 'kicad',
    },
    {
      id: 'fabConfirmed',
      label: '已向选定工厂核实具体工艺、层数、板材、颜色、表面处理及刀具',
      source: 'jlc',
    },
  ];
  const normalize = (x) =>
    String(x ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .trim();
  const textOf = (c) =>
    [
      String(c.number).padStart(2, '0'),
      c.technique,
      c.use,
      c.id,
      c.title,
      ...(c.aliases || []),
      c.category,
      c.mask,
      c.finish,
      c.summary,
      ...c.tags,
      c.layers,
      c.recipe,
      c.risk,
    ].join(' ');
  const tokens = (q) => normalize(q).split(/\s+/).filter(Boolean);
  function search(catalog, { query = '', category = 'all', limit = 20 } = {}) {
    const ts = tokens(query);
    return catalog.cases
      .filter(
        (c) =>
          (category === 'all' || c.category === category) &&
          ts.every((t) =>
            /^#?\d{1,2}$/.test(t)
              ? c.number === Number(t.replace('#', ''))
              : normalize(textOf(c)).includes(t),
          ),
      )
      .slice(0, Math.max(1, Math.min(Number(limit) || 20, 20)));
  }
  function readSpec(s = {}) {
    if (!s || Array.isArray(s) || typeof s !== 'object') throw Error('spec 必须为 JSON 对象');
    const flags = {};
    for (const k of ['exposed', 'silk', 'text', 'slots', 'vcut']) {
      const v = s.flags?.[k];
      if (v !== undefined && typeof v !== 'boolean') throw Error('flags.' + k + ' 必须为 boolean');
      flags[k] = v ?? null;
    }
    const values = {};
    for (const r of RULES) {
      const v = s.measurements?.[r.id];
      if (v !== undefined && v !== null && (!Number.isFinite(v) || v < 0))
        throw Error('measurements.' + r.id + ' 必须为非负数或 null');
      values[r.id] = v ?? null;
    }
    const manual = {};
    for (const r of MANUAL) {
      const v = s.manual?.[r.id];
      if (v !== undefined && typeof v !== 'boolean') throw Error('manual.' + r.id + ' 必须为 boolean');
      manual[r.id] = v ?? null;
    }
    return {
      flags,
      measurements: values,
      manual,
      profile: s.profile ?? PROFILE.id,
      finish: s.finish ?? null,
      slotToolDiameter: s.slotToolDiameter ?? null,
      insideRadius: s.insideRadius ?? null,
    };
  }
  function review(raw = {}) {
    const s = readSpec(raw),
      checks = [];
    let supported = s.profile === PROFILE.id;
    for (const r of RULES) {
      const actual = s.measurements[r.id],
        flag = r.unless ? s.flags[r.unless] : true;
      let status, message;
      if (flag === false) {
        status = 'na';
        message = '已标为无此工艺。';
      } else if (!supported) {
        status = 'unknown';
        message = '板材/层数/铜厚不在本预筛范围，需按具体厂商工艺核实。';
      } else if (actual === null) {
        status = 'unknown';
        message = '请补充实测值。';
      } else if (actual < r.target) {
        status = 'review';
        message = '低于预留值，请对照所选板厂的工艺能力复核。';
      } else {
        status = 'pass';
        message = '已达到预留值。';
      }
      checks.push({ ...r, actual, status, message });
    }
    const t = s.slotToolDiameter,
      rad = s.insideRadius;
    for (const [key, v] of [
      ['slotToolDiameter', t],
      ['insideRadius', rad],
    ])
      if (v !== null && (!Number.isFinite(v) || v < 0)) throw Error(key + ' 必须为非负数或 null');
    if (s.flags.slots !== false) {
      const valid = t !== null && rad !== null && t > 0;
      checks.push({
        id: 'cornerRadius',
        label: '内凹圆角 vs 已知铣刀半径',
        group: '机械边界',
        unit: 'mm',
        actual: rad,
        target: valid ? t / 2 : null,
        status: valid ? (rad >= t / 2 ? 'pass' : 'review') : 'unknown',
        reference: 'OSH Park 文档说明内凹圆角受铣刀半径限制。仅比较调用者提供的刀具，不假设厂家刀径。',
        source: 'osh-outline',
        message: valid
          ? rad >= t / 2
            ? '满足名义刀具半径。仍需工厂确认公差。'
            : '小于提供的铣刀半径，需改圆角或向工厂确认更小刀具。'
          : '缺少已确认刀具直径或实际圆角半径。',
      });
    }
    if (s.flags.exposed !== false)
      checks.push({
        id: 'finish',
        label: '裸铜外观与表面处理确认',
        group: '露铜与阻焊',
        unit: null,
        actual: s.finish,
        target: null,
        status: 'review',
        source: 'jlc',
        reference: 'ENIG/HASL/OSP 外观、可用性与露铜工艺不同。厂家对裸铜线圈有特别要求。',
        message:
          (s.finish ? '已填 ' + s.finish + '。' : '未填写表面处理。') +
          '需查看实际色卡和厂商工艺，不从预览推断表面效果。',
      });
    for (const r of MANUAL) {
      const actual = s.manual[r.id];
      checks.push({
        ...r,
        group: '人工确认',
        unit: null,
        actual,
        target: null,
        status: actual === true ? 'reported' : actual === false ? 'review' : 'unknown',
        message:
          actual === true
            ? '使用者声明完成。本工具未独立验证。'
            : actual === false
              ? '尚未完成。'
              : '尚未提供确认。',
      });
    }
    const counts = { pass: 0, review: 0, unknown: 0, reported: 0, na: 0 };
    for (const c of checks) counts[c.status]++;
    return {
      profile: PROFILE,
      supported,
      counts,
      checks,
      summary:
        counts.review || counts.unknown
          ? '请先复核标记项，补齐缺失尺寸，再与板厂确认。'
          : '填写项已达到预筛值或由你确认完成，仍需工厂 DFM。',
      disclaimer: DISCLAIMER,
    };
  }
  function expand(catalog, id) {
    const c = catalog.cases.find((x) => x.id === id);
    if (!c) throw Error('未找到示例 ' + id);
    return {
      ...c,
      visualPath: 'public/examples/' + c.id + '.svg',
      visualURL: 'https://pcbart.wiki-power.com/examples/' + c.id + '.svg',
      sourceDetails: c.sources.map((x) => catalog.sources.find((s) => s.id === x)),
    };
  }
  function brief(catalog, { ids, goal = '设计一款原创装饰 PCB', constraints = '' } = {}) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 5) throw Error('请选择 1 至 5 个参考 id');
    const refs = [...new Set(ids)].map((id) => expand(catalog, id));
    return [
      '# PCB Art · 设计参考任务',
      '目标：' + goal,
      '限制：' + (constraints || '普通刚性 FR4 2 层 1 oz，仅概念设计，实际工艺待确认。'),
      '',
      '## 可借鉴的原创工艺示例',
      ...refs.flatMap((c) => [
        '### ' + c.title + ' [' + c.id + ']',
        '视觉意图：' + c.summary,
        '适用：' + c.use,
        '概念画布：84 × 52 mm',
        '层计划：' + c.layers,
        '构图：' + c.recipe,
        '风险：' + c.risk,
        '参考图：' + c.visualPath + ' / ' + c.visualURL,
        '署名：PCB Art Reference · CC BY 4.0 · ' + c.provenance.license,
        '来源：' + c.sourceDetails.map((s) => s.title + ' (' + s.url + ')').join('。'),
        '',
      ]),
      '## AI 工作要求',
      '1. 先按目标选择层与实际板尺寸，输出原创构图，不复制外部作品或未经授权的标志。',
      '2. 分离 F.Cu、F.Mask、F.SilkS、Edge.Cuts。区分被阻焊覆盖的铜、露铜、丝印和实际机械切口。',
      '3. 用毫米给出最小实际测量值。未确定时写 unknown，不把 SVG 示意当作 Gerber。',
      '4. 运行 review_spec / CLI review，逐项说明待核实风险。最后用 PCB CAD DRC、逐层 Gerber 和厂商 DFM 检查。',
      '5. 仅在工艺与授权确认后再讨论小批量打样，不宣称效果或价格已验证。',
      '',
      DISCLAIMER,
    ].join('\n');
  }
  return { DISCLAIMER, PROFILE, RULES, MANUAL, search, review, expand, brief };
});
