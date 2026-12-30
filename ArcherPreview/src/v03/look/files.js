// The files of the land's new look, by name. They lie beside the code (look/files/), like the other art of src/: the build gives each a name with the fingerprint of what is in it and puts it into the published page by itself.
// So trees.bin and far.webp, which belong together, never come from two versions, and what a player has once fetched stays valid until it changes. (Until 13:40 on 2026-12-30 they lay in public/, where no list of the release named them:
// the published page would have asked for them in vain. Found by L1.)
export const LOOK_FILES=Object.freeze({
 'trees.bin':new URL('./files/trees.bin',import.meta.url).href,
 'leaves.webp':new URL('./files/leaves.webp',import.meta.url).href,
 'far.webp':new URL('./files/far.webp',import.meta.url).href,
 'far-winter.webp':new URL('./files/far-winter.webp',import.meta.url).href,   // fetched only when it is winter
 'far-air.webp':new URL('./files/far-air.webp',import.meta.url).href,
 'ground-earth.webp':new URL('./files/ground-earth.webp',import.meta.url).href,
 'ground-gravel.webp':new URL('./files/ground-gravel.webp',import.meta.url).href,
 'ground-litter.webp':new URL('./files/ground-litter.webp',import.meta.url).href,
 'ground-noise.webp':new URL('./files/ground-noise.webp',import.meta.url).href,
 'ground-rock.webp':new URL('./files/ground-rock.webp',import.meta.url).href,
 'cave-rock.webp':new URL('./files/cave-rock.webp',import.meta.url).href,
 'ground-turf.webp':new URL('./files/ground-turf.webp',import.meta.url).href,
 'ground-rocks.bin':new URL('./files/ground-rocks.bin',import.meta.url).href,
});
