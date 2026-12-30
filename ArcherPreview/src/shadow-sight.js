import {fastSwitch} from './fast-switch.js';

// Who looks at a shadow map, and how deep the ground lies that its shadows fall on. 2026-12-30.
//
// The moving shadow map is drawn anew for every picture, for everybody in the light's box: 56 metres and more around her. On the plains 22 of 37 casters stood
// beside or behind the picture (a horse of 16,700 corners, the wagon in six parts, bushes, trees), and for most of them not even the end of their shadow comes into it.
// draw-lane.js (gather) leaves out those of whom that is certain: the round space around the caster, drawn along the light down to three metres below the lowest
// ground, stays beyond one side of what the camera sees. Every point a shadow can reach lies in that space; nothing seen can be darkened by it, and the picture is
// the same to the last value. Not asked for casters whose space is not to be trusted (thin instances, always chosen), with more than one camera, while another
// target shows the world (a mirror), or when a map serves more than one picture. Off: ?fast-shadowsight=0 (or ?fast=0).
export const SIGHT=Symbol('who looks at this shadow map');
// generator[MOVERS]() : the casters of its map that are not in the still one, before anybody asks whether they stand in the light's box; or null, then the map's own list counts.
// {list, at, ball: the sphere of those that rest (shadow-caster-table.js), asks(mesh): does it stand in the box, more: further ones that are not asked}
export const MOVERS=Symbol('who may throw a shadow into this map');
// On the two listeners before a draw into a shadow map (village-shadow-fade.js): on the second one, what both do together for (mesh, program, the values the program has).
export const SHADE_STEP=Symbol('the same for one who knows the program');
let on=fastSwitch('shadowsight',value=>{on=value;});
export const shadowSightOn=()=>on;
export function setShadowSight(value){on=!!value;}
/** lowest: gives the height below which nothing gets a shadow (metres). */
export function watchShadows(generator,lowest){if(generator)generator[SIGHT]={lowest};}

// The lowest ground in the box of the light: looked at again when the box has moved (about every three metres), a grid of 9 by 9 heights, and three metres below
// the lowest of them for what lies between.
export function lowestGround(lighting,heightAt){
 let x=NaN,z=NaN,size=NaN,low=-1e4;
 return ()=>{
  const focus=lighting.focus,wide=lighting.key.shadowFrustumSize;if(focus._x===x&&focus._z===z&&wide===size)return low;
  x=focus._x;z=focus._z;size=wide;let least=Infinity;const reach=wide*.75;
  for(let i=0;i<9;i++)for(let k=0;k<9;k++){const y=heightAt(x+(i-4)/4*reach,z+(k-4)/4*reach);if(y<least)least=y;}
  return low=Number.isFinite(least)?least-3:-1e4;
 };
}
