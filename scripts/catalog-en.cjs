'use strict';
// Editorial copy is keyed by the original case ID. Dimensions, finishes,
// attribution URLs and evidence links always come from the source catalog.
const categories = {
  铜纹: 'copper',
  丝印: 'silkscreen',
  切割: 'cutouts',
  材质: 'materials',
  构图: 'composition',
};
const masks = {
  深绿: 'Deep green',
  黑色: 'Black',
  紫色: 'Purple',
  海军蓝: 'Navy blue',
  红色: 'Red',
  白色: 'White',
  透明阻焊: 'Clear solder mask',
};
const scopes = {
  jlc: 'Rigid FR4 capabilities, solder mask dams, silkscreen, slots and edge clearance. Confirm the specific options with the fabricator.',
  kicad: 'Layer meanings for F.Cu, F.Mask, F.SilkS and Edge.Cuts, design rule checks and Gerber output.',
  'osh-outline':
    'Closed outlines, multiple cutouts and router radius. Applies to this supplier’s service only.',
  'boldport-dreamer':
    'Look at visual hierarchy, space around components and the scale of a pattern within a physical outline.',
  oshwart: 'Follow one pattern across material layers, especially where light meets shadow.',
  scarab: 'A fabricator’s perspective on shaping, assembly and communicating process requirements.',
  nouveau:
    'Compare line weights and rhythms along continuous curves. Which details survive translation to board layers?',
  'art-guide':
    'Compare solder mask, copper and ink. Check the selected service’s capability table separately for dimensions.',
};
const copy = {
  'aurora-rings': {
    technique: 'Segmented ring openings',
    use: 'Dials, knob surrounds and direction markers',
    tags: ['concentric arcs', 'exposed copper', 'segmented', 'radial', 'ENIG'],
    summary:
      'A ring of metal breaks into three arcs. Fine ticks run all the way around, while gaps in the broad bands give the eye a place to pause.',
    layers:
      'F.Cu supports the disc and arcs. Separate F.Mask openings pick out the bright lines. The dark outer rings stay under solder mask, with short notes on F.SilkS.',
    recipe:
      'Start with a 16.5 mm radius. Sweep each band through 94° and repeat at 120° intervals. Fill the central disc with horizontal lines on a 0.64 mm pitch, about 0.34 mm wide.',
    risk: 'Avoid a single opening over the entire fine-lined disc. Decide whether copper or mask edges define the lines. Allow for registration tolerance at the narrowest mask dam and arc ends.',
  },
  'river-lines': {
    technique: 'Interpolated curves',
    use: 'Long panels and decorative audio faceplates',
    tags: ['curve', 'wave', 'flow', 'exposed copper'],
    summary:
      'Twenty-one gold lines run between two shores. The spacing tightens in the troughs and opens out at the crests.',
    layers:
      'The curves and straight lines join at their intersections on F.Cu. Open F.Mask along the curves, leaving the remaining straight lines covered. Set the silkscreen scale above them.',
    recipe:
      'Draw two piecewise cubic Bézier curves. Divide the distance between corresponding control points into 20 equal intervals. Use 0.32 mm strokes with accents about 0.47 mm wide.',
    risk: 'Distances at matching curve parameters overstate clearance on slopes. Measure perpendicular to the curves and remove lines if needed. Where the pattern shares copper, assess coupling between the floating copper area and nearby signals.',
  },
  'prism-facets': {
    technique: 'Hatched facets',
    use: 'Architectural keepsakes and series covers',
    tags: ['polygon', 'geometry', 'negative space', 'facets', 'exposed copper'],
    summary:
      'Five faceted forms rise along a diagonal. Solid openings light the fronts, parallel strokes shade the sides and purple gaps separate the faces.',
    layers:
      'F.Cu supports the broad faces and narrow side strips. F.Mask defines both textures. Keep diagonal guides under solder mask and draw the arrow in silkscreen.',
    recipe:
      'Move each unit 13.7 mm across and 4.6 mm up. Leave a dark seam between the top and front. Hatch the side with five 0.4 mm lines on a 0.8 mm pitch.',
    risk: 'Avoid polygons that touch only at a tip. Inspect short top edges, line ends and clearance to adjacent columns at high magnification. Soften sharp corners and check finish costs for large openings.',
  },
  'pixel-field': {
    technique: 'Variable dot sizes',
    use: 'Limited-palette illustration and sound field studies',
    tags: ['dot matrix', 'grid', 'stars', 'pattern', 'exposed copper', 'halftone'],
    summary:
      'Large dots gather into crests on a single blue mask. The smallest dots disappear into the troughs.',
    layers:
      'Circular F.Mask openings reveal copper above a background of masked copper rings. The dots have no drill holes and need no F.Paste.',
    recipe:
      'Set 42 columns and 24 rows on a 1.8 × 1.6 mm pitch. Map brightness to radius, limiting diameter to about 1.36 mm. Omit dots below the cutoff.',
    risk: 'Adjacent full-size dots leave only about 0.24 mm vertically. Reduce the maximum diameter if the shop merges narrow dams. Avoid generating drilled pads for the highlights.',
  },
  'circuit-labyrinth': {
    technique: 'Corners and terminals',
    use: 'Port groupings and instrument back panels',
    tags: ['maze', 'polyline', 'linework', 'trace', 'geometry', 'exposed copper'],
    summary:
      'Four families of right-angle paths frame an empty square. Each turn cuts across a corner and each path ends in a dot.',
    layers:
      'Red solder mask covers the grid. Draw decorative paths and solid endpoints on F.Cu. Reveal the paths through F.Mask and leave the dots undrilled.',
    recipe:
      'Begin with a square of half-side 8.3 mm. Increase it by 1.5 mm per ring. Clip a 2 × 2 mm corner with a 45° diagonal and finish with a 1.2 mm diameter dot.',
    risk: 'Keep decorative lines clear of test points. Check the net assignment of each copper area and the distance from dots to nearby lines. Respect antenna, safety isolation and routing clearances.',
  },
  'contour-map': {
    technique: 'Contour hierarchy',
    use: 'Topographic plaques and instrument backgrounds',
    tags: ['contour', 'silkscreen', 'elevation', 'line', 'map'],
    summary:
      'Every fifth white contour grows heavier, leading the eye back to the metal point at the center.',
    layers:
      'F.SilkS carries every contour. A darker landmass sits below on F.Cu. Give the origin and compass pointer separate mask openings.',
    recipe:
      'Enlarge a single closed curve in stages. Use 0.26 mm fine lines and 0.5 mm index lines. Place the index lines first, then fill in smaller curves. Drop a whole ring where lines crowd together.',
    risk: 'Scaling a curve can compress lines in deep recesses because it does not give a constant normal offset. Check self-intersections, ink spread and clearance around the central opening.',
  },
  'type-grid': {
    technique: 'Vector type and ticks',
    use: 'Control scales and gauge labels',
    tags: ['type', 'typography', 'text', 'scale', 'instrument', 'silkscreen'],
    summary:
      'A triangular pointer marks 37.50 mm. The enlarged reading above turns the decimal point into a short vertical stroke.',
    layers:
      'Place numbers and ticks on F.SilkS. Open the mask over the long gold line and triangular pointer. The vertical divisions are copper under solder mask.',
    recipe:
      'Space minor ticks 1 mm apart. Vary the length every five and ten divisions. Outline the numbers and check the decimal point, slash and spaces inside each numeral.',
    risk: 'This illustrative scale has no calibration. Ink registration, substrate expansion or shrinkage and mounting offsets can all shift the reading. Remeasure the distance between end ticks after import.',
  },
  'ink-negative': {
    technique: 'Silkscreen knockout',
    use: 'Door signs and open areas on back panels',
    tags: ['negative space', 'reverse', 'geometry', 'silkscreen', 'arch'],
    summary:
      'An arch cut out of white ink reveals blue beneath. The disc and its reflection share a single silver-gray tone.',
    layers:
      'Subtract the arch from F.SilkS, leaving solder mask visible inside. Combine F.Cu and F.Mask openings for the disc and horizontal lines, with HASL as the proposed finish.',
    recipe:
      'Use an 18 mm arch radius and leave a 1 mm white border below. Draw the reflection with 0.5 mm horizontal lines, stepping in 0.9 mm toward the center on each row.',
    risk: 'Printing blue over white adds a process step. Subtract the arch from the white ink. Check broad ink fills for pinholes and clipping, and check HASL flatness.',
  },
  'guideline-weave': {
    technique: 'Broken-line weave',
    use: 'Textile motifs and grip decoration',
    tags: ['hatch', 'interlace', 'texture', 'silkscreen', 'woven'],
    summary:
      'Gold and white strokes change direction on alternate squares. They stop just short of each crossing, leaving a thin purple seam.',
    layers:
      'One diagonal uses F.SilkS and the other exposed metal. Offset the two sets across the surface. Leave the vertical copper stripes under solder mask.',
    recipe:
      'Alternate bundles at ±45° on a 4.8 mm square grid. Each bundle contains three 0.4 mm lines spaced 0.9 mm center to center.',
    risk: 'Full-length strokes may be clipped where ink overlaps a mask opening. Measure from the end caps of the two outer strokes and allow for registration error.',
  },
  'orbit-window': {
    technique: 'Routed circular window',
    use: 'Openwork bookmarks and backlit panels',
    tags: ['cutout', 'round window', 'circular opening', 'negative space', 'routing'],
    summary:
      'An off-center circular window brings the background into the composition. The metal rings stop short of the cut edge.',
    layers:
      'Close the inner loop independently on Edge.Cuts and specify a non-plated routed opening. Center the first bright F.Cu and F.Mask ring on the window. Position silkscreen separately.',
    recipe:
      'Start with a 23.6 mm diameter window. The nearest bright ring has a centerline radius of 13.1 mm and a width of 0.5 mm. Its inner edge sits a nominal 1.05 mm from the cut.',
    risk: 'Keep background and reverse-side copper pours out of the opening. Check keepouts on both faces, routing offset, the narrowest remaining web and backlight assembly tolerances.',
  },
  'slot-bridge': {
    technique: 'Round-ended through slots',
    use: 'Decorative lamp panels and light apertures',
    tags: ['slot', 'cutout', 'bridge', 'web', 'CNC'],
    summary:
      'Three beams pass through long slots of equal width. Each nested outline echoes the slot wall at a greater distance.',
    layers:
      'Close each of the three slots separately on Edge.Cuts. Copper borders and mask openings follow the slots. Leave the substrate intact between them.',
    recipe:
      'Each slot is 5.6 mm wide and 34 mm long with 2.8 mm end radii. Center spacing is 15.4 mm, leaving a nominal web width of 9.8 mm.',
    risk: 'Use closed contours for slots. A thick centerline is ambiguous. Check actual board thickness, clamping points and deflection of long webs. Measure copper clearance to the nearest point on the end arc.',
  },
  'scallop-silhouette': {
    technique: 'Scalloped routed edge',
    use: 'Shaped bookmarks and architectural badges',
    tags: ['outline', 'notch', 'profile', 'curve', 'routed edge', 'scallop'],
    summary:
      'Seven arches form the board edge itself. Vertical lines of different lengths keep the lower side open.',
    layers:
      'Use one continuous outer contour on Edge.Cuts. Inset F.Cu and the openings along the arches. Silkscreen dots mark their axes.',
    recipe:
      'Space arch centers 12 mm apart. Join convex arcs of radius 5.2 mm with concave arcs of radius 0.8 mm. Ask the fabricator about the valleys first.',
    risk: 'An inside radius smaller than the router radius will grow. Keep panel tabs out of the valleys. Confirm deburring and minimum copper clearance at the crowns.',
  },
  'hinge-pair': {
    technique: 'Paired alignment slots',
    use: 'Strap tags and removable signs',
    tags: ['slot', 'pair', 'strap', 'alignment', 'mechanical', 'cutout'],
    summary:
      'Two vertical slots mirror each other across the centerline. Comb-like marks on the outside suggest the path of a strap.',
    layers:
      'Specify both round-ended slots as non-plated contours. Keep F.Cu and mask openings away from the walls. Mark center spacing on F.SilkS.',
    recipe:
      'The concept uses slots 5 mm wide and 21.2 mm long, spaced 40.6 mm center to center. Base the width on actual strap thickness and folded layers, then test a sample.',
    risk: 'Strap width alone cannot predict fit. Check bend radius, friction and edge rounding. There is no moving hinge here and no basis for a load rating.',
  },
  'gold-on-black': {
    technique: 'Broad ENIG areas',
    use: 'Commemorative medals and cover emblems',
    tags: ['black', 'gold', 'ENIG', 'metal', 'material', 'exposed copper'],
    summary:
      'Long and short metal rays circle the center. Fine black seams reach all the way to the outer ring.',
    layers:
      'F.Cu supports each ray and F.Mask defines its bright edges. ENIG is the proposed finish. The dark rings beneath retain black solder mask.',
    recipe:
      'Arrange 36 rays at 10° intervals and extend every third one. Each root is 0.8 mm wide. Draw the dark seams before sizing the openings.',
    risk: 'Flatten or round the tips before preparing production artwork. For large ENIG areas, confirm pricing, finish uniformity, mask dams and copper distribution on both sides.',
  },
  'covered-copper': {
    technique: 'Copper under solder mask',
    use: 'Low-contrast textures and subtle panel marks',
    tags: ['covered copper', 'masked copper', 'solder mask', 'low contrast', 'texture'],
    summary:
      'Quarter circles meet under green solder mask. Five exposed dots draw a diagonal across the quiet pattern.',
    layers:
      'Draw the background only on F.Cu and keep the mask intact over it. Add copper and individual F.Mask openings for five dots. Place silkscreen outside the pattern.',
    recipe:
      'Tile quarter circles in 7.2 mm squares. Make each copper band 0.6 mm wide. Rotate the tiles so that arcs continue across their boundaries.',
    risk: 'Keep essential text out of this subtle pattern. Contrast varies with mask thickness, color and batch. Respect keepouts even where that interrupts a curve.',
  },
  'clear-mask': {
    technique: 'Clear mask and substrate',
    use: 'Specialty substrate samples and material comparisons',
    tags: ['clear mask', 'transparent solder mask', 'black FR4', 'exposed copper'],
    summary:
      'A copper mesh tapers at both ends under clear solder mask. Only three bright spots are actual openings.',
    layers:
      'The concept pairs black-core FR4 with clear solder mask. Cover the entire F.Cu mesh. Open F.Mask only at the ends and center, with ENIG proposed for the finish.',
    recipe:
      'Use 0.6 mm horizontal copper lines and 0.4 mm vertical lines on a 2 mm vertical-line pitch. Merge intersections into one copper area.',
    risk: 'Ordinary black mask would hide these colors. Check that black core, clear mask and finish can be combined. Ask for a sample of the same stackup to judge oxidation color and substrate show-through.',
  },
  'silver-accents': {
    technique: 'HASL highlights',
    use: 'Finish comparisons and status markers',
    tags: ['HASL', 'silver', 'finish', 'surface', 'material', 'exposed copper'],
    summary: 'Nine silver-gray dots follow a wave. Each disc grows in step with its surrounding ring.',
    layers:
      'Expose the discs and thin rings on F.Cu, with HASL proposed for the finish. Short silkscreen ticks mark the horizontal positions. Silver-gray suggests the appearance of solder.',
    recipe:
      'Use an 8.4 mm horizontal pitch. Increase dot diameter from 2.6 to 5.8 mm. Hold ring width at 0.3 mm to compare sizes with the same finish.',
    risk: 'HASL thickness varies and solder can build up at edges. Expect no mirror-silver effect. Keep the motif away from contacts and assembly datums. Check the fine rings on a prototype.',
  },
  'dual-tone': {
    technique: 'Offset metal and ink',
    use: 'Icon families and matching packaging tags',
    tags: ['duotone', 'palette', 'copper', 'silkscreen', 'zones', 'composition', 'exposed copper'],
    summary:
      'A bent line appears twice, once in gold and once in white. The horizontal offset stays visible as spacing changes at the bends.',
    layers:
      'Draw white lines on F.SilkS and gold lines with F.Cu and F.Mask. Let the purple ground show between them.',
    recipe:
      'Offset the verticals horizontally by 1.6 mm. Make the white line 0.8 mm wide and the gold line 0.6 mm wide. Stagger the bends another 0.5 mm to ease crowding on the slope.',
    risk: 'Horizontal offset overstates diagonal clearance. Measure the shortest distance from ink to opening at both bends and check that the ground remains visible after registration shifts.',
  },
  'specimen-tag': {
    technique: 'Hanging hole and hierarchy',
    use: 'Sample tags and material cabinet indexes',
    tags: ['label', 'badge', 'sign', 'information hierarchy', 'composition', 'hole'],
    summary:
      'A hanging hole, material code and fine stripes occupy separate zones. Read FR4 first, then follow the baseline to the number.',
    layers:
      'Specify a 5.8 mm diameter non-plated hanging hole. Open the mask over the material code and decorative stripes. Use silkscreen for supporting text.',
    recipe:
      'Reserve 15 mm on the left for the hole. Set the main letters 13.4 mm high and the caption 2.3 mm high. Leave the wear area around the hole blank.',
    risk: 'The stripes carry no encoded data. A scannable code requires its own symbology, quiet zone and contrast tests. Check the full swing of the ring so metal hardware cannot rub against exposed areas.',
  },
  'calibration-tile': {
    technique: 'Single-board swatches',
    use: 'Choosing mask colors and checking line width and ink coverage',
    tags: ['color palette', 'coupon', 'sample', 'swatch', 'test tile', 'exposed copper'],
    summary:
      'Four equal swatches isolate changes in the surface layers. Two rows of fine lines below compare stroke widths.',
    layers:
      'From left to right, compare mask over bare substrate, mask over copper, exposed copper and white silkscreen. The white frame only marks the first boundary. ENIG is proposed for the third swatch.',
    recipe:
      'Each swatch measures 16.6 × 23 mm. Start the gold strokes at 0.30 mm and the white strokes at 0.20 mm. Increase each series by 0.05 mm per step for six widths.',
    risk: 'Record board thickness, copper weight, batch and lighting. Avoid specifying colors from a screen or treating the finest line visible on one coupon as a production minimum.',
  },
};

module.exports = (catalog) => ({
  version: catalog.version,
  date: catalog.date,
  cases: catalog.cases.map((c) => ({
    ...c,
    ...copy[c.id],
    title: c.title.split(' · ')[1],
    aliases: (c.aliases || []).map((a) => a.split(' · ')[1]),
    category: categories[c.category],
    mask: masks[c.mask],
    provenance: {
      ...c.provenance,
      origin: 'PCB Art Reference drew this original concept with code in scripts/build-gallery.cjs.',
      rights:
        'The artwork and recipe are CC BY 4.0. Credit the author, link the source and license, and describe changes. External works retain their own terms.',
      fabrication:
        'Concept dimensions only. No prototype, electrical, structural or manufacturing validation.',
    },
  })),
  sources: catalog.sources.map((s) => ({
    ...s,
    scope: scopes[s.id],
    rights:
      s.type === 'study'
        ? 'Study link only. External artwork, text and design files retain their own rights.'
        : 'Public documentation. Only links and original descriptions are included.',
  })),
});
