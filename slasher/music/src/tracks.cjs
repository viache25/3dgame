'use strict';
// The soundtrack itself. Three moods on one theme, as the owner chose from the palette: the traditional one for the menu and the lantern,
// the easy drive for the clearings, the fierce one for the Tree. Every loop is 96 beats a minute in D miyako-bushi.
const D = require('./dsp.cjs'), I = require('./instruments.cjs'), P = require('./parts.cjs');
const { Song, at, BAR, S16, ROOTS, THEME } = require('./song.cjs');
const { both, drive, lp } = D;
const SW = 0.58; // how far the easy drive leans back
const tape = (st) => both(st, (x, ch) => lp(D.wobble(x, 0.0011, 0.55, ch * 0.4), 5200)); // 0.55 Hz turns over exactly 22 times in 16 bars
const grit = (k) => (st) => both(st, (x) => drive(x, k));
const duck = (depth, release = 0.15) => ({ key: 'kick', depth, release });
const shaku = (o = {}) => (n) => I.shakuhachi(Object.assign({ m: n.m, dur: n.dur * 0.94, vel: n.vel, seed: n.seed, chiff: n.i === 0 || n.len >= 12 ? 0.9 : 0.5, vib: n.len >= 8 ? 0.26 : 0.1 }, o));
const fue = (n) => I.shinobue({ m: n.m, dur: n.dur * 0.92, vel: n.vel, seed: n.seed });
const kotoVoice = (n) => I.koto({ m: n.m, dur: Math.max(1.2, n.dur + 0.8), vel: n.vel, seed: n.seed });
const COUNTER = [[0, 0, 'D5', 10, 0.8], [0, 12, 'Eb5', 4, 0.7], [1, 0, 'D5', 6, 0.8], [1, 8, 'Bb4', 8, 0.75], [2, 0, 'A4', 8, 0.8], [2, 8, 'G4', 4, 0.7], [2, 12, 'A4', 4, 0.75], [3, 0, 'A4', 10, 0.8]];

