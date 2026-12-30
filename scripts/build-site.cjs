const fs = require('node:fs'),
  path = require('node:path'),
  catalog = require('../catalog.json'),
  core = require('../public/core.js');
const base = 'https://pcbart.wiki-power.com',
  root = path.join(__dirname, '..'),
  pub = path.join(root, 'public');
const E = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (v) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[v],
  );
const J = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
const write = (f, s) => {
  const full = path.join(pub, f);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, s + '\n');
};
const repo = 'https://github.com/linyuxuanlin/pcbart-reference';
const descriptor = require('./ai-tool.cjs')(base, repo);
const sourceMap = new Map(catalog.sources.map((s) => [s.id, s]));
const categories = ['铜纹', '丝印', '切割', '材质', '构图'];
const catLabels = {
  铜纹: '铜与露铜',
  丝印: '丝印与留白',
  切割: '机械切口',
  材质: '材料与表面',
  构图: '构图与层级',
};
const head = (title, desc, canonical, prefix = '', schema = {}) =>
  `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5f3eb"><title>${E(title)}</title><meta name="description" content="${E(desc)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${E(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:url" content="${E(canonical)}"><link rel="icon" href="${prefix}favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${prefix}style.css"><script type="application/ld+json">${J(schema)}</script></head>`;
const svgIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
const formGroups = [...new Set(core.RULES.map((r) => r.group))];
function checkForm() {
  return `<form id="review-form"><div class="form-heading"><span class="eyebrow">PRE-FLIGHT / 工艺检查</span><h3>输入实际测量值</h3><p>单位为 mm。建议值用于预留余量，具体能力请查板厂规格。</p></div><div class="field-row"><label>板材 / 层数 / 铜厚<select name="profile"><option value="${core.PROFILE.id}">普通刚性 FR4 · 2 层 · 1 oz</option><option value="other">其他／未知工艺</option></select></label><label>表面处理<select name="finish"><option value="">未确认</option><option>ENIG</option><option>HASL</option><option>OSP</option><option>其他</option></select></label></div><fieldset class="flags"><legend>项目含有以下工艺？</legend>${[
    ['exposed', '露铜'],
    ['silk', '丝印'],
    ['text', '丝印文字'],
    ['slots', '切口 / 铣槽'],
    ['vcut', 'V-cut'],
  ]
    .map(
      ([id, label]) =>
        `<label>${label}<select name="flag-${id}"><option value="">未知</option><option value="true">有</option><option value="false">无</option></select></label>`,
    )
    .join('')}</fieldset>${formGroups
    .map(
      (g) =>
        `<fieldset class="metric-group"><legend>${E(g)}</legend><div class="metric-grid">${core.RULES.filter(
          (r) => r.group === g,
        )
          .map(
            (r) =>
              `<label data-unless="${E(r.unless || '')}"><span>${E(r.label)}</span><div class="input-unit"><input name="${r.id}" type="number" min="0" step="any" placeholder="未测量" aria-label="${E(r.label)} (mm)"><span>mm</span></div><small>预筛余量 ≥ ${r.target} mm</small></label>`,
          )
          .join('')}</div></fieldset>`,
    )
    .join(
      '',
    )}<fieldset class="metric-group" data-unless="slots"><legend>刀具（如果已知）</legend><div class="metric-grid"><label>已确认铣刀直径<div class="input-unit"><input name="slotToolDiameter" type="number" min="0" step="any" placeholder="未确认" aria-label="已确认铣刀直径 (mm)"><span>mm</span></div></label><label>最小内凹圆角半径<div class="input-unit"><input name="insideRadius" type="number" min="0" step="any" placeholder="未测量" aria-label="最小内凹圆角半径 (mm)"><span>mm</span></div></label></div></fieldset><fieldset class="manual"><legend>人工复核声明（工具不会独立验证）</legend>${core.MANUAL.map((r) => `<label><input type="checkbox" name="manual-${r.id}"> <span>${E(r.label)}</span></label>`).join('')}</fieldset><div class="buttons"><button type="submit" class="primary">运行预筛 →</button><button type="button" class="secondary" id="demo-review">载入示例</button><button type="reset" class="text">清空</button></div></form>`;
}
const mainSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: 'PCB Art Reference', url: base + '/', inLanguage: 'zh-CN' },
    {
      '@type': 'SoftwareApplication',
      name: 'PCB Art Reference',
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web, macOS, Linux, Windows (Node.js)',
      url: base + '/',
      description: '开源 PCB 艺术设计参考库、工艺预筛、MCP 和 CLI。20 个原创概念示例，非生产文件。',
      softwareVersion: catalog.version,
      license: 'https://opensource.org/license/mit',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
    {
      '@type': 'SoftwareSourceCode',
      name: 'PCB Art Reference source code',
      codeRepository: repo,
      programmingLanguage: 'JavaScript',
      license: 'https://opensource.org/license/mit',
    },
  ],
};

