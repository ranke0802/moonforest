// The ford where the moonwort grows (chapter 2, E25; the author 2026-12-30: "언덕에서 꽃 세개 따오는거 이쪽으로 위치 바꾸면 어떨까? … 냇가를 첨벙첨벙 건너서"): the middle one of the plains' stream
// (great-plains-layout-base.js PLAINS_RIVER_FORDS 'mid-east'), the only stretch that is open with the old land (?look=0) as with the new one. They come from the west; the plants are on the far bank.
// Metres of the plains' map; a yaw is the way it looks (0 = +z). tests/v04-stream-herbs.test.js walks there and measures.
const place=(x,z,more)=>Object.freeze({x,z,...more});
export const STREAM=Object.freeze({
 // Where they get off: the open bank before the ford; and the middle of the water between the two banks.
 bank:place(71.6,14.4),ford:place(77.4,14.4,{radius:4.2}),
 // At the foot of the great mossy stone, in the grass above the ford, and between the stones at the water's edge.
 herbs:Object.freeze([place(81.4,16.9),place(84.6,13),place(84.9,9.9)]),
 // The oak on the near bank (settlement-scenery.js streamOak), and where the two sit under it, the trunk behind them, the water before them.
 oak:place(67.2,17.6),seat:place(68.95,17.25,{yaw:1.76}),
 // Their horse on the near bank, its nose over the water, for as long as they are here (riding-horse.js keep). It stands between the ford and the oak, out of the way from the one to the other.
 horse:place(71.75,18.3,{yaw:1.62}),
});