/** The main menu: the whole theme on the shakuhachi at half speed, the koto walking under it, a light taiko, a lot of air. */
function menu() {
  const s = new Song({ bars: 16, loop: true });
  s.group('main', { room: 0.9, damp: 0.22, pre: 0.035, wet: 1.1, comp: { thresh: -15, ratio: 2, attack: 0.02, release: 0.3 } });
  s.bus('shaku', { gain: 0.9, pan: 0.1, rev: 0.6 }).bus('koto', { gain: 1.25, rev: 0.4 }).bus('odaiko', { gain: 0.75, rev: 0.5 }).bus('shime', { gain: 0.45, pan: 0.3, rev: 0.45 })
    .bus('ka', { gain: 0.5, pan: -0.3, rev: 0.5 }).bus('sho', { gain: 1, rev: 0.7 }).bus('air', { gain: 1.2, rev: 0.2 }).bus('bell', { gain: 0.8, pan: -0.15, rev: 0.8 });
  P.bed(s, 'air', (dur) => I.air({ dur, seed: 3 }));
  s.add('bell', I.rin({ m: 74, dur: 7 }), 0); s.add('bell', I.rin({ m: 81, dur: 6, vel: 0.6 }), at(8));
  P.cluster(s, 'sho', 0, ['A4', 'D5', 'Eb5', 'A5'], 4); P.cluster(s, 'sho', 4, ['Bb4', 'D5', 'G5'], 2); P.cluster(s, 'sho', 6, ['A4', 'D5', 'Eb5'], 2);
  P.cluster(s, 'sho', 8, ['A4', 'D5', 'A5'], 2); P.cluster(s, 'sho', 10, ['G4', 'Bb4', 'D5'], 2); P.cluster(s, 'sho', 12, ['G4', 'Bb4', 'Eb5'], 2); P.cluster(s, 'sho', 14, ['A4', 'D5', 'A5'], 2);
  for (let b = 0; b < 16; b++) {
    P.ostinato(s, 'koto', b, ROOTS[b >> 1], { vel: 0.8, turn: b % 2 === 1, seed: 11 });
    if (b % 2 === 0) P.hits(s, 'odaiko', (p) => I.odaiko(p), b, [[0, b % 8 === 0 ? 0.75 : 0.6]], { seed: 5 });
    if (b % 4 === 3) P.hits(s, 'odaiko', (p) => I.odaiko(p), b, [[14, 0.4]], { seed: 5 });
    if (b >= 4) { P.hits(s, 'shime', (p) => I.shime(p), b, b % 4 >= 2 ? [[0, 0.6], [6, 0.4], [10, 0.35], [12, 0.5], [14, 0.4], [15, 0.3]] : [[0, 0.6], [6, 0.4], [10, 0.35], [12, 0.5]], { seed: 6 }); if (b % 2) P.hits(s, 'ka', (p) => I.ka(p), b, [[8, 0.6]], { seed: 7 }); }
  }
  P.gliss(s, 'koto', at(7, 8), ['A5', 'G5', 'Eb5', 'D5', 'Bb4', 'A4', 'G4', 'Eb4', 'D4'], { vel: 0.6 }); P.gliss(s, 'koto', at(15, 8), ['D5', 'Bb4', 'A4', 'G4', 'Eb4', 'D4', 'A3'], { vel: 0.6 });
  P.line(s, 'shaku', THEME, shaku(), { stretch: 2, jitter: 0.012, seed: 31 });
  return s.render();
}
/** The lantern is lit and a reward is chosen: slow rolled chords, a bowl, one unhurried line on the flute. Nothing keeps time. */
function choice() {
  const s = new Song({ bars: 8, loop: true }), roots = ['D', 'D', 'Bb', 'Bb', 'G', 'G', 'A', 'D'];
  s.group('main', { room: 0.92, damp: 0.2, pre: 0.04, wet: 1.2 });
  s.bus('shaku', { gain: 0.7, pan: 0.1, rev: 0.7 }).bus('koto', { gain: 1.1, rev: 0.5 }).bus('sho', { gain: 1.1, rev: 0.7 }).bus('air', { gain: 1.2, rev: 0.2 }).bus('bell', { gain: 0.8, pan: -0.15, rev: 0.8 });
  P.bed(s, 'air', (dur) => I.air({ dur, seed: 13 }));
  s.add('bell', I.rin({ m: 74, dur: 7 }), 0); s.add('bell', I.rin({ m: 79, dur: 6, vel: 0.6 }), at(4));
  P.cluster(s, 'sho', 0, ['A4', 'D5', 'A5'], 2); P.cluster(s, 'sho', 2, ['Bb4', 'D5', 'G5'], 2); P.cluster(s, 'sho', 4, ['G4', 'Bb4', 'D5'], 2); P.cluster(s, 'sho', 6, ['A4', 'D5', 'Eb5'], 2);
  roots.forEach((r, b) => {
    P.roll(s, 'koto', at(b), P.OST[r].slice(0, 4), { gap: 0.09, vel: 0.75, seed: 40 + b });
    s.add('koto', I.koto({ m: P.check(P.OST[r][6]), vel: 0.5, seed: 60 + b }), at(b, 8)); s.add('koto', I.koto({ m: P.check(P.OST[r][2]), vel: 0.4, seed: 70 + b }), at(b, 12));
  });
  P.line(s, 'shaku', [[4, 0, 'A4', 8, 0.8], [4, 8, 'Bb4', 4, 0.7], [4, 12, 'A4', 4, 0.75], [5, 0, 'G4', 12, 0.8], [6, 0, 'Eb4', 6, 0.75], [6, 8, 'D4', 18, 0.85]], shaku({ air: 0.4 }), { jitter: 0.012, seed: 33 });
  return s.render();
}
/**
 * A clearing: the easy drive, in four layers of the same length.
 *   base      the night itself: pad, koto, a far flute, the crackle
 *   pulse     the beat and the bass
 *   combat    the shamisen with the theme, the taiko, a busier hat
 *   overload  a shamisen run an octave up, the small drum in sixteenths, claps, the festival flute
 */
