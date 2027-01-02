'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('../catalog.json');
const core = require('../public/core.js');
const stencil = require('../public/stencil.js');
const en = require('../public/presentation-en.js');
const english = require('./catalog-en.cjs')(catalog);
const read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
const noChinese = (s) => assert.doesNotMatch(s, /[\p{Script=Han}]|undefined|\[object Object\]/u);
const base = 'https://pcbart.wiki-power.com/';
const sitemap = read('sitemap.xml');
const guide = read('llms.txt');
const home = read('en/index.html');
const routes = [
  '',
  'guides/',
  'sources/',
  'developers/',
  'stencilpro/',
  ...catalog.cases.map((c) => 'case/' + c.id + '/'),
];
for (const route of routes) {
  const zh = base + route,
    eng = base + 'en/' + route;
  for (const prefix of ['', 'en/']) {
    const url = prefix ? eng : zh;
    const lang = prefix ? 'en' : 'zh-CN';
    const html = read(prefix + route + 'index.html');
    assert.ok(html.includes('<html lang="' + lang + '">'));
    assert.ok(html.includes('rel="canonical" href="' + url + '"'));
    assert.ok(html.includes('property="og:url" content="' + url + '"'));
    assert.ok(sitemap.includes('<loc>' + url + '</loc>'));
    assert.ok(guide.includes('](' + url + ')'));
    const schema = JSON.parse(html.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
    const page = schema['@graph']?.[0] || schema;
    assert.equal(page.inLanguage, lang);
    assert.equal(page.url, url);
    for (const [code, href] of [
      ['zh-CN', zh],
      ['en', eng],
      ['x-default', zh],
    ])
      assert.ok(html.includes('rel="alternate" hreflang="' + code + '" href="' + href + '"'));
    const switchURL = html.match(/<a class="language" [^>]*href="([^"]+)"/)[1];
    assert.equal(new URL(switchURL, url).href, prefix ? zh : eng);
    if (prefix) noChinese(html.replace('>中文</a>', '></a>'));
    for (const [, attr, value] of html.matchAll(/\b(src|href)="([^"]+)"/g)) {
      const target = new URL(value, url);
      if (attr === 'src') assert.equal(target.origin, new URL(base).origin);
      if (target.origin !== new URL(base).origin) continue;
      const file = target.pathname + (target.pathname.endsWith('/') ? 'index.html' : '');
      assert.ok(fs.existsSync(path.join(__dirname, '../public', file)), url + ' → ' + value);
      if (target.hash) assert.ok(read(file).includes('id="' + target.hash.slice(1) + '"'), value);
    }
  }
}
assert.equal((home.match(/data-case=/g) || []).length, 20);
assert.equal((read('en/guides/index.html').match(/class="lesson"/g) || []).length, 5);
for (const source of catalog.sources) assert.ok(read('en/sources/index.html').includes(source.url));
for (const tool of require('../public/ai-tool.json').tools)
  assert.ok(read('en/developers/index.html').includes(tool.name));
