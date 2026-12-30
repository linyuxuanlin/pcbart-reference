'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const descriptor = require('../public/ai-tool.json');
const daemon = path.resolve(__dirname, '../mcp.cjs');
const requests = [];
const expectations = [{id: 1, expected: 'success'}]; // initialize is built per protocol version
function raw(line, id, expected = 'success') {
  requests.push(line);
  expectations.push({id, expected});
}
function req(method, params, expected, id = expectations.length + 1) {
  raw(JSON.stringify({jsonrpc:'2.0', id, method, ...(params === undefined ? {} : {params})}),
    expected === 'request-error' ? null : id, expected);
}
function call(name, args, expected = 'tool-error') {
  req('tools/call', {name, ...(args === undefined ? {} : {arguments:args})}, expected);
}
requests.push('{"jsonrpc":"2.0","method":"notifications/initialized"}');
req('tools/list', {}, 'success');
const valid = [
  ['search_cases', {limit:1, query:'圆窗'}, 'orbit-window'],
  ['search_cases', {limit:20, category:'all'}, 'orbit-window'],
  ['get_case', {id:'orbit-window'}, 'orbit-window'],
  ['get_rules', undefined, 'fr4-2l-1oz-screening'],
  ['review_spec', {spec:{profile:'fr4-2l-1oz-screening', measurements:{copperWidth:null}, slotToolDiameter:null, insideRadius:null, finish:null}}, 'unknown'],
  ['review_spec', {spec:{}}, 'unknown'],
  ['build_brief', {ids:['orbit-window'], goal:'synthetic gate'}, 'synthetic gate'],
  ['trace_stencil', {width:2,height:2,gray:[0,255,255,0],widthMm:2}, 'svg'],
];
for (const [name,args] of valid) call(name,args,'success');
const invalid = {
  trace_stencil: [
    {}, {width:0,height:1,gray:[0]}, {width:1201,height:1,gray:[0]}, {width:1.5,height:1,gray:[0]},
    {width:'1',height:1,gray:[0]}, {width:1,height:0,gray:[0]}, {width:1,height:1201,gray:[0]},
    {width:1,height:1,gray:[256]}, {width:1,height:1,gray:[-1]}, {width:1,height:1,gray:[0.5]},
    {width:1,height:1,gray:['0']}, {width:1,height:1,gray:null}, {width:1,height:1,gray:0},
    {width:1,height:1,gray:[0],threshold:-1}, {width:1,height:1,gray:[0],threshold:256},
    {width:1,height:1,gray:[0],invert:'false'}, {width:1,height:1,gray:[0],widthMm:0},
    {width:1,height:1,gray:[0],heightMm:1001}, {width:1,height:1,gray:[0],minWidth:'1'},
    {width:1,height:1,gray:[0],minGap:false}, {width:1,height:1,gray:[0],minArea:null},
  ],
  search_cases: [{limit:0},{limit:21},{limit:1.1},{limit:'1'},{limit:null},{query:1},{category:['all']},{category:'unknown'}],
  get_case: [{},{id:1},{id:null},{id:['orbit-window']}],
  get_rules: [{secret_canary_unsafe_path:true}],
  review_spec: [
    {},{spec:null},{spec:[]},{spec:{profile:null}},{spec:{finish:1}},{spec:{flags:null}},
    {spec:{flags:{silk:0}}},{spec:{flags:{not_a_flag:true}}},{spec:{manual:{fabConfirmed:'yes'}}},
    {spec:{manual:{bad:true}}},{spec:{measurements:{copperWidth:-1}}},{spec:{measurements:{copperWidth:'0.1'}}},
    {spec:{measurements:{bad:1}}},{spec:{measurements:[]}},{spec:{slotToolDiameter:-1}},{spec:{insideRadius:false}},
    {spec:{unexpected:true}},
  ],
  build_brief: [{},{ids:[]},{ids:['a','b','c','d','e','f']},{ids:'orbit-window'},{ids:[1]},{ids:['orbit-window'],goal:1},{ids:['orbit-window'],constraints:false}],
};
for (const {name} of descriptor.tools) {
  for (const args of [null, false, 0, [], 'unexpected', JSON.parse('{"__proto__":{"secret_canary_unsafe_path":true}}'), JSON.parse('{"constructor":true}'), ...invalid[name]]) call(name,args);
}
call('review_spec',{spec:JSON.parse('{"measurements":{"__proto__":{"copperWidth":0.1}}}')});
const id = expectations.length+1;
raw('{"jsonrpc":"2.0","id":'+id+',"method":"tools/call","params":{"name":"review_spec","arguments":{"spec":{"measurements":{"copperWidth":1e400}}}}}', id, 'tool-error');
for (const bad of [null, false, 1, [], 'unexpected']) req('tools/call',bad,'params-error');
for (const bad of [null, 1.5, -0.25, 2 ** 53, -(2 ** 53), false, [], {private:'secret_canary_unsafe_path'}]) {
  req('tools/call', {name:'get_case', arguments:{id:'orbit-window'}}, 'request-error', bad);
}
// Preserve the wire spelling. Serializing these numbers in JS would erase the defect.
const search = (token) => '{"jsonrpc":"2.0","id":' + token +
  ',"method":"tools/call","params":{"name":"search_cases","arguments":{"limit":1}}}';
