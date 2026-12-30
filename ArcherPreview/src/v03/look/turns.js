// The land is worked out beside everything else, a little at a time (ground-part.js, ground-art.js, trees-library.js, water-part.js): PIECE milliseconds, then the page has its turn, so that no picture waits for it.
// Behind the picture of a start or an arrival nobody sees the game. There a piece may be six times as long, and no timer lies between two of them: a browser keeps such timers at least four milliseconds apart, and the pictures
// that are drawn behind the cover came in between as well. The village stood ready 2 s later with the new land than without it (Node, 2026-12-30). A message to oneself is a task like any other: input, files and the loading
// picture's own frames come in between when they are due.
export const PIECE=4,COVERED_PIECE=24;
let covered=()=>false;
/** Who tells whether a picture lies over the game (game.js: boss-preparation.js preparationCovered). The lab page has none. */
export const askCover=ask=>{covered=ask;};
/** How long a piece may take now, milliseconds. */
export const pieceNow=()=>covered()?COVERED_PIECE:PIECE;
/** Until the next piece may begin. */
export const turn=()=>new Promise(next=>{
 if(!covered()||typeof MessageChannel!=='function'){setTimeout(next,0);return;}
 const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();next();};port2.postMessage(0);
});
