// The witch's cave the page does NOT have by itself (src/v03/cave-new/switch.js: BY_ITSELF). A test that is told of both caves speaks of the page's own; the few files that import this first
// and that test after it (tests/v04-other-cave-*.test.js) ask the same of the other one, whichever that is on the day.
const {CAVE_NEW}=await import('../../src/v03/cave-new/switch.js?by-itself');
globalThis.MOONFOREST_CAVE=CAVE_NEW?'old':'new';
