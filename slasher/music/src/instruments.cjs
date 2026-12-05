'use strict';
// The instruments. Each function returns one note (or one hit) as a mono Float32Array; nothing here is a recording.
const { SR, TAU, N, rng, hz, db, clamp, white, lp, hp, bp, peak, gain, drive, norm, fadeOut, fadeIn } = require('./dsp.cjs');

/**
 * A plucked string by Karplus–Strong: a burst of noise goes round a delay line as long as one period, losing a little treble on every lap.
 *   f       pitch in Hz;  bend(t) -> semitones added over time (oshide, suri, vibrato)
 *   t60     how long the note rings, seconds;  soft 0..0.5: how much treble each lap loses
 *   pos     where along the string it is plucked (0..0.5): near the bridge is thin and bright
 *   bright  how sharp the pick is, 0..1
 *   buzz    sawari: the string grazes the neck on every swing, which keeps putting treble back (0 = off)
 */
function string(o) {
  const { f, dur, t60 = 2, soft = 0.25, pos = 0.2, bright = 0.7, buzz = 0, bend = null, seed = 1, sharp = 0 } = o;
  const n = N(dur), out = new Float32Array(n), r = rng(seed), size = 1 << Math.ceil(Math.log2(SR / (f * 0.7) + 8)), mask = size - 1, buf = new Float32Array(size);
  const per = SR / f, P = Math.round(per), exc = new Float32Array(P * 2);
  { // the pluck: one period of noise, dulled by the softness of the pick and combed by where on the string it lands
    const raw = new Float32Array(P); let s = 0; const k = 0.08 + 0.9 * bright * bright;
    for (let i = 0; i < P; i++) { s += ((r() * 2 - 1) - s) * k; raw[i] = s; }
    const d = Math.max(1, Math.round(P * pos));
    for (let i = 0; i < P * 2; i++) exc[i] = (i < P ? raw[i] : 0) - (i >= d && i - d < P ? raw[i - d] : 0);
    let m = 0; for (let i = 0; i < exc.length; i++) m = Math.max(m, Math.abs(exc[i])); for (let i = 0; i < exc.length; i++) exc[i] /= m || 1;
  }
  const lapLoss = Math.pow(10, -3 / (f * t60)), thr = 0.3;
  let w = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let semis = sharp ? sharp * Math.exp(-t / 0.05) : 0; // a hard pluck stretches the string: it starts a little sharp
    if (bend) semis += bend(t);
    const D = (semis ? per * Math.pow(2, -semis / 12) : per) - soft, rp = w - D, i0 = Math.floor(rp), fr = rp - i0;
    const x = buf[i0 & mask] * (1 - fr) + buf[(i0 + 1) & mask] * fr;
    let y = (x * (1 - soft) + prev * soft) * lapLoss; prev = x;
    if (buzz && y > thr) y = thr + (y - thr) * (1 - buzz); // the neck is only on one side
    buf[w & mask] = y + (i < exc.length ? exc[i] : 0); w++;
    out[i] = y;
  }
  return out;
}
const expDecay = (n, tau, fn) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = fn(i) * Math.exp(-i / (tau * SR)); return o; };
function addInto(dst, src, at = 0, g = 1) { const k = Math.min(src.length, dst.length - at); for (let i = 0; i < k; i++) dst[at + i] += src[i] * g; return dst; }

/**
 * Shamisen: three thin strings over a skin. Short and nasal, with the buzz of sawari, and under every downstroke the slap of the bachi on the skin.
 *   up      sukui, the upstroke: softer, no slap;  hajiki: a left-hand pluck, softer still
 */
