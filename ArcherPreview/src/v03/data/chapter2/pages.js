// The pages of chapter 2 in the title's gallery (gallery.js), in the order of the story: a told scene and, from 0, the line of it whose picture it is; its words stand under the picture.
// Until 2026-12-30 the paintings the scenes used to have were shown there. The author, about those: "빼고 컷신 스샷으로 대체". A scene that has no picture yet shows the painting it had,
// or is no page yet; c2-excuse and c2-rain are still told with a painting and keep it. Nothing is a page that tells what was done to her that night: of c2-door only the house in the rain.
import STILLS from './stills.js';
export const PAGES=Object.freeze([
 ['c2-prologue',1],['c2-wagon',4],['c2-eased',1],['c2-meet',7],['c2-excuse',4],['c2-excuse-well',5],['c2-relief',3],['c2-stream',2],['c2-rain',3],['c2-wake',3],['c2-your-back',1],['c2-moon',20],
 ['c2-promise',5],['c2-dart',2],['c2-reach',1],['c2-farewell',3],['c2-door',0],['c2-woods',15],['c2-lab',7],['c2-halian',2],['c2-road',3],['c2-rika',3],['c2-fear',4],['c2-fall',7],['c2-table',24],['c2-hand',0],
].map(Object.freeze));
// Files of public/ of their own, 1280 x 720 and, for the grid of the gallery, a small one ("-s"): nothing asks for them before the gallery is opened. The build ships what stands here (scripts/edition-deployment.mjs).
export const STILLS_FOLDER='assets/chapter2-stills/';
const large=id=>`${id}-${STILLS[id]}.webp`,small=id=>`${id}-${STILLS[id]}-s.webp`;
export const STILL_FILES=Object.freeze(Object.keys(STILLS).flatMap(id=>[large(id),small(id)]));
const address=file=>new URL((import.meta.env?.BASE_URL??'./')+STILLS_FOLDER+file,globalThis.location?.href??'http://localhost/').href;
export const stillOf=id=>STILLS[id]?{image:address(large(id)),small:address(small(id))}:null;
