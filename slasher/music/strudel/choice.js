// choice — the lantern: slow rolled chords and one line on the flute
// 96 beats a minute, D miyako-bushi (d eb g a bb). Paste into https://strudel.cc and press play.
// A sketch of the piece from the game's own notes; the sounds here are stand-ins.
setcpm(96/4)

stack(
  note("<[d3,a3,d4,eb4] [d3,a3,d4,eb4] [bb2,bb3,d4,eb4] [bb2,bb3,d4,eb4] [g2,g3,d4,bb3] [g2,g3,d4,bb3] [a2,a3,d4,eb4] [d3,a3,d4,eb4]>").arp("0 1 2 3").fast(1).s("gm_koto").room(.7),
  note("<~ ~ ~ ~ [a4@8 bb4@4 a4@4] [g4@12 ~@4] [eb4@6 ~@2 d4@8] d4>").s("gm_shakuhachi").room(.8).gain(.7)
)
