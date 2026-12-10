/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {}) });
  const page = await browser.newPage();
  const base = (process.env.MOCKUP_BASE || 'http://localhost:3005') + '/mockups/michaelmillions';
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ['', 'a/website', 'b/website', 'proposal']) {
      const response = await page.goto(base + (route ? '/' + route : ''));
      await page.waitForSelector('#dc-root');
      assert.equal(response.status(), 200);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, route + ' overflows at ' + width);
      if (route.endsWith('/website') && width <= 768) {
        const toggle = page.locator('.menu-toggle');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        await page.locator('.artist-links a').first().click();
        assert.equal(await page.getByRole('button', { name: 'Menu', exact: true }).getAttribute('aria-expanded'), 'false');
        await page.getByRole('tab', { name: 'Side B EP', exact: true }).click();
        await page.locator('ol button').nth(1).click();
        assert.equal(await page.locator('ol button').nth(1).getAttribute('aria-pressed'), 'true');
        const listen = page.locator(route[0] === 'a' ? '#listen' : '#b-listen');
        const cta = page.getByRole('link', { name: /^(Open in|Play on) YouTube Music/ }).last();
        const distance = await cta.evaluate((el, id) => el.getBoundingClientRect().bottom - document.querySelector(id).getBoundingClientRect().top, route[0] === 'a' ? '#listen' : '#b-listen');
        assert.ok(distance < (width <= 360 ? 1250 : 1150), route + ' player requires too much scrolling at ' + width + ': ' + distance);
        if (width === 390) {
          await page.screenshot({ path: require('node:os').tmpdir() + '/mm-responsive-' + route[0] + '-listen.png' });
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({ path: require('node:os').tmpdir() + '/mm-responsive-' + route[0] + '-hero.png' });
        }
        assert.ok(await listen.isVisible());
      }
      console.log(width, route || 'hub', 'PASS');
    }
  }
  assert.deepEqual(errors, []);
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });


