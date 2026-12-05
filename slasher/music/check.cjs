// node music/check.cjs — listens to the built music the way the game will and fails if anything would be heard as a fault:
//   every stem of a track decodes to exactly the same length, in both formats;
//   the end of each loop runs into its start: no step in the wave, the same level on both sides, and the sound after the loop's end is
//   the sound after its start;
//   the loudness and the peaks are where they were meant to be, and the whole of it fits the size the game allows.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const D = require('./src/dsp.cjs'), DIST = path.join(__dirname, '../dist/music');
try { D.ffmpeg(['-version']); } catch (e) { console.log('music check skipped: ffmpeg is not installed'); process.exit(0); }
const man = JSON.parse(fs.readFileSync(path.join(DIST, 'music.json'), 'utf8')), SR = D.SR, dB = (x) => 20 * Math.log10(x + 1e-12);
const rms = (x, a, b) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); };
let size = 0, worst = { step: 0, level: 0, same: 0 };
assert(Math.abs(man.bar - 240 / man.bpm) < 1e-9 && man.bpm === 96, 'one tempo');
for (const [name, tr] of Object.entries(man.tracks)) {
  const lap = tr.loopEnd - tr.loopStart;
  assert(Math.abs(lap - tr.bars * man.bar) < 1e-6, name + ': the loop is a whole number of bars');
  assert(Math.abs(tr.lufs - (name === 'choice' ? -18 : -16)) <= 1.5, name + ': loudness ' + tr.lufs + ' LUFS'); assert(tr.peak <= -1, name + ': true peak ' + tr.peak + ' dBTP with every layer up');
  for (const ext of man.formats) {
    let len = null;
    for (const [stem, file] of Object.entries(tr.stems)) {
      const f = path.join(DIST, file + '.' + ext); if (ext === 'm4a') size += fs.statSync(f).size;
      const st = D.readAudio(f), n = st.l.length, ls = Math.round(tr.loopStart * SR), le = Math.round(tr.loopEnd * SR), tag = name + '/' + stem + '.' + ext;
      if (len == null) len = n; assert(n === len, tag + ': ' + n + ' samples, the other stems have ' + len);
      assert(n >= le + SR * 0.1, tag + ': the file ends before the loop does');
      for (const x of [st.l, st.r]) {
        // the step from the last sample of the lap to the first, against the steps the wave takes on either side of it anyway
        let around = 0; for (let i = 1; i < 600; i++) around = Math.max(around, Math.abs(x[le - i] - x[le - i - 1]), Math.abs(x[ls + i] - x[ls + i - 1]));
        const step = Math.abs(x[ls] - x[le - 1]);
        assert(step <= around * 2 + 2e-3, tag + ': a click at the seam, step ' + step.toFixed(4) + ' against ' + around.toFixed(4)); worst.step = Math.max(worst.step, step / (around + 1e-4));
        // the level on both sides of the seam: the 20 ms before the lap's end against the 20 ms before its start, which is the same
        // music one lap earlier, and the same after. A drum on the first beat is loud after the seam and that is as it should be;
        // what must not happen is a level that differs from the lap before.
        const w = Math.round(SR * 0.02);
        for (const [a, b] of [[rms(x, le - w, le), rms(x, ls - w, ls)], [rms(x, le, le + w), rms(x, ls, ls + w)]]) if (Math.max(a, b) > 2e-3) { const d = Math.abs(dB(a) - dB(b)); assert(d < 2, tag + ': the level jumps ' + d.toFixed(1) + ' dB at the seam'); worst.level = Math.max(worst.level, d); }
        // past the end of the lap comes the start of the lap again. A lossy codec does not keep the wave of a hiss or a clap, only its
        // shape, so it is the shape that is compared: the level in each of eight 10 ms steps.
        const k = Math.round(SR * 0.01); let off = 0, cnt = 0;
        for (let j = 0; j < 8; j++) { const a = rms(x, le + j * k, le + (j + 1) * k), b = rms(x, ls + j * k, ls + (j + 1) * k); if (Math.max(a, b) > 2e-3) { off += Math.abs(dB(a) - dB(b)); cnt++; } }
        if (cnt) { assert(off / cnt < 3, tag + ': what follows the loop is not its beginning (' + (off / cnt).toFixed(1) + ' dB apart)'); worst.same = Math.max(worst.same, off / cnt); }
      }
    }
  }
}
for (const [name, s] of Object.entries(man.stingers)) for (const ext of man.formats) { const f = path.join(DIST, s.file + '.' + ext); assert(fs.existsSync(f), 'stinger ' + name + '.' + ext); if (ext === 'm4a') size += fs.statSync(f).size; }
for (const want of ['glade_start', 'glade_cleared', 'overload_start', 'level_up', 'defeat', 'victory']) assert(man.stingers[want], 'stinger ' + want);
for (const want of ['menu', 'glade', 'strong', 'boss', 'choice']) assert(man.tracks[want], 'track ' + want);
for (const t of ['glade', 'strong', 'boss']) assert.deepStrictEqual(Object.keys(man.tracks[t].stems), ['base', 'pulse', 'combat', 'overload'], t + ' has its four layers');
assert(size <= 8 * 1048576, 'the music of the game is ' + (size / 1048576).toFixed(2) + ' MB, more than 8');
assert(man.trailer && man.trailer.duration >= 45 && man.trailer.duration <= 60 && Math.abs(man.trailer.lufs + 14) <= 0.7 && man.trailer.peak <= -1, 'the trailer: ' + JSON.stringify(man.trailer));
console.log('music files: ok —', Object.keys(man.tracks).length, 'loops,', Object.keys(man.stingers).length, 'stingers,', (size / 1048576).toFixed(2), 'MB as m4a; worst seam step', worst.step.toFixed(2) + '× the wave around it, level change', worst.level.toFixed(1), 'dB, shape after the seam off by', worst.same.toFixed(1), 'dB');