const num = (c) => String(c.number).padStart(2, '0');
const link = (url, label) =>
  `<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(label)} ↗</a>`;
const license = link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0');
const mark = (p) =>
  `<a class="brand" href="${p || './'}"><img src="${p}favicon.svg" width="37" height="37" alt="">PCB Art <span>Reference</span></a>`;
const header = (p = '', active = '') => `<a class="skip-link" href="#main">跳到正文</a>
<header class="mast"><div class="wrap nav">${mark(p)}
<nav aria-label="主导航">${[
  ['#library', '参考库'],
  ['stencilpro/', 'Stencil Studio'],
  ['#preflight', '工艺预筛'],
  ['guides/', '指南'],
  ['developers/', '开发者'],
  ['sources/', '来源'],
]
  .map(([u, t]) => `<a href="${p}${u}"${active === u ? ' aria-current="page"' : ''}>${t}</a>`)
  .join('')}</nav>
<div class="repo">${link(repo, 'GitHub')}</div></div></header>`;
const footer = (
  p = '',
) => `<footer class="wrap">${mark(p)}<div><a href="${p}guides/">设计指南</a><a href="${p}developers/">MCP / CLI</a><a href="${p}sources/">来源与许可</a>${link(repo + '/issues', '反馈')}</div>
<small>概念图未经打样 · CC BY 4.0　/　Code MIT</small></footer>`;
const detailDialog = (title, prefix) =>
  `<dialog id="detail" aria-labelledby="detail-title"><div class="modal-top"><h3 id="detail-title">${title}</h3><div class="buttons"><button aria-label="缩小" id="zoom-out">−</button><output id="zoom-value"></output><button aria-label="放大" id="zoom-in">＋</button><button id="dismiss" aria-label="关闭">×</button></div></div><div id="viewport" tabindex="0" aria-label="可滚动的图形细节"><div id="enlarged"></div></div></dialog><script defer src="${prefix}detail.js"></script>`;
