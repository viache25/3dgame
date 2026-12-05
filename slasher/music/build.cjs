// node music/build.cjs [tracks|stingers|trailer|palette|strudel]  -> renders the soundtrack from its source; with no argument, all of it.
//   dist/music/            what the game loads: every loop and stinger as .m4a (AAC) and .ogg (Vorbis), and music.json that describes them
//   dist/music/palette/    the three directions the owner chose from, for the listening page
//   music/trailer/         the trailer mix as a 48 kHz WAV
//   music/strudel/         each piece again as Strudel patterns, to sketch with at strudel.cc
// Needs ffmpeg for the encoders and for the loudness meter. Nothing here is random: the same source gives the same sound.
'use strict';
const fs = require('fs'), path = require('path');
const D = require('./src/dsp.cjs'), { BPM, BEAT, BAR, SCALE } = require('./src/song.cjs');
const OUT = path.join(__dirname, 'out'), DIST = path.join(__dirname, '../dist/music'), what = process.argv[2] || 'all';
const PAD = 0.25; // seconds of the loop's own end before it and of its own start after it in every file: see loopFile()
const KBPS = 96, MANIFEST = path.join(DIST, 'music.json');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(DIST, { recursive: true });
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
Object.assign(manifest, { version: 1, bpm: BPM, beat: BEAT, bar: BAR, key: 'D miyako-bushi', scale: SCALE, formats: ['m4a', 'ogg'] });
manifest.tracks = manifest.tracks || {}; manifest.stingers = manifest.stingers || {};
const kB = (f) => Math.round(fs.statSync(f).size / 1024);
function encode(wav, base, kbps = KBPS) {
  D.encodeAac(wav, base + '.m4a', kbps); D.ffmpeg(['-i', wav, '-c:a', 'libvorbis', '-q:a', '3', base + '.ogg']);
  return kB(base + '.m4a');
}
/** Bring a finished one-shot to a loudness and keep its peaks under the ceiling; cut the silence off its end. */
function master(st, lufs, name, ceil = -1.6) {
  let end = st.l.length - 1; while (end > 0 && Math.abs(st.l[end]) < 2e-4 && Math.abs(st.r[end]) < 2e-4) end--;
  st = D.stSlice(st, 0, Math.min(st.l.length, end + D.N(0.2))); D.fadeOut(st.l, 0.2); D.fadeOut(st.r, 0.2);
  const wav = path.join(OUT, name + '.wav');
  for (let pass = 0; pass < 3; pass++) { D.writeWav(wav, st); const m = D.loudness(wav); D.stGain(st, D.db(lufs - m.lufs)); D.limit(st, ceil); }
  D.writeWav(wav, st);
  return { wav, st, sec: st.l.length / D.SR };
}
/** Limit one lap of a loop as if it had been playing for ever: three laps are limited and the middle one kept, so the seam stays whole. */
function limitLoop(st, ceil) {
  const n = st.l.length, t = D.stereo(n * 3);
  for (let k = 0; k < 3; k++) { t.l.set(st.l, k * n); t.r.set(st.r, k * n); }
  D.limit(t, ceil); return D.stSlice(t, n, 2 * n);
}
/**
 * A loop as a file. Lossy codecs add silence of their own at the ends, and decoders disagree about how much of it they take back off.
 * So the file carries a quarter second of the loop's end before the loop and a quarter second of its start after it: whatever a decoder
 * does at the edges, the stretch between loopStart and loopEnd is one whole lap, and its end runs into its start.
 */
