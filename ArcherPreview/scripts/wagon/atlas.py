"""Where everything lies on the wagon's one texture (2048 x 2048): shared by paint.py and build.py."""
from shapes import Strip, Tile
PLANK, BEAM = 132, 84
planks = [Strip(4 + i * 140, 4 + i * 140 + PLANK, 740) for i in range(6)]
beams = [Strip(844 + i * 92, 844 + i * 92 + BEAM, 800) for i in range(3)]
canvas = Strip(1124, 1440, 470)     # one bay of the cover, from hem to hem along the row
hem = Strip(1448, 1492, 620)
rope = Strip(1500, 1526, 900)
leather = Strip(1534, 1560, 800)
iron = Strip(1568, 1624, 700)
blanket = Strip(1632, 1752, 420)
burlap = Tile(4, 1760, 560, 284)
ends = [Tile(576, 1760, 284, 284), Tile(872, 1760, 284, 138), Tile(872, 1906, 284, 138)]
bolt = Tile(1168, 1760, 92, 92)
irontile = Tile(1168, 1860, 92, 92)
glass = Tile(1168, 1960, 84, 84)
roll = Tile(1272, 1760, 200, 200)
dark = Tile(1272, 1968, 76, 76)
staves = Tile(1484, 1760, 360, 200)    # a cask's side, standing
link = Tile(1484, 1972, 120, 60)         # one link of a chain
A = dict(planks=planks, beams=beams, canvas=canvas, hem=hem, rope=rope, leather=leather, iron=iron, blanket=blanket, burlap=burlap, ends=ends, bolt=bolt, irontile=irontile, glass=glass, roll=roll, dark=dark, staves=staves, link=link)
