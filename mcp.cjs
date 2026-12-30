#!/usr/bin/env node
'use strict';
// Local newline-delimited JSON-RPC stdio. No network, no arbitrary filesystem tools.
const readline = require('node:readline'),
  path = require('node:path'),
  catalog = require('./catalog.json'),
  core = require('./public/core.js');
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const serverInfo = { name: 'pcb-art-reference', version: require('./package.json').version };
const caseIds = new Set(catalog.cases.map((c) => c.id));
const definitions = [
  {
    name: 'trace_stencil',
    description:
      'Trace a small row-major 8-bit grayscale raster to an editable SVG compound path and approximate report. Dimensions in mm, minimum area in mm².',
    inputSchema: {
      type: 'object',
      required: ['width', 'height', 'gray'],
      additionalProperties: false,
      properties: {
        width: { type: 'integer', minimum: 1, maximum: 1200 },
        height: { type: 'integer', minimum: 1, maximum: 1200 },
        gray: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 255 } },
        threshold: { type: 'integer', minimum: 0, maximum: 255 },
        invert: { type: 'boolean' },
        ...Object.fromEntries(
          ['widthMm', 'heightMm', 'minWidth', 'minGap', 'minArea'].map((k) => [
            k,
            { type: 'number', minimum: 0.001, maximum: 1000 },
          ]),
        ),
      },
    },
  },
  {
    name: 'search_cases',
    description:
      'Search original PCB art reference concepts by Chinese or English keywords and technique. Returns 20 conceptual examples maximum.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        category: { enum: ['all', '铜纹', '丝印', '切割', '材质', '构图'] },
        limit: { type: 'integer', minimum: 1, maximum: 20 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_case',
    description:
      'Read an original concept with layer recipe, risk, provenance, source links and local vector preview. This is a concept, not production data.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_rules',
    description:
      'Get conservative FR4 2-layer 1 oz art-board screening targets, original manufacturer sources and caveats.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'review_spec',
    description:
      'Screen actual user-supplied measurements; missing values stay unknown. Not CAD/DRC/DFM, does not read files or approve manufacture.',
    inputSchema: {
      type: 'object',
      properties: {
        spec: {
          type: 'object',
          properties: {
            profile: { type: 'string' },
            finish: { type: ['string', 'null'] },
            flags: {
              type: 'object',
              properties: Object.fromEntries(
                ['exposed', 'silk', 'text', 'slots', 'vcut'].map((k) => [k, { type: 'boolean' }]),
              ),
              additionalProperties: false,
            },
            measurements: {
              type: 'object',
              properties: Object.fromEntries(
                core.RULES.map((r) => [
                  r.id,
                  { type: ['number', 'null'], minimum: 0, description: r.label + ' (mm)' },
                ]),
              ),
              additionalProperties: false,
            },
            manual: {
              type: 'object',
              properties: Object.fromEntries(core.MANUAL.map((r) => [r.id, { type: 'boolean' }])),
              additionalProperties: false,
            },
            slotToolDiameter: { type: ['number', 'null'], minimum: 0 },
            insideRadius: { type: ['number', 'null'], minimum: 0 },
          },
          additionalProperties: false,
        },
      },
      required: ['spec'],
      additionalProperties: false,
    },
  },
  {
    name: 'build_brief',
    description:
      'Create a practical Markdown design brief with 1 to 5 original reference recipes, provenance/links and fabrication warnings. Never exports Gerber.',
    inputSchema: {
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 5 },
        goal: { type: 'string' },
        constraints: { type: 'string' },
      },
      required: ['ids'],
      additionalProperties: false,
    },
  },
].map((t) => ({
  ...t,
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));
// Validate against the very same schemas advertised by tools/list. This deliberately
// implements only the fixed subset used by this local provider (not general JSON Schema).
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function schemaType(value, type) {
  switch (type) {
    case 'object': return record(value);
    case 'array': return Array.isArray(value);
    case 'integer': return Number.isInteger(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'string': return typeof value === 'string';
    case 'boolean': return typeof value === 'boolean';
    case 'null': return value === null;
    default: return false;
  }
}
function validateInput(schema, value, at = 'arguments') {
  const invalid = () => { throw Error('Invalid tool arguments at ' + at); };
  if (schema.type && ![].concat(schema.type).some((type) => schemaType(value, type))) invalid();
  if (schema.enum && !schema.enum.includes(value)) invalid();
  if (typeof value === 'number' && (!Number.isFinite(value) ||
      (schema.minimum !== undefined && value < schema.minimum) ||
      (schema.maximum !== undefined && value > schema.maximum))) invalid();
  if (Array.isArray(value)) {
    if ((schema.minItems !== undefined && value.length < schema.minItems) ||
        (schema.maxItems !== undefined && value.length > schema.maxItems)) invalid();
    if (schema.items) for (let i = 0; i < value.length; i++) validateInput(schema.items, value[i], at + '[]');
  }
  if (record(value)) {
    const properties = schema.properties || {};
    for (const key of schema.required || []) if (!Object.hasOwn(value, key)) invalid();
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(properties, key)) {
        if (schema.additionalProperties === false) invalid();
        continue;
      }
      validateInput(properties[key], value[key], at + '.' + key);
    }
  }
}
function execute(name, a = {}) {
  const tool = definitions.find((t) => t.name === name);
  if (!tool) throw Error('Unknown tool');
  validateInput(tool.inputSchema, a);
  // The shared engine includes the missing ID in its error. Keep caller data off the error channel.
  if ((name === 'get_case' && !caseIds.has(a.id)) ||
      (name === 'build_brief' && a.ids.some((id) => !caseIds.has(id))))
    throw Error('Unknown case ID');
  switch (name) {
    case 'trace_stencil':
      return require('./public/stencil.js').trace(a);
    case 'search_cases':
      return core
        .search(catalog, a)
        .map(({ id, title, category, mask, finish, summary, tags }) => ({
          id,
          title,
          category,
          mask,
          finish,
          summary,
          tags,
        }));
    case 'get_case': {
      const c = core.expand(catalog, a.id);
      return { ...c, visualPath: path.join(__dirname, c.visualPath) };
    }
    case 'get_rules':
      return {
        profile: core.PROFILE,
        rules: core.RULES,
        manual: core.MANUAL,
        disclaimer: core.DISCLAIMER,
        sources: catalog.sources.filter((s) => s.type !== 'study'),
      };
    case 'review_spec':
      return core.review(a.spec);
    case 'build_brief':
      return core.brief(catalog, a);
    default:
      throw Error('Unknown tool');
  }
}
function write(id, result, error) {
  const payload = { jsonrpc: '2.0', id: id ?? null };
  if (error) payload.error = error;
  else payload.result = result;
  process.stdout.write(JSON.stringify(payload) + '\n');
}
// JSON.parse has already checked the bounded line's syntax, but can round numbers
// and collapse duplicate keys. Walk only the structure needed to locate the root id.
function validRequestId(line, id) {
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return false;
  function skipWhitespace(pos) {
    while (pos < line.length && /\s/.test(line[pos])) pos++;
    return pos;
  }
  let depth = 0, seen = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') depth--;
    else if (ch === '"') {
      const start = i;
      for (i++; i < line.length && line[i] !== '"'; i++) {
        if (line[i] === '\\') i++;
      }
      if (depth !== 1) continue;
      const colon = skipWhitespace(i + 1);
      if (line[colon] !== ':' || JSON.parse(line.slice(start, i + 1)) !== 'id') continue;
      if (seen) return false;
      seen = true;
      if (typeof id === 'number') {
        // Match the entire canonical integer, including its token boundary.
        const value = skipWhitespace(colon + 1);
        const token = String(id);
        const end = skipWhitespace(value + token.length);
        if (!line.startsWith(token, value) || (line[end] !== ',' && line[end] !== '}')) return false;
      }
    }
  }
  return seen;
}
function handle(msg, line) {
  const hasId = record(msg) && Object.hasOwn(msg, 'id');
  const validId = hasId && validRequestId(line, msg.id);
  if (!record(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string' || (hasId && !validId)) {
    write(validId ? msg.id : null, null, { code: -32600, message: 'Invalid Request' });
    return;
  }
  if (!hasId) return; // Notifications are never answered.
  const { id, method, params = {} } = msg;
  if (!record(params)) {
    write(id, null, { code: -32602, message: 'Invalid params' });
    return;
  }
  switch (method) {
    case 'initialize':
      write(id, {
        protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo,
        instructions:
          'Original conceptual PCB art references. Explicit sources and uncertainty; never treat screening as manufacturing acceptance.',
      });
      break;
    case 'ping':
      write(id, {});
      break;
    case 'tools/list':
      write(id, { tools: definitions });
      break;
    case 'tools/call': {
      if (!definitions.some((t) => t.name === params.name)) {
        write(id, null, { code: -32602, message: 'Unknown tool' });
        break;
      }
      try {
        const result = execute(params.name, Object.hasOwn(params, 'arguments') ? params.arguments : {});
        write(id, {
          content: [
            { type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) },
          ],
          isError: false,
        });
      } catch (e) {
        write(id, { content: [{ type: 'text', text: e.message }], isError: true });
      }
      break;
    }
    default:
      write(id, null, { code: -32601, message: 'Method not found' });
  }
}
readline.createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
  if (!line.trim()) return;
  if (line.length > 1000000) {
    write(null, null, { code: -32600, message: 'Request too large' });
    return;
  }
  try {
    handle(JSON.parse(line), line);
  } catch {
    write(null, null, { code: -32700, message: 'Parse error' });
  }
});