function shamisen(o) {
  const { m, dur = 0.5, vel = 1, bend = null, up = false, hajiki = false, seed = 1 } = o;
  const f = hz(m), soft = up || hajiki, n = N(Math.max(dur, 0.12) + 0.25);
  let s = string({ f, dur: n / SR, t60: clamp(1.5 - (m - 50) * 0.022, 0.5, 1.5), soft: 0.1, pos: 0.11, bright: clamp(0.55 + vel * 0.4 - (soft ? 0.22 : 0), 0.2, 1), buzz: 0.42, bend, seed, sharp: soft ? 0.05 : 0.18 * vel });
  // damp the note at its end, as the next stroke or the hand would
  const rel = N(0.06), stop = N(Math.max(dur, 0.12));
  for (let i = stop; i < n; i++) s[i] *= Math.exp(-(i - stop) / rel);
  if (!soft) { // the bachi goes through the string and lands on the skin
    const r = rng(seed + 77), k = N(0.07);
    const slap = bp(expDecay(k, 0.012, () => r() * 2 - 1), 900, 1.1), click = hp(expDecay(N(0.01), 0.0018, () => r() * 2 - 1), 2800);
    const skin = expDecay(k, 0.022, (i) => Math.sin(TAU * (215 - 40 * i / k) * i / SR));
    addInto(s, slap, 0, 0.75 * vel); addInto(s, click, 0, 0.5 * vel); addInto(s, skin, 0, 0.42 * vel);
  }
  s = peak(peak(peak(hp(s, 150), 520, 2.2, 5), 1250, 2.4, 6), 2900, 2.5, 4); // the body: skin and a small box
  drive(s, 1.4);
  return fadeOut(gain(s, 0.5 * (0.35 + 0.65 * vel) * (soft ? 0.7 : 1)), 0.01);
}
/** Koto: thirteen long strings over a paulownia box. Round, long, a bright pick; a hard pluck starts a shade sharp. */
function koto(o) {
  const { m, dur = 2.5, vel = 1, bend = null, seed = 1 } = o;
  const f = hz(m), n = N(dur);
  let s = string({ f, dur, t60: clamp(4.2 - (m - 50) * 0.06, 1.4, 4.5), soft: 0.2, pos: 0.13, bright: clamp(0.42 + vel * 0.4, 0.2, 0.95), bend, seed, sharp: 0.12 * vel });
  const r = rng(seed + 5), tick = hp(expDecay(N(0.008), 0.0015, () => r() * 2 - 1), 3500); // the ivory pick
  addInto(s, tick, 0, 0.22 * vel);
  s = lp(peak(peak(hp(s, 70), 230, 1.4, 3.5), 760, 1.6, 2), 7500); // the long hollow box
  return fadeOut(gain(s, 0.55 * (0.3 + 0.7 * vel)), Math.min(0.25, dur * 0.2));
}
/** A state-variable band-pass whose centre can move every sample; used for the breath that follows a flute's pitch. */
function movingBand(x, fOf, q) {
  const n = x.length, y = new Float32Array(n), k = 1 / q; let ic1 = 0, ic2 = 0;
  for (let i = 0; i < n; i++) {
    const g = Math.tan(Math.PI * clamp(fOf(i), 20, SR * 0.45) / SR), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; y[i] = v1 * k;
  }
  return y;
}
/**
 * An end-blown or side-blown bamboo flute: a tone and the breath around it.
 *   scoop   semitones below the note it starts from (meri to kari);  fall: how far it sags at the end
 *   vib     depth of the vibrato in semitones; it comes in late and widens, as a player's yuri does
 *   air     how much breath is heard;  chiff: the burst of air at the start (muraiki when large)
 */
