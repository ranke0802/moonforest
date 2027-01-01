// The hour and the weather on painted figures (user 2026-12-23: at half past ten at night the blossom trees, the people and the monsters were as bright as at
// ten in the morning). Their paint carries its own light and shade and takes none from the scene, so the light of the hour is laid over it here: the colour the
// theme gives trees and houses (remaster-theme.js), seen against the morning the figures were painted for, and a veil of rain, mist and cloud.
// A figure keeps part of its own brightness, so a face can still be told and a monster seen coming; scenery painted the same way (metadata.scenery) keeps none.
// Glowing eyes and magic are not touched. Caves have their own light: nothing here.
const MORNING=Object.freeze([1.06,1.03,.94]);
export const CHARACTER_AIR=Object.freeze({
 figure:.70,scenery:.97,           // how much of the hour's colour is taken
 closeUp:.55,                       // the same for a figure while a told scene is on
 rain:Object.freeze([.80,.86,.94]),mist:Object.freeze([.93,.95,.98]),cloud:Object.freeze([.93,.95,.98]),
 pale:Object.freeze({rain:.16,mist:.10,cloud:.05,night:.14}),   // colour lost
 // in the shade of a crown or a house (v03/look/figure-shade.js): what is left of red, green and blue as one sees it, and how much of that a figure takes while a told scene is on
 // (.74 .80 .90 on the first evening: skin went lilac, most of all in the snow; keeping green mid-way between red and blue keeps shade cool-slate, never violet)
 shade:Object.freeze([.795,.822,.848]),shadeTold:.75,
});
// what the shade takes, in linear light
const LOST=CHARACTER_AIR.shade.map(v=>1-v**2.2);
let sunOf=null;
/** fn(mesh or joint): whoever it belongs to, {sun: 0..1, air}, or null. null: nobody is asked. */
export function setFigureSun(fn){sunOf=fn;}
const NONE=Object.freeze([1,1,1,1]),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,known=new WeakMap(),H=[1,1,1];
// The four numbers for the shader (linear light, and the share of colour kept) at a state of the theme.
export function airOf(state,share,out=[1,1,1,1]){
 const air=CHARACTER_AIR,tint=state.airTint??state.sunTint,rain=clamp(state.rainIntensity??0),mist=clamp(state.fogIntensity??0),cloud=clamp((state.cloudIntensity??0)-Math.max(rain,mist)),night=clamp(state.skyNight??0),veil=Math.min(1,share*1.25);
 let h0=1+(tint[0]/MORNING[0]-1)*share,h1=1+(tint[1]/MORNING[1]-1)*share,h2=1+(tint[2]/MORNING[2]-1)*share;
 // Night moonlight on figures (FIX4 B3): never amplify blue past daylight (>1), and keep green above the red-blue midpoint
 // so cool moonlight reads silver-blue rather than violet/lilac on painted skin without altering any skin texture.
 if(night>.55&&share<.85&&h2>h0){
  const nCool=clamp((night-.55)/.35),cap=1-.06*night;
  if(h2>cap)h2=cap;if(h1>cap)h1=cap;if(h0>cap)h0=cap;
  const mid=.2126*h0+.7152*h1+.0722*h2;
  h0+=(mid-h0)*.24*nCool;h2+=(mid-h2)*.30*nCool;
  const silverG=h0+(h2-h0)*.56;if(silverG>h1)h1+=(silverG-h1)*nCool;
 }
 H[0]=h0;H[1]=h1;H[2]=h2;
 for(let i=0;i<3;i++){const weather=(1+(air.rain[i]-1)*rain*veil)*(1+(air.mist[i]-1)*mist*veil)*(1+(air.cloud[i]-1)*cloud*veil);out[i]=Math.pow(Math.max(.02,H[i]*weather),2.2);}
 out[3]=1-(air.pale.rain*rain+air.pale.mist*mist+air.pale.cloud*cloud+air.pale.night*night)*veil;return out;
}
// Read for every drawn mesh; worked out again only when the hour or the weather has moved.
export function characterAir(scene,mesh){
 const metadata=scene.metadata,state=metadata?.v03Remaster;if(!state?.active||state.mapId==='witch-cave'||mesh?.metadata?.forgeToon===true||metadata.characterAirOff)return NONE;
 let row=known.get(state);if(!row){row={r:-1,g:-1,b:-1,w:-1,n:-1,told:false,figure:[1,1,1,1],scenery:[1,1,1,1]};known.set(state,row);}
 const tint=state.airTint??state.sunTint,w=(state.rainIntensity??0)+4*(state.fogIntensity??0)+16*(state.cloudIntensity??0),told=metadata.toldScene===true;
 if(row.r!==tint[0]||row.g!==tint[1]||row.b!==tint[2]||row.w!==w||row.n!==state.skyNight||row.told!==told){row.r=tint[0];row.g=tint[1];row.b=tint[2];row.w=w;row.n=state.skyNight;row.told=told;airOf(state,told?CHARACTER_AIR.closeUp:CHARACTER_AIR.figure,row.figure);airOf(state,CHARACTER_AIR.scenery,row.scenery);}
 const base=mesh?.metadata?.scenery===true?row.scenery:row.figure;if(sunOf===null||!mesh)return base;   // (a horse that stands and waits takes the whole hour, as the trees do)
 const who=sunOf(mesh);if(!who||!(who.sun<.996))return base;
 const own=who.air??=new Float32Array(4),k=(1-who.sun)*(told?CHARACTER_AIR.shadeTold:1);for(let i=0;i<3;i++)own[i]=base[i]*(1-LOST[i]*k);own[3]=base[3];return own;
}
export const AIR_CODE='finalDiffuse = mix(vec3(dot(finalDiffuse,vec3(.2126,.7152,.0722))),finalDiffuse,characterAir.w)*characterAir.rgb;';