function loopFile(st) {
  const n = st.l.length, p = D.N(PAD), o = D.stereo(n + 2 * p);
  for (const ch of ['l', 'r']) { o[ch].set(st[ch].subarray(n - p), 0); o[ch].set(st[ch], p); o[ch].set(st[ch].subarray(0, p), p + n); }
  return o;
}
function tracks() {
  const { TRACKS } = require('./src/tracks.cjs');
  for (const [name, def] of Object.entries(TRACKS)) {
    const t = Date.now(), groups = def.make(), stems = def.stems || ['main'], n = groups[stems[0]].l.length;
    const sum = (names) => { const o = D.stereo(n); for (const s of names) D.mixInto(o, groups[s]); return o; };
    // loudness is set on the ordinary fight: every layer but the overload
    const ref = path.join(OUT, name + '-mix.wav'), usual = stems.filter((s) => s !== 'overload');
    D.writeWav(ref, sum(usual));
    const g = D.db(def.lufs - D.loudness(ref).lufs);
    for (const s of stems) groups[s] = limitLoop(D.stGain(groups[s], g), -5);
    const over = D.stPeak(sum(stems)) / D.db(-1.8); // with every layer up at once the peaks must still fit
    if (over > 1) for (const s of stems) D.stGain(groups[s], 1 / over);
    D.writeWav(ref, sum(usual)); const m = D.loudness(ref);
    D.writeWav(path.join(OUT, name + '-all.wav'), sum(stems)); const all = D.loudness(path.join(OUT, name + '-all.wav'));
    const entry = { bars: def.bars, loopStart: PAD, loopEnd: PAD + n / D.SR, lufs: m.lufs, peak: all.peak, stems: {} }; let size = 0;
    for (const s of stems) {
      const file = name + '_' + s, wav = path.join(OUT, file + '.wav');
      D.writeWav(wav, loopFile(groups[s])); size += encode(wav, path.join(DIST, file)); entry.stems[s] = file;
    }
    manifest.tracks[name] = entry;
    console.log(name.padEnd(8), (n / D.SR).toFixed(1) + ' s', def.bars + ' bars', stems.length + ' stem(s)', m.lufs + ' LUFS', all.peak + ' dBTP with every layer', size + ' kB m4a', ((Date.now() - t) / 1000).toFixed(0) + ' s to render');
  }
}
function stingers() {
  const { STINGERS } = require('./src/tracks.cjs');
  for (const [name, make] of Object.entries(STINGERS)) {
    const r = master(make(), -15, 'sting_' + name, -2), size = encode(r.wav, path.join(DIST, 'sting_' + name)), m = D.loudness(r.wav);
    manifest.stingers[name] = { file: 'sting_' + name, duration: +r.sec.toFixed(2) };
    console.log(('sting ' + name).padEnd(22), r.sec.toFixed(1) + ' s', m.lufs + ' LUFS', m.peak + ' dBTP', size + ' kB');
  }
}
function trailer() {
  const r = master(require('./src/tracks.cjs').trailer(), -14, 'trailer', -2.4), dir = path.join(__dirname, 'trailer'), wav = path.join(dir, 'ronin-trailer-48k.wav');
  fs.mkdirSync(dir, { recursive: true });
  D.ffmpeg(['-i', r.wav, '-ar', '48000', '-c:a', 'pcm_s16le', '-af', 'aresample=resampler=swr:dither_method=triangular', wav]);
  D.encodeAac(r.wav, path.join(DIST, 'trailer.m4a'), 160);
  const m = D.loudness(wav);
  manifest.trailer = { file: 'trailer.m4a', duration: +r.sec.toFixed(1), lufs: m.lufs, peak: m.peak };
  console.log('trailer'.padEnd(22), r.sec.toFixed(1) + ' s', m.lufs + ' LUFS', m.peak + ' dBTP', kB(wav) + ' kB wav');
}
function palette() {
  const { DIRECTIONS, DEMOS } = require('./src/palette.cjs'), dir = path.join(DIST, 'palette'), rows = [];
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, make] of Object.entries(Object.assign({}, DIRECTIONS, DEMOS))) {
    const r = master(make(), -16, name), m4a = path.join(dir, name + '.m4a');
    D.encodeAac(r.wav, m4a, 112);
    const m = D.loudness(m4a);
    rows.push({ file: 'palette/' + name + '.m4a', duration: +r.sec.toFixed(1) });
    console.log(name.padEnd(22), r.sec.toFixed(1) + ' s', m.lufs + ' LUFS', m.peak + ' dBTP', kB(m4a) + ' kB');
  }
  manifest.palette = rows;
}
function strudel() { console.log('strudel sketches:', require('./src/strudel.cjs').write(), 'files in music/strudel'); }
const steps = { tracks, stingers, trailer, palette, strudel };
for (const k of Object.keys(steps)) if (what === 'all' || what === k) steps[k]();
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');
let game = 0; for (const f of fs.readdirSync(DIST)) if (/^(sting_|[a-z]+_).*\.m4a$/.test(f)) game += fs.statSync(path.join(DIST, f)).size;
console.log('music in the game:', (game / 1048576).toFixed(2), 'MB as m4a');
