const { chromium } = require(process.env.PW_PATH || 'playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const base = process.env.TEST_URL || 'http://127.0.0.1:18766/',
  out = process.env.SCREENSHOT_DIR || '/tmp/pcbart-ui-test';
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: process.env.TEST_PROXY ? ['--proxy-server=' + process.env.TEST_PROXY] : [],
  });
  try {
    for (const width of [1440, 768, 390, 320]) {
      const context = await browser.newContext({
          viewport: { width, height: 950 },
          acceptDownloads: true,
          reducedMotion: 'reduce',
        }),
        p = await context.newPage(),
        errors = [];
      p.setDefaultTimeout(6000);
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base, { waitUntil: 'networkidle' });
      await p.waitForFunction(() => document.querySelector('#result-count').textContent.includes('20 / 20'));
      assert.equal(await p.locator('.tile:visible').count(), 20);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await p.screenshot({ path: path.join(out, 'home-' + width + '.png') });
      await p.locator('[data-category-filter=切割]').click();
      assert.equal(await p.locator('.tile:visible').count(), 4);
      await p.locator('#search').fill('圆窗');
      assert.equal(await p.locator('.tile:visible').count(), 1);
      await p.locator('[data-pick=orbit-window]').click();
      assert.equal(await p.locator('#brief-bar').isVisible(), true);
      await p.locator('#brief-open').click();
      assert.match(await p.locator('#brief-text').inputValue(), /轨道窗/);
      await p.locator('#brief-goal').fill('测试目标');
      await p.locator('#copy-brief').click();
      await p.waitForFunction(() => document.querySelector('#brief-status').textContent.length > 0);
      assert.match(await p.locator('#brief-text').inputValue(), /测试目标/);
      let promise = p.waitForEvent('download');
      await p.locator('#download-brief').click();
      assert.match((await promise).suggestedFilename(), /\.md$/);
      await p.locator('#close-brief').click();
      await p.locator('#search').fill('no-match-abc');
      assert.equal(await p.locator('#no-results').isVisible(), true);
      await p.locator('#empty-reset').click();
      assert.equal(await p.locator('.tile:visible').count(), 20);
      await p.locator('#clear-picked').click();
      for (const b of (await p.locator('[data-pick]').all()).slice(0, 5)) await b.click();
      assert.equal(await p.locator('[data-pick]:disabled').count(), 15);
      await p.reload();
      assert.equal(await p.locator('[data-pick][aria-pressed=true]').count(), 5);
      await p.locator('#clear-picked').click();
      await p.locator('#search').fill('丝印');
      await p.locator('#reset-filter').click();
      assert.equal(await p.locator('#search').inputValue(), '');
      await p.locator('[name=copperWidth]').fill('0.1');
      await p.locator('#review-form [type=submit]').click();
      assert.match(await p.locator('.check-result').first().innerText(), /需复核/);
      await p.locator('#demo-review').click();
      assert.ok((await p.locator('.status.review').count()) > 0);
      assert.ok((await p.locator('.status.unknown').count()) > 0);
      await p.screenshot({ path: path.join(out, 'review-' + width + '.png') });
      promise = p.waitForEvent('download');
      await p.locator('#download-review').click();
      assert.equal((await promise).suggestedFilename(), 'pcbart-preflight.json');
      await p.locator('[name=profile]').selectOption('other');
      await p.locator('#review-form [type=submit]').click();
      assert.match(await p.locator('#review-results').innerText(), /超出/);
      assert.match(await p.locator('.check-result').first().innerText(), /未知/);
      await p.goto(new URL('case/orbit-window/', base).href, { waitUntil: 'networkidle' });
      assert.match(await p.locator('h1').innerText(), /轨道窗/);
      assert.equal(await p.locator('#layer-preview svg').count(), 1);
      await p.locator('[data-layer-toggle=cuts]').click();
      assert.equal(
        await p.locator('#layer-preview [data-layer=cuts]').evaluate((el) => el.style.display),
        'none',
      );
      await p.locator('#restore').click();
      assert.equal(await p.locator('[data-layer-toggle=cuts]').getAttribute('aria-pressed'), 'true');
      await p.locator('[data-layer-toggle=exposed]').click();
      assert.equal(
        await p.locator('#layer-preview [data-layer=exposed]').evaluate((el) => el.style.display),
        'none',
      );
      await p.locator('#layer-preview').click();
      await p.locator('#zoom-in').click();
      assert.equal(await p.locator('#enlarged [data-layer=exposed]').evaluate((e) => e.style.display), 'none');
      assert.equal(await p.locator('#enlarged mask').count(), 1);
      assert.equal(await p.locator('#enlarged [mask]').getAttribute('mask'),
        'url(#' + await p.locator('#enlarged mask').getAttribute('id') + ')');
      await p.screenshot({ path: path.join(out, 'layers-' + width + '.png') });
      await p.keyboard.press('Escape');
      await p.locator('#restore').click();
      promise = p.waitForEvent('download');
      await p.locator('a[download]').click();
      assert.match(fs.readFileSync(await (await promise).path(), 'utf8'), /data-layer="cuts"/);
      await p.screenshot({ path: path.join(out, 'case-' + width + '.png') });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      promise = p.waitForEvent('download');
      await p.locator('#case-brief').click();
      assert.equal((await promise).suggestedFilename(), 'orbit-window-brief.md');
      await require('./browser-stencil.cjs')(p, base, out, width);
      assert.deepEqual(errors, []);
      await context.close();
      console.log('PASS browser', width);
    }
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(new URL('case/aurora-rings/', base).href);
    assert.match(await page.locator('h1').innerText(), /极光环/);
    assert.equal(await page.locator('meta[description]').count(), 0);
    assert.equal(await page.locator('meta[name=description]').count(), 1);
    assert.match(await page.locator('link[rel=canonical]').getAttribute('href'), /case\/aurora-rings\/$/);
    assert.ok((await page.locator('ul.source-list a').count()) > 0);
    await page.goto(new URL('developers/', base).href);
    const descriptorURL = new URL('ai-tool.json', base).href;
    const link = page.getByRole('link', { name: 'ai-tool.json', exact: true });
    assert.ok(await link.isVisible());
    const [response] = await Promise.all([page.waitForResponse(descriptorURL), link.click()]);
    assert.equal(response.status(), 200);
    assert.match(response.headers()['content-type'], /^application\/json\b/);
    assert.deepEqual(await response.json(), require('../public/ai-tool.json'));
    await context.close();
    console.log('PASS no-JS static case, canonical, description, source links and developer descriptor');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
