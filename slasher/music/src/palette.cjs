'use strict';
// Step one: the same theme three ways, so the owner can choose a direction, and a short demo of every instrument on its own.
const D = require('./dsp.cjs'), I = require('./instruments.cjs'), P = require('./parts.cjs');
const { Song, at, BAR, S16, ROOTS, THEME } = require('./song.cjs');
const { both, drive, lp, hp } = D;

/** 1. Traditional and mysterious: koto, shakuhachi, a light taiko, a lot of air. The theme at half speed on the flute. */
function traditional() {
  const s = new Song({ bars: 14, tail: 8 });
  s.group('main', { room: 0.9, damp: 0.22, pre: 0.035, wet: 1.1, comp: { thresh: -15, ratio: 2, attack: 0.02, release: 0.3 } });
  s.bus('shaku', { gain: 0.9, pan: 0.1, rev: 0.6 }).bus('koto', { gain: 1.25, rev: 0.4 }).bus('odaiko', { gain: 0.75, rev: 0.5 }).bus('shime', { gain: 0.45, pan: 0.3, rev: 0.45 })
    .bus('ka', { gain: 0.5, pan: -0.3, rev: 0.5 }).bus('sho', { gain: 1, rev: 0.7 }).bus('air', { gain: 1.2, rev: 0.2 }).bus('bell', { gain: 0.8, pan: -0.15, rev: 0.8 });
  s.add('air', D.fadeOut(D.fadeIn(I.air({ dur: 14 * BAR + 5, seed: 3 }), 2), 5), 0);
  s.add('bell', I.rin({ m: 74, dur: 7 }), 0); s.add('bell', I.rin({ m: 81, dur: 6, vel: 0.6 }), at(6)); s.add('bell', I.rin({ m: 74, dur: 8 }), at(13));
  P.cluster(s, 'sho', 0, ['A4', 'D5', 'Eb5', 'A5'], 6); P.cluster(s, 'sho', 6, ['Bb4', 'D5', 'G5'], 2); P.cluster(s, 'sho', 8, ['A4', 'D5', 'Eb5'], 2); P.cluster(s, 'sho', 10, ['A4', 'D5', 'A5'], 4);
  // koto: two notes and a sweep to open, the walking figure under the flute, then the end of the theme in octaves
  P.roll(s, 'koto', 0, ['D3', 'D4'], { gap: 0.02 }); s.add('koto', I.koto({ m: 57, vel: 0.6 }), at(1, 0)); s.add('koto', I.koto({ m: 62, vel: 0.7 }), at(1, 4));
  P.gliss(s, 'koto', at(1, 8), ['A5', 'G5', 'Eb5', 'D5', 'Bb4', 'A4', 'G4', 'Eb4', 'D4']);
  ['D', 'D', 'D', 'D', 'Bb', 'Bb', 'A', 'A'].forEach((r, i) => P.ostinato(s, 'koto', 2 + i, r, { vel: 0.8, turn: i % 2 === 1, seed: 11 }));
  const kv = (n) => I.koto({ m: n.m, dur: Math.max(1.2, n.dur + 0.8), vel: n.vel, seed: n.seed });
  P.line(s, 'koto', P.themeBars(6, 8), kv, { bar0: 10, from: 6, seed: 21 }); P.line(s, 'koto', P.themeBars(6, 8), kv, { bar0: 10, from: 6, tr: -12, gain: 0.7, seed: 22 });
  P.roll(s, 'koto', at(12), ['D3', 'A3', 'D4', 'A4', 'D5'], { gap: 0.07 }); P.roll(s, 'koto', at(13), ['D3', 'D4'], { gap: 0.03, vel: 0.6 });
  // shakuhachi: the first half of the theme, twice as slow; then one falling answer
  P.line(s, 'shaku', P.themeBars(0, 4), (n) => I.shakuhachi({ m: n.m, dur: n.dur * 0.94, vel: n.vel, seed: n.seed, chiff: n.i === 0 || n.len >= 12 ? 0.9 : 0.5, vib: n.len >= 8 ? 0.26 : 0.1 }), { bar0: 2, stretch: 2, jitter: 0.012, seed: 31 });
  s.add('shaku', I.shakuhachi({ m: 75, dur: S16 * 5, vel: 0.8, seed: 41, bend: (t) => -Math.max(0, t - 0.4) * 1.1 }), at(11, 8));
  s.add('shaku', I.shakuhachi({ m: 74, dur: S16 * 18, vel: 0.9, seed: 42, scoop: 0.2, fall: 1.2, chiff: 0.3, vib: 0.3 }), at(11, 14));
  // taiko: the big drum marks every second bar; the small one keeps a quiet count
  for (const [b, st, v] of [[0, 0, 0.6], [2, 0, 0.6], [4, 0, 0.65], [5, 14, 0.4], [6, 0, 0.7], [8, 0, 0.7], [9, 12, 0.4], [9, 14, 0.5], [10, 0, 0.85], [12, 0, 0.6], [13, 0, 0.5]]) P.hits(s, 'odaiko', (p) => I.odaiko(p), b, [[st, v]], { seed: 5 });
  for (let b = 4; b < 10; b++) { P.hits(s, 'shime', (p) => I.shime(p), b, b >= 8 ? [[0, 0.6], [6, 0.4], [10, 0.35], [12, 0.5], [14, 0.4], [15, 0.3]] : [[0, 0.6], [6, 0.4], [10, 0.35], [12, 0.5]], { seed: 6 }); if (b % 2) P.hits(s, 'ka', (p) => I.ka(p), b, [[8, 0.6]], { seed: 7 }); }
  return s.render().main;
}