function flute(o) {
  const { m, dur, vel = 1, scoop = 0.5, fall = 0.25, vib = 0.22, vibRate = 5, air = 0.3, chiff = 0.5, harm = [1, 0.5, 0.28, 0.13, 0.07, 0.03], attack = 0.07, release = 0.14, bend = null, seed = 1, dark = 5200 } = o;
  const n = N(dur + release), f0 = hz(m), r = rng(seed), out = new Float32Array(n), fq = new Float32Array(n), env = new Float32Array(n);
  let wander = 0, ph = 0, vph = r();
  const hold = N(dur), ph2 = harm.map(() => r() * TAU);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    wander += ((r() * 2 - 1) * 0.12 - wander) * 0.0006;
    const vd = vib * clamp((t - 0.22) / 0.5, 0, 1) * (0.8 + 0.2 * Math.sin(t * 1.3));
    vph += (vibRate * (0.92 + 0.16 * clamp(t / 1.5, 0, 1))) / SR;
    let semis = -scoop * Math.exp(-t / 0.055) + vd * Math.sin(TAU * vph) + wander;
    if (i > hold - N(0.1)) semis -= fall * clamp((i - (hold - N(0.1))) / N(0.1 + release), 0, 1);
    if (bend) semis += bend(t);
    fq[i] = f0 * Math.pow(2, semis / 12);
    const a = i < hold ? 1 - Math.exp(-t / (attack * 0.4)) : Math.exp(-(i - hold) / (release * SR * 0.3));
    env[i] = a * (0.86 + 0.14 * Math.min(1, t / 0.4)) * (1 + 0.1 * vd / (vib || 1) * Math.sin(TAU * vph + 1));
  }
  for (let i = 0; i < n; i++) {
    ph += fq[i] / SR; let s = 0; const e = env[i];
    for (let h = 0; h < harm.length; h++) if (fq[i] * (h + 1) < SR * 0.45) s += harm[h] * Math.pow(e, h * 0.6) * Math.sin(TAU * ph * (h + 1) + ph2[h] * 0.2);
    out[i] = s * e;
  }
  // the breath: noise that rings at the pitch and its octave, a wide hiss above, and a burst at the very start
  const noise = white(n, seed + 31);
  const b1 = movingBand(noise, (i) => fq[i], 14), b2 = movingBand(noise, (i) => fq[i] * 2, 10), b3 = movingBand(noise, (i) => fq[i] * 3, 8), hiss = bp(noise, 3600, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / SR, e = env[i], puff = chiff * Math.exp(-t / 0.045);
    out[i] += (b1[i] * 2.2 + b2[i] * 1.5 + b3[i] * 0.9) * e * (air + puff * 1.6) + hiss[i] * e * (air * 0.16 + puff * 0.5);
  }
  return gain(lp(hp(out, 180), dark), 0.3 * (0.4 + 0.6 * vel));
}
const shakuhachi = (o) => flute(Object.assign({ air: 0.34, chiff: 0.6, scoop: 0.6, vib: 0.24, vibRate: 4.7, dark: 4800 }, o));
/** Shinobue, the festival flute: an octave up, cleaner, quicker vibrato. */
const shinobue = (o) => flute(Object.assign({ air: 0.12, chiff: 0.3, scoop: 0.3, fall: 0.15, vib: 0.16, vibRate: 5.8, harm: [1, 0.34, 0.2, 0.07, 0.03], attack: 0.04, release: 0.09, dark: 8500 }, o));

