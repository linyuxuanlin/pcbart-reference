'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const raw = read('public/ai-tool.json');
const d = JSON.parse(raw);
assert.equal(raw, JSON.stringify(d, null, 2) + '\n');
assert.equal(d.schemaVersion, 1);
assert.equal(d.protocol, 'MCP');
assert.equal(d.transport, 'stdio');
assert.equal(d.localOnly, true);
assert.equal(d.readOnly, true);
assert.equal(d.remoteApi, false);
assert.equal(d.uploads, false);
assert.equal(d.automaticOrdering, false);
assert.equal(d.setup.packageName, 'pcbart-reference');
assert.equal(d.setup.private, true);
assert.deepEqual(d.setup.bin, require('../package.json').bin);
assert.deepEqual(d.setup.installedClientConfig, {
  mcpServers: { pcbart: { command: '/absolute/path/to/pcbart-mcp', args: [] } },
});
assert.deepEqual(d.setup.clientConfig, {
  mcpServers: { pcbart: { command: 'node', args: ['/absolute/path/pcbart-reference/mcp.cjs'] } },
});
assert.ok(!raw.includes(root) && !raw.includes(process.execPath));
assert.doesNotMatch(raw, /file:|\/(Users|home|private|var|tmp|opt|usr)\/|[A-Z]:\\|visualPath|node_modules/i);
assert.match(d.limits.screening, /Gerber.*CAD.*DRC.*DFM.*production/);
assert.equal(d.limits.review_spec.profile, require('../public/rules.json').profile.id);
assert.equal(d.limits.trace_stencil.maxPixelEdges, 120000);
assert.equal(d.limits.trace_stencil.maxContours, 2500);
assert.equal(d.limits.trace_stencil.maxSamplesPerCheck, 40);

const base = 'https://pcbart.wiki-power.com';
for (const [key, route] of Object.entries({
  self: '/ai-tool.json',
  homepage: '/',
  documentation: '/developers/',
  catalog: '/catalog.json',
  rules: '/rules.json',
  sources: '/sources/',
})) {
  assert.equal(d.links[key], base + route);
  assert.ok(fs.statSync(path.join(root, 'public', route, route.endsWith('/') ? 'index.html' : '')).isFile());
}
for (const { url } of [d.licenses.code, d.licenses.originalContent]) {
  assert.equal(new URL(url).protocol, 'https:');
  assert.ok(read('public/sources/index.html').includes('href="' + url + '"'));
}
const guide = read('public/developers/index.html');
const href = guide.match(/href="([^"]*ai-tool\.json)"/)[1];
assert.equal(new URL(href, d.links.documentation).href, d.links.self);
for (const file of ['README.md', 'public/llms.txt']) assert.ok(read(file).includes('](' + d.links.self + ')'));
for (const file of ['mcp.cjs', 'cli.cjs', 'package.json', 'scripts', '.git', 'node_modules'])
  assert.ok(!fs.existsSync(path.join(root, 'public', file)), file);

// Start with no generated files. Check a second checkout path and unrelated cwd
// without overwriting stale outputs or relying on Git, npm, a server or the network.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pcbart-build-'));
try {
  for (const file of [
    'mcp.cjs', 'catalog.json', 'package.json', 'public/core.js', 'public/stencil.js',
    'scripts/catalog-en.cjs', 'scripts/docs-en.cjs', 'public/presentation-en.js',
    'scripts/ai-tool.cjs', 'scripts/build-gallery.cjs', 'scripts/build-site.cjs',
  ]) {
    fs.cpSync(path.join(root, file), path.join(dir, file));
  }
  for (const script of ['build-gallery.cjs', 'build-site.cjs'])
    execFileSync(process.execPath, [path.join(dir, 'scripts', script)], { cwd: __dirname, timeout: 15000 });
  function compare(file) {
    const built = path.join(dir, file);
    if (fs.statSync(built).isDirectory()) {
      for (const entry of fs.readdirSync(built)) compare(path.join(file, entry));
    } else {
      assert.ok(fs.readFileSync(built).equals(fs.readFileSync(path.join(root, file))), file + ' differs');
    }
  }
  for (const file of ['ai-tool.json', 'catalog.json', 'rules.json', 'llms.txt', 'developers/index.html'])
    assert.ok(fs.statSync(path.join(dir, 'public', file)).isFile());
  compare('public');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('PASS offline descriptor, public links, client placeholder and byte-identical clean static build');
