// Pixel cells have integer corners. The same engine runs in browsers and Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StencilPro = factory();
})(globalThis, () => {
  'use strict';
  const limits = { side: 1200, edges: 120000, loops: 2500, samples: 40 };
  const defaults = { threshold: 128, invert: false, widthMm: 60, minWidth: 0.3, minGap: 0.3, minArea: 0.25 };
  const disclaimer =
    '按像素近似筛查，斜边与尖角可能误报，斜向细节可能漏报。未检查网络、套准、刀具或工厂规则。请在 CAD 中复测。';
  function trace(input) {
    const { width: w, height: h, gray } = input;
    if (![w, h].every((v) => Number.isInteger(v) && v >= 1 && v <= limits.side))
      throw Error('采样宽高须为 1 至 1200 的整数。');
    if (
      !(Array.isArray(gray) || gray instanceof Uint8Array || gray instanceof Uint8ClampedArray) ||
      gray.length !== w * h
    )
      throw Error('gray 需要按行排列的灰度值，数量应等于宽乘高。');
    const opts = { ...defaults };
    for (const k of Object.keys(opts)) if (input[k] !== undefined) opts[k] = input[k];
    opts.heightMm = input.heightMm === undefined ? (opts.widthMm * h) / w : input.heightMm;
    for (const k of ['widthMm', 'heightMm', 'minWidth', 'minGap', 'minArea'])
      if (!Number.isFinite(opts[k]) || opts[k] < 0.001 || opts[k] > 1000)
        throw Error('尺寸和筛查值须在 0.001 至 1000 之间。');
    const byte = (v) => Number.isInteger(v) && v >= 0 && v < 256;
    if (!byte(opts.threshold) || typeof opts.invert !== 'boolean')
      throw Error('请检查阈值（整数 0 至 255）和反相开关。');
    const dx = opts.widthMm / w,
      dy = opts.heightMm / h,
      size = w * h;
    const bits = new Uint8Array(size),
      stride = w + 1,
      edges = new Uint8Array(stride * (h + 1));
    let pixels = 0,
      cornerContacts = 0,
      edgeCount = 0;
    for (let i = 0; i < size; i++) {
      if (!byte(gray[i])) throw Error('灰度值须为 0 至 255 的整数。');
      pixels += bits[i] = Number(gray[i] < opts.threshold !== opts.invert);
    }
    const complex = () => {
      throw Error('轮廓过密。请先去噪、裁切或降低分辨率，再试一次。');
    };
    function edge(p, d) {
      if (++edgeCount > limits.edges) complex();
      // Two outgoing edges share a vertex only at a checkerboard corner.
      // Neither axis scan sees the zero clearance at that point.
      if (edges[p]) cornerContacts++;
      edges[p] |= 1 << d;
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x,
          p = i + y;
        if (!bits[i]) continue;
        // Keep ink on the right, including at the image boundary.
        if (!y || !bits[i - w]) edge(p, 0);
        if (x === w - 1 || !bits[i + 1]) edge(p + 1, 1);
        if (y === h - 1 || !bits[i + w]) edge(p + stride + 1, 2);
        if (!x || !bits[i - 1]) edge(p + stride, 3);
      }
    const steps = [1, stride, -1, -stride],
      rings = [];
    let holes = 0,
      corners = 0;
    function close(points) {
      if (rings.length >= limits.loops) complex();
      let d = '',
        twiceArea = 0;
      for (let j = 0, n = points.length; j < n; j++) {
        const a = points[(j + n - 1) % n],
          b = points[j],
          c = points[(j + 1) % n];
        twiceArea += (b % stride) * Math.floor(c / stride) - (c % stride) * Math.floor(b / stride);
        if (b - a === c - b) continue;
        d += (d ? 'L' : 'M') + (b % stride) + ' ' + Math.floor(b / stride);
        corners++;
      }
      if (twiceArea < 0) holes++;
      rings.push(d + 'Z');
    }
    // Split a returning walk at a repeated corner. This also handles a hole
    // touching the exterior at one vertex without self-crossing subpaths.
    const index = new Map();
    for (let start = 0; start < edges.length; start++)
      while (edges[start]) {
        const walk = [];
        let p = start,
          dir = 0;
        do {
          index.set(p, walk.length);
          walk.push(p);
          while (!(edges[p] & (1 << dir))) dir = (dir + 1) % 4;
          edges[p] ^= 1 << dir;
          p += steps[dir];
          dir = (dir + 1) % 4;
          if (index.has(p)) {
            const part = walk.splice(index.get(p));
            close(part);
            for (const v of part) index.delete(v);
          }
        } while (p !== start);
      }
    const check = (target, unit) => ({ target, unit, minimum: null, count: 0, samples: [] });
    const width = check(opts.minWidth, 'mm'),
      gap = check(opts.minGap, 'mm'),
      island = check(opts.minArea, 'mm²');
    function measure(stat, value, x, y, axis) {
      if (stat.minimum === null || value < stat.minimum) stat.minimum = value;
      if (value + 1e-10 >= stat.target) return;
      stat.count++;
      stat.samples.push({ x, y, axis, value });
    }
    // Only bounded negative runs are gaps. The outer margin is not a clearance.
    for (const horizontal of [true, false]) {
      const n = horizontal ? w : h;
      for (let line = 0; line < (horizontal ? h : w); line++) {
        const at = (k) => bits[horizontal ? line * w + k : k * w + line];
        for (let i = 0, j; i < n; i = j) {
          const ink = at(i);
          for (j = i + 1; j < n && at(j) === ink; j++);
          if (ink || (i > 0 && j < n))
            measure(
              ink ? width : gap,
              (j - i) * (horizontal ? dx : dy),
              horizontal ? (i + j) / 2 : line + 0.5,
              horizontal ? line + 0.5 : (i + j) / 2,
              horizontal ? 'x' : 'y',
            );
        }
      }
    }
    let components = 0;
    const queue = new Int32Array(size);
    for (let i = 0; i < size; i++)
      if (bits[i]) {
        let n = 0;
        const visit = (v) => {
          if (bits[v]) {
            bits[v] = 0;
            queue[n++] = v;
          }
        };
        visit(i);
        components++;
        for (let j = 0; j < n; j++) {
          const p = queue[j];
          if (p % w) visit(p - 1);
          if (p % w !== w - 1) visit(p + 1);
          if (p >= w) visit(p - w);
          if (p + w < size) visit(p + w);
        }
        measure(island, n * dx * dy, (i % w) + 0.5, Math.floor(i / w) + 0.5, 'area');
      }
    // Runs are bounded by half the edge budget. Take the smallest violation
    // in each scan interval so the global minimum is always represented.
    for (const stat of [width, gap, island]) {
      const all = stat.samples;
      if (all.length > limits.samples) {
        stat.samples = Array.from({ length: limits.samples }, (_, i) => {
          const start = Math.floor(i * all.length / limits.samples);
          const end = Math.floor((i + 1) * all.length / limits.samples);
          let best = all[start];
          for (let j = start + 1; j < end; j++) if (all[j].value < best.value) best = all[j];
          return best;
        });
      }
      stat.samples.sort((a, b) => a.value - b.value);
    }
    const warnings = [];
    if (!pixels) warnings.push('没有选中像素，请调整阈值或切换反相。');
    if (pixels === size) warnings.push('整个画面都已选中，请检查背景和阈值。');
    if (cornerContacts)
      warnings.push(cornerContacts + ' 处对角点接触，局部间距为零，未计入横纵间隙。请检查轮廓连接。');
    if (Math.max(dx, dy) * 3 > Math.min(opts.minWidth, opts.minGap) + 1e-10 || 9 * dx * dy > opts.minArea + 1e-10)
      warnings.push('采样偏粗，目标线宽或间距不足 3 像素，或面积不足 9 像素。请用更清晰的原图复查。');
    const report = {
      options: opts,
      grid: { width: w, height: h, mmPerPixel: [dx, dy] },
      pixels,
      components,
      cornerContacts,
      holes,
      contours: rings.length,
      corners,
      checks: { width, gap, island },
      warnings,
      disclaimer,
      method:
        '灰度小于阈值，反相取补集。横纵连续段、两端有前景的空段、四连通前景面积。对角点接触单列。坐标为左上原点的采样像素，每项分段抽取最多 40 处，最小值优先。',
    };
    // A single editable compound path preserves arbitrary nested holes.
    const svg = pixels
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        opts.widthMm +
        'mm" height="' +
        opts.heightMm +
        'mm" viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" preserveAspectRatio="none"><title>PCB Stencil Studio contour</title><desc>Editable concept only. Check dimensions in CAD.</desc><path fill-rule="evenodd" d="' +
        rings.join('') +
        '"/></svg>'
      : null;
    return { svg, report };
  }
  return { trace, limits, defaults };
});
