// The normal attack with the longsword (0.4, author 2026-12-30: "일반공격시 우 옥스에서 좌 플루크, 이어서 공격시 좌 플루크에서 우플루크, 다시 좌 플루크, 우 옥스", "검술모드 사용하는 모든 캐릭터 동일하게"):
// a chain of four cuts from guard to guard, both hands on the hilt, straight through what stands ahead and never round the head. One source for whoever fences: the played
// hero (v03/v03-longsword-runtime.js), whoever is moved by a lever of his own (lever-controller.js: the double in the ring), the recorded cuts (scripts/record-party-strokes.mjs).
//
// What a tap is worth stays what it was: the first and the third are the old first hit ('slash': its length, breath, damage), the second and the fourth the old second one
// ('attack': two hits, both in the one passage of the blade). Here is only how it looks and when the blade is where the foe is. A shield on the arm, the 0.3 page and a swing
// in the air keep the old one-handed clips.
//
// Pure numbers: no scene, no DOM. longsword-biomechanics.js reads the way (`keys`), sword-arm-routes.js holds the arms for it (scripts/bake-sword-arms.mjs).
import {GUARDS} from './meisterhau-data.js';

// A moment of a cut: its share of the way | the hilt up, ahead, right of the hips | which way the blade points: up, ahead, right | the hips down, ahead, right, turned left,
// bent ahead, leaning right | the chest turned left, bent, leaning (metres and radians of a body 1.63 m tall). The first and the last are the two guards.
export const WAYS={
 // 1. from the right Ochs down to the left: the point goes up over the right shoulder, falls steeply through the middle of the foe to below his left hip, and comes up into the guard
 oberhau:[
  [.27, .540,.200,.260,  .903,.151,.402,  .080,-.010,.040,-.480,.000,-.040, -.340,-.030,-.040],
  [.50, .282,.551,.007,  .380,.918,.115,  .117,.089,-.003, .103,.111, .003, -.043,.108,-.006],
  [.70, -.019,.445,-.211, -.166,.952,-.256, .099,.137,-.022, .515,.130, .076,  .193,.250, .025]],
 // 2. from the left Pflug: the hands rise beside the left shoulder, the point goes up and back over it, then the same steep way down to the right
 left_oberhau:[
  [.27, .480,.160,-.220,  .897,-.121,-.425, .080,-.010,-.040, .480,.000, .040,  .380,-.020, .040],
  [.50, .273,.526,-.017,  .404,.915,-.019, .100,.100, .012,-.009,.081, .027, -.018,.167,-.001],
  [.70, -.058,.426, .169, -.094,.916, .389, .135,.127, .027,-.338,.211,-.048, -.180,.259,-.032]],
 // 3. from the right Pflug: the same from the right shoulder down to the left
 right_oberhau:[
  [.27, .500,.160,.260,  .916,-.102,.387,  .080,-.010,.040,-.480,.000,-.040, -.380,-.020,-.040],
  [.50, .235,.528,.024,  .398,.916,.058,  .105,.083,-.007, .016,.119,-.016, -.074,.153, .001],
  [.70, -.027,.480,-.193, -.146,.966,-.211, .099,.089,-.021, .423,.171, .055,  .290,.268, .037]],
 // 4. from the left Pflug up to the right: the point drops beside the left knee, then rises through the middle of the foe to above the right shoulder, and the hands end beside the right temple
 unterhau:[
  [.27, -.065,.285,-.234, -.277,.821,-.500, .119,.015,-.051, .550,.195, .068,  .375,.098, .054],
  [.50, .177,.499,-.008,  .386,.919, .087, .118,.086,-.001, .011,.150, .006,  .050,.122,-.009],
  [.72, .446,.411, .246,  .731,.589, .344, .076,.040, .034,-.438,.016,-.033, -.244,-.042,-.041],
  [.86, .523,.321, .294,  .427,.904, .031, .079,.028, .039,-.519,.048,-.034, -.242,-.008,-.039]],
};
// The same four at something low (a wolf, a goblin): she goes deeper into it, and the blade is at the height of its back when it is over it.
export const LOW_WAYS={
 oberhau:[
  [.27, .495,.220,.264,  .896,.240,.374,  .102,.008,.036,-.483,.040,-.032,  -.320,.020,-.029],
  [.50, .029,.544,-.004,  .000,.988,.154,  .184,.115,.021,.035,.220,.018,  .018,.211,.002],
  [.70, -.132,.441,-.177,  -.328,.927,-.181,  .159,.099,.000,.459,.239,.034,  .381,.255,.035]],
 left_oberhau:[
  [.27, .440,.180,-.210,  .897,.052,-.438,  .100,.000,-.036,.460,.040,.030,  .360,.030,.040],
  [.50, .052,.558,-.067,  -.031,.999,-.011,  .161,.115,-.020,.074,.227,-.008,  .043,.259,.011],
  [.70, -.132,.504,.105,  -.312,.899,.308,  .134,.090,.029,-.338,.261,-.022,  -.081,.342,-.052]],
 right_oberhau:[
  [.27, .445,.164,.265,  .929,.069,.364,  .100,.000,.036,-.458,.040,-.030,  -.360,.017,-.030],
  [.50, .029,.538,.018,  .002,.995,.101,  .200,.123,.005,.078,.200,-.013,  -.029,.275,-.015],
  [.70, -.122,.446,-.153,  -.357,.906,-.229,  .144,.105,-.026,.416,.225,.068,  .317,.299,.032]],
 unterhau:[
  [.27, -.139,.248,-.202,  -.346,.801,-.489,  .153,.002,-.018,.372,.267,.051,  .362,.239,.054],
  [.50, -.029,.535,-.014,  .016,.991,.133,  .161,.072,-.012,.127,.282,.007,  .125,.277,.013],
  [.72, .396,.439,.182,  .642,.653,.401,  .110,.077,.020,-.333,.081,-.005,  -.178,.023,-.040],
  [.86, .538,.321,.306,  .372,.928,.005,  .091,.054,.025,-.426,.061,-.023,  -.270,.024,-.035]],
};
const COLUMNS=15,TURN=.27,BITE=Object.freeze([.38,.72]);
const row=(p,g)=>[p,...g.guard,...g.blade,g.hips.drop,g.hips.fwd,g.hips.right,g.hips.yaw,g.hips.pitch,g.hips.roll,g.spine.yaw,g.spine.pitch,g.spine.roll];
// The moments with the slope through each of them: a smooth way through all.
export function keyed(from,to,rows){
 const all=[row(0,GUARDS[from]),...rows,row(1,GUARDS[to])],n=all.length,at=Float32Array.from(all,r=>r[0]),v=new Float32Array(n*COLUMNS),m=new Float32Array(n*COLUMNS);
 all.forEach((r,i)=>{if(i&&i<n-1){const l=Math.hypot(r[4],r[5],r[6]);r=[...r];r[4]/=l;r[5]/=l;r[6]/=l;}for(let k=0;k<COLUMNS;k++)v[i*COLUMNS+k]=r[k+1];});
 for(let i=0;i<n;i++)for(let k=0;k<COLUMNS;k++){
  const o=i*COLUMNS+k,slope=j=>(v[(j+1)*COLUMNS+k]-v[j*COLUMNS+k])/(at[j+1]-at[j]);
  if(i===0)m[o]=slope(0)*.6;else if(i===n-1)m[o]=0;else{const a=at[i]-at[i-1],b=at[i+1]-at[i];m[o]=(slope(i-1)*b+slope(i)*a)/(a+b);}
 }
 return Object.freeze({n,at,v,m});
}
// to: Float32Array of COLUMNS. p: 0..1 of the way.
const NOW=new Float32Array(COLUMNS);
export function tapWay(keys,p,out=NOW){
 const {n,at,v,m}=keys;let i=0;while(i<n-2&&p>at[i+1])i++;
 const h=at[i+1]-at[i],u=Math.max(0,Math.min(1,(p-at[i])/h)),u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=u3-2*u2+u,c=-2*u3+3*u2,d=u3-u2,o=i*COLUMNS,q=o+COLUMNS;
 for(let k=0;k<COLUMNS;k++)out[k]=a*v[o+k]+b*h*m[o+k]+c*v[q+k]+d*h*m[q+k];
 return out;
}
// zone: where the blow comes from, as everywhere (meisterhau-data.js attackZone: the one who cuts, his own right and left). roll: which way the blade turns about itself out of the first
// guard until its true edge leads (seen from the hilt to the point; 1: clockwise). wave: the crescent's slant in degrees, from her left upward (v03/sword-wave-data.js): along the blade's way.
// first: the same cut when she is not in its guard before it, but comes through it from the hip, from the sheath or from another guard: hilt and point go where they go, the blade does not
// turn over and back again for it (edge: where its true edge looks there).
const move=(id,from,to,zone,right,roll,low,first)=>Object.freeze({kind:'tap',arcStyle:'tap',home:from,low,first,edge:first?Object.freeze([-1,0,-.15]):null,keys:keyed(from,to,(low?LOW_WAYS:WAYS)[id]),label:id,isStrike:true,tap:true,breaksBind:false,powerTier:1,lungeScale:0,arcScale:1,attackZone:zone,edgeSign:1,
 roll:first?0:roll,duration:.40,activeWindow:BITE,cooldownSec:0,poiseDamage:16,interruptible:false,arcBoostFwd:.3,arcBoostUp:0,weightShiftRight:0,step:Object.freeze({fwd:0,right:0,leadFoot:right?'right':'left',lift:.1}),damage:20,counters:Object.freeze([])});