/** 2. Lo-fi Japan, the chill drive: the shamisen sings the theme behind a relaxed beat, a soft bass, a record's crackle. */
function lofi() {
  const s = new Song({ bars: 14, tail: 6 }), SW = 0.58, roots = ['D', 'D'].concat(ROOTS, ROOTS.slice(4));
  const tape = (st) => both(st, (x, ch) => lp(D.wobble(x, 0.0011, 0.55, ch * 0.4), 5200));
  s.group('main', { room: 0.8, damp: 0.5, wet: 0.8, comp: { thresh: -14, ratio: 2.5, attack: 0.015, release: 0.2 }, fx: (st) => both(st, (x) => lp(drive(x, 1.15), 11000)) });
  s.bus('kick', { gain: 0.9 }).bus('snare', { gain: 0.85, rev: 0.2 }).bus('hat', { gain: 0.6, pan: 0.2 }).bus('shime', { gain: 0.3, pan: -0.3, rev: 0.3 })
    .bus('bass', { gain: 0.6, duck: { key: 'kick', depth: 0.4, release: 0.16 } })
    .bus('sham', { gain: 1.6, pan: 0.05, rev: 0.32, duck: { key: 'kick', depth: 0.2, release: 0.15 } })
    .bus('koto', { gain: 0.85, pan: -0.25, rev: 0.4, fx: tape, duck: { key: 'kick', depth: 0.35, release: 0.2 } })
    .bus('pad', { gain: 0.4, rev: 0.4, fx: tape, duck: { key: 'kick', depth: 0.6, release: 0.25 } })
    .bus('shaku', { gain: 0.75, pan: -0.15, rev: 0.6 }).bus('vinyl', { gain: 0.22 });
  s.add('vinyl', D.fadeOut(D.fadeIn(I.crackle({ dur: 14 * BAR + 3, seed: 9 }), 0.3), 2), 0); s.add('vinyl', D.fadeOut(I.air({ dur: 14 * BAR + 3, f: 5000, q: 0.4, seed: 8 }), 2), 0, 0.25);
  for (let b = 0; b < 14; b++) {
    const r = roots[b], w = b % 2 ? 'b' : 'a';
    P.padChord(s, 'pad', b, r, 1, { cut: 1100 });
    P.dyad(s, 'koto', b, 6, r, { swing: SW }); P.dyad(s, 'koto', b, 12, r, { swing: SW, vel: 0.55 }); if (w === 'b') P.dyad(s, 'koto', b, 3, r, { swing: SW, vel: 0.45 });
    if (b >= 2) { P.easyBar(s, b, w, { swing: SW, last: b === 13, seed: 3 }); P.bassEasy(s, 'bass', b, r, roots[b + 1] || 'D', { swing: SW }); }
  }
  // the way in: the bass and a ghost of the snare pick the beat up
  s.add('bass', I.softBass({ m: 33, dur: S16 * 1.8, vel: 0.8 }), at(1, 12, SW)); s.add('bass', I.softBass({ m: 34, dur: S16 * 1.8, vel: 0.85 }), at(1, 14, SW));
  P.hits(s, 'snare', (p) => I.snare(Object.assign({ soft: true }, p)), 1, [[13, 0.3], [14, 0.45], [15, 0.6]], { swing: SW }); P.hits(s, 'kick', (p) => I.kick(Object.assign({ soft: true }, p)), 1, [10], { swing: SW, key: 'kick' });
  // the shamisen has the theme, a little behind the beat; the second time the flute answers above it
  P.line(s, 'sham', THEME, P.shamisenEasy, { bar0: 2, swing: SW, late: 0.018, seed: 51 });
  P.line(s, 'sham', P.themeBars(4, 8), P.shamisenEasy, { bar0: 10, from: 4, swing: SW, late: 0.018, seed: 52 });
  P.line(s, 'shaku', [[0, 0, 'D5', 10, 0.8], [0, 12, 'Eb5', 4, 0.7], [1, 0, 'D5', 6, 0.8], [1, 8, 'Bb4', 8, 0.75], [2, 0, 'A4', 8, 0.8], [2, 8, 'G4', 4, 0.7], [2, 12, 'A4', 4, 0.75], [3, 0, 'A4', 10, 0.8]],
    (n) => I.shakuhachi({ m: n.m, dur: n.dur * 0.95, vel: n.vel, seed: n.seed, air: 0.26 }), { bar0: 10, jitter: 0.01, seed: 53 });
  s.add('bass', I.softBass({ m: 38, dur: 2.2, vel: 0.9 }), at(13, 10, SW));
  return s.render().main;
}

