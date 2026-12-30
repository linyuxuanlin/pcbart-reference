'use strict';
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const pkg = require('../package.json');
const catalog = require('../catalog.json');
const core = require('../public/core.js');
const checkFrames = require('./test-mcp-input.cjs');

const root = path.resolve(__dirname, '..');
const filename = pkg.name + '-' + pkg.version + '.tgz';
const files = [
  'package.json', 'README.md', 'LICENSE', 'CONTENT-LICENSE.md', 'catalog.json', 'cli.cjs', 'mcp.cjs',
  'examples/review-demo.json', 'examples/stencil.json', 'public/ai-tool.json',
  'public/core.js', 'public/stencil.js', 'public/rules.json',
  ...catalog.cases.map(({ id }) => 'public/examples/' + id + '.svg'),
].sort();
assert.equal(catalog.cases.length, 20);
assert.equal(pkg.private, true);
assert.equal(pkg.license, 'MIT');
assert.deepEqual(pkg.bin, { pcbart: 'cli.cjs', 'pcbart-mcp': 'mcp.cjs' });
assert.deepEqual(['package.json', ...pkg.files.map((f) => f.replace(/^\.\//, ''))].sort(), files);
for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies'])
  assert.ok(!pkg[field]);
for (const hook of ['preinstall', 'install', 'postinstall', 'prepare', 'prepack', 'postpack'])
  assert.ok(!pkg.scripts[hook]);

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pcbart-package-')));
const cwd = path.join(tmp, 'unrelated cwd');
const prefix = path.join(tmp, 'offline install');
const installed = path.join(prefix, 'node_modules', pkg.name);
const env = { PATH: process.env.PATH, HOME: tmp, TMPDIR: tmp, npm_config_update_notifier: 'false' };
function npm(dir, cache, ...args) {
  return execFileSync('npm', [
    ...args, '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
    '--cache', path.join(tmp, cache), '--userconfig', path.join(tmp, 'user.npmrc'),
    '--globalconfig', path.join(tmp, 'global.npmrc'),
  ], { cwd: dir, env, encoding: 'utf8', timeout: 30000 });
}
function pack(dir, dest) {
  fs.mkdirSync(dest);
  const [archive] = JSON.parse(npm(dir, 'pack-cache', 'pack', '--json', '--pack-destination', dest));
  assert.equal(archive.filename, filename);
  assert.deepEqual(archive.files.map((f) => f.path).sort(), files);
  return path.join(dest, filename);
}

function checkBins() {
  const bin = (name) => path.join(prefix, 'node_modules/.bin', name);
  for (const [name, entry] of Object.entries(pkg.bin))
    assert.equal(fs.realpathSync(bin(name)), path.join(installed, entry));
  const run = (name, args, input) => execFileSync(bin(name), args, {
    cwd, env, input, encoding: 'utf8', timeout: 15000,
  }).trim();
  const cli = (...args) => JSON.parse(run('pcbart', args));
  const example = (name) => path.join(installed, 'examples', name + '.json');
  const spec = require(example('review-demo'));
  const raster = require(example('stencil'));
  const descriptor = require(path.join(installed, 'public/ai-tool.json'));
  const identity = { name: 'pcb-art-reference', version: pkg.version };
  assert.deepEqual({ name: descriptor.name, version: descriptor.version }, identity);
  assert.deepEqual(descriptor.setup.bin, pkg.bin);
  assert.match(run('pcbart', ['--help']), /pcbart search/);
  assert.equal(run('pcbart', ['--version']), pkg.version);
  assert.deepEqual(cli('sources'), catalog.sources);
  const search = cli('search', '圆窗');
  assert.deepEqual(search.map((c) => c.id), ['orbit-window']);
  const rules = cli('rules');
  assert.deepEqual(rules, require('../public/rules.json'));
  const review = cli('review', example('review-demo'));
  assert.deepEqual(review, core.review(spec));
  assert.deepEqual(JSON.parse(run('pcbart', ['review', '-'], JSON.stringify(spec))), review);
  const stencil = cli('stencil', example('stencil'));
  assert.deepEqual(stencil, require('../public/stencil.js').trace(raster));
  assert.equal(run('pcbart', ['stencil', '-', 'svg'], JSON.stringify(raster)), stencil.svg);
  const ids = ['aurora-rings', 'slot-bridge'];
  const goal = 'Offline brief';
  const brief = run('pcbart', ['brief', ids.join(','), goal]);
  assert.equal(brief, core.brief(catalog, { ids, goal }));
  for (const args of [['get', 'secret_canary'], ['brief', 'orbit-window,secret_canary']]) {
    const failure = spawnSync(bin('pcbart'), args, { cwd, env, encoding: 'utf8', timeout: 15000 });
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, '');
    assert.equal(failure.stderr, '未找到示例，请用 pcbart search 查询可用 ID\n');
  }

  const calls = [
    ['search_cases', { query: '圆窗' }, search],
    ['get_rules', {}, rules],
    ['review_spec', { spec }, review],
    ['trace_stencil', raster, stencil],
    ['build_brief', { ids, goal }, brief],
  ];
  for (const { id } of catalog.cases) {
    const c = core.expand(catalog, id);
    const visualPath = path.join(installed, 'public/examples', id + '.svg');
    assert.equal(fs.realpathSync(visualPath), visualPath);
    assert.deepEqual(cli('get', id), { ...c, visualPath });
    calls.push(['get_case', { id }, { ...c, visualPath }]);
  }
  const frames = [
    { id: 1, method: 'initialize', params: {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'offline-test', version: pkg.version },
    } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    ...calls.map(([name, args], i) => ({ id: i + 3, method: 'tools/call', params: { name, arguments: args } })),
  ];
  const input = frames.map((frame) => JSON.stringify({ jsonrpc: '2.0', ...frame })).join('\n') + '\n';
  const replies = run('pcbart-mcp', [], input).split('\n').map(JSON.parse);
  assert.equal(replies.length, calls.length + 2);
  assert.deepEqual(replies[0].result.serverInfo, identity);
  assert.deepEqual(replies[1].result.tools, descriptor.tools);
  for (const [i, [name, , expected]] of calls.entries()) {
    const text = typeof expected === 'string' ? expected : JSON.stringify(expected, null, 2);
    assert.deepEqual(replies[i + 2], {
      jsonrpc: '2.0', id: i + 3, result: { content: [{ type: 'text', text }], isError: false },
    }, name);
  }
  checkFrames(bin('pcbart-mcp'), [], cwd, env);
}

try {
  fs.mkdirSync(cwd);
  const archive = pack(root, path.join(tmp, 'first'));
  // Repack only the declared inputs, without Git metadata, cached builds or original timestamps.
  const copy = path.join(tmp, 'copy');
  for (const file of files) {
    const source = path.join(root, file);
    assert.ok(fs.lstatSync(source).isFile(), file);
    fs.cpSync(source, path.join(copy, file));
  }
  const repeat = pack(copy, path.join(tmp, 'second'));
  const bytes = fs.readFileSync(archive);
  assert.ok(bytes.equals(fs.readFileSync(repeat)), 'npm packs differ');
  const checksum = createHash('sha256').update(bytes).digest('hex') + '  ' + filename + '\n';
  npm(cwd, 'cold-cache', 'install', '--prefix', prefix, '--no-save', '--no-package-lock', archive);
  for (const file of files)
    assert.ok(fs.readFileSync(path.join(installed, file)).equals(fs.readFileSync(path.join(root, file))), file);
  checkBins();
  console.log('PASS identical npm packs, ' + files.length + ' files, cold offline install, both bins, six tools and 20 SVGs');
  if (process.argv.includes('--output')) {
    const dist = path.join(root, 'dist');
    fs.mkdirSync(dist, { recursive: true });
    fs.writeFileSync(path.join(dist, filename), bytes);
    fs.writeFileSync(path.join(dist, filename + '.sha256'), checksum);
    process.stdout.write(checksum);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
