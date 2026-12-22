// Elena's ring in the witch's cave (0.4, red-team report 2026-12-22: "the floor reads flat and the light is even").
// Away from its lanterns it had one light, brightness 47 to 54 of 255 from wall to wall. It now has a shape: the fighting circle under
// the moon, a dark band between it and the rock, warm mouths where the two roads come in and cold light at the altar.
// - The light is baked into the cave's own painted light map (cave-painted-light-runtime.js, 1.1 m a texel) while the
//   cave is prepared: no light, texture, pass or work per frame is added.
// - The carved edge is a few lines in the floor shader that is already there (witch-cave-surfaces.js), only read inside
//   the ring: grooves darken the stone, they carry no colour, so a warning on the floor stays the only coloured thing.
// Numbers are linear light; the floor shows their 1/2.2 power (a half is drawn as .73).
import {CAVE_BOSS} from '../witch-cave-layout.js';

export const ARENA_LIGHT=Object.freeze({
 x:CAVE_BOSS.x,z:CAVE_BOSS.z,
 pool:1.30,poolRadius:8,                       // the middle of the circle, fading out to poolRadius
 circle:10.2,wall:13.4,shade:.52,              // from the circle outwards the light falls to `shade`
 reach:17.5,fade:21.5,                         // the rock behind keeps the dark and lets it go by `fade`
 mouths:Object.freeze([Object.freeze({x:15,z:-27.9,r:8}),Object.freeze({x:37.9,z:-19.6,r:7.5})]),
 warm:Object.freeze([.50,.335,.175]),warmth:.72,
 altar:Object.freeze({x:29,z:-39.5,r:9.5}),cold:Object.freeze([.20,.37,.66]),coldness:.85,
 least:Object.freeze([.085,.100,.170]),        // nothing in the ring is darkened below this: as dark as the road outside
});
export const ARENA_FLOOR=Object.freeze({edge:11.6,inner:5.8,joints:14,groove:.07,depth:.36,lip:.20,outside:.86,from:18,gone:42});

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// rgb: the light at x,z so far (linear, 0..1), changed in place. Outside `fade` it is left exactly as it was.
export function arenaLight(x,z,rgb){
 const A=ARENA_LIGHT,d=Math.hypot(x-A.x,z-A.z);if(d>=A.fade)return rgb;
 const here=1-smooth(A.reach,A.fade,d),pool=1+(A.pool-1)*(1-smooth(0,A.poolRadius,d)),band=1-(1-A.shade)*smooth(A.circle,A.wall,d);
 const shape=1+(pool*band-1)*here;
 let warm=0;for(const mouth of A.mouths)warm=Math.max(warm,1-smooth(0,mouth.r,Math.hypot(x-mouth.x,z-mouth.z)));
 const cold=(1-smooth(0,A.altar.r,Math.hypot(x-A.altar.x,z-A.altar.z)))*A.coldness*here;warm*=A.warmth*here;
 for(let i=0;i<3;i++){
  let v=rgb[i]*shape;v+=(A.warm[i]-v)*warm;v+=(A.cold[i]-v)*cold;
  rgb[i]=Math.max(v,Math.min(rgb[i],A.least[i])*here);
 }
 return rgb;
}

const f=v=>v.toFixed(4);
// Fragment code for the cave floor, where `color` is its display colour, `damp` its stone pattern (0..1).
export const ARENA_FLOOR_GLSL=`
 vec2 arenaAt=vPositionW.xz-vec2(${f(ARENA_LIGHT.x)},${f(ARENA_LIGHT.z)});
 float arenaOut=length(arenaAt);
 if(arenaOut<${f(CAVE_BOSS.r+2)}){
  float arenaEye=length(vPositionW-vEyePosition.xyz);
  // Grooves soften with distance instead of flickering, and are gone before they are finer than a pixel.
  float arenaSoft=.03+.007*arenaEye,arenaFade=1.-smoothstep(${f(ARENA_FLOOR.from)},${f(ARENA_FLOOR.gone)},arenaEye);
  float arenaRim=1.-smoothstep(${f(ARENA_FLOOR.groove)},${f(ARENA_FLOOR.groove)}+arenaSoft,abs(arenaOut-${f(ARENA_FLOOR.edge)}));
  float arenaRound=1.-smoothstep(${f(ARENA_FLOOR.groove*.6)},${f(ARENA_FLOOR.groove*.6)}+arenaSoft,abs(arenaOut-${f(ARENA_FLOOR.inner)}));
  float arenaTurn=fract(atan(arenaAt.y,arenaAt.x)*${f(ARENA_FLOOR.joints/(2*Math.PI))});
  float arenaSide=min(arenaTurn,1.-arenaTurn)*arenaOut*${f(2*Math.PI/ARENA_FLOOR.joints)};
  float arenaJoint=(1.-smoothstep(${f(ARENA_FLOOR.groove*.5)},${f(ARENA_FLOOR.groove*.5)}+arenaSoft,arenaSide))*step(${f(ARENA_FLOOR.inner)},arenaOut)*step(arenaOut,${f(ARENA_FLOOR.edge)});
  float arenaCut=max(arenaRim,max(arenaRound*.7,arenaJoint*.55))*(.65+.35*damp)*arenaFade;
  float arenaLip=(1.-smoothstep(.0,.10+arenaSoft,abs(arenaOut-${f(ARENA_FLOOR.edge-.24)})))*arenaFade;
  color.rgb*=(1.-${f(ARENA_FLOOR.depth)}*arenaCut)*(1.+${f(ARENA_FLOOR.lip)}*arenaLip)*mix(1.,${f(ARENA_FLOOR.outside)},smoothstep(${f(ARENA_FLOOR.edge)},${f(ARENA_FLOOR.edge+.7)},arenaOut));
 }
`;