/** A struck skin: the modes of a round membrane, pulled sharp by the blow and settling, with the stick on top. */
function membrane(o) {
  const { f, dur, vel = 1, pull = 0.16, ring = 1, stick = 2000, stickAmt = 0.5, seed = 1, sat = 1.5 } = o;
  const n = N(dur), out = new Float32Array(n), r = rng(seed);
  const modes = [[1, 1, 0.9], [1.59, 0.5, 0.5], [2.14, 0.3, 0.36], [2.3, 0.2, 0.3], [2.65, 0.14, 0.22], [2.92, 0.11, 0.2], [3.16, 0.08, 0.15], [3.5, 0.06, 0.12]];
  for (const [ratio, amp, dec] of modes) {
    let ph = r() * 0.2; const tau = dec * ring * dur * 0.42 * SR, a = amp * (ratio > 1 ? 0.5 + 0.5 * vel : 1);
    for (let i = 0; i < n; i++) { ph += f * ratio * (1 + pull * vel * Math.exp(-i / (0.03 * SR))) / SR; out[i] += a * Math.sin(TAU * ph) * Math.exp(-i / tau); }
  }
  const hit = bp(expDecay(N(0.05), 0.009, () => r() * 2 - 1), stick, 0.9), thump = lp(expDecay(N(0.09), 0.03, () => r() * 2 - 1), 260);
  addInto(out, hit, 0, stickAmt * vel * 1.6); addInto(out, thump, 0, 0.9 * vel);
  drive(gain(out, 0.6), sat);
  return fadeOut(gain(fadeIn(out, 0.0006), 0.8 * (0.25 + 0.75 * vel)), 0.03);
}
/** The big drum: "don". */
const odaiko = (o = {}) => membrane(Object.assign({ f: 62, dur: 1.9, pull: 0.14, stick: 1500, stickAmt: 0.42, sat: 1.8 }, o));
/** The middle drum of the set. */
const chudaiko = (o = {}) => membrane(Object.assign({ f: 108, dur: 0.9, pull: 0.2, stick: 2100, stickAmt: 0.5 }, o));
/** Shime-daiko: small, roped tight, high and dry: "ten", "teke". */
const shime = (o = {}) => membrane(Object.assign({ f: 395, dur: 0.22, pull: 0.07, ring: 0.8, stick: 3800, stickAmt: 0.6, sat: 1.2 }, o));
/** "Ka": the stick on the wooden rim. Hyoshigi, the clappers of the theatre, are the same thing lower and louder. */
function ka(o = {}) {
  const { vel = 1, f = 1150, dur = 0.12, seed = 1 } = o, n = N(dur), out = new Float32Array(n), r = rng(seed);
  for (const [ratio, amp, dec] of [[1, 1, 0.018], [1.62, 0.7, 0.012], [2.45, 0.5, 0.009], [3.3, 0.3, 0.006]]) for (let i = 0; i < n; i++) out[i] += amp * Math.sin(TAU * f * ratio * i / SR) * Math.exp(-i / (dec * SR));
  addInto(out, hp(expDecay(N(0.006), 0.001, () => r() * 2 - 1), 2500), 0, 0.8);
  return fadeOut(gain(out, 0.3 * vel), 0.01);
}
/** A struck bowl (rin) or a small bell: a few partials that are not quite harmonic, beating slowly as they die. */
function rin(o) {
  const { m, dur = 5, vel = 1, seed = 1 } = o, f = hz(m), n = N(dur), out = new Float32Array(n), r = rng(seed);
  for (const [ratio, amp, dec] of [[1, 1, 1], [2.71, 0.55, 0.6], [5.15, 0.3, 0.34], [8.2, 0.16, 0.2], [11.7, 0.07, 0.12]]) {
    if (f * ratio > SR * 0.45) continue;
    const tau = dec * dur * 0.3 * SR, beat = 0.4 + r() * 0.9, p0 = r() * TAU;
    for (let i = 0; i < n; i++) out[i] += amp * Math.sin(TAU * f * ratio * i / SR + p0) * (0.75 + 0.25 * Math.cos(TAU * beat * i / SR)) * Math.exp(-i / tau);
  }
  return fadeOut(gain(fadeIn(out, 0.002), 0.2 * vel), 0.2);
}