const caseCard = (c) => `<article class="tile" data-case="${c.id}" data-category="${c.category}">
<a class="tile-image" href="case/${c.id}/"><img src="examples/${c.id}.svg" alt="${c.title}，${c.summary}" width="840" height="520" ${c.number > 6 ? 'loading="lazy"' : ''}></a>
<div class="caption"><span class="number">${num(c)}</span><div><h3><a href="case/${c.id}/">${c.title.split(' · ')[0]} <i>${c.title.split(' · ')[1]}</i></a></h3>
<p>${c.technique}<span> / </span>${c.mask} · ${c.finish}</p></div>
<button class="pick" data-pick="${c.id}" aria-label="加入参考 ${c.title}" title="加入设计 Brief" aria-pressed="false">＋</button></div></article>`;
mainSchema['@graph'].push({
  '@type': 'ItemList',
  name: 'PCB 艺术图谱',
  numberOfItems: 20,
  itemListElement: catalog.cases.map((c) => ({
    '@type': 'ListItem',
    position: c.number,
    name: c.title,
    url: base + '/case/' + c.id + '/',
  })),
});
write(
  'index.html',
  head(
    'PCB Art Reference · PCB 艺术图谱、PCB Stencil Studio 与工艺预筛',
    '20 张原创 PCB 艺术样本。拆看铜、阻焊、丝印与机械切口，下载 SVG，使用 PCB Stencil Studio 在本地提取位图轮廓，按毫米预筛工艺余量。',
    base + '/',
    '',
    mainSchema,
  ) +
    `<body>${header('', '#library')}<main id="main" class="wrap">
<section id="library">
<div class="intro"><div><span class="eyebrow">MATERIAL INDEX　/　VOL. 01</span><h1>PCB 艺术图谱</h1></div>
<p>20 张原创样本，拆看铜、阻焊、丝印与铣边。<br>点图看分层，按 ＋ 选 1 至 5 张生成设计 Brief。</p></div>
<div class="toolbar"><div class="filter" role="group" aria-label="工艺分类">
${['all', ...categories].map((c) => `<button data-category-filter="${c}" aria-pressed="${c === 'all'}">${catLabels[c] || '全部'}<sup>${c === 'all' ? 20 : catalog.cases.filter((x) => x.category === c).length}</sup></button>`).join('')}</div>
<div class="search"><label>${svgIcon}<input type="search" id="search" placeholder="搜索材料、技法、编号…" aria-label="搜索参考" maxlength="180" autocomplete="off"></label><button type="button" class="text" id="reset-filter" hidden>重置</button></div></div>
<span id="result-count" class="sr" role="status">20 / 20 个参考</span>
<div id="brief-bar" hidden><b id="picked-count">已选 0 个</b><button class="primary" id="brief-open">生成设计 Brief ↗</button><button class="text" id="clear-picked">清空</button></div>
<div id="tiles" class="tiles">${catalog.cases.map(caseCard).join('\n')}</div>
<div class="state" id="no-results" hidden><h2>没有匹配的样本</h2><p>试试「开窗」或「ENIG」，也可以清除筛选。</p><button class="secondary" id="empty-reset">查看全部</button></div>
<noscript>浏览样本和阅读配方无需脚本。搜索、生成 Brief 和运行预筛需要 JavaScript。</noscript></section>
<a class="tool-jump" href="stencilpro/"><strong>PCB Stencil Studio</strong><span>在本机把位图转成可编辑的 SVG 轮廓</span><b>↗</b></a>
<section id="preflight" class="section"><div class="section-head"><div><span class="eyebrow">GEOMETRY / MM</span><h2>工艺预筛</h2></div><p>填入在 CAD 中测得的尺寸。空项保留为未知，预筛结果仅供复核。</p></div>
<div class="review-layout"><div class="panel">${checkForm()}</div><div class="result-panel" id="review-results" aria-live="polite"><span class="eyebrow">REPORT</span><h3>等待测量</h3><p>可先载入示例，看看哪些尺寸需要复核。</p><p>${core.DISCLAIMER}</p><a href="sources/">核对工艺来源 ↗</a></div></div></section>
</main>${footer()}

<dialog id="brief-dialog" aria-labelledby="brief-title"><div class="modal-top"><h2 id="brief-title">生成设计 Brief</h2><button type="button" id="close-brief" class="icon" aria-label="关闭">×</button></div><label>你的设计目标<input id="brief-goal" type="text" placeholder="例如：制作一块黑金风格桌面装饰板" maxlength="160"></label><label>限制条件<input id="brief-constraints" type="text" placeholder="例如：60×40 mm、2 层 FR4、无功能电路" maxlength="200"></label><textarea id="brief-text" readonly aria-label="生成的设计参考 Markdown" rows="13"></textarea><div class="buttons"><button type="button" class="primary" id="download-brief">下载 Markdown</button><button type="button" class="secondary" id="copy-brief">复制文本</button><span id="brief-status" role="status"></span></div></dialog><script src="catalog.js" defer></script><script src="core.js" defer></script><script src="app.js" defer></script></body></html>`,
);
for (const c of catalog.cases) {
  const prefix = '../../',
    sourceLinks = c.sources.map((s) => sourceMap.get(s));
  const pageSchema = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: c.title,
    description: c.summary,
    url: base + '/case/' + c.id + '/',
    inLanguage: 'zh-CN',
    image: base + '/examples/' + c.id + '.svg',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    creator: { '@type': 'Organization', name: 'PCB Art Reference' },
    dateCreated: catalog.date,
    isPartOf: { '@type': 'WebSite', name: 'PCB Art Reference', url: base + '/' },
    keywords: c.tags.join(', '),
  };

  const svg = fs.readFileSync(path.join(pub, 'examples', c.id + '.svg'), 'utf8');
  const names = {
    board: '板形与阻焊',
    covered: '覆阻焊铜纹',
    exposed: '开窗金属',
    silk: '丝印',
    cuts: c.number === 12 ? '波形铣边' : '内切口',
  };
  const groups = Object.keys(names).filter((k) => svg.includes('data-layer="' + k + '"'));
  const layerStrip = groups
    .map((k) => {
      const g = svg.match(new RegExp('<g data-layer="' + k + '"[^>]*>'))[0];
      const color = g.match(/fill="([^"]+)"/)[1];
      return `<button data-layer-toggle="${k}" aria-pressed="true"><span style="background:${color}"></span>${names[k]}</button>`;
    })
    .join('');
  const isolate = (k) =>
    svg
      .replace(
        /<g data-layer="(\w+)"/g,
        (m, layer) => m + ([k, 'board', 'cuts'].includes(layer) ? '' : ' display="none"'),
      )
      .replaceAll(c.id + '-open', c.id + '-' + k);
  const next = catalog.cases[c.number % 20],
    previous = catalog.cases[(c.number + 18) % 20];
  const [cn, en] = c.title.split(' · ');
  pageSchema.citation = sourceLinks.map((s) => s.url);
  write(
    'case/' + c.id + '/index.html',
    head(
      c.title + ' · PCB Art Reference',
      c.summary + ' ' + c.layers,
      base + '/case/' + c.id + '/',
      prefix,
      pageSchema,
    ) +
      `<body>${header(prefix, '#library')}<main class="wrap" id="main">
<div class="crumb"><a href="../../#library">← 参考库</a> / ${catLabels[c.category]} <span><a href="../${previous.id}/" aria-label="上一张">←</a> ${num(c)} / 20 <a href="../${next.id}/" aria-label="下一张">→</a></span></div>
<section class="case-hero">
<div class="case-visual"><div class="stage"><button type="button" id="layer-preview" aria-label="放大当前图层" disabled>${svg}</button></div>
<div class="layer-controls" role="group" aria-label="显隐材料区域">${layerStrip}<button class="text" id="restore">复原</button></div></div>
<div class="case-heading"><span class="eyebrow">PLATE ${num(c)}　/　${c.technique}</span><h1>${cn} <i>${en}</i></h1>
<p>${c.summary}</p>
<dl><dt>概念尺寸</dt><dd>84 × 52 mm</dd><dt>材料设想</dt><dd>${c.mask} · ${c.finish}</dd><dt>适合</dt><dd>${c.use}</dd></dl>
<div class="buttons"><a class="primary" href="../../examples/${c.id}.svg" download>下载 SVG ↓</a><button class="secondary" id="case-brief">下载设计 Brief</button></div>
<small>完整概念图 · CC BY 4.0 · 未打样，不能用于下单</small></div></section>
<section class="section"><div class="section-head"><div><span class="eyebrow">LAYER STUDY</span><h2>材料分层</h2></div><p>${c.layers}</p></div>
<div class="plates">${['covered', 'exposed', 'silk'].map((k, i) => `<figure>${isolate(k)}<figcaption>0${i + 1}　${names[k]} <small>${['F.Cu 覆油区', 'F.Cu 开窗区', 'F.SilkS'][i]}</small></figcaption></figure>`).join('')}</div>
<p class="tiny">三幅均保留板形，按外观拆解。F.Mask 表示阻焊开窗。暗纹示意覆油铜，可能延伸至亮面下方。请勿直接作为制板图层。</p></section>
<div class="columns section"><article><span class="eyebrow">LAYOUT</span><h2>构图步骤</h2><p>${c.recipe}</p><a href="../../stencilpro/">用 PCB Stencil Studio 提取轮廓 ↗</a></article>
<article><span class="eyebrow">FABRICATION</span><h2>容易出错的地方</h2><p>${c.risk}</p><a href="../../#preflight">检查自己的测量值 ↗</a></article></div>
<div class="columns section"><article><span class="eyebrow">CREDITS</span><h2>来源与许可</h2><p>${c.provenance.origin} ${c.provenance.rights}</p><a href="../../sources/">查看署名方式 ↗</a></article><ul class="source-list">${sourceLinks.map((s) => `<li>${link(s.url, s.title)}<small>${s.type === 'study' ? '延伸阅读 · ' : ''}${s.scope}</small></li>`).join('')}</ul></div>
<section class="section"><h2>同类样本</h2><div class="plates">${catalog.cases
        .filter((x) => x.category === c.category && x !== c)
        .slice(0, 3)
        .map(
          (x) =>
            `<a href="../${x.id}/"><img loading="lazy" src="../../examples/${x.id}.svg" alt="">${num(x)}　${x.title}</a>`,
        )
        .join('')}</div></section>
</main>${detailDialog('样本 ' + num(c) + ' · ' + cn, prefix)}${footer(prefix)}<script src="../../catalog.js" defer></script><script src="../../core.js" defer></script><script src="../../case.js" data-id="${c.id}" defer></script></body></html>`,
  );
}
function docs(title, desc, slug, body, extra = {}) {
  const url = base + '/' + slug + '/';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description: desc,
    url,
    inLanguage: 'zh-CN',
    ...extra,
  };
  write(
    slug + '/index.html',
    head(title + ' · PCB Art Reference', desc, url, '../', schema) +
      `<body>${header('../', slug + '/')}<main id="main" class="wrap docs ${slug}">${body}</main>${footer('../')}</body></html>`,
  );
}
const docIntro = (code, title, lead) =>
  `<div class="intro"><div><span class="eyebrow">${code}</span><h1>${title}</h1></div><p>${lead}</p></div>`;
