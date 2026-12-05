// node music/build.cjs [palette]  -> renders the music from its source. Everything in music/palette and (later) dist/music is made here
// and by nothing else. Needs ffmpeg for the AAC files and for the loudness meter.
'use strict';
const fs = require('fs'), path = require('path');
const D = require('./src/dsp.cjs');
const OUT = path.join(__dirname, 'out'), what = process.argv[2] || 'all';
fs.mkdirSync(OUT, { recursive: true });

/** Bring a finished piece to a loudness and keep its peaks under the ceiling; cut the silence off its end. */
function master(st, lufs, name) {
  let end = st.l.length - 1; while (end > 0 && Math.abs(st.l[end]) < 2e-4 && Math.abs(st.r[end]) < 2e-4) end--;
  st = D.stSlice(st, 0, Math.min(st.l.length, end + D.N(0.2))); D.fadeOut(st.l, 0.2); D.fadeOut(st.r, 0.2);
  const wav = path.join(OUT, name + '.wav');
  for (let pass = 0; pass < 3; pass++) { D.writeWav(wav, st); const m = D.loudness(wav); D.stGain(st, D.db(lufs - m.lufs)); D.limit(st, -1.6); }
  D.writeWav(wav, st);
  return { wav, st, sec: st.l.length / D.SR };
}
function palette() {
  const { DIRECTIONS, DEMOS } = require('./src/palette.cjs'), dir = path.join(__dirname, 'palette'), rows = [];
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, make] of Object.entries(Object.assign({}, DIRECTIONS, DEMOS))) {
    const t = Date.now(), r = master(make(), -16, name), m4a = path.join(dir, name + '.m4a');
    D.encodeAac(r.wav, m4a, 128);
    const m = D.loudness(m4a);
    rows.push({ name, sec: +r.sec.toFixed(1), lufs: m.lufs, peak: m.peak, kB: Math.round(fs.statSync(m4a).size / 1024) });
    console.log(name.padEnd(22), r.sec.toFixed(1) + ' s', m.lufs + ' LUFS', m.peak + ' dBTP', rows[rows.length - 1].kB + ' kB', ((Date.now() - t) / 1000).toFixed(1) + ' s to render');
  }
  fs.writeFileSync(path.join(dir, 'palette.json'), JSON.stringify(rows, null, 1) + '\n');
}
if (what === 'palette' || what === 'all') palette();