/** 3. Aggressive: shamisen riffs, the taiko set, trap drums and an 808. For a fight and for the overload. */
function aggressive() {
  const s = new Song({ bars: 14, tail: 6 }), roots = ['D', 'D', 'D', 'D', 'Bb', 'A'].concat(ROOTS);
  const grit = (k) => (st) => both(st, (x) => drive(x, k));
  s.group('main', { room: 0.78, damp: 0.4, wet: 0.7, comp: { thresh: -13, ratio: 3, attack: 0.012, release: 0.14, makeup: 2 } });
  s.bus('kick', { gain: 0.85 }).bus('b808', { gain: 0.5, duck: { key: 'kick', depth: 0.3, release: 0.1 } }).bus('clap', { gain: 1.2, rev: 0.25 }).bus('snare', { gain: 0.7, rev: 0.15 }).bus('hat', { gain: 0.6, pan: 0.2 })
    .bus('odaiko', { gain: 0.6, rev: 0.3 }).bus('chu', { gain: 0.5, pan: -0.3, rev: 0.3 }).bus('shime', { gain: 0.45, pan: 0.35, rev: 0.2 }).bus('ka', { gain: 0.5, rev: 0.3 })
    .bus('riff', { gain: 0.85, pan: -0.25, rev: 0.16, fx: grit(1.8), duck: { key: 'kick', depth: 0.25, release: 0.1 } })
    .bus('lead', { gain: 1.15, pan: 0.2, rev: 0.28, fx: grit(1.5) }).bus('fue', { gain: 0.75, pan: -0.05, rev: 0.45 }).bus('fx', { gain: 0.5, rev: 0.4 });
  // the way in: the big drum alone, then a roll that speeds up into a gap
  P.hits(s, 'odaiko', (p) => I.odaiko(p), 0, [[0, 0.9], [6, 0.6], [12, 0.75]], { seed: 2 });
  s.add('riff', I.shamisen({ m: 50, dur: 1.2, vel: 1, bend: (t) => 2 * Math.exp(-t / 0.25) * Math.min(1, t / 0.03) }), at(0, 0)); s.add('riff', I.shamisen({ m: 57, dur: 1, vel: 0.9, bend: P.slideIn(2, 0.08) }), at(0, 8));
  const rollSteps = [0, 2, 4, 6, 8, 9, 10, 11, 12, 12.5, 13, 13.5];
  rollSteps.forEach((st, i) => { const v = 0.4 + 0.6 * i / rollSteps.length, t = at(1, Math.floor(st)) + (st % 1) * S16; s.add(i % 2 ? 'chu' : 'odaiko', (i % 2 ? I.chudaiko : I.odaiko)({ vel: v, seed: 60 + i }), t); });
  for (let j = 0; j < 24; j++) s.add('lead', I.shamisen({ m: 62, dur: S16 / 2, vel: 0.35 + 0.6 * j / 24, up: j % 2 === 1, seed: 70 + j }), at(1, 0) + j * S16 / 2);
  s.add('fx', I.riser({ dur: BAR * 0.86, seed: 4 }), at(1, 0)); s.add('ka', I.ka({ vel: 1, f: 900, dur: 0.2 }), at(1, 14));
  for (let b = 2; b < 14; b++) {
    const w = b % 2 ? 'b' : 'a', r = roots[b];
    P.trapBar(s, b, w, { seed: 3 });
    P.bass808(s, 'b808', b, r, w === 'a' ? [0, 6, 10] : [0, 3, 6, [11, 12], 14]);
    P.taikoBar(s, b, w, b < 6 ? 1 : b < 10 ? 2 : 3, { seed: 5 });
    P.riff(s, 'riff', b, b % 4 === 3 ? 'c' : w, { seed: 9 });
  }
  // the theme over it, every long note a tremolo; the festival flute joins for the second half
  P.line(s, 'lead', THEME, P.shamisenFierce, { bar0: 6, seed: 81, jitter: 0.003 });
  P.line(s, 'fue', P.themeBars(4, 8), (n) => I.shinobue({ m: n.m, dur: n.dur * 0.92, vel: n.vel, seed: n.seed }), { bar0: 10, from: 4, tr: 12, seed: 82 });
  // the last bar winds up, and everything lands together
  for (let j = 0; j < 12; j++) { const st = j < 8 ? 8 + j * 0.75 : 14 + (j - 8) * 0.5; s.add('snare', I.snare({ vel: 0.35 + 0.6 * j / 12, seed: 90 + j }), at(13, Math.floor(st)) + (st % 1) * S16); }
  s.add('fx', I.riser({ dur: BAR, seed: 6 }), at(13, 0));
  const end = at(14);
  s.add('odaiko', I.odaiko({ vel: 1, dur: 2.6 }), end, 1.2); s.add('chu', I.chudaiko({ vel: 1 }), end); s.add('kick', I.kick({}), end); s.key('kick', end); s.add('clap', I.clap({}), end);
  s.add('b808', I.bass808({ m: 38, dur: 1.8 }), end); [50, 57, 62].forEach((m, i) => s.add('lead', I.shamisen({ m, dur: 1.6, vel: 1, seed: 95 + i }), end + i * 0.012));
  return s.render().main;
}

