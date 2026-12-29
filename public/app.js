'use strict';
(() => {
  const catalog = window.PCB_ART_CATALOG,
    core = window.PCBArtCore,
    $ = (id) => document.getElementById(id);
  const tiles = [...document.querySelectorAll('[data-case]')],
    selected = new Set(),
    sourceById = new Map(catalog.sources.map((s) => [s.id, s]));
  const E = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  let category = 'all',
    query = '';
  try {
    const saved = JSON.parse(localStorage.getItem('pcbart.selected.v1') || '[]');
    if (Array.isArray(saved))
      for (const id of saved.filter((id) => catalog.cases.some((c) => c.id === id)).slice(0, 5))
        selected.add(id);
  } catch {}
  try {
    const p = new URL(location.href).searchParams;
    if (p.get('q')) query = p.get('q').slice(0, 180);
    if (catalog.cases.some((c) => c.category === p.get('category'))) category = p.get('category');
  } catch {}
  function syncURL() {
    try {
      const url = new URL(location.href);
      if (query) url.searchParams.set('q', query);
      else url.searchParams.delete('q');
      if (category !== 'all') url.searchParams.set('category', category);
      else url.searchParams.delete('category');
      history.replaceState(null, '', url);
    } catch {}
  }
  function render() {
    const visible = new Set(core.search(catalog, { query, category }).map((x) => x.id));
    for (const tile of tiles) {
      tile.hidden = !visible.has(tile.dataset.case);
      const b = tile.querySelector('[data-pick]'),
        is = selected.has(tile.dataset.case);
      b.setAttribute('aria-pressed', is ? 'true' : 'false');
      b.textContent = is ? '✓' : '＋';
      b.title = is ? '移出设计 Brief' : '加入设计 Brief';
      b.setAttribute('aria-label', b.title + ' ' + tile.querySelector('h3').textContent);
      b.disabled = selected.size >= 5 && !is;
    }
    document.querySelectorAll('[data-category-filter]').forEach((b) => {
      const is = b.dataset.categoryFilter === category;
      b.classList.toggle('active', is);
      b.setAttribute('aria-pressed', String(is));
    });
    $('result-count').textContent = visible.size + ' / ' + catalog.cases.length + ' 个参考';
    $('result-count').classList.toggle('sr', !query && category === 'all');
    $('no-results').hidden = visible.size > 0;
    $('reset-filter').hidden = !query && category === 'all';
    $('brief-bar').hidden = !selected.size;
    $('picked-count').textContent = '已选 ' + selected.size + ' / 5 个';
    if ($('search').value !== query) $('search').value = query;
    syncURL();
  }
  function saveSelected() {
    try {
      localStorage.setItem('pcbart.selected.v1', JSON.stringify([...selected]));
    } catch {}
    render();
  }
  function clearFilter() {
    query = '';
    category = 'all';
    render();
    $('search').focus();
  }
  $('search').addEventListener('input', (e) => {
    if (!e.isComposing) {
      query = e.target.value.slice(0, 180);
      render();
    }
  });
  $('search').addEventListener('compositionend', (e) => {
    query = e.target.value.slice(0, 180);
    render();
  });
  $('reset-filter').addEventListener('click', clearFilter);
  $('empty-reset').addEventListener('click', clearFilter);
  document.querySelectorAll('[data-category-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      category = b.dataset.categoryFilter;
      render();
    }),
  );
  document.querySelectorAll('[data-pick]').forEach((b) =>
    b.addEventListener('click', () => {
      if (selected.has(b.dataset.pick)) selected.delete(b.dataset.pick);
      else if (selected.size < 5) selected.add(b.dataset.pick);
      saveSelected();
    }),
  );
  $('clear-picked').addEventListener('click', () => {
    selected.clear();
    saveSelected();
  });
  const dialog = $('brief-dialog');
  function brief() {
    if (selected.size)
      $('brief-text').value = core.brief(catalog, {
        ids: [...selected],
        goal: $('brief-goal').value.trim() || undefined,
        constraints: $('brief-constraints').value.trim() || undefined,
      });
  }
  $('brief-open').addEventListener('click', () => {
    brief();
    $('brief-status').textContent = '';
    dialog.showModal();
    $('brief-goal').focus();
  });
  $('close-brief').addEventListener('click', () => dialog.close());
  $('brief-goal').addEventListener('input', brief);
  $('brief-constraints').addEventListener('input', brief);
  function download(text, filename, mime = 'text/plain;charset=utf-8') {
    const u = URL.createObjectURL(new Blob([text], { type: mime })),
      a = document.createElement('a');
    a.href = u;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  $('download-brief').addEventListener('click', () =>
    download($('brief-text').value, 'pcbart-design-brief.md', 'text/markdown;charset=utf-8'),
  );
  $('copy-brief').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('brief-text').value);
      $('brief-status').textContent = '已复制';
    } catch {
      $('brief-text').focus();
      $('brief-text').select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {}
      $('brief-status').textContent = ok ? '已复制' : '已选中文本，请手动复制';
    }
  });
  const f = $('review-form'),
    fields = f.elements;
  const flagKeys = ['exposed', 'silk', 'text', 'slots', 'vcut'];
  function applyFlags() {
    for (const el of f.querySelectorAll('[data-unless]')) {
      const key = el.dataset.unless,
        off = key && fields['flag-' + key]?.value === 'false';
      el.hidden = !!off;
      for (const i of el.querySelectorAll('input')) i.disabled = !!off;
    }
  }
  for (const key of flagKeys)
    fields['flag-' + key].addEventListener('change', () => {
      if (key === 'silk' && fields['flag-silk'].value === 'false') fields['flag-text'].value = 'false';
      if (key === 'text' && fields['flag-text'].value === 'true') fields['flag-silk'].value = 'true';
      applyFlags();
    });
  const sample = {
    profile: 'fr4-2l-1oz-screening',
    finish: 'ENIG',
    flags: { exposed: true, silk: true, text: true, slots: true, vcut: false },
    measurements: {
      copperWidth: 0.22,
      copperSpacing: 0.18,
      exposedWidth: 0.2,
      exposedSpacing: 0.35,
      maskBridge: 0.12,
      silkStroke: 0.16,
      silkTextHeight: 0.85,
      silkPadClearance: 0.35,
      copperEdge: 0.48,
      npthSlotWidth: 1.05,
      webWidth: 0.9,
    },
    slotToolDiameter: 1.4,
    insideRadius: 0.5,
    manual: { outlineClosed: true, netIsolation: false },
  };
  const statusText = {
    pass: '满足预筛',
    review: '需复核',
    unknown: '未知',
    reported: '已声明',
    na: '不适用',
  };
  function getSpec() {
    const flags = {},
      measurements = {},
      manual = {};
    for (const k of flagKeys) {
      const val = fields['flag-' + k].value;
      if (val !== '') flags[k] = val === 'true';
    }
    const num = (k) => (fields[k].value === '' ? null : Number(fields[k].value));
    for (const r of core.RULES) if (!fields[r.id].disabled) measurements[r.id] = num(r.id);
    for (const r of core.MANUAL) if (fields['manual-' + r.id].checked) manual[r.id] = true;
    return {
      profile: fields.profile.value,
      finish: fields.finish.value || null,
      flags,
      measurements,
      manual,
      slotToolDiameter: num('slotToolDiameter'),
      insideRadius: num('insideRadius'),
    };
  }
  let lastReview = null;
  function displayReview(spec) {
    const result = core.review(spec);
    lastReview = result;
    $('review-results').innerHTML =
      '<span class="eyebrow">RESULT / 预筛结果</span><h3>测量值预筛</h3><p>' +
      E(result.supported ? result.profile.description : '所选工艺超出普通双层 FR4、1 oz 模板范围。请向板厂核实参数。') +
      '</p><div class="check-counts">' +
      ['pass', 'review', 'unknown', 'reported']
        .map((k) => '<div><strong>' + result.counts[k] + '</strong><span>' + statusText[k] + '</span></div>')
        .join('') +
      '</div><p class="notice">' +
      E(result.summary) +
      '</p><div class="buttons"><button type="button" class="secondary" id="download-review">下载 JSON 报告</button></div><div>' +
      result.checks
        .map(
          (c) =>
            '<article class="check-result"><header><strong>' +
            E(c.label) +
            '</strong><span class="status ' +
            E(c.status) +
            '">' +
            statusText[c.status] +
            '</span></header>' +
            (c.unit
              ? '<small>实际 ' +
                (c.actual === null ? '未知' : E(c.actual) + ' ' + c.unit) +
                ' / 预筛余量 ' +
                (c.target === null ? '待确认' : '≥ ' + E(c.target) + ' ' + c.unit) +
                '</small>'
              : '') +
            '<p>' +
            E(c.message) +
            '</p>' +
            (c.reference ? '<small>' + E(c.reference) + '</small>' : '') +
            '<small><a href="' +
            E(sourceById.get(c.source)?.url || '#') +
            '" target="_blank" rel="noopener noreferrer">' +
            E(sourceById.get(c.source)?.title || '来源') +
            ' ↗</a></small></article>',
        )
        .join('') +
      '</div><div class="rule-callout"><b>使用限制</b><p>' +
      E(result.disclaimer) +
      '</p></div>';
    $('download-review').addEventListener('click', () =>
      download(JSON.stringify(lastReview, null, 2), 'pcbart-preflight.json', 'application/json'),
    );
  }
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    try {
      displayReview(getSpec());
      $('review-results').scrollIntoView({ block: 'start' });
    } catch (err) {
      $('review-results').innerHTML = '<h3>输入需要修正</h3><p>' + E(err.message) + '</p>';
    }
  });
  $('demo-review').addEventListener('click', () => {
    fields.profile.value = sample.profile;
    fields.finish.value = sample.finish;
    for (const k of flagKeys) fields['flag-' + k].value = String(sample.flags[k]);
    for (const r of core.RULES) fields[r.id].value = sample.measurements[r.id] ?? '';
    fields.slotToolDiameter.value = sample.slotToolDiameter;
    fields.insideRadius.value = sample.insideRadius;
    for (const r of core.MANUAL) fields['manual-' + r.id].checked = sample.manual[r.id] === true;
    applyFlags();
    displayReview(getSpec());
    $('review-results').scrollIntoView({ block: 'start' });
  });
  f.addEventListener('reset', () =>
    setTimeout(() => {
      applyFlags();
      lastReview = null;
      $('review-results').innerHTML =
        '<span class="eyebrow">RESULT / 预筛结果</span><h3>等待测量</h3><p>填写实际毫米数，或先载入典型问题示例。</p><div class="rule-callout"><p>' +
        E(core.DISCLAIMER) +
        '</p></div>';
    }, 0),
  );
  f.addEventListener('input', () => {
    if (lastReview) {
      lastReview = null;
      $('review-results').textContent = '输入已更改，请重新运行预筛。';
    }
  });
  applyFlags();
  render();
})();