docs(
  'PCB 艺术设计指南',
  '认识 PCB 铜层、阻焊开窗、丝印和铣边。按实际尺寸检查图形并在出图前核对 Gerber 和钻孔。',
  'guides',
  docIntro(
    'FIELD GUIDE / 01',
    '从图形到板层',
    '先定材料，再画轮廓。用同一把毫米尺检查图案、板边和实际装配。',
  ) +
    [
      [
        20,
        '先做一块色卡',
        '在同一块板上依次留出无铜盖油、铜上盖油、铜上开窗和丝印。比较两块盖油区，才能看出这批阻焊对铜纹的遮盖力。ENIG、HASL、OSP 的表面外观也不同。颜色决策请看同工艺实物。',
      ],
      [
        18,
        '按材料拆分图形',
        '将装饰金属放到 F.Cu，在 F.Mask 画出希望露出的区域。F.Paste 用于焊膏，装饰开窗通常不需要它。白字放到 F.SilkS，避开露铜和焊盘。背面用相应 B 层，确认阅读方向。',
      ],
      [
        11,
        '把切口交给机械层',
        '外形、内铣窗各用单一闭合轮廓，检查 Edge.Cuts 上的断线和重复边。圆孔、长槽的钻铣表达与 PTH 或 NPTH 属性按板厂要求约定。核对刀具半径、两面铜退让和板梁强度。',
      ],
      [
        4,
        '在成品尺寸复测',
        '确认导入宽高与画布边界。测窄线、负形、阻焊桥、字高和点阵，尤其留意转角、缩放后的间隙。位图可先用 PCB Stencil Studio 试阈值，随后在 CAD 确认几何。',
      ],
      [
        5,
        '输出前逐层核对',
        '先查网络、浮铜、元件避让、绝缘与天线净空，再运行 PCB CAD 的 DRC。独立打开 Gerber 与钻孔文件，对照铜、阻焊、丝印、板边和非镀孔。确认厂家 DFM、打样和装配结果后再定稿。',
      ],
    ]
      .map(([id, title, t], i) => {
        const c = catalog.cases[id - 1];
        return `<article class="lesson"><a href="../case/${c.id}/"><img src="../examples/${c.id}.svg" alt="${c.title}"></a><div><span class="eyebrow">STEP 0${i + 1}</span><h2>${title}</h2><p>${t}</p><a href="../case/${c.id}/">${c.title} ↗</a></div></article>`;
      })
      .join('') +
    '<div class="buttons"><a class="primary" href="../#preflight">工艺预筛 →</a><a href="../sources/">查阅原始资料 ↗</a></div>',
);
docs(
  '来源与许可',
  'PCB Art Reference 原创样本和 PCB Stencil Studio 示例的许可、制造工艺文档与公开作品学习链接。',
  'sources',
  docIntro(
    'PROVENANCE / 02',
    '来源与许可',
    '样本由代码独立绘制。外部链接用于核对工艺或延伸阅读，原作权利归各自作者。',
  ) +
    `
<section class="columns"><article><h2>使用原创内容</h2><p>20 张 SVG、配方、指南和 PCB Stencil Studio 内置示例「子午线」采用 ${license}。可以改编与再分发，请附原作者、来源、许可链接和改动说明。</p><p>署名示例　PCB Art Reference，${base}/，CC BY 4.0，已调整线宽。</p></article>
<article><h2>使用代码与工具</h2><p>代码采用 ${link('https://opensource.org/license/mit', 'MIT')} 许可。自己的图片仍按原授权使用，工具不会替图片授予许可。所有板图均为概念示意，未经打样或制造验证。</p><a href="../catalog.json">下载目录与来源 JSON ↓</a></article></section>
${['工艺与 CAD 文档', '公开作品与教程']
  .map(
    (t, i) =>
      `<section class="section"><h2>${t}</h2>${catalog.sources
        .filter((s) => (s.type === 'study') === !!i)
        .map((s) => `<div class="reference"><b>${link(s.url, s.title)}</b><span>${s.scope}</span></div>`)
        .join('')}</section>`,
  )
  .join('')}`,
);

