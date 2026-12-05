// strong — strong spirits: darker and heavier, straight time
// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.
// A sketch of the piece from the game's own notes; the sounds here are stand-ins.
setcpm(96/4)

stack(
  // base
  note("<d2 d2 eb2 d2 bb2 a2 eb2 d2>").s("sawtooth").lpf(450).attack(.5).release(1).gain(.35).room(.5),
  note("<[d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [eb3@3 g3@3 bb3@2 eb4@2 g3@2 bb3@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [bb2@3 bb3@3 d4@2 eb4@2 bb3@2 d4@2 g4@2] [a2@3 a3@3 d4@2 eb4@2 a3@2 d4@2 bb4@2] [eb3@3 g3@3 bb3@2 eb4@2 g3@2 bb3@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2]>").s("gm_koto").gain(.6).room(.5),
  // pulse
  s("<[bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~] [bd ~ ~ bd ~ ~ bd ~ ~ ~ ~ bd ~ ~ bd ~]>").bank("RolandTR808"),
  s("~ ~ ~ ~ ~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~").bank("RolandTR808").gain(.7),
  s("hh*8").gain("[.4 .7]*4"),
  note("<d1 d1 eb1 d1 bb1 a1 eb1 d1>").struct("<[x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~] [x ~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~]>").s("sine").distort(1.5).gain(.8),
  // combat: the taiko and the riff
  s("gm_taiko_drum*16").note("d2").gain("[.8 .3 .5 .3]*4"),
  note("<[d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 a3 d3 d4 d3 eb4 d4 g3 a3 bb3 a3 d4 eb4 d4 a3] [d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 d4 d3 a3 d3 bb3 a3 d3 d3 g3 a3 bb3 a3 g3 eb3]>").s("gm_shamisen").distort(.6),
  // overload: the theme in tremolo
  note("<[a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@8 ~@2 d4@2 g4@2 a4@2] [bb4@6 d5@2 eb5@3 d5@3 bb4@2] [a4@12 ~@4] [a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@6 eb4@2 g4@4 a4@4] [d5@4 bb4@2 a4@2 g4@4 a4@2 eb4@2] [d4@14 ~@2]>").s("gm_shamisen").ply(2).room(.3)
)
