// glade — the easy drive. Four layers: comment a line out to hear the others
// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.
// A sketch of the piece from the game's own notes; the sounds here are stand-ins.
setcpm(96/4)

stack(
  // base: pad and koto
  note("<d3 d3 bb3 a3 d3 g3 eb3 d3>").s("sawtooth").lpf(900).attack(.4).release(.8).gain(.25).room(.4),
  note("<[d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [bb2@3 bb3@3 d4@2 eb4@2 bb3@2 d4@2 g4@2] [a2@3 a3@3 d4@2 eb4@2 a3@2 d4@2 bb4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [g2@3 g3@3 d4@2 bb3@2 g3@2 d4@2 g4@2] [eb3@3 g3@3 bb3@2 eb4@2 g3@2 bb3@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2]>").s("gm_koto").gain(.6).room(.4).swingBy(1/8, 8),
  // pulse: the beat and the bass
  s("<[bd ~ ~ ~ ~ ~ ~ bd ~ ~ bd ~ ~ ~ ~ ~] [bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ bd ~ ~]>").bank("RolandTR808").gain(.9),
  s("~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~ sd ~ ~ ~").bank("RolandTR808").gain(.6).room(.2),
  s("hh*8").gain("[.3 .6]*4").swingBy(1/8, 8),
  note("<d2 d2 bb2 a2 d2 g2 eb2 d2>").struct("x ~ ~ ~ ~ ~ ~ x ~ ~ x ~ ~ ~ x ~").s("triangle").lpf(700).gain(.8),
  // combat: the shamisen has the theme
  note("<[a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@8 ~@2 d4@2 g4@2 a4@2] [bb4@6 d5@2 eb5@3 d5@3 bb4@2] [a4@12 ~@4] [a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@6 eb4@2 g4@4 a4@4] [d5@4 bb4@2 a4@2 g4@4 a4@2 eb4@2] [d4@14 ~@2]>").s("gm_shamisen").room(.3).late(.02),
  // overload: the run an octave up
  note("<[d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 a3 d3 d4 d3 eb4 d4 g3 a3 bb3 a3 d4 eb4 d4 a3] [d3 d3 a3 d3 d4 d3 eb4 d4 d3 d3 a3 bb3 a3 g3 a3 d3] [d3 d3 d4 d3 a3 d3 bb3 a3 d3 d3 g3 a3 bb3 a3 g3 eb3]>").add(12).s("gm_shamisen").gain(.7).hpf(400)
)