const cut=(index,id,from,to,tap,zone,right,roll,wave,low)=>Object.freeze({index,id,from,to,tap,zone,wave,low,move:move(id,from,to,zone,right,roll,low,false),first:index?null:move(id,from,to,zone,right,roll,low,true)});
const chain=low=>Object.freeze([
 cut(0,'oberhau','ochs_right','pflug_left','slash','high_right',true,1,-55,low),
 cut(1,'left_oberhau','pflug_left','pflug_right','attack','high_left',false,0,54,low),
 cut(2,'right_oberhau','pflug_right','pflug_left','slash','high_right',true,0,-55,low),
 cut(3,'unterhau','pflug_left','ochs_right','attack','low_left',false,-1,-50,low),
]);
export const TAP_CUTS=chain(false),LOW_TAP_CUTS=chain(true);
// Which cut comes next: the one after `last` in a chain that goes on (its index; -1: a new one), else the one that begins in the guard she stands in, else the first. low: at something low.
export function nextTapCut(last,guard=null,low=false){
 const cuts=low?LOW_TAP_CUTS:TAP_CUTS;if(last>=0)return cuts[(last+1)%cuts.length];
 return (guard&&cuts.find(c=>c.from===guard))||cuts[0];
}

// When, as shares of the whole tap (0..1 of its clip; the old lengths: 0.83 s and 1.04 s). way: how long the way into the guard it begins in takes (0.17 s), turn: the blade is
// drawn back and comes, end: it is in the next guard; hit: from when to when it may strike (the second tap strikes twice in its one passage, as it did in two);
// land: it crosses the middle; sound: when it is heard; step: when she goes at the foe.
const beats=(seconds,hits,rows)=>Object.freeze({seconds,way:.17/seconds,turn:.235/seconds,end:.60/seconds,sound:.24/seconds,land:.33/seconds,step:Object.freeze([.04/seconds,.35/seconds]),
 hit:Object.freeze([hits[0]/seconds,hits[1]/seconds]),strikes:Object.freeze(rows.map(([id,from,to])=>Object.freeze({id,from:from/seconds,to:to/seconds})))});