function glade() {
  const s = new Song({ bars: 16, loop: true }), roots = ROOTS.concat(ROOTS);
  s.group('base', { room: 0.82, damp: 0.45, wet: 0.9, fx: (st) => both(st, (x) => lp(drive(x, 1.1), 11000)) });
  s.group('pulse', { room: 0.7, wet: 0.5, comp: { thresh: -12, ratio: 2.5, attack: 0.015, release: 0.2 } });
  s.group('combat', { room: 0.8, wet: 0.8 }); s.group('overload', { room: 0.78, wet: 0.7 });
  s.bus('pad', { group: 'base', gain: 0.5, rev: 0.4, fx: tape }).bus('koto', { group: 'base', gain: 0.9, pan: -0.25, rev: 0.4, fx: tape }).bus('walk', { group: 'base', gain: 0.6, pan: 0.15, rev: 0.45 })
    .bus('far', { group: 'base', gain: 0.5, pan: -0.15, rev: 0.8 }).bus('bell', { group: 'base', gain: 0.6, rev: 0.8 }).bus('vinyl', { group: 'base', gain: 0.22 });
  s.bus('kick', { group: 'pulse', gain: 0.9 }).bus('snare', { group: 'pulse', gain: 0.85, rev: 0.2 }).bus('hat', { group: 'pulse', gain: 0.6, pan: 0.2 }).bus('shime', { group: 'pulse', gain: 0.3, pan: -0.3, rev: 0.3 })
    .bus('bass', { group: 'pulse', gain: 0.62, duck: duck(0.4, 0.16) });
  s.bus('sham', { group: 'combat', gain: 1.5, pan: 0.05, rev: 0.32, duck: duck(0.2) }).bus('sham2', { group: 'combat', gain: 0.8, pan: -0.3, rev: 0.3 })
    .bus('c-odaiko', { group: 'combat', gain: 0.5, rev: 0.35 }).bus('c-chu', { group: 'combat', gain: 0.4, pan: -0.3, rev: 0.3 }).bus('c-hat', { group: 'combat', gain: 0.4, pan: -0.25 }).bus('c-ka', { group: 'combat', gain: 0.45, pan: 0.3, rev: 0.3 });
  s.bus('run', { group: 'overload', gain: 0.9, pan: 0.25, rev: 0.2, fx: grit(1.6) }).bus('o-shime', { group: 'overload', gain: 0.45, pan: -0.35, rev: 0.2 }).bus('o-clap', { group: 'overload', gain: 0.9, rev: 0.25 })
    .bus('o-hat', { group: 'overload', gain: 0.45, pan: 0.3 }).bus('fue', { group: 'overload', gain: 0.6, rev: 0.5 });
  P.bed(s, 'vinyl', (dur) => I.crackle({ dur, seed: 9 })); P.bed(s, 'vinyl', (dur) => I.air({ dur, f: 5000, q: 0.4, seed: 8 }), 0.25);
  s.add('bell', I.rin({ m: 74, dur: 6, vel: 0.7 }), 0); s.add('bell', I.rin({ m: 81, dur: 5, vel: 0.5 }), at(8));
  for (let b = 0; b < 16; b++) {
    const r = roots[b], w = b % 2 ? 'b' : 'a';
    P.padChord(s, 'pad', b, r, 1, { cut: 1100 });
    P.dyad(s, 'koto', b, 6, r, { swing: SW }); P.dyad(s, 'koto', b, 12, r, { swing: SW, vel: 0.55 }); if (w === 'b') P.dyad(s, 'koto', b, 3, r, { swing: SW, vel: 0.45 });
    if (b % 4 < 2) P.ostinato(s, 'walk', b, r, { vel: 0.55, swing: SW, seed: 12 });
    P.easyBar(s, b, w, { swing: SW, seed: 3, fill: b % 8 === 7 }); P.bassEasy(s, 'bass', b, r, roots[(b + 1) % 16], { swing: SW });
    P.taikoBar(s, b, w, 2, { pre: 'c-', seed: 5, swing: SW });
    P.hits(s, 'c-hat', (p) => I.hat(p), b, [1, 3, 5, 7, 9, 11, 13, 15].map((x) => [x, 0.5]), { swing: SW, seed: 4 }); if (w === 'b') P.hits(s, 'c-ka', (p) => I.ka(p), b, [[6, 0.7], [14, 0.6]], { swing: SW });
    P.riff(s, 'run', b, b % 4 === 3 ? 'c' : w, { tr: 12, seed: 14, swing: SW });
    P.hits(s, 'o-shime', (p) => I.shime(p), b, Array.from({ length: 16 }, (_, x) => [x, [0.75, 0.3, 0.5, 0.3][x % 4]]), { swing: SW, seed: 6 });
    P.hits(s, 'o-clap', (p) => I.clap(p), b, [4, 12], { swing: SW }); P.hits(s, 'o-hat', (p) => I.hat(p), b, w === 'b' ? [14, 14.5, 15, 15.5].map((x, i) => [x, 0.4 + i * 0.12]) : [[10, 0.5], [10.5, 0.6]], { seed: 8 });
  }
  P.line(s, 'far', COUNTER.slice(4), shaku({ air: 0.3 }), { bar0: 12, from: 2, jitter: 0.01, seed: 53 });
  P.line(s, 'sham', THEME, P.shamisenEasy, { swing: SW, late: 0.018, seed: 51 }); P.line(s, 'sham', THEME, P.shamisenEasy, { bar0: 8, swing: SW, late: 0.018, seed: 52 });
  P.line(s, 'sham2', THEME, P.shamisenEasy, { bar0: 8, tr: -12, swing: SW, late: 0.022, seed: 54 });
  for (let b = 0; b < 16; b += 2) P.line(s, 'fue', [[0, 0, b % 4 ? 'D5' : 'A4', 22, 0.8], [1, 8, b % 4 ? 'Eb5' : 'Bb4', 3, 0.7], [1, 11, b % 4 ? 'D5' : 'A4', 5, 0.75]], fue, { bar0: b, tr: 12, seed: 55 + b });
  return s.render();
}
/** A clearing of strong spirits: the same four layers, darker and heavier. Straight time, a half-time kick, a low drone, the riff in the fight. */
function strong() {
  const s = new Song({ bars: 16, loop: true }), R = ['D', 'D', 'Eb', 'D', 'Bb', 'A', 'Eb', 'D'], roots = R.concat(R);
  s.group('base', { room: 0.9, damp: 0.3, pre: 0.03, wet: 1 }); s.group('pulse', { room: 0.7, wet: 0.5, comp: { thresh: -12, ratio: 3, attack: 0.012, release: 0.16 } });
  s.group('combat', { room: 0.8, wet: 0.7 }); s.group('overload', { room: 0.8, wet: 0.7 });
  s.bus('pad', { group: 'base', gain: 0.75, rev: 0.4 }).bus('sho', { group: 'base', gain: 1, rev: 0.7 }).bus('koto', { group: 'base', gain: 1, pan: -0.2, rev: 0.45 }).bus('b-odaiko', { group: 'base', gain: 0.6, rev: 0.5 })
    .bus('air', { group: 'base', gain: 1.1, rev: 0.2 }).bus('bell', { group: 'base', gain: 0.6, rev: 0.8 }).bus('far', { group: 'base', gain: 0.5, pan: 0.2, rev: 0.8 });
  s.bus('kick', { group: 'pulse', gain: 0.85 }).bus('snare', { group: 'pulse', gain: 0.7, rev: 0.2 }).bus('hat', { group: 'pulse', gain: 0.5, pan: 0.2 }).bus('b808', { group: 'pulse', gain: 0.5, duck: duck(0.3, 0.1) });
  s.bus('odaiko', { group: 'combat', gain: 0.6, rev: 0.3 }).bus('chu', { group: 'combat', gain: 0.5, pan: -0.3, rev: 0.3 }).bus('shime', { group: 'combat', gain: 0.45, pan: 0.35, rev: 0.2 })
    .bus('riff', { group: 'combat', gain: 0.9, pan: -0.2, rev: 0.18, fx: grit(1.8), duck: duck(0.25, 0.1) }).bus('clap', { group: 'combat', gain: 1, rev: 0.25 });
  s.bus('lead', { group: 'overload', gain: 1.1, pan: 0.2, rev: 0.28, fx: grit(1.5) }).bus('fue', { group: 'overload', gain: 0.7, rev: 0.45 }).bus('o-snare', { group: 'overload', gain: 0.5, rev: 0.15 }).bus('o-hat', { group: 'overload', gain: 0.5, pan: -0.3 });
  P.bed(s, 'air', (dur) => I.air({ dur, seed: 23, f: 380 }));
  s.add('bell', I.rin({ m: 62, dur: 8, vel: 0.9 }), 0); s.add('bell', I.rin({ m: 69, dur: 7, vel: 0.6 }), at(8));
  for (let b = 0; b < 16; b += 4) P.cluster(s, 'sho', b, b % 8 ? ['Eb4', 'G4', 'Bb4', 'Eb5'] : ['D4', 'Eb4', 'A4', 'D5'], 4);
  s.add('far', I.shakuhachi({ m: 63, dur: S16 * 6, vel: 0.7, seed: 61, bend: (t) => -Math.max(0, t - 0.5) }), at(6, 0)); s.add('far', I.shakuhachi({ m: 62, dur: S16 * 20, vel: 0.8, seed: 62, fall: 1, vib: 0.3 }), at(6, 8));
  s.add('far', I.shakuhachi({ m: 70, dur: S16 * 8, vel: 0.7, seed: 63 }), at(13, 0)); s.add('far', I.shakuhachi({ m: 69, dur: S16 * 20, vel: 0.8, seed: 64, fall: 0.8, vib: 0.3 }), at(13, 8));
  for (let b = 0; b < 16; b++) {
    const r = roots[b], w = b % 2 ? 'b' : 'a';
    P.padChord(s, 'pad', b, r, 1, { cut: 520, tr: r === 'Eb' ? -12 : 0 }); P.ostinato(s, 'koto', b, r, { vel: 0.7, turn: w === 'b', seed: 15 });
    if (b % 4 === 0) P.hits(s, 'b-odaiko', (p) => I.odaiko(p), b, [[0, 0.7]], { seed: 5 }); if (b % 4 === 3) P.hits(s, 'b-odaiko', (p) => I.odaiko(p), b, [[10, 0.35], [13, 0.45]], { seed: 5 });
    P.hits(s, 'kick', (p) => I.kick(p), b, P.KICK[w], { seed: 3, key: 'kick' }); P.hits(s, 'snare', (p) => I.snare(p), b, w === 'b' ? [8, [15, 0.3]] : [8], { seed: 3 });
    P.hits(s, 'hat', (p) => I.hat(p), b, [0, 2, 4, 6, 8, 10, 12, 14].map((x) => [x, x % 4 ? 0.75 : 0.45]), { seed: 3 });
    P.bass808(s, 'b808', b, r, w === 'a' ? [0, 6, 10] : [0, 3, 6, [11, 12], 14], { growl: 1.8 });
    P.taikoBar(s, b, w, 3, { seed: 5 }); P.riff(s, 'riff', b, b % 4 === 3 ? 'c' : w, { seed: 9 }); P.hits(s, 'clap', (p) => I.clap(p), b, [8], { seed: 2 });
    P.hits(s, 'o-hat', (p) => I.hat(p), b, [1, 3, 5, 7, 9, 11, 13, 15].map((x) => [x, 0.5]), { seed: 4 });
    if (b % 4 === 3) for (let j = 0; j < 8; j++) s.add('o-snare', I.snare({ vel: 0.3 + 0.6 * j / 8, seed: 90 + j }), at(b, 12) + j * S16 / 2);
  }
  P.line(s, 'lead', THEME, P.shamisenFierce, { seed: 81, jitter: 0.003 }); P.line(s, 'lead', THEME, P.shamisenFierce, { bar0: 8, seed: 83, jitter: 0.003 });
  P.line(s, 'fue', THEME, fue, { bar0: 8, tr: 12, seed: 82 });
  return s.render();
}
/** The Tree, the master of the forest: the fierce mood whole. Trap drums and an 808, the taiko set, the riff, the theme in tremolo. */
function boss() {
  const s = new Song({ bars: 16, loop: true }), roots = ROOTS.concat(ROOTS);
  s.group('base', { room: 0.88, damp: 0.3, wet: 0.9 }); s.group('pulse', { room: 0.7, wet: 0.5, comp: { thresh: -12, ratio: 3, attack: 0.012, release: 0.14 } });
  s.group('combat', { room: 0.78, wet: 0.7, comp: { thresh: -12, ratio: 2.5, attack: 0.012, release: 0.14 } }); s.group('overload', { room: 0.8, wet: 0.7 });
  s.bus('pad', { group: 'base', gain: 0.75, rev: 0.4 }).bus('sho', { group: 'base', gain: 0.9, rev: 0.7 }).bus('b-odaiko', { group: 'base', gain: 0.6, rev: 0.45 }).bus('low', { group: 'base', gain: 0.9, pan: -0.15, rev: 0.4, fx: grit(1.4) })
    .bus('air', { group: 'base', gain: 1, rev: 0.2 }).bus('b-shime', { group: 'base', gain: 0.25, pan: 0.3, rev: 0.4 });
  s.bus('kick', { group: 'pulse', gain: 0.85 }).bus('b808', { group: 'pulse', gain: 0.5, duck: duck(0.3, 0.1) }).bus('clap', { group: 'pulse', gain: 1.2, rev: 0.25 }).bus('snare', { group: 'pulse', gain: 0.7, rev: 0.15 }).bus('hat', { group: 'pulse', gain: 0.6, pan: 0.2 });
  s.bus('odaiko', { group: 'combat', gain: 0.6, rev: 0.3 }).bus('chu', { group: 'combat', gain: 0.5, pan: -0.3, rev: 0.3 }).bus('shime', { group: 'combat', gain: 0.45, pan: 0.35, rev: 0.2 })
    .bus('riff', { group: 'combat', gain: 0.85, pan: -0.25, rev: 0.16, fx: grit(1.8), duck: duck(0.25, 0.1) }).bus('lead', { group: 'combat', gain: 1.15, pan: 0.2, rev: 0.28, fx: grit(1.5) });
  s.bus('fue', { group: 'overload', gain: 0.75, rev: 0.45 }).bus('run', { group: 'overload', gain: 0.7, pan: 0.3, rev: 0.2, fx: grit(1.6) }).bus('o-clap', { group: 'overload', gain: 0.9, rev: 0.25 }).bus('o-snare', { group: 'overload', gain: 0.5, rev: 0.15 });
  P.bed(s, 'air', (dur) => I.air({ dur, seed: 43, f: 320 }));
  for (let b = 0; b < 16; b += 4) P.cluster(s, 'sho', b, b % 8 ? ['Eb4', 'A4', 'Bb4', 'Eb5'] : ['D4', 'Eb4', 'A4', 'D5'], 4);
  for (let b = 0; b < 16; b++) {
    const r = roots[b], w = b % 2 ? 'b' : 'a';
    P.padChord(s, 'pad', b, r, 1, { cut: 480 });
    P.hits(s, 'b-odaiko', (p) => I.odaiko(p), b, w === 'a' ? [[0, 0.8], [6, 0.5], [12, 0.6]] : [[0, 0.8], [10, 0.5]], { seed: 2 }); P.hits(s, 'b-shime', (p) => I.shime(p), b, [[4, 0.5], [12, 0.5], [14, 0.35]], { seed: 6 });
    if (w === 'a') s.add('low', I.shamisen({ m: b % 4 ? 57 : 50, dur: 1.4, vel: 0.9, seed: 20 + b, bend: b % 4 ? P.slideIn(2, 0.08) : (t) => 2 * Math.exp(-t / 0.25) * Math.min(1, t / 0.03) }), at(b, 0));
    P.trapBar(s, b, w, { seed: 3 }); P.bass808(s, 'b808', b, r, w === 'a' ? [0, 6, 10] : [0, 3, 6, [11, 12], 14]);
    P.taikoBar(s, b, w, b < 8 ? 2 : 3, { seed: 5 }); P.riff(s, 'riff', b, b % 4 === 3 ? 'c' : w, { seed: 9 });
    P.riff(s, 'run', b, w === 'a' ? 'b' : 'c', { tr: 12, seed: 16 }); P.hits(s, 'o-clap', (p) => I.clap(p), b, [4, 12], { seed: 2 });
    if (b % 4 === 3) for (let j = 0; j < 8; j++) s.add('o-snare', I.snare({ vel: 0.3 + 0.6 * j / 8, seed: 90 + j }), at(b, 12) + j * S16 / 2);
  }
  P.line(s, 'lead', THEME, P.shamisenFierce, { bar0: 8, seed: 81, jitter: 0.003 });
  P.line(s, 'lead', P.themeBars(2, 4).concat(P.themeBars(6, 8)), P.shamisenFierce, { bar0: 0, from: 0, seed: 84, jitter: 0.003, gain: 0.85 });
  P.line(s, 'fue', THEME, fue, { tr: 12, seed: 82 }); P.line(s, 'fue', THEME, fue, { bar0: 8, tr: 12, seed: 85 });
  return s.render();
}