docs(
  'MCP 与 CLI 开发指南',
  '本地只读 PCB Art Reference MCP server、CLI 搜索、读取图层配方、工艺预筛、生成设计 brief。',
  'developers',
  `${docIntro('DEVELOPER / 03', 'MCP 与 CLI', '本地 Node.js 18+，无需安装依赖。工具只读取目录或处理输入数据，不调用远程模型。')}<section class="panel"><h2>安装与命令行</h2><pre><code>git clone ${repo}.git
cd pcbart-reference
node cli.cjs search "ENIG 露铜"
node cli.cjs get aurora-rings
node cli.cjs brief aurora-rings,slot-bridge "黑金风格装饰板"
node cli.cjs rules
node cli.cjs review examples/review-demo.json
node cli.cjs sources
node cli.cjs stencil examples/stencil.json svg &gt; contour.svg</code></pre><p>search 返回 JSON，get 返回工艺图层、风险和来源，brief 输出 Markdown。review 接受已测量的 mm 数值，缺失值保持 unknown。请勿把概念 SVG 当作 Gerber。</p><a href="${repo}" class="primary">获取公开源码 ↗</a></section><section class="panel"><h2>本地 MCP（stdio）</h2><p>在支持 MCP stdio 的客户端添加服务器。请替换为本地项目路径。服务走标准输入输出，无需 API 密钥。</p><h3>Codex 配置（TOML）</h3><pre><code>[mcp_servers.pcbart]
command = "node"
args = ["/absolute/path/pcbart-reference/mcp.cjs"]</code></pre><h3>Claude Desktop / 其他 JSON 配置</h3><pre><code>{
  "mcpServers": {
    "pcbart": {
      "command": "node",
      "args": ["/absolute/path/pcbart-reference/mcp.cjs"]
    }
  }
}</code></pre><p>重新启动 MCP 客户端后，先调用 search_cases，再用 get_case 读取完整配方。</p></section><section class="panel"><h2>六个工具</h2><div class="tool-list">${[
    [
      'trace_stencil',
      '位图灰度矩阵转 SVG 与近似筛查报告',
      '{ "width": 2, "height": 2, "gray": [0,255,255,0], "widthMm": 6 }',
    ],
    ['search_cases', '检索 20 个原创示例', '{ "query": "ENIG", "category": "铜纹", "limit": 5 }'],
    ['get_case', '读取配方、来源、许可与 SVG 本地路径', '{ "id": "aurora-rings" }'],
    ['get_rules', '读取预筛模板及来源', '{}'],
    [
      'review_spec',
      '预筛实测值，仍需 DRC 和工厂复核',
      '{ "spec": { "measurements": { "copperWidth": 0.2 } } }',
    ],
    [
      'build_brief',
      '输出 选取 1 至 5 张样本，生成 Markdown 设计任务',
      '{ "ids": ["aurora-rings", "slot-bridge"], "goal": "原创装饰板" }',
    ],
  ]
    .map(([n, d, a]) => `<div><h3><code>${n}</code></h3><p>${E(d)}</p><pre><code>${E(a)}</code></pre></div>`)
    .join(
      '',
    )}</div></section><section class="panel"><h2>机器可读资源</h2><ul><li><a href="../ai-tool.json">ai-tool.json</a>：本地只读 MCP 的身份、版本、工具输入格式与限制。</li><li><a href="../catalog.json">catalog.json</a>：全部概念、来源及许可。</li><li><a href="../rules.json">rules.json</a>：预筛阈值与限制说明。</li><li><a href="../llms.txt">llms.txt</a>：AI 导览及稳定入口。</li><li><a href="../sitemap.xml">sitemap.xml</a>：静态案例与文档。</li></ul><p><a href="../stencilpro/">PCB Stencil Studio</a> 使用按行排列的 gray 灰度值（0 至 255）。width 和 height 为像素数，widthMm 和可选 heightMm 为画布毫米数。可选 threshold、invert、minWidth、minGap、minArea 与网页同义。CLI 省略 svg 可获取含报告的 JSON。MCP 仅传小矩阵，请求限 100 万字符。</p><p>建议 Agent 将原创概念转为设计 brief，再实测几何、审核授权与 DRC。本工具不执行购买、下单或 CAD 改写。</p></section>`,
);

