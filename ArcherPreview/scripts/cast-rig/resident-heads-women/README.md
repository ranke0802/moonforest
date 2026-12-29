# Jena, the grandmother and Halian (2026-12-28)
The same way as `../resident-heads/` (chief, Baltan, smith, Milona); here is what differs for these three. Files that are the same there are not repeated.
Order for a woman: `place.py` → `lockends.py NAME` (the ends of loose locks, before what is hidden is taken away) → `headthin.py` → `cross.py NAME headthin --quick` (nothing may go through the clothes while she stands, walks, talks) → `pack.sh NAME headthin full NAME` → `facedump.py`, `face.py`, `sheet.sh`, `ship.sh`.
`facedump.py` takes the Head joint's bind from the dump of the body: it has to be that of the model that is shipped (Jena's was another's, and she spoke through the bridge of her nose; `tests/v04-resident-heads.test.js` measures it now).

## 2026-12-29: more net, drawn hair, a real plait
12,000 triangles left the outer edge of the hair up to 3 mm off the generated head: corners near by. Now 18,000 (grandmother) or 20,000 (the others): half a millimetre. The face was and is untouched (chief and Baltan had theirs thinned by up to .3 mm: whole again).
`headthin.py NAME --head 20000 --tag .T` → `strands.py NAME stage` (reads which way the locks run, w/NAME-stage-lines.npz) → `drawhair.py NAME stage` (strokes, shade, shine; colours in people.py/cast.py `hairdraw`) → `headinto.sh NAME stage-drawn out` (head alone into the finished model; body, joints, clips stay).
Jena: `plait.py` (three strands, `dress.py` under it) and `join.py` before `pack2.sh`. Chief and Baltan: `shift.py` first (what clear.py had moved for the scarf); their hair keeps its drawing. Milona: `front.py` after `drawhair.py` (her front as it was).

## 2026-12-29: Jena's body
`body3.py` (left shoulder, bodice and arm are the right ones in the mirror; corners rounded) → `ribbon.py` (band, bow, five locks) → `lay3.py` (sheet of its own, collar opened, what is apron, dress, belt) → `paint3.py --fresh` (the clothes drawn) → `final3.py` (weights, the cloth gives way under the plait) → `pack4.sh out e80 300` (KEEP= names the clips).
`bones.py` dumps the poses as the game plays them; `push4.py` moves bow and hair out of the cloth in every one of them (then lay3, paint3, final3 again); `look4.py` measures plait, neck and collar. The raw clips are not what is played: posture and joint care turn the arms.

## 2026-12-29, evening: the back of Jena's head
The gathering of `jena.py` had pushed all hair of the nape to her left: from three quarters her outline ran straight from crown to ribbon. `bib.py` (corner of the bib, inwards only) → `back5.py` (map in `occiput.py`: gathering taken back and done anew towards the knot, back of the head fuller; band under the bow; narrow root of the plait; in front of the ears corner for corner as before) → `pack5.sh out`. `depth.py` measures how deep heads are, `test5.py` the crossings in the clips as played.
`cls5.py` first: what is hair, skin, bow on the thinned net.
