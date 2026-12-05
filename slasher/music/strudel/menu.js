// menu — the theme at half speed on the flute, the koto walking under it
// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.
// A sketch of the piece from the game's own notes; the sounds here are stand-ins.
setcpm(96/4)

stack(
  note("<[a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@8 ~@2 d4@2 g4@2 a4@2] [bb4@6 d5@2 eb5@3 d5@3 bb4@2] [a4@12 ~@4] [a4@6 bb4@2 a4@4 g4@2 eb4@2] [d4@6 eb4@2 g4@4 a4@4] [d5@4 bb4@2 a4@2 g4@4 a4@2 eb4@2] [d4@14 ~@2]>").slow(2).s("gm_shakuhachi").room(.7).gain(.9),
  note("<[d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [bb2@3 bb3@3 d4@2 eb4@2 bb3@2 d4@2 g4@2] [a2@3 a3@3 d4@2 eb4@2 a3@2 d4@2 bb4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2] [g2@3 g3@3 d4@2 bb3@2 g3@2 d4@2 g4@2] [eb3@3 g3@3 bb3@2 eb4@2 g3@2 bb3@2 g4@2] [d3@3 a3@3 d4@2 eb4@2 a3@2 d4@2 g4@2]>").slow(2).s("gm_koto").room(.5),
  s("<gm_taiko_drum ~>").note("d2").room(.5).gain(.7),
  note("[a4,d5,eb5,a5]").s("sine").attack(1).release(2).gain(.12).room(.8)
)
