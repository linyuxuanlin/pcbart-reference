const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');

module.exports = async function exerciseStencil(p, base, out, width, en = false) {
  await p.goto(new URL('stencilpro/', base).href, { waitUntil: 'networkidle' });
  const traffic = [];
  const record = (r) => traffic.push(r.url());
  p.on('request', record);
  const $ = (s) => p.locator(s);
  const ready = () => p.waitForFunction(() => !document.querySelector('#save-report').disabled);
  const getFile = async (selector) => {
    const event = p.waitForEvent('download');
    await $(selector).click();
    return fs.readFileSync(await (await event).path(), 'utf8');
  };
  await ready();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (en) {
    assert.match(await $('#stats').innerText(), /contours?.*holes?.*vertices.*mm\/px/);
    assert.match(await $('#measurements').innerText(), /Short runs[\s\S]*Narrow gaps[\s\S]*Small islands/);
  }
  await p.screenshot({ path: path.join(out, 'stencil-' + width + '.png') });
  await $('#measurements button').first().click();
  assert.equal(await $('#vector ellipse[stroke=white]').count(), 1);
  await $('#inspect').click();
  await $('#zoom-in').click();
  await p.screenshot({ path: path.join(out, 'markers-' + width + '.png') });
  await $('#dismiss').click();
  assert.match(await getFile('#save-svg'), /CC BY 4.0/);
  await $('#threshold').press('ArrowRight');
  await ready();
  assert.equal(await $('#level').textContent(), '129');
  // Encode a synthetic raster in the browser with a hole, a pinprick,
  // two bars one pixel apart and a transparent exterior.
  const load = async (type = 'image/png', blank = false) => {
    const bytes = await p.evaluate(
      ({ type, blank }) => {
        const canvas = document.createElement('canvas');
        canvas.width = 100;
        canvas.height = 60;
        const c = canvas.getContext('2d');
        if (type !== 'image/png') {
          c.fillStyle = '#fff';
          c.fillRect(0, 0, 100, 60);
        }
        if (!blank) {
          c.fillStyle = '#000';
          c.fillRect(2, 2, 50, 50);
          c.fillRect(70, 2, 7, 44);
          c.fillRect(78, 2, 7, 44);
          c.fillRect(95, 55, 1, 1);
          c.fillStyle = '#fff';
          c.fillRect(10, 10, 30, 30);
        }
        return canvas.toDataURL(type).split(',')[1];
      },
      { type, blank },
    );
    await $('#raster').setInputFiles({
      name: 'local.' + type.split('/')[1],
      mimeType: type,
      buffer: Buffer.from(bytes, 'base64'),
    });
    await ready();
  };
  for (const type of ['image/jpeg', 'image/webp', 'image/png']) {
    await load(type);
    assert.match(await $('#resolution').innerText(), /100 × 60/);
    assert.equal(await $('#save-svg').isEnabled(), true);
  }
  await $('[name=widthMm]').fill('10');
  await ready();
  assert.equal(await $('[name=heightMm]').inputValue(), '6');
  const r = JSON.parse(await getFile('#save-report'));
  assert.doesNotMatch(JSON.stringify(r), /local\.png|"gray"|data:image|Meridian/);
  if (en) {
    assert.doesNotMatch(JSON.stringify(r), /[\p{Script=Han}]/u);
    assert.match(r.disclaimer, /axis-aligned.*CAD DRC/);
    assert.match(r.method, /four-connected/);
  }
  assert.equal(r.holes, 1);
  assert.equal(r.components, 4);
  assert.equal(r.checks.island.count, 1);
  assert.equal(r.checks.gap.count, 44);
  assert.equal(r.checks.width.count, 2);
  await $('#measurements button').nth(1).click();
  assert.equal(await $('#vector ellipse').count(), 40);
  await $('#inspect').press('Enter');
  await $('#zoom-in').click();
  assert.equal(await $('#zoom-value').innerText(), '2×');
  assert.equal(await $('#enlarged ellipse').count(), 40);
  await p.keyboard.press('Escape');
  assert.equal(await $('#detail').isVisible(), false);
  const svg = await getFile('#save-svg');
  assert.match(svg, /width="10mm" height="6mm"/);
  assert.match(svg, /fill-rule="evenodd"/);
  assert.doesNotMatch(svg, /ellipse|image|CC BY|local.png/);
  for (const name of ['minWidth', 'minGap', 'minArea']) await $('[name=' + name + ']').fill('0.001');
  await ready();
  const changed = JSON.parse(await getFile('#save-report'));
  for (const key of ['width', 'gap', 'island']) {
    assert.equal(changed.checks[key].target, 0.001);
    assert.equal(changed.checks[key].count, 0);
  }
  assert.equal(await $('#measurements button:disabled').count(), 3);
  await $('[name=invert]').check();
  await ready();
  assert.equal(JSON.parse(await getFile('#save-report')).pixels, 6000 - r.pixels);
  await $('[name=lock]').uncheck();
  await $('[name=heightMm]').fill('30');
  await ready();
  assert.match(await getFile('#save-svg'), /width="10mm" height="30mm"/);
  const box = await $('#vector svg').boundingBox();
  assert.ok(Math.abs(box.height / box.width - 3) < 0.01);
  await $('#inspect').click();
  await $('#zoom-in').click();
  const enlarged = await $('#enlarged svg').boundingBox();
  assert.ok(Math.abs(enlarged.height / enlarged.width - 3) < 0.01);
  await $('#dismiss').click();
  await $('[name=heightMm]').fill('0');
  await p.waitForFunction(
    (text) => document.querySelector('#feedback').textContent.includes(text),
    en ? 'input range' : '输入范围',
  );
  assert.equal(await $('#save-svg').isDisabled(), true);
  await $('#demo').click();
  await ready();
  // A 7 × 7 square on a 7 × 11 canvas at exactly the cutoff. Both axes
  // should pass even when the linked dimension has a recurring decimal.
  const square = await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 7;
    canvas.height = 11;
    canvas.getContext('2d').fillRect(0, 0, 7, 7);
    return canvas.toDataURL().split(',')[1];
  });
  await $('#raster').setInputFiles({
    name: 'square.png',
    mimeType: 'image/png',
    buffer: Buffer.from(square, 'base64'),
  });
  await ready();
  await $('[name=widthMm]').fill('0.3');
  await ready();
  const exact = JSON.parse(await getFile('#save-report'));
  assert.equal(exact.checks.width.count, 0);
  assert.ok(Math.abs(exact.options.heightMm - 3.3 / 7) < 1e-12);
  await $('#demo').click();
  await ready();
  await load('image/png', true);
  assert.equal(await $('#save-svg').isDisabled(), true);
  assert.match(await $('#feedback').innerText(), en ? /No pixels selected/ : /没有选中/);
  await $('[name=invert]').check();
  await ready();
  assert.match(await $('#feedback').innerText(), en ? /All pixels selected/ : /整个画面/);
  const diagonal = await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    const ctx = canvas.getContext('2d');
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillRect(1, 1, 1, 1);
    return canvas.toDataURL().split(',')[1];
  });
  await $('#raster').setInputFiles({
    name: 'diagonal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(diagonal, 'base64'),
  });
  await ready();
  assert.match(
    await $('#feedback').innerText(),
    en ? /contacts: 1.*zero.*Coarse sampling/ : /对角点接触.*采样偏粗/,
  );
  await $('#raster').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') });
  await p.waitForFunction(
    (text) => document.querySelector('#feedback').textContent.includes(text),
    en ? 'Cannot read' : '无法读取',
  );
  assert.equal(await $('#save-report').isDisabled(), true);
  assert.equal(await $('#vector svg').count(), 0);
  assert.equal(await $('#original').evaluate((c) => c.width), 0);
  await $('#demo').click();
  await ready();
  p.off('request', record);
  assert.deepEqual(traffic, []);
};
