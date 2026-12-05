// node test/play.cjs — opens the built page in a headless browser and plays it: start, cut an idol, cut the parts again in slowed time,
// cut a pillar, take a blow. Fails on any page error. Writes pictures of each moment to out/.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), assert = require('assert');
// DIST=1 plays the site in dist/ instead, with the CDN cut off, to prove it needs nothing from outside
const DIST = !!process.env.DIST, html = fs.readFileSync(path.join(__dirname, DIST ? '../dist/index.html' : '../index.html'), 'utf8');
const out = (n) => path.join(__dirname, '../out', n);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const size = process.env.PHONE ? { width: 400, height: 780 } : { width: 1280, height: 720 };
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: !!process.env.PHONE, isMobile: !!process.env.PHONE });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FAILED|net::/.test(m.text())) errors.push(m.text()); });
  if (DIST) { await p.route('https://cdn.jsdelivr.net/**', (r) => r.abort()); await p.route('http://local.test/*.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '../dist', new URL(r.request().url()).pathname)), contentType: 'application/javascript' })); }
  else await p.route('https://cdn.jsdelivr.net/npm/three@0.147.0/**', (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '../node_modules/three', r.request().url().split('three@0.147.0/')[1])), contentType: 'application/javascript' }));
  // the soundtrack sits next to the page, as it does on the site
  const MIME = { json: 'application/json', ogg: 'audio/ogg', m4a: 'audio/mp4' };
  await p.route('http://local.test/music/**', (r) => { const f = path.join(__dirname, '../dist/music', new URL(r.request().url()).pathname.slice(7)); if (fs.existsSync(f)) r.fulfill({ body: fs.readFileSync(f), contentType: MIME[f.split('.').pop()] }); else r.abort(); });
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.route('http://local.test/', (r) => r.fulfill({ body: html, contentType: 'text/html' }));
  await p.goto('http://local.test/');
  await p.waitForFunction(() => window.__game, null, { timeout: 90000 });
  const tag = process.env.PHONE ? 'phone-' : '';
  let st, r;
  // the page's own clock is stopped, so only the test decides how much time passes and nothing moves between its steps
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const shot = async (name) => { await p.evaluate(() => __game.frame()); await p.screenshot({ path: out(tag + name + '.png') }); };
  const run = (sec) => p.evaluate((s) => { for (let i = 0; i < Math.round(s * 60); i++) __game.step(1 / 60); }, sec);
  await shot('1-title');
  // the main menu: the keys walk it, Enter opens a screen, Esc comes back; settings are applied at once and kept
  st = await p.evaluate(() => ({ items: document.querySelectorAll('#title .item').length, focus: document.activeElement && document.activeElement.id, sheet: __game.S.sheet }));
  assert(st.items === 4 && st.focus === 'start' && st.sheet === 'title', 'the main menu is up with Play in focus: ' + JSON.stringify(st));
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  assert(await p.evaluate(() => __game.S.sheet === 'controls' && !document.getElementById('controls').hidden && document.getElementById('title').hidden), 'three steps down and Enter: the controls screen');
  await shot('0b-controls');
  await p.keyboard.press('Escape');
  assert(await p.evaluate(() => __game.S.sheet === 'title'), 'Esc goes back to the main menu');
  await p.click('#title [data-open="settings"]');
  await p.click('#optGfx [data-v="low"]');
  await p.evaluate(() => { const r = document.getElementById('optShake'); r.value = 40; r.dispatchEvent(new Event('input')); });
  st = await p.evaluate(() => ({ opt: __game.OPT, kept: JSON.parse(localStorage.getItem('blade-neon-settings')), ratio: __game.renderer.getPixelRatio(), shadows: __game.renderer.shadowMap.enabled, mirror: __game.W.mirror ? __game.W.mirror.visible : false }));
  assert(st.opt.gfx === 'low' && st.kept.gfx === 'low' && st.kept.shake === 40 && st.ratio < 1 && !st.shadows && !st.mirror, 'low graphics: fewer pixels, no shadows, no mirror, and it is kept: ' + JSON.stringify(st));
  await shot('0c-settings');
  await p.click('#optGfx [data-v="high"]');
  await p.evaluate(() => { const r = document.getElementById('optShake'); r.value = 100; r.dispatchEvent(new Event('input')); });
  await p.click('#settings [data-back]');
  assert(await p.evaluate(() => __game.S.sheet === 'title' && __game.renderer.shadowMap.enabled), 'back to the menu on high again');
  // the arsenal: pick a style and a technique, each is tried on the practice idol at once, and the choice is kept
  await p.click('#openArsenal');
  await run(1.2);
  await p.click('#optStyle .opt[data-id="violet"]');
  await run(1.6);
  await shot('1b-arsenal-style');
  await p.click('#optTech .opt[data-id="iai"]'); // techniques are not chosen any more, only tried
  await run(0.45);
  await shot('1c-arsenal-technique');
  await run(1.6);
  await p.click('#optUlt .opt[data-id="saw"]'); // the ultimate is a choice, and it is tried at once too
  await run(1.6);
  st = await p.evaluate(() => ({ load: JSON.stringify(__game.LOAD), kept: localStorage.getItem('blade-clay-loadout'), act: !!__game.P.act, mode: __game.S.mode, kills: __game.S.kills, pressed: document.querySelectorAll('#arsenal .opt[aria-pressed="true"]').length }));
  assert.strictEqual(st.load, '{"style":"violet","ult":"saw"}', 'the choice is taken: ' + JSON.stringify(st));
  assert(st.kept === st.load && !st.act && st.mode === 'title' && st.pressed === 2 && st.kills >= 1, 'kept, shown and tried: ' + JSON.stringify(st));
  await p.click('#arsenalDone');
  assert(await p.evaluate(() => !document.getElementById('title').hidden && document.getElementById('arsenal').hidden && !__game.enemies.length), 'back to the title, practice idol gone');
  await p.evaluate(() => { __game.begin(4242); __game.S.autoPick = true; window.clearIdols = () => { const g = __game; for (const e of g.enemies) if (!e.dead) { e.dead = true; if (e.rig.root.parent) e.rig.root.parent.remove(e.rig.root); } g.S.sandbox = true; g.S.queue.length = 0; g.S.groups = []; }; window.risen = () => { const g = __game; g.P.heat = 1; if (!g.enemies.some((x) => !x.dead)) g.spawnIdol('grunt'); for (let k = 0; k < 600; k++) { const e = g.enemies.find((x) => !x.dead && x.state !== 'rise'); if (e) return e; g.P.invul = 1; g.step(1 / 60); } throw new Error('no idol to cut'); }; });
  await run(2.6);
  st = await p.evaluate(() => ({ mode: __game.S.mode, idols: __game.enemies.length, bodies: __game.bodies.length }));
  assert.strictEqual(st.mode, 'play'); assert(st.idols >= 2, 'idols have risen: ' + st.idols);
  await p.evaluate(() => { __game.S.sandbox = true; }); // from here the test sets out whoever it needs; the run itself is played through further down
  await shot('2-wave');
  // stand next to an idol and cut across its chest
  const cutIdol = (dy0, dy1) => p.evaluate(([a, c]) => {
    const g = __game, e = risen();
    g.P.x = e.x - 1.7; g.P.z = e.z + 0.4;
    for (let i = 0; i < 6; i++) g.step(1 / 60);
    const v = new THREE.Vector3(e.x, 1.1 * e.scale, e.z).project(g.camera), w = g.canvas.clientWidth, h = g.canvas.clientHeight;
    const x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h, before = g.bodies.length, kills = g.S.kills;
    g.slash(x - 110, y + a, x + 110, y + c);
    for (let i = 0; i < 8; i++) g.step(1 / 60);
    return { made: g.bodies.length - before, killed: g.S.kills - kills, parts: g.S.parts };
  }, [dy0, dy1]);
  r = await cutIdol(-30, 40);
  assert(r.killed === 1 && r.made >= 2, 'a cut through the chest fells the idol: ' + JSON.stringify(r));
  assert(await p.evaluate(() => __game.S.ult > 0), 'a kill charges the ultimate');
  await run(0.25);
  await shot('3-cut');
  // a real drag of the mouse across an idol, and a real key held down
  r = await p.evaluate(() => { const g = __game, e = risen(); g.P.x = e.x - 1.6; g.P.z = e.z + 0.3; g.P.invul = 9; for (let i = 0; i < 70; i++) g.step(1 / 60); /* the camera has caught up */ g.camera.updateMatrixWorld(); const v = new THREE.Vector3(e.x, 1.1 * e.scale, e.z).project(g.camera); return { x: (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y: (0.5 - v.y * 0.5) * g.canvas.clientHeight, kills: g.S.kills }; });
  await p.mouse.move(r.x - 100, r.y - 20); await p.mouse.down(); await p.mouse.move(r.x, r.y + 5, { steps: 4 }); await p.mouse.move(r.x + 100, r.y + 30, { steps: 4 }); await p.mouse.up();
  await run(0.2);
  st = await p.evaluate(() => ({ kills: __game.S.kills, x: __game.P.x }));
  assert(st.kills === r.kills + 1, 'a mouse drag cuts: ' + JSON.stringify(st));
  await p.keyboard.down('KeyD'); await run(0.5); await p.keyboard.up('KeyD');
  assert((await p.evaluate(() => __game.P.x)) > st.x + 1.5, 'D runs right');
  await p.evaluate(() => { __game.P.invul = 0; });
  if (process.env.PHONE) { // real fingers: the left thumb runs the wanderer while the right one cuts
    const cdp = await ctx.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    r = await p.evaluate(() => { const g = __game, e = risen(); g.P.x = e.x - 1.6; g.P.z = e.z + 0.3; g.P.invul = 9; for (let i = 0; i < 70; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(e.x, 1.1 * e.scale, e.z).project(g.camera); return { x: (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y: (0.5 - v.y * 0.5) * g.canvas.clientHeight, kills: g.S.kills, px: g.P.x }; });
    await touch('touchStart', [{ x: 60, y: 600, id: 1 }]);
    await touch('touchMove', [{ x: 130, y: 600, id: 1 }]);
    await touch('touchStart', [{ x: 130, y: 600, id: 1 }, { x: r.x - 80, y: r.y - 20, id: 2 }]);
    await touch('touchMove', [{ x: 130, y: 600, id: 1 }, { x: r.x, y: r.y, id: 2 }]);
    await touch('touchMove', [{ x: 130, y: 600, id: 1 }, { x: r.x + 80, y: r.y + 25, id: 2 }]);
    await touch('touchEnd', [{ x: r.x + 80, y: r.y + 25, id: 2 }]); // lifts the cutting finger only
    await run(0.4);
    st = await p.evaluate(() => ({ kills: __game.S.kills, x: __game.P.x, stick: !document.getElementById('stick').hidden }));
    assert(st.kills === r.kills + 1, 'a finger swipe cuts: ' + JSON.stringify(st));
    await run(0.4); // the swipe took him to where it began; the thumb, still down, goes on running him from there
    r = await p.evaluate(() => __game.P.x);
    assert(st.stick && r > st.x + 1, 'the left thumb runs the wanderer: ' + JSON.stringify(st) + ' then ' + r);
    await touch('touchEnd', [{ x: 130, y: 600, id: 1 }]);
    assert(await p.evaluate(() => document.getElementById('stick').hidden), 'lifting the thumb lets go of the stick');
    await p.evaluate(() => { __game.P.invul = 0; });
  }
  // a raised fist can be cut off and the idol lives on
  await run(1.5);
  r = await p.evaluate(() => {
    const g = __game;
    let e = g.enemies.find((x) => !x.dead && x.kind === 'grunt' && x.state === 'chase');
    if (!e) { e = g.spawnIdol('grunt'); g.P.invul = 9; for (let i = 0; i < 80; i++) g.step(1 / 60); }
    // the idol faces away from the camera, so the line across its raised fist passes over its head, not through it
    // and it is held where it stands until the camera has come to rest on the two of them, so the view is the same every time
    const ex = e.x, ez = e.z, keep = [e.speed, e.range];
    e.speed = 0; e.range = -1;
    for (let i = 0; i < 70; i++) { e.x = ex; e.z = ez; e.yaw = Math.PI; e.state = 'chase'; g.P.x = ex; g.P.z = ez - 1.9; g.P.invul = 9; g.step(1 / 60); }
    e.speed = keep[0]; e.range = keep[1];
    e.yaw = Math.PI; g.P.x = e.x; g.P.z = e.z - 1.9; g.P.invul = 9;
    e.state = 'windup'; e.t = 0.3; e.atk = 1; for (let i = 0; i < 2; i++) g.step(1 / 240);
    e.rig.root.updateMatrixWorld(true); g.camera.updateMatrixWorld();
    // through the raised forearm: the hand and the blade in it come off
    const f = new THREE.Vector3(0, -0.15, 0).applyMatrix4(e.rig.bones.foreR.matrixWorld), v = f.clone().project(g.camera), x = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y = (0.5 - v.y * 0.5) * g.canvas.clientHeight, before = g.bodies.length;
    g.slash(x - 60, y, x + 60, y + 4);
    for (let i = 0; i < 6; i++) g.step(1 / 60);
    return { dead: e.dead, state: e.state, made: g.bodies.length - before, fistY: f.y, pieces: e.rig.bones.foreR.pieces.length, arm: e.arm };
  });
  // which arm the line crosses depends on the view; from the tall phone view it may be the other one, so only the desktop run insists
  assert(!r.dead && r.made >= 1 && (r.arm === 'L' || process.env.PHONE), 'the sword arm comes off, the synth lives and fights on with its other hand: ' + JSON.stringify(r));
  await shot('3b-fist');
  // slowed time: chop what is falling
  await p.evaluate(() => {
    const g = __game; g.setFocus(true);
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    const w = g.canvas.clientWidth, h = g.canvas.clientHeight, v = new THREE.Vector3(g.P.x + 1.6, 0.8, g.P.z - 0.3).project(g.camera), x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h;
    for (const [a, c, d, e] of [[-120, -60, 120, 70], [-120, 60, 120, -50], [-20, -130, 30, 130], [-130, 0, 130, 10], [-90, -90, 90, 90]]) { g.slash(x + a, y + c, x + d, y + e); for (let i = 0; i < 7; i++) g.step(1 / 60); }
  });
  st = await p.evaluate(() => ({ parts: __game.S.parts, focus: __game.S.focusOn, scale: __game.S.scale }));
  assert(st.focus && st.scale < 0.2, 'time is slowed'); assert(st.parts >= 8, 'the parts were chopped again: ' + st.parts);
  await shot('4-focus');
  await p.evaluate(() => __game.setFocus(false));
  await run(1.2);
  // a pillar: the top comes off and the stump stays
  r = await p.evaluate(() => {
    const g = __game, pil = g.bodies.filter((b) => b.anchored && b.solid && b.solid.r > 0.5)[0];
    g.P.x = pil.x - 1.5; g.P.z = pil.z + 0.6;
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    const w = g.canvas.clientWidth, h = g.canvas.clientHeight, v = new THREE.Vector3(pil.x, 1.5, pil.z).project(g.camera), x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h, before = g.bodies.length;
    g.slash(x - 120, y - 45, x + 120, y + 45);
    for (let i = 0; i < 16; i++) g.step(1 / 60);
    const near = g.bodies.filter((b) => Math.hypot(b.x - pil.x, b.z - pil.z) < 3 && b.radius > 0.5);
    return { made: g.bodies.length - before, stump: near.some((b) => b.anchored), top: near.some((b) => !b.anchored), blocked: !!pil.solid.body };
  });
  assert(r.made >= 1 && r.stump && r.top && r.blocked, 'pillar: ' + JSON.stringify(r));
  await shot('5-pillar');
  // stand still and get hit
  const hp0 = await p.evaluate(() => { const g = __game; g.P.invul = 0; if (!g.enemies.some((e) => !e.dead)) g.spawnIdol('grunt'); return g.P.hp; });
  await run(12);
  st = await p.evaluate(() => ({ hp: __game.P.hp, mode: __game.S.mode, bodies: __game.bodies.length, wave: __game.S.wave }));
  assert(st.hp < hp0, 'idols hit a wanderer who stands still: ' + st.hp);
  await shot('6-hit');
  // a quick tap picks the nearest idol
  await p.evaluate(() => { const g = __game; g.P.hp = 100; for (let k = 0; k < 14; k++) { const e = risen(); g.P.x = e.x - 1.5; g.P.z = e.z + 0.3; g.step(1 / 60); const v = new THREE.Vector3(e.x, 1, e.z).project(g.camera); g.tapSlash((v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight); for (let i = 0; i < 16; i++) g.step(1 / 60); } });
  st = await p.evaluate(() => ({ kills: __game.S.kills, wave: __game.S.wave, bodies: __game.bodies.length, parts: __game.S.parts }));
  assert(st.kills >= 4, 'taps fell idols: ' + JSON.stringify(st));
  await run(0.3);
  await shot('7-taps');
  // pause: Esc stops the world and puts up a menu; from it the run can be left for the main menu
  await p.evaluate(() => { __game.P.invul = 99; });
  await p.keyboard.press('Escape');
  st = await p.evaluate(() => ({ paused: __game.S.paused, sheet: __game.S.sheet, items: document.querySelectorAll('#pause .item').length, t: __game.S.time }));
  assert(st.paused && st.sheet === 'pause' && st.items === 6, 'Esc pauses: ' + JSON.stringify(st));
  await shot('7a-pause');
  await p.keyboard.press('Escape');
  assert(await p.evaluate(() => !__game.S.paused && __game.S.sheet === null), 'Esc again resumes');
  // a thrower keeps its distance and its fire reaches a wanderer who stands still
  r = await p.evaluate(() => {
    const g = __game, e = g.spawnIdol('thrower');
    g.P.invul = 0; g.P.hp = g.P.maxHp; g.P.speed = 0;
    let shots = 0;
    for (let i = 0; i < 60 * 7; i++) { g.P.x = e.x; g.P.z = e.z + 8; g.step(1 / 60); if (g.bolts.length) shots++; }
    return { shots, hp: g.P.hp, max: g.P.maxHp, state: e.state };
  });
  assert(r.shots > 0 && r.hp < r.max, 'thrown fire flies and lands: ' + JSON.stringify(r));
  // the Tree: too tall to cut down the middle; the legs go first and it comes down alive; then its bark, twice; then the heart
  await p.evaluate(() => {
    const g = __game;
    window.fell = (e) => {
      const hold = () => { g.P.x = e.x - 2.3; g.P.z = e.z + 0.4; g.P.invul = 99; g.P.hp = g.P.maxHp; };
      const cutAt = (bone, y, half) => { g.camera.updateMatrixWorld(); e.rig.root.updateMatrixWorld(true); const w = new THREE.Vector3(0, y, 0).applyMatrix4(e.rig.bones[bone].matrixWorld), v = w.clone().project(g.camera), sx = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, sy = (0.5 - v.y * 0.5) * g.canvas.clientHeight; g.slash(sx - half, sy - 6, sx + half, sy + 6); for (let i = 0; i < 14; i++) { hold(); g.step(1 / 60); } return w.y; };
      for (let i = 0; i < 230; i++) { hold(); g.step(1 / 60); }
      const out = { armor0: e.armor };
      out.high = cutAt('chest', 0.3, 150); out.stood = { dead: e.dead, down: e.down }; // out of reach while it stands
      out.shin = cutAt('shinL', -0.15, 110); out.felled = { dead: e.dead, down: e.down };
      for (let i = 0; i < 150; i++) { hold(); g.step(1 / 60); }
      out.chest = cutAt('chest', 0.3, 170); out.bark1 = { dead: e.dead, armor: e.armor };
      for (let i = 0; i < 20; i++) { hold(); g.step(1 / 60); }
      cutAt('chest', 0.3, 170); out.bark2 = { dead: e.dead, armor: e.armor };
      for (let i = 0; i < 20; i++) { hold(); g.step(1 / 60); }
      cutAt('chest', 0.3, 170); out.dead = e.dead;
      return out;
    };
  });
  r = await p.evaluate(() => { const g = __game; clearIdols(); return fell(g.spawnIdol('colossus')); });
  assert(r.armor0 === 2 && !r.stood.dead && !r.stood.down, 'the standing Tree is too tall to cut down the middle: ' + JSON.stringify(r));
  assert(r.felled.down && !r.felled.dead, 'cutting a leg brings it down alive: ' + JSON.stringify(r));
  assert(!r.bark1.dead && r.bark1.armor === 1 && !r.bark2.dead && r.bark2.armor === 0, 'on the ground its bark comes off, one layer to a blow: ' + JSON.stringify(r));
  assert(r.dead && r.chest < 2.2, 'and then the heart is in reach: ' + JSON.stringify(r));
  await run(0.4);
  await shot('7c-colossus');
  // the dash upgrade cuts whoever the dash passes
  r = await p.evaluate(() => {
    const g = __game;
    clearIdols();
    g.P.up.whirl = 1; g.applyUps();
    const e = g.spawnIdol('grunt');
    for (let i = 0; i < 90; i++) { g.P.x = e.x - 2; g.P.z = e.z; g.P.invul = 9; g.step(1 / 60); }
    g.noMouse(); // with no cursor to dash toward, he dashes the way he faces
    g.P.x = e.x - 2; g.P.z = e.z; g.P.yaw = Math.PI / 2; g.P.speed = 0; g.P.dashCd = 0; e.state = 'stagger'; e.t = 0;
    const from = g.P.x;
    g.dash();
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    return { dead: e.dead, moved: g.P.x - from };
  });
  assert(r.dead && r.moved > 2, 'a dash with the upgrade cuts through: ' + JSON.stringify(r));
  // the four techniques, each against idols set out for it
  await p.evaluate(() => {
    const g = __game;
    window.setOut = (slots, spots) => { // idols that stand still at given offsets from the wanderer, who is put back in the middle
      clearIdols(); g.noMouse(); g.waves.length = 0;
      window.slots = slots; // which techniques this scene is for
      g.P.x = 0; g.P.z = 0; g.P.yaw = 0; g.P.speed = 0; g.P.act = null; g.P.invul = 99; g.P.hp = g.P.maxHp; g.S.slowT = 0; g.S.stop = 0;
      for (const id in g.P.cd) g.P.cd[id] = 0;
      g.P.heat = 1; g.P.cool = 0; g.P.over = 0; g.applyUps();
      const out = spots.map(([x, z]) => { const e = g.spawnIdol('grunt'); e.x = x; e.z = z; e.speed = 0; e.dummy = true; e.range = -1; e.rig.root.position.set(x, -2 * e.scale, z); return e; });
      for (let i = 0; i < 90; i++) { g.P.x = 0; g.P.z = 0; g.step(1 / 60); }
      return out;
    };
    window.go = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) g.step(1 / 60); };
  });
  r = await p.evaluate(() => { const g = __game, es = setOut(['storm'], [[0, 3], [0.9, 3.6], [-0.8, 3.4]]), parts = g.S.parts; const ok = g.cast(slots[0]); go(0.45); return { ok, hidden: !g.P.rig.root.visible, scale: g.S.scale, mid: es.filter((e) => e.dead).length, parts: g.S.parts - parts, bodies: g.bodies.length }; });
  assert(r.ok && r.hidden && r.scale < 0.1, 'thousand cuts: the wanderer is gone and the world stands still: ' + JSON.stringify(r));
  await shot('9a-storm');
  r = await p.evaluate(() => { const g = __game; go(1.4); return { act: !!g.P.act, shown: g.P.rig.root.visible, scale: g.S.scale, alive: g.enemies.filter((e) => !e.dead).length, bodies: g.bodies.length, z: g.P.z, cd: g.P.cd.storm, cool: g.COOL }; });
  assert(!r.act && r.shown && r.alive === 0 && r.z > 4 && (r.cool ? r.cd > 8 : r.cd === 0), 'thousand cuts: all three in pieces, the wanderer out the far side: ' + JSON.stringify(r));
  assert(r.bodies < 700, 'the rubble is kept in bounds: ' + r.bodies);
  // and it reaches as far as the cursor is: synths 16 m off are cut, and he comes out beyond them
  r = await p.evaluate(() => { const g = __game; setOut(['storm'], [[0.3, -16], [-0.5, -16.6]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(0, 0, -16).project(g.camera); return [(v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight]; });
  if (!process.env.PHONE) { assert(r[1] > 5 && r[1] < 700, 'the far spot is on the screen: ' + r); await p.mouse.move(r[0], r[1]); await p.keyboard.press('Digit2'); await run(2); st = await p.evaluate(() => ({ z: __game.P.z, alive: __game.enemies.filter((e) => !e.dead).length })); assert(st.z < -15 && st.alive === 0, 'thousand cuts reaches the far cursor: ' + JSON.stringify(st)); await p.evaluate(() => __game.noMouse()); }
  await shot('9b-storm-after');
  // every click lets a wide, low crescent of fire off the blade: it runs a few paces that way and cuts what it meets; he does not move
  r = await p.evaluate(() => { const g = __game, es = setOut([], [[0.3, -5], [-1.6, -6], [0, -11]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(0, 0, -8).project(g.camera); g.tapSlash((v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight); go(0.1); const flying = g.waves.length; go(1.2); return { flying, left: g.waves.length, near: es[0].dead && es[1].dead, far: es[2].dead, moved: Math.hypot(g.P.x, g.P.z) }; });
  assert(r.flying === 1 && r.left === 0 && r.near && !r.far && r.moved < 0.05, 'a click sends out a short wide crescent: ' + JSON.stringify(r));
  await shot('9c-wave');
  // and with a synth in reach it is the same: the blow, and the fire after it
  r = await p.evaluate(() => { const g = __game, es = setOut([], [[0.2, -1.8]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(0, 0, -8).project(g.camera); g.tapSlash((v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight); go(0.05); const flying = g.waves.length; go(0.3); return { flying, dead: es[0].dead }; });
  assert(r.flying === 1 && r.dead, 'a click with a synth in reach is a blow and a crescent: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game, es = setOut(['spin', 'iai'], [[2.4, 0], [-2.2, 0.8], [0.3, -2.5], [0.5, 2.6], [7, 7]]); const ok = g.cast(slots[0]); go(0.4); return { ok, fires: g.FIRES.count(), up: g.P.y, turned: g.P.act && g.P.act.spin }; });
  assert(r.ok && r.fires > 20 && r.up > 0.1 && r.turned > 6, 'whirl: he is off the ground, turning, in a column of fire: ' + JSON.stringify(r));
  await shot('9d-spin');
  r = await p.evaluate(() => { const g = __game; go(0.47); const slam = g.P.act && g.P.act.pose; g.frame(); return { slam, y: g.P.y }; });
  assert(r.slam === 'slam' && r.y === 0, 'whirl: it ends with the blade driven into the ground: ' + JSON.stringify(r));
  await shot('9d2-spin-slam');
  r = await p.evaluate(() => { const g = __game; go(0.4); return { near: g.enemies.filter((e) => !e.dead && Math.hypot(e.x, e.z) < 4).length, far: g.enemies.filter((e) => !e.dead).length, act: !!g.P.act }; });
  assert(r.near === 0 && r.far === 1 && !r.act, 'whirl: everything within reach, nothing beyond: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut(['spin'], []); const e = g.spawnIdol('grunt'); e.x = 6.5; e.z = 0; e.speed = 0; for (let i = 0; i < 90; i++) { e.x = 6.5; e.z = 0; g.step(1 / 60); } g.cast('spin'); go(0.5); return { x: e.x, dead: e.dead }; });
  assert(r.x < 5.2, 'whirl: a synth standing off is drawn in toward the blade: ' + JSON.stringify(r));
  await p.evaluate(() => { go(1); });
  r = await p.evaluate(() => { const g = __game, es = setOut(['spin', 'iai'], [[0, 3], [0.4, 5.5], [-0.5, 8]]); const ok = g.cast(slots[1]); go(0.4); return { ok, z: g.P.z, deadBefore: es.filter((e) => e.dead).length, scale: g.S.scale }; });
  assert(r.ok && r.z > 9 && r.deadBefore === 0 && r.scale < 0.1, 'strike through: past them at once, and nothing has fallen yet: ' + JSON.stringify(r));
  await shot('9e-iai');
  r = await p.evaluate(() => { const g = __game; go(0.6); return { alive: g.enemies.filter((e) => !e.dead).length, act: !!g.P.act }; });
  assert(r.alive === 0 && !r.act, 'strike through: they fall when the blade is home: ' + JSON.stringify(r));
  await run(0.5);
  await shot('9f-iai-after');
  // guard: a gunner's bolt is sent back and takes the gunner; the wanderer is not hurt
  r = await p.evaluate(() => {
    const g = __game;
    setOut(['guard', 'fan'], []);
    g.P.invul = 0;
    const e = g.spawnIdol('thrower'), hp = g.P.hp;
    let fired = false, turned = false;
    for (let i = 0; i < 60 * 9 && !e.dead; i++) {
      g.P.x = 0; g.P.z = 0; e.x = 0; e.z = 8;
      if (g.bolts.length && !g.P.act && g.P.cd.guard <= 0) { fired = true; g.cast(slots[0]); }
      if (g.bolts.some((b) => b.back)) turned = true;
      g.step(1 / 60);
    }
    return { fired, turned, dead: e.dead, hurt: g.P.hp < hp };
  });
  assert(r.fired && r.turned && r.dead && !r.hurt, 'guard turns a bolt back on the gunner: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game, es = setOut(['guard'], [[0.3, 2.1], [-0.6, 2.4], [0.2, 6]]); g.cast('guard'); go(0.7); const fires = g.FIRES.count(); go(1.1); return { front: es[0].dead && es[1].dead, far: es[2].dead, fires, act: !!g.P.act }; });
  assert(r.front && !r.far && r.fires > 8 && !r.act, 'guard: a wheel of fire that cuts what stands close in front of it, and not what stands off: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut(['guard', 'fan'], [[0, 6], [-1.9, 6], [1.9, 6]]); const ok = g.cast(slots[1]); go(0.12); return { ok, flying: g.waves.length }; });
  assert(r.ok && r.flying === 5, 'fan: five discs are out: ' + JSON.stringify(r));
  await shot('9g-fan');
  r = await p.evaluate(() => { const g = __game; go(1.3); return { alive: g.enemies.filter((e) => !e.dead).length, flying: g.waves.length }; });
  const fanFirst = r;
  // and a disc bends toward a synth that stands off its line
  r = await p.evaluate(() => { const g = __game, es = setOut(['fan'], [[3.6, 9]]); g.cast('fan'); go(1.4); return { dead: es[0].dead }; });
  assert(r.dead, 'fan: a disc turns onto a synth off its line: ' + JSON.stringify(r));
  r = fanFirst;
  assert(r.alive === 0 && r.flying === 0, 'fan: each disc found its synth: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut(['leap', 'fan'], [[0, 7], [1.5, 7.5], [-1.4, 6.6], [0.5, 8.6]]); const ok = g.cast(slots[0]); go(0.2); return { ok, up: g.P.y }; });
  assert(r.ok && r.up > 1.5, 'leap: he is in the air: ' + JSON.stringify(r));
  await shot('9h-leap');
  r = await p.evaluate(() => { const g = __game; go(0.25); const just = g.S.shake; go(0.6); return { alive: g.enemies.filter((e) => !e.dead).length, z: g.P.z, y: g.P.y, act: !!g.P.act, just }; });
  assert(r.alive === 0 && r.z > 6 && r.y === 0 && !r.act, 'leap: he lands among them and they all fall: ' + JSON.stringify(r));
  await shot('9i-leap-after');
  // the ultimate: nothing until it is full; overload makes the blade longer for eight seconds and then it is over
  r = await p.evaluate(() => {
    const g = __game;
    setOut(['leap', 'fan'], [[0, 5.2]]);
    g.LOAD.ult = 'over'; g.applyLoad(false);
    const reach0 = g.P.reach;
    g.S.ult = 0.5; const early = g.useUlt();
    g.S.ult = 1; const used = g.useUlt();
    const reach1 = g.P.reach;
    go(1); g.frame();
    return { early, used, reach0, reach1, ult: g.S.ult, cool: g.COOL };
  });
  assert(!r.early && r.used && r.reach1 > r.reach0 * 1.5 && r.ult === (r.cool ? 0 : 1), 'overload: ' + JSON.stringify(r));
  await shot('9j-overload');
  st = await p.evaluate(() => { go(8); return __game.P.reach; });
  assert(Math.abs(st - r.reach0) < 1e-9, 'overload ends: ' + st);
  r = await p.evaluate(() => { const g = __game; setOut(['leap', 'fan'], [[0, 5], [0.8, 9], [-0.9, 13], [0.3, 17]]); g.LOAD.ult = 'saw'; g.applyLoad(false); g.S.ult = 1; const used = g.useUlt(); go(0.9); return { used, flying: g.waves.length }; });
  assert(r.used && r.flying === 1, 'saw: it is rolling: ' + JSON.stringify(r));
  await shot('9k-saw');
  r = await p.evaluate(() => { const g = __game; go(4.2); return { alive: g.enemies.filter((e) => !e.dead).length, flying: g.waves.length, bodies: g.bodies.length }; }); // each kill holds the world for a moment, so the roll takes longer than its distance alone
  assert(r.alive === 0 && r.flying === 0 && r.bodies < 800, 'saw: the whole line is in blocks: ' + JSON.stringify(r));
  // a technique is not ready again at once, and the keys reach it
  // the synths that are hard to kill, each in its own way
  await p.evaluate(() => {
    const g = __game;
    window.put = (kind, x, z) => { const e = g.spawnIdol(kind); e.speed = 0; e.range = -1; for (let i = 0; i < 90; i++) { e.x = x; e.z = z; g.P.x = 0; g.P.z = 0; g.P.invul = 99; g.step(1 / 60); } return e; };
    window.hit = (e) => { g.camera.updateMatrixWorld(); const v = new THREE.Vector3(e.x, 1.1 * Math.min(e.scale, 1.4), e.z).project(g.camera), x = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y = (0.5 - v.y * 0.5) * g.canvas.clientHeight; g.slash(x - 110, y - 30, x + 110, y + 40); go(0.3); };
  });
  r = await p.evaluate(() => { const g = __game; setOut([], []); const e = put('shield', 1.8, 0.3); hit(e); hit(e); const two = { dead: e.dead, hp: e.shieldHp }; hit(e); const broke = { dead: e.dead, hp: e.shieldHp }; go(0.7); hit(e); return { two, broke, dead: e.dead }; });
  assert(!r.two.dead && r.two.hp === 1 && !r.broke.dead && r.broke.hp === 0 && r.dead, 'shield: the wall takes three blows from the front, then it can be cut: ' + JSON.stringify(r));
  await shot('9m-shield');
  r = await p.evaluate(() => { const g = __game; setOut([], []); const e = put('shield', 1.8, 0.3); g.P.x = e.x + 1.7; g.P.z = e.z; hit(e); return { dead: e.dead, hp: e.shieldHp }; });
  assert(r.dead && r.hp === 3, 'shield: from behind the wall is no use: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut([], []); const e = put('ninja', 1.8, 0.3), x0 = e.x; hit(e); const first = { dead: e.dead, moved: Math.hypot(e.x - x0, e.z - 0.3), dodge: e.dodge }; e.state = 'windup'; e.t = 0; hit(e); return { first, dead: e.dead }; });
  assert(!r.first.dead && r.first.moved > 2 && r.first.dodge > 1 && r.dead, 'ninja: gone from under the first blow, cut down in the middle of its own: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut([], []); const e = put('brute', 2, 0.3); hit(e); const first = { dead: e.dead, armor: e.armor, bodies: g.bodies.filter((b) => !b.anchored).length }; go(0.3); hit(e); return { first, dead: e.dead }; });
  assert(!r.first.dead && r.first.armor === 0 && r.first.bodies >= 3 && r.dead, 'brute: the first felling blow only strips its armour: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut([], []); const b = put('bomber', 1.8, 0.3), n = put('grunt', 3.3, 1.3); hit(b); const cut = b.dead, before = { hp: g.P.hp, n: n.dead }; g.P.invul = 0; g.P.hp = g.P.maxHp; go(0.9); return { cut, before, hp: g.P.hp, max: g.P.maxHp, n: n.dead }; });
  assert(r.cut && (process.env.PHONE || !r.before.n) && r.hp < r.max && r.n, 'bomber: cut down, it goes off a moment later and takes the wanderer and its neighbour with it: ' + JSON.stringify(r));
  await shot('9n-boom');
  r = await p.evaluate(() => { const g = __game; setOut([], []); const b = g.spawnIdol('bomber'); g.P.invul = 0; g.P.hp = g.P.maxHp; for (let i = 0; i < 60 * 8 && !b.dead; i++) { g.P.x = 0; g.P.z = 0; g.step(1 / 60); } go(0.4); return { dead: b.dead, hp: g.P.hp, max: g.P.maxHp }; });
  assert(r.dead && r.hp < r.max, 'bomber: left alone it runs in and goes off by itself: ' + JSON.stringify(r));
  // with cooldowns on, the whirl is short of ready for a couple of seconds; with them off, it is ready the moment the last one ends
  r = await p.evaluate(() => { const g = __game; setOut(['spin', 'iai'], [[0, 3]]); const a = g.cast(slots[0]); go(0.5); const during = g.cast(slots[0]); go(0.8); const b = g.cast(slots[0]), out = { a, during, b, cd: g.P.cd.spin, cool: g.COOL }; go(1.3); return out; });
  assert(r.a && !r.during && (r.cool ? !r.b && r.cd > 1.5 && r.cd < 3.5 : r.b && r.cd === 0), 'cooldown: ' + JSON.stringify(r));
  await p.evaluate(() => { __game.P.cd.iai = 0; });
  await p.keyboard.press('Digit1');
  assert(await p.evaluate(() => __game.P.act && __game.P.act.id === 'iai'), 'the 1 key calls the fourth technique');
  await run(1.2);
  await p.evaluate(() => { __game.P.cd.spin = 0; });
  await p.keyboard.press('KeyQ');
  assert(await p.evaluate(() => __game.P.act && __game.P.act.id === 'spin'), 'Q is the whirl');
  await p.keyboard.down('KeyD'); r = await p.evaluate(() => __game.P.x); await run(0.5); await p.keyboard.up('KeyD');
  assert((await p.evaluate(() => __game.P.x)) > r + 1.5, 'and he can run while he whirls');
  await run(1.2);
  await p.evaluate(() => { __game.S.ult = 1; });
  await p.keyboard.press('KeyR');
  assert(await p.evaluate(() => __game.S.ult === 0), 'and R spends the ultimate');
  await run(1.2);
  // the mouse draws a cut; it does not carry the wanderer about. A stroke across a synth beside him cuts it and he stays where he stood
  r = await p.evaluate(() => { const g = __game, es = setOut([], [[1.7, 0.3]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(es[0].x, 1.1 * es[0].scale, es[0].z).project(g.camera); return { x: (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y: (0.5 - v.y * 0.5) * g.canvas.clientHeight, kills: g.S.kills }; });
  // the mouse draws a cut; it does not carry the wanderer anywhere
  r = await p.evaluate(() => { const g = __game, es = setOut([], [[1.7, 0.3]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(es[0].x, 1.1 * es[0].scale, es[0].z).project(g.camera); return { x: (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y: (0.5 - v.y * 0.5) * g.canvas.clientHeight, kills: g.S.kills }; });
  await p.mouse.move(r.x - 110, r.y - 30); await p.mouse.down(); await p.mouse.move(r.x, r.y, { steps: 3 }); await p.mouse.move(r.x + 110, r.y + 35, { steps: 3 }); await p.mouse.up(); await run(0.3);
  await shot('9l-stroke');
  st = await p.evaluate(() => ({ kills: __game.S.kills, moved: Math.hypot(__game.P.x, __game.P.z), fires: __game.FIRES.count() }));
  assert(st.kills === r.kills + 1 && st.moved < 0.05 && st.fires > 3, 'a stroke cuts along its line and he does not move: ' + JSON.stringify(st));
  // a technique goes to where the cursor is when its key goes down: the strike through comes out on that very spot
  r = await p.evaluate(() => { const g = __game; setOut([], [[3, 0.2]]); for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(6, 0, 0.5).project(g.camera); return [(v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight]; });
  await p.mouse.move(r[0], r[1]); await p.keyboard.press('Digit1'); await run(1);
  st = await p.evaluate(() => ({ off: Math.hypot(__game.P.x - 6, __game.P.z - 0.5), alive: __game.enemies.filter((e) => !e.dead).length }));
  assert(process.env.PHONE || (st.off < 0.4 && st.alive === 0), 'strike through ends where the cursor was: ' + JSON.stringify(st));
  // a click is a blow from where he stands: he goes nowhere, however far the cursor is
  r = await p.evaluate(() => { const g = __game; setOut([], []); for (let i = 0; i < 30; i++) g.step(1 / 60); g.tapSlash(g.canvas.clientWidth * 0.8, g.canvas.clientHeight * 0.3); go(0.4); return { moved: Math.hypot(g.P.x, g.P.z), swung: g.S.real - g.P.nextSlash < 1 }; });
  assert(r.moved < 0.05 && r.swung, 'a click strikes in place: ' + JSON.stringify(r));
  // the dash: far and fast, and nothing touches him in it
  r = await p.evaluate(() => { const g = __game; setOut([], []); g.noMouse(); g.P.yaw = Math.PI / 2; g.P.speed = 0; g.P.dashCd = 0; g.P.invul = 0; g.dash(); const hp = g.P.hp; g.hurt(30, g.P.x - 1, g.P.z); go(0.3); return { x: g.P.x, len: g.P.dashLen, safe: g.P.hp === hp }; });
  assert(r.x > r.len - 0.2 && r.x < r.len + 0.9 && r.len > 5 && r.safe, 'the dash covers its whole length, with a little run-out, and cannot be hit: ' + JSON.stringify(r));
  // the flame: cutting stokes it, and left alone it dies back down; it never locks the blade
  r = await p.evaluate(() => {
    const g = __game, es = setOut([], [[1.7, 0.3], [-1.7, 0.3]]);
    const cut = (e) => { g.camera.updateMatrixWorld(); const v = new THREE.Vector3(e.x, 1.1 * e.scale, e.z).project(g.camera), x = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y = (0.5 - v.y * 0.5) * g.canvas.clientHeight; g.slash(x - 110, y - 30, x + 110, y + 40); go(0.3); };
    g.P.heat = 0;
    cut(es[0]); const one = g.P.heat, first = es[0].dead;
    cut(es[1]); const two = g.P.heat, second = es[1].dead;
    go(9); const rest = g.P.heat;
    return { first, second, one, two, rest };
  });
  assert(r.first && r.second && r.one > 0.04 && r.two > r.one && r.rest < 0.02, 'each cut stokes the flame, and at rest it dies down: ' + JSON.stringify(r));
  // the combo: five blows, and the third, fourth and fifth are a turn, two turns in the air, and a blow down
  r = await p.evaluate(() => { const g = __game; setOut([], []); const seen = []; for (let i = 0; i < 5; i++) { g.P.heat = 1; g.camera.updateMatrixWorld(); const v = new THREE.Vector3(g.P.x + 1.3, 0, g.P.z).project(g.camera); g.tapSlash((v.x * 0.5 + 0.5) * g.canvas.clientWidth, (0.5 - v.y * 0.5) * g.canvas.clientHeight); /* close by, so it is a blow and not a throw */ for (let k = 0; k < 20 && !g.P.sw; k++) g.step(1 / 60); /* he may have to leap to the spot first */ seen.push(g.P.sw ? [g.P.sw.turns, g.P.sw.hop > 0] : null); go(0.65); /* long enough for the blow to be over before the next */ } return seen; });
  assert.deepStrictEqual(r, [[0, false], [0, false], [1, false], [2, true], [0, false]], 'the five blows of the combo: ' + JSON.stringify(r));
  // mouse and keyboard: holding the button on a synth keeps cutting it, the wheel moves the camera, Tab opens the arsenal over a pause
  r = await p.evaluate(() => { const g = __game; setOut([], [[1.6, -0.3]]); const e = g.enemies[0]; for (let i = 0; i < 60; i++) g.step(1 / 60); g.camera.updateMatrixWorld(); const v = new THREE.Vector3(e.x, 1.1 * e.scale, e.z).project(g.camera); return { x: (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y: (0.5 - v.y * 0.5) * g.canvas.clientHeight, kills: g.S.kills }; });
  await p.mouse.move(r.x, r.y); await p.mouse.down();
  await run(0.8);
  st = await p.evaluate(() => ({ kills: __game.S.kills, parts: __game.S.parts, ring: __game.reticle.visible }));
  await p.mouse.up();
  // the ring under the cursor is for a mouse; with fingers there is no cursor to mark
  assert(st.kills === r.kills + 1 && (st.ring || process.env.PHONE), 'holding the button cuts what is under the cursor, and the ring marks the spot: ' + JSON.stringify(st));
  // a button let go outside the page: the page never hears of it, so leaving the page must let go by itself, or he would strike for ever
  if (!process.env.PHONE) {
    r = await p.evaluate(() => { const g = __game; setOut([], []); return g.S.real; });
    await p.mouse.move(640, 200); await p.mouse.down(); await run(0.4);
    await p.evaluate(() => { document.documentElement.dispatchEvent(new MouseEvent('mouseleave')); __game.waves.length = 0; for (let i = 0; i < 40; i++) __game.step(1 / 60); });
    st = await p.evaluate(() => { const g = __game, before = g.P.nextSlash; for (let i = 0; i < 90; i++) g.step(1 / 60); return { more: g.P.nextSlash !== before, flying: g.waves.length }; });
    await p.mouse.up();
    assert(!st.more && st.flying === 0, 'leaving the page lets go of the button: ' + JSON.stringify(st));
  }
  await p.mouse.wheel(0, 300);
  assert(await p.evaluate(() => __game.S.zoom > 1.05), 'the wheel pulls the camera back');
  await p.mouse.wheel(0, -300);
  await p.keyboard.press('Tab');
  st = await p.evaluate(() => ({ paused: __game.S.paused, open: !document.getElementById('arsenal').hidden, chips: document.querySelectorAll('#abils .abil').length }));
  assert(st.paused && st.open && st.chips === 7, 'Tab pauses and opens the arsenal; the bar has six techniques and the ultimate: ' + JSON.stringify(st));
  await p.keyboard.press('Tab');
  await p.keyboard.press('Escape');
  assert(await p.evaluate(() => !__game.S.paused && document.getElementById('arsenal').hidden), 'and back into the fight');
  await run(1.2);
  // ---- gifts change techniques
  r = await p.evaluate(() => { const g = __game; setOut(['spin'], [[2.2, 0]]); g.P.boon.spinFire = true; g.cast('spin'); go(1.3); const zones = g.zones.length; const late = put('grunt', 1.4, 0.6); go(1.2); g.P.boon.spinFire = false; return { zones, late: late.dead }; });
  assert(r.zones === 1 && r.late, 'gift: the whirl leaves a column of fire that cuts whoever walks into it: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut(['fan'], [[0, 6]]); g.P.boon.fanReturn = true; g.cast('fan'); let back = 0, out = 0; for (let i = 0; i < 60 * 6; i++) { g.step(1 / 60); back = Math.max(back, g.waves.filter((w) => w.back).length); out = Math.max(out, g.waves.length); } g.P.boon.fanReturn = false; return { out, back, left: g.waves.length }; });
  assert(r.back >= 3 && r.left === 0, 'gift: the discs come back to him: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut([], []); const a = put('grunt', 0, -2.0), b = put('grunt', 0.4, -5.2); g.P.boon.pyre = true; hit(a); const first = { a: a.dead, b: b.dead }; go(0.5); g.P.boon.pyre = false; return { first, b: b.dead, dist: Math.hypot(a.x - b.x, a.z - b.z) }; });
  assert(r.first.a && !r.first.b && !r.b, 'gift: the blaze reaches only those who stand near: ' + JSON.stringify(r));
  r = await p.evaluate(() => { const g = __game; setOut([], []); const a = put('grunt', 0, -2.0), b = put('grunt', 0.3, -3.95); g.P.boon.pyre = true; hit(a); const first = { a: a.dead, b: b.dead }; go(0.5); g.P.boon.pyre = false; return { first, b: b.dead }; });
  assert(r.first.a && r.b, 'gift: whoever he cuts down blazes up and takes the one beside it, out of the blade\'s own reach: ' + JSON.stringify(r));
  // ---- what the forest itself does
  r = await p.evaluate(() => { const g = __game; setOut([], []); const a = put('imp', 0, -2.0), b = put('imp', 0.3, -3.9), c = put('imp', -0.2, -5.7); hit(a); const first = [a.dead, b.dead, c.dead]; go(1.2); return { first, all: a.dead && b.dead && c.dead }; });
  assert(r.first[0] && !r.first[2] && r.all, 'straw catches from straw: cut one doll and the pack goes up: ' + JSON.stringify(r));
  r = await p.evaluate(() => {
    const g = __game; setOut([], []);
    const lamp = g.bodies.find((b) => b.fuel && b.anchored), dx = lamp.x / (Math.hypot(lamp.x, lamp.z) || 1), dz = lamp.z / (Math.hypot(lamp.x, lamp.z) || 1);
    const e = g.spawnIdol('grunt'); e.speed = 0; e.range = -1;
    for (let i = 0; i < 90; i++) { e.x = lamp.x + dx * 2.2; e.z = lamp.z + dz * 2.2; g.P.x = lamp.x - dx * 1.5; g.P.z = lamp.z - dz * 1.5; g.P.invul = 99; g.step(1 / 60); }
    g.camera.updateMatrixWorld(); const v = new THREE.Vector3(lamp.x, 0.6, lamp.z).project(g.camera), x = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y = (0.5 - v.y * 0.5) * g.canvas.clientHeight;
    g.slash(x - 70, y - 8, x + 70, y + 8); go(0.05); const at = e.dead; go(0.6);
    return { at, after: e.dead, far: Math.hypot(e.x - g.P.x, e.z - g.P.z) };
  });
  assert(!r.at && r.after && r.far > 3.3, 'a stone lantern cut open lets its fire out on whoever stands by it: ' + JSON.stringify(r));
  r = await p.evaluate(() => {
    const g = __game; setOut([], []);
    const tree = g.bodies.find((b) => b.anchored && b.solid && b.solid.r > 0.5), e = g.spawnIdol('grunt'); e.speed = 0; e.range = -1;
    for (let i = 0; i < 90; i++) { e.x = tree.x + 4; e.z = tree.z; g.P.x = tree.x - 1.5; g.P.z = tree.z + 0.6; g.P.invul = 99; g.step(1 / 60); }
    g.camera.updateMatrixWorld(); const v = new THREE.Vector3(tree.x, 1.5, tree.z).project(g.camera), x = (v.x * 0.5 + 0.5) * g.canvas.clientWidth, y = (0.5 - v.y * 0.5) * g.canvas.clientHeight;
    g.slash(x - 120, y - 45, x + 120, y + 45); go(0.1);
    const top = g.bodies.filter((b) => !b.anchored && b.vol > 0.6).sort((p, q) => q.vol - p.vol)[0];
    if (!top) return { top: false };
    top.x = e.x; top.z = e.z; top.y = 3.5; top.vx = 0; top.vz = 0; top.vy = -6; top.asleep = false; top.slide = null; top.crushed = false; // the crown is set to come down on the spirit
    const before = e.dead; go(1.2);
    return { top: true, vol: top.vol, before, after: e.dead };
  });
  assert(r.top && !r.before && r.after, 'a felled tree finishes whoever it lands on: ' + JSON.stringify(r));
  // ---- the run: a clearing is fought clear, its lantern lights, the reward is chosen, and a gate leads on
  await p.evaluate(() => {
    const g = __game; g.begin(4243); g.S.autoPick = false;
    window.wipe = () => { for (let i = 0; i < 4000 && g.S.phase === 'fight'; i++) { g.P.invul = 9; g.P.hp = g.P.maxHp; const e = g.enemies.find((x) => !x.dead && x.state !== 'rise' && x.kind !== 'colossus'); if (e && !g.P.act) { g.P.x = e.x - 1.2; g.P.z = e.z; g.P.cd.spin = 0; g.cast('spin'); } g.step(1 / 60); } return g.S.phase; };
  });
  st = await p.evaluate(() => { const g = __game; return { room: g.S.room, phase: g.S.phase, reward: g.S.reward, z: g.P.z, lit: g.BEACON.lit, tags: [0, 1].map((i) => document.getElementById('gate' + i).hidden), hud: document.getElementById('wave').textContent }; });
  assert(st.room === 1 && st.phase === 'fight' && st.reward === 'boon' && st.z > 15 && !st.lit && st.tags[0] && st.tags[1], 'a run begins in the first clearing, by its entrance, with the lantern dark and the gates shut: ' + JSON.stringify(st));
  r = await p.evaluate(() => { const g = __game, kills = g.S.kills, phase = wipe(); for (let i = 0; i < 400 && !g.S.choosing; i++) g.step(1 / 60); return { phase, killed: g.S.kills - kills, choosing: g.S.choosing, lit: g.BEACON.lit, cards: document.querySelectorAll('#cards .card').length, title: document.getElementById('choiceTitle').textContent, shown: !document.getElementById('levelup').hidden }; });
  assert(r.phase === 'cleared' && r.killed >= 8 && r.choosing && r.lit && r.cards === 3 && r.title === 'Дар' && r.shown, 'the clearing is won: its lantern lights and the reward is offered, then and not before: ' + JSON.stringify(r));
  await shot('8a-reward');
  await p.click('#card1');
  st = await p.evaluate(() => { const g = __game; g.step(1 / 60); g.frame(); return { choosing: g.S.choosing, phase: g.S.phase, gifts: Object.keys(g.P.boon).length, exits: g.S.exits && g.S.exits.length, tags: [0, 1].map((i) => { const el = document.getElementById('gate' + i); return el.hidden ? null : el.firstChild.textContent; }) }; });
  assert(!st.choosing && st.phase === 'open' && st.gifts === 1 && st.exits === 2 && st.tags[0] && st.tags[1] && st.tags[0] !== st.tags[1], 'a gift is taken and two gates open onto different things: ' + JSON.stringify(st));
  await p.evaluate(() => { const g = __game; g.P.x = 0; g.P.z = -8; go(0.8); g.frame(); });
  await shot('8b-gates');
  st = await p.evaluate(() => { const g = __game, want = g.S.exits[0]; g.P.x = g.GATES[0].ix; g.P.z = g.GATES[0].iz; go(0.3); const dark = +document.getElementById('fade').style.opacity; go(1.0); return { want, dark, room: g.S.room, type: g.S.type, reward: g.S.reward, phase: g.S.phase, z: g.P.z, lit: g.BEACON.lit, fade: +document.getElementById('fade').style.opacity, tag: document.getElementById('gate0').hidden }; });
  assert(st.dark > 0.5 && st.room === 2 && st.type === st.want.type && st.reward === st.want.reward && st.phase === 'fight' && st.z > 15 && !st.lit && st.fade === 0 && st.tag, 'through the gate: the next clearing, as the gate promised, with its lantern dark again: ' + JSON.stringify(st));
  // a shrine: nobody to fight, wounds mended, the ways on open by themselves
  st = await p.evaluate(() => { const g = __game; g.enterRoom(5, { type: 'rest', reward: 'heal' }); g.P.hp = 20; go(2.2); return { hp: g.P.hp, max: g.P.maxHp, phase: g.S.phase, lit: g.BEACON.lit, idols: g.enemies.length }; });
  assert(st.hp > 20 + st.max * 0.4 && st.phase === 'open' && st.lit && st.idols === 0, 'a shrine mends him and opens the ways on: ' + JSON.stringify(st));
  // a clearing that pays in lessons, and one of strong spirits with a leader
  st = await p.evaluate(() => { const g = __game; g.enterRoom(4, { type: 'elite', reward: 'boon' }); g.S.autoPick = true; const groups = g.S.groups.length + 1; let leader = false; for (let i = 0; i < 6000 && g.S.phase === 'fight'; i++) { if (g.enemies.some((e) => e.elite)) leader = true; g.P.invul = 9; const e = g.enemies.find((x) => !x.dead && x.state !== 'rise'); if (e && !g.P.act) { g.P.x = e.x - 1.2; g.P.z = e.z; g.P.cd.spin = 0; g.cast('spin'); } g.step(1 / 60); } for (let i = 0; i < 300 && g.S.phase !== 'open'; i++) g.step(1 / 60); return { groups, leader, phase: g.S.phase, gifts: Object.keys(g.P.boon).length }; });
  assert(st.groups === 3 && st.leader && st.phase === 'open' && st.gifts === 2, 'strong spirits come in three groups with a leader, and pay a gift: ' + JSON.stringify(st));
  // the last clearing: the Tree. Its roots reach him where he stands; when it falls the forest is passed
  st = await p.evaluate(() => { const g = __game; g.enterRoom(g.LAST, { type: 'boss', reward: 'none' }); go(2.5); const e = g.enemies.find((x) => x.kind === 'colossus'); g.P.invul = 0; g.P.hp = g.P.maxHp; const hp = g.P.hp; for (let i = 0; i < 60 * 6; i++) { g.P.x = 0; g.P.z = 12; g.P.invul = 0; g.step(1 / 60); } return { tree: !!e, armor: e && e.armor, hurt: hp - g.P.hp, phase: g.S.phase, dead: g.P.dead }; });
  assert(st.tree && st.armor === 2 && st.hurt > 0 && st.phase === 'fight', 'the Tree waits in the last clearing and its roots find him: ' + JSON.stringify(st));
  await shot('8c-tree');
  st = await p.evaluate(() => { const g = __game; if (g.P.dead) return { dead: true }; const e = g.enemies.find((x) => x.kind === 'colossus'), res = fell(e); for (let i = 0; i < 400 && !g.S.won; i++) { g.P.invul = 9; g.step(1 / 60); } return { res, won: g.S.won, mode: g.S.mode, left: g.enemies.filter((x) => !x.dead).length }; });
  assert(st.won && st.left === 0, 'the Tree falls, what it called up goes with it, and the act is won: ' + JSON.stringify(st));
  await p.waitForSelector('#dead:not([hidden])', { timeout: 20000 });
  assert(await p.evaluate(() => document.getElementById('endB').textContent === 'пройден' && /пройден/.test(document.getElementById('deadStats').textContent)), 'the end screen says the forest is passed');
  await shot('8d-won');
  await p.click('#again');
  assert(await p.evaluate(() => __game.S.mode === 'play' && __game.S.room === 1 && !__game.S.won && Object.keys(__game.P.boon).length === 0), 'again: a new run from the first clearing, with nothing carried over');
  // and a whole run played through by a crude hand: every clearing in turn, whatever comes, as far as the Tree
  st = await p.evaluate(() => {
    const g = __game; g.S.autoPick = true;
    const seen = {}, kinds = {};
    let steps = 0;
    while (g.S.room < g.LAST && steps++ < 90000 && !g.P.dead) {
      g.P.invul = 9; g.P.hp = g.P.maxHp; seen[g.S.room] = g.S.type;
      for (const e of g.enemies) kinds[e.kind] = true;
      if (g.S.phase === 'fight') { const e = g.enemies.find((x) => !x.dead && x.state !== 'rise'); if (e && !g.P.act) { g.P.x = e.x - 1.2; g.P.z = e.z; g.P.cd.spin = 0; g.cast('spin'); } }
      else if (g.S.phase === 'open' && !g.S.trans) { const k = g.S.room % 2; g.P.x = g.GATES[k].ix; g.P.z = g.GATES[k].iz; }
      g.step(1 / 60);
    }
    return { room: g.S.room, type: g.S.type, steps, seen, kinds: Object.keys(kinds).sort(), gifts: Object.keys(g.P.boon).length, lessons: Object.values(g.P.up).reduce((a, b) => a + b, 0), minutes: g.S.playT / 60 };
  });
  assert(st.room === 9 && st.type === 'boss' && st.gifts + st.lessons >= 4 && st.kinds.length >= 6, 'a run reaches the Tree through eight clearings, meeting most kinds and taking rewards on the way: ' + JSON.stringify(st));
  console.log('run:', JSON.stringify(st));
  // lose on purpose
  await p.evaluate(() => { const g = __game; g.P.invul = 0; g.hurt(999, g.P.x + 1, g.P.z); for (let i = 0; i < 40; i++) g.step(1 / 60); });
  st = await p.evaluate(() => __game.S.mode);
  assert.strictEqual(st, 'dead');
  await p.waitForSelector('#dead:not([hidden])', { timeout: 20000 });
  await shot('8-dead');
  assert(await p.evaluate(() => document.querySelectorAll('#deadStats div').length === 6 && document.activeElement.id === 'again'), 'the run is tallied and Again is in focus');
  await p.click('#deadQuit');
  st = await p.evaluate(() => ({ mode: __game.S.mode, sheet: __game.S.sheet, hud: document.getElementById('hud').hidden, idols: __game.enemies.length, best: document.getElementById('bestLine').textContent }));
  assert(st.mode === 'title' && st.sheet === 'title' && st.hud && st.idols === 0 && /Рекорд|пройден/.test(st.best), 'back at the main menu with the record shown: ' + JSON.stringify(st));
  await p.click('#start'); // the cursor is still where the last button was, and whatever it rests on takes the focus, so this is a click
  assert(await p.evaluate(() => __game.S.mode === 'play' && __game.S.sheet === null), 'Play starts a new run');
  // the music: the recorded soundtrack was found, the clearing has its four layers, the heat and the overload reach them, the menu has its own piece
  await p.waitForFunction(() => SFX.scoreState() === 'ready' || SFX.scoreState() === 'none', null, { timeout: 30000 });
  assert(await p.evaluate(() => SFX.scoreState()) === 'ready', 'the soundtrack is found next to the page');
  await p.waitForFunction(() => SFX.score().state().track === 'glade', null, { timeout: 60000 });
  await run(2.5);
  st = await p.evaluate(() => { const s = SFX.score().state(); return { stems: Object.keys(s.gains), next: s.next, heat: s.intensity, alive: __game.enemies.filter((e) => !e.dead).length, gains: s.gains, ext: s.ext }; });
  assert(st.stems.join() === 'base,pulse,combat,overload' && st.next === 'choice' && st.alive > 0 && st.heat > 0.3 && st.gains.pulse > 0.5 && st.gains.overload === 0, 'a clearing plays in four layers and the fight heats them: ' + JSON.stringify(st));
  st = await p.evaluate(() => { const g = __game; g.S.ult = 1; g.P.ultId = 'over'; g.P.act = null; g.useUlt(); for (let i = 0; i < 30; i++) g.step(1 / 60); return { over: !!g.P.over, music: SFX.score().state() }; });
  assert(st.over && st.music.overload && st.music.gains.overload === 1, 'the overload brings its layer in: ' + JSON.stringify(st.music.gains));
  await run(9);
  assert(await p.evaluate(() => !__game.P.over && !SFX.score().state().overload && SFX.score().state().gains.overload === 0), 'and it leaves when the overload ends');
  await p.evaluate(() => __game.toTitle());
  await p.waitForFunction(() => SFX.score().state().track === 'menu', null, { timeout: 60000 });
  st = await p.evaluate(() => SFX.score().state());
  assert(st.intensity === 0 && st.loaded.length <= 2 && st.loaded.indexOf('menu') >= 0, 'the menu has its own piece, and no more than two are kept decoded: ' + JSON.stringify(st.loaded));
  assert.deepStrictEqual(errors, [], 'page errors:\n' + errors.join('\n'));
  console.log('play ok', JSON.stringify(await p.evaluate(() => ({ kills: __game.S.kills, parts: __game.S.parts, room: __game.S.room }))));
  await b.close();
})().catch((e) => { console.error(e.message || e); process.exit(1); });