const dimension = (name, label, value) =>
  `<label>${label}<input type="number" step="any" min="0.001" max="1000" name="${name}" value="${value}" required inputmode="decimal"></label>`;
docs(
  'PCB Stencil Studio',
  '本地位图转可编辑 SVG 轮廓工具。支持 PNG、JPEG、WebP，调整阈值、反相和毫米尺寸，保留孔洞，近似筛查线宽、间隙和小孤岛，可下载 JSON 报告。',
  'stencilpro',
  docIntro('LOCAL TOOL / 01', 'PCB Stencil Studio', '将位图转成闭合 SVG 轮廓。图像在本机处理，不上传。') +
    `
<noscript>本工具需要 JavaScript。也可以在本地用 CLI 处理灰度矩阵。</noscript>
<div class="workbench">
<form id="settings">
<div class="buttons choose"><label class="primary file">选择图片 ↑<input id="raster" type="file" accept="image/png,image/jpeg,image/webp"></label><button id="demo" type="button" class="secondary">恢复示例</button></div>
<small>PNG / JPEG / WebP · 最大 10 MiB</small>
<fieldset><legend>分色</legend><label class="slider">灰度阈值 <output id="level" for="threshold">128</output><input id="threshold" name="threshold" type="range" min="0" max="255" value="128"></label>
<label class="check"><input type="checkbox" name="invert">反相，保留亮部</label></fieldset>
<fieldset><legend>画布尺寸 · mm</legend><div class="field-row">${dimension('widthMm', '宽度', 60)}${dimension('heightMm', '高度', 43.333)}</div>
<label class="check"><input type="checkbox" name="lock" checked>锁定原图比例</label></fieldset>
<fieldset><legend>预筛下限 · 自定参考值</legend><div class="minimum">${dimension('minWidth', '线宽 mm', 0.3)}${dimension('minGap', '间隙 mm', 0.3)}${dimension('minArea', '面积 mm²', 0.25)}</div></fieldset>
</form>
<section class="proof"><div class="proof-name proof-title"><b id="name">子午线 / Meridian</b><small id="resolution"></small></div>
<div class="compare">
<figure><figcaption>01　原图</figcaption><div><canvas id="original" aria-label="输入的位图"></canvas></div></figure>
<figure><figcaption>02　轮廓预览<button type="button" id="inspect" disabled>放大 ↗</button></figcaption><div><div id="vector"></div></div></figure>
</div>
<div class="proof-stats" aria-live="polite"><p id="stats"></p><p id="feedback"></p></div>
<div class="proof-name"><b>近似筛查</b><small>点选定位，白圈标最小值 · 最多 40 处</small></div>
<div id="measurements"></div>
<div class="buttons"><button class="primary" id="save-svg" disabled>导出 SVG ↓</button><button class="secondary" id="save-report" disabled>下载 JSON 报告</button></div>
<small class="screen-note">横纵扫描可能重复计数，也可能漏掉斜向窄缝。导入 CAD 后请复测。</small>
</section></div>
${detailDialog('轮廓细节', '../')}
<section class="section"><h2>怎样读这份报告</h2>
<div class="plates"><article><h3>01　像素与尺寸</h3><p>静态图上限 1600 万像素，单边不超过 8192 px。长边超过 1200 px 时会等比缩小。透明区合成到白底，灰度小于阈值的像素进入前景。宽高包括空白边距，解锁后可拉伸。</p></article>
<article><h3>02　短段、空隙与孤岛</h3><p>横纵扫描连续前景段和两端有前景的空段，按四连通区域计算面积。同一细节可能计入多段。对角点接触另列。尖角、斜边可能误报，斜向窄缝也可能漏报。红圈标出抽样位置，白圈标出其中的最小值。</p></article>
<article><h3>03　导入 CAD</h3><p>沿像素边界追踪并合并直线，最多 12 万条像素边、2500 个闭环。SVG 以毫米标注尺寸，复合路径保留孔洞和阶梯边。导入后检查孔洞、比例、最窄处和层归属，另做 DRC 与工厂复核。</p></article></div>
<p>「子午线」为本站原创位图示例，采用 ${license}。自有图片请按原授权使用。工具不会生成 Gerber 或判断可制造性。</p><a href="../developers/">本地 CLI 与 MCP 用法 ↗</a></section>
<script defer src="../stencil.js"></script><script defer src="../stencil-ui.js"></script>`,
  {
    '@type': 'WebApplication',
    operatingSystem: 'Web',
    applicationCategory: 'DesignApplication',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    license: 'https://opensource.org/license/mit',
    featureList: [
      'Local raster to editable SVG',
      'Threshold and invert',
      'Approximate width, gap and island screening',
      'JSON export',
    ],
  },
);