export const TAP_BEATS=Object.freeze({
 slash:beats(1.5/1.8,[.28,.425],[['cut',.28,.425]]),
 attack:beats(3/2.88,[.28,.445],[['cut',.28,.345],['cut-through',.345,.445]]),
});
// How far along its way the blade is at this share of the tap. comes: she is not in the guard it begins in yet: 'up' from where the sword hangs (it is on its way round before it
// lies quite still in that guard: one movement, no nod), 'over' from another guard.
export function tapPhase(tap,share,comes=''){
 const b=TAP_BEATS[tap]??TAP_BEATS.slash,from=comes?b.way*(comes==='up'?.4:.2):0;if(share<=from)return 0;if(share>=b.end)return 1;
 const h1=b.turn-from,h2=b.end-b.turn,fast=2.55*b.seconds;// (share a second at the turn: 2.55 ways a second)
 if(share<b.turn){const u=(share-from)/h1,m=Math.min(2.9*TURN,fast*h1);return TURN*(3-2*u)*u*u+m*(u-1)*u*u;}
 const u=(share-b.turn)/h2,m=fast*h2,q=u*(1-u)*(1-u);return TURN+(1-TURN)*(3-2*u)*u*u+m*q;
}

// Seconds from the beginning of a cut until the blade is so far along its way (it does not go evenly along it: what has to go evenly in time asks here).
const TIMES=Float32Array.from({length:101},(_,i)=>{if(!i)return 0;let lo=0,hi=TAP_BEATS.slash.end;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(tapPhase('slash',m)<i/100)lo=m;else hi=m;}return hi*TAP_BEATS.slash.seconds;});
export function tapTime(p){const x=p<=0?0:p>=1?100:p*100,i=Math.min(99,x|0);return TIMES[i]+(TIMES[i+1]-TIMES[i])*(x-i);}
// 0..1: how much of the way out of another place is done at this share of a cut, evenly in time, where it is all done by `until`.
export const tapGone=(p,until)=>{const u=p>=until?1:tapTime(p)/tapTime(until);return u*u*(3-2*u);};

