// Usage: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/sayswhatshewants-browser.mjs [origin]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.argv[2] || 'http://127.0.0.1:3012';
const root = '/mockups/sayswhatshewants';
const routes = ['', 'proposal', ...['a','b'].flatMap(o => ['', '/services','/about','/book','/workshops','/app','/app/overview','/admin'].map(p => o+p))];
const browser = await chromium.launch({headless:true});
const failures = [], reports = [], localLinks = new Set();
await fs.mkdir('artifacts/sayswhatshewants', {recursive:true});
try {
  for (const width of [390,768,1440]) {
    const context = await browser.newContext({viewport:{width,height:width === 390 ? 844 : 1000}});
    const page = await context.newPage();
    page.on('pageerror', e => failures.push(`${width}: ${e.message}`));
    page.on('response', res => {if(res.url().startsWith(origin) && res.status() >= 400) failures.push(`${res.status()} ${res.url()}`);});
    for (const route of routes) {
      const response = await page.goto(`${origin}${root}${route ? '/'+route : ''}`);
      await page.waitForFunction(() => document.querySelector('#preview')?.children.length || document.querySelector('.plate'));
      await page.evaluate(() => document.fonts.ready);
      assert.equal(response.status(), 200);
      assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex, nofollow/);
      const broken = await page.locator('img').evaluateAll(images => images.filter(i=>!i.complete || i.naturalWidth === 0).map(i=>i.src));
      assert.deepEqual(broken, [], `${route} broken images`);
      const overflow = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
      if (overflow.scroll > overflow.client + 1) failures.push(`${width} ${route}: horizontal overflow ${JSON.stringify(overflow)}`);
      for (const url of await page.locator('a[href]').evaluateAll(links => links.map(a=>a.href))) if(url.startsWith(origin+root) && !url.includes('#')) localLinks.add(url);
      if (['','a','b','a/app','b/app','a/admin','b/admin','proposal'].includes(route)) await page.screenshot({path:`artifacts/sayswhatshewants/${width}-${route.replaceAll('/','-') || 'start'}.png`,fullPage:true});
      if (/^[ab](?:\/(?:services|about|book|workshops))?$/.test(route)) assert.match(await page.locator('footer').innerText(), /988/);
      if (/\/services$/.test(route)) {
        const details = page.locator('details').first();
        await details.locator('summary').click(); assert(await details.getAttribute('open') !== null);
        await details.locator('summary').click(); assert.equal(await details.getAttribute('open'), null);
      }
      if (/\/book$/.test(route)) {
        await page.getByRole('button',{name:/Couples/}).click();
        await page.getByRole('button',{name:'Phone',exact:true}).click();
        await page.getByRole('button',{name:/Mon\s*14/}).click();
        await page.getByRole('button',{name:'8:30 PM',exact:true}).click();
        assert.match(await page.locator('aside').innerText(), /Couples[\s\S]*Phone[\s\S]*Dec 14 · 8:30 PM/);
        await page.getByRole('button',{name:/Continue/}).click();
        await page.getByRole('heading',{name:'You’re booked.'}).waitFor();
        assert.match(await page.getByRole('link',{name:'Open the app'}).getAttribute('href'), /\/[ab]\/app$/);
        await page.getByRole('button',{name:'Book another'}).click();
        await page.getByRole('button',{name:/Continue/}).waitFor();
      }
      if (/\/workshops$/.test(route)) {
        const requests=[];
        const record = req => {if(req.method() !== 'GET') requests.push(req.url());};
        page.on('request',record);
        await page.getByRole('button',{name:'Send request'}).click();
        await page.getByRole('heading',{name:'Request sent.'}).waitFor();
        assert.deepEqual(requests,[]); page.off('request',record);
        assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
      }
      if (/\/app$/.test(route)) {
        await page.getByRole('button',{name:'Join session',exact:true}).click();
        await page.getByRole('button',{name:/End (?:call|session)/}).click();
        await page.getByRole('button',{name:/Book Individual or couples/}).click();
        await page.getByRole('button',{name:'Couples',exact:true}).click();
        await page.getByRole('button',{name:'Phone',exact:true}).click();
        await page.getByRole('button',{name:/Confirm & pay/}).click();
        assert.match(await page.locator('#preview').innerText(), /You’re booked/);
        await page.getByRole('button',{name:'Back to home'}).click();
        for(const label of [/Messages 1 new/,/Forms 2 of 3/,/Billing Receipts/]) {
          await page.getByRole('button',{name:label}).click();
          await page.getByRole('button',{name:/^(?:Back|Home$)/}).first().click();
        }
        await page.getByRole('button',{name:'Profile',exact:true}).first().click();
        await page.getByRole('button',{name:'Home',exact:true}).last().click();
        for(const label of ['Book','Messages','Home','Profile','Home']) {
          const button=page.getByRole('button',{name:label,exact:true}).last();
          if(await button.count()) await button.click();
        }
      }
      if (/\/admin$/.test(route)) {
        const menu = route[0] === 'a' ? ['Dashboard','Calendar','Clients','Messages','Email','Billing','Forms'] : ['Today','Calendar','Clients','Chat','Email','Billing','Forms'];
        for(const [i,label] of menu.entries()) {
          await page.getByRole('button',{name:new RegExp(`^${label}(?:\\s*\\d*)?$`)}).first().click();
          const view=['dashboard','calendar','clients','messages','email','billing','forms'][i];
          assert.match(page.url(),new RegExp(`view=${view}`));
          const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
          if(size[0]>size[1]+1) failures.push(`${width} ${route}?view=${view}: overflow ${size}`);
          await page.reload();
          await page.waitForFunction(()=>document.querySelector('#preview')?.children.length);
          assert.match(page.url(),new RegExp(`view=${view}`));
        }
        await page.getByRole('button',{name:menu[0],exact:true}).click();
        for(const [label,view] of [['Open calendar','calendar'],['Create invoice','billing'],['Compose','email'],['Review','forms'],['View all','clients'],['Remind','billing'],['Reply','email']]) {
          const action = page.getByRole('link',{name:label,exact:true}).or(page.getByRole('button',{name:label,exact:true})).first();
          if(await action.count()) {await action.click(); assert.match(page.url(),new RegExp(`view=${view}`)); await page.getByRole('button',{name:menu[0],exact:true}).click();}
        }
      }
      if (route === 'proposal') {
        const money=[['full','$850','$1,700'],['main','$600','$1,200'],['side','$400','$800']];
        assert.equal(await page.locator('#pay').getAttribute('aria-disabled'),'true');
        for(const [id,deposit,total] of money) {
          await page.locator(`[data-id=${id}]`).click();
          await page.locator('#optDep').click(); assert.equal(await page.locator('#tDue').innerText(),deposit);
          await page.locator('#optFull').click(); assert.equal(await page.locator('#tDue').innerText(),total);
        }
        await page.locator('[data-id=full]').click(); await page.keyboard.press('ArrowRight');
        assert.equal(await page.locator('[data-id=main]').getAttribute('aria-checked'),'true');
        await page.locator('#agree').check(); assert.equal(await page.locator('#pay').getAttribute('aria-disabled'),'false');
        assert.match(await page.locator('#pay').innerText(),/Checkout link coming from C.L./);
        const before=page.url(); await page.locator('#pay').click(); assert.equal(page.url(),before);
        await page.locator('#agree').uncheck(); assert.equal(await page.locator('#pay').getAttribute('aria-disabled'),'true');
      }
      reports.push({width,route:root+(route?'/'+route:''),status:'passed'});
    }
    await context.close();
  }
  for(const url of localLinks) { const res=await fetch(url); if(!res.ok) failures.push(`Link ${res.status()} ${url}`); }
  await fs.writeFile('artifacts/sayswhatshewants/qa.json',JSON.stringify({reports,failures,linksChecked:localLinks.size},null,2));
  console.log(JSON.stringify({routesChecked:reports.length,linksChecked:localLinks.size,failures},null,2));
  assert.deepEqual(failures,[]);
} finally { await browser.close(); }
