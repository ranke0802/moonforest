// How wet somebody is, and how he dries again (0.4, 2026-12-30; the author: "물에 들어가거나 비에 젖으면 자연스럽게 젖도록 하고 싶음", "일정 시간 지나면 마르고").
//
// Numbers only: no engine, no figure, no clock. Whoever stands in rain or water has one state, and step() brings it on by so many seconds of what is about him now, the "sky":
//   rain 0..1 how hard it falls     cover 0..1 roof or crown over him     deep metres of water he stands in     spray 0..1 he has just rolled, fallen or landed in it
//   sun 0..1     night 0..1     fire 0..1 how near a fire burns     speed metres a second
// The state is what the paint reads (wet-shade.js), and it is the whole of it:
//   rain  0..1  how far the rain has come down over him: hair and shoulders at a tenth, the hems at 1
//   dry   0..1  how far that has dried again, from above
//   line  m     above his soles, up to where water has come and what his clothes have drawn up since
//   airy  0..1  how far that has dried: the edge grows soft and sinks
//   fresh 0..1  what still runs and drips: small lights, drops
//   weight 0..1 how heavy it hangs: cape, skirt and hair swing less (wet-figures.js weightOf)
// It never jumps: rain that begins again over somebody half dry makes him as wet as he was, from where he is.

export const WET=Object.freeze({
 soak:25,again:9,                      // seconds of full rain from dry to soaked; until what had begun to dry is as wet as before. Half the rain, twice the time
 drawn:.044,draw:7,rise:3.4,           // metres that cloth draws up above the water, the seconds it takes; metres a second at which the line goes up with the water
 up:1.1,wait:9,                        // seconds until water runs on him, and until it has run off: before that hardly anything dries
 dry:96,                               // seconds from soaked to dry, standing in the shade on a mild day
 sun:1.35,night:.8,run:1.2,runs:2.4,   // how many times as fast; from so many metres a second he "runs"
 fire:3,damp:.75,                      // beside a fire; under a roof while it rains
 thrown:.62,high:.26,                  // who rolls in water: as if so much rain had come down on him, and the line so many metres higher
});
const {min,max}=Math,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

export const wetState=()=>({rain:0,dry:0,line:0,airy:0,drawn:0,fresh:0,weight:0});
export const openSky=()=>({rain:0,cover:0,deep:0,spray:0,sun:0,night:0,fire:0,speed:0});
export const isWet=s=>s.rain>0||s.line>0;
export function dryOut(s){s.rain=s.dry=s.line=s.airy=s.drawn=s.fresh=s.weight=0;return s;}
/** How many times as fast somebody dries here as in the shade on a mild day. */
export function dryingPace(sky){return (1+(WET.sun-1)*clamp(sky.sun))*(1+(WET.night-1)*clamp(sky.night))*(sky.speed>WET.runs?WET.run:1)*(1+(WET.fire-1)*clamp(sky.fire))*(sky.rain>.1?WET.damp:1);}
/** What of the rain reaches him. */
export const falling=sky=>clamp(sky.rain)*(1-clamp(sky.cover));

export function step(s,sky,dt){
 if(!(dt>0))return s;
 const falls=falling(sky),rained=falls>.02,wades=sky.deep>.012;
 if(rained){s.rain=min(1,s.rain+falls*dt/WET.soak);s.dry=max(0,s.dry-falls*dt/WET.again);}
 if(sky.spray>.05){const to=WET.thrown*clamp(sky.spray);if(s.rain<to||s.dry>0){s.rain=max(s.rain,min(to,s.rain+dt*2.6));s.dry=max(0,s.dry-dt*2.6);}}
 if(wades){
  s.drawn=min(1,s.drawn+dt/WET.draw);const to=sky.deep+WET.drawn*(.2+.8*s.drawn)+WET.high*clamp(sky.spray);
  if(s.line<to)s.line=min(to,s.line+dt*WET.rise);s.airy=max(0,s.airy-dt/1.6);
 }
 // what runs on him: at once in the water, in the rain as soon as there is enough of it
 const run=max(rained?min(1,.35+.8*falls)*min(1,s.rain*6):0,wades?1:0,clamp(sky.spray));
 s.fresh=run>s.fresh?min(run,s.fresh+dt/WET.up):max(run,s.fresh-dt/WET.wait);
 if(!rained&&s.rain>0||!wades&&s.line>0){
  const go=dt*dryingPace(sky)*(1-.9*s.fresh)/WET.dry;
  // a few drops on the shoulders are gone sooner than what is soaked through
  if(!rained&&s.rain>0){s.dry+=go/(.42+.58*s.rain);if(s.dry>=1)s.rain=s.dry=0;}
  if(!wades&&s.line>0){s.airy+=go/(.55+.45*min(1,s.line/.4));if(s.airy>=1)s.line=s.airy=s.drawn=0;}
 }
 if(!isWet(s))s.fresh=run>0?s.fresh:max(0,s.fresh-dt/WET.up);
 s.weight=max(s.rain*(1-s.dry),.45*min(1,s.line/.4)*(1-s.airy));
 return s;
}
/** Somebody was out of sight for so long: the same as if one had looked on, in a few strides. Nothing of it is seen. */
export function leap(s,sky,seconds){const t=min(seconds,900);if(t>0)for(let i=0;i<12;i++)step(s,sky,t/12);return s;}
/** How somebody is who is met here for the first time: he has stood in this rain for a while, or is dry. */
export function settle(s,sky){dryOut(s);const falls=falling(sky);if(falls>.05){s.rain=clamp(falls*1.5);s.fresh=min(1,.35+.8*falls);}if(sky.deep>.012){s.line=sky.deep+WET.drawn;s.drawn=1;s.fresh=1;}s.weight=max(s.rain,.45*min(1,s.line/.4));return s;}

