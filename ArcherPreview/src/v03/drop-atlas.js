// The bag's item pictures for drop cards (drop-looks.js). In its own module so the picture stays out of
// the startup graph (tests/v03-town-item-icons.test.js): it is fetched only when a card is first made.
export const DROP_ATLAS_URL=new URL('./art/town-item-icons.webp',import.meta.url).href;
