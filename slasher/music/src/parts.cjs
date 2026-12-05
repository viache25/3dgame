'use strict';
// The players: small functions that write one instrument's part into a song. The palette and the soundtrack are both assembled from these.
const D = require('./dsp.cjs'), I = require('./instruments.cjs');
const { BAR, S16, THEME, ROOTS, at, inScale } = require('./song.cjs');
const { nn, rng } = D;

const BASS = { D: 38, Bb: 34, A: 33, G: 31, Eb: 39 }; // where the bass sits under each root
// what the koto walks through over each root: low string, then the figure above it
const OST = {
  D: ['D3', 'A3', 'D4', 'Eb4', 'A3', 'D4', 'G4'], Bb: ['Bb2', 'Bb3', 'D4', 'Eb4', 'Bb3', 'D4', 'G4'], A: ['A2', 'A3', 'D4', 'Eb4', 'A3', 'D4', 'Bb4'],
  G: ['G2', 'G3', 'D4', 'Bb3', 'G3', 'D4', 'G4'], Eb: ['Eb3', 'G3', 'Bb3', 'Eb4', 'G3', 'Bb3', 'G4'],
};
const DYAD = { D: ['A4', 'D5'], Bb: ['Bb4', 'D5'], A: ['A4', 'Eb5'], G: ['G4', 'Bb4', 'D5'], Eb: ['G4', 'Bb4', 'Eb5'] };
const PADS = { D: ['D3', 'A3', 'D4'], Bb: ['Bb2', 'Bb3', 'D4'], A: ['A2', 'A3', 'D4'], G: ['G2', 'G3', 'Bb3'], Eb: ['Eb3', 'Bb3', 'G4'] };
const check = (m) => { if (!inScale(m)) throw new Error('a note outside the scale: ' + m); return nn(m); };

/**
 * Play a written line. notes: [bar, sixteenth, note, length, loudness]. `voice(note)` returns the sound of one note, where note is
 * { m, dur, vel, len, i, seed }; `stretch` 2 plays the line at half speed.
 */
function line(song, bus, notes, voice, o = {}) {
  const { bar0 = 0, tr = 0, gain = 1, swing = 0.5, late = 0, jitter = 0.005, seed = 1, stretch = 1, legato = 1, from = 0 } = o, r = rng(seed);
  notes.forEach((nt, i) => {
    const [b, s, name, len, vel = 1] = nt, abs = ((b - from) * 16 + s) * stretch, m = check(name) + tr;
    const t = at(bar0 + Math.floor(abs / 16), abs % 16, swing) + late + (r() * 2 - 1) * jitter;
    const v = voice({ m, dur: len * stretch * S16 * legato, vel: vel * (0.92 + r() * 0.16), len: len * stretch, i, seed: seed * 1000 + i });
    if (Array.isArray(v)) for (const [x, dt, g] of v) song.add(bus, x, t + dt, gain * (g == null ? 1 : g)); else song.add(bus, v, t, gain);
  });
}
const themeBars = (a, b) => THEME.filter((n) => n[0] >= a && n[0] < b);

