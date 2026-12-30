'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const descriptor = require('../public/ai-tool.json');
const daemon = path.resolve(__dirname, '../mcp.cjs');
const requests = [];
const expectations = [];
function req(method, params, expected, id = expectations.length + 1) {
  requests.push(JSON.stringify({jsonrpc:'2.0', id, method, ...(params === undefined ? {} : {params})}));
  expectations.push({id, expected});
}
function call(name, args, expected = 'tool-error') {
  req('tools/call', {name, ...(args === undefined ? {} : {arguments:args})}, expected);
}
req('initialize', {protocolVersion:'2025-11-25'}, 'success');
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
requests.push('{"jsonrpc":"2.0","id":'+id+',"method":"tools/call","params":{"name":"review_spec","arguments":{"spec":{"measurements":{"copperWidth":1e400}}}}}');
expectations.push({id,expected:'tool-error'});
for (const bad of [null, false, 1, [], 'unexpected']) req('tools/call',bad,'params-error');
requests.push('{"jsonrpc":"2.0","id":{"private":"secret_canary_unsafe_path"},"method":"ping"}'); expectations.push({id:null,expected:'request-error'});
requests.push('{"jsonrpc":"2.0","method":"tools/call","params":null}');
req('ping',{},'success','recovery');
for (const [name,args] of valid) call(name,args,'success');
const run=spawnSync(process.execPath,[daemon],{cwd:require('node:os').tmpdir(),input:requests.join('\n')+'\n',encoding:'utf8',timeout:15000,maxBuffer:10*1024*1024});
assert.equal(run.status,0,run.stderr);
const answers=run.stdout.trim().split('\n').map(JSON.parse);
assert.equal(answers.length,expectations.length);
assert.deepEqual(answers[0].result.serverInfo,{name:descriptor.name,version:descriptor.version});
assert.deepEqual(answers[1].result.tools,descriptor.tools);
let successes=0,errors=0;
for (const [i,{id,expected}] of expectations.entries()) {
  const a=answers[i]; assert.equal(a.jsonrpc,'2.0'); assert.equal(a.id,id);
  if(expected==='tool-error'){assert.equal(a.result?.isError,true,requests[i]);assert.match(a.result.content[0].text,/^Invalid tool arguments at arguments/);errors++;}
  else if(expected==='params-error'){assert.equal(a.error?.code,-32602);errors++;}
  else if(expected==='request-error'){assert.equal(a.error?.code,-32600);errors++;}
  else{assert.ok(a.result&&!a.result.isError&&!a.error);successes++;}
}
for (const [i,[name,args,marker]] of valid.entries()) {
  assert.ok(answers[2+i].result.content[0].text.includes(marker), name);
  assert.deepEqual(answers[2+i].result,answers[answers.length-valid.length+i].result);
}
assert.doesNotMatch(run.stdout,/secret_canary_unsafe_path/);
console.log('PASS strict real stdio schema gates: '+errors+' rejected, '+successes+' successful frames incl recovery; valid outputs byte-equivalent across session');
