// The placements of a map as the editor has them, before the story's own things are laid over them (settlement-scenery.js).
const LAYOUTS={village:()=>import('../../src/generated/village-placements.js'),'great-plains':()=>import('../../src/generated/great-plains-placements.js'),'monster-forest':()=>import('../../src/monster-forest-layout.js'),'witch-cave':()=>import('../../src/witch-cave-layout.js')};
export async function mapScenePlacements(map){const made=await LAYOUTS[map]();return made.default??made.FOREST_PLACEMENTS??made.CAVE_PLACEMENTS;}
