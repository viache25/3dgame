'use strict';
// Writes music/strudel/*.js: each piece again as Strudel patterns, taken from the same notes the render uses. They are sketches to open
// at strudel.cc and play with; the sounds there are stand-ins (General MIDI and drum-machine samples), the game plays the rendered files.
const fs = require('fs'), path = require('path');
const { THEME, ROOTS, BPM } = require('./song.cjs'), P = require('./parts.cjs');
const low = (n) => n.replace('!', '').toLowerCase();
/** One bar of written notes as mini-notation: sixteen steps, each note as long as it is held. */
function bar(notes, b) {
  const out = []; let pos = 0;
  for (const [, s, name, len] of notes.filter((n) => n[0] === b)) { if (s > pos) out.push('~@' + (s - pos)); const l = Math.min(len, 16 - s); out.push(low(name) + '@' + l); pos = s + l; }
  if (pos < 16) out.push('~@' + (16 - pos));
  return '[' + out.join(' ') + ']';
}
const theme = (from = 0, to = 8) => '<' + Array.from({ length: to - from }, (_, i) => bar(THEME, from + i)).join(' ') + '>';
const steps = (hits, sound) => Array.from({ length: 16 }, (_, i) => (hits.indexOf(i) >= 0 ? sound : '~')).join(' ');
const riff = (k) => '[' + P.RIFF[k].map(low).join(' ') + ']';
const ost = (roots) => '<' + roots.map((r) => { const n = P.OST[r].map(low); return `[${n[0]}@3 ${n[1]}@3 ${n[2]}@2 ${n[3]}@2 ${n[4]}@2 ${n[5]}@2 ${n[6]}@2]`; }).join(' ') + '>';
const bass = (roots, oct) => '<' + roots.map((r) => r.toLowerCase() + oct).join(' ') + '>';
const head = (name, what) => `// ${name} — ${what}\n// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.\n// A sketch of the piece from the game's own notes; the sounds here are stand-ins.\nsetcpm(${BPM}/4)\n\n`;
const R2 = ['D', 'D', 'Eb', 'D', 'Bb', 'A', 'Eb', 'D'];
const FILES = {
  menu: head('menu', 'the theme at half speed on the flute, the koto walking under it') + `stack(
  note("${theme()}").slow(2).s("gm_shakuhachi").room(.7).gain(.9),
  note("${ost(ROOTS)}").slow(2).s("gm_koto").room(.5),
  s("<gm_taiko_drum ~>").note("d2").room(.5).gain(.7),
  note("[a4,d5,eb5,a5]").s("sine").attack(1).release(2).gain(.12).room(.8)
)
`,
  choice: head('choice', 'the lantern: slow rolled chords and one line on the flute') + `stack(
  note("<[d3,a3,d4,eb4] [d3,a3,d4,eb4] [bb2,bb3,d4,eb4] [bb2,bb3,d4,eb4] [g2,g3,d4,bb3] [g2,g3,d4,bb3] [a2,a3,d4,eb4] [d3,a3,d4,eb4]>").arp("0 1 2 3").fast(1).s("gm_koto").room(.7),
  note("<~ ~ ~ ~ [a4@8 bb4@4 a4@4] [g4@12 ~@4] [eb4@6 ~@2 d4@8] d4>").s("gm_shakuhachi").room(.8).gain(.7)
)
`,
  glade: head('glade', 'the easy drive. Four layers: comment a line out to hear the others') + `stack(
  // base: pad and koto
  note("${bass(ROOTS, 3)}").s("sawtooth").lpf(900).attack(.4).release(.8).gain(.25).room(.4),
  note("${ost(ROOTS)}").s("gm_koto").gain(.6).room(.4).swingBy(1/8, 8),
  // pulse: the beat and the bass
  s("<[${steps(P.KICK_EASY.a, 'bd')}] [${steps(P.KICK_EASY.b, 'bd')}]>").bank("RolandTR808").gain(.9),
  s("${steps([4, 12], 'sd')}").bank("RolandTR808").gain(.6).room(.2),
  s("hh*8").gain("[.3 .6]*4").swingBy(1/8, 8),
  note("${bass(ROOTS, 2)}").struct("x ~ ~ ~ ~ ~ ~ x ~ ~ x ~ ~ ~ x ~").s("triangle").lpf(700).gain(.8),
  // combat: the shamisen has the theme
  note("${theme()}").s("gm_shamisen").room(.3).late(.02),
  // overload: the run an octave up
  note("<${riff('a')} ${riff('b')} ${riff('a')} ${riff('c')}>").add(12).s("gm_shamisen").gain(.7).hpf(400)
)
`,
  strong: head('strong', 'strong spirits: darker and heavier, straight time') + `stack(
  // base
  note("${bass(R2, 2)}").s("sawtooth").lpf(450).attack(.5).release(1).gain(.35).room(.5),
  note("${ost(R2)}").s("gm_koto").gain(.6).room(.5),
  // pulse
  s("<[${steps(P.KICK.a, 'bd')}] [${steps(P.KICK.b, 'bd')}]>").bank("RolandTR808"),
  s("${steps([8], 'sd')}").bank("RolandTR808").gain(.7),
  s("hh*8").gain("[.4 .7]*4"),
  note("${bass(R2, 1)}").struct("<[x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~] [x ~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~]>").s("sine").distort(1.5).gain(.8),
  // combat: the taiko and the riff
  s("gm_taiko_drum*16").note("d2").gain("[.8 .3 .5 .3]*4"),
  note("<${riff('a')} ${riff('b')} ${riff('a')} ${riff('c')}>").s("gm_shamisen").distort(.6),
  // overload: the theme in tremolo
  note("${theme()}").s("gm_shamisen").ply(2).room(.3)
)
`,
  boss: head('boss', 'the Tree: trap drums, an 808, the taiko, the riff and the theme') + `stack(
  // base
  note("${bass(ROOTS, 2)}").s("sawtooth").lpf(420).attack(.5).release(1).gain(.35).room(.5),
  s("gm_taiko_drum(3,8)").note("d2").gain(.7).room(.4),
  // pulse
  s("<[${steps(P.KICK.a, 'bd')}] [${steps(P.KICK.b, 'bd')}]>").bank("RolandTR808"),
  s("${steps([8], 'cp')}").bank("RolandTR808").room(.3),
  s("hh*16").gain("[.8 .35 .55 .35]*4").sometimesBy(.15, x => x.ply(2)),
  note("${bass(ROOTS, 1)}").struct("<[x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~] [x ~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~]>").s("sine").distort(2.5).gain(.8),
  // combat
  note("<${riff('a')} ${riff('b')} ${riff('a')} ${riff('c')}>").s("gm_shamisen").distort(.6).pan(.3),
  note("${theme()}").s("gm_shamisen").ply(2).room(.3).pan(.7),
  // overload: the festival flute an octave above
  note("${theme()}").add(12).s("gm_piccolo").room(.5).gain(.6)
)
`,
};
function write() {
  const dir = path.join(__dirname, '../strudel'); fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(FILES)) fs.writeFileSync(path.join(dir, name + '.js'), text);
  return Object.keys(FILES).length;
}
module.exports = { write };
