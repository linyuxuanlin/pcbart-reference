'use strict';

module.exports = function ({ docs, docIntro, catalog, base, repo, link, license, E }) {
  const lessons = [
    [
      20,
      'Start with a swatch',
      'Set four areas side by side on one board. Compare mask over bare substrate, mask over copper, exposed copper and silkscreen. The first pair shows how much copper texture this batch of mask hides. ENIG, HASL and OSP look different too. Judge color from a physical sample made with the same process.',
    ],
    [
      18,
      'Separate the materials',
      'Place decorative metal on F.Cu and draw openings on F.Mask where you want it visible. F.Paste is for solder paste and is usually unnecessary for decorative openings. Keep white lettering on F.SilkS clear of exposed copper and pads. Use the corresponding B layers on the reverse and check the reading direction.',
    ],
    [
      11,
      'Keep cutouts on the outline layer',
      'Use one closed contour for the perimeter and one for each routed window. Check Edge.Cuts for gaps and duplicate edges. Agree with the fabricator on drill and routing notation for holes and slots, including plated (PTH) or non-plated (NPTH) status. Check cutter radius, copper setback on both sides and the strength of remaining webs.',
    ],
    [
      4,
      'Measure at final size',
      'Check imported dimensions and canvas bounds. Remeasure fine strokes, negative spaces, mask dams, letter heights and dots, especially at corners and after scaling. Try a bitmap threshold in <a href="../stencilpro/">PCB Stencil Studio</a>, then confirm geometry in CAD. Axis-aligned raster samples can miss diagonal gaps.',
    ],
    [
      5,
      'Review the output layer by layer',
      'Review nets, floating copper, component clearance, insulation and antenna keepouts. Run PCB CAD DRC. Open the Gerbers and drills independently to compare copper, mask, silkscreen, edges and non-plated holes. Check factory DFM, prototypes and assembly separately. These decorative concepts provide no electrical or mechanical design or manufacturing validation.',
    ],
  ];
  docs(
    'PCB art design guide',
    'A five-step guide to PCB artwork, copper, solder mask openings, ink and routed edges. Check dimensions, Gerbers and drills separately.',
    'guides',
    docIntro(
      'FIELD GUIDE / 01',
      'From artwork to layers',
      'Choose materials first. Use the same millimeter scale for the pattern, board edges and assembled object.',
    ) +
      lessons
        .map(([number, title, text], i) => {
          const c = catalog.cases[number - 1];
          return `<article class="lesson"><a href="../case/${c.id}/"><img src="../../examples/${c.id}.svg" alt="${c.title}"></a><div><span class="eyebrow">STEP 0${i + 1}</span><h2>${title}</h2><p>${text}</p><a href="../case/${c.id}/">${c.title} ↗</a></div></article>`;
        })
        .join('') +
      '<div class="buttons"><a class="primary" href="../#preflight">Run preflight →</a><a href="../sources/">Check the sources ↗</a></div>',
  );

  docs(
    'Sources and license',
    'Attribution for original PCB art concepts and the Meridian demo. Evidence links for process checks, CAD documentation and further reading.',
    'sources',
    docIntro(
      'PROVENANCE / 02',
      'Sources and license',
      'We drew the concepts independently in code. External links provide process references and further reading. Their owners retain the rights to those works.',
    ) +
      `<section class="columns"><article><h2>Original content</h2>
    <p>The 20 SVGs, recipes, guide and Meridian bitmap demo in PCB Stencil Studio use ${license}. You may adapt and redistribute them. Credit the author, link the source and license, and describe your changes.</p>
    <p>Example credit<br>PCB Art Reference, ${base}/en/, ${license}. Line widths adjusted.</p></article>
    <article><h2>Code and tools</h2><p>The code uses the ${link('https://opensource.org/license/mit', 'MIT')} license. Your images retain their original terms. The tool grants no rights to those images. All board illustrations are concepts without prototypes, manufacturing validation or manufacturer approval.</p><a href="../../catalog.json">Original catalog and sources (JSON) ↓</a></article></section>` +
      ['Process and CAD documentation', 'Projects and tutorials']
        .map(
          (title, i) =>
            `<section class="section"><h2>${title}</h2>${catalog.sources
              .filter((s) => (s.type === 'study') === Boolean(i))
              .map(
                (s) => `<div class="reference"><b>${link(s.url, s.title)}</b><span>${s.scope}</span></div>`,
              )
              .join('')}</section>`,
        )
        .join(''),
  );

  const tools = [
    [
      'trace_stencil',
      'Trace a grayscale matrix to SVG and a sampling report.',
      { width: 2, height: 2, gray: [0, 255, 255, 0], widthMm: 6 },
    ],
    ['search_cases', 'Search the 20 original concepts.', { query: 'ENIG', limit: 5 }],
    ['get_case', 'Read the recipe, evidence, license and local SVG path.', { id: 'aurora-rings' }],
    ['get_rules', 'Read screening targets and their sources.', {}],
    [
      'review_spec',
      'Screen supplied measurements in mm. Follow up with DRC and factory review.',
      { spec: { measurements: { copperWidth: 0.2 } } },
    ],
    [
      'build_brief',
      'Export a Markdown brief from one to five IDs.',
      { ids: ['aurora-rings', 'slot-bridge'], goal: 'Decorative panel' },
    ],
  ];
  docs(
    'MCP and CLI guide',
    'Run the local PCB Art Reference CLI and read-only MCP server. Search cases, build a brief, screen measurements and trace a small grayscale matrix.',
    'developers',
    docIntro(
      'DEVELOPER / 03',
      'MCP and CLI',
      'Run locally on Node.js 18 or later. No dependencies, API keys or remote models are required.',
    ) +
      `<section class="panel"><h2>Run the CLI</h2><pre><code>git clone ${repo}.git
cd pcbart-reference
node cli.cjs search ENIG
node cli.cjs get aurora-rings
node cli.cjs brief aurora-rings,slot-bridge "Decorative panel"
node cli.cjs rules
node cli.cjs review examples/review-demo.json
node cli.cjs sources
node cli.cjs stencil examples/stencil.json svg &gt; contour.svg</code></pre>
    <p>The English site translates the interface, briefs and report text. The CLI, MCP and shared JSON keep the original Chinese descriptions and category values. Search by ID, English title or finish. Use stable case IDs for retrieval and briefs.</p>
    <p>Search and lookup return JSON. Briefs use Markdown. Review accepts measured values in mm for standard rigid FR4, 2 layers, 1 oz. Missing values stay unknown. Manual checks are user declarations. Concept SVGs are not Gerbers.</p>
    <a href="${repo}" class="primary">Source code ↗</a></section>
    <section class="panel"><h2>Local MCP over stdio</h2><p>Replace the absolute path with your local checkout. Restart the client, then call search_cases and pass a returned ID to get_case.</p>
    <h3>Codex (TOML)</h3><pre><code>[mcp_servers.pcbart]
command = "node"
args = ["/absolute/path/pcbart-reference/mcp.cjs"]</code></pre>
    <h3>Claude Desktop and other JSON clients</h3><pre><code>{
  "mcpServers": {
    "pcbart": {
      "command": "node",
      "args": ["/absolute/path/pcbart-reference/mcp.cjs"]
    }
  }
}</code></pre></section>
    <section class="panel"><h2>Six tools and example arguments</h2><div class="tool-list">${tools
      .map(
        ([name, description, args]) =>
          `<div><h3><code>${name}</code></h3><p>${description}</p><pre><code>${E(JSON.stringify(args))}</code></pre></div>`,
      )
      .join('')}</div></section>
    <section class="panel"><h2>Machine-readable resources</h2><ul>
    <li><a href="../../ai-tool.json">ai-tool.json</a> · Server identity, setup, schemas and limits</li>
    <li><a href="../../catalog.json">catalog.json</a> · Original concepts, sources and licenses</li>
    <li><a href="../../rules.json">rules.json</a> · Screening targets and limitations</li>
    <li><a href="../../llms.txt">llms.txt</a> · Bilingual site guide</li>
    <li><a href="../../sitemap.xml">sitemap.xml</a> · Static pages in both languages</li></ul>
    <p>For <a href="../stencilpro/">PCB Stencil Studio</a> supply width and height in pixels (1 to 1200 per side). Provide width × height integers from 0 to 255 in the row-major gray array. Set widthMm and optional heightMm in mm. Optional threshold, invert, minWidth and minGap (mm) and minArea (mm²) follow the web controls. Omit svg on the CLI for JSON including the report. Use small matrices for MCP. The whole request line must fit 1,000,000 UTF-16 code units.</p>
    <p>Axis-aligned raster samples can miss diagonal details. Confirm rights and measurements independently. These tools provide no CAD edits, DRC, manufacturing validation, approval or ordering.</p></section>`,
  );
};