assert.deepEqual(require('../public/catalog.json'), catalog);
assert.equal(read('catalog.js'), 'window.PCB_ART_CATALOG = ' + JSON.stringify(catalog) + ';\n');
assert.deepEqual(JSON.parse(read('en/catalog.js').match(/ = (.*);/)[1]), english);
noChinese(JSON.stringify(english));
const numbers = (s) => s.match(/\d+(?:\.\d+)?/g)?.sort() || [];
for (const c of english.cases) {
  const zh = catalog.cases[c.number - 1];
  for (const k of ['id', 'number', 'finish', 'widthMm', 'heightMm', 'sources']) assert.deepEqual(c[k], zh[k]);
  assert.equal(c.title, zh.title.split(' · ')[1]);
  assert.equal(c.provenance.license, zh.provenance.license);
  const html = read('en/case/' + c.id + '/index.html');
  for (const k of ['summary', 'layers', 'use', 'risk', 'recipe', 'mask', 'technique', 'finish', 'title'])
    assert.ok(c[k] && html.includes(c[k]), c.id + ' ' + k);
  assert.ok(c.tags.length > 0);
  assert.deepEqual(numbers(c.recipe), numbers(zh.recipe), c.id);
  assert.equal(core.search(english, { query: '#' + c.number })[0].id, c.id);
  const brief = en.brief(core, english, { ids: [c.id] });
  noChinese(brief);
  for (const text of [
    c.layers,
    c.recipe,
    c.risk,
    c.id,
    c.mask,
    c.finish,
    '84 × 52 mm',
    'CC BY 4.0',
    'DRC',
    'DFM',
    'unknown',
  ])
    assert.ok(brief.includes(text));
  for (const id of c.sources) {
    const source = catalog.sources.find((s) => s.id === id);
    assert.ok(brief.includes(source.url) && html.includes(source.url));
  }
}
assert.deepEqual(
  core.search(english, { category: 'cutouts', query: 'circular window' }).map((c) => c.id),
  ['orbit-window'],
);
assert.equal(core.search(english, { query: 'starfield' })[0].id, 'pixel-field');
assert.equal(core.search(english, { query: 'transparent ENIG' })[0].id, 'clear-mask');
assert.equal(core.search(catalog, { category: '切割', query: '圆窗' })[0].id, 'orbit-window');
const brief = en.brief(core, english, {
  ids: ['orbit-window', 'river-lines'],
  goal: 'Panel',
  constraints: '40 mm',
});
assert.match(brief, /Panel[\s\S]*40 mm[\s\S]*\[orbit-window\][\s\S]*\[river-lines\]/);
assert.match(core.brief(catalog, { ids: ['orbit-window'] }), /设计参考任务/);
const complete = {
  measurements: Object.fromEntries(core.RULES.map((r) => [r.id, r.target])),
  manual: Object.fromEntries(core.MANUAL.map((r) => [r.id, true])),
  flags: { exposed: false },
  slotToolDiameter: 1.6,
  insideRadius: 0.8,
};
for (const spec of [
  {},
  require('../examples/review-demo.json'),
  complete,
  { profile: 'other', finish: 'HASL', measurements: { copperWidth: 1 } },
  { flags: { exposed: false, text: false, silk: false, slots: false, vcut: false } },
]) {
  const raw = core.review(spec);
  const localized = en.review(raw);
  assert.deepEqual(raw, core.review(spec));
  noChinese(JSON.stringify(localized));
  assert.deepEqual(localized.counts, raw.counts);
  assert.equal(localized.supported, raw.supported);
  assert.equal(localized.profile.id, raw.profile.id);
  assert.deepEqual(
    localized.checks.map((c) => c.id),
    raw.checks.map((c) => c.id),
  );
  assert.match(localized.disclaimer, /no fabrication approval.*DRC.*DFM/);
  for (const [i, c] of localized.checks.entries()) {
    const orig = raw.checks[i];
    assert.ok(c.message && c.group && c.label);
    assert.deepEqual(Object.keys(c), Object.keys(orig));
    for (const k of ['actual', 'target', 'unit', 'source', 'unless', 'status']) assert.equal(c[k], orig[k]);
    if (orig.reference) assert.deepEqual(numbers(c.reference), numbers(orig.reference), c.id);
  }
}
for (const rule of [...core.RULES, ...core.MANUAL]) assert.ok(home.includes(en.labels[rule.id]));
for (const gray of [
  [0, 255, 255, 0],
  [0, 0, 0, 0],
  [255, 255, 255, 255],
]) {
  const input = { width: 2, height: 2, gray };
  const raw = stencil.trace(input).report;
  const report = en.stencil(raw);
  noChinese(JSON.stringify(report));
  assert.match(report.disclaimer, /axis-aligned.*CAD DRC.*manufacturing validation/);
  assert.equal(report.warnings.length, raw.warnings.length);
  assert.match(report.warnings.join(' '), /Coarse sampling/);
  if (raw.cornerContacts) assert.match(report.warnings.join(' '), /contacts: 1.*zero/);
  assert.deepEqual(
    { ...report, warnings: raw.warnings, disclaimer: raw.disclaimer, method: raw.method },
    raw,
  );
  assert.deepEqual(raw, stencil.trace(input).report);
}
for (const [, msg] of read('stencil.js').matchAll(/throw Error\('([^']+)'\)/g))
  assert.ok(en.errors[msg], msg);
console.log(
  'PASS bilingual navigation, assets, metadata, briefs, rule parity, screening states and synthetic raster warnings',
);
