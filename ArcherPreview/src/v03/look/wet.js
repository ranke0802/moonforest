// How wet somebody is, and how he dries again (0.4, 2026-12-30; the author: "물에 들어가거나 비에 젖으면 자연스럽게 젖도록 하고 싶음", "일정 시간 지나면 마르고").
//
// Numbers only: no engine, no figure, no clock. Whoever stands in rain or water has one state, and step() brings it on by so many seconds of what is about him now, the "sky":
//   rain 0..1 how hard it falls     cover 0..1 roof or crown over him     deep metres of water he stands in     spray 0..1 he has just rolled, fallen or landed in it
//   sun 0..1     night 0..1     fire 0..1 how near a fire burns     speed metres a second
//   snow 0..1 how thick it snows     shake 0..1.5 in the moment he turns or stops short, is hit or strikes
// The state is what the paint reads (wet-shade.js), and it is the whole of it:
//   rain  0..2  how much rain has come down on him: 1 is what soaks linen, 2 what soaks wool
//   dry   0..2  how far that has dried again: 1 linen, 2 wool
//   line  m     above his soles, up to where water has come and what his clothes have drawn up since
//   airy  0..1  how far that has dried: the edge grows soft and sinks
//   fresh 0..1  what still runs and drips: small lights, drops
//   weight 0..1 how heavy it hangs: cape, skirt and hair swing less (wet-figures.js weightOf)
//   snow  0..1  how much snow lies on him: flakes one by one, then white on crown, hood and shoulders. What melts of it goes into the cloth as so much rain
// It never jumps: rain that begins again over somebody half dry makes him as wet as he was, from where he is.

export const WET=Object.freeze({
 soak:25,again:11,                     // seconds of full rain until linen is soaked (wool takes twice as long: `rain` goes on to 2); until what had begun to dry is as wet as before. Half the rain, twice the time
 drawn:.044,draw:7,rise:3.4,           // metres that cloth draws up above the water in the middle (in the folds more, wet-shade.js), the seconds it takes; metres a second at which the line goes up with the water
 up:1.1,wait:20,                       // seconds until water runs on him, and until it has run off: before that hardly anything dries
 dry:150,                              // seconds from soaked to dry for linen in the shade on a mild day (wool twice as long: `dry` goes on to 2)
 sun:1.5,night:.72,run:1.2,runs:2.4,   // how many times as fast; from so many metres a second he "runs"
 fire:4.4,damp:.75,                    // beside a fire; under a roof while it rains
 thrown:.62,high:.26,                  // who rolls in water: as if so much rain had come down on him, and the line so many metres higher
 heavy:.4,                             // so much of its swing is lost to cloth that is soaked
 snows:50,walks:.78,trots:.24,         // seconds of thick snowfall until it lies on crown and shoulders; how much of that stays on who walks, on who runs
 off:.62,slides:3.5,                   // what a short turn throws off; the seconds in which it falls from who begins to run
 melts:20,thaws:170,keeps:420,         // seconds until it is gone under a roof or by a fire; in the open, from his own warmth; the same while more comes down
 soaks:.55,least:.22,most:.80,         // so much rain is all of it, melted into the cloth; and no wetter than this does it make him: in the open cold, under a roof
});
const {min,max}=Math,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

