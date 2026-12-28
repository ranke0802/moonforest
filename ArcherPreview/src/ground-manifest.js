// Which picture of the ground a map lies on. 0.3 stands on the same site and reads its own files by name, so a file that
// changed for 0.4 goes beside the old one under a new name (scripts/stage-edition-beside.mjs stops the release otherwise).
const NEWER=Object.freeze({'great-plains':'great-plains-ground-r2'}); // the road over the hill, level (2026-12-28)
export const groundManifestOf=mapId=>NEWER[mapId]??mapId+'-ground';
