// boss — the Tree: trap drums, an 808, the taiko, the riff and the theme
// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.
// A sketch of the piece from the game's own notes; the sounds here are stand-ins.
setcpm(96/4)

stack(
  // base
  note("<d2 d2 bb2 a2 d2 g2 eb2 d2>").s("sawtooth").lpf(420).attack(.5).release(1).gain(.35).room(.5),
  s("gm_taiko_drum(3,8)").note("d2").gain(.7).room(.4),
  // pulse
  s("<[bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~] [bd ~ ~ bd ~ ~ bd ~ ~ ~ ~ bd ~ ~ bd ~]>").bank("RolandTR808"),
  s("~ ~ ~ ~ ~ ~ ~ ~ cp ~ ~ ~ ~ ~ ~ ~").bank("RolandTR808").room(.3),
  s("hh*16").gain("[.8 .35 .55 .35]*4").sometimesBy(.15, x => x.ply(2)),
  note("<d1 d1 bb1 a1 d1 g1 eb1 d1>").struct("<[x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~] [x ~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~]>").s("sine").distort(2.5).gain(.8),
  // combat
  note("<[d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 a3 d3 d4 d3 eb4 d4 g3 a3 bb3 a3 d4 eb4 d4 a3] [d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 d4 d3 a3 d3 bb3 a3 d3 d3 g3 a3 bb3 a3 g3 eb3]>").s("gm_shamisen").distort(.6).pan(.3),
  note("<[a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@8 ~@2 d4@2 g4@2 a4@2] [bb4@6 d5@2 eb5@3 d5@3 bb4@2] [a4@12 ~@4] [a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@6 eb4@2 g4@4 a4@4] [d5@4 bb4@2 a4@2 g4@4 a4@2 eb4@2] [d4@14 ~@2]>").s("gm_shamisen").ply(2).room(.3).pan(.7),
  // overload: the festival flute an octave above
  note("<[a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@8 ~@2 d4@2 g4@2 a4@2] [bb4@6 d5@2 eb5@3 d5@3 bb4@2] [a4@12 ~@4] [a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@6 eb4@2 g4@4 a4@4] [d5@4 bb4@2 a4@2 g4@4 a4@2 eb4@2] [d4@14 ~@2]>").add(12).s("gm_piccolo").room(.5).gain(.6)
)