// ---- one-shots, all in the same five notes
function shot(build, tail = 4) {
  const s = new Song({ bars: 2, tail });
  s.group('main', { room: 0.86, damp: 0.3, wet: 0.9 });
  s.bus('sham', { gain: 1.2, rev: 0.3, fx: grit(1.4) }).bus('koto', { gain: 1.1, rev: 0.45 }).bus('shaku', { gain: 0.9, rev: 0.6 }).bus('fue', { gain: 0.7, rev: 0.5 }).bus('odaiko', { gain: 0.8, rev: 0.4 }).bus('chu', { gain: 0.55, pan: -0.3, rev: 0.3 })
    .bus('ka', { gain: 0.8, rev: 0.4 }).bus('bell', { gain: 0.9, rev: 0.8 }).bus('fx', { gain: 0.5, rev: 0.4 }).bus('b808', { gain: 0.5 }).bus('shime', { gain: 0.45, pan: 0.3, rev: 0.2 });
  build(s); return s.render().main;
}
const clack = (v) => I.ka({ vel: v, f: 820, dur: 0.25 }); // hyoshigi, the clappers that open a scene
const STINGERS = {
  // the clappers, the big drum, the two open strings
  glade_start: () => shot((s) => { s.add('ka', clack(0.8), 0); s.add('ka', clack(1), 0.16); s.add('odaiko', I.odaiko({ vel: 0.9 }), 0.32); s.add('sham', I.shamisen({ m: 50, dur: 1.2, vel: 1 }), 0.32); s.add('sham', I.shamisen({ m: 57, dur: 1.2, vel: 0.9, seed: 2 }), 0.335); }, 3),
  // the koto climbs to rest, and a bowl rings
  glade_cleared: () => shot((s) => { ['D4', 'G4', 'A4', 'D5', 'A5'].forEach((n, i) => s.add('koto', I.koto({ m: P.check(n), vel: 0.7 + i * 0.06, seed: i }), i * 0.11, 1, -0.3 + i * 0.15)); s.add('bell', I.rin({ m: 74, dur: 5 }), 0.5); s.add('odaiko', I.odaiko({ vel: 0.5 }), 0.44); }, 5),
  // a breath in, then the drums and a shriek of the festival flute over a tremolo
  overload_start: () => shot((s) => {
    s.add('fx', I.riser({ dur: 0.55 }), 0); const t = 0.55; s.add('odaiko', I.odaiko({ vel: 1, dur: 2.4 }), t, 1.2); s.add('chu', I.chudaiko({ vel: 1 }), t); s.add('b808', I.bass808({ m: 38, dur: 1.4 }), t);
    for (let j = 0; j < 14; j++) s.add('sham', I.shamisen({ m: j < 6 ? 74 : j < 10 ? 75 : 74, dur: S16 / 2, vel: 1 - j * 0.04, up: j % 2 === 1, seed: j }), t + j * S16 / 2);
    s.add('fue', I.shinobue({ m: 81, dur: 0.3, vel: 1, scoop: 2 }), t); s.add('fue', I.shinobue({ m: 86, dur: 1.1, vel: 1, seed: 3, fall: 2 }), t + 0.3);
  }, 3),
  // a sweep up the strings and a small bright bowl
  level_up: () => shot((s) => { ['D4', 'Eb4', 'G4', 'A4', 'Bb4', 'D5', 'Eb5', 'G5', 'A5'].forEach((n, i) => s.add('koto', I.koto({ m: P.check(n), vel: 0.55 + i * 0.05, dur: 2, seed: i }), i * 0.045, 1, -0.5 + i * 0.12)); s.add('bell', I.rin({ m: 81, dur: 4, vel: 0.9 }), 0.4); }, 4),
  // the blade has gone cold: the flute sinks from the second to the root and on down, one low drum
  defeat: () => shot((s) => {
    s.add('odaiko', I.odaiko({ vel: 0.7, dur: 2.6 }), 0); s.add('shaku', I.shakuhachi({ m: 75, dur: 0.9, vel: 0.9, chiff: 0.9, bend: (t) => -Math.max(0, t - 0.5) * 2 }), 0.1);
    s.add('shaku', I.shakuhachi({ m: 74, dur: 1.2, vel: 0.85, seed: 2, scoop: 0.1 }), 1.0); s.add('shaku', I.shakuhachi({ m: 69, dur: 2.6, vel: 0.8, seed: 3, fall: 2.5, vib: 0.3, air: 0.5 }), 2.2);
    s.add('koto', I.koto({ m: 50, vel: 0.7, dur: 4 }), 2.2); s.add('koto', I.koto({ m: 51, vel: 0.5, dur: 4, seed: 4 }), 3.4);
  }, 6),
  // the forest is passed: the close of the theme on everything at once, and a last chord
  victory: () => shot((s) => {
    const end = P.themeBars(6, 8);
    P.line(s, 'sham', end, P.shamisenFierce, { from: 6, seed: 1 }); P.line(s, 'koto', end, kotoVoice, { from: 6, tr: -12, seed: 2 }); P.line(s, 'fue', end, fue, { from: 6, tr: 12, seed: 3 });
    P.taikoBar(s, 0, 'a', 3, {}); s.add('odaiko', I.odaiko({ vel: 1, dur: 2.6 }), at(1), 1.2); s.add('chu', I.chudaiko({ vel: 1 }), at(1));
    P.roll(s, 'koto', at(1), ['D3', 'A3', 'D4', 'A4', 'D5'], { gap: 0.04 }); s.add('bell', I.rin({ m: 74, dur: 7 }), at(1)); s.add('b808', I.bass808({ m: 38, dur: 2 }), at(1));
  }, 6),
};