// Where the feet are meanwhile: in the world, so that the one that stands does not slide. The cut goes with a passing step where there is ground to cover (the old step at the foe is a
// pace long), else with a shift of weight and both feet nearly where they are. told: what longsword-biomechanics.js reads (`feet`), seen from the body.
const STEP=Object.freeze({wait:.03,first:.30,next:.16,pass:.3,near:.10,lift:.085,toes:.24,hop:.20,after:.2,falls:18});
function createTapFeet(){
 const told={lFwd:0,lRight:0,rFwd:0,rRight:0,lLift:0,rLift:0,lPitch:0,rPitch:0,dt:0},at=new Float64Array(4),from=new Float64Array(4),to=new Float64Array(4),u=[1,1],long=[1,1],up=[0,0],high=[0,0];let lead=1,wait=0,count=0,hop=0;
 const lift=(k,seconds)=>{u[k]=0;long[k]=seconds;from[k*2]=at[k*2];from[k*2+1]=at[k*2+1];high[k]=up[k];};
 const ahead=(i,b)=>(at[i*2]-b.x)*Math.sin(b.yaw)+(at[i*2+1]-b.z)*Math.cos(b.yaw);
 function aim(guard,b){
  const s=GUARDS[guard].stance,far=Math.max(s.lFwd,s.rFwd),back=Math.min(s.lFwd,s.rFwd),sin=Math.sin(b.yaw),cos=Math.cos(b.yaw);
  for(let i=0;i<2;i++){const f=(i===(lead>0?1:0)?far:back)*b.size+(b.ahead||0),r=(i?s.rRight:s.lRight)*b.size;to[i*2]=b.x+(b.goX||0)+sin*f-cos*r;to[i*2+1]=b.z+(b.goZ||0)+cos*f+sin*r;}
 }
 return {
  told,
  // now: where both ankles are [left x, z, right x, z, left and right y]; null: where they were left. b: {x,z,yaw,size,ahead: how far she is still going to go}, and of whoever has them:
  // floor: the height they stand on (a foot that is in the air comes down from there), goX, goZ: the same in the world, hops: a leap to there, walks: steps of her own (these stay where they are)
  begin(guard,b,now){
   if(now){for(let i=0;i<4;i++)at[i]=now[i];for(let i=0;i<2;i++)up[i]=b.floor===undefined?0:Math.max(0,((now[4+i]-b.floor)/b.size-.164)/STEP.lift);}high[0]=up[0];high[1]=up[1];u[0]=u[1]=1;wait=STEP.wait;count=hop=0;const s=GUARDS[guard].stance,own=s.rFwd>s.lFwd?1:-1,first=ahead(1,b)>ahead(0,b)?1:-1;
   lead=(b.ahead||0)>=STEP.pass*b.size?own:first;
  },
  step(dt,guard,b){
   aim(guard,b);wait-=dt;told.dt=dt;
   // A leap: the foot on that side first, the other hard after it (at once, if it is in the air).
   if(b.hops){const right=(b.goZ||0)*Math.sin(b.yaw)-(b.goX||0)*Math.cos(b.yaw)>0?1:0;if(!hop){hop=1+right;lift(right,STEP.hop);if(u[1-right]<1){hop=3;lift(1-right,STEP.hop);}}else if(hop<3&&u[hop-1]>=STEP.after){const k=2-hop;hop=3;lift(k,STEP.hop);}}
   else if(hop=0,wait<=0&&u[0]>=1&&u[1]>=1&&!b.walks){
    let most=STEP.near*b.size,k=-1;for(let i=0;i<2;i++){const d=Math.hypot(to[i*2]-at[i*2],to[i*2+1]-at[i*2+1]);if(d>most){most=d;k=i;}}
    if(k>=0)lift(k,count++?STEP.next:STEP.first);
   }
   for(let i=0;i<2;i++){
    high[i]*=Math.exp(-STEP.falls*dt);up[i]=high[i];if(u[i]<1){u[i]=Math.min(1,u[i]+dt/long[i]);const v=u[i],e=v*v*(3-2*v),size=Math.min(1,Math.hypot(to[i*2]-from[i*2],to[i*2+1]-from[i*2+1])/(.45*b.size));at[i*2]=from[i*2]+(to[i*2]-from[i*2])*e;at[i*2+1]=from[i*2+1]+(to[i*2+1]-from[i*2+1])*e;up[i]+=Math.sin(Math.PI*v)*(.45+.55*size);}
    const dx=at[i*2]-b.x,dz=at[i*2+1]-b.z,sin=Math.sin(b.yaw),cos=Math.cos(b.yaw),f=(dx*sin+dz*cos)/b.size,r=(dz*sin-dx*cos)/b.size;
    if(i){told.rFwd=f;told.rRight=r;told.rLift=up[i]*STEP.lift;told.rPitch=-up[i]*STEP.toes*(1-u[i]);}else{told.lFwd=f;told.lRight=r;told.lLift=up[i]*STEP.lift;told.lPitch=-up[i]*STEP.toes*(1-u[i]);}
   }
   return told;
  },
 };
}

