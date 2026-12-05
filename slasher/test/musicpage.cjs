// node test/musicpage.cjs — the listening page on a phone-sized screen: a track starts, the heat slider and the overload button reach the
// layers, a stinger plays, a change of track goes through, and nothing fails. Writes a picture to out/.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), assert = require('assert');
const MIME = { html: 'text/html', json: 'application/json', ogg: 'audio/ogg', m4a: 'audio/mp4' };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 400, height: 780 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FAILED|net::/.test(m.text())) errors.push(m.text()); });
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.route('http://local.test/**', (r) => { const f = path.join(__dirname, '../dist', new URL(r.request().url()).pathname); if (fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ body: fs.readFileSync(f), contentType: MIME[f.split('.').pop()] }); else r.abort(); });
  await p.goto('http://local.test/music.html');
  assert(await p.evaluate(() => document.querySelectorAll('#tracks button').length === 6 && document.querySelectorAll('#stings button').length === 6 && document.querySelectorAll('audio').length === 11), 'six pieces, six stingers, the trailer and the palette are on the page');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'nothing sticks out sideways on a phone');
  await p.tap('[data-track="glade"]');
  await p.waitForFunction(() => window.__music && __music.state().track === 'glade', null, { timeout: 60000 });
  await p.evaluate(() => { const r = document.getElementById('heat'); r.value = 80; r.dispatchEvent(new Event('input')); });
  await p.tap('#over');
  await p.waitForFunction(() => __music.state().overload && document.getElementById('lv-overload') && document.getElementById('lv-overload').style.width === '100%');
  let st = await p.evaluate(() => __music.state());
  assert(Math.abs(st.intensity - 0.8) < 1e-9 && st.gains.combat > 0.9 && st.gains.overload === 1, 'the slider and the button reach the layers: ' + JSON.stringify(st.gains));
  await p.waitForFunction(() => /такт \d+/.test(document.getElementById('now').textContent));
  await p.screenshot({ path: path.join(__dirname, '../out/music-page.png'), fullPage: true });
  await p.tap('[data-sting="glade_cleared"]');
  await p.tap('[data-track="boss"]');
  await p.waitForFunction(() => __music.state().track === 'boss', null, { timeout: 60000 });
  const from = st.start; st = await p.evaluate(() => __music.state());
  const bars = (st.start - from) / 2.5;
  assert(bars >= 1 && Math.abs(bars - Math.round(bars)) < 1e-6, 'the change of piece lands on a bar line: ' + bars + ' bars after the first began');
  await p.tap('[data-track=""]');
  await p.waitForFunction(() => __music.state().track === null);
  assert.deepStrictEqual(errors, [], 'page errors:\n' + errors.join('\n'));
  console.log('music page ok', st.ext);
  await b.close();
})().catch((e) => { console.error(e.message || e); process.exit(1); });