/** The trailer: 22 bars that go from the still night through the easy drive into the full fight, and end on one blow. */
function trailer() {
  const s = new Song({ bars: 22, tail: 3.8 });
  s.group('main', { room: 0.84, damp: 0.3, wet: 0.85, comp: { thresh: -14, ratio: 2.5, attack: 0.012, release: 0.16, makeup: 1 } });
  s.bus('shaku', { gain: 0.9, pan: 0.1, rev: 0.6 }).bus('koto', { gain: 1.1, pan: -0.2, rev: 0.4 }).bus('sho', { gain: 1, rev: 0.7 }).bus('air', { gain: 1.1, rev: 0.2 }).bus('bell', { gain: 0.8, rev: 0.8 })
    .bus('e-kick', { gain: 0.9 }).bus('e-snare', { gain: 0.85, rev: 0.2 }).bus('e-hat', { gain: 0.6, pan: 0.2 }).bus('e-shime', { gain: 0.3, pan: -0.3, rev: 0.3 }).bus('bass', { gain: 0.62, duck: duck(0.4, 0.16) })
    .bus('pad', { gain: 0.45, rev: 0.4, duck: duck(0.5, 0.25) }).bus('sham', { gain: 1.5, rev: 0.32, duck: duck(0.2) })
    .bus('kick', { gain: 0.85 }).bus('b808', { gain: 0.5, duck: duck(0.3, 0.1) }).bus('clap', { gain: 1.2, rev: 0.25 }).bus('snare', { gain: 0.7, rev: 0.15 }).bus('hat', { gain: 0.6, pan: 0.2 })
    .bus('odaiko', { gain: 0.6, rev: 0.3 }).bus('chu', { gain: 0.5, pan: -0.3, rev: 0.3 }).bus('shime', { gain: 0.45, pan: 0.35, rev: 0.2 }).bus('ka', { gain: 0.5, rev: 0.3 })
    .bus('riff', { gain: 0.85, pan: -0.25, rev: 0.16, fx: grit(1.8), duck: duck(0.25, 0.1) }).bus('lead', { gain: 1.15, pan: 0.2, rev: 0.28, fx: grit(1.5) }).bus('fue', { gain: 0.75, rev: 0.45 }).bus('fx', { gain: 0.5, rev: 0.4 });
  // bars 0-3: the night. A bowl, the koto, the first phrase of the theme on the flute.
  s.add('air', D.fadeOut(D.fadeIn(I.air({ dur: 14 * BAR, seed: 3 }), 2), 6), 0); s.add('bell', I.rin({ m: 74, dur: 7 }), 0);
  P.cluster(s, 'sho', 0, ['A4', 'D5', 'Eb5', 'A5'], 4); P.roll(s, 'koto', 0, ['D3', 'D4'], { gap: 0.02 });
  P.ostinato(s, 'koto', 1, 'D', { vel: 0.6 }); P.ostinato(s, 'koto', 2, 'D', { vel: 0.7 }); P.ostinato(s, 'koto', 3, 'D', { vel: 0.8, turn: true });
  P.line(s, 'shaku', P.themeBars(0, 2), shaku(), { stretch: 2, jitter: 0.012, seed: 31 });
  s.add('bass', I.softBass({ m: 33, dur: S16 * 1.8, vel: 0.8 }), at(3, 12, SW)); s.add('bass', I.softBass({ m: 34, dur: S16 * 1.8, vel: 0.85 }), at(3, 14, SW));
  P.hits(s, 'e-snare', (p) => I.snare(Object.assign({ soft: true }, p)), 3, [[13, 0.3], [14, 0.45], [15, 0.6]], { swing: SW });
  // bars 4-11: the easy drive, the shamisen with the whole theme
  for (let b = 4; b < 12; b++) {
    const r = ROOTS[b - 4], w = b % 2 ? 'b' : 'a';
    P.padChord(s, 'pad', b, r, 1, { cut: 1100 }); P.dyad(s, 'koto', b, 6, r, { swing: SW }); P.dyad(s, 'koto', b, 12, r, { swing: SW, vel: 0.55 });
    P.easyBar(s, b, w, { swing: SW, seed: 3, pre: 'e-', last: b === 11 }); P.bassEasy(s, 'bass', b, r, ROOTS[(b - 3) % 8], { swing: SW });
    if (b >= 8) P.taikoBar(s, b, w, 1, { seed: 5, swing: SW, gain: 0.8 });
  }
  P.line(s, 'sham', THEME, P.shamisenEasy, { bar0: 4, swing: SW, late: 0.018, seed: 51 });
  // bars 12-13: the drums gather and the air is pulled out
  P.hits(s, 'odaiko', (p) => I.odaiko(p), 12, [[0, 0.9], [6, 0.6], [12, 0.75]], { seed: 2 });
  s.add('riff', I.shamisen({ m: 50, dur: 1.2, vel: 1, bend: (t) => 2 * Math.exp(-t / 0.25) * Math.min(1, t / 0.03) }), at(12, 0)); s.add('riff', I.shamisen({ m: 57, dur: 1, vel: 0.9, bend: P.slideIn(2, 0.08) }), at(12, 8));
  [0, 2, 4, 6, 8, 9, 10, 11, 12, 12.5, 13, 13.5].forEach((st, i, a) => s.add(i % 2 ? 'chu' : 'odaiko', (i % 2 ? I.chudaiko : I.odaiko)({ vel: 0.4 + 0.6 * i / a.length, seed: 60 + i }), at(13, Math.floor(st)) + (st % 1) * S16));
  for (let j = 0; j < 24; j++) s.add('lead', I.shamisen({ m: 62, dur: S16 / 2, vel: 0.35 + 0.6 * j / 24, up: j % 2 === 1, seed: 70 + j }), at(13, 0) + j * S16 / 2);
  s.add('fx', I.riser({ dur: BAR * 0.86, seed: 4 }), at(13, 0)); s.add('ka', I.ka({ vel: 1, f: 900, dur: 0.2 }), at(13, 14));
  // bars 14-21: the fight, whole
  for (let b = 14; b < 22; b++) {
    const r = ROOTS[b - 14], w = b % 2 ? 'b' : 'a';
    P.trapBar(s, b, w, { seed: 3 }); P.bass808(s, 'b808', b, r, w === 'a' ? [0, 6, 10] : [0, 3, 6, [11, 12], 14]);
    P.taikoBar(s, b, w, b < 18 ? 2 : 3, { seed: 5 }); P.riff(s, 'riff', b, b % 4 === 1 ? 'c' : w, { seed: 9 });
  }
  P.line(s, 'lead', THEME, P.shamisenFierce, { bar0: 14, seed: 81, jitter: 0.003 }); P.line(s, 'fue', P.themeBars(4, 8), fue, { bar0: 18, from: 4, tr: 12, seed: 82 });
  for (let j = 0; j < 12; j++) { const st = j < 8 ? 8 + j * 0.75 : 14 + (j - 8) * 0.5; s.add('snare', I.snare({ vel: 0.35 + 0.6 * j / 12, seed: 90 + j }), at(21, Math.floor(st)) + (st % 1) * S16); }
  s.add('fx', I.riser({ dur: BAR, seed: 6 }), at(21, 0));
  const end = at(22);
  s.add('odaiko', I.odaiko({ vel: 1, dur: 2.6 }), end, 1.2); s.add('chu', I.chudaiko({ vel: 1 }), end); s.add('kick', I.kick({}), end); s.key('kick', end); s.add('clap', I.clap({}), end);
  s.add('b808', I.bass808({ m: 38, dur: 1.8 }), end); [50, 57, 62].forEach((m, i) => s.add('lead', I.shamisen({ m, dur: 1.6, vel: 1, seed: 95 + i }), end + i * 0.012)); s.add('bell', I.rin({ m: 74, dur: 6, vel: 0.7 }), end);
  const out = s.render().main; D.fadeOut(out.l, 1.6); D.fadeOut(out.r, 1.6); // a clean end inside the minute
  return out;
}
// which layers of each loop are mixed together to set its loudness: the ordinary fight, without the overload
const TRACKS = {
  menu: { make: menu, bars: 16, lufs: -16 }, choice: { make: choice, bars: 8, lufs: -18 },
  glade: { make: glade, bars: 16, lufs: -16, stems: ['base', 'pulse', 'combat', 'overload'] }, strong: { make: strong, bars: 16, lufs: -16, stems: ['base', 'pulse', 'combat', 'overload'] },
  boss: { make: boss, bars: 16, lufs: -16, stems: ['base', 'pulse', 'combat', 'overload'] },
};
module.exports = { TRACKS, STINGERS, trailer };
