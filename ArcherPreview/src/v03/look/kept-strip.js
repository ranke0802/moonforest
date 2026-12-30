// Which part of the picture's width is being drawn just now, as shares of it: the whole one, but for the moment in which one strip of the land goes into its own picture (kept-land.js drawTile()).
// Whoever chooses by himself what he sends to the chip (the ground's squares, the meadow's) reads it at his draw and leaves out what lies beside it. Written in place, nothing else.
// crops: this strip's own lists of whatever stands several times on the map (kept-crop.js; draw-lane.js asks them); null at any other time.
export const strip={from:0,to:1,crops:null};
