// What the crowns wear: five tones a kind and season, written as they look on the screen on a clear morning (ten o'clock, the hour the game's figures were painted for):
//   deep (between the clumps) · shade · turned to the light half · facing the light · the sun behind the leaf.
// Hour and weather come in as the share of that morning's light there is now (sky-light.js), so night, evening and rain are right by themselves.
import {DRESSES,TONES,BARKS} from './trees-glsl.js';
import {PALETTE as T} from './trees-palette.js';
export const DRESS=Object.freeze(['oak','lime','birch','beech','young','fir','cherry','bush','fern','sick','litter','spare']);
export const DRESS_AT=Object.freeze(Object.fromEntries(DRESS.map((n,i)=>[n,i])));
// Trunks: grooves and shade, the bark itself, where the sun lies on it. The same order as the bark cells (trees-grow.js CELLS).
const B=[['#40342a','#6f5a42','#a48a63'],['#443d34','#78694f','#a99775'],['#5d5b55','#b3aea0','#ece6d8'],['#3b2d24','#6b4d35','#9c7650'],['#45382f','#6b574a','#9a8675'],['#413b34','#756a5a','#a89c86'],['#4d4c45','#86847a','#bdb9aa']];
// From the screen back to linear light, undoing lkShow() at the morning's exposure 1.17 and contrast 1.08.
export function unshow(d){let g=d;for(let i=0;i<6;i++)g-=(g*.92+g*g*(3-2*g)*.08-d)/(.92+.48*g*(1-g));return Math.pow(Math.max(0,g),2.2)/1.17;}
const linear=hex=>[1,3,5].map(i=>unshow(parseInt(hex.slice(i,i+2),16)/255));
// The light of that morning (sky-light.js colours() at ten o'clock, clear).
export const MORNING=Object.freeze({sun:Object.freeze([.870,.551,.256]),sky:Object.freeze([.335,.559,.652])});
const SEASONS=['spring','summer','autumn'],PAINT={},WOOD=B.map(row=>row.map(linear));
for(const season of SEASONS){const all=PAINT[season]=new Float32Array(DRESSES*TONES*3);DRESS.forEach((name,d)=>T[name][season].forEach((hex,t)=>all.set(linear(hex),(d*TONES+t)*3)));}
const share=new Float32Array(9);
/** Writes the tones of the hour. sun, sky: Color3 of now (linear). bloom: the cherries stand in blossom, whatever the season of the rest. */
export function dressForHour(tones,barks,season,sun,sky,bloom=false){
 const a=PAINT[season]??PAINT.summer,cherry=DRESS_AT.cherry,s=[sun.r,sun.g,sun.b],k=[sky.r,sky.g,sky.b];
 for(let i=0;i<3;i++){const day=MORNING.sun[i]+MORNING.sky[i];share[i]=k[i]/MORNING.sky[i];share[3+i]=(s[i]*.62+k[i])/(MORNING.sun[i]*.62+MORNING.sky[i]);share[6+i]=(s[i]+k[i])/day;}
 for(let d=0;d<DRESSES;d++)for(let t=0;t<TONES;t++)for(let i=0;i<3;i++){const o=(d*TONES+t)*3+i,p=d===cherry&&bloom?PAINT.spring[o]:d===cherry&&season==='spring'?PAINT.summer[o]:a[o];tones[o]=p*(t<2?share[i]:t===2?share[3+i]:t===3?share[6+i]:.25*share[6+i]+.75*Math.min(1.35,s[i]/MORNING.sun[i]));}
 for(let w=0;w<BARKS;w++)for(let t=0;t<3;t++)for(let i=0;i<3;i++)barks[(w*3+t)*3+i]=WOOD[w][t][i]*(t===0?share[i]:t===1?(share[i]+share[3+i])*.5:share[6+i]);
}
