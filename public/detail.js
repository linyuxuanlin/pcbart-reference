'use strict';
// Magnify the current SVG, retaining layer visibility or diagnostic markers.
(() => {
  const $ = (id) => document.getElementById(id),
    dialog = $('detail'),
    pane = $('viewport'),
    frame = $('enlarged'),
    board = $('layer-preview'),
    trigger = board || $('inspect');
  let zoom, ratio;

  function size(factor) {
    const bounds = frame.getBoundingClientRect();
    const center = pane.getBoundingClientRect();
    const x = bounds.width ? (center.left + pane.clientWidth / 2 - bounds.left) / bounds.width : 0.5;
    const y = bounds.height ? (center.top + pane.clientHeight / 2 - bounds.top) / bounds.height : 0.5;
    zoom = Math.min(8, Math.max(1, factor));
    const width = Math.min(pane.clientWidth, pane.clientHeight * ratio) * zoom;
    frame.style.width = width + 'px';
    frame.style.height = width / ratio + 'px';
    $('zoom-value').textContent = zoom + '×';
    $('zoom-out').disabled = zoom === 1;
    $('zoom-in').disabled = zoom === 8;
    pane.scrollTo(x * width - pane.clientWidth / 2, y * width / ratio - pane.clientHeight / 2);
  }

  if (board) trigger.disabled = false;
  trigger.onclick = () => {
    const source = (board || $('vector')).querySelector('svg');
    const svg = source.cloneNode(true);
    // Each inline board mask needs a unique fragment identifier.
    const mask = svg.querySelector('mask');
    if (mask) {
      mask.id += '-detail';
      svg.querySelector('[mask]').setAttribute('mask', 'url(#' + mask.id + ')');
    }
    ratio = board ? svg.viewBox.baseVal.width / svg.viewBox.baseVal.height
      : Number($('vector').style.getPropertyValue('--ratio'));
    frame.replaceChildren(svg);
    frame.removeAttribute('style');
    dialog.showModal();
    size(1);
    pane.focus();
  };
  dialog.onclose = () => frame.replaceChildren();
  $('dismiss').onclick = () => dialog.close();
  $('zoom-in').onclick = () => size(zoom * 2);
  $('zoom-out').onclick = () => size(zoom / 2);
  window.addEventListener('resize', () => {
    if (dialog.open) size(zoom);
  });
})();
