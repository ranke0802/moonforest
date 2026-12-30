// A bunch of leaves is a flat card with a picture on it, and most of such a card is empty air. The chip works that air out all the same, dot by dot, and throws it away: of all the dots the leaves' program ran for on the cherry road only
// one in five was seen in the end, two in three lay outside every leaf (counted 2026-12-30). So a card is cut to its picture. It keeps its four corners: the chip works in squares of two by two dots and does those
// along an edge between two triangles twice, so more corners take back what they save (counted: of a hundred dots 79 are left in spring's leaves; with six corners, half as many again to be sent, 73; of winter's twigs all hundred).
// The picture stays what it is, dot by dot. Nothing of an outline lies outside. The light of a bunch is reckoned at the corners of the whole card and laid over its two triangles, with a fold along the diagonal; so two of the four corners stay
// on that diagonal, and what is reckoned for a corner is what the whole card has at that place (trees-glsl.js leafVertex). A corner may stand outside the card where the picture, which begins anew there, is empty.
// Made by scripts/look-trees/cut.py out of files/leaves.webp; whoever paints the cells anew runs it again (tests/v04-look-trees-cut.test.js knows the picture by PAINTED). ?fast-cards=1 (and only that) turns it on.
// OFF since 2026-12-31: on the author's Galaxy S23 (Adreno 740) no leaf and no winter's spray is drawn with this program, every tree near by stands bare, and the wood and the land behind them cost 2 ms more; on his iPhone 14 Pro it saves nothing.
import {fastOn} from '../../fast-switch.js';
import {CELLS} from './trees-grow.js';
export const PAINTED='5b634a09a511',CARDS_CUT=fastOn('cards');
/** How wide the card of a spray of winter is at its root, of its width at the top. */
export const ROOT=.40;
/** For every painted cell of leaves the four corners of its card, x and y in turn, in the whole card's own measure: -1 to 1 across, -1 (its root) to 1. The first and the third stand on the diagonal, the second right of it and below, the fourth
 *  left of it and above. Behind it: how much of a whole card the chip still has to paint. Cells that are not here (barks) are never cards. */
export const CUT=Object.freeze({
 'oak-a':[-1,-1,.848,-.921,.99,.99,-1,.863],   // 0.92
 'oak-b':[-.96,-.96,.061,-1.004,.974,.974,-.712,1.022],   // 0.72
 'lime-a':[-1,-1,1,-1,1,1,-1,1],   // whole: its picture fills it
 'lime-b':[-.977,-.977,.139,-1.004,.998,.998,-.621,1.001],   // 0.73
 'birch-a':[-1,-1,.561,-1,1,1,-1,1],   // 0.91
 'birch-b':[-.977,-.977,.215,-1.006,.98,.98,-.582,1.008],   // 0.73
 'beech-a':[-.994,-.994,1.009,-.847,.987,.987,-1.002,.996],   // 0.96
 'beech-b':[-.96,-.96,.058,-1.004,.958,.958,-.714,1.026],   // 0.72
 'bloom-a':[-.994,-.994,.877,-.846,.818,.818,-1.006,.736],   // 0.81
 'bloom-b':[-.977,-.977,.502,-1.013,.803,.803,-.245,1.015],   // 0.66
 'fir-a':[-.994,-.994,.307,-1.003,.981,.981,-.518,1.006],   // 0.74
 'fir-b':[-.994,-.994,.422,-1.003,1,1,-.344,1],   // 0.74
 'bush-a':[-1,-1,.968,-.974,.969,.969,-1,1.001],   // 0.97
 'bush-b':[-.977,-.977,.072,-1.002,1,1,-.723,1],   // 0.74
 'fern-a':[-.994,-.994,.381,-1.003,.994,.994,-.053,1.001],   // 0.67
 'fern-b':[-.994,-.994,.331,-1.002,.984,.984,-1.005,1.019],   // 0.85
 'fir-c':[-.96,-.96,.992,-.758,.84,.84,-1.007,.289],   // 0.72
 'twigs':[-.4,-1,.4,-1,1,1,-1,1],   // whole: narrow at its root already
});
export const WHOLE=Object.freeze([-1,-1,1,-1,1,1,-1,1]);
const said=v=>Number.isInteger(v)?v+'.':String(v),rows=CELLS.flatMap(name=>{const c=CUT[name]??WHOLE;return [c.slice(0,4),c.slice(4)].map(q=>`vec4(${q.map(said).join(',')})`);});
export const CUT_GLSL=`
const vec4 trCut[${rows.length}]=vec4[${rows.length}](${rows.join(',')});
vec2 trCorner(int cell,int nth){vec4 c=trCut[cell*2+(nth>>1)];return (nth&1)==0?c.xy:c.zw;}
`;
/** The mesh of a block of bunches: which corner, which bunch. A corner of a cut card is told by its number, one of a whole card by where it is. */
export function cardMesh(block,cut=CARDS_CUT){
 const p=[],i=[];for(let k=0;k<block;k++){const o=k*4;if(cut)p.push(0,0,k,1,0,k,2,0,k,3,0,k);else p.push(-1,-1,k,1,-1,k,1,1,k,-1,1,k);i.push(o,o+1,o+2,o,o+2,o+3);}return {p,i};
}
