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

const english = require('../public/presentation-en.js');
const englishCatalog = require('./catalog-en.cjs')(catalog);
write('en/catalog.js', 'window.PCB_ART_CATALOG = ' + J(englishCatalog) + ';');
render('zh-CN', catalog);
render('en', englishCatalog);

function render(lang, catalog) {
  const en = lang === 'en';
  const t = (zh, english) => (en ? english : zh);
  const folder = t('', 'en/');
  const site = base + '/' + folder;
  const asset = t('', '../');
  const page = (file, content) => write(folder + file, content);
  const presentation = (prefix) =>
    en ? `<script defer src="${prefix}${asset}presentation-en.js"></script>` : '';
  const sourceMap = new Map(catalog.sources.map((s) => [s.id, s]));
  const categories = [...new Set(catalog.cases.map((c) => c.category))];
  const catLabels = en
    ? {
        copper: 'Copper',
        silkscreen: 'Silkscreen',
        cutouts: 'Cutouts',
        materials: 'Materials',
        composition: 'Composition',
      }
    : {
        铜纹: '铜与露铜',
        丝印: '丝印与留白',
        切割: '机械切口',
        材质: '材料与表面',
        构图: '构图与层级',
      };
  const head = (title, desc, canonical, prefix = '', schema = {}) => {
    const route = canonical.slice(site.length);
    const alternates = [
      ['zh-CN', '/'],
      ['en', '/en/'],
      ['x-default', '/'],
    ]
      .map(
        ([language, path]) => `<link rel="alternate" hreflang="${language}" href="${base}${path}${route}">`,
      )
      .join('');
    return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5f3eb"><title>${E(title)}</title><meta name="description" content="${E(desc)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${E(canonical)}">${alternates}<meta property="og:type" content="website"><meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:url" content="${E(canonical)}"><link rel="icon" href="${prefix}${asset}favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${prefix}${asset}style.css"><script type="application/ld+json">${J(schema)}</script></head>`;
  };
  const svgIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
  const formGroups = [...new Set(core.RULES.map((r) => r.group))];
  function checkForm() {
    return `<form id="review-form"><fieldset id="review-controls" disabled><div class="form-heading"><span class="eyebrow">${t('PRE-FLIGHT / 工艺检查', 'PRE-FLIGHT')}</span><h3>${t('输入实际测量值', 'Enter measurements')}</h3><p>${t('单位为 mm。建议值用于预留余量，具体能力请查板厂规格。', 'Use millimeters. Targets include a margin. Check actual capabilities with your fabricator.')}</p></div><div class="field-row"><label>${t('板材 / 层数 / 铜厚', 'Material / layers / copper')}<select name="profile"><option value="${core.PROFILE.id}">${t('普通刚性 FR4 · 2 层 · 1 oz', english.profile.title)}</option><option value="other">${t('其他／未知工艺', 'Other or unknown process')}</option></select></label><label>${t('表面处理', 'Surface finish')}<select name="finish"><option value="">${t('未确认', 'Unconfirmed')}</option><option>ENIG</option><option>HASL</option><option>OSP</option><option>${t('其他', 'Other')}</option></select></label></div><fieldset class="flags"><legend>${t('项目含有以下工艺？', 'Which features are present?')}</legend>${[
      ['exposed', t('露铜', 'Exposed copper')],
      ['silk', t('丝印', 'Silkscreen')],
      ['text', t('丝印文字', 'Silkscreen text')],
      ['slots', t('切口 / 铣槽', 'Cutouts or slots')],
      ['vcut', 'V-cut'],
    ]
      .map(
        ([id, label]) =>
          `<label>${label}<select name="flag-${id}"><option value="">${t('未知', 'Unknown')}</option><option value="true">${t('有', 'Yes')}</option><option value="false">${t('无', 'No')}</option></select></label>`,
      )
      .join('')}</fieldset>${formGroups
      .map(
        (g) =>
          `<fieldset class="metric-group"><legend>${E(t(g, english.groups[g]))}</legend><div class="metric-grid">${core.RULES.filter(
            (r) => r.group === g,
          )
            .map(
              (r) =>
                `<label data-unless="${E(r.unless || '')}"><span>${E(t(r.label, english.labels[r.id]))}</span><div class="input-unit"><input name="${r.id}" type="number" min="0" step="any" placeholder="${t('未测量', 'Unknown')}" aria-label="${E(t(r.label, english.labels[r.id]))} (mm)"><span>mm</span></div><small>${t('预筛余量', 'Target')} ≥ ${r.target} mm</small></label>`,
            )
            .join('')}</div></fieldset>`,
      )
      .join(
        '',
      )}<fieldset class="metric-group" data-unless="slots"><legend>${t('刀具（如果已知）', 'Tooling, if known')}</legend><div class="metric-grid"><label>${t('已确认铣刀直径', 'Confirmed cutter diameter')}<div class="input-unit"><input name="slotToolDiameter" type="number" min="0" step="any" placeholder="${t('未确认', 'Unknown')}" aria-label="${t('已确认铣刀直径', 'Confirmed cutter diameter')} (mm)"><span>mm</span></div></label><label>${t('最小内凹圆角半径', 'Minimum inside radius')}<div class="input-unit"><input name="insideRadius" type="number" min="0" step="any" placeholder="${t('未测量', 'Unknown')}" aria-label="${t('最小内凹圆角半径', 'Minimum inside radius')} (mm)"><span>mm</span></div></label></div></fieldset><fieldset class="manual"><legend>${t('人工复核声明（工具不会独立验证）', 'Manual checks · self-reported, unverified')}</legend>${core.MANUAL.map((r) => `<label><span>${E(t(r.label, english.labels[r.id]))}</span><select name="manual-${r.id}"><option value="">${t('未知', 'Unknown')}</option><option value="true">${t('已完成', 'Complete')}</option><option value="false">${t('未完成', 'Incomplete')}</option></select></label>`).join('')}</fieldset><div class="buttons"><button type="submit" class="primary" disabled>${t('运行预筛 →', 'Run preflight →')}</button><button type="button" class="secondary" id="demo-review">${t('载入示例', 'Load example')}</button><button type="reset" class="text">${t('清空', 'Clear')}</button></div></fieldset></form>`;
  }
  const mainSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'PCB Art Reference', url: site, inLanguage: lang },
      {
        '@type': 'SoftwareApplication',
        name: 'PCB Art Reference',
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web, macOS, Linux, Windows (Node.js)',
        url: site,
        description: t(
          '开源 PCB 艺术设计参考库、工艺预筛、MCP 和 CLI。20 个原创概念示例，非生产文件。',
          'Open-source PCB art library, stencil tracer and preliminary screening with local MCP and CLI tools. All 20 originals are concepts only.',
        ),
        softwareVersion: descriptor.version,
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
    `<a class="brand" href="${p || './'}"><img src="${p}${asset}favicon.svg" width="37" height="37" alt="">PCB Art <span>Reference</span></a>`;
  const header = (
    p = '',
    active = '',
    route = active.endsWith('/') ? active : '',
  ) => `<a class="skip-link" href="#main">${t('跳到正文', 'Skip to content')}</a>
<header class="mast"><div class="wrap nav">${mark(p)}
<nav aria-label="${t('主导航', 'Main navigation')}">${[
    ['#library', t('参考库', 'Library')],
    ['stencilpro/', 'Stencil Studio'],
    ['#preflight', t('工艺预筛', 'Preflight')],
    ['guides/', t('指南', 'Guide')],
    ['developers/', t('开发者', 'Developers')],
    ['sources/', t('来源', 'Sources')],
  ]
    .map(([u, t]) => `<a href="${p}${u}"${active === u ? ' aria-current="page"' : ''}>${t}</a>`)
    .join('')}</nav>
<a class="language" lang="${t('en', 'zh-CN')}" hreflang="${t('en', 'zh-CN')}" href="${p}${t('en/', '../')}${route}">${t('English', '中文')}</a>
<div class="repo">${link(repo, 'GitHub')}</div></div></header>`;
  const footer = (
    p = '',
  ) => `<footer class="wrap">${mark(p)}<div><a href="${p}guides/">${t('设计指南', 'Design guide')}</a><a href="${p}developers/">MCP / CLI</a><a href="${p}sources/">${t('来源与许可', 'Sources and license')}</a>${link(repo + '/issues', t('反馈', 'Feedback'))}</div>
<small>${t('概念图未经打样 · CC BY 4.0　/　Code MIT', 'Concepts only · Artwork CC BY 4.0 / Code MIT')}</small></footer>`;
  const detailDialog = (title, prefix) =>
    `<dialog id="detail" aria-labelledby="detail-title"><div class="modal-top"><h3 id="detail-title">${title}</h3><div class="buttons"><button aria-label="${t('缩小', 'Zoom out')}" id="zoom-out">−</button><output id="zoom-value"></output><button aria-label="${t('放大', 'Zoom in')}" id="zoom-in">＋</button><button id="dismiss" aria-label="${t('关闭', 'Close')}">×</button></div></div><div id="viewport" tabindex="0" aria-label="${t('可滚动的图形细节', 'Scrollable detail view')}"><div id="enlarged"></div></div></dialog><script defer src="${prefix}${asset}detail.js"></script>`;
  const caseTitle = (c) =>
    en ? E(c.title) : c.title.split(' · ')[0] + ' <i>' + c.title.split(' · ')[1] + '</i>';
  const caseCard = (c) => `<article class="tile" data-case="${c.id}" data-category="${c.category}">
<a class="tile-image" href="case/${c.id}/"><img src="${asset}examples/${c.id}.svg" alt="${c.title}${t('，', '. ')}${c.summary}" width="840" height="520" ${c.number > 6 ? 'loading="lazy"' : ''}></a>
<div class="caption"><span class="number">${num(c)}</span><div><h3><a href="case/${c.id}/">${caseTitle(c)}</a></h3>
<p>${c.technique}<span> / </span>${c.mask} · ${c.finish}</p></div>
<button class="pick" data-pick="${c.id}" aria-label="${t('加入参考 ', 'Select ')}${c.title}" title="${t('加入设计 Brief', 'Add to brief')}" aria-pressed="false">＋</button></div></article>`;
  mainSchema['@graph'].push({
    '@type': 'ItemList',
    name: t('PCB 艺术图谱', 'PCB Art Atlas'),
    numberOfItems: 20,
    itemListElement: catalog.cases.map((c) => ({
      '@type': 'ListItem',
      position: c.number,
      name: c.title,
      url: site + 'case/' + c.id + '/',
    })),
  });
  page(
    'index.html',
    head(
      t(
        'PCB Art Reference · PCB 艺术图谱、PCB Stencil Studio 与工艺预筛',
        'PCB Art Reference · Layer studies, PCB Stencil Studio and preflight',
      ),
      t(
        '20 张原创 PCB 艺术样本。拆看铜、阻焊、丝印与机械切口，下载 SVG，使用 PCB Stencil Studio 在本地提取位图轮廓，按毫米预筛工艺余量。',
        'Explore 20 original PCB art concepts by material. Compare layer recipes, export SVGs and design briefs, trace local images and screen measured dimensions in mm.',
      ),
      site,
      '',
      mainSchema,
    ) +
      `<body>${header('', '#library')}<main id="main" class="wrap">
<section id="library">
<div class="intro"><div><span class="eyebrow">MATERIAL INDEX　/　VOL. 01</span><h1>${t('PCB 艺术图谱', 'PCB Art Atlas')}</h1></div>
<p>${t('20 张原创样本，拆看铜、阻焊、丝印与铣边。', 'Explore copper, solder mask, ink and cutouts in 20 original concepts.')}<br>${t('点图看分层，按 ＋ 选 1 至 5 张生成设计 Brief。', 'Open a plate for layers. Use + to compare up to five or export a design brief.')}</p></div>
<div class="toolbar"><div class="filter" role="group" aria-label="${t('工艺分类', 'Filter by technique')}">
${['all', ...categories].map((c) => `<button data-category-filter="${c}" aria-pressed="${c === 'all'}">${catLabels[c] || t('全部', 'All')}<sup>${c === 'all' ? 20 : catalog.cases.filter((x) => x.category === c).length}</sup></button>`).join('')}</div>
<div class="search"><label>${svgIcon}<input type="search" id="search" placeholder="${t('搜索材料、技法、编号…', 'Material, technique, #…')}" aria-label="${t('搜索参考', 'Search concepts')}" maxlength="180" autocomplete="off"></label><button type="button" class="text" id="reset-filter" hidden>${t('重置', 'Reset')}</button></div></div>
<span id="result-count" class="sr" role="status">${t('20 / 20 个参考', '20 / 20 concepts')}</span>
<div id="brief-bar" hidden><b id="picked-count" role="status">${t('已选 0 个', '0 selected')}</b><button class="text" id="compare-open" aria-haspopup="dialog">${t('对比', 'Compare')}</button><button class="primary" id="brief-open" aria-haspopup="dialog">${t('生成设计 Brief ↗', 'Brief ↗')}</button><button class="text" id="clear-picked">${t('清空', 'Clear')}</button></div>
<div id="tiles" class="tiles">${catalog.cases.map(caseCard).join('\n')}</div>
<div class="state" id="no-results" hidden><h2>${t('没有匹配的样本', 'No matching concepts')}</h2><p>${t('试试「开窗」或「ENIG」，也可以清除筛选。', 'Try “opening” or “ENIG”, or clear the filters.')}</p><button class="secondary" id="empty-reset">${t('查看全部', 'Show all')}</button></div>
<noscript>${t('浏览样本和阅读配方无需脚本。搜索、生成 Brief 和运行预筛需要 JavaScript。', 'Browse concepts and read recipes without scripts. Search, comparison, briefs and preflight require JavaScript.')}</noscript></section>
<a class="tool-jump" href="stencilpro/"><strong>PCB Stencil Studio</strong><span>${t('在本机把位图转成可编辑的 SVG 轮廓', 'Trace a local bitmap into editable SVG contours')}</span><b>↗</b></a>
<section id="preflight" class="section"><div class="section-head"><div><span class="eyebrow">GEOMETRY / MM</span><h2>${t('工艺预筛', 'Manufacturing preflight')}</h2></div><p>${t('填入在 CAD 中测得的尺寸。空项保留为未知，预筛结果仅供复核。', 'Enter measurements from CAD. Blank values remain unknown. Screening only, with no fabrication approval.')}</p></div>
<div class="review-layout"><div class="panel">${checkForm()}</div><div class="result-panel" id="review-results" tabindex="-1" aria-live="polite"><span class="eyebrow">REPORT</span><h3>${t('等待测量', 'Awaiting measurements')}</h3><p>${t('可先载入示例，看看哪些尺寸需要复核。', 'Load the example to see which dimensions need review.')}</p><p>${t(core.DISCLAIMER, english.disclaimer)}</p><a href="sources/">${t('核对工艺来源', 'Check process sources')} ↗</a></div></div></section>
</main>${footer()}

<dialog id="compare-dialog" aria-labelledby="compare-title"><div class="modal-top"><h2 id="compare-title">${t('对比样本', 'Compare concepts')}</h2><button class="icon" id="close-compare" aria-label="${t('关闭', 'Close')}">×</button></div><div id="comparison"></div></dialog>
<dialog id="brief-dialog" aria-labelledby="brief-title"><div class="modal-top"><h2 id="brief-title">${t('生成设计 Brief', 'Design brief')}</h2><button type="button" id="close-brief" class="icon" aria-label="${t('关闭', 'Close')}">×</button></div><label>${t('你的设计目标', 'Design goal')}<input id="brief-goal" type="text" placeholder="${t('例如：制作一块黑金风格桌面装饰板', 'A black and gold desktop ornament')}" maxlength="160"></label><label>${t('限制条件', 'Constraints')}<input id="brief-constraints" type="text" placeholder="${t('例如：60×40 mm、2 层 FR4、无功能电路', '60 × 40 mm, 2-layer FR4, decorative only')}" maxlength="200"></label><textarea id="brief-text" readonly aria-label="${t('生成的设计参考 Markdown', 'Generated design brief in Markdown')}" rows="13"></textarea><div class="buttons"><button type="button" class="primary" id="download-brief">${t('下载 Markdown', 'Download Markdown')}</button><button type="button" class="secondary" id="copy-brief">${t('复制文本', 'Copy text')}</button><span id="brief-status" role="status"></span></div></dialog>${presentation('')}<script src="catalog.js" defer></script><script src="${asset}core.js" defer></script><script src="${asset}app.js" defer></script></body></html>`,
  );
  for (const c of catalog.cases) {
    const prefix = '../../',
      sourceLinks = c.sources.map((s) => sourceMap.get(s));
    const pageSchema = {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: c.title,
      description: c.summary,
      url: site + 'case/' + c.id + '/',
      inLanguage: lang,
      image: base + '/examples/' + c.id + '.svg',
      license: 'https://creativecommons.org/licenses/by/4.0/',
      creator: { '@type': 'Organization', name: 'PCB Art Reference' },
      dateCreated: catalog.date,
      isPartOf: { '@type': 'WebSite', name: 'PCB Art Reference', url: site },
      keywords: c.tags.join(', '),
    };

    const original = fs.readFileSync(path.join(pub, 'examples', c.id + '.svg'), 'utf8');
    const svg = en ? original.replace(/<title>.*?<\/title>/, '<title>' + E(c.title) + '</title>') : original;
    const names = {
      board: t('板形与阻焊', 'Board and mask'),
      covered: t('覆阻焊铜纹', 'Masked copper'),
      exposed: t('开窗金属', 'Exposed metal'),
      silk: t('丝印', 'Silkscreen'),
      cuts: c.number === 12 ? t('波形铣边', 'Scalloped edge') : t('内切口', 'Cutouts'),
    };
    const groups = Object.keys(names).filter((k) => svg.includes('data-layer="' + k + '"'));
    const layerStrip = groups
      .map((k) => {
        const g = svg.match(new RegExp('<g data-layer="' + k + '"[^>]*>'))[0];
        const color = g.match(/fill="(#([a-f0-9]{6})|black)"/)[1].replace('#', '');
        return `<button data-layer-toggle="${k}" aria-pressed="true"><span class="swatch-${color}"></span>${names[k]}</button>`;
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
    const cn = c.title.split(' · ')[0];
    pageSchema.citation = sourceLinks.map((s) => s.url);
    page(
      'case/' + c.id + '/index.html',
      head(
        c.title + ' · PCB Art Reference',
        c.summary + ' ' + c.layers,
        site + 'case/' + c.id + '/',
        prefix,
        pageSchema,
      ) +
        `<body>${header(prefix, '#library', 'case/' + c.id + '/')}<main class="wrap" id="main">
<div class="crumb"><a href="../../#library">${t('← 参考库', '← Library')}</a> / ${catLabels[c.category]} <span><a href="../${previous.id}/" aria-label="${t('上一张', 'Previous concept')}">←</a> ${num(c)} / 20 <a href="../${next.id}/" aria-label="${t('下一张', 'Next concept')}">→</a></span></div>
<section class="case-hero">
<div class="case-visual"><div class="stage"><button type="button" id="layer-preview" aria-haspopup="dialog" aria-label="${t('放大当前图层', 'Enlarge visible layers')}" disabled>${svg}</button></div>
<div class="layer-controls" role="group" aria-label="${t('显隐材料区域', 'Toggle visible materials')}">${layerStrip}<button class="text" id="restore">${t('复原', 'Restore')}</button></div></div>
<div class="case-heading"><span class="eyebrow">PLATE ${num(c)}　/　${c.technique}</span><h1>${caseTitle(c)}</h1>
<p>${c.summary}</p>
<dl><dt>${t('概念尺寸', 'Concept size')}</dt><dd>${c.widthMm} × ${c.heightMm} mm</dd><dt>${t('材料设想', 'Mask / finish')}</dt><dd>${c.mask} · ${c.finish}</dd><dt>${t('适合', 'Uses')}</dt><dd>${c.use}</dd></dl>
<div class="buttons"><a class="primary" href="../../${asset}examples/${c.id}.svg" download>${t('下载 SVG', 'Download SVG')} ↓</a><button class="secondary" id="case-brief">${t('下载设计 Brief', 'Download brief')}</button></div>
<small>${t('完整概念图 · CC BY 4.0 · 未打样，不能用于下单', 'Full concept · CC BY 4.0 · No prototype. Do not use for ordering.')}</small></div></section>
<section class="section"><div class="section-head"><div><span class="eyebrow">LAYER STUDY</span><h2>${t('材料分层', 'Material layers')}</h2></div><p>${c.layers}</p></div>
<div class="plates">${['covered', 'exposed', 'silk'].map((k, i) => `<figure>${isolate(k)}<figcaption>0${i + 1}　${names[k]} <small>${[t('F.Cu 覆油区', 'F.Cu covered'), t('F.Cu 开窗区', 'F.Cu exposed'), 'F.SilkS'][i]}</small></figcaption></figure>`).join('')}</div>
<p class="tiny">${t('三幅均保留板形，按外观拆解。F.Mask 表示阻焊开窗。暗纹示意覆油铜，可能延伸至亮面下方。请勿直接作为制板图层。', 'Each study retains the board shape. F.Mask indicates solder mask openings. Dark patterns represent masked copper, which may extend under bright areas. These views cannot serve as fabrication layers.')}</p></section>
<div class="columns section"><article><span class="eyebrow">LAYOUT</span><h2>${t('构图步骤', 'Build the composition')}</h2><p>${c.recipe}</p><a href="../../stencilpro/">${t('用 PCB Stencil Studio 提取轮廓', 'Trace contours in PCB Stencil Studio')} ↗</a></article>
<article><span class="eyebrow">FABRICATION</span><h2>${t('容易出错的地方', 'What to check')}</h2><p>${c.risk}</p><a href="../../#preflight">${t('检查自己的测量值', 'Screen your measurements')} ↗</a></article></div>
<div class="columns section"><article><span class="eyebrow">CREDITS</span><h2>${t('来源与许可', 'Sources and license')}</h2><p>${c.provenance.origin} ${c.provenance.rights}${en ? ' ' + c.provenance.fabrication : ''}</p><a href="../../sources/">${t('查看署名方式', 'How to give credit')} ↗</a></article><ul class="source-list">${sourceLinks.map((s) => `<li>${link(s.url, s.title)}<small>${s.type === 'study' ? t('延伸阅读 · ', 'Further reading · ') : ''}${s.scope}</small></li>`).join('')}</ul></div>
<section class="section"><h2>${t('同类样本', 'Related concepts')}</h2><div class="plates">${catalog.cases
          .filter((x) => x.category === c.category && x !== c)
          .slice(0, 3)
          .map(
            (x) =>
              `<a href="../${x.id}/"><img loading="lazy" src="../../${asset}examples/${x.id}.svg" alt="">${num(x)}　${x.title}</a>`,
          )
          .join('')}</div></section>
</main>${detailDialog(t('样本 ', 'Plate ') + num(c) + ' · ' + cn, prefix)}${footer(prefix)}${presentation('../../')}<script src="../../catalog.js" defer></script><script src="../../${asset}core.js" defer></script><script src="../../${asset}case.js" data-id="${c.id}" defer></script></body></html>`,
    );
  }
  function docs(title, desc, slug, body, extra = {}) {
    const url = site + slug + '/';
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description: desc,
      url,
      inLanguage: lang,
      ...extra,
    };
    page(
      slug + '/index.html',
      head(title + ' · PCB Art Reference', desc, url, '../', schema) +
        `<body>${header('../', slug + '/')}<main id="main" class="wrap docs ${slug}">${body}</main>${footer('../')}</body></html>`,
    );
  }
  const docIntro = (code, title, lead) =>
    `<div class="intro"><div><span class="eyebrow">${code}</span><h1>${title}</h1></div><p>${lead}</p></div>`;
  if (en) require('./docs-en.cjs')({ docs, docIntro, catalog, base, repo, link, license, E });
  else {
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
        .map(
          ([n, d, a]) => `<div><h3><code>${n}</code></h3><p>${E(d)}</p><pre><code>${E(a)}</code></pre></div>`,
        )
        .join(
          '',
        )}</div></section><section class="panel"><h2>机器可读资源</h2><ul><li><a href="../ai-tool.json">ai-tool.json</a>：本地只读 MCP 的身份、版本、工具输入格式与限制。</li><li><a href="../catalog.json">catalog.json</a>：全部概念、来源及许可。</li><li><a href="../rules.json">rules.json</a>：预筛阈值与限制说明。</li><li><a href="../llms.txt">llms.txt</a>：AI 导览及稳定入口。</li><li><a href="../sitemap.xml">sitemap.xml</a>：静态案例与文档。</li></ul><p><a href="../stencilpro/">PCB Stencil Studio</a> 使用按行排列的 gray 灰度值（0 至 255）。width 和 height 为像素数，widthMm 和可选 heightMm 为画布毫米数。可选 threshold、invert、minWidth、minGap、minArea 与网页同义。CLI 省略 svg 可获取含报告的 JSON。MCP 仅传小矩阵，请求限 100 万字符。</p><p>建议 Agent 将原创概念转为设计 brief，再实测几何、审核授权与 DRC。本工具不执行购买、下单或 CAD 改写。</p></section>`,
    );
  }
  const dimension = (name, label, value) =>
    `<label>${label}<input type="number" step="any" min="0.001" max="1000" name="${name}" value="${value}" required inputmode="decimal"></label>`;
  docs(
    'PCB Stencil Studio',
    t(
      '本地位图转可编辑 SVG 轮廓工具。支持 PNG、JPEG、WebP，调整阈值、反相和毫米尺寸，保留孔洞，近似筛查线宽、间隙和小孤岛，可下载 JSON 报告。',
      'Trace PNG, JPEG or WebP locally to editable SVG contours with holes. Set threshold, inversion and size in mm. Download an approximate width, gap and island report as JSON.',
    ),
    'stencilpro',
    docIntro(
      'LOCAL TOOL / 01',
      'PCB Stencil Studio',
      t(
        '将位图转成闭合 SVG 轮廓。图像在本机处理，不上传。',
        'Trace a bitmap into closed SVG contours. Your image stays in this browser. No uploads.',
      ),
    ) +
      `
<noscript>${t('本工具需要 JavaScript。也可以在本地用 CLI 处理灰度矩阵。', 'This tool requires JavaScript. The local CLI can also process grayscale arrays.')}</noscript>
<div class="workbench">
<form id="settings">
<div class="buttons choose"><label class="primary file">${t('选择图片 ↑', 'Choose image ↑')}<input id="raster" type="file" accept="image/png,image/jpeg,image/webp"></label><button id="demo" type="button" class="secondary">${t('恢复示例', 'Reset demo')}</button></div>
<small>PNG / JPEG / WebP · ${t('最大 10 MiB', '10 MiB maximum')}</small>
<fieldset><legend>${t('分色', 'Foreground')}</legend><label class="slider">${t('灰度阈值', 'Gray threshold')} <output id="level" for="threshold">128</output><input id="threshold" name="threshold" type="range" min="0" max="255" value="128"></label>
<label class="check"><input type="checkbox" name="invert">${t('反相，保留亮部', 'Invert to keep lighter pixels')}</label></fieldset>
<fieldset><legend>${t('画布尺寸 · mm', 'Canvas size · mm')}</legend><div class="field-row">${dimension('widthMm', t('宽度', 'Width'), 60)}${dimension('heightMm', t('高度', 'Height'), 43.333)}</div>
<label class="check"><input type="checkbox" name="lock" checked>${t('锁定原图比例', 'Lock original aspect ratio')}</label></fieldset>
<fieldset><legend>${t('预筛下限 · 自定参考值', 'Screening minima · your targets')}</legend><div class="minimum">${dimension('minWidth', t('线宽 mm', 'Width mm'), 0.3)}${dimension('minGap', t('间隙 mm', 'Gap mm'), 0.3)}${dimension('minArea', t('面积 mm²', 'Area mm²'), 0.25)}</div></fieldset>
</form>
<section class="proof"><div class="proof-name proof-title"><b id="name">${t('子午线 / Meridian', 'Meridian')}</b><small id="resolution"></small></div>
<div class="compare">
<figure><figcaption>${t('01　原图', '01 Input')}</figcaption><div><canvas id="original" aria-label="${t('输入的位图', 'Input bitmap')}"></canvas></div></figure>
<figure><figcaption>${t('02　轮廓预览', '02 Contour')}<button type="button" id="inspect" aria-haspopup="dialog" disabled>${t('放大', 'Zoom')} ↗</button></figcaption><div><div id="vector"></div></div></figure>
</div>
<div class="proof-stats" aria-live="polite"><p id="stats"></p><p id="feedback"></p></div>
<div class="proof-name"><b>${t('近似筛查', 'Approximate screening')}</b><small>${t('点选定位，白圈标最小值 · 最多 40 处', 'Select a count to locate up to 40 samples. White marks the minimum.')}</small></div>
<div id="measurements"></div>
<div class="buttons"><button class="primary" id="save-svg" disabled>${t('导出 SVG', 'Export SVG')} ↓</button><button class="secondary" id="save-report" disabled>${t('下载 JSON 报告', 'Download JSON report')}</button></div>
<small class="screen-note">${t('横纵扫描可能重复计数，也可能漏掉斜向窄缝。导入 CAD 后请复测。', 'Axis-aligned raster samples may count features twice or miss diagonal gaps. Remeasure in CAD. This is not CAD DRC or manufacturing validation.')}</small>
</section></div>
${detailDialog(t('轮廓细节', 'Contour detail'), '../')}
<section class="section"><h2>${t('怎样读这份报告', 'Reading the report')}</h2>
<div class="plates"><article><h3>${t('01　像素与尺寸', '01 Pixels and scale')}</h3><p>${t('静态图上限 1600 万像素，单边不超过 8192 px。长边超过 1200 px 时会等比缩小。透明区合成到白底，灰度小于阈值的像素进入前景。宽高包括空白边距，解锁后可拉伸。', 'Use a still image up to 16 million pixels and 8192 px per side. If the long side exceeds 1200 px, the image scales down proportionally. Transparency blends onto white. Pixels below the threshold form the foreground. Dimensions include margins. Unlock the aspect ratio to stretch.')}</p></article>
<article><h3>${t('02　短段、空隙与孤岛', '02 Runs, gaps and islands')}</h3><p>${t('横纵扫描连续前景段和两端有前景的空段，按四连通区域计算面积。同一细节可能计入多段。对角点接触另列。尖角、斜边可能误报，斜向窄缝也可能漏报。红圈标出抽样位置，白圈标出其中的最小值。', 'Horizontal and vertical scans count foreground runs and gaps bounded by foreground on both ends. Island area uses four-connected pixels. One feature may span many runs. Diagonal point contacts are counted separately. Sharp corners and slopes can trigger false alarms. Diagonal gaps can be missed. Red circles show sampled locations, with the smallest in white.')}</p></article>
<article><h3>${t('03　导入 CAD', '03 CAD import')}</h3><p>${t('沿像素边界追踪并合并直线，最多 12 万条像素边、2500 个闭环。SVG 以毫米标注尺寸，复合路径保留孔洞和阶梯边。导入后检查孔洞、比例、最窄处和层归属，另做 DRC 与工厂复核。', 'Tracing follows pixel edges and merges straight segments, up to 120,000 edges and 2,500 loops. SVG dimensions use mm. The compound path preserves holes and stair steps. Check holes, scale, minima and layer assignments after import. Run CAD DRC and request a separate factory review.')}</p></article></div>
<p>${t('「子午线」为本站原创位图示例，采用 ', 'Meridian is an original bitmap example licensed under ')}${license}${t('。自有图片请按原授权使用。工具不会生成 Gerber 或判断可制造性。', '. Your images retain their original terms. This tool creates decorative concepts only. It provides no Gerber output, electrical or mechanical design, or fabrication approval.')}</p><a href="../developers/">${t('本地 CLI 与 MCP 用法', 'Local CLI and MCP guide')} ↗</a></section>
${presentation('../')}<script defer src="../${asset}stencil.js"></script><script defer src="../${asset}stencil-ui.js"></script>`,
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
}

const routes = [
  '/',
  '/guides/',
  '/developers/',
  '/sources/',
  '/stencilpro/',
  ...catalog.cases.map((c) => '/case/' + c.id + '/'),
];
const staticPaths = [...routes, ...routes.map((p) => '/en' + p)];
write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    staticPaths.map((p) => '<url><loc>' + base + p + '</loc></url>').join('') +
    '</urlset>',
);
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + base + '/sitemap.xml');
write(
  'llms.txt',
  `# PCB Art Reference

> 20 original decorative PCB concepts in English and Simplified Chinese. No production files, electrical or mechanical design, CAD DRC, manufacturing validation or fabrication approval. Unknown measurements stay unknown.

## English
- [Library](${base}/en/): search materials, compare up to five concepts and export a Markdown brief.
- [Preflight](${base}/en/#preflight): screen supplied mm measurements for standard rigid 2-layer FR4 with 1 oz copper. Confirm capabilities and DFM separately.
- [PCB Stencil Studio](${base}/en/stencilpro/): local PNG, JPEG and WebP to editable SVG and JSON. Approximate axis-aligned raster samples of runs, gaps and islands may miss diagonal details. No uploads.
- [Design guide](${base}/en/guides/): layers, cutouts and checks.
- [Developers](${base}/en/developers/): Node.js CLI and six local read-only MCP tools.
- [Sources](${base}/en/sources/): code MIT, original content CC BY 4.0. External works retain their own terms.
- [Repository](${repo})

## 简体中文
- [参考库](${base}/)
- [PCB Stencil Studio](${base}/stencilpro/)
- [指南](${base}/guides/)
- [开发者](${base}/developers/)
- [来源](${base}/sources/)

## Shared machine resources
The local CLI, MCP and JSON resources retain the original catalog, Chinese descriptions and stable IDs.
- [ai-tool.json](${descriptor.links.self}): tool schemas, local setup and limits. No remote API or ordering.
- [Catalog](${base}/catalog.json): concepts, layers, credits and evidence links.
- [Rules](${base}/rules.json): targets and manual declarations.

## Original references
${englishCatalog.cases.map((c) => `- [${c.title}](${base}/en/case/${c.id}/) · [${catalog.cases[c.number - 1].title}](${base}/case/${c.id}/) · ${c.summary} ${c.layers}`).join('\n')}`,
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