// ---- the modern half
function kick(o = {}) {
  const { vel = 1, f = 47, sweep = 120, dur = 0.42, click = 0.5, soft = false, seed = 1 } = o, n = N(dur), out = new Float32Array(n), r = rng(seed); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += (f + sweep * Math.exp(-t / 0.028)) / SR; out[i] = Math.sin(TAU * ph) * Math.exp(-t / (dur * 0.32)); }
  addInto(out, hp(expDecay(N(0.008), 0.0015, () => r() * 2 - 1), 1500), 0, click);
  drive(out, soft ? 1.2 : 2.2);
  return fadeOut(gain(soft ? lp(out, 2600) : out, 0.85 * vel), 0.02);
}
function snare(o = {}) {
  const { vel = 1, soft = false, seed = 1, dur = 0.26 } = o, n = N(dur), r = rng(seed), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; out[i] = (Math.sin(TAU * (188 + 60 * Math.exp(-t / 0.01)) * t) * 0.7 + Math.sin(TAU * 331 * t) * 0.35) * Math.exp(-t / 0.055); }
  const nz = expDecay(n, soft ? 0.05 : 0.075, () => r() * 2 - 1);
  addInto(out, soft ? lp(bp(nz, 2400, 0.7), 5200) : hp(bp(nz, 3600, 0.5), 1400), 0, soft ? 0.9 : 1.3);
  drive(out, soft ? 1.1 : 1.8);
  return fadeOut(gain(out, 0.6 * vel), 0.02);
}
function clap(o = {}) {
  const { vel = 1, seed = 1 } = o, n = N(0.3), r = rng(seed), out = new Float32Array(n);
  for (const [at, a, tau] of [[0, 0.7, 0.006], [0.011, 0.8, 0.006], [0.021, 0.9, 0.007], [0.031, 1, 0.07]]) addInto(out, expDecay(n - N(at), tau, () => r() * 2 - 1), N(at), a);
  return fadeOut(gain(hp(bp(out, 1500, 0.9), 700), 0.6 * vel), 0.02);
}
function hat(o = {}) {
  const { vel = 1, open = false, seed = 1, tone = 1 } = o, n = N(open ? 0.32 : 0.06), r = rng(seed), out = new Float32Array(n), tau = (open ? 0.09 : 0.014) * SR;
  const fs = [263, 400, 421, 474, 587, 845].map((x) => x * 1.9 * tone);
  for (let i = 0; i < n; i++) { let s = 0; for (const f of fs) s += ((f * i / SR) % 1) < 0.5 ? 1 : -1; out[i] = (s / 6 * 0.6 + (r() * 2 - 1) * 0.8) * Math.exp(-i / tau); }
  return fadeOut(gain(hp(out, 7200), 0.45 * vel), 0.005);
}
/** The 808: a sine that starts with a knock, rings a long time and is pushed into a growl. `glide` semitones are slid away over `glideT`. */
function bass808(o) {
  const { m, dur = 0.8, vel = 1, glide = 0, glideT = 0.09, growl = 2.6 } = o, f = hz(m), n = N(dur + 0.05), out = new Float32Array(n); let ph = 0;
  const hold = N(dur);
  for (let i = 0; i < n; i++) {
    const t = i / SR; ph += f * Math.pow(2, (glide * Math.exp(-t / (glideT * 0.5))) / 12) * (1 + 1.6 * Math.exp(-t / 0.012)) / SR;
    const a = Math.min(1, t / 0.003) * Math.exp(-t / 1.1) * (i > hold ? Math.exp(-(i - hold) / (0.012 * SR)) : 1);
    out[i] = Math.sin(TAU * ph) * a;
  }
  drive(out, growl);
  return gain(lp(out, 3200), 0.75 * vel);
}
/** A soft round bass for the unhurried side: a sine with a little of its octave, played with a finger. */
function softBass(o) {
  const { m, dur = 0.4, vel = 1 } = o, f = hz(m), n = N(dur + 0.09), out = new Float32Array(n), hold = N(dur);
  for (let i = 0; i < n; i++) {
    const t = i / SR, a = Math.min(1, t / 0.006) * (0.55 + 0.45 * Math.exp(-t / 0.25)) * (i > hold ? Math.exp(-(i - hold) / (0.02 * SR)) : 1);
    out[i] = (Math.sin(TAU * f * t) + 0.32 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / 0.18) + 0.12 * Math.sin(TAU * 3 * f * t) * Math.exp(-t / 0.09)) * a;
  }
  drive(out, 1.5);
  return gain(lp(out, 900), 0.6 * vel);
}
/** A pad: a few saws a hair apart behind a filter that opens and closes slowly. Long attack, long release. */
function pad(o) {
  const { m, dur, vel = 1, cut = 900, seed = 1, attack = 0.8, release = 1.2, move = 0.4 } = o, f = hz(m), n = N(dur + release), out = new Float32Array(n), r = rng(seed), hold = N(dur);
  for (const det of [-0.09, 0.02, 0.1]) {
    let ph = r(); const ff = f * Math.pow(2, det / 12) / SR;
    for (let i = 0; i < n; i++) { ph += ff; if (ph >= 1) ph -= 1; out[i] += 2 * ph - 1; }
  }
  const p0 = r() * TAU, y = lp(out, (t) => cut * (1 + move * Math.sin(TAU * 0.11 * t + p0)), 0.9);
  for (let i = 0; i < n; i++) y[i] *= Math.min(1, i / (attack * SR)) * (i > hold ? Math.max(0, 1 - (i - hold) / (release * SR)) : 1);
  return gain(y, 0.12 * vel);
}
/** Shō, the mouth organ of court music: a cluster of thin reeds breathing in and out. Here one reed; chords are stacked by the caller. */
function sho(o) {
  const { m, dur, vel = 1, seed = 1 } = o, f = hz(m), attack = 1.2, release = 1.5, n = N(dur + release), out = new Float32Array(n), r = rng(seed), hold = N(dur), p = r() * TAU, rate = 0.13 + r() * 0.1;
  for (let i = 0; i < n; i++) {
    const t = i / SR, breath = 0.72 + 0.28 * Math.sin(TAU * rate * t + p), a = Math.min(1, t / attack) * (i > hold ? Math.max(0, 1 - (i - hold) / (release * SR)) : 1);
    let s = 0; for (let h = 1; h <= 7; h++) s += Math.sin(TAU * f * h * t + h) / Math.pow(h, 1.1) * (h % 2 ? 1 : 0.55);
    out[i] = s * a * breath;
  }
  return gain(lp(out, 5200), 0.05 * vel);
}
/** Air: wind in the cedars, or the hiss of a worn record. A band of noise whose level and colour drift. */
function air(o) {
  const { dur, seed = 1, f = 520, q = 0.7, rate = 0.11 } = o, n = N(dur), x = white(n, seed), p = rng(seed + 1)() * TAU;
  const y = bp(x, (t) => f * (1 + 0.45 * Math.sin(TAU * rate * t + p)), q);
  for (let i = 0; i < n; i++) y[i] *= 0.6 + 0.4 * Math.sin(TAU * rate * 0.7 * i / SR + p * 2);
  return gain(y, 0.1);
}
/** The crackle of an old record: sparse ticks of different size. */
function crackle(o) {
  const { dur, seed = 1, density = 9 } = o, n = N(dur), out = new Float32Array(n), r = rng(seed);
  for (let i = 0; i < n; i++) if (r() < density / SR) { const a = Math.pow(r(), 3); out[i] = (r() < 0.5 ? -1 : 1) * a; }
  return gain(lp(hp(out, 900), 6500), 0.5);
}
/** A swell of noise that rises to a point: the breath before a blow. */
function riser(o) {
  const { dur, seed = 1 } = o, n = N(dur), x = white(n, seed), y = bp(x, (t) => 300 * Math.pow(22, t / dur), 1.6);
  for (let i = 0; i < n; i++) { const k = i / n; y[i] *= k * k * k; }
  return fadeOut(gain(y, 0.5), 0.01);
}

module.exports = { string, shamisen, koto, flute, shakuhachi, shinobue, membrane, odaiko, chudaiko, shime, ka, rin, kick, snare, clap, hat, bass808, softBass, pad, sho, air, crackle, riser };
