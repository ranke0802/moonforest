// The turn of Elena, the first climax of the game (0.4, user 2026-12-24): hush, swelling, the crawl, the rise, the prayer.
// One clock of beats (near enough the seconds of the long version) drives everything: the flesh (elena-turn-mass.js), her joints
// (elena-turn-rig.js), the floor and the air, the shots, the sounds. The short version (a turn seen before) runs over
// the same clock in leaps, so there is one choreography.
//
// Places are metres from her place on the floor, in her own frame: side (her left is +), up, forward.
import {MASS_BLEND,MASS_HOLES} from './elena-turn-mass.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},span=(b,from,to)=>clamp((b-from)/(to-from)),mix=(a,b,u)=>a+(b-a)*u;
// A push that sticks and gives: fast, over its goal, back.
const push=u=>{u=clamp(u);return 1-Math.exp(-6*u)*Math.cos(8.5*u)*(1-u);};

const ELBOW_UP=1.8,STRETCH=.2;
export const TURN_CUT=Object.freeze({
 // Beats: she kneels in the hush; the swelling; it has closed over her (the witch is brought into it here and the
 // clock waits for her if she is late); the crawl; the rise; the prayer; the domain bursts.
 dark:.34,hush:.34,swell:2.9,swap:5.45,gate:6.0,crawl:6.2,rise:10.75,pray:14.0,end:15.7,
 // The heart in the hush (beats at which it is heard and seen), then faster as the flesh takes it over.
 heart:Object.freeze([.95,2.15,3.02,3.62,4.12,4.66,5.14,5.62,6.0,6.45,7.0,7.6]),
 // The swelling comes in heaves, never evenly: [when, how large it is after it].
 heaves:Object.freeze([[2.85,.07],[3.5,.13],[4.02,.17],[4.58,.34],[5.06,.52],[5.52,.84],[5.95,1]].map(Object.freeze)),
 // What comes out, one after another: press (it pushes the skin from inside), split (the skin gives), land (the floor).
 // out: which way it leaves (side, up, forward); jerk: comes at once instead of by pushing.
 limbs:Object.freeze([
  {press:6.3,split:7.05,land:7.95,out:[-.30,.38,.87]},   // front hand
  {press:7.75,split:8.4,land:9.0,out:[.84,.42,.34],jerk:true}, // middle hand, her other side
  {press:8.75,split:9.25,land:9.8,out:[.62,.30,.72]},    // the front foot
  {press:9.3,split:9.72,land:10.05,out:[-.86,.40,.30],jerk:true},
  {press:9.5,split:9.90,land:10.30,out:[.90,.34,-.26]},
  {press:9.6,split:9.98,land:10.38,out:[-.92,.34,-.18]},
  {press:9.68,split:10.06,land:10.50,out:[.52,.44,-.73]},
  {press:9.76,split:10.13,land:10.58,out:[-.50,.44,-.74]},
  {press:9.84,split:10.20,land:10.65,out:[.10,.42,-.90]},
  {press:9.86,split:10.24,land:10.69,out:[-.70,.20,.10]},
 ].map(l=>Object.freeze({...l,out:Object.freeze(l.out)}))),
 // The arms that open behind her in the prayer: index in the list above, where the wrist goes (side, up, forward).
 // elbow: the side it stands out to (side, up, forward), so that every one folds as an arm does: upper arm, elbow, forearm, wrist.
 retable:Object.freeze([
  {i:4,at:[2.55,4.20,-1.15],elbow:[1,0,-.1]},{i:5,at:[-2.30,4.00,-1.10],elbow:[-1,.3,.3]},
  {i:6,at:[1.55,4.75,-1.70],elbow:[1,.3,-.4]},{i:7,at:[-.95,4.80,-1.70],elbow:[-1,.5,-.2]},
 ].map(l=>Object.freeze({...l,at:Object.freeze(l.at),elbow:Object.freeze(l.elbow)}))),
 // The long version: the clock itself, but the crawl and the rise are heavier than their beats (nine tenths of the speed).
 long:Object.freeze([[0,0],[6.2,6.2],[11.256,10.75],[14.867,14],[16.567,15.7]].map(Object.freeze)),
 // The short version: [seconds, beat] corners of its clock; between them the beats run evenly.
 short:Object.freeze([[0,4.5],[1.25,6.2],[1.3,9.35],[2.4,10.75],[2.45,11.35],[4.1,14.0],[5.1,15.7]].map(Object.freeze)),
});

