/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const fakeAPI = `window.onSpotifyIframeApiReady({createController(mount,options,callback){
  window.musicCalls=[];const listeners={};let url=options.url;
  const frame=document.createElement('iframe');frame.title='Test Spotify player';frame.src='about:blank';mount.replaceWith(frame);
  const controller={loadEntity(next){url=next;window.musicCalls.push(['load',url]);},pause(){window.musicCalls.push(['pause']);},play(){window.musicCalls.push(['play',url]);listeners.playback_update?.({data:{playingURI:'spotify:track:'+new URL(url).pathname.split('/').pop(),isPaused:false,isBuffering:false}})},addListener(name,fn){listeners[name]=fn;}};
  window.musicCalls.push(['create',url]);callback(controller);setTimeout(()=>listeners.ready(),0);
}});`;
(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM});
  const base = (process.env.MOCKUP_BASE || 'http://localhost:3007') + '/mockups/michaelmillions';
  for (const direction of ['a','b']) for (const width of [320,390,1440]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    let requests=0;
    await page.route('https://open.spotify.com/embed/iframe-api/v1',route=>{requests++;return route.fulfill({contentType:'application/javascript',body:fakeAPI});});
    await page.goto(base+'/'+direction+'/website');
    await page.getByRole('tab',{name:'Side B EP',exact:true}).click();
    assert.equal(requests,0,'No player request before user chooses to play');
    for (const [key,label] of [['A','Side A EP'],['B','Side B EP'],['K','Keep Dealing EP']]) {
      await page.getByRole('tab',{name:label,exact:true}).click();
      const before=await page.evaluate(()=>window.musicCalls?.filter(c=>c[0]==='play').length||0);
      await page.waitForTimeout(30);
      assert.equal(await page.evaluate(()=>window.musicCalls?.filter(c=>c[0]==='play').length||0),before,'Changing EP does not autoplay');
      for (let index=0;index<4;index++) {
        await page.locator('ol button').nth(index).click();
        await page.waitForFunction(()=>window.musicCalls?.some(c=>c[0]==='play'));
        const expected=await page.evaluate(({key,index})=>window.MichaelTrackUris[key][index].split(':').pop(),{key,index});
        const played=await page.evaluate(()=>window.musicCalls.filter(c=>c[0]==='play').at(-1)[1]);
        assert.equal(new URL(played).pathname,'/track/'+expected);
        assert.match(await page.locator('#ep-player-status').innerText(),/Playing preview/);
        assert.equal(await page.locator('ol button').nth(index).getAttribute('aria-pressed'),'true');
      }
    }
    assert.equal(await page.locator('#ep-player-host iframe').count(),1,'Reuse a single player');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log(direction,width,'12 tracks, EP switching, user-initiated playback, responsive single player PASS');
    await page.close();
  }
  const page=await browser.newPage();
  await page.route('https://open.spotify.com/embed/iframe-api/v1',route=>route.abort());
  await page.goto(base+'/a/website');
  await page.getByRole('button',{name:'Play selected preview'}).click();
  await page.getByText('Spotify could not load. Press play to retry, or open the EP using a streaming-service link below.',{exact:true}).waitFor();
  assert.ok(await page.getByRole('link',{name:/Open in YouTube Music/}).isVisible());
  console.log('Network failure retains streaming links and retry message PASS');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