/** Hits of one drum: steps are sixteenths in the bar, either numbers or [step, loudness]. */
function hits(song, bus, make, bar, steps, o = {}) {
  const { vel = 1, swing = 0.5, jitter = 0.003, seed = 1, key = null, gain = 1 } = o, r = rng(seed + bar * 131);
  for (const st of steps) {
    const [s, v] = Array.isArray(st) ? st : [st, 1], t = at(bar, s, swing) + (r() * 2 - 1) * jitter;
    song.add(bus, make({ vel: vel * v * (0.93 + r() * 0.14), seed: seed + bar * 37 + Math.round(s * 4) }), t, gain);
    if (key) song.key(key, t);
  }
}
// ---- shamisen
const slideIn = (semis, time) => (t) => -semis * Math.max(0, 1 - t / time);
/** How the shamisen sings a melody when it is in no hurry: slides into the long notes, lets them shake at the end. */
function shamisenEasy(n) {
  const long = n.len >= 4, bend = long ? (t) => slideIn(n.i % 3 === 0 ? 2 : 1, 0.07)(t) + (t > 0.3 ? 0.18 * Math.sin(D.TAU * 5.2 * t) * Math.min(1, (t - 0.3) * 3) : 0) : null;
  return I.shamisen({ m: n.m, dur: Math.min(n.dur, 1.3), vel: n.vel, bend, seed: n.seed });
}
/** How it plays the same melody in a fight: every long note is a tremolo of down and up strokes. */
function shamisenFierce(n) {
  if (n.len < 3) return I.shamisen({ m: n.m, dur: n.dur, vel: n.vel, seed: n.seed });
  const out = [], k = n.len * 2; // thirty-second notes
  for (let j = 0; j < k; j++) out.push([I.shamisen({ m: n.m, dur: S16 / 2, vel: n.vel * (j === 0 ? 1 : j % 2 ? 0.6 : 0.78), up: j % 2 === 1, seed: n.seed + j, bend: j === 0 ? slideIn(1, 0.04) : null }), j * S16 / 2, 1]);
  return out;
}
// the riff under a fight: the two open strings as a drone, the accents on top. '!' marks a hard downstroke.
const RIFF = {
  a: ['D3!', 'D3', 'A3', 'D3', 'D4!', 'D3', 'Eb4', 'D4', 'D3!', 'D3', 'A3', 'Bb3!', 'A3', 'G3', 'A3', 'D3'],
  b: ['D3!', 'D3', 'A3', 'D3', 'D4!', 'D3', 'Eb4', 'D4', 'G3!', 'A3', 'Bb3', 'A3', 'D4!', 'Eb4', 'D4', 'A3'],
  c: ['D3!', 'D3', 'D4', 'D3', 'A3!', 'D3', 'Bb3', 'A3', 'D3!', 'D3', 'G3', 'A3!', 'Bb3', 'A3', 'G3', 'Eb3'],
};
function riff(song, bus, bar, which, o = {}) {
  const { gain = 1, seed = 1, vel = 1, tr = 0, swing = 0.5 } = o, r = rng(seed + bar * 17);
  RIFF[which].forEach((s, i) => {
    const hard = s.endsWith('!'), m = check(hard ? s.slice(0, -1) : s) + tr, up = i % 2 === 1 && !hard;
    song.add(bus, I.shamisen({ m, dur: S16 * 0.95, vel: vel * (hard ? 1 : up ? 0.55 : 0.7) * (0.94 + r() * 0.12), up, seed: seed + bar * 100 + i }), at(bar, i, swing) + (r() * 2 - 1) * 0.003, gain);
  });
}
// ---- koto
/** The walking figure of the koto, 3+3+2+2+2+2+2 over a bar. */
function ostinato(song, bus, bar, root, o = {}) {
  const { gain = 1, seed = 1, vel = 1, turn = false, swing = 0.5 } = o, r = rng(seed + bar * 19), ns = OST[root], steps = [0, 3, 6, 8, 10, 12, 14];
  steps.forEach((s, i) => {
    const acc = s === 0 ? 1 : s === 6 || s === 12 ? 0.82 : 0.62;
    song.add(bus, I.koto({ m: check(ns[i]), dur: i === 0 ? 2.6 : 1.5, vel: vel * acc * (0.92 + r() * 0.16), seed: seed + bar * 100 + i }), at(bar, s, swing) + (r() * 2 - 1) * 0.006, gain, i === 0 ? -0.1 : -0.35 + i * 0.1);
  });
  if (turn) song.add(bus, I.koto({ m: check(ns[4]), dur: 1.2, vel: vel * 0.5, seed: seed + bar * 100 + 9 }), at(bar, 15, swing), gain);
}
/** Sararin: the pick drawn down across the strings. */
function gliss(song, bus, t, names, o = {}) {
  const { gain = 1, gap = S16 / 2, seed = 1, vel = 0.8 } = o;
  names.forEach((nm, i) => song.add(bus, I.koto({ m: check(nm), dur: 1.8, vel: vel * (1 - 0.45 * i / names.length), seed: seed + i }), t + i * gap * (1 + i * 0.02), gain, -0.5 + i / names.length));
}
/** A chord with the strings rolled one after another. */
function roll(song, bus, t, names, o = {}) {
  const { gain = 1, gap = 0.05, seed = 1, vel = 0.9, dur = 3.5 } = o;
  names.forEach((nm, i) => song.add(bus, I.koto({ m: check(nm), dur, vel: vel * (0.8 + 0.2 * i / names.length), seed: seed + i }), t + i * gap, gain, -0.4 + 0.8 * i / Math.max(1, names.length - 1)));
}
// ---- bass
/** The unhurried bass: the root, the root again with the second kick, the fifth, and a step toward the next bar. */
function bassEasy(song, bus, bar, root, next, o = {}) {
  const { gain = 1, swing = 0.5 } = o, m = BASS[root], fifth = { D: 45, Bb: 38, A: 38, G: 38, Eb: 43 }[root];
  let lead = m; if (next !== root) { lead = BASS[next] - 1; while (!inScale(lead)) lead--; if (lead < 31) lead += 12; }
  for (const [s, mm, len, v] of [[0, m, 5, 1], [7, m, 2.5, 0.8], [10, fifth, 3, 0.75], [14, lead, 1.8, 0.7]]) song.add(bus, I.softBass({ m: check(mm), dur: len * S16, vel: v }), at(bar, s, swing), gain);
}
/** The 808 under a fight: it lands with every kick and rings until the next one. steps: [sixteenth, glide in semitones]. */
function bass808(song, bus, bar, root, steps, o = {}) {
  const { gain = 1, growl = 2.6 } = o, m = BASS[root];
  steps.forEach((st, i) => {
    const [s, glide = 0] = Array.isArray(st) ? st : [st], next = i + 1 < steps.length ? (Array.isArray(steps[i + 1]) ? steps[i + 1][0] : steps[i + 1]) : 16;
    song.add(bus, I.bass808({ m, dur: (next - s) * S16 - 0.01, glide, growl, vel: i === 0 ? 1 : 0.88 }), at(bar, s), gain);
  });
}
// ---- drums
const KICK = { a: [0, 6, 10], b: [0, 3, 6, 11, 14] }, KICK_EASY = { a: [0, 7, 10], b: [0, 6, 10, 13] };
/** The trap kit: half-time, the clap on three, hats that stutter. */
function trapBar(song, bar, which, o = {}) {
  const { seed = 1, hatsOn = true, clapOn = true, pre = '' } = o, r = rng(seed + bar * 7);
  hits(song, pre + 'kick', (p) => I.kick(p), bar, KICK[which], { seed, key: 'kick' });
  if (clapOn) { hits(song, pre + 'clap', (p) => I.clap(p), bar, [8], { seed }); hits(song, pre + 'snare', (p) => I.snare(p), bar, which === 'b' ? [8, [15, 0.35]] : [8], { seed }); }
  if (!hatsOn) return;
  const hs = [];
  for (let s = 0; s < 16; s++) {
    if (which === 'a' && s >= 14) { for (let k = 0; k < 2; k++) hs.push([s + k * 0.5, 0.45 + 0.2 * (s - 14 + k * 0.5)]); continue; }
    if (which === 'b' && (s === 6 || s === 7)) { if (s === 6) for (let k = 0; k < 3; k++) hs.push([6 + k * 2 / 3, 0.5 + k * 0.15]); continue; }
    if (which === 'b' && s === 10) continue;
    hs.push([s, [0.8, 0.35, 0.55, 0.35][s % 4]]);
  }
  for (const [s, v] of hs) song.add(pre + 'hat', I.hat({ vel: v * (0.9 + r() * 0.2), seed: seed + bar * 50 + Math.round(s * 3), tone: 1 + (s % 4 === 0 ? 0 : 0.04) }), at(bar, Math.floor(s)) + (s % 1) * S16);
  if (which === 'b') song.add(pre + 'hat', I.hat({ open: true, vel: 0.7, seed: seed + bar }), at(bar, 10));
}
/** The easy kit: a round kick, a soft snare on two and four, swung hats. */
function easyBar(song, bar, which, o = {}) {
  const { seed = 1, swing = 0.58, last = false, pre = '', fill = false } = o;
  hits(song, pre + 'kick', (p) => I.kick(Object.assign({ soft: true, click: 0.25 }, p)), bar, last ? [0, 7] : KICK_EASY[which], { seed, swing, key: 'kick' });
  hits(song, pre + 'snare', (p) => I.snare(Object.assign({ soft: true }, p)), bar, last ? [4] : fill ? [4, 12, [13, 0.3], [14, 0.45], [15, 0.6]] : which === 'b' ? [4, 12, [15, 0.25]] : [4, 12], { seed, swing, jitter: 0.005 });
  const hs = []; for (let s = 0; s < (last ? 8 : 16); s += 2) hs.push([s, s % 4 === 2 ? 0.8 : 0.5]);
  if (which === 'b' && !last) hs.push([15, 0.35]);
  hits(song, pre + 'hat', (p) => I.hat(p), bar, hs, { seed, swing, jitter: 0.006 });
  if (!last) hits(song, pre + 'shime', (p) => I.shime(p), bar, which === 'a' ? [[10, 0.3], [11, 0.2]] : [[3, 0.22], [9, 0.3]], { seed, swing });
}
/** The taiko set in a fight. level 1: the big drum on the bar; 2: the middle drum answers; 3: the small drum runs under all of it. */
function taikoBar(song, bar, which, level, o = {}) {
  const { seed = 1, gain = 1, pre = '', swing = 0.5 } = o;
  hits(song, pre + 'odaiko', (p) => I.odaiko(p), bar, which === 'a' ? [[0, 1], [6, 0.6]] : [[0, 1], [11, 0.55]], { seed, gain, swing, key: 'taiko' });
  if (level >= 2) hits(song, pre + 'chu', (p) => I.chudaiko(p), bar, which === 'a' ? [[3, 0.6], [10, 0.7], [14, 0.6]] : [[3, 0.6], [6, 0.7], [12, 0.75], [14, 0.6], [15, 0.5]], { seed, gain, swing });
  if (level >= 3) hits(song, pre + 'shime', (p) => I.shime(p), bar, Array.from({ length: 16 }, (_, s) => [s, [0.75, 0.3, 0.45, 0.3][s % 4]]), { seed, gain, swing });
}
/** A pad chord held for a number of bars. */
function padChord(song, bus, bar, root, bars = 1, o = {}) {
  const { gain = 1, cut = 900, seed = 1, tr = 0 } = o;
  PADS[root].forEach((nm, i) => song.add(bus, I.pad({ m: check(nm) + tr, dur: bars * BAR - 0.3, cut, seed: seed + bar * 10 + i, attack: 0.5, release: 0.9 }), at(bar), gain, -0.5 + i * 0.5));
}
function cluster(song, bus, bar, names, bars, o = {}) {
  const { gain = 1, seed = 1 } = o;
  names.forEach((nm, i) => song.add(bus, I.sho({ m: check(nm), dur: bars * BAR - 0.6, seed: seed + bar * 10 + i }), at(bar), gain, -0.6 + 1.2 * i / Math.max(1, names.length - 1)));
}
function dyad(song, bus, bar, step, root, o = {}) {
  const { gain = 1, vel = 0.7, swing = 0.5, seed = 1 } = o;
  DYAD[root].forEach((nm, i) => song.add(bus, I.koto({ m: check(nm), dur: 1.1, vel: vel * (0.9 + i * 0.08), seed: seed + bar * 100 + step * 5 + i }), at(bar, step, swing) + i * 0.014, gain, -0.2 + i * 0.25));
}

/** A bed of noise that never ends: it is made a second longer than the loop and its end is faded under its own beginning. */
function bed(song, bus, make, gain = 1) {
  const x = make(song.L / D.SR + 1); D.fadeIn(x, 1); D.fadeOut(x, 1); song.add(bus, x, 0, gain);
}
module.exports = { bed, BASS, OST, DYAD, PADS, RIFF, KICK, KICK_EASY, check, line, themeBars, hits, slideIn, shamisenEasy, shamisenFierce, riff, ostinato, gliss, roll, bassEasy, bass808, trapBar, easyBar, taikoBar, padChord, cluster, dyad, ROOTS };