// Seconds of the cut to its beat, by the version's corners.
export function turnBeat(seconds,short=false,cut=TURN_CUT){
 const rows=short?cut.short:cut.long;
 for(let i=1;i<rows.length;i++)if(seconds<=rows[i][0]){const a=rows[i-1],b=rows[i];return mix(a[1],b[1],(seconds-a[0])/(b[0]-a[0]));}
 return rows[rows.length-1][1]+(seconds-rows[rows.length-1][0]);
}
export const turnSeconds=(short=false,cut=TURN_CUT)=>{const rows=short?cut.short:cut.long;return rows[rows.length-1][0];};

// ── the shots ──────────────────────────────────────────────────────────────────────────────────────────────────
// at: what it looks at: a place [side,up,forward] or a live point ('exit0' where the first hand comes through, 'hand0' its
// wrist, 'foot', 'head'); a: radians round her from her front (+ toward her right hand, screen left); b: 90° is level;
// r: metres; fov; two values: from, to over the shot. sway: the hand that holds the camera (metres).
const S=(from,at,a,b,r,fov,sway=0,to=null)=>Object.freeze({from,at,to,a,b,r,fov,sway});
export const TURN_SHOTS=Object.freeze({
 FACE:   S(0,   'back',[.80,.56],[1.44,1.42],[1.85,1.55],[.58,.54],.004),
 SHADOW: S(1.78,[0,.42,-.20],[2.62,2.82],[.62,.52],[4.9,4.3],[.74,.74],.004),
 BACK:   S(2.86,'back',[2.02,1.80],[1.33,1.37],[2.6,2.45],[.62,.62],.012),
 SWALLOW:S(4.5, [0,.66,0],[-.52,-.30],[1.52,1.54],[3.7,6.0],[.72,.72],.02,[0,1.12,0]),
 SKIN:   S(6.18,'exit0',[-.16,-.34],[1.40,1.45],[3.5,3.0],[.62,.62],.012),
 SLAP:   S(7.62,'hand0',[-.58,-.66],[1.49,1.51],[3.7,3.3],[.74,.74],.018),
 DRAG:   S(8.36,'hand1',[-.72,-.84],[1.45,1.47],[4.3,3.9],[.72,.72],.02),
 FOOT:   S(9.24,'foot',[-.22,-.16],[1.49,1.51],[4.2,3.8],[.74,.74],.02),
 SWARM:  S(9.86,[.1,1.10,-.25],[.50,.36],[1.18,1.26],[7.8,6.9],[.76,.76],.022),
 // In profile while the back is bent (its line is the picture), then round to her front as she straightens.
 CLIMB:  S(10.86,'climb',[.46,.08],[1.47,1.62],[8.0,3.3],[.72,.66],.006),
 PRAYER: S(14.02,[.42,3.12,-.4],[.0,.0],[1.60,1.60],[8.2,7.3],[.80,.80],.003),
});
const ORDER=Object.values(TURN_SHOTS),NAMES=Object.keys(TURN_SHOTS);

