# Jena, the grandmother and Halian (2026-12-28)
The same way as `../resident-heads/` (chief, Baltan, smith, Milona); here is what differs for these three. Files that are the same there are not repeated.
Order for a woman: `place.py` → `lockends.py NAME` (the ends of loose locks, before what is hidden is taken away) → `headthin.py` → `cross.py NAME headthin --quick` (nothing may go through the clothes while she stands, walks, talks) → `pack.sh NAME headthin full NAME` → `facedump.py`, `face.py`, `sheet.sh`, `ship.sh`.
`facedump.py` takes the Head joint's bind from the dump of the body: it has to be that of the model that is shipped (Jena's was another's, and she spoke through the bridge of her nose; `tests/v04-resident-heads.test.js` measures it now).

## 2026-12-29: more net, drawn hair, a real plait
12,000 triangles left the outer edge of the hair up to 3 mm off the generated head: corners near by. Now 18,000 (grandmother) or 20,000 (the others): half a millimetre. The face was and is untouched (chief and Baltan had theirs thinned by up to .3 mm: whole again).
`headthin.py NAME --head 20000 --tag .T` → `strands.py NAME stage` (reads which way the locks run, w/NAME-stage-lines.npz) → `drawhair.py NAME stage` (strokes, shade, shine; colours in people.py/cast.py `hairdraw`) → `headinto.sh NAME stage-drawn out` (head alone into the finished model; body, joints, clips stay).
Jena: `plait.py` (three strands, `dress.py` under it) and `join.py` before `pack2.sh`. Chief and Baltan: `shift.py` first (what clear.py had moved for the scarf); their hair keeps its drawing. Milona: `front.py` after `drawhair.py` (her front as it was).
