'use strict';
const assert = require('node:assert/strict');
const { trace } = require('../public/stencil.js');
const run = (rows, opts = {}) =>
  trace({
    width: rows[0].length,
    height: rows.length,
    widthMm: rows[0].length,
    gray: [...rows.join('')].map((c) => (c === '#' ? 0 : 255)),
    ...opts,
  });
let { svg, report } = run(['#####', '#...#', '#.#.#', '#...#', '#####'], { widthMm: 25, heightMm: 10 });
assert.match(svg, /width="25mm" height="10mm"/);
assert.match(svg, /fill-rule="evenodd"/);
assert.equal(report.holes, 1);
assert.equal(report.components, 2);
assert.equal(report.contours, 3);
assert.equal(report.corners, 12);
assert.deepEqual(report.grid.mmPerPixel, [5, 2]);
assert.equal(report.checks.island.minimum, 10);
assert.equal(run(['#.', '.#']).report.components, 2);
assert.equal(run(['#.', '.#']).report.contours, 2);
const contact = run(['##..', '##..', '..##', '..##']).report;
assert.equal(contact.cornerContacts, 1);
assert.equal(contact.checks.gap.minimum, null);
assert.ok(contact.warnings.some((w) => w.includes('对角点接触')));
assert.equal(run(['##', '##']).report.cornerContacts, 0);
// Thin exceptions late in the scan must still be locatable, even when
// earlier rows would already fill the output budget.
const late = run([...Array(60).fill('##..##'), '#.####'], { minGap: 3, minWidth: 3 }).report;
for (const stat of [late.checks.width, late.checks.gap]) {
  assert.equal(stat.samples.length, 40);
  assert.equal(stat.samples[0].value, stat.minimum);
  assert.equal(stat.samples[0].y, 60.5);
}
const stretched = run(['#.#', '...', '#.#'], { widthMm: 6, heightMm: 1.5, minGap: 1, minWidth: 1 }).report;
assert.equal(stretched.checks.width.count, 4);
assert.equal(stretched.checks.gap.count, 2);
assert.equal(stretched.checks.gap.minimum, 0.5);
assert.ok(stretched.checks.gap.samples.every((s) => s.axis === 'y'));
assert.equal(stretched.checks.island.minimum, 1);
assert.deepEqual(run(['#..'], { widthMm: 0.3 }).report.warnings, []);
const blank = run(['...']);
assert.equal(blank.svg, null);
assert.ok(blank.report.warnings.length);
assert.equal(blank.report.checks.width.minimum, null);
assert.equal(run(['...'], { invert: true }).report.pixels, 3);
assert.equal(trace({ width: 2, height: 1, gray: [127, 128] }).report.pixels, 1);
const test = run(['.##.##.', '.##.##.', '.......', '...#...'], {
  widthMm: 0.7,
  minArea: 0.025,
  minGap: 0.2,
  minWidth: 0.15,
});
const { width, gap, island } = test.report.checks;
assert.equal(island.count, 1);
assert.equal(gap.count, 2); // no false gaps at the board margin
assert.equal(width.count, 2);
assert.ok(Math.abs(width.minimum - 0.1) < 1e-10);
assert.ok(Math.abs(gap.minimum - 0.1) < 1e-10);
assert.deepEqual(
  island.samples.map(({ x, y }) => [x, y]),
  [[3.5, 3.5]],
);
assert.equal(run(['###', '###'], { widthMm: 0.3, minWidth: 0.2 }).report.checks.width.count, 0);
assert.throws(() => run(['#'], { widthMm: NaN }));
assert.throws(() => run(['#'], { heightMm: -1 }));
assert.throws(() => run(['#'], { gray: [256] }));
assert.throws(() => run(['#'], { threshold: 1.5 }));
assert.throws(() => run(['#'], { width: 1201 }));
assert.throws(() => run(Array.from({ length: 150 }, (_, i) => (i % 2 ? '#.' : '.#').repeat(75))), /过密/);
assert.throws(() => run(Array(400).fill('#.'.repeat(200))), /过密/);
// Exhaust every 3 x 3 bitmap. Test even-odd membership at each cell centre
// against the input, including touching corners and contours on the border.
for (let mask = 0; mask < 512; mask++) {
  const gray = Array.from({ length: 9 }, (_, i) => (mask & (1 << i) ? 0 : 255));
  const { svg, report } = trace({ width: 3, height: 3, gray });
  if (!mask) continue;
  const d = svg.match(/ d="([^"]+)"/)[1];
  assert.ok(d.endsWith('Z'));
  const rings = d
    .slice(0, -1)
    .split('Z')
    .map((r) =>
      r
        .slice(1)
        .split('L')
        .map((pt) => pt.split(' ').map(Number)),
    );
  assert.equal(rings.length, report.contours);
  assert.equal(report.contours, report.components + report.holes);
  for (const ring of rings) {
    assert.equal(new Set(ring.map((p) => p.join(','))).size, ring.length);
    assert.ok(ring.length >= 4);
  }
  for (let i = 0; i < 9; i++) {
    const x = (i % 3) + 0.5,
      y = Math.floor(i / 3) + 0.5;
    let ink = false;
    for (const ring of rings)
      ring.forEach(([a, b], j) => {
        const [c, d] = ring[(j + 1) % ring.length];
        assert.ok(a === c || b === d);
        if (a > x && b > y !== d > y) ink = !ink;
      });
    assert.equal(ink, gray[i] === 0);
  }
}
console.log(
  'PASS PCB Stencil Studio geometry, 512 raster round trips, width/gap/island screening, limits and invalid input',
);
