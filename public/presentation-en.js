// Browser presentation only. Keep the package engines and their return values intact.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PCBArtEnglish = factory();
})(globalThis, () => {
  'use strict';
  const disclaimer =
    'Screening only compares supplied values. It gives no fabrication approval. Check CAD design rules (DRC), electrical and mechanical requirements, Gerbers, factory DFM and a physical prototype separately.';
  const groups = {
    铜层: 'Copper',
    露铜与阻焊: 'Exposed copper and solder mask',
    丝印: 'Silkscreen',
    机械边界: 'Board edges and cutouts',
    人工确认: 'Manual checks',
  };
  const labels = {
    copperWidth: 'Minimum copper line or feature width',
    copperSpacing: 'Minimum copper spacing',
    exposedWidth: 'Minimum exposed copper width',
    exposedSpacing: 'Minimum exposed copper spacing',
    maskBridge: 'Narrowest solder mask dam',
    silkStroke: 'Thinnest silkscreen stroke',
    silkTextHeight: 'Minimum silkscreen text height',
    silkPadClearance: 'Silkscreen to pad or exposed copper',
    copperEdge: 'Minimum copper clearance to routed edge or slot',
    copperVcut: 'Minimum copper clearance to V-cut',
    npthSlotWidth: 'Narrowest non-plated through slot',
    webWidth: 'Narrowest remaining web between cutouts',
    cornerRadius: 'Inside radius vs. known cutter radius',
    finish: 'Exposed copper appearance and finish',
    outlineClosed:
      'I checked that the outline and cutouts are closed, with no duplicates, self-intersections or stray segments.',
    netIsolation:
      'I checked isolation and DRC between decorative copper, functional nets, antenna areas and components.',
    gerberLayers:
      'I reviewed Gerbers and drills layer by layer, including copper, mask, silkscreen, Edge.Cuts, PTH and NPTH.',
    fabConfirmed:
      'I confirmed the process, layer count, substrate, color, finish and tooling with the chosen fabricator.',
  };
  const references = {
    copperWidth: 'JLC lists 0.10 mm for standard 2-layer, 1 oz traces. This does not guarantee artwork.',
    copperSpacing:
      'JLC lists 0.10 mm standard spacing for 2 layers, 1 oz. Check its separate 0.25 mm entry for same-net traces and grids.',
    exposedWidth:
      'Our art screening target. JLC lists 0.25 mm width and ENIG for unmasked 1 oz coils. This is specific to coils.',
    exposedSpacing:
      'Our art screening target. JLC lists 0.25 mm spacing for exposed coils. Confirm other exposed shapes with the fabricator.',
    maskBridge:
      'JLC gives pad spacing for mask dams. At 1 oz it lists 0.10 mm for some colors and 0.13 mm for black and white. At 2 oz it lists 0.20 mm. Remeasure actual dams between openings.',
    silkStroke: 'JLC lists 0.15 mm. This screen allows a wider margin.',
    silkTextHeight:
      'JLC lists a 1.0 mm minimum. If there is no text, select No for silkscreen text and leave the height blank.',
    silkPadClearance: 'JLC lists 0.15 mm pad-to-ink clearance. Avoid overlap with exposed copper too.',
    copperEdge:
      'JLC lists ≥ 0.20 mm copper clearance for standard routing and slots. This screen adds margin for decorative outlines.',
    copperVcut: 'JLC lists ≥ 0.40 mm copper clearance for V-cuts. Check where applicable.',
    npthSlotWidth: 'JLC lists a 1.0 mm minimum for non-plated through slots. Other suppliers vary.',
    webWidth:
      'Our concept-stage reminder carries no structural guarantee. Have an engineer assess thickness, stress, position and assembly.',
    cornerRadius:
      'OSH Park explains how router radius limits inside corners. Only the cutter you specify is compared. No factory tool size is assumed.',
    finish:
      'ENIG, HASL and OSP vary in appearance, availability and exposed copper requirements. Special requirements apply to bare coils.',
  };
  const profile = {
    title: 'Rigid FR4 · 2 layers · 1 oz',
    description:
      'Screening margins assume standard rigid FR4, 2 layers and 1 oz copper. Check heavy copper, thin boards, flex and special processes separately with the fabricator.',
  };
  function message(c, supported) {
    if (c.id === 'cornerRadius')
      return {
        pass: 'Meets the nominal cutter radius. Confirm tolerances with the fabricator.',
        review:
          'Smaller than the supplied cutter radius. Revisit the corner or confirm a smaller tool with the fabricator.',
        unknown: 'Provide a confirmed positive cutter diameter and a measured inside radius.',
      }[c.status];
    if (c.id === 'finish')
      return (
        (c.actual ? 'Selected finish: ' + c.actual + '. ' : 'Finish unspecified. ') +
        'Check a physical swatch and the fabricator’s process. A preview cannot predict the finish.'
      );
    if (!c.unit)
      return {
        reported: 'Reported complete by the user. The tool has not verified this.',
        review: 'Still incomplete.',
        unknown: 'No confirmation supplied.',
      }[c.status];
    return {
      na: 'Marked as absent.',
      unknown: supported
        ? 'Enter the measured value.'
        : 'Material, layer count or copper weight outside this profile. Check the fabricator’s specifications.',
      pass: 'Meets the screening target.',
      review: 'Below the screening target. Check the selected fabricator’s capabilities.',
    }[c.status];
  }
  function review(result) {
    return {
      ...result,
      profile: { ...result.profile, ...profile },
      summary:
        result.counts.review || result.counts.unknown
          ? 'Review flagged items, supply missing measurements and confirm with the fabricator.'
          : 'Entries meet screening targets or were confirmed by you. Factory DFM is still required.',
      disclaimer,
      checks: result.checks.map((c) => ({
        ...c,
        label: labels[c.id],
        group: groups[c.group],
        message: message(c, result.supported),
        ...(c.reference ? { reference: references[c.id] } : {}),
      })),
    };
  }
  function brief(core, catalog, { ids, goal = 'Create an original decorative PCB', constraints }) {
    const refs = [...new Set(ids)].map((id) => core.expand(catalog, id));
    return [
      '# PCB Art · Design brief',
      '',
      'Goal: ' + goal,
      'Constraints: ' +
        (constraints ||
          'Standard rigid FR4, 2 layers, 1 oz copper. Concept only. Confirm the actual process.'),
      '',
      '## Original concepts',
      '',
      ...refs.flatMap((c) => [
        '### ' + c.title + ' [' + c.id + ']',
        '',
        '- Intent: ' + c.summary,
        '- Applications: ' + c.use,
        '- Concept canvas: ' + c.widthMm + ' × ' + c.heightMm + ' mm',
        '- Proposed materials: ' + c.mask + ' · ' + c.finish,
        '- Layer plan: ' + c.layers,
        '- Composition: ' + c.recipe,
        '- Review: ' + c.risk,
        '- Reference: ' + c.visualPath + ' / ' + c.visualURL,
        '- Credit: PCB Art Reference · CC BY 4.0 · ' + c.provenance.license,
        '- Sources: ' + c.sourceDetails.map((s) => '[' + s.title + '](' + s.url + ')').join(', '),
        '',
      ]),
      '## Design instructions',
      '',
      '1. Choose layers and physical dimensions for the goal. Create original artwork. Avoid copying external works or unauthorized marks.',
      '2. Separate F.Cu, F.Mask, F.SilkS and Edge.Cuts. Distinguish masked copper, exposed metal, ink and actual cutouts.',
      '3. Report measured minima in mm. Mark missing values unknown. Concept SVGs are not Gerbers.',
      '4. Use review_spec or CLI review and explain each risk. Follow with CAD DRC, layer-by-layer Gerber review and factory DFM.',
      '5. Confirm rights and process before discussing prototypes. Make no claims about verified appearance or pricing.',
      '',
      disclaimer,
    ].join('\n');
  }

  // Translate emitted warnings without reimplementing any threshold tests.
  const warnings = {
    '没有选中像素，请调整阈值或切换反相。':
      'No pixels selected. Adjust the threshold or invert the selection.',
    '整个画面都已选中，请检查背景和阈值。': 'All pixels selected. Check the background and threshold.',
    '采样偏粗，目标线宽或间距不足 3 像素，或面积不足 9 像素。请用更清晰的原图复查。':
      'Coarse sampling. The target width or gap spans fewer than 3 pixels, or the area is under 9 pixels. Recheck with a higher-resolution original.',
  };
  function stencil(report) {
    return {
      ...report,
      warnings: report.warnings.map((w) =>
        w.startsWith(report.cornerContacts + ' 处对角点接触')
          ? 'Diagonal point contacts: ' +
            report.cornerContacts +
            '. Local clearance is zero. Axis-aligned gap counts exclude these contacts. Check contour connections.'
          : warnings[w] || w,
      ),
      disclaimer:
        'Approximate axis-aligned raster sample only. Slopes and sharp corners can cause false alarms and diagonal details may be missed. No net, registration, tooling or factory rule checks. Remeasure in CAD. This is not CAD DRC or manufacturing validation.',
      method:
        'Select gray values below the threshold and take the complement when inverted. Scan horizontal and vertical foreground runs and gaps bounded by foreground. Measure four-connected foreground areas. Count diagonal contacts separately. Sample pixel coordinates start at the top left. Up to 40 locations per check are sampled across intervals, smallest first.',
    };
  }
  const errors = {
    '采样宽高须为 1 至 1200 的整数。': 'Sample dimensions must be integers from 1 to 1200 px.',
    'gray 需要按行排列的灰度值，数量应等于宽乘高。': 'Supply one grayscale value per pixel in row order.',
    '尺寸和筛查值须在 0.001 至 1000 之间。':
      'Dimensions and screening values must be between 0.001 and 1000.',
    '请检查阈值（整数 0 至 255）和反相开关。':
      'Check the threshold (integer from 0 to 255) and inversion setting.',
    '灰度值须为 0 至 255 的整数。': 'Gray values must be integers from 0 to 255.',
    '轮廓过密。请先去噪、裁切或降低分辨率，再试一次。':
      'Too many contour edges or loops. Remove noise, crop or lower the resolution and try again.',
  };
  return { groups, labels, profile, disclaimer, review, brief, stencil, errors };
});
