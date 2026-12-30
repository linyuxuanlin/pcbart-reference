#!/usr/bin/env node
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  catalog = require('./catalog.json'),
  core = require('./public/core.js');
const args = process.argv.slice(2),
  command = args.shift();
const output = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
const readInput = (filename) => JSON.parse(fs.readFileSync(filename === '-' ? 0 : filename, 'utf8'));
function knownCaseId(id) {
  if (!catalog.cases.some((c) => c.id === id)) throw Error('未找到示例，请用 pcbart search 查询可用 ID');
  return id;
}
try {
  if (command === '--version') output(require('./package.json').version);
  else if (command === 'search') {
    const query = args.join(' ');
    output(
      core
        .search(catalog, { query })
        .map(({ id, title, category, mask, finish, summary, tags }) => ({
          id,
          title,
          category,
          mask,
          finish,
          summary,
          tags,
        })),
    );
  } else if (command === 'get') {
    const c = core.expand(catalog, knownCaseId(args[0]));
    output({ ...c, visualPath: path.join(__dirname, c.visualPath) });
  } else if (command === 'brief') {
    const ids = args[0]?.split(',').map(knownCaseId);
    output(core.brief(catalog, { ids, goal: args.slice(1).join(' ') || undefined }));
  } else if (command === 'review') output(core.review(readInput(args[0])));
  else if (command === 'stencil') {
    const result = require('./public/stencil.js').trace(readInput(args[0]));
    if (args[1] === 'svg' && !result.svg) throw Error(result.report.warnings[0]);
    output(args[1] === 'svg' ? result.svg : result);
  } else if (command === 'rules')
    output({
      profile: core.PROFILE,
      rules: core.RULES,
      manual: core.MANUAL,
      disclaimer: core.DISCLAIMER,
      sources: catalog.sources.filter((s) => s.type !== 'study'),
    });
  else if (command === 'sources') output(catalog.sources);
  else {
    output(
      'PCB Art Reference\npcbart --version\npcbart search [keyword]\npcbart get <id>\npcbart brief <id,id> [goal]\npcbart review <json file or ->\npcbart stencil <json file or -> [svg]\npcbart rules\npcbart sources',
    );
    if (command && !['help', '-h', '--help'].includes(command)) process.exitCode = 1;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
