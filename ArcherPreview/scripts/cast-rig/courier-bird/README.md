# The courier bird's wings (2026-12-29)

`git show 1fea8203:ArcherPreview/src/v03/models/village-pets/courier-bird.glb > courier-bird.glb`, `node unktx.mjs bird.ktx2 bird.png` (its picture), then `python3 build.py out.glb 1.0` and `python3 see.py` for pictures of it.

- `wing.L/R`, `hand.L/R`: two wings of feathers, out only in the air (their joints are scaled to nothing while it stands). They take their paint from places of the bird's own picture; the picture is unchanged.
- `fold.L/R`: the folded wings painted on its sides, drawn in while the real ones are out. `flank`: the plain side under them.
- `tail_1`: the tail. Before, each wing joint held half of the tail and half of the back.
- 4,500 → 6,410 triangles (limit 6,500), still one draw. `src/v03/pet-pose.js` `spread()` moves them.