export const wetState=()=>({rain:0,dry:0,line:0,airy:0,drawn:0,fresh:0,weight:0,snow:0});
export const openSky=()=>({rain:0,cover:0,deep:0,spray:0,sun:0,night:0,fire:0,speed:0,snow:0,shake:0});
export const isWet=s=>s.rain>0||s.line>0;
export function dryOut(s){s.rain=s.dry=s.line=s.airy=s.drawn=s.fresh=s.weight=s.snow=0;return s;}
/** How many times as fast somebody dries here as in the shade on a mild day. */
export function dryingPace(sky){return (1+(WET.sun-1)*clamp(sky.sun))*(1+(WET.night-1)*clamp(sky.night))*(sky.speed>WET.runs?WET.run:1)*(1+(WET.fire-1)*clamp(sky.fire))*(sky.rain>.1?WET.damp:1);}
/** What of the rain reaches him. */
export const falling=sky=>min(2.5,max(0,sky.rain))*(1-clamp(sky.cover));   // 1 is full rain; a downpour may be more: then everything goes quicker
/** Snow on him, before the rain has its turn: it settles, is thrown off, slides off who runs, and melts into the cloth. */
function snowed(s,sky,falls,dt){
 const flakes=clamp(sky.snow)*(1-clamp(sky.cover)),v=sky.speed,holds=v<.3?1:v<1.5?1+(WET.walks-1)*(v-.3)/1.2:WET.walks+(WET.trots-WET.walks)*clamp((v-1.5)/(WET.runs+.8-1.5));
 if(flakes>.02&&s.snow<holds)s.snow=min(holds,s.snow+dt*flakes/WET.snows);
 if(!(s.snow>0))return;
 if(sky.shake>0)s.snow*=1-min(.9,WET.off*sky.shake);
 if(s.snow>holds)s.snow=max(holds,s.snow-dt/WET.slides);
 // rain takes it away as quickly as a roof does; what stands in water is washed clean from below, which nobody sees
 const warm=max(clamp(sky.fire)*1.6,clamp(sky.cover)*(flakes>.02?0:1),min(1,falls*1.5))/WET.melts,melt=min(s.snow,dt*max(warm,flakes>.02?1/WET.keeps:(.6+.8*clamp(sky.sun))/WET.thaws));
 s.snow-=melt;if(s.snow<.004&&flakes<=.02)s.snow=0;
 // (what is damp from it dries only when hardly any is left to melt)
 const most=WET.least+(WET.most-WET.least)*min(1,warm*WET.melts);if(s.rain<most){s.rain=min(most,s.rain+melt*WET.soaks);s.dry=max(0,s.dry-melt*WET.soaks*WET.soak/WET.again);}
}

export function step(s,sky,dt){
 if(!(dt>0))return s;
 const falls=falling(sky),rained=falls>.02,wades=sky.deep>.012;if(s.snow>0||sky.snow>.02)snowed(s,sky,falls,dt);
 if(rained){s.rain=min(2,s.rain+falls*dt/WET.soak);s.dry=max(0,s.dry-falls*dt/WET.again);}
 if(sky.spray>.05){const to=WET.thrown*clamp(sky.spray);if(s.rain<to||s.dry>0){s.rain=max(s.rain,min(to,s.rain+dt*2.6));s.dry=max(0,s.dry-dt*2.6);}}
 if(wades){
  s.drawn=min(1,s.drawn+dt/WET.draw);const to=sky.deep+WET.drawn*(.2+.8*s.drawn)+WET.high*clamp(sky.spray);
  if(s.line<to)s.line=min(to,s.line+dt*WET.rise);s.airy=max(0,s.airy-dt/1.6);
 }
 // what runs on him: at once in the water, in the rain as soon as there is enough of it
 const run=max(rained?min(1,.35+.8*falls)*min(1,s.rain*6):0,wades?1:0,clamp(sky.spray));
 s.fresh=run>s.fresh?min(run,s.fresh+dt/WET.up):max(run,s.fresh-dt/WET.wait);
 if(!rained&&s.rain>0||!wades&&s.line>0){
  const go=dt*dryingPace(sky)*(1-.9*s.fresh*s.fresh)*(1-.85*min(1,s.snow*5))/WET.dry;
  // a few drops on the shoulders are gone sooner than what is soaked through
  if(!rained&&s.rain>0){s.dry+=go/(.42+.58*min(1,s.rain));if(s.dry>=(s.rain>.6?2:1))s.rain=s.dry=0;}
  if(!wades&&s.line>0){s.airy+=go/(.55+.45*min(1,s.line/.4));if(s.airy>=1)s.line=s.airy=s.drawn=0;}
 }
 if(!isWet(s))s.fresh=run>0?s.fresh:max(0,s.fresh-dt/WET.up);
 s.weight=max(min(1,s.rain)*max(0,1-s.dry),.45*min(1,s.line/.4)*(1-s.airy));
 return s;
}
/** Somebody was out of sight for so long: the same as if one had looked on, in a few strides. Nothing of it is seen. */
export function leap(s,sky,seconds){const t=min(seconds,900);if(t>0)for(let i=0;i<12;i++)step(s,sky,t/12);return s;}
/** How somebody is who is met here for the first time: he has stood in this rain for a while, or is dry. */
export function settle(s,sky){dryOut(s);const falls=falling(sky);if(sky.snow>.05&&falls<=.05)s.snow=.55*clamp(sky.snow)*(1-clamp(sky.cover))*(sky.speed>WET.runs?WET.trots:1);if(falls>.05){s.rain=min(2,falls*3);s.fresh=min(1,.35+.8*falls);}if(sky.deep>.012){s.line=sky.deep+WET.drawn;s.drawn=1;s.fresh=1;}s.weight=max(min(1,s.rain),.45*min(1,s.line/.4));return s;}

