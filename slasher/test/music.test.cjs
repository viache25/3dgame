// node test/music.test.cjs — the music player against a pretend Web Audio: which layers sound at which heat, that a change of track and a
// stinger land on the grid, what pausing does, and that no more than two tracks are ever kept decoded.
const assert = require('assert'), MUSIC = require('../src/music.js');
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

class Param { constructor(v) { this.value = v; this.events = []; } setTargetAtTime(v, t, tau) { this.events.push({ kind: 'target', v, t, tau }); } setValueAtTime(v, t) { this.events.push({ kind: 'set', v, t }); } linearRampToValueAtTime(v, t) { this.events.push({ kind: 'ramp', v, t }); } cancelScheduledValues(t) { this.events.push({ kind: 'cancel', t }); } }
function fakeContext() {
  const ctx = { currentTime: 0, state: 'running', sources: [], suspended: 0, resumed: 0 };
  ctx.createGain = () => ({ gain: new Param(1), connect() {} });
  ctx.createBufferSource = () => { const s = { loop: false, connect() {}, start(when, offset) { s.when = when; s.offset = offset; }, stop(t) { s.stopAt = t; } }; ctx.sources.push(s); return s; };
  ctx.suspend = () => { ctx.state = 'suspended'; ctx.suspended++; }; ctx.resume = () => { ctx.state = 'running'; ctx.resumed++; };
  return ctx;
}
const stems4 = (n) => ({ base: n + '_base', pulse: n + '_pulse', combat: n + '_combat', overload: n + '_overload' });
const manifest = {
  bpm: 96, beat: 0.625, bar: 2.5, formats: ['m4a', 'ogg'],
  tracks: { menu: { bars: 16, loopStart: 0.25, loopEnd: 40.25, stems: { main: 'menu_main' } }, choice: { bars: 8, loopStart: 0.25, loopEnd: 20.25, stems: { main: 'choice_main' } },
    glade: { bars: 16, loopStart: 0.25, loopEnd: 40.25, stems: stems4('glade') }, boss: { bars: 16, loopStart: 0.25, loopEnd: 40.25, stems: stems4('boss') } },
  stingers: { glade_start: { file: 'sting_glade_start' }, overload_start: { file: 'sting_overload_start' } },
};
function player(delay) {
  const ctx = fakeContext(), asked = [], gates = [];
  const load = (file) => { asked.push(file); return delay ? new Promise((ok) => gates.push(() => ok({ file }))) : Promise.resolve({ file }); };
  return { ctx, asked, p: MUSIC.create({ ctx, out: { gain: new Param(1) }, manifest, load, ext: 'm4a' }), open: () => { for (const g of gates.splice(0)) g(); } };
}
const tick = () => new Promise((r) => setImmediate(r));

