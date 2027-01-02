'use strict';
(() => {
  const id =
    document.currentScript?.dataset.id || [...document.querySelectorAll('script[data-id]')][0]?.dataset.id;
  const catalog = window.PCB_ART_CATALOG,
    core = window.PCBArtCore,
    c = catalog.cases.find((x) => x.id === id);
  if (!c) return;
  const preview = document.getElementById('layer-preview');
  const buttons = [...document.querySelectorAll('[data-layer-toggle]')];
  for (const button of buttons) {
    const group = preview.querySelector('[data-layer="' + button.dataset.layerToggle + '"]');
    button.onclick = () => {
      const visible = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(visible));
      if (visible) group.removeAttribute('display');
      else group.setAttribute('display', 'none');
    };
  }
  document.getElementById('restore').onclick = () => {
    for (const button of buttons) if (button.getAttribute('aria-pressed') === 'false') button.click();
  };
  document.getElementById('case-brief').addEventListener('click', () => {
    const en = window.PCBArtEnglish;
    const text = en ? en.brief(core, catalog, { ids: [id] }) : core.brief(catalog, { ids: [id] }),
      blob = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' })),
      a = document.createElement('a');
    a.href = blob;
    a.download = id + '-brief.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(blob), 1000);
  });
})();