// What longsword-biomechanics.js shows of a chain of taps: into the first guard, the cuts, the guard held for the next one, and down again. One for each body; nothing is made while it runs.
export const TAP_SHIFT=Object.freeze({kind:'guard_shift',arcStyle:'direct',label:'',isStrike:false,keepFeet:true,breaksBind:false,attackZone:null,edgeSign:1,duration:.14,activeWindow:Object.freeze([0,0]),arcBoostFwd:.04,arcBoostUp:.02,weightShiftRight:0,
 step:Object.freeze({fwd:0,right:0,leadFoot:'keep',lift:0}),damage:0,counters:Object.freeze([])});
export const TAP_LEAVE=.24,TAP_RUNS=.15;// seconds from the guard back to how she stands, and when she walks or runs on
const smooth=t=>{const x=t<0?0:t>1?1:t;return x*x*(3-2*x);};
let serial=0;
export function createTapStance(){
 const feet=createTapFeet(),ankles=new Float64Array(6),state={active:false,weight:0,mode:'lever_hold',fromGuard:'ochs_right',toGuard:'ochs_right',currentGuard:'ochs_right',even:true,transition:null,phase:1,activeCut:false,strikeId:0,stepProgress:1,leverNx:0,leverNy:0,holdClock:0,pivotSeq:0,tapCut:null,tapShare:0,feet:null};
 let cut=null,id=null,start=null,fresh=false,up=0,stage='',past=0,lent=null,lentUp=0,share=0,newly=false;
 function go(name,mode,from,to,transition,phase){
  if(stage!==name){stage=name;state.pivotSeq=5e6+(++serial);}
  state.mode=mode;state.fromGuard=from;state.toGuard=state.currentGuard=to;state.transition=transition;state.phase=state.stepProgress=phase;
 }
 return {
  state,
  // the guard the sword is in or on its way to (null: it is down), and how much of it is up
  get guard(){return state.active?state.currentGuard:null;},get weight(){return state.active?state.weight:0;},get cut(){return cut;},get cutting(){return state.active&&stage==='cut';},
  // The sword is in this guard already (somebody else had it there).
  from(guard,weight=1){lent=guard;lentUp=weight;},
  // In this guard, where somebody else holds it, only the feet are told.
  stand(guard){cut={index:-1,id:'',from:guard,to:guard,move:null};id=null;lent=null;state.active=true;state.weight=up=1;state.feet=null;state.activeCut=false;state.tapCut=null;stage='';go('hold','lever_hold',guard,guard,null,1);},
  // At once, without a way down: somebody else has the sword now.
  drop(){state.active=false;state.weight=0;state.feet=null;state.activeCut=false;stage='';cut=null;id=null;lent=null;},
  // tap: {id, cut, tap: 'slash'|'attack', share: 0..1 of it} or null while none is on. holds: the guard is kept for the next one. body: see createTapFeet, and ankles(out): where hers are,
  // moves: she walks or runs (her own legs then).
  show(dt,tap,holds,body=null){
   if(tap&&tap.id!==id){
    const guard=lent??(state.active?state.currentGuard:null);up=lent?lentUp:state.active?state.weight:0;
    id=tap.id;cut=tap.cut;start=guard;fresh=guard!==cut.from;state.active=true;state.strikeId=(state.strikeId|0)+1;state.tapCut=cut;lent=null;share=0;stage='';newly=true;
   }
   if(!state.active)return null;
   let gone=dt;
   if(tap){
    const b=TAP_BEATS[tap.tap];gone=Math.max(0,Math.min(.1,(tap.share-share)*b.seconds));share=tap.share;past=0;state.tapShare=share;
    const p=tapPhase(tap.tap,share,!fresh?'':start?'over':'up');
    // (from the hip or in another guard: the cut takes the sword from there itself)
    if(p<=0&&!fresh)go('way','lever_enter',cut.from,cut.from,null,1);
    else if(p<1)go('cut','lever_move',fresh&&start||cut.from,cut.to,fresh&&cut.first||cut.move,p);
    else go('hold','lever_hold',cut.to,cut.to,null,1);
    state.weight=up+(1-up)*smooth(share/b.way);state.activeCut=stage==='cut'&&p>=cut.move.activeWindow[0]&&p<=cut.move.activeWindow[1];
   }else if(holds&&stage!=='leave'){go('hold','lever_hold',cut.to,cut.to,null,1);state.weight=Math.min(1,state.weight+dt/.1);state.activeCut=false;past=0;up=1;}
   else{
    if(stage!=='leave'){up=state.weight;past=0;}
    go('leave','lever_exit',cut.to,cut.to,null,1);past+=dt*(body?.moves?TAP_LEAVE/TAP_RUNS:1);state.weight=up*(1-smooth(past/TAP_LEAVE));state.activeCut=false;if(past>=TAP_LEAVE){this.drop();return null;}
   }
   if(state.mode==='lever_hold')state.holdClock+=dt;else state.holdClock=0;
   if(body&&!body.moves){if(newly||!state.feet)feet.begin(cut.to,body,state.feet&&!body.walks?null:body.ankles(ankles));state.feet=feet.step(gone,cut.to,body);}else state.feet=null;
   newly=false;return state;
  },
 };
}