const staticPaths = [
  '/',
  '/guides/',
  '/developers/',
  '/sources/',
  '/stencilpro/',
  ...catalog.cases.map((c) => '/case/' + c.id + '/'),
];
write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    staticPaths
      .map((p) => '<url><loc>' + base + p + '</loc><lastmod>' + catalog.date + '</lastmod></url>')
      .join('') +
    '</urlset>',
);
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + base + '/sitemap.xml');
write(
  'llms.txt',
  '# PCB Art Reference\n\n> Open-source local-first PCB art reference library and conservative manufacturability screening. 20 original concepts; not Gerber, CAD DRC or factory DFM. Chinese content with bilingual titles.\n\n## Getting started\n- [Reference library](' +
    base +
    '/): search original layer recipes, design techniques and fabrication risks.\n- [PCB Stencil Studio](' +
    base +
    '/stencilpro/): local PNG, JPEG or WebP to closed editable SVG paths with holes. Millimetre scaling, threshold, inversion, approximate width, gap and island checks and JSON report. No upload or manufacturing validation.\n- [Design guide](' +
    base +
    '/guides/): layer palette, cutouts and production checks.\n- [MCP and CLI](' +
    base +
    '/developers/): setup for Codex/Claude and six read-only tools.\n- [Source repository](' +
    repo +
    '): code, SVG examples, tests.\n- [Provenance and license](' +
    base +
    '/sources/): code MIT, original content CC BY 4.0; external links study only.\n\n## Machine-readable\n- [ai-tool.json](' +
    descriptor.links.self +
    '): local read-only MCP identity, client setup, full tool input schemas and limits. No remote API, uploads or automatic ordering.\n- [Catalog JSON](' +
    base +
    '/catalog.json): cases, tags, layer recipes, caveats and source URLs.\n- [Rules JSON](' +
    base +
    '/rules.json): conservative screening profile, thresholds and manual checks.\n\n## Original references\n' +
    catalog.cases
      .map((c) => '- [' + c.title + '](' + base + '/case/' + c.id + '/): ' + c.summary + ' ' + c.layers)
      .join('\n') +
    '\n\nDo not assume a preview is a fabrication file; unknown measurements stay unknown. No paid API or account required.',
);
write('ai-tool.json', JSON.stringify(descriptor, null, 2));
write('catalog.json', JSON.stringify(catalog, null, 2));
write(
  'rules.json',
  JSON.stringify(
    {
      profile: core.PROFILE,
      rules: core.RULES,
      manual: core.MANUAL,
      disclaimer: core.DISCLAIMER,
      sources: catalog.sources.filter((s) => s.type !== 'study'),
    },
    null,
    2,
  ),
);
console.log('Generated', staticPaths.length, 'crawlable HTML pages + data, sitemap, robots and AI docs.');