// ---- one instrument at a time
function solo(bars, build, o = {}) {
  const s = new Song({ bars, tail: o.tail || 3 });
  s.group('main', { room: 0.82, wet: 0.7 }).bus('a', { rev: o.rev == null ? 0.3 : o.rev }).bus('b', { rev: 0.2 }).bus('kick', {}).bus('snare', { gain: 0.6, rev: 0.15 }).bus('clap', { gain: 1.2, rev: 0.2 }).bus('hat', { gain: 0.6 })
    .bus('odaiko', { gain: 0.8, rev: 0.3 }).bus('chu', { gain: 0.55, pan: -0.3, rev: 0.3 }).bus('shime', { gain: 0.4, pan: 0.3, rev: 0.2 }).bus('ka', { gain: 0.5, rev: 0.3 }).bus('b808', { gain: 0.5, duck: { key: 'kick', depth: 0.3, release: 0.1 } }).bus('bass', { gain: 0.6, duck: { key: 'kick', depth: 0.4, release: 0.16 } });
  build(s); return s.render().main;
}
const DEMOS = {
  'demo-shamisen': () => solo(4, (s) => { P.line(s, 'a', P.themeBars(0, 2), P.shamisenEasy, { seed: 1 }); P.riff(s, 'a', 2, 'a', {}); P.riff(s, 'a', 3, 'b', {}); s.add('a', I.shamisen({ m: 50, dur: 1.5, vel: 1 }), at(4)); }),
  'demo-koto': () => solo(4, (s) => { P.ostinato(s, 'a', 0, 'D', {}); P.ostinato(s, 'a', 1, 'Bb', { turn: true }); P.gliss(s, 'a', at(2), ['A5', 'G5', 'Eb5', 'D5', 'Bb4', 'A4', 'G4', 'Eb4', 'D4']); P.roll(s, 'a', at(3), ['D3', 'A3', 'D4', 'A4', 'D5'], { gap: 0.07 }); }, { rev: 0.4, tail: 5 }),
  'demo-shakuhachi': () => solo(4, (s) => P.line(s, 'a', P.themeBars(2, 4), (n) => I.shakuhachi({ m: n.m, dur: n.dur * 0.94, vel: n.vel, seed: n.seed, vib: n.len >= 8 ? 0.26 : 0.1 }), { from: 2, stretch: 2, seed: 2 }), { rev: 0.6, tail: 5 }),
  'demo-shinobue': () => solo(2, (s) => P.line(s, 'a', P.themeBars(6, 8), (n) => I.shinobue({ m: n.m, dur: n.dur * 0.92, vel: n.vel, seed: n.seed }), { from: 6, tr: 12, seed: 3 }), { rev: 0.5, tail: 4 }),
  'demo-taiko': () => solo(4, (s) => { P.taikoBar(s, 0, 'a', 1); P.taikoBar(s, 1, 'b', 2); P.taikoBar(s, 2, 'a', 3); P.taikoBar(s, 3, 'b', 3); P.hits(s, 'ka', (p) => I.ka(p), 3, [[12, 1], [14, 1]]); s.add('odaiko', I.odaiko({ vel: 1, dur: 2.4 }), at(4)); }),
  'demo-trap-808': () => solo(4, (s) => { for (let b = 0; b < 4; b++) { const w = b % 2 ? 'b' : 'a'; P.trapBar(s, b, w, {}); P.bass808(s, 'b808', b, ['D', 'D', 'Bb', 'A'][b], w === 'a' ? [0, 6, 10] : [0, 3, 6, [11, 12], 14]); } }),
  'demo-lofi-kit': () => solo(4, (s) => { for (let b = 0; b < 4; b++) { P.easyBar(s, b, b % 2 ? 'b' : 'a', {}); P.bassEasy(s, 'bass', b, ['D', 'D', 'Bb', 'A'][b], ['D', 'Bb', 'A', 'D'][b], { swing: 0.58 }); } }),
};
const DIRECTIONS = { '1-traditional': traditional, '2-lofi-chill-drive': lofi, '3-aggressive': aggressive };
module.exports = { DIRECTIONS, DEMOS };
