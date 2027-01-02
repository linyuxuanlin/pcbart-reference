const { chromium } = require(process.env.PW_PATH || 'playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const root = process.env.TEST_URL || 'http://127.0.0.1:18766/',
  out = process.env.SCREENSHOT_DIR || '/tmp/pcbart-ui-test';
const expectedCSP = fs.readFileSync(path.join(__dirname, '../public/_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)[1];
const origin = new URL(root).origin;
const knownBlockedBeacon = text => new URL(root).hostname === 'pcbart.wiki-power.com' && /Loading the script 'https:\/\/static[.]cloudflareinsights[.]com\/beacon[.]min[.]js[^']*' violates.*script-src 'self'.*action has been blocked/i.test(text);
const isExternal = url => !url.startsWith('blob:') && !url.startsWith('data:') && new URL(url).origin !== origin;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: process.env.TEST_PROXY ? ['--proxy-server=' + process.env.TEST_PROXY] : [],
  });
  try {
    for (const en of [false, true]) {
      const base = new URL(en ? 'en/' : './', root).href;
      const outDir = path.join(out, en ? 'en' : 'zh');
      fs.mkdirSync(outDir, { recursive: true });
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
        const blocked = [], docs = [];
        p.on('console', msg => { if (/Content Security Policy/i.test(msg.text())) { if (knownBlockedBeacon(msg.text())) blocked.push(msg.text()); else errors.push(msg.text()); } });
        p.on('response', r => { if (isExternal(r.url())) errors.push('External response: ' + r.url()); if (r.request().resourceType() === 'document' && !isExternal(r.url()) && r.status() === 200) { docs.push(r.url()); if (r.headers()['content-security-policy'] !== expectedCSP) errors.push('CSP mismatch: ' + r.url()); } });
        p.on('request', r => { if (isExternal(r.url()) && !(/^https:\/\/static[.]cloudflareinsights[.]com\/beacon[.]min[.]js/.test(r.url()) && new URL(root).hostname === 'pcbart.wiki-power.com')) errors.push('External request: ' + r.url()); });
        const fit = async () => {
          const overflow = await p.evaluate(() => {
            const targets = document.querySelectorAll(
              'html,dialog[open],.nav,.toolbar,#brief-bar,.workbench,.check-counts,.metric-grid,.compare,.layer-controls',
            );
            return [...targets]
              .filter((el) => el.scrollWidth > el.clientWidth + 1)
              .map((el) => el.id || el.className || el.tagName);
          });
          assert.deepEqual(overflow, [], p.url() + ' at ' + width + ' overflow: ' + overflow);
          if (en)
            assert.doesNotMatch(
              (await p.locator('body').innerText()).replace('中文', ''),
              /[\p{Script=Han}]/u,
            );
        };
        await p.goto(base, { waitUntil: 'networkidle' });
        await p.waitForFunction(() =>
          document.querySelector('#result-count').textContent.includes('20 / 20'),
        );
        assert.equal(await p.locator('.tile:visible').count(), 20);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await p.screenshot({ path: path.join(outDir, 'home-' + width + '.png') });
        await fit();
        await p.keyboard.press('Tab');
        assert.equal(await p.locator('.skip-link').evaluate((el) => el === document.activeElement), true);
        await p.locator(en ? '[data-category-filter=cutouts]' : '[data-category-filter=切割]').press('Enter');
        assert.equal(await p.locator('.tile:visible').count(), 4);
        await p.locator('#search').fill(en ? 'circular window' : '圆窗');
        await p.reload();
        assert.equal(await p.locator('#search').inputValue(), en ? 'circular window' : '圆窗');
        assert.equal(await p.locator('.tile:visible').count(), 1);
        await p.locator('[data-pick=orbit-window]').click();
        assert.equal(await p.locator('#brief-bar').isVisible(), true);
        await fit();
        await p.locator('#brief-open').press('Enter');
        assert.match(await p.locator('#brief-text').inputValue(), en ? /Orbit/ : /轨道窗/);
        await p.locator('#brief-goal').fill(en ? 'Decorative panel' : '测试目标');
        await p.locator('#brief-constraints').fill('60 × 40 mm');
        await fit();
        await p.locator('#copy-brief').click();
        await p.waitForFunction(() => document.querySelector('#brief-status').textContent.length > 0);
        assert.match(await p.locator('#brief-text').inputValue(), en ? /Decorative panel/ : /测试目标/);
        let promise = p.waitForEvent('download');
        await p.locator('#download-brief').click();
        const file = await promise;
        assert.match(file.suggestedFilename(), /\.md$/);
        const md = fs.readFileSync(await file.path(), 'utf8');
        assert.equal(md, await p.locator('#brief-text').inputValue());
        assert.match(md, /60 × 40 mm[\s\S]*orbit-window[\s\S]*23\.6 mm[\s\S]*CC BY 4.0/);
        if (en) assert.doesNotMatch(md, /[\p{Script=Han}]/u);
        await p.locator('#close-brief').click();
        await p.locator('#search').fill('no-match-abc');
        assert.equal(await p.locator('#no-results').isVisible(), true);
        await p.locator('#empty-reset').click();
        assert.equal(await p.locator('.tile:visible').count(), 20);
        await p.locator('#clear-picked').click();
        for (const b of (await p.locator('[data-pick]').all()).slice(0, 5)) await b.click();
        assert.equal(await p.locator('[data-pick]:disabled').count(), 15);
        await p.locator('#compare-open').press('Space');
        assert.equal(await p.locator('#comparison article').count(), 5);
        await fit();
        await p.keyboard.press('Escape');
        assert.equal(await p.locator('#compare-dialog').isVisible(), false);
        await p.reload();
        assert.equal(await p.locator('[data-pick][aria-pressed=true]').count(), 5);
        await p.locator('#clear-picked').click();
        await p.locator('#search').fill(en ? 'silkscreen' : '丝印');
        await p.locator('#reset-filter').click();
        assert.equal(await p.locator('#search').inputValue(), '');
        await p.locator('[name=copperWidth]').fill('0.1');
        await p.locator('#review-form [type=submit]').click();
        assert.match(await p.locator('.check-result').first().innerText(), en ? /Review/ : /需复核/);
        await p.locator('#demo-review').click();
        assert.ok((await p.locator('.status.review').count()) > 0);
        assert.ok((await p.locator('.status.unknown').count()) > 0);
        await fit();
        await p.screenshot({ path: path.join(outDir, 'review-' + width + '.png') });
        promise = p.waitForEvent('download');
        await p.locator('#download-review').click();
        const reviewDownload = await promise;
        assert.equal(reviewDownload.suggestedFilename(), 'pcbart-preflight.json');
        const report = JSON.parse(fs.readFileSync(await reviewDownload.path(), 'utf8'));
        assert.equal(report.checks.find((c) => c.id === 'cornerRadius').target, 0.7);
        assert.equal(report.checks.find((c) => c.id === 'copperVcut').status, 'na');
        assert.equal(report.checks.find((c) => c.id === 'outlineClosed').status, 'reported');
        if (en) assert.doesNotMatch(JSON.stringify(report), /[\p{Script=Han}]/u);
        await p.locator('[name=flag-silk]').selectOption('false');
        assert.equal(await p.locator('[name=silkTextHeight]').isDisabled(), true);
        assert.equal(await p.locator('#download-review').count(), 0);
        await p.locator('[name=profile]').selectOption('other');
        await p.locator('#review-form [type=submit]').click();
        assert.match(await p.locator('#review-results').innerText(), en ? /Outside/ : /超出/);
        assert.match(await p.locator('.check-result').first().innerText(), en ? /Unknown/ : /未知/);
        await fit();
        await p.locator('#review-form [type=reset]').click();
        await p.locator('#review-results a[href="sources/"]').waitFor();
        await p.goto(new URL('case/orbit-window/', base).href, { waitUntil: 'networkidle' });
        assert.match(await p.locator('h1').innerText(), en ? /Orbit/ : /轨道窗/);
        assert.equal(await p.locator('#layer-preview svg').count(), 1);
        const swatches = await p.locator('[data-layer-toggle] span').evaluateAll(nodes => nodes.map(e => getComputedStyle(e).backgroundColor));
        assert.ok(swatches.length > 0 && swatches.every(c => c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent'));
        await p.locator('[data-layer-toggle=cuts]').click();
        assert.equal(
          await p.locator('#layer-preview [data-layer=cuts]').evaluate((el) => getComputedStyle(el).display),
          'none',
        );
        await p.locator('#restore').click();
        assert.equal(await p.locator('[data-layer-toggle=cuts]').getAttribute('aria-pressed'), 'true');
        await p.locator('[data-layer-toggle=exposed]').click();
        assert.equal(
          await p.locator('#layer-preview [data-layer=exposed]').evaluate((el) => getComputedStyle(el).display),
          'none',
        );
        await p.locator('#layer-preview').press('Enter');
        await p.locator('#zoom-in').click();
        assert.equal(
          await p.locator('#enlarged [data-layer=exposed]').evaluate((e) => getComputedStyle(e).display),
          'none',
        );
        assert.equal(await p.locator('#enlarged mask').count(), 1);
        assert.equal(
          await p.locator('#enlarged [mask]').getAttribute('mask'),
          'url(#' + (await p.locator('#enlarged mask').getAttribute('id')) + ')',
        );
        await p.screenshot({ path: path.join(outDir, 'layers-' + width + '.png') });
        await p.keyboard.press('Escape');
        await p.locator('#restore').click();
        promise = p.waitForEvent('download');
        await p.locator('a[download]').click();
        assert.match(fs.readFileSync(await (await promise).path(), 'utf8'), /data-layer="cuts"/);
        await p.screenshot({ path: path.join(outDir, 'case-' + width + '.png') });
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        promise = p.waitForEvent('download');
        await p.locator('#case-brief').click();
        const single = await promise;
        assert.equal(single.suggestedFilename(), 'orbit-window-brief.md');
        const singleBrief = fs.readFileSync(await single.path(), 'utf8');
        assert.match(singleBrief, en ? /Orbit \[orbit-window\]/ : /轨道窗/);
        if (en) assert.doesNotMatch(singleBrief, /[\p{Script=Han}]/u);
        await fit();
        await p.locator('.language').click();
        assert.match(await p.locator('h1').innerText(), en ? /轨道窗/ : /^Orbit$/);
        for (const route of ['guides/', 'sources/', 'developers/']) {
          await p.goto(new URL(route, base).href);
          await fit();
        }
        await require('./browser-stencil.cjs')(p, base, outDir, width, en);
        await fit();
        assert.ok(docs.length > 5, 'expected enforced CSP on document navigations');
        assert.deepEqual(errors, []);
        await context.close();
        console.log('PASS browser', base, width, 'CSP documents', docs.length, 'expected blocked host beacon notices', blocked.length);
      }
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      const noJS = await page.goto(base);
      assert.equal(noJS.headers()['content-security-policy'], expectedCSP);
      assert.ok(await page.locator('#review-controls').evaluate(el => el.disabled && el.matches(':disabled')));
      assert.ok(await page.locator('#review-form [name=copperWidth]').evaluate(el => el.matches(':disabled')));
      assert.ok(await page.locator('#review-form [type=submit]').isDisabled());
      assert.equal(await page.locator('.tile').count(), 20);
      await page.goto(new URL('case/aurora-rings/', base).href);
      assert.match(await page.locator('h1').innerText(), en ? /^Aurora$/ : /极光环/);
      assert.equal(await page.locator('meta[description]').count(), 0);
      assert.equal(await page.locator('meta[name=description]').count(), 1);
      assert.match(await page.locator('link[rel=canonical]').getAttribute('href'), /case\/aurora-rings\/$/);
      assert.ok((await page.locator('ul.source-list a').count()) > 0);
      await page.goto(new URL('developers/', base).href);
      const descriptorURL = new URL('ai-tool.json', root).href;
      const link = page.getByRole('link', { name: 'ai-tool.json', exact: true });
      assert.ok(await link.isVisible());
      const [response] = await Promise.all([page.waitForResponse(descriptorURL), link.click()]);
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /^application\/json\b/);
      assert.deepEqual(await response.json(), require('../public/ai-tool.json'));
      await context.close();
      console.log('PASS no-JS static case, canonical, description, source links and developer descriptor');
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
