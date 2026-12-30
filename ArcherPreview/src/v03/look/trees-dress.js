// What the crowns wear: five tones a kind and season, written as they look on the screen on a clear morning (ten o'clock, the hour the game's figures were painted for):
//   deep (between the clumps) · shade · turned to the light half · facing the light · the sun behind the leaf.
// Hour and weather come in as the share of that morning's light there is now (sky-light.js), so night, evening and rain are right by themselves.
import {DRESSES,TONES,BARKS} from './trees-glsl.js';
import {PALETTE as T} from './trees-palette.js';
export const DRESS=Object.freeze(['oak','lime','birch','beech','young','fir','cherry','bush','fern','sick','litter','cherrytwig']);
export const DRESS_AT=Object.freeze(Object.fromEntries(DRESS.map((n,i)=>[n,i])));
// Bark, five tones each, laid out after photographs of stems (Wikimedia Commons, looked at only): the ground of a furrow · turned away from the sun (cool) · the bark itself · where the sun lies on it (warm) ·
// what is of another colour in it: the ochre lenses of a cherry, the red-brown under a spruce's shingles, the lichen of a beech. The same order as BARK_NAMES (trees-grow.js).
export const BARK_TONES=5;
const B=[['#2b241d','#574c40','#7f6f58','#b3a07c','#8d8a6c'],['#39322a','#5e564a','#83745e','#b3a07f','#8c8a70'],['#34322f','#9a9b99','#cfccc0','#f3efe2','#3a3733'],['#30241f','#574c48','#80716a','#aa9a8c','#8f6044'],['#2b2422','#565250','#7f776f','#b0a698','#a5744c'],['#322d28','#66605a','#8b8172','#bcb09a','#8c8a74'],['#4b4b45','#6f7069','#96948a','#c4c0b0','#c9c9b6'],
 // what grows on every bark, whatever its kind: moss in four tones, and the earth at its foot
 ['#2c2d17','#474923','#666633','#8a8547','#5d4c39']];
// From the screen back to linear light, undoing lkShow() at the morning's exposure 1.17 and contrast 1.08.
export function unshow(d){let g=d;for(let i=0;i<6;i++)g-=(g*.92+g*g*(3-2*g)*.08-d)/(.92+.48*g*(1-g));return Math.pow(Math.max(0,g),2.2)/1.17;}
const linear=hex=>[1,3,5].map(i=>unshow(parseInt(hex.slice(i,i+2),16)/255));
// The light of that morning (sky-light.js colours() at ten o'clock, clear).
export const MORNING=Object.freeze({sun:Object.freeze([.870,.551,.256]),sky:Object.freeze([.335,.559,.652])});
const SEASONS=['spring','summer','autumn','winter'],PAINT={},WOOD=B.map(row=>row.map(linear));
for(const season of SEASONS){const all=PAINT[season]=new Float32Array(DRESSES*TONES*3);DRESS.forEach((name,d)=>T[name][season].forEach((hex,t)=>all.set(linear(hex),(d*TONES+t)*3)));}
const hour=new Float32Array(9),petals=new Float32Array(9);
/** Writes the tones of the hour. sun, sky: Color3 of now (linear). bloom: the cherries stand in blossom, whatever the season of the rest. */
export function dressForHour(tones,barks,season,sun,sky,bloom=false){
 const a=PAINT[season]??PAINT.summer,cherry=DRESS_AT.cherry,s=[sun.r,sun.g,sun.b],k=[sky.r,sky.g,sky.b];
 const share=hour;for(let i=0;i<3;i++){const day=MORNING.sun[i]+MORNING.sky[i];share[i]=k[i]/MORNING.sky[i];share[3+i]=(s[i]*.62+k[i])/(MORNING.sun[i]*.62+MORNING.sky[i]);share[6+i]=(s[i]+k[i])/day;}
 // Blossom is all but white: it would take the whole red of an evening and turn to coral. A third of the hour's colour is taken back, none of its brightness.
 for(let o=0;o<9;o+=3){const m=.30*hour[o]+.55*hour[o+1]+.15*hour[o+2];for(let i=0;i<3;i++)petals[o+i]=m+(hour[o+i]-m)*.66;}
 for(let d=0;d<DRESSES;d++)for(let t=0;t<TONES;t++)for(let i=0;i<3;i++){const o=(d*TONES+t)*3+i,share=d===cherry&&(bloom||season==='spring')?petals:hour,p=d===cherry&&bloom?PAINT.spring[o]:d===cherry&&season==='spring'?PAINT.summer[o]:a[o];tones[o]=p*(t<2?share[i]:t===2?share[3+i]:t===3?share[6+i]:.25*share[6+i]+.75*Math.min(1.35,s[i]/MORNING.sun[i]));}
 // Wood stays wood under a red or a blue sky: more than half of the hour's colour is taken back from it, none of its brightness (violet stems beyond the village gate at half past five and in the shade of the forest, seen 2026-12-30).
 for(let o=0;o<9;o+=3){const m=.30*share[o]+.55*share[o+1]+.15*share[o+2];for(let i=0;i<3;i++)share[o+i]=m+(share[o+i]-m)*.42;}
 for(let w=0;w<=BARKS;w++)for(let t=0;t<BARK_TONES;t++)for(let i=0;i<3;i++)barks[(w*BARK_TONES+t)*3+i]=WOOD[w][t][i]*(t<2?share[i]:t===3?share[6+i]:(share[i]+share[3+i])*.5);
}