(async () => {
  { // layers by heat
    const calm = MUSIC.layerGains(0, false), stir = MUSIC.layerGains(0.3, false), fight = MUSIC.layerGains(1, false), over = MUSIC.layerGains(0.7, true);
    assert(calm.base === 1 && calm.pulse === 0 && calm.combat === 0 && calm.overload === 0, 'at rest only the night sounds');
    assert(stir.base === 1 && stir.pulse > 0.8 && stir.combat === 0, 'something stirs: the beat is in, the fight is not');
    assert(fight.base === 1 && fight.pulse === 1 && fight.combat === 1 && fight.overload === 0, 'a full fight: everything but the overload');
    assert(over.overload === 1 && MUSIC.layerGains(0, true).overload === 1, 'the overload layer follows the overload alone');
    let last = { pulse: -1, combat: -1 };
    for (let i = 0; i <= 100; i++) { const g = MUSIC.layerGains(i / 100, false); assert(g.pulse >= last.pulse && g.combat >= last.combat && g.pulse >= g.combat, 'layers only grow with the heat, the beat before the fight'); last = g; }
    assert(MUSIC.layerGains(5, false).combat === 1 && MUSIC.layerGains(-3, false).pulse === 0, 'heat outside 0..1 is clamped');
  }
  { // heat from the game
    assert(MUSIC.intensity({ alive: 0, sinceFight: 30, flame: 0 }) === 0, 'an empty clearing long after the fight is still');
    const one = MUSIC.intensity({ alive: 1, sinceFight: 0, flame: 0.2 }), many = MUSIC.intensity({ alive: 8, sinceFight: 0, flame: 1 }), after = MUSIC.intensity({ alive: 0, sinceFight: 3, flame: 0.4 });
    assert(one > 0.5 && one < many && many === 1, 'one spirit is already a fight, a crowd is the peak: ' + one + ' ' + many);
    assert(after > 0.08 && after < 0.5, 'just after the last one falls the beat lingers and the fight layer is gone: ' + after);
  }
  { // the grid
    assert(near(MUSIC.nextBoundary(3.1, 0.08, 2.5), 5.08) && near(MUSIC.nextBoundary(3.1, 0.08, 0.625), 3.205), 'the next bar and the next beat after a moment');
    assert(near(MUSIC.nextBoundary(5.08 - 0.01, 0.08, 2.5), 7.58), 'a line too close to reach is skipped for the next one');
    assert(near(MUSIC.nextBoundary(1, null, 2.5), 1.06), 'with nothing playing there is no grid to wait for');
  }
  { // a track starts with all its stems together; a change waits for the bar line
    const { ctx, p } = player();
    await p.play('glade');
    const first = ctx.sources.slice();
    assert(first.length === 4 && first.every((s) => near(s.when, 0.08) && s.offset === 0.25 && s.loop && s.loopStart === 0.25 && s.loopEnd === 40.25), 'four stems, one instant, one place, the loop points of the manifest');
    ctx.currentTime = 3.1;
    await p.play('boss');
    const second = ctx.sources.slice(4);
    assert(second.length === 4 && second.every((s) => near(s.when, 5.08)), 'the new track comes in on the next bar line: ' + second[0].when);
    assert(first.every((s) => s.stopAt > 5.08 && s.stopAt < 6), 'the old one is faded out across that line and stopped');
    assert(near(p.state().start, 5.08) && p.state().track === 'boss', 'the grid now belongs to the new track');
    const n = ctx.sources.length; await p.play('boss'); assert(ctx.sources.length === n, 'asking for the same track again changes nothing');
    // stingers
    ctx.currentTime = 6.0;
    assert(near(await p.stinger('glade_start'), 6.33), 'a stinger lands on the next beat');
    assert(near(await p.stinger('glade_start', 'bar'), 7.58), 'or on the next bar');
    assert(near(await p.stinger('glade_start', 'now'), 6.03), 'or at once');
    assert(near(ctx.sources[ctx.sources.length - 3].when, 6.33) && !ctx.sources[ctx.sources.length - 1].loop, 'and is played once');
    await assert.rejects(p.stinger('nope'), 'an unknown stinger is refused');
  }
  { // the layers follow the heat with fades; the overload comes and goes quickly
    const { ctx, p } = player();
    p.setIntensity(0.3); await p.play('glade');
    let st = p.state();
    assert(st.gains.base === 1 && st.gains.pulse > 0.8 && st.gains.combat === 0 && st.gains.overload === 0, 'a track starts at the heat of the moment: ' + JSON.stringify(st.gains));
    ctx.currentTime = 2; p.setIntensity(1); p.setOverload(true); st = p.state();
    assert(st.gains.combat === 1 && st.gains.overload === 1 && st.overload, 'full heat and the overload: every layer is asked up');
    p.setOverload(false); p.setIntensity(0);
    st = p.state(); assert(st.gains.overload === 0 && st.gains.pulse === 0 && st.gains.base === 1, 'and down again, the night staying');
  }
  { // pause and resume: the audio clock stops, so the grid is where it was
    const { ctx, p } = player();
    await p.play('menu'); ctx.currentTime = 4;
    p.pause(); p.pause();
    assert(ctx.suspended === 1 && p.state().paused && ctx.state === 'suspended', 'pausing stops the audio clock, once');
    p.resume();
    assert(ctx.resumed === 1 && !p.state().paused, 'resuming starts it');
    assert(near(await p.stinger('glade_start', 'bar'), 5.08), 'the bar lines have not moved');
  }
  { // only the track playing and the one expected next stay decoded
    const { p, asked } = player();
    await p.play('glade'); await p.preload('choice');
    assert.deepStrictEqual(p.state().loaded.sort(), ['choice', 'glade']);
    await p.play('choice'); await p.preload('boss');
    assert.deepStrictEqual(p.state().loaded.sort(), ['boss', 'choice'], 'the clearing left behind is dropped');
    assert(asked.filter((f) => f === 'choice_main').length === 1, 'a preloaded track is not fetched twice');
    await p.play(null); assert(p.state().track === null, 'null is silence');
  }
  { // a change of mind while a track is still loading
    const { ctx, p, open } = player(true);
    const a = p.play('glade'), b = p.play('boss');
    open(); await a; await b; await tick();
    assert(ctx.sources.length === 4 && p.state().track === 'boss', 'only the track asked for last is started');
  }
  { // stepping back under a loud effect
    const { ctx, p } = player(), out = [];
    const real = ctx.createGain; ctx.createGain = () => { const g = real(); out.push(g); return g; };
    const q = MUSIC.create({ ctx, out: {}, manifest, load: (f) => Promise.resolve({ f }) }); ctx.currentTime = 1; q.duck(0.5, 0.4);
    const ev = out[0].gain.events.filter((e) => e.kind === 'target');
    assert(ev.length === 2 && near(ev[0].v, 0.5) && ev[0].t === 1 && ev[1].v === 1 && near(ev[1].t, 1.4), 'down at once, back after the hold');
    void p;
  }
  console.log('music player: ok');
})().catch((e) => { console.error(e); process.exit(1); });
