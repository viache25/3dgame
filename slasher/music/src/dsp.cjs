'use strict';
// The offline sound kit of the soundtrack: everything is computed sample by sample into Float32Array at 44.1 kHz. No recordings, no libraries.
const fs = require('fs'), cp = require('child_process');
const SR = 44100, TAU = Math.PI * 2;
const N = (sec) => Math.max(1, Math.round(sec * SR));
/** A seeded random source, so that every render of the soundtrack gives the same bytes. */
function rng(seed) {
  let a = (Math.imul(seed | 0, 0x9e3779b1) + 0x7f4a7c15) | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const db = (d) => Math.pow(10, d / 20);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'Eb4' -> 63. Numbers pass through. */
function nn(s) {
  if (typeof s === 'number') return s;
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(s);
  if (!m) throw new Error('not a note: ' + s);
  return SEMI[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + (Number(m[3]) + 1) * 12;
}
function white(n, seed) { const r = rng(seed), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; }

/** RBJ biquad. `f` may be a number or a function of time in seconds. */
function biquad(x, type, f, q = 0.707, gainDb = 0) {
  const n = x.length, y = new Float32Array(n), vary = typeof f === 'function';
  let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
  const set = (t) => {
    const ff = clamp(vary ? f(t) : f, 15, SR * 0.45), w = (TAU * ff) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Math.max(0.1, q)), A = Math.pow(10, gainDb / 40);
    let B0, B1, B2, A0, A1, A2;
    if (type === 'lowpass') { B0 = (1 - c) / 2; B1 = 1 - c; B2 = B0; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else if (type === 'highpass') { B0 = (1 + c) / 2; B1 = -(1 + c); B2 = B0; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else if (type === 'bandpass') { B0 = al; B1 = 0; B2 = -al; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else if (type === 'peak') { B0 = 1 + al * A; B1 = -2 * c; B2 = 1 - al * A; A0 = 1 + al / A; A1 = -2 * c; A2 = 1 - al / A; }
    else if (type === 'lowshelf') { const k = 2 * Math.sqrt(A) * al; B0 = A * (A + 1 - (A - 1) * c + k); B1 = 2 * A * (A - 1 - (A + 1) * c); B2 = A * (A + 1 - (A - 1) * c - k); A0 = A + 1 + (A - 1) * c + k; A1 = -2 * (A - 1 + (A + 1) * c); A2 = A + 1 + (A - 1) * c - k; }
    else if (type === 'highshelf') { const k = 2 * Math.sqrt(A) * al; B0 = A * (A + 1 + (A - 1) * c + k); B1 = -2 * A * (A - 1 + (A + 1) * c); B2 = A * (A + 1 + (A - 1) * c - k); A0 = A + 1 - (A - 1) * c + k; A1 = 2 * (A - 1 - (A + 1) * c); A2 = A + 1 - (A - 1) * c - k; }
    else throw new Error('filter type ' + type);
    b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = A1 / A0; a2 = A2 / A0;
  };
  set(0);
  for (let i = 0; i < n; i++) {
    if (vary && (i & 31) === 0) set(i / SR);
    const v = x[i], o = b0 * v + z1;
    z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; y[i] = o;
  }
  return y;
}
const lp = (x, f, q) => biquad(x, 'lowpass', f, q), hp = (x, f, q) => biquad(x, 'highpass', f, q), bp = (x, f, q) => biquad(x, 'bandpass', f, q);
const peak = (x, f, q, g) => biquad(x, 'peak', f, q, g);
function gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
function drive(x, k) { const c = 1 / Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * c; return x; }
function peakOf(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
function norm(x, to = 1) { const p = peakOf(x); if (p > 0) gain(x, to / p); return x; }
/** Fade the last `sec` seconds to nothing, so a voice never ends on a step. */
function fadeOut(x, sec) { const k = Math.min(x.length, N(sec)); for (let i = 0; i < k; i++) x[x.length - 1 - i] *= i / k; return x; }
function fadeIn(x, sec) { const k = Math.min(x.length, N(sec)); for (let i = 0; i < k; i++) x[i] *= i / k; return x; }

// ---- stereo
const stereo = (n) => ({ l: new Float32Array(n), r: new Float32Array(n) });
/** Add a mono voice into a stereo buffer at a sample position, with equal-power panning (-1 left, 1 right). */
function place(st, mono, at, g = 1, pan = 0) {
  at = Math.round(at);
  const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * g * Math.SQRT2, gr = Math.sin(a) * g * Math.SQRT2;
  const from = Math.max(0, -at), to = Math.min(mono.length, st.l.length - at);
  for (let i = from; i < to; i++) { st.l[at + i] += mono[i] * gl; st.r[at + i] += mono[i] * gr; }
}
function mixInto(dst, src, g = 1) { const n = Math.min(dst.l.length, src.l.length); for (let i = 0; i < n; i++) { dst.l[i] += src.l[i] * g; dst.r[i] += src.r[i] * g; } return dst; }
const both = (st, fn) => ({ l: fn(st.l, 0), r: fn(st.r, 1) });
const stGain = (st, g) => { gain(st.l, g); gain(st.r, g); return st; };
const stPeak = (st) => Math.max(peakOf(st.l), peakOf(st.r));
const stSlice = (st, a, b) => ({ l: st.l.slice(a, b), r: st.r.slice(a, b) });

/** A room: eight damped combs and four all-passes a side (the Freeverb layout), fed through a pre-delay and a band limit. Returns the wet sound only. */
function reverb(st, o = {}) {
  const { room = 0.86, damp = 0.3, pre = 0.02, lowcut = 220, highcut = 8500, spread = 23 } = o;
  const n = st.l.length, d = N(pre);
  let inp = new Float32Array(n);
  for (let i = d; i < n; i++) inp[i] = (st.l[i - d] + st.r[i - d]) * 0.015;
  inp = lp(hp(inp, lowcut), highcut);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], alls = [556, 441, 341, 225];
  const side = (off) => {
    let out = new Float32Array(n);
    for (const c of combs) {
      const len = c + off, buf = new Float32Array(len); let p = 0, store = 0;
      for (let i = 0; i < n; i++) { const y = buf[p]; store = y * (1 - damp) + store * damp; buf[p] = inp[i] + store * room; out[i] += y; if (++p === len) p = 0; }
    }
    for (const a of alls) {
      const len = a + off, buf = new Float32Array(len); let p = 0;
      for (let i = 0; i < n; i++) { const b = buf[p], v = out[i]; out[i] = b - v; buf[p] = v + b * 0.5; if (++p === len) p = 0; }
    }
    return out;
  };
  return { l: side(0), r: side(spread) };
}
/** An echo that bounces between the sides; returns the wet sound only. */
function echo(st, time, fb = 0.35, tone = 3500) {
  const n = st.l.length, d = N(time), out = stereo(n);
  let fl = 0, fr = 0; const k = 1 - Math.exp(-TAU * tone / SR);
  for (let i = d; i < n; i++) {
    const inL = (st.l[i - d] + st.r[i - d]) * 0.5 + out.r[i - d] * fb, inR = out.l[i - d] * fb;
    fl += (inL - fl) * k; fr += (inR - fr) * k; out.l[i] = fl; out.r[i] = fr;
  }
  return out;
}
/** A compressor with both sides tied together. `key` is another stereo buffer to listen to instead of the sound itself. */
function compress(st, o = {}) {
  const { thresh = -18, ratio = 3, attack = 0.006, release = 0.14, makeup = 0, key = null } = o;
  const n = st.l.length, ka = Math.exp(-1 / (attack * SR)), kr = Math.exp(-1 / (release * SR)), mk = db(makeup), src = key || st;
  let env = 0;
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(src.l[i]), Math.abs(src.r[i]));
    env = p > env ? p + (env - p) * ka : p + (env - p) * kr;
    const lv = 20 * Math.log10(env + 1e-9), over = lv - thresh, g = over > 0 ? db(-over * (1 - 1 / ratio)) * mk : mk;
    st.l[i] *= g; st.r[i] *= g;
  }
  return st;
}
/** A gain curve that dips at every trigger and comes back: the pump of a side-chained bass. `times` are in samples. */
function duckCurve(n, times, depth = 0.6, release = 0.2, hold = 0.02) {
  const g = new Float32Array(n).fill(1), at = N(0.004), h = N(hold), k = Math.exp(-1 / (release * SR / 3));
  const hit = new Uint8Array(n);
  for (const t of times) { const i = Math.round(t); if (i >= 0 && i < n) hit[i] = 1; }
  let v = 1, target = 1, holdLeft = 0;
  for (let i = 0; i < n; i++) {
    // look a few milliseconds ahead so that the dip is already there when the drum lands
    const j = i + at; if (j < n && hit[j]) { target = 1 - depth; holdLeft = at + h; }
    if (holdLeft > 0) { holdLeft--; v += (target - v) * 0.02; } else v = 1 + (v - 1) * k;
    g[i] = v;
  }
  return g;
}
function applyCurve(st, g) { for (let i = 0; i < st.l.length; i++) { st.l[i] *= g[i]; st.r[i] *= g[i]; } return st; }
/** A limiter that sees the peak coming: the gain is already down when it arrives, so nothing is clipped and nothing is delayed. */
function limit(st, ceilDb = -1.5, look = 0.004, release = 0.08) {
  const n = st.l.length, c = db(ceilDb), L = N(look), need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(st.l[i]), Math.abs(st.r[i])); need[i] = p > c ? c / p : 1; }
  const mn = new Float32Array(n); // the least gain needed anywhere in the next L samples
  { const dq = new Int32Array(n); let h = 0, t = 0;
    for (let i = n - 1; i >= 0; i--) { while (t > h && need[dq[t - 1]] >= need[i]) t--; dq[t++] = i; while (dq[h] > i + L) h++; mn[i] = need[dq[h]]; } }
  const kr = 1 - Math.exp(-1 / (release * SR)); let r = 1;
  for (let i = 0; i < n; i++) { r = Math.min(mn[i], r + (1 - r) * kr); mn[i] = r; }
  let sum = 0;
  for (let i = 0; i < n; i++) { sum += mn[i]; if (i >= L) sum -= mn[i - L]; const g = sum / Math.min(i + 1, L); st.l[i] *= g; st.r[i] *= g; }
  return st;
}

