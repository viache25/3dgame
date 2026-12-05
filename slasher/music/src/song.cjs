'use strict';
// The one tempo and the one key of the whole soundtrack, and the mixing desk every piece is put together on.
const D = require('./dsp.cjs');
const { SR, N, nn, stereo, place, mixInto } = D;

const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4, S16 = BEAT / 4; // a bar is exactly 2.5 s, 110250 samples
const BAR_N = Math.round(BAR * SR);
// D miyako-bushi: D Eb G A Bb. Every melody, bass line, drone and stinger uses these five notes and no others.
const SCALE = [2, 3, 7, 9, 10];
const inScale = (m) => SCALE.indexOf(((nn(m) % 12) + 12) % 12) >= 0;

// The leitmotif, eight bars. [bar, sixteenth, note, length in sixteenths, loudness]
const THEME = [
  [0, 0, 'A4', 6, 1], [0, 6, 'Bb4', 2, 0.7], [0, 8, 'A4', 4, 0.85], [0, 12, 'G4', 2, 0.75], [0, 14, 'Eb4', 2, 0.8],
  [1, 0, 'D4', 8, 0.95], [1, 10, 'D4', 2, 0.6], [1, 12, 'G4', 2, 0.75], [1, 14, 'A4', 2, 0.85],
  [2, 0, 'Bb4', 6, 1], [2, 6, 'D5', 2, 0.8], [2, 8, 'Eb5', 3, 1], [2, 11, 'D5', 3, 0.85], [2, 14, 'Bb4', 2, 0.75],
  [3, 0, 'A4', 12, 0.95],
  [4, 0, 'A4', 6, 1], [4, 6, 'Bb4', 2, 0.7], [4, 8, 'A4', 4, 0.85], [4, 12, 'G4', 2, 0.75], [4, 14, 'Eb4', 2, 0.8],
  [5, 0, 'D4', 6, 0.95], [5, 6, 'Eb4', 2, 0.7], [5, 8, 'G4', 4, 0.85], [5, 12, 'A4', 4, 0.9],
  [6, 0, 'D5', 4, 1], [6, 4, 'Bb4', 2, 0.8], [6, 6, 'A4', 2, 0.75], [6, 8, 'G4', 4, 0.85], [6, 12, 'A4', 2, 0.8], [6, 14, 'Eb4', 2, 0.85],
  [7, 0, 'D4', 14, 1],
];
// What the bass stands on under each bar of the theme.
const ROOTS = ['D', 'D', 'Bb', 'A', 'D', 'G', 'Eb', 'D'];

/**
 * A piece being put together. Voices are added to named buses; buses belong to groups (the stems); each group has its own room.
 * A looping piece is laid out twice in a row and the second lap is what is kept: by then every echo, every compressor and every tail
 * of the first lap is sounding exactly as it will on the next one, so the end runs into the start with nothing to hear.
 */
class Song {
  constructor({ bars, loop = false, tail = 5 }) {
    this.bars = bars; this.loop = loop; this.L = bars * BAR_N; this.n = (loop ? 2 : 1) * this.L + N(tail);
    this.buses = {}; this.groups = {}; this.keys = {};
  }
  group(name, o = {}) { this.groups[name] = Object.assign({ room: 0.84, damp: 0.35, pre: 0.02, wet: 1, comp: null, fx: null }, o); return this; }
  /** gain, pan, rev (how much goes to the room), group, fx(st) -> st, duck: { key, depth, release } */
  bus(name, o = {}) { this.buses[name] = Object.assign({ gain: 1, pan: 0, rev: 0, group: 'main', fx: null, duck: null, st: stereo(this.n) }, o); if (!this.groups[this.buses[name].group]) this.group(this.buses[name].group); return this; }
  /** Put a voice on a bus at a time in seconds. In a loop it lands on both laps. */
  add(bus, mono, t, g = 1, pan = null) {
    const b = this.buses[bus]; if (!b) throw new Error('no bus ' + bus);
    const at = t * SR;
    place(b.st, mono, at, g, pan == null ? b.pan : pan);
    if (this.loop) { place(b.st, mono, at + this.L, g, pan == null ? b.pan : pan); if (at < 0) place(b.st, mono, at + 2 * this.L, g, pan == null ? b.pan : pan); }
  }
  /** Mark a moment that other buses duck under (a kick, a big drum). */
  key(name, t) { const k = this.keys[name] || (this.keys[name] = []); k.push(t * SR); if (this.loop) { k.push(t * SR + this.L); k.push(t * SR + 2 * this.L); } }
  /** Mix down. Returns { group name: stereo }: one lap for a loop, the whole piece with its tail otherwise. */
  render() {
    const out = {};
    for (const gname of Object.keys(this.groups)) {
      const g = this.groups[gname], sum = stereo(this.n), send = stereo(this.n); let any = false;
      for (const b of Object.values(this.buses)) {
        if (b.group !== gname) continue;
        let st = b.st;
        if (b.fx) st = b.fx(st);
        if (b.duck) D.applyCurve(st, D.duckCurve(this.n, this.keys[b.duck.key] || [], b.duck.depth, b.duck.release));
        mixInto(sum, st, b.gain); if (b.rev) { mixInto(send, st, b.gain * b.rev); any = true; }
      }
      if (any) mixInto(sum, D.reverb(send, g), g.wet);
      if (g.comp) D.compress(sum, g.comp);
      let res = g.fx ? g.fx(sum) : sum;
      out[gname] = this.loop ? D.stSlice(res, this.L, 2 * this.L) : res;
    }
    return out;
  }
}
/** Seconds from the start of the piece to a sixteenth of a bar. `swing` pushes every second sixteenth late (0.5 = straight). */
const at = (bar, step = 0, swing = 0.5) => bar * BAR + (Math.floor(step / 2) * 2 + (step % 2 ? swing * 2 : 0) + (step % 1)) * S16;

module.exports = { BPM, BEAT, BAR, S16, BAR_N, SCALE, inScale, THEME, ROOTS, Song, at };
