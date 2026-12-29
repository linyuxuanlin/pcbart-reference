'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    form = $('settings'),
    field = form.elements;
  const source = $('original'),
    ctx = source.getContext('2d', { willReadFrequently: true });
  const controls = ['threshold', 'widthMm', 'heightMm', 'minWidth', 'minGap', 'minArea'];
  let grid,
    result,
    revision = 0,
    timer,
    lockedFrom = 'widthMm',
    ratio = 1;
  function invalidate(message) {
    clearTimeout(timer);
    timer = undefined;
    result = null;
    $('inspect').disabled = $('save-svg').disabled = $('save-report').disabled = true;
    $('enlarged').replaceChildren();
    $('vector').replaceChildren();
    $('measurements').replaceChildren();
    $('stats').textContent = '';
    $('feedback').textContent = message;
  }
  function preview() {
    if (!grid) return;
    if (!form.checkValidity()) {
      const input = form.querySelector('input:invalid');
      return invalidate('请检查输入范围，' + input.labels[0].textContent + ' 须在 0.001 至 1000 之间。');
    }
    try {
      const values = Object.fromEntries(controls.map((k) => [k, field[k].valueAsNumber]));
      // The linked input is rounded for display only. Feeding it back into
      // the scan can turn an exact threshold match into a false violation.
      if (field.lock.checked) {
        if (lockedFrom === 'heightMm') values.widthMm = values.heightMm * ratio;
        else values.heightMm = values.widthMm / ratio;
      }
      result = StencilPro.trace({ ...grid, ...values, invert: field.invert.checked });
      const { svg, report: r } = result;
      r.original = grid.original;
      if (grid.original.demo) {
        r.credit = 'Meridian · PCB Art Reference · CC BY 4.0 · https://pcbart.wiki-power.com/stencilpro/';
        if (svg)
          result.svg = svg.replace(
            '</desc>',
            ' Threshold derivative of ' + r.credit + ' https://creativecommons.org/licenses/by/4.0/</desc>',
          );
      }
      const { widthMm: w, heightMm: h } = values;
      $('vector').innerHTML = svg || '空白';
      const s = $('vector').firstChild;
      if (svg) {
        s.setAttribute('width', '100%');
        s.setAttribute('height', '100%');
        s.setAttribute('preserveAspectRatio', 'none');
        $('vector').style.setProperty('--ratio', w / h);
        s.querySelector('path').setAttribute('fill', '#f3ce78');
      }
      const pitch = r.grid.mmPerPixel.map((v) => Number(v.toPrecision(4)));
      $('stats').textContent =
        Number(w.toFixed(4)) +
        ' × ' +
        Number(h.toFixed(4)) +
        ' mm  ·  ' +
        r.contours +
        ' 条轮廓 / ' +
        r.holes +
        ' 个孔洞  ·  ' +
        r.corners +
        ' 个节点  ·  ' +
        pitch.join(' × ') +
        ' mm/px';
      $('feedback').textContent = r.warnings.join(' ');
      const rows = $('measurements');
      rows.replaceChildren();
      for (const [k, name] of [
        ['width', '前景短段'],
        ['gap', '横纵窄缝'],
        ['island', '小孤岛'],
      ]) {
        const c = r.checks[k],
          btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML =
          '<span>' +
          name +
          '</span><b>' +
          c.count +
          (k === 'island' ? ' 个' : ' 段') +
          '</b><small>' +
          (c.minimum === null ? '无样本' : '最小 ' + Number(c.minimum.toPrecision(4)) + ' ' + c.unit) +
          '</small>';
        btn.disabled = !c.count;
        btn.setAttribute('aria-pressed', 'false');
        btn.onclick = () => {
          const on = btn.getAttribute('aria-pressed') === 'false';
          rows.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
          btn.setAttribute('aria-pressed', String(on));
          s.querySelectorAll('ellipse').forEach((e) => e.remove());
          if (on)
            for (const sample of c.samples.slice().reverse()) {
              const { x, y } = sample;
              const smallest = sample === c.samples[0];
              const dot = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
              const rad = Math.max(w, h) / (smallest ? 60 : 100);
              for (const [attr, val] of Object.entries({
                cx: x,
                cy: y,
                rx: (rad * grid.width) / w,
                ry: (rad * grid.height) / h,
                fill: 'none',
                stroke: smallest ? 'white' : '#ff654c',
                'stroke-width': smallest ? 2.5 : 1.5,
                'vector-effect': 'non-scaling-stroke',
              }))
                dot.setAttribute(attr, val);
              s.append(dot);
            }
          if (on) $('vector').closest('figure').scrollIntoView({ block: 'nearest' });
        };
        rows.append(btn);
      }
      $('inspect').disabled = $('save-svg').disabled = !svg;
      $('save-report').disabled = false;
    } catch (err) {
      invalidate(err.message);
    }
  }
  function update(event) {
    const key = event?.target.name;
    if (grid && field.lock.checked && ['widthMm', 'heightMm', 'lock'].includes(key)) {
      lockedFrom = key === 'heightMm' ? key : 'widthMm';
      if (key === 'heightMm' && field.heightMm.value)
        field.widthMm.value = +(field.heightMm.value * ratio).toFixed(4);
      else if (key !== 'heightMm' && field.widthMm.value)
        field.heightMm.value = +(field.widthMm.value / ratio).toFixed(4);
    }
    $('level').textContent = field.threshold.value;
    if (grid) {
      // Keep the comparison frames stable while dragging the threshold.
      result = null;
      $('inspect').disabled = $('save-svg').disabled = $('save-report').disabled = true;
      $('measurements').querySelectorAll('button').forEach((b) => { b.disabled = true; });
      if (key === 'threshold' && timer) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        preview();
      }, key === 'threshold' ? 50 : 90);
    }
  }
  function read(width, height, demo = false) {
    const rgba = ctx.getImageData(0, 0, source.width, source.height).data;
    const gray = new Uint8Array(rgba.length / 4);
    for (let i = 0; i < gray.length; i++) {
      const j = 4 * i,
        a = rgba[j + 3] / 255;
      gray[i] = Math.round(
        255 * (1 - a) + a * (rgba[j] * 0.2126 + rgba[j + 1] * 0.7152 + rgba[j + 2] * 0.0722),
      );
    }
    grid = { width: source.width, height: source.height, gray, original: { width, height, demo } };
    ratio = width / height;
    $('resolution').textContent =
      width +
      ' × ' +
      height +
      ' px' +
      (width !== grid.width || height !== grid.height
        ? ' → ' + grid.width + ' × ' + grid.height + ' px'
        : '');
    $('name').textContent = demo ? '子午线 / Meridian  ·  CC BY 4.0' : '本地图像';
    source.hidden = false;
    update({ target: field.lock });
  }
  // Original demo, drawn to a grayscale raster before tracing.
  function demo() {
    revision++;
    form.reset();
    source.width = 900;
    source.height = 650;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 900, 650);
    ctx.translate(450, 325);
    function disk(x, y, r, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      for (let i = 0; i < 19; i++) {
        ctx.fillStyle = i % 4 === 3 ? '#969696' : '#181818';
        ctx.beginPath();
        ctx.ellipse(
          14 + i * 19,
          0,
          7.5,
          258 * Math.sqrt(1 - (i / 20) ** 2),
          -0.065 + i * 0.005,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      disk(394, 0, 12, '#181818');
      ctx.restore();
    }
    disk(0, 0, 176, 'white');
    disk(0, 0, 163, '#222');
    disk(0, 0, 148, 'white');
    disk(0, 0, 131, '#111');
    disk(47, -29, 73, 'white');
    disk(47, -29, 20, '#777');
    ctx.resetTransform();
    read(900, 650, true);
  }
  // Check coded dimensions before decoding, including JPEG SOF segments.
  function dimensions(view) {
    const u = (i) => view.getUint8(i),
      short = (i) => view.getUint16(i),
      long = (i) => view.getUint32(i);
    const le = (i) => view.getUint16(i, true);
    if (long(0) === 0x89504e47 && long(4) === 0x0d0a1a0a && long(12) === 0x49484452)
      return [long(16), long(20)];
    if (long(0) === 0x52494646 && long(8) === 0x57454250) {
      if (long(12) === 0x56503858) return [1 + le(24) + 65536 * u(26), 1 + le(27) + 65536 * u(29)];
      if (long(12) === 0x56503820) return [le(26) & 16383, le(28) & 16383];
      if (long(12) === 0x5650384c) return [1 + (le(21) & 16383), 1 + ((le(22) >> 6) & 16383)];
    }
    if (short(0) === 0xffd8) {
      for (let p = 2; p < view.byteLength - 9; ) {
        if (u(p++) !== 255) break;
        while (u(p) === 255) p++;
        const marker = u(p++);
        if ([192, 193, 194].includes(marker)) return [short(p + 5), short(p + 3)];
        if (short(p) < 2 || marker === 218) break;
        p += short(p);
      }
    }
    throw Error();
  }
  async function load(file) {
    if (!file) return;
    const id = ++revision;
    grid = null;
    source.hidden = true;
    source.width = 0;
    $('name').textContent = '本地图像';
    $('resolution').textContent = '';
    invalidate('正在读取…');
    let bitmap;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('文件超过 10 MiB，请先压缩。');
      const [w, h] = dimensions(new DataView(await file.arrayBuffer()));
      if (!w || !h || w * h > 16000000 || Math.max(w, h) > 8192)
        throw Error('图像过大或尺寸异常，请缩至 1600 万像素、单边 8192 px 以内。');
      bitmap = await createImageBitmap(file);
      if (id !== revision) return;
      const { width, height } = bitmap,
        scale = Math.min(1, StencilPro.limits.side / Math.max(width, height));
      if (width * height !== w * h || Math.min(width, height) * scale < 1)
        throw Error('图像比例或编码异常，请先裁切。');
      source.width = Math.round(width * scale);
      source.height = Math.round(height * scale);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, source.width, source.height);
      read(width, height);
    } catch (e) {
      if (id === revision)
        invalidate(
          /^[\u4e00-\u9fff]/.test(e.message)
            ? e.message
            : '无法读取图像。请使用有效的 PNG、JPEG 或 WebP 静态图。',
        );
    } finally {
      bitmap?.close();
    }
  }
  $('raster').onchange = (e) => {
    load(e.target.files[0]);
    e.target.value = '';
  };
  $('demo').onclick = demo;
  form.oninput = update;
  form.onsubmit = (e) => e.preventDefault();
  function download(kind) {
    if (!result) return;
    const svg = kind === 'svg',
      a = document.createElement('a');
    const url = URL.createObjectURL(
      new Blob([svg ? result.svg : JSON.stringify(result.report, null, 2)], {
        type: svg ? 'image/svg+xml' : 'application/json',
      }),
    );
    a.download = 'stencilpro.' + kind;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  $('save-svg').onclick = () => download('svg');
  $('save-report').onclick = () => download('json');
  demo();
})();
