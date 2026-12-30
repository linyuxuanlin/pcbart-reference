'use strict';
const { execFileSync } = require('node:child_process');
const { limits } = require('../public/stencil.js');
const { PROFILE } = require('../public/core.js');
const pkg = require('../package.json');

// Query only this checkout's provider. Never execute a command from client configuration.
function discover() {
  const requests = [
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'static-build', version: pkg.version },
      },
    },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  ];
  const output = execFileSync(process.execPath, [require.resolve('../mcp.cjs')], {
    input: requests.map((request) => JSON.stringify(request)).join('\n') + '\n',
    encoding: 'utf8',
    timeout: 10000,
  });
  const replies = output.trim().split('\n').map(JSON.parse);
  if (replies.length !== 2 || replies.some((r, i) => r.jsonrpc !== '2.0' || r.id !== i + 1 || !r.result || r.error))
    throw Error('Invalid MCP discovery response');
  const { name, version } = replies[0].result.serverInfo;
  const { tools } = replies[1].result;
  if (name !== 'pcb-art-reference' || version !== pkg.version) throw Error('MCP identity mismatch');
  if (!tools.length || !tools.every((t) => t.name && t.inputSchema))
    throw Error('Incomplete MCP metadata');
  return { name, version, tools };
}

module.exports = function descriptor(base, repo) {
  const { name, version, tools } = discover();
  return {
    schemaVersion: 1,
    name,
    version,
    title: 'PCB Art Reference',
    description:
      'Search original conceptual PCB artwork, inspect layer recipes, draft Markdown briefs, screen supplied measurements and trace small grayscale rasters to editable concept SVG.',
    links: {
      self: base + '/ai-tool.json',
      homepage: base + '/',
      documentation: base + '/developers/',
      catalog: base + '/catalog.json',
      rules: base + '/rules.json',
      sources: base + '/sources/',
      repository: repo,
    },
    licenses: {
      code: { id: 'MIT', url: 'https://opensource.org/license/mit' },
      originalContent: { id: 'CC-BY-4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
      scope: 'Attribute original SVGs, recipes and guides. External works and user images retain their own terms.',
    },
    protocol: 'MCP',
    transport: 'stdio',
    localOnly: true,
    readOnly: true,
    remoteApi: false,
    uploads: false,
    automaticOrdering: false,
    setup: {
      packageName: pkg.name,
      private: pkg.private,
      node: pkg.engines.node,
      bin: pkg.bin,
      instructions:
        'Install the verified local archive offline and use the absolute pcbart-mcp bin path, or clone the repository and run mcp.cjs with Node. Configure stdio manually.',
      installedClientConfig: {
        mcpServers: { pcbart: { command: '/absolute/path/to/pcbart-mcp', args: [] } },
      },
      clientConfig: {
        mcpServers: { pcbart: { command: 'node', args: ['/absolute/path/pcbart-reference/mcp.cjs'] } },
      },
    },
    limits: {
      maxRequestLineUtf16CodeUnits: 1000000,
      screening:
        'Concept SVGs and raster reports are for preliminary screening only. No Gerber input or output, CAD editing, DRC, DFM, fabrication or production approval. Verify manufacturability independently.',
      caseIds: 'Use IDs from search_cases or the catalog for get_case and build_brief. Keep local preview paths private.',
      review_spec: {
        profile: PROFILE.id,
        measurements:
          'Nonnegative millimetres for rigid FR4, 2 layers, 1 oz. Missing or null measurements stay unknown for applicable checks. Manual checks are user declarations.',
        cornerRadius: 'Requires a positive slotToolDiameter and a measured insideRadius.',
      },
      trace_stencil: {
        input:
          'Row-major gray array of exactly width × height samples. The entire JSON-RPC line must fit the request limit even when both dimensions fit. No image files.',
        units:
          'widthMm, heightMm, minWidth and minGap in mm, minArea in mm². The same range applies to the inferred heightMm.',
        maxPixelEdges: limits.edges,
        maxContours: limits.loops,
        maxSamplesPerCheck: limits.samples,
        screening:
          'Approximate axis-aligned runs, gaps and four-connected islands. Diagonal details may be missed. Empty selections produce a report without SVG.',
      },
    },
    tools,
  };
};
