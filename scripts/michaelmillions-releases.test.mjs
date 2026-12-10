import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const root = new URL('../public/mockups/michaelmillions/start-here/', import.meta.url);
const context = { window: {} };
vm.runInNewContext(await readFile(new URL('data.js', root), 'utf8'), context);
const releases = JSON.parse(JSON.stringify(context.window.MichaelAlbum));
test('three separate four-track EPs use verified titles and EP-local numbering', () => {
  assert.deepEqual(Object.keys(releases), ['A', 'B', 'K']);
  assert.deepEqual(releases.A.tracks, ['The Revelation', '...Of a Wise Man', 'Belongs To The World', "Whateva's Better"]);
  assert.deepEqual(releases.B.tracks, ['These Days', 'Climbing Out Of A Diamond', 'Stormy Monday Blues', 'Untitled #7']);
  assert.deepEqual(releases.K.tracks, ['Devils Pie II', 'Keep Dealing', "Don't Get Shot", 'Untitled #8']);
  for (const release of Object.values(releases)) { assert.equal(release.start, 1); assert.equal(release.tracks.length, 4); }
});
test('YouTube Music buttons open canonical full EP playlists, never a search or single song', () => {
  const ids = { A: 'OLAK5uy_nQy4gVq7Yp-SZxzD9S2ToR1yp0_9DtOkI', B: 'OLAK5uy_l82TSNxaZzA09f1Rn11vLdDQK87EjLnSc', K: 'OLAK5uy_kGpgaS3T6WGblv5l5VngYPNiuiDvBwntY' };
  for (const [key, release] of Object.entries(releases)) {
    assert.equal(release.ytm, 'https://music.youtube.com/playlist?list=' + ids[key]);
    assert.match(release.youtube, /^https:\/\/www.youtube.com\/playlist\?list=OLAK/);
    for (const platform of ['spotify', 'apple', 'tidal', 'even']) assert.equal(new URL(release[platform]).protocol, 'https:');
  }
});
test('both directions present only the three EPs and remove unrelated album links', async () => {
  for (const direction of ['a', 'b']) {
    const html = await readFile(new URL(direction + '/website/index.html', root), 'utf8');
    assert.match(html, /\['A','B','K'\]\.map/);
    assert.doesNotMatch(html, /Full album|Find%20Your%20Way|find-your-way|AaLA2TT9UUk/);
    assert.match(html, /OLAK5uy_nQy4gVq7Yp-SZxzD9S2ToR1yp0_9DtOkI/);
  }
});