// ---- where on him. The same numbers make the text of the shader (wet-shade.js), so that what is tested here is what is seen.
// It goes evenly (main, 2026-12-30, 12:53: the last dry places had stood out as white patches with hard edges): one wide soft front from the crown down, moved a little by slow broad waves that stick to the body, brings two
// thirds of the darkness; the rest comes slowly all over. So nothing that is still dry is ever much brighter than what is beside it. Single drops are seen only in the first seconds.
// way: how far down a place is, 0 the crown of the head .. 1 the soles (arms that a model holds out count on beyond the shoulder: hanging, they are lower). up: how much it faces up in the pose it was built in, -1..1.
// low: the slow waves, -1..1. thin: how much sooner than the rest it dries (hem, sleeve ends, shoulders), less than 0: later (belt). fold: 0..1 the hollows of the painted folds. tongue, thread, spot: three of the noises
// of the picture (wet-shade.js grain), 0..1; only the edge of the water and the first drops are made of them.
export const WHERE=Object.freeze({
 // the front: when it is at a place, and over how much of the rain it passes there; how much of the darkness it brings; the rest, from and to
 start:.115,way:.42,up:.07,low:.042,soft:.10,front:.66,rest:.10,late:.20,full:.80,
 // single drops: how dark, and until when
 spot:.50,spotUp:.045,spotFrom:.09,spotTo:.24,
 // drying: from so far on, later below and in the hair and the folds; how wide; at the beginning nothing goes at once, at the end nothing is left
 first:.30,below:.12,hair:.30,fold:.12,wave:.07,edge:.26,end:1.10,
 // the edge of the water, metres; from which part of its drying on it fades altogether
 rag:.052,thread:.016,line:.011,airy:.10,sink:.62,gone:.50,
});
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},{sin}=Math;
/** Slow broad waves that never repeat on him, -1..1: across three hands wide, down much longer. x beside, h up, z ahead, metres. */
export const lowWave=(x,h,z)=>.62*sin(11.3*x+1.9*h+6.1*z+1.2*sin(-5.1*x+2.2*h+8.3*z))+.38*sin(-7.9*x+3.1*h+10.3*z+2.1);
/** What dries sooner (more than 0) and later: the end of a sleeve, the hem of a long skirt, what faces up; the belt. out: metres beside the body beyond the shoulder. */
export const thinOf=(way,up,out)=>.10*max(0,up)+.10*smooth(.02,.08,out)*smooth(.44,.56,way)*(1-smooth(.62,.75,way))+.09*smooth(.66,.79,way)*(1-smooth(.81,.92,way))-.13*(1-smooth(0,.13,Math.abs(way-.405)));
/** How wet a place is, 0..1; h: metres above the soles. */
export function wetAt(s,{way,up=0,h=1,low=0,thin=0,fold=0,tongue=.5,patch=.5,thread=.5,spot=0,hair=0}){
 const w=WHERE,at=max(w.soft,w.start+w.way*way-w.up*up+w.low*low),r=s.rain;let a=0;
 if(r>0){
  a=smooth(at-w.soft,at+w.soft,r)*(w.front+(1-w.front)*smooth(w.rest+w.late*way,w.full+w.late*way,r));
  a=max(a,w.spot*smooth(.45,.80,spot)*smooth(0,w.spotUp,r)*(1-smooth(w.spotFrom,w.spotTo,r)));
  if(s.dry>0){const from=max(w.edge,min(w.end-w.edge,w.first+w.below*way+w.hair*hair+w.fold*fold-thin+w.wave*low));a*=1-smooth(from-w.edge,from+w.edge,s.dry*w.end);}
 }
 if(!(s.line>0))return a;
 const line=s.line*(1-w.sink*s.airy)+w.rag*(tongue-.5)+w.thread*(thread-.5),soft=w.line+w.airy*s.airy;
 return max(a,(1-smooth(line-soft,line+soft,h))*(1-smooth(w.gone,w.gone+.25,s.airy*(.75+.5*patch))));
}