// ---- where on him. The same numbers make the text of the shader (wet-shade.js), so that what is tested here is what is seen.
// As real cloth does it (the author, 2026-12-30, 13:45). RAIN: single drops first, most of half a centimetre to a good one, where most of it falls (wet-body.js `rain`). A drop is dark and sharp in its first second; it spreads,
// its rim grows soft and is drawn out a little along the threads, and it grows paler; new ones fall beside it and on it, so that there are always two or three tones. From the fifth second on an even damp comes from above: crown,
// shoulders, the upper sides of sleeves and the ridges of the skirt, down in tongues; the inside of folds and what lies under cape and belt take it last, by soaking through. (No bright islands with hard edges, 12:53; no leopard's
// coat, 14:26.) DRYING: every place has its own time: high, outer, single cloth on the ridges first, then lower; hems, belt, what is tucked away and the inside of folds last. What is wet shrinks from its rim and grows paler.
//   way   how far down a place is, 0 the crown .. 1 the soles    e, fold, hem, tuck   read off his own net (wet-body.js)    h   metres above the soles
//   b1 o1, b2 o2   the two drops that come nearest to this place: when each falls (0 at once .. 3), how far off its middle is (0 .. 1 the farthest it ever gets); column, patch, thread: the noises (wet-shade.js)
//   wool 0..1: takes and gives everything half as fast    hide 0..1: leather: no spots, soft blotches
export const WHERE=Object.freeze({
 // drops: seconds of full rain in which most of them have come to an open place, how that is spread; how large a drop is at first (of what it grows to), how fast it grows; its rim, young and old; how far that is drawn out along
 // the threads; how much paler it gets, from when to when (seconds); how much paler its rim is than its middle; the little damp that comes with them
 reach:4.2,curve:1.35,small:.45,grow:1.3,rim:.07,soft:.30,young:.8,old:3.4,ragged:.34,fades:.46,faded:4.2,middle:.24,damp:.26,
 // the even damp from above: when it begins and how fast it goes down; its tongues; sooner where more rain falls; later in the depth of a fold, and under other cloth; the edge, before and behind
 begin:.17,creep:1.17,from:.19,tongue:.21,more:.16,inner:.07,under:.36,ahead:.09,behind:.15,
 // soaking through from everywhere; how much later under other cloth; and how dark what is only just wet is
 through:.55,done:1.05,cover:.30,first:.80,
 // leather: how soft its blotches are
 blotch:.24,
 // drying: the time of a place; how soft the shrinking rim is; how much paler it is at the end
 dry:.30,below:.36,deep:.17,hem:.25,tuck:.24,open:.16,patch:.18,thread:.06,soonest:.20,last:1,edge:.11,end:1.13,pale:.40,
 // the edge of the water: metres higher in the folds, its columns and threads; how soft, how it fades upwards; when it dries
 up:.045,rag:.045,fine:.014,line:.011,fade:.085,least:.55,low:.30,lowHem:.42,lowFold:.22,lowUp:.26,lowPatch:.20,lowEdge:.12,
});
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k,{exp,pow}=Math;
/** One drop, so many seconds after it fell, so far from its middle: how wet that place is. */
export function dropAt(age,off,thread=.5){
 if(!(age>0))return 0;const w=WHERE,wide=1-(1-w.small)/(1+age*w.grow),aged=smooth(w.young,w.old,age),rim=mix(w.rim,w.soft,aged);
 return smooth(0,.12,age)*(1-w.fades*smooth(w.young*.6,w.faded,age))*(1-w.middle*off)*(1-smooth(wide-rim,wide+.5*rim,off+w.ragged*(thread-.5)*aged));
}
/** How wet a place is, 0..1. */
export function wetAt(s,{way,e=.42,fold=.5,hem=0,tuck=.2,b1=9,o1=1,b2=9,o2=1,column=.5,patch=.5,thread=.5,h=1,wool=0,hide=0}){
 const w=WHERE,slow=1-.5*wool,r=s.rain*slow;let a=0;
 if(r>0){
  const t=r*WET.soak,q=e*Math.sqrt(e)+.0001,deep=max(0,fold*2-1),fine=t*q;
  const drops=(1-(1-dropAt(t-b1*w.reach/q,o1,thread))*(1-dropAt(t-b2*w.reach/q,o2,1-thread))*(1-w.damp*smooth(.6,9,fine)))*(1-hide)+hide*smooth(-w.blotch,w.blotch,1.3*fine/(fine+5)-patch);
  const g=s.rain*(1-.3*wool),down=smooth(-w.ahead,w.behind,(g-w.begin)*w.creep+w.from-way+w.tongue*(column-.5)+w.more*(e-.42)-w.inner*deep-w.under*smooth(.35,.85,tuck))*smooth(w.begin-.09,w.begin+.13,g);   // (wool too is damp from above, only less late than it takes single drops)
  a=(1-(1-drops)*(1-down)*(1-smooth(w.through,w.done,r-w.cover*tuck)))*mix(w.first,1,smooth(.25,.9,r));
  if(s.dry>0){const d=min(1,s.dry*slow),k=min(w.last,max(w.soonest,w.dry+w.below*way+w.deep*(fold*2-1)+w.hem*hem+w.tuck*tuck-w.open*(e-.42)+mix(w.patch,-.4,hide)*(patch-.5)+w.thread*(thread-.5)));a*=(1-smooth(k-w.edge,k+w.edge,d*w.end))*(1-w.pale*d);}
 }
 if(!(s.line>0))return a;
 const edge=s.line+w.up*(fold-.5)+w.rag*(column-.5)+w.fine*(thread-.5),k=min(1,max(.13,w.low+w.lowHem*hem+w.lowFold*(fold*2-1)+w.lowUp*(1-min(1,h/s.line))+w.lowPatch*(patch-.5)));
 return max(a,(1-smooth(edge-w.line,edge+w.line,h))*mix(1,w.least,smooth(edge-w.fade,edge,h))*(1-smooth(k-w.lowEdge,k+w.lowEdge,s.airy*w.end)));
}
// ---- snow on him: single flakes first, each on its own place, then they grow together in heaps with a ragged edge; only on what lies open above and faces up, never on skin (it melts there at once), never on an eye.
//   up   how far a place faces up now, -1..1 (the pose counts, not the one he was built in)    b1 o1 b2 o2   the same two places as those of the drops: which is taken how early (0 .. 3), how far off its middle
export const SNOWY=Object.freeze({open:.24,opens:.60,flat:.30,flats:.84, taken:2.1,flake:.42,grows:.52,rim:.20, heap:1.36,least:.72,patch:.78,thread:.09,column:.13,edge:.18});
/** How much of a place is white, 0..1. */
export function snowAt(s,{e=.42,up=1,b1=1,o1=1,b2=1,o2=1,patch=.5,thread=.5,column=.5}){
 const w=SNOWY,lies=s.snow*smooth(w.open,w.opens,e)*smooth(w.flat,w.flats,up);if(!(lies>0))return 0;const wide=w.flake+w.grows*s.snow,one=(b,o)=>b/3<lies*w.taken?1-smooth(wide-w.rim,wide+w.rim,o):0;
 return max(one(b1,o1),one(b2,o2),smooth(-w.edge,w.edge,lies*w.heap-w.least-w.patch*(patch-.5)-w.thread*(thread-.5)-w.column*(column-.5)));
}