for (const [token, collision] of [
  ['1.0000000000000001', 1], ['9007199254740990.5', 9007199254740990], ['-1e-400', 0],
]) {
  raw(search(token), null, 'request-error');
  raw(search(collision), collision, 'search');
  raw(search(JSON.stringify(token)), token, 'search');
}
for (const token of ['-0', '1.0', '1e0', '-2E+2', '1e400', '-9007199254740992'])
  raw(search(token), null, 'request-error');
raw('{"jsonrpc":"2.0","method":"ping","id":1,"id":1}', null, 'request-error');
raw('{"jsonrpc":"2.0","id":"a","method":"ping","i\\u0064":"secret_canary_unsafe_path"}', null, 'request-error');
raw('{"jsonrpc":"2.0","method":"ping","\\u0069d":-1e-400}', null, 'request-error');
raw('{"jsonrpc":"2.0","method":"ping","id":1.0,}', null, 'parse-error');
raw('{"jsonrpc":"2.0","method":"ping","id":"\\u00zz"}', null, 'parse-error');
raw(' {"jsonrpc":"2.0","params":{"a":[{"id":1.1,"id":false}],"s":"},\\"id\\":0,["},' +
  '"method":"ping","\\u0069\\u0064" \t: -9007199254740991 \t} ', Number.MIN_SAFE_INTEGER);
raw('{"jsonrpc":"2.0","method":"ping","i\\u0064":"雪\\u2603\\"\\\\","other":"id"}', '雪☃"\\');
requests.push('{"jsonrpc":"2.0","method":"notifications/initialized","params":{"id":-1e-400}}');
call('get_case', {id:'secret_canary_unsafe_path'}, 'unknown-case');
call('build_brief', {ids:['orbit-window','secret_canary_unsafe_path']}, 'unknown-case');
requests.push('{"jsonrpc":"2.0","method":"tools/call","params":null}');
for (const good of [0, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, '', 'recovery']) req('ping',{},'success',good);
for (const [name,args] of valid) call(name,args,'success');
function checkFrames(command = process.execPath, args = [daemon], cwd = require('node:os').tmpdir(), env) {
  for (const version of ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'])
    checkVersion(version, command, args, cwd, env);
}
function checkVersion(protocolVersion, command, args, cwd, env) {
  const init = JSON.stringify({jsonrpc:'2.0', id:1, method:'initialize', params:{protocolVersion}});
  const run = spawnSync(command, args, {
    cwd, env, input: [init, ...requests].join('\n') + '\n', encoding: 'utf8', timeout: 15000, maxBuffer: 10*1024*1024,
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, '');
  assert.doesNotMatch(run.stdout, /secret_canary_unsafe_path/);
  const answers = run.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(answers.length, expectations.length);
  assert.equal(answers[0].result.protocolVersion, protocolVersion);
  assert.deepEqual(answers[0].result.serverInfo, { name: descriptor.name, version: descriptor.version });
  assert.deepEqual(answers[1].result.tools, descriptor.tools);
  let successes = 0;
  for (const [i, { id, expected }] of expectations.entries()) {
    const a = answers[i];
    assert.equal(a.jsonrpc, '2.0');
    assert.equal(a.id, id, protocolVersion + ' frame ' + i + ' (' + expected + ')');
    if (expected === 'tool-error') {
      assert.equal(a.result?.isError, true);
      assert.match(a.result.content[0].text, /^Invalid tool arguments at arguments/);
    } else if (expected === 'params-error') {
      assert.equal(a.error?.code, -32602);
    } else if (expected === 'request-error') {
      assert.deepEqual(a, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } });
    } else if (expected === 'parse-error') {
      assert.deepEqual(a, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    } else if (expected === 'unknown-case') {
      assert.deepEqual(a.result, { content: [{ type: 'text', text: 'Unknown case ID' }], isError: true });
    } else {
      assert.ok(a.result && !a.result.isError && !a.error);
      if (expected === 'search') assert.equal(JSON.parse(a.result.content[0].text).length, 1);
      successes++;
    }
  }
  for (const [i, [name, , marker]] of valid.entries()) {
    assert.ok(answers[2 + i].result.content[0].text.includes(marker), name);
    assert.deepEqual(answers[2 + i].result, answers[answers.length - valid.length + i].result);
  }
  console.log('PASS stdio ' + protocolVersion + ' schema and raw IDs: ' + (answers.length - successes) +
    ' rejected, ' + successes + ' successful frames incl recovery; valid outputs byte-equivalent across session');
}
module.exports = checkFrames;
if (require.main === module) checkFrames();