export function createTurnShow({mass,veil,rig,cut=TURN_CUT,heightAt=()=>0}){
 const place={x:0,y:0,z:0,yaw:0,s:0,c:1},back={x:0,y:.52,z:-.02};
 const exits=cut.limbs.map(()=>({x:0,y:1,z:0,on:false})),view={x:0,y:0,z:0,alpha:0,beta:1.5,radius:4,fov:.7,cut:false,sway:0,shot:null};
 let last=-1,shotIndex=-1,landed=0,split=0,beaten=0,events=null;
 const ev={kind:'',limb:-1,x:0,y:0,z:0};
 const wx=(s,f)=>place.x+s*place.c+f*place.s,wz=(s,f)=>place.z-s*place.s+f*place.c;
 function tell(kind,limb,x,y,z){if(!events)return;ev.kind=kind;ev.limb=limb;ev.x=x;ev.y=y;ev.z=z;events(ev);}
 // How large the flesh is (0..1): the heaves, each with its overshoot and the sag after it. late: a lump that follows.
 function size(b,late=0){
  const H=cut.heaves;let v=0;b-=late;
  for(let i=0;i<H.length;i++){const u=(b-H[i][0])/.46;if(u<=0)break;const before=i?H[i-1][1]:0;v=mix(before,H[i][1],push(u));if(u>1)v-=(H[i][1]-before)*.10*ease((u-1)*.8);}
  return v;
 }
 function heart(b){let v=0;for(let i=0;i<cut.heart.length;i++){const u=b-cut.heart[i];if(u>=0&&u<.7)v=Math.max(v,Math.exp(-u*7.5)+.55*Math.exp(-Math.abs(u-.24)*16));}return Math.min(1,v);}
 // ── the flesh ──
 // The six lumps at their full size, from the core (side, up, forward, radius), and how late each swells.
 const LUMPS=[[0,.05,-.10,1.24,0],[-1.02,-.24,-.05,.96,.10],[1.0,-.30,-.30,1.0,.20],[.18,.66,-.22,.94,.06],[-.30,-.06,-1.06,1.0,.16],[.22,-.22,.80,.98,.12]];
 // How much of it is left as things leave it, and as she rises out of it.
 function left(b){return 1-.05*ease(span(b,7.0,8.4))-.06*ease(span(b,8.8,10.0))-.07*ease(span(b,10,10.75));}
 function flesh(b,t,pulse){
  const show=b>=cut.heaves[0][0]&&b<13.75;mass.show(show);if(!show)return;
  const melt=ease(span(b,12.55,13.7)),grown=size(b),rest=left(b),out=.55*ease(span(b,11.5,12.7))+.45*ease(span(b,12.6,13.6));
  // It begins on her back, under the nape, and takes its place over her.
  const seat=ease(span(b,3.9,5.7)),h=mix(back.y+.13+.10*grown,1.02,seat)*(1-.22*(1-rest))*(1-.62*out),f=mix(back.z-.10-.12*grown,-.35,seat),side0=back.x*(1-seat);
  mass.core[0]=wx(side0,f);mass.core[1]=place.y+h;mass.core[2]=wz(side0,f);mass.core[3]=MASS_BLEND*Math.max(.12,grown);
  for(let i=0;i<LUMPS.length;i++){
   const l=LUMPS[i],g=size(b,l[4])*rest*(1-.42*out),breath=1+.035*Math.sin(t*2.1+i*1.9)*(1-melt)+.05*pulse*(i===3?1:.5);
   // Pushed out of place while something works inside it.
   const r=l[3]*g*breath,side=l[0]*g,up=(l[1]*(1-.5*out))*g,fwd=l[2]*g;
   mass.lobe(i,side*place.c+fwd*place.s,up,-side*place.s+fwd*place.c,r);
  }
  mass.state[0]=t;mass.state[1]=place.y;mass.state[2]=(.35+.65*pulse)*(1-melt);mass.state[3]=melt*.96;
  mass.glow[0]=mix(.75,1.15,ease(span(b,5,7)))*(1-melt);mass.glow[1]=1-.4*melt;mass.glow[2]=ease(span(b,12.1,13.5));mass.glow[3]=pulse;
 }
 // Where the line from her shoulder to the fingertips goes through the skin: along the hand, the forearm, the upper arm.
 function crossing(l,exit){
  let px=l.tip.x,py=l.tip.y,pz=l.tip.z,pd=mass.depth(px,py,pz);if(pd>=0){exit.on=false;return pd;}
  for(let k=0;k<3;k++){
   const q=k===0?l.wrist:k===1?l.elbow:l.shoulder;
   for(let n=1;n<=4;n++){
    const from=k===0?l.tip:k===1?l.wrist:l.elbow,u=n/4,x=mix(from.x,q.x,u),y=mix(from.y,q.y,u),z=mix(from.z,q.z,u),d=mass.depth(x,y,z);
    if(d>=0){const w=pd/(pd-d);exit.x=mix(px,x,w);exit.y=mix(py,y,w);exit.z=mix(pz,z,w);exit.on=true;return d;}
    px=x;py=y;pz=z;pd=d;
   }
  }
  exit.on=false;return pd;
 }
 // ── her limbs ──
 // From one place to another round the shoulder, a share o of the way, by way of the side (sx,sy,sz): the line from the shoulder turns evenly
 // from the first to the last (three directions on a ball), so the hand never passes the shoulder itself. longer: how much the arm is let out on the way.
 const d0=[0,0,0],d1=[0,0,0],d2=[0,0,0];
 function unit(v,x,y,z){const n=Math.hypot(x,y,z)||1;v[0]=x/n;v[1]=y/n;v[2]=z/n;return n;}
 function between(a,b,o,out){const dot=clamp(a[0]*b[0]+a[1]*b[1]+a[2]*b[2],-1,1),t=Math.acos(dot),sn=Math.sin(t),p=sn<1e-3?1-o:Math.sin((1-o)*t)/sn,q=sn<1e-3?o:Math.sin(o*t)/sn;unit(out,a[0]*p+b[0]*q,a[1]*p+b[1]*q,a[2]*p+b[2]*q);}
 function round(l,ax,ay,az,bx,by,bz,o,sx,sy,sz,longer,w){
  const S=l.shoulder,la=unit(d0,ax-S.x,ay-S.y,az-S.z),lb=unit(d2,bx-S.x,by-S.y,bz-S.z);unit(d1,d0[0]*.35+d2[0]*.35+sx,d0[1]*.35+d2[1]*.35+sy,d0[2]*.35+d2[2]*.35+sz);
  between(d0,d1,o,d0);between(d1,d2,o,d1);between(d0,d1,o,d0);const g=mix(la,lb,o)*(1+longer*Math.sin(Math.PI*o));
  w.x=S.x+d0[0]*g;w.y=S.y+d0[1]*g;w.z=S.z+d0[2]*g;
 }
 // Her body is folded small only while the flesh hides it (nobody can see its size). From the picture of all her limbs on, body and
 // limbs have one scale and it is her own: a small body with large limbs drew the skin between them out (2026-12-28, user:
 // "늘어난 엿가락"). Sizes change under a cut of the picture, or inside.
 const OPEN=TURN_SHOTS.SWARM.from;
 const limbScale=b=>b<7.62?.80:b<8.36?.84:b<9.24?.88:b<OPEN?.92:mix(.95,1,ease(span(b,10.9,12.5)));
 const scale=b=>b<6.14?.36:b<7.62?.56:b<8.36?.58:b<9.24?.62:b<OPEN?.66:limbScale(b);
 const torso=b=>b<OPEN?.55:1;
 // How low she lies: deep in the flesh, then (all her limbs down) heaved up through it.
 const low=b=>b<OPEN?-1.20:mix(-2.25,-.90,.35*push(span(b,9.90,10.5))+.35*ease(span(b,9.96,10.4))+.3*ease(span(b,10.36,10.78)));
 const held=new Float32Array(16),heldAt=new Float32Array(16).fill(-9);let heldSize=0;
 function limbs(b,t){
  const R=rig.limbs,S0=limbScale(b),grow=S0/rig.body.scale,open=ease(span(b,13.4,15.05))*(1-ease(span(b,cut.end+.05,cut.end+2.75)));
  for(let i=0;i<R.length;i++){
   const l=R[i],w=l.want,c=cut.limbs[i];if(!c)continue;
   const inside=span(b,c.press,c.split),out=span(b,c.split,c.land);
   // Which way it goes out (the world), and how far its own skin is that way.
   const ox=c.out[0]*place.c+c.out[2]*place.s,oz=-c.out[0]*place.s+c.out[2]*place.c,oy=c.out[1];
   const now=mass.shown?mass.reach(ox,oy,oz):0,hand=l.spec.hand*S0,gone=b-heldAt[i];
   // Followed once the hand is on its way: the bulge it makes itself is part of what is measured, and the foot went to and fro with it.
   const skin=held[i]=gone>0&&gone<.12&&b>=c.split&&Math.abs(S0-heldSize)<1e-3?held[i]+(now-held[i])*(1-Math.exp(-gone*5)):now;heldAt[i]=b;
   w.size=grow;w.own=0;w.bend=w.px=w.py=w.pz=0;w.packed=1-ease(span(b,c.split,c.split+.35));
   if(b<c.split){
    // Folded inside; then it presses: push, stick, push.
    const force=c.jerk?ease(inside*1.6-.6):.55*push(inside*2.1)*(inside<.47?1:.82)+.45*ease((inside-.5)*2),deep=mix(.10,Math.max(.12,skin-hand*1.30),force);
    w.x=mass.core[0]+ox*deep;w.y=mass.core[1]+oy*deep;w.z=mass.core[2]+oz*deep;w.reach=1;w.claw=.75*(1-force*.6);w.size=grow*mix(.5,1,ease(inside*1.3));w.bend=.35;continue;
   }
   // Out through the tear, up and over, down on the floor: three pushes with a stop between (a jerk has none).
   const u=c.jerk?1-Math.pow(1-out,2.6):(out<.42?.40*push(out/.42):out<.58?.40+.03*(out-.42)/.16:.43+.57*Math.pow((out-.58)/.42,1.7));
   const from=Math.max(.12,skin-hand*1.30),mx=mass.core[0]+ox*(skin+hand*.75),mz=mass.core[2]+oz*(skin+hand*.75),my=mass.core[1]+oy*(skin+hand*.75)+.38;
   const ax=mass.core[0]+ox*from,ay=mass.core[1]+oy*from,az=mass.core[2]+oz*from,hx=l.home.x,hz=l.home.z,hy=place.y+(l.home.y-place.y)*S0;
   if(out<1){const v=1-u;w.x=v*v*ax+2*v*u*mx+u*u*hx;w.y=v*v*ay+2*v*u*my+u*u*hy;w.z=v*v*az+2*v*u*mz+u*u*hz;
    // The six that come together have a third of a second each, and the straight way took their hands past their own shoulders: over to the other
    // side in two pictures. They go round the shoulder instead, by the side they come out on.
    if(i>=4)round(l,ax,ay,az,hx,hy,hz,.35*out+.65*ease(out),ox,oy+.2,oz,.12,w);w.reach=1-ease((u-.55)/.4);w.claw=-.30*Math.sin(Math.PI*clamp(u*1.2))+.25*(1-u);w.bend=.35*(1-u)+.45*Math.sin(Math.PI*u);}
   else{
    // Planted. It drags once (the weight behind it), then holds; the raised ones leave the floor for the prayer.
    const since=b-c.land,drag=.16*Math.exp(-since*1.3)*(i<4?1:.5);w.own=1;w.x=hx+ox*drag;w.y=hy;w.z=hz+oz*drag;w.own=since>2.6?1:1-Math.exp(-since*2.2);if(since<2.6)w.own=ease(since/1.2);
    w.reach=0;w.claw=.22*Math.exp(-since*3);w.bend=.25*(1-ease(since/1.6));
   }
  }
  heldSize=S0;
  if(open>0)for(let k=0;k<cut.retable.length;k++){
   const row=cut.retable[k],l=R[row.i];if(!l)continue;const w=l.want,o=ease(clamp(open*1.35-k*.11));
   const s=row.at[0],f=row.at[2],x=wx(s,f),z=wz(s,f),y=place.y+row.at[1]+.04*Math.sin(t*1.1+k);
   // Round the shoulder, as an arm goes up and comes down: in a straight line the hand went past the shoulder and the arm shut like a hose.
   round(l,l.home.x,l.home.y,l.home.z,x,y,z,o,Math.sign(row.at[0])*place.c,0,-Math.sign(row.at[0])*place.s,STRETCH,w);
   w.own=0;w.reach=ease(o*1.05);w.claw=-.22*o;
   // The elbow's side: named (row.elbow), so that the arm folds as an arm does. On the way it stands up over the hand: turned away
   // from the picture it could not be seen, and the arm looked like one bow (user, 2026-12-28 14:27: "바닥으로 내려올 때 여전히 휘어져").
   const e=row.elbow,high=Math.sin(Math.PI*o);w.px=e[0]*place.c+e[2]*place.s;w.py=e[1]+ELBOW_UP*high;w.pz=-e[0]*place.s+e[2]*place.c;w.bend=Math.max(o,high);
  }
 }
 // ── her body ──
 function body(b,t){
  const B=rig.body,W=rig.bow,L=cut.limbs;let lift=0;
  // Each limb that finds the floor heaves her up a little; she sags back.
  for(let i=0;i<4;i++){const u=b-L[i].land;if(u>0)lift+=.13*push(u/.5)*(1-.55*ease((u-.5)/.7));}
  const up=.30*ease(span(b,11.05,11.75))+.70*ease(span(b,11.95,13.35));
  B.scale=scale(b);B.torso=torso(b);B.strands=b<OPEN?.06:1;B.y=mix(low(b)+lift*.6,0,up);B.z=mix(.02,0,up);B.x=.05*Math.sin(t*1.3)*(1-up);
  B.pitch=mix(b<OPEN?.30:.05,0,ease(span(b,11.6,13.0)));B.roll=(1-up)*(.07*Math.sin(b*2.6)+.05*Math.sin(b*5.3+1));B.turn=0;
  // The back straightens from below: spine, chest, neck; the head stays bowed until the prayer.
  const j=(from,to)=>{const u=span(b,from,to);return 1-(.86*push(u*.9)+.14*ease(u));};
  const spine=b<11.9?1:j(11.9,12.75),chest=b<12.25?1:j(12.25,13.1),neck=b<12.75?1:j(12.75,13.5),lifted=ease(span(b,14.35,15.15));
  W.spine=.52*spine;W.chest=.42*chest;W.neck=mix(.26*neck+.14,0,lifted);W.head=mix(.20*neck+.20,-.20*(1-ease(span(b,cut.end+.4,cut.end+1.6))),lifted);
  W.side=.14*(1-lifted)*Math.sin(b*1.9);
  rig.halo=b<13.7?.001:push(span(b,13.7,14.9));
  rig.arms.open=0;
 }
 function floorAndAir(b,t,dt,pulse){
  veil.show(b<cut.end+1.2);if(!veil.shown)return;const gone=1-ease(span(b,cut.end-.1,cut.end+.9));
  veil.time(t,dt);
  veil.floor[0]=(1-.75*ease(span(b,4.4,6)))*gone+.95*ease(span(b,12.4,14))*gone;
  veil.floor[1]=ease(span(b,1.45,2.7))*(1-ease(span(b,3.3,4.6)));
  veil.floor[2]=ease(span(b,3.0,5.2))*(1-.35*ease(span(b,12.8,14.4)))*gone;veil.floor[3]=mix(.9,3.3,ease(span(b,3.0,5.9)));
  veil.air[0]=(.55*ease(span(b,.8,2.6))+.45*ease(span(b,3.5,6))-.86*ease(span(b,12.2,13.4)))*gone*(1+.25*pulse);veil.air[1]=mix(1.5,3.6,ease(span(b,3.5,6)));veil.air[2]=mix(.42,1.85,ease(span(b,3.4,5.8)));
  veil.air[3]=((1-ease(span(b,4.4,5.6)))+1.5*ease(span(b,11.6,13.9)))*(1-ease(span(b,cut.end-.35,cut.end+.05)));
  veil.stain(2.55*ease(span(b,11.6,13.2))*(1-.25*ease(span(b,14.4,15.4)))*gone);
 }
 // ── what is torn ──
 function tears(b){
  for(let i=0;i<MASS_HOLES;i++)mass.hole(i,0,0,0,0);
  for(let i=6;i<14;i++)mass.lobe(i,0,0,0,0);
  if(!mass.shown||!rig.bound)return;let n=0,bulge=6;
  for(let i=0;i<rig.limbs.length;i++){
   const l=rig.limbs[i],c=cut.limbs[i],e=exits[i];if(b<c.press-.05){e.on=false;continue;}
   crossing(l,e);const thick=l.spec.thick*limbScale(b);
   // Not out yet: a knee or an elbow that would come through stands up under the skin instead.
   if(b<c.split+.02&&b<OPEN&&bulge<14){const d=mass.depth(l.elbow.x,l.elbow.y,l.elbow.z);if(d<thick*1.7)mass.lobe(bulge++,l.elbow.x-mass.core[0],l.elbow.y-mass.core[1],l.elbow.z-mass.core[2],thick*1.75);}
   if(b<c.split+.06&&b<OPEN){
    // Pushing from inside: the skin stands up over the knuckles.
    const f=ease(span(b,c.press,c.split));if(bulge<14)mass.lobe(bulge++,l.tip.x-mass.core[0],l.tip.y-mass.core[1],l.tip.z-mass.core[2],mix(.12,.25,f)*limbScale(b)*1.1);
    if(!e.on){const ox=c.out[0]*place.c+c.out[2]*place.s,oz=-c.out[0]*place.s+c.out[2]*place.c,r=mass.reach(ox,c.out[1],oz);e.x=mass.core[0]+ox*r;e.y=mass.core[1]+c.out[1]*r;e.z=mass.core[2]+oz*r;}
    if(b>c.split-.24&&n<MASS_HOLES)mass.hole(n++,e.x,e.y,e.z,.11*span(b,c.split-.24,c.split+.06)*limbScale(b)*1.3);
   }else if(e.on){
    const wide=1+.55*Math.exp(-(b-c.split)*2.4);
    if(n<MASS_HOLES)mass.hole(n++,e.x,e.y,e.z,thick*1.12*wide);
    if(bulge<14)mass.lobe(bulge++,(e.x-mass.core[0])*.90,(e.y-mass.core[1])*.90,(e.z-mass.core[2])*.90,thick*1.55);
    // An elbow that would graze out through the skin lifts it instead.
    if(i<4&&b<OPEN&&bulge<14){const d=mass.depth(l.elbow.x,l.elbow.y,l.elbow.z);if(d<thick*1.5&&d>-.34)mass.lobe(bulge++,(l.elbow.x-mass.core[0])*.97,(l.elbow.y-mass.core[1])*.97,(l.elbow.z-mass.core[2])*.97,thick*1.75);}
   }
  }
  // Her head and back coming through the crown of it.
  if(b>10.95&&n<MASS_HOLES){const h=rig.headAt,dx=h.x-mass.core[0],dy=h.y-mass.core[1],dz=h.z-mass.core[2],d=Math.hypot(dx,dy,dz)||1,r=mass.reach(dx/d,dy/d,dz/d),k=ease(span(b,10.95,11.5))*(1-ease(span(b,12.9,13.5)));mass.hole(n++,mass.core[0]+dx/d*r,mass.core[1]+dy/d*r,mass.core[2]+dz/d*r,.60*k);}
 }
 // ── the shots ──
 const TO={x:0,y:0,z:0};
 function subject(at,b,u,shot){
  if(typeof at!=='string'){const o=shot.to??at;TO.x=wx(mix(at[0],o[0],u),mix(at[2],o[2],u));TO.y=place.y+mix(at[1],o[1],u);TO.z=wz(mix(at[0],o[0],u),mix(at[2],o[2],u));return;}
  const R=rig.limbs;
  if(at==='exit0'){const c=cut.limbs[0],ox=c.out[0]*place.c+c.out[2]*place.s,oz=-c.out[0]*place.s+c.out[2]*place.c,r=mass.shown?skinOf(ox,c.out[1],oz):1.5;TO.x=mass.core[0]+ox*r;TO.y=mass.core[1]+c.out[1]*r-.12;TO.z=mass.core[2]+oz*r;
   const e=exits[0],k=e.on?ease(span(b,cut.limbs[0].split,cut.limbs[0].split+.5))*.8:0;TO.x=mix(TO.x,e.x,k);TO.y=mix(TO.y,e.y-.2,k);TO.z=mix(TO.z,e.z,k);}
  else if(at==='back'){TO.x=wx(back.x,back.z);TO.y=place.y+Math.max(.45,back.y+.10+.22*size(b));TO.z=wz(back.x,back.z);}
  else if(at==='hand0')near(R[0].home,.5,.6);else if(at==='hand1')near(R[1].home,.45,.72);else if(at==='foot')near(R[2].home,.36,.66);
  else if(!rig.bound){TO.x=wx(.45,.7);TO.y=place.y+mix(.72,4,u);TO.z=wz(.45,.7);}
  else{const h=rig.headAt;const low=ease(span(b,11.2,12.9));TO.x=mix(wx(.1,.2),h.x,low);TO.y=mix(place.y+1.42,h.y-.06,low);TO.z=mix(wz(.1,.2),h.z,low);}
 }
 // Between a hand on the floor and the flesh it came from (k: how far toward the flesh).
 function near(h,k,y){TO.x=mix(h.x,mass.core[0],k);TO.y=place.y+y;TO.z=mix(h.z,mass.core[2],k);}
 const skinOf=(x,y,z)=>{let best=0;for(let i=0;i<6;i++){const o=i*4,L=mass.lobes,r=L[o+3];if(r<.002)continue;const cx=L[o],cy=L[o+1],cz=L[o+2],d=cx*x+cy*y+cz*z,q=r*r-cx*cx-cy*cy-cz*cz+d*d;if(q>0)best=Math.max(best,d+Math.sqrt(q));}return best;};
 function shoot(b,t,still){
  let i=0;while(i+1<ORDER.length&&b>=ORDER[i+1].from)i++;
  const shot=ORDER[i],until=i+1<ORDER.length?ORDER[i+1].from:cut.end,raw=span(b,shot.from,until),u=still?.7:shot===TURN_SHOTS.CLIMB?ease(span(b,11.25,13.6)):ease(raw);
  view.cut=i!==shotIndex;shotIndex=i;view.shot=NAMES[i];subject(shot.at,b,u,shot);
  view.x=TO.x;view.y=TO.y;view.z=TO.z;view.alpha=Math.PI/2-place.yaw+mix(shot.a[0],shot.a[1],u);view.beta=mix(shot.b[0],shot.b[1],u);view.radius=mix(shot.r[0],shot.r[1],u);view.fov=mix(shot.fov[0],shot.fov[1],u);view.sway=still?0:shot.sway;
  if(!still&&shot.sway){const s=shot.sway;view.x+=Math.sin(t*2.3)*s+Math.sin(t*5.9+1)*s*.4;view.y+=Math.sin(t*2.9+2)*s+Math.sin(t*7.1)*s*.35;view.z+=Math.sin(t*1.9+4)*s;}
  return view;
 }
 return {
  place,view,exits,
  get beat(){return last;},
  // Her place on the floor and which way she looks.
  at(x,y,z,yaw){place.x=x;place.y=y;place.z=z;place.yaw=yaw;place.s=Math.sin(yaw);place.c=Math.cos(yaw);veil.lay(x,y,z,heightAt);},
  // The whole picture at beat b (t: seconds that never leap, for what crawls and breathes). onEvent: heart, press, split, land, heave.
  update(b,t,dt,onEvent=null){
   events=onEvent;const pulse=heart(b);
   flesh(b,t,pulse);
   if(rig.bound){body(b,t);limbs(b,t);}
   floorAndAir(b,t,dt,pulse);
   if(last>=0&&b>last)cues(last,b);
   last=b;events=null;return pulse;
  },
  // After her joints are set (they are set in the boss's own turn of the frame): the tears where they really are.
  settle(b){tears(b);},
  // Her pose for the beat it is now, before her joints are first set (she has just been brought in).
  pose(t){const b=Math.max(0,last);body(b,t);limbs(b,t);},
  shoot,
  heart,size,
  // Where her back is now (the kneeling saint's spine, in the world): the first growth sits on it.
  root(x,y,z){const dx=x-place.x,dz=z-place.z;back.x=dx*place.c-dz*place.s;back.z=dx*place.s+dz*place.c;back.y=y-place.y;},
  reset(){last=-1;shotIndex=-1;for(const e of exits)e.on=false;mass.clear();mass.show(false);veil.clear();veil.show(false);rig.rest();},
 };
 function cues(a,b){
  for(let i=0;i<cut.heart.length;i++)if(cut.heart[i]>a&&cut.heart[i]<=b)tell('heart',i,place.x,place.y+1,place.z);
  for(let i=0;i<cut.heaves.length;i++)if(cut.heaves[i][0]>a&&cut.heaves[i][0]<=b)tell('heave',i,place.x,place.y+1,place.z);
  for(let i=0;i<cut.limbs.length;i++){
   const c=cut.limbs[i],l=rig.limbs[i];
   if(c.press>a&&c.press<=b)tell('press',i,place.x,place.y+1,place.z);
   if(c.split>a&&c.split<=b)tell('split',i,exits[i].x,exits[i].y,exits[i].z);
   if(c.land>a&&c.land<=b){veil.shock(l.home.x,l.home.z,i<3?1:.55);tell('land',i,l.home.x,place.y,l.home.z);}
  }
  for(const [kind,at] of MARKS)if(at>a&&at<=b)tell(kind,-1,place.x,place.y+2,place.z);
 }
}
// Moments that are heard: the hush, the silence before she rises, each stretch of the back, the choir, the halo.
const MARKS=[['hush',.36],['shadow',1.8],['closed',5.6],['silence',10.78],['rise',11.15],['bone',11.95],['bone',12.3],['bone',12.78],['light',13.0],['moon',13.45],['prayer',14.02],['halo',14.1]];
