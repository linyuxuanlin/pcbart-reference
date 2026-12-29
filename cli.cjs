#!/usr/bin/env node
'use strict';
const fs = require('node:fs'),
  catalog = require('./catalog.json'),
  core = require('./public/core.js');
const args = process.argv.slice(2),
  command = args.shift();
const output = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
const readInput = (filename) => JSON.parse(fs.readFileSync(filename === '-' ? 0 : filename, 'utf8'));
try {
  if (command === 'search') {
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
  } else if (command === 'get') output(core.expand(catalog, args[0]));
  else if (command === 'brief')
    output(core.brief(catalog, { ids: args[0]?.split(','), goal: args.slice(1).join(' ') || undefined }));
  else if (command === 'review') output(core.review(readInput(args[0])));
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
      'PCB Art Reference\nnode cli.cjs search [keyword]\nnode cli.cjs get <id>\nnode cli.cjs brief <id,id> [goal]\nnode cli.cjs review <json file or ->\nnode cli.cjs stencil <json file or -> [svg]\nnode cli.cjs rules\nnode cli.cjs sources',
    );
    if (command && command !== 'help') process.exitCode = 1;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
