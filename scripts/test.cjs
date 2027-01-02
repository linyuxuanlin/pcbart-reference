const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { spawnSync } = require('node:child_process');
const catalog = require('../catalog.json'),
  core = require('../public/core.js');
const root = path.join(__dirname, '..'),
  run = (...args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
assert.equal(catalog.cases.length, 20);
assert.equal(new Set(catalog.cases.map((c) => c.id)).size, 20);
assert.equal(catalog.sources.length, 8);
const sourceIds = new Set(catalog.sources.map((s) => s.id));
for (const c of catalog.cases) {
  assert.ok(c.sources.every((id) => sourceIds.has(id)));
  assert.equal(c.provenance.type, 'original-concept');
  const svg = fs.readFileSync(path.join(root, 'public/examples', c.id + '.svg'), 'utf8');
  assert.match(svg, /<svg /);
  assert.match(svg, /data-layer="board"/);
  assert.ok(!/<script|<image|https?:\/\/(?!www.w3.org)/.test(svg));
  assert.ok(fs.existsSync(path.join(root, 'public/case', c.id, 'index.html')));
}
assert.equal(core.search(catalog, { query: 'ENIG 露铜' }).length > 0, true);
assert.equal(core.search(catalog, { query: '03' })[0].id, 'prism-facets');
assert.equal(core.search(catalog, { query: '圆窗' })[0].id, 'orbit-window');
assert.equal(core.search(catalog, { category: '切割' }).length, 4);
assert.equal(core.search(catalog, { query: 'z-no-match-x' }).length, 0);
const r = core.review(require('../examples/review-demo.json'));
assert.equal(r.checks.find((c) => c.id === 'exposedWidth').status, 'review');
assert.equal(r.checks.find((c) => c.id === 'copperEdge').status, 'pass');
assert.equal(r.checks.find((c) => c.id === 'copperVcut').status, 'na');
assert.equal(r.checks.find((c) => c.id === 'cornerRadius').status, 'review');
assert.ok(r.counts.unknown > 0);
assert.equal(core.review({}).checks.find((c) => c.id === 'copperWidth').status, 'unknown');
assert.equal(
  core
    .review({ profile: 'other', measurements: { copperWidth: 1 } })
    .checks.find((c) => c.id === 'copperWidth').status,
  'unknown',
);
assert.throws(() => core.review({ measurements: { copperWidth: -1 } }));
assert.match(core.brief(catalog, { ids: ['aurora-rings', 'slot-bridge'] }), /F.Cu/);
let cli = run('cli.cjs', 'get', 'aurora-rings');
assert.equal(cli.status, 0);
assert.equal(JSON.parse(cli.stdout).id, 'aurora-rings');
cli = run('cli.cjs', 'review', 'examples/review-demo.json');
assert.equal(cli.status, 0);
assert.deepEqual(JSON.parse(cli.stdout).counts, r.counts);
let msgs = [
  {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '0.1' } },
  },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  ...['search_cases', 'get_case', 'get_rules', 'review_spec', 'build_brief'].map((name, i) => ({
    jsonrpc: '2.0',
    id: i + 3,
    method: 'tools/call',
    params: {
      name,
      arguments: [
        { query: '圆窗', category: '切割', limit: 1 },
        { id: 'orbit-window' },
        {},
        { spec: require('../examples/review-demo.json') },
        { ids: ['slot-bridge'], goal: 'Test brief' },
      ][i],
    },
  })),
  {
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'review_spec', arguments: { spec: { measurements: { copperWidth: -1 } } } },
  },
];
msgs.push({
  jsonrpc: '2.0',
  id: 9,
  method: 'tools/call',
  params: { name: 'trace_stencil', arguments: require('../examples/stencil.json') },
});
const descriptor = require('../public/ai-tool.json');
const lineLimit = descriptor.limits.maxRequestLineUtf16CodeUnits;
assert.equal(lineLimit, 1000000);
const ping = '{"jsonrpc":"2.0","method":"ping","id":'.padEnd(lineLimit - 3) + '10}';
const recovery = JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'ping' });
const mcp = spawnSync(process.execPath, [path.join(root, 'mcp.cjs')], {
  cwd: __dirname,
  input: [...msgs.map((x) => JSON.stringify(x)), ping, ping + ' ', recovery, ''].join('\n'),
  encoding: 'utf8',
  timeout: 10000,
});
assert.equal(mcp.status, 0, mcp.stderr);
const outputs = mcp.stdout.trim().split('\n').map(JSON.parse);
assert.deepEqual(outputs.map((o) => o.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null, 11]);
assert.deepEqual(outputs[9].result, {});
assert.equal(outputs[10].error.message, 'Request too large');
assert.deepEqual(outputs[11].result, {});
const { serverInfo } = outputs[0].result;
assert.deepEqual(serverInfo, { name: 'pcb-art-reference', version: require('../package.json').version });
assert.deepEqual({ name: descriptor.name, version: descriptor.version }, serverInfo);
assert.deepEqual(descriptor.tools, outputs[1].result.tools);
assert.deepEqual(descriptor.tools.map((t) => t.name).sort(), [
  'build_brief', 'get_case', 'get_rules', 'review_spec', 'search_cases', 'trace_stencil',
]);
for (const tool of descriptor.tools) {
  assert.equal(tool.inputSchema.type, 'object');
  assert.equal(tool.inputSchema.additionalProperties, false);
  assert.equal(tool.annotations.readOnlyHint, true);
}
function toolText(id) {
  const { result } = outputs[id - 1];
  assert.equal(result.isError, false);
  return result.content[0].text;
}
assert.deepEqual(JSON.parse(toolText(3)).map((c) => c.id), ['orbit-window']);
const example = JSON.parse(toolText(4));
assert.equal(example.id, 'orbit-window');
assert.equal(example.visualPath, path.join(root, 'public/examples/orbit-window.svg'));
assert.deepEqual(JSON.parse(toolText(5)), require('../public/rules.json'));
assert.deepEqual(JSON.parse(toolText(6)), r);
assert.match(toolText(7), /Test brief[\s\S]*\[slot-bridge\]/);
assert.equal(outputs[7].result.isError, true);
require('./test-discovery.cjs');
require('./test-mcp-input.cjs')();
const sitemap = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');
assert.equal((sitemap.match(/<loc>/g) || []).length, 50);
assert.ok(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').includes('aurora-rings'));
console.log(
  'PASS catalog, original SVG assets, source/license fields, search, measurement rules incl unknown/unsupported, CLI, six MCP tools, and 50 crawlable pages',
);
const stencil = JSON.parse(toolText(9));
assert.equal(stencil.report.holes, 1);
assert.equal(run('cli.cjs', 'stencil', 'examples/stencil.json', 'svg').stdout.trim(), stencil.svg);
assert.deepEqual(JSON.parse(run('cli.cjs', 'stencil', 'examples/stencil.json').stdout), stencil);
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
assert.equal(new Set(urls).size, 50);
for (const u of urls) {
  const html = fs.readFileSync(path.join(root, 'public', new URL(u).pathname, 'index.html'), 'utf8');
  assert.ok(html.includes('rel="canonical" href="' + u + '"'));
  assert.ok(html.includes('name="description"'));
  assert.ok(JSON.parse(html.match(/application\/ld\+json">(.*?)<\/script>/)[1]));
  assert.ok(html.includes('<h1>'));
}
for (const c of catalog.cases) {
  const svg = fs.readFileSync(path.join(root, 'public/examples', c.id + '.svg'), 'utf8');
  assert.match(svg, /CC BY 4\.0/);
  assert.ok(!/gradient|NaN|undefined/i.test(svg));
  assert.ok(c.use && c.technique && c.recipe.includes('mm'));
}
require('./test-stencil.cjs');
require('./test-bilingual.cjs');
