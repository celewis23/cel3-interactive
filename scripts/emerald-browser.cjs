/* eslint-disable @typescript-eslint/no-require-imports -- This standalone CommonJS tool loads Playwright from an optional external installation. */
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const browser=await chromium.launch({...(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {}),headless:true});const page=await browser.newPage({viewport:{width:390,height:900}});const checks=[];const base=(process.argv[2] || 'http://localhost:3005').replace(/\/$/,'')+'/mockups/emerald-alchemist';
async function go(route){await page.goto(base+'/'+route);await page.waitForSelector('#dc-root button');await page.waitForTimeout(500)}

const matrix=[];
for(const width of [1440,768,390,375]) for(const route of ['', 'a/website','a/app','a/admin','b/website','b/app','b/admin','proposal']) {
  await page.setViewportSize({width,height:900});const response=await page.goto(base+(route?'/'+route:''));
  await page.waitForSelector('#dc-root');await page.waitForTimeout(250);
  assert.equal(response.status(),200,route);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow at '+width);
  assert.equal(await page.locator('.sc-has-error,.sc-placeholder-error').count(),0,route+' runtime error');
  matrix.push({route:route||'start',width,result:'PASS'});
}
console.table(matrix);
await page.setViewportSize({width:390,height:900});

for(const d of ['a','b']){
await go(d+'/website');
const format=page.getByRole('button',{name:'In person',exact:d==='b'}).last();await format.click();assert.equal(await format.getAttribute('aria-pressed'),'true');
if(d==='a'){await page.getByRole('button',{name:'January 16, times open',exact:true}).click();await page.getByRole('button',{name:'5:00 PM',exact:true}).click();assert.match(await page.locator('body').innerText(),/January 16, 2027 · 5:00 PM/)}else{await page.getByRole('button',{name:'Next week',exact:true}).click();assert.match(await page.locator('body').innerText(),/Jan 20 – 23/)}
await page.getByRole('button',{name:d==='a'?'Continue to payment':'Pay & confirm',exact:true}).click();await page.getByRole('button',{name:'Confirm demo booking'}).click();assert.match(await page.locator('dialog').innerText(),/Booked!/);checks.push(d+' website booking');
await go(d+'/app');await page.getByRole('button',{name:'Book',exact:true}).last().click();
const pay=page.getByRole('button',{name:/Pay.*Stripe|Pay.*confirm|Pay \$/}).first();await pay.click();assert.match(await page.locator('body').innerText(),/Booked|confirmed|booked/);checks.push(d+' app payment');
await page.getByRole('button',{name:d==='a'?'Messages':'Voice',exact:true}).last().click();const rec=page.getByRole('button',{name:/record/i}).first();await rec.click();assert.match(await page.locator('body').innerText(),/Recording/);checks.push(d+' voice recording');
}
await go('a/admin');const sw=page.getByRole('switch',{name:'Wed availability'});assert.equal(await sw.getAttribute('aria-checked'),'true');await sw.click();assert.equal(await sw.getAttribute('aria-checked'),'false');checks.push('availability switches');
await go('b/admin');await page.getByRole('button',{name:'Voice',exact:true}).last().click();assert.ok(await page.locator('[style*="opacity: 0.18"]').count()>0);await page.getByRole('searchbox').fill('Jasmine');assert.equal(await page.locator('tbody tr:visible').count(),1);checks.push('admin filters and search');
await go('proposal');let posted;
await page.route('**/api/mockups/emerald-alchemist/proposal/checkout',async r=>{posted=r.request().postDataJSON();await r.fulfill({status:400,json:{error:'QA intercepted — no charge'}})});
await page.locator('#booking-form input[name=email]').fill('qa@example.com');await page.locator('#booking-form input[name=agreed]').check();
await page.locator('select[name=paymentPlan]').selectOption('split');await page.getByRole('button',{name:'Book now · Pay $600',exact:true}).click();await page.waitForTimeout(300);assert.equal(posted.paymentPlan,'split');assert.match(await page.locator('#booking-status').innerText(),/QA intercepted/);
await page.locator('select[name=paymentPlan]').selectOption('full');await page.getByRole('button',{name:'Book now · Pay $1,200',exact:true}).click();await page.waitForTimeout(300);assert.equal(posted.paymentPlan,'full');checks.push('proposal full and split submission');
await page.route('**/api/mockups/emerald-alchemist/proposal/ask',async r=>{posted=r.request().postDataJSON();await r.fulfill({status:201,json:{ok:true}})});await page.locator('#question-form input[name=email]').fill('qa@example.com');await page.locator('#question-form textarea').fill('Can we discuss the launch?');await page.getByRole('button',{name:'Send my question'}).click();await page.waitForTimeout(300);assert.match(await page.locator('#question-status').innerText(),/Question received/);assert.equal(posted.name,'Extasis Bouton');checks.push('question form submission');
await page.route('**/api/mockups/emerald-alchemist/proposal/session?*',async r=>r.fulfill({status:200,json:{paid:true,balanceCents:60000,direction:'Direction B · Modern Emerald'}}));
await page.goto(base+'/proposal?session_id=cs_test_1234567890');await page.waitForSelector('#paid-summary');
assert.match(await page.locator('#booking-form').innerText(),/Thank you, Extasis/);
assert.match(await page.locator('#paid-summary').innerText(),/\$600 deposit/);checks.push('verified deposit confirmation');
await page.goto(base+'/proposal?canceled=1');await page.waitForSelector('#booking-status');await page.waitForTimeout(300);
assert.match(await page.locator('#booking-status').innerText(),/Payment canceled/);checks.push('canceled checkout return');
console.log(checks);await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