/** The slow pitch drift of a tape machine: the sound is read through a delay that breathes. `rate` in Hz. */
function wobble(x, depth = 0.0012, rate = 0.6, phase = 0) {
  const n = x.length, y = new Float32Array(n), d0 = depth * SR + 2;
  for (let i = 0; i < n; i++) { const p = i - d0 - depth * SR * Math.sin(TAU * rate * i / SR + phase), i0 = Math.floor(p), fr = p - i0; y[i] = i0 >= 0 ? x[i0] * (1 - fr) + x[i0 + 1] * fr : 0; }
  return y;
}
// ---- files
/** Write a stereo buffer as a 24-bit WAV. */
function writeWav(file, st, rate = SR) {
  const n = st.l.length, buf = Buffer.alloc(44 + n * 6);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 6, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 6, 28); buf.writeUInt16LE(6, 32); buf.writeUInt16LE(24, 34); buf.write('data', 36); buf.writeUInt32LE(n * 6, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (const ch of [st.l, st.r]) { const v = Math.round(clamp(ch[i], -1, 1) * 8388607); buf.writeIntLE(v, o, 3); o += 3; }
  fs.mkdirSync(require('path').dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}
function ffmpeg(args) {
  const r = cp.spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'buffer', maxBuffer: 1 << 30 });
  if (r.error) throw new Error('ffmpeg is needed to build the music: ' + r.error.message);
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr.toString().slice(-600));
  return r;
}
/** Decode any audio file to a stereo buffer at 44.1 kHz. */
function readAudio(file) {
  const raw = ffmpeg(['-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-']).stdout, n = Math.floor(raw.length / 8), st = stereo(n);
  for (let i = 0; i < n; i++) { st.l[i] = raw.readFloatLE(i * 8); st.r[i] = raw.readFloatLE(i * 8 + 4); }
  return st;
}
/** Integrated loudness (LUFS) and true peak (dBTP) of a file, by the EBU R128 meter in ffmpeg. */
function loudness(file) {
  const err = ffmpeg(['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString(), sum = err.slice(err.lastIndexOf('Summary:'));
  const I = /I:\s+(-?[\d.]+) LUFS/.exec(sum), P = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(sum);
  return { lufs: I ? Number(I[1]) : -Infinity, peak: P && P[1] !== '-inf' ? Number(P[1]) : -Infinity };
}
/** AAC in an .m4a, the one format every browser the game runs in will decode, iOS included. */
function encodeAac(wav, out, kbps = 128) { ffmpeg(['-i', wav, '-c:a', 'aac', '-b:a', kbps + 'k', '-movflags', '+faststart', out]); }

module.exports = { SR, TAU, N, rng, hz, db, clamp, nn, white, biquad, lp, hp, bp, peak, gain, drive, peakOf, norm, fadeOut, fadeIn, stereo, place, mixInto, both, stGain, stPeak, stSlice, reverb, echo, compress, duckCurve, applyCurve, limit, wobble, writeWav, readAudio, loudness, encodeAac, ffmpeg };
