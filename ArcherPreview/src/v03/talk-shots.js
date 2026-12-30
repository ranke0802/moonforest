// A talk is told as chapter 2's scenes are (0.4, user 2026-12-24: "1장에서도 2장과 마찬가지로 컷씬 재생 시 대사 출력 방식 교체"): the
// camera stands in the world on whoever speaks, and the words are a caption at the foot (v03.css), with no box and no painting of
// the speaker. This file is the camera of a talk with somebody who stands there: story.js interact().
//
// A shot belongs to a speaker, not to a line: over the listener's shoulder, from the head to about the waist, never a tight face.
// The eye is nearly on the line between the two, just beside the listener's head, level with the face: the speaker looks a little past
// the lens. Every eye of one talk is on the same side of the line between the two (180°). A cut where the speaker changes; inside a shot a
// slow push. A longer talk begins with both of them from the side.
//
// Only a clean picture is taken: a place for the eye that can be walked up to, no wall or trunk between it and the speaker, nobody
// else in the way. Where there is none (a narrow place, in the saddle) nothing is moved and the play's own camera stays: the words
// are a caption all the same. Where only people are in the way, they are left out of the picture until the talk is over (`veil`, clear-view.js;
// user 2026-12-29: whoever speaks is seen, and nobody stands before him). Whatever ends the talk, end() gives the camera back as it was, number for number.
//
// The same for what stands there (`things`, lens-things.js; user 2026-12-30: the open leaf of the village gate over half of the picture and over her arm: "이런식으로 컷씬 중에 물체에 가리는건 최대한
// 지양해줘"): no leaf, post, wall, trunk, cart or roof before the one who speaks, none right at the lens, none over more than a tenth of the picture. Where all the usual places are taken, the eye
// goes nearer, past the listener, or farther round (TALK.tight); where not even that is free, the thing itself is not in this picture and is back at the next cut.
//
// What she says to herself (user 2026-12-25, chapter 1 told as chapter 2 is) has two shots, asked for by its lines (shot:'over', shot:'hero'):
// over her shoulder at what she has before her, and her own face from the front. alone() begins it; it ends as a talk does.
//
// Nothing is made per frame: update() writes the camera and one held point (main.js follows it exactly, `cameraFocus`).
import {reducedMotion} from './accessibility.js';
import {askew} from './party/stage-lens.js';
import {aspectOf,bodyOf,judge} from './clear-view.js';
import {look as through,stands} from './lens-things.js';

// gap: how far apart the two stand, metres. single/two: the eye behind the listener (back) or off the middle (off), beside the
// line (side), each in the order they are tried. drop: the point looked at, below the top of the head. eye: the eye's own height
// below that of the speaker's head. near: nobody nearer to the eye; clear: nor to the way it looks. push: share of the way in.
export const TALK=Object.freeze({
 gap:Object.freeze([1.4,1.8]),
 // The last ones are from between the two, past the listener.
 single:Object.freeze([[.34,.52],[.55,.56],[.18,.50],[.85,.62],[.34,.38],[1.05,.46],[-.24,.36],[-.34,.28],[-.12,.42]].map(row=>Object.freeze(row))),
 two:Object.freeze([2.75,3.1,2.45]),
 // Where a thing takes the usual places: from between the two, past the listener; then farther off and round, where a face is small enough to be seen from the side; [back, off, up].
 tight:Object.freeze([[-.42,.28],[-.42,.14],[-.55,.20],[-.30,.05],[-.55,.02],[.75,1.05],[1.05,1.25],[.60,1.55],[1.35,.75],[1.35,.45,.30],[1.60,.70,.42]].map(row=>Object.freeze(row))),
 twoTight:Object.freeze([2.2,3.4,2.0,3.7]),
 // turn: radians off his own front from which somebody who sits is still talked to. fov: the play's lens (world.js).
 turn:.5,fov:.65,
 // Who is with them and speaks too: [along the line, across it on the far side] from the hero; and how near his face is seen, from between the two.
 third:Object.freeze([[.25,1.2],[-.05,1.3],[.5,1.15],[.25,1.5],[-.35,1.15],[.1,1.7],[.8,1.3],[-.6,1.5]].map(row=>Object.freeze(row))),
 thirdEye:Object.freeze([[1.35,0],[1.35,.2],[1.35,-.2],[1.2,0],[1.55,0],[1.2,.25],[1.2,-.25]].map(row=>Object.freeze(row))),
 // Alone. over: the eye behind her and beside the line to what she sees. face: before her and off her front, radians (stage-lens.js: no slant).
 // rise: the eye over her shoulder, above the top of her head. level, middle: the eye before her face and the point looked at, below it.
 // ahead: metres of the view that must be open; body: how wide the way to somebody she looks at;
 // leaves: metres to each side of the view's first stretch without a trunk or a rock, the first that has all the shots asked for (somebody: the first three); steps: metres she may go nearer to him, stay: never nearer than this; reach: the point looked at is no farther than this; mark: its height over the ground there.
 over:Object.freeze([[1.45,.52],[1.2,.56],[1.75,.5],[1.45,.75],[1,.6],[1.8,.85],[1.3,.95]].map(row=>Object.freeze(row))),
 face:Object.freeze([[1.62,.22],[1.62,.1],[1.62,-.22],[1.42,.2],[1.42,-.1],[1.85,.24]].map(row=>Object.freeze(row))),
 ahead:4.5,body:.7,leaves:Object.freeze([2.6,1.9,1.5,.5,.1]),steps:Object.freeze([0,1.2,2.4,3.6,4.8,5.6]),stay:6,reach:6,mark:1.42,rise:-.12,level:.20,middle:.43,follow:1.6,
 shoulderOf:Object.freeze([[.45,.95],[.15,1.05],[.8,.8]].map(row=>Object.freeze(row))),
 // sides, open: looks beside the middle of the picture, radians, and how far a wall must be from the lens there, metres.
 sides:Object.freeze([-.52,-.28,.28,.52]),open:1.7,
 beside:6, // metres: farther off he is a voice
 nearest:1.12, // metres: no closer to a face than this (stage-lens.js)
 drop:.46,eye:.10,twoDrop:.52,twoEye:.16,near:.42,clear:.34,shoulder:.20,aside:.16,push:.05,seconds:8,room:.10,opening:4,
});
// A near face is seen from before it, by the one rule of chapter 2's scenes (party/stage-lens.js). They face each other.
const slanted=(who,other,x,z)=>askew({role:null,head:{x:who.x,y:0,z:who.z},face:Math.atan2(other.x-who.x,other.z-who.z)},{x,y:0,z},TALK.fov);
// How near (x,z) comes to the way from a to b.
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};

// Whether the way from a to b goes through something long that stands there: {x,z,yaw,wide,back,ahead}, metres from its own middle.
export function crosses(box,a,b,room=0){
 const s=Math.sin(box.yaw),c=Math.cos(box.yaw),along=p=>(p.x-box.x)*s+(p.z-box.z)*c,across=p=>(p.x-box.x)*c-(p.z-box.z)*s;let from=0,to=1;
 for(const [p,q,low,high] of [[along(a),along(b),-box.back-room,box.ahead+room],[across(a),across(b),-box.wide-room,box.wide+room]]){
  const d=q-p;if(Math.abs(d)<1e-6){if(p<low||p>high)return false;continue;}
  const u=(low-p)/d,v=(high-p)/d;from=Math.max(from,Math.min(u,v));to=Math.min(to,Math.max(u,v));if(from>to)return false;
 }
 return true;
}

// How many of four looks into the sides of the picture end at a wall or a post right before the lens (0..4). At the village gate a pillar
// lay over the right half of Rika's picture while she spoke with Jeffrey (2026-12-25).
export function walls(eye,who,clear){
 const yaw=Math.atan2(who.x-eye.x,who.z-eye.z);let n=0;
 for(const turn of TALK.sides){const x=Math.sin(yaw+turn),z=Math.cos(yaw+turn);if(!clear({x:eye.x+x*.1,z:eye.z+z*.1},{x:eye.x+x*TALK.open,z:eye.z+z*TALK.open},.02))n++;}
 return n;
}
// Where the eye may be for `who` heard by `other`, on side s of the line hero → partner. others: [{x,z}] who else is about.
// Returns the clean place {x,z} with the fewest walls beside the view, the first of them, or null.
// picture(eye): what is wrong with it (clear-view.js judge), 0 for nothing.
export function singleEye(who,other,sign,{clear,others=[],picture=null,places=TALK.single}){
 const d=Math.hypot(who.x-other.x,who.z-other.z)||1,ux=(who.x-other.x)/d,uz=(who.z-other.z)/d;let best=null,least=Infinity;
 for(const [back,side,up=0] of places){
  // The same half of the ground for both: the way across is that of the line hero → partner, whoever is seen.
  const x=other.x-ux*back+sign.x*side,z=other.z-uz*back+sign.z*side;if(slanted(who,other,x,z)||!clear(who,{x,z}))continue;
  if(beside(other.x,other.z,x,z,who.x,who.z)<TALK.shoulder||places===TALK.tight&&Math.hypot(x-who.x,z-who.z)<TALK.nearest)continue;
  let free=true;for(const one of others)if(Math.hypot(one.x-x,one.z-z)<TALK.near||beside(one.x,one.z,x,z,who.x,who.z)<TALK.clear){free=false;break;}
  if(!free||picture&&picture({x,z,up},who)>0)continue;const near=walls({x,z},who,clear);if(near<least){least=near;best=up?{x,z,up}:{x,z};if(!near)break;}
 }
 return best;
}
export function twoEye(a,b,sign,{clear,others=[],picture=null,places=TALK.single}){
 const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
 for(const off of places===TALK.tight?TALK.twoTight:TALK.two){
  const x=mx+sign.x*off,z=mz+sign.z*off;if(slanted(a,b,x,z)||slanted(b,a,x,z)||!clear(a,{x,z})||!clear(b,{x,z}))continue;
  let free=true;for(const one of others)if(Math.hypot(one.x-x,one.z-z)<TALK.near||beside(one.x,one.z,x,z,mx,mz)<TALK.clear+.25){free=false;break;}
  if(free&&!(picture&&picture({x,z},a,b)>0))return {x,z};
 }
 return null;
}

// How many of the others stand in the picture of `who`, near his outline: before him or up to three metres behind.
export function crowd(eye,who,others){
 const vx=who.x-eye.x,vz=who.z-eye.z,far=Math.hypot(vx,vz)||1;let n=0;
 for(const one of others){const x=one.x-eye.x,z=one.z-eye.z,d=Math.hypot(x,z);if(d<far+3&&(x*vx+z*vz)/(d*far||1)>.968)n++;}
 return n;
}

// Alone: where the eye may be behind `me` looking along (ux,uz), on the side `sign`; {x,z} or null. rise(eye): whether the ground lets it see.
// clear(a,b): a way she could walk; clear(a,b,'view'): what is before the lens, as wide as leaves hang.
export function overEye(me,ux,uz,sign,{clear,others=[],rise=()=>true,free:open=()=>true}){
 for(const [back,side] of TALK.over){
  const eye={x:me.x-ux*back+sign.x*side,z:me.z-uz*back+sign.z*side},far={x:eye.x+ux*TALK.ahead,z:eye.z+uz*TALK.ahead};
  if(!clear(me,eye)||!clear(eye,far,'view')||!rise(eye))continue;let free=true;
  for(const one of others)if(Math.hypot(one.x-eye.x,one.z-eye.z)<TALK.near+.2||beside(one.x,one.z,eye.x,eye.z,far.x,far.z)<TALK.clear){free=false;break;}
  if(free&&open(eye,'over'))return eye;
 }
 return null;
}
export function faceEye(me,ux,uz,sign,{clear,others=[],free:open=()=>true}){
 const yaw=Math.atan2(ux,uz),side=Math.sign(sign.x*uz-sign.z*ux)||1;
 for(const [far,turn] of TALK.face){
  const to=yaw+turn*side,eye={x:me.x+Math.sin(to)*far,z:me.z+Math.cos(to)*far};if(!clear(me,eye))continue;let free=true;
  for(const one of others)if(Math.hypot(one.x-eye.x,one.z-eye.z)<TALK.near+.2||beside(one.x,one.z,eye.x,eye.z,me.x,me.z)<TALK.clear){free=false;break;}
  if(free&&open(eye,'face'))return eye;
 }
 return null;
}

// solid(): what stands there and is no part of the map's paths, the horse in the shafts and its wagon ([{x,z,yaw,wide,back,ahead}]), or null: its head hid the driver's face
// (user 2026-12-29). veil(one, on): one of people() is left out of the picture.
// things(x,z): what stands round there, by its own triangles (lens-things.js), or null; hide(on) of one: it is out of the picture.
// people(): who else stands about, [{x,z,height,member}] (the story's cast, the one beside the hero: no member); heroName(): what the played one is
// called in the lines ('나', '엘레나', '요아힘').
// third(): who is with the hero and may speak in the talk, {id,name,height} or null; stand(spot): he goes there ({x,z,yaw,at: whom he
// looks at}), null: he is free again. Until 2026-12-24 his words were heard over the innkeeper's face ("…둘이 타도 됩니다").
export function createTalkShots({api,people=()=>[],solid=()=>null,things=()=>null,heroName=()=>'나',heroHeight=()=>1.7,heroTop=heroHeight,third=()=>null,stand=()=>false,veil=()=>{},reduced=reducedMotion}){
 const focus={x:0,y:0,z:0,snap:true};
 let talk=null,saved=null,shot='',time=0,alpha=0,beta=0,radius=0;const veiled=[],gone=new Set();
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 function clear(from,to,room=TALK.room){
  const nav=api.world?.navigation;try{if(nav?.segmentClear?.({x:from.x,y:0,z:from.z},{x:to.x,y:0,z:to.z},room,true)===false)return false;}catch{/* open ground */}
  const boxes=solid();if(boxes)for(const box of boxes)if(crosses(box,from,to,room))return false;return true;
 }
 // Whoever spoils this picture of `who` is not in it, nor in the next ones of this talk: he goes at a cut and is back at the last one.
 function leaveOut(who,height,eye){
  const camera=api.world?.camera,rows=people().filter(one=>one?.member&&one.member!==talk.member&&!veiled.includes(one)&&!veiled.some(gone=>gone.member===one.member)&&Math.hypot(one.x-who.x,one.z-who.z)>.3);if(!rows.length)return;
  const all=rows.map(one=>Object.assign(bodyOf(one,one.height??1.7,ground(one.x,one.z)),{one}));
  judge(bodyOf(who,height,ground(who.x,who.z)),all,eye,focus,{fov:camera?.fov??TALK.fov,aspect:aspectOf(camera),bad:body=>{veiled.push(body.one);veil(body.one,true);}});
 }
 const clean=(who,height,at,ey)=>{const eye={x:at.x,y:ey,z:at.z};leaveOut(who,height,eye);takeAway(bodyOf(who,height,ground(who.x,who.z)),eye);};
 function letBack(){for(const one of veiled)veil(one,false);veiled.length=0;putBack();}
 // A thing that still spoils the picture is not in it: from this cut to the next one.
 const lensOf=camera=>({fov:camera?.fov??TALK.fov,aspect:aspectOf(camera)});
 function putBack(){for(const thing of gone)thing.hide(false);gone.clear();}
 function takeAway(who,eye){if(!talk?.things?.length)return;for(const thing of through(talk.things,eye,focus,who,lensOf(api.world?.camera)).bad)if(thing.hide&&!gone.has(thing)){gone.add(thing);thing.hide(true);}}
 // Ground to stand on. Before the village gate the road goes on past the circle of the map (movementLimit): there nobody had a place beside her,
 // and what Joachim said was heard over Jeffrey's face (2026-12-26).
 function standable(p,room){const nav=api.world?.navigation;if(!nav?.free)return true;const limit=api.movementLimit?.(p);return (limit===undefined?nav.free(p,room):nav.free(p,room,limit))!==false;}
 const upright=(p,list)=>!list?.length||stands(list,p.x,ground(p.x,p.z),p.z);
 // Whether she could have walked there, round a bush at most.
 function reach(a,b){
  if(clear(a,b,.4))return true;if(!clear(b,b,.4))return false;let way=null,at=a,long=0;try{way=api.world?.navigation?.path?.(a,b,.34)??null;}catch{/* no way */}
  if(!way?.length)return false;for(const p of way){long+=Math.hypot(p.x-at.x,p.z-at.z);at=p;}return Math.hypot(at.x-b.x,at.z-b.z)<.3&&long<Math.hypot(b.x-a.x,b.z-a.z)+1.6;
 }
 function write(camera){
  const k=reduced()?0:TALK.push*Math.min(1,time/TALK.seconds);
  camera.alpha=alpha;camera.beta=beta;camera.radius=radius*(1-k);camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;
 }
 // From an eye {x,z} at height ey to the point looked at.
 function look(name,eye,ey,tx,ty,tz){
  const camera=api.world?.camera;if(!camera)return;putBack();
  const dx=eye.x-tx,dy=ey-ty,dz=eye.z-tz,r=Math.hypot(dx,dy,dz)||1;focus.x=tx;focus.y=ty;focus.z=tz;
  alpha=Math.atan2(dz,dx);beta=Math.acos(Math.max(-1,Math.min(1,dy/r)));radius=r;time=0;shot=name;
  camera.lowerRadiusLimit=Math.min(saved.lower??.3,.3);camera.upperRadiusLimit=Math.max(saved.upper??0,8);camera.upperBetaLimit=Math.max(saved.betaUpper??0,1.7);camera.minZ=Math.min(saved.minZ??.1,.1);write(camera);
 }
 // Where he who is with them stands, and from where his face is seen, or null.
 // keep: the ways the lens looks in this talk ([eye, whom]); mirrored: he may stand on that side of the two.
 function besides(me,partner,sign,others,keep=null,list=null,tall=1.8){
  if(keep)sign={x:-sign.x,z:-sign.z};
  const d=Math.hypot(partner.x-me.x,partner.z-me.z)||1,ux=(partner.x-me.x)/d,uz=(partner.z-me.z)/d,at={x:(me.x+partner.x)/2,z:(me.z+partner.z)/2},all=[me,partner,...others];
  for(const [along,across] of TALK.third){
   const x=me.x+ux*along-sign.x*across,z=me.z+uz*along-sign.z*across;if(!standable({x,z},.32)||!upright({x,z},list)||!clear(me,{x,z})||all.some(one=>Math.hypot(one.x-x,one.z-z)<.7)||keep?.some(([eye,who])=>eye&&(beside(x,z,eye.x,eye.z,who.x,who.z)<.62||Math.hypot(eye.x-x,eye.z-z)<.6)))continue;
   const yaw=Math.atan2(at.x-x,at.z-z);
   for(const [far,turn] of TALK.thirdEye){
    const eye={x:x+Math.sin(yaw+turn)*far,z:z+Math.cos(yaw+turn)*far};if(!clear({x,z},eye)||all.some(one=>Math.hypot(one.x-eye.x,one.z-eye.z)<TALK.near||beside(one.x,one.z,eye.x,eye.z,x,z)<TALK.clear))continue;
    if(list?.length){const y=ground(x,z)+tall;if(through(list,{x:eye.x,y:y-TALK.eye,z:eye.z},{x,y:y-TALK.drop,z},bodyOf({x,z},tall,y-tall),lensOf(api.world?.camera)).cost>0)continue;}
    return {x,z,yaw,at,eye};
   }
  }
  return null;
 }
 // He who is with them and says nothing stood wherever his walk had left him, often right behind the one who spoke (seen 2026-12-25): during the
 // talk he is at her other shoulder, half a step back. Or null: no room there.
 function shoulder({me,ux,uz,sign,others,things:list},partner){
  for(const [back,side] of TALK.shoulderOf){
   const x=me.x-ux*back-sign.x*side,z=me.z-uz*back-sign.z*side;if(!standable({x,z},.32)||!upright({x,z},list)||!clear(me,{x,z})||others.some(one=>Math.hypot(one.x-x,one.z-z)<.7))continue;
   return {x,z,yaw:Math.atan2(partner.x-x,partner.z-z),at:partner};
  }
  return null;
 }
 // facing: the way somebody sits who does not turn round for a talk, or null. guest: the id of who is with them and has words too.
 // aside: the id of who is with them, has no words and will stand at her other shoulder.
 function plan(partner,facing=null,guest=null,aside=null){
  const hero=api.getPlayer?.()?.position;if(!hero||!partner)return null;
  let dx=partner.x-hero.x,dz=partner.z-hero.z;const d=Math.hypot(dx,dz);if(!(d>.2))return null;
  // She comes round to where his face is.
  let round=false;if(facing!==null){const off=Math.atan2(-dx,-dz)-facing,by=Math.atan2(Math.sin(off),Math.cos(off));if(Math.abs(by)>TALK.turn){const to=facing+Math.sign(by)*TALK.turn;dx=-Math.sin(to)*d;dz=-Math.cos(to)*d;round=true;}}
  const ux=dx/d,uz=dz/d,gap=Math.max(TALK.gap[0],Math.min(TALK.gap[1],d)),others=people().filter(one=>one&&(guest===null||one.id!==guest)&&(aside===null||one.id!==aside)&&Math.hypot(one.x-partner.x,one.z-partner.z)>.3&&Math.hypot(one.x-hero.x,one.z-hero.z)>.3);
  // Nearer or a step back, if there is ground for it and nobody on it.
  const list=things((hero.x+partner.x)/2,(hero.z+partner.z)/2)??[];
  let me={x:hero.x,z:hero.z};if(round||Math.abs(gap-d)>.04){const to={x:partner.x-ux*gap,z:partner.z-uz*gap};if(clear(hero,to)&&standable(to,.35)&&upright(to,list)&&!others.some(one=>Math.hypot(one.x-to.x,one.z-to.z)<.6))me=to;else if(round||d<1||d>2.8)return null;}
  const base=api.world?.camera,side=base?Math.sign(Math.sin(base.alpha)*ux-Math.cos(base.alpha)*uz)||1:1,lens={fov:base?.fov??TALK.fov,aspect:aspectOf(base)};let best=null;
  const tallHer=heroHeight()??1.7,tallHim=partner.height??1.7,hers={...bodyOf(me,heroTop()??1.7,ground(me.x,me.z)),listens:true},his={...bodyOf(partner,tallHim,ground(partner.x,partner.z)),listens:true};
  // The side the player already looks from, unless the other one has more room. First with everybody where he stands; where that shows only one of the
  // two, with those who can be left out of the picture not counted (leaveOut).
  // Then, where a leaf, a wall, a trunk or a cart takes the usual places, from the closer and the farther ones; at last with those things not in the picture (takeAway).
  const crowds=others.some(one=>one.member)?[others,others.filter(one=>!one.member)]:[others];
  for(const [places,barred] of list.length?[[TALK.single,list],[TALK.tight,list],[TALK.single,null]]:[[TALK.single,null]]){
  const rank=best?best.score:-1;
  for(const about of crowds){
   const bodies=about.map(one=>bodyOf(one,one.height??1.7,ground(one.x,one.z)));
   for(const s of [side,-side]){
    const sign={x:-uz*s,z:ux*s},picture=(eye,who,with_=null)=>{
     const him=who===partner,y=ground(who.x,who.z)+(him?tallHim:tallHer),at={x:eye.x,y:y-TALK.eye+(eye.up??0),z:eye.z};
     if(with_){const top=(his.foot+hers.foot)/2+Math.max(tallHer,tallHim),aim={x:(me.x+partner.x)/2,y:top-TALK.twoDrop,z:(me.z+partner.z)/2};at.y=top-TALK.twoEye;return judge(his,bodies,at,aim,lens)+judge(hers,bodies,at,aim,lens)||(barred?through(barred,at,aim,his,lens).cost+through(barred,at,aim,hers,lens).cost:0);}
     const aim={x:who.x+sign.x*TALK.aside,y:y-TALK.drop,z:who.z+sign.z*TALK.aside};return judge(him?his:hers,[...bodies,him?hers:his],at,aim,lens)||(barred?through(barred,at,aim,him?his:hers,lens).cost:0);};
    const opts={clear,others:about,picture,places},them=singleEye(partner,me,sign,opts),her=singleEye(me,partner,sign,opts),both=twoEye(me,partner,sign,opts),score=(them?4:0)+(her?2:0)+(both?1:0)-(them?Math.min(.9,.3*crowd(them,partner,about)+.12*walls(them,partner,clear)):0)-(her?.05*walls(her,me,clear):0);
    if(them&&(!best||score>best.score+(rank>=0?1:0)))best={score,them,her,both,sign};if(score===7)break;
   }
   if(best?.her)break;
  }
  if(best?.her)break;
  }
  const near=list.length?list:null,mateTall=third()?.height??1.8;
  return best&&{...best,me,others,ux,uz,things:near,yaw:Math.atan2(ux,uz),guest:guest!==null?besides(me,partner,best.sign,others,null,near,mateTall)??besides(me,partner,best.sign,others.filter(one=>!one.member),null,near,mateTall)??besides(me,partner,best.sign,others,[[best.them,partner],[best.her,me],[best.both,me],[best.both,partner]],near,mateTall)??(near?besides(me,partner,best.sign,others,null,null)??besides(me,partner,best.sign,others.filter(one=>!one.member)):null):null};
 }
 // A third one of the village who says something while he stands by them: from before his face, on the side of the two.
 function besideThem(name){
  if(talk.aside?.name===name)return true;const {me,partner}=talk,mx=(me.x+partner.x)/2,mz=(me.z+partner.z)/2;
  const one=people().filter(row=>row?.member?.npc?.name===name&&row.member!==talk.member&&Math.hypot(row.x-mx,row.z-mz)<TALK.beside).sort((a,b)=>Math.hypot(a.x-mx,a.z-mz)-Math.hypot(b.x-mx,b.z-mz))[0];if(!one)return false;
  // He looks at them, or, where the lens would be behind him, the way he stands.
  one.member.visual.talk?.(true,()=>talk?.me??null);talk.turned=one.member;
  const d=Math.hypot(mx-one.x,mz-one.z)||1,ux=(mx-one.x)/d,uz=(mz-one.z)/d,other={x:one.x+ux*1.5,z:one.z+uz*1.5},who={x:one.x,z:one.z},height=one.height??1.7,camera=api.world?.camera,lens={fov:camera?.fov??TALK.fov,aspect:aspectOf(camera)},rest=[me,partner].map((at,i)=>bodyOf(at,i?talk.height:talk.tall,ground(at.x,at.z))),body=bodyOf(who,height,ground(who.x,who.z));let best=null,least=Infinity;
  for(const s of [1,-1]){
   const sign={x:-uz*s,z:ux*s};
   for(const [back,side] of TALK.single){
    const x=other.x-ux*back+sign.x*side,z=other.z-uz*back+sign.z*side;if(slanted(who,other,x,z)||!clear(who,{x,z}))continue;const y=body.crown,at={x,y:y-TALK.eye,z},aim={x:who.x,y:y-TALK.drop,z:who.z},cost=judge(body,rest,at,aim,lens)+.2*walls({x,z},who,clear)+Math.min(.7,through(talk.things,at,aim,body,lens).cost*.3);if(cost<least){least=cost;best={x,z};}
   }
  }
  if(!best||least>=1)return false;talk.aside={name,x:one.x,z:one.z,height,eye:best};return true;
 }
 // The way over her shoulder. at: what she sees, which may walk; the eye stands.
 function sight(k){
  const at=talk.at,eye=talk.over,base=ground(talk.me.x,talk.me.z),dx=at.x-eye.x,dz=at.z-eye.z,d=Math.max(1.5,Math.hypot(dx,dz)),ty=Math.min(ground(at.x,at.z),base+d*.25)+TALK.mark;
  talk.dx+=(dx/d-talk.dx)*k;talk.dz+=(dz/d-talk.dz)*k;talk.dy+=((ty-talk.ey)/d-talk.dy)*k;const reach=Math.min(d,TALK.reach);
  focus.x=eye.x+talk.dx*reach;focus.y=talk.ey+talk.dy*reach;focus.z=eye.z+talk.dz*reach;
 }
 function lone(name){
  if(name===shot)return;const {me,sign,seenTall}=talk,y=ground(me.x,me.z)+seenTall;
  if(name==='over'&&talk.over){talk.dx=talk.dy=talk.dz=0;sight(1);const eyeAhead={x:talk.over.x+talk.dx*3.2,z:talk.over.z+talk.dz*3.2};look('over',talk.over,talk.ey,focus.x,focus.y,focus.z);clean({x:eyeAhead.x,z:eyeAhead.z},1.7,talk.over,talk.ey);clean(me,talk.tall,talk.over,talk.ey);return;}
  if(name==='hero'&&talk.her){look('hero',talk.her,y-TALK.level,me.x,y-TALK.middle,me.z);clean(me,talk.tall,talk.her,y-TALK.level);}
 }
 return {
  // What she says to herself. at: what she looks at ({x,z}, read every frame, let go at the end) or null: straight ahead. lines: their `shot`;
  // others: who else is near and has a body (foes). Returns whether the camera went there; false: the play's own view stays.
  alone(at,lines,others=[],bare=false){
   if(talk)this.end();
   const camera=api.world?.camera,actor=api.getPlayer?.(),first=lines?.[0]?.shot;
   if(!first||!camera||!Number.isFinite(camera.radius)||!Number.isFinite(camera.alpha)||!actor?.position||api.world?.riding?.active||api.world?.firstPerson?.active)return false;
   const from={x:actor.position.x,z:actor.position.z},turn=api.forwardYaw?.()??0,ahead=(actor.rotation?.y??0)-turn;
   if(at&&!(Math.hypot(at.x-from.x,at.z-from.z)>.6))at=null;
   const all=[...(bare?people().filter(one=>!one?.member):people()),...others].filter(one=>one&&one!==at&&Math.hypot(one.x-from.x,one.z-from.z)>.3),want=name=>lines.some(line=>line.shot===name),tall=heroTop()??1.7,seenTall=heroHeight()??1.7,foe=at!==null&&others.includes(at);
   const seen=at??{x:from.x+Math.sin(ahead)*8,z:from.z+Math.cos(ahead)*8};let me=from,base=0,open=0;
   const free=(a,b,room)=>room==='view'?clear(a,b,open):clear(a,b)&&clear(b,b,Math.min(open,1.2)),opts={clear:free,others:all,rise(eye){
    // Somebody she looks at is seen whole, not behind a rock or a trunk.
    const far=Math.hypot(seen.x-eye.x,seen.z-eye.z)||1;if(foe){const k=Math.max(0,1-1/far);if(!clear(eye,{x:eye.x+(seen.x-eye.x)*k,z:eye.z+(seen.z-eye.z)*k},TALK.body))return false;}
    const ey=Math.max(base+tall+TALK.rise,ground(eye.x,eye.z)+.7),ty=ground(seen.x,seen.z)+TALK.mark;if(ey>base+tall+.6)return false;
    for(let k=.1;k<.95;k+=.1)if(ground(eye.x+(seen.x-eye.x)*k,eye.z+(seen.z-eye.z)*k)>ey+(ty-ey)*k-(far*k<4?.4:.05))return false;return true;}};
   const list=things(from.x,from.z)??[],lens=lensOf(camera),hers=at=>bodyOf(at,tall,ground(at.x,at.z));let barred=list;
   let best=null,ux=0,uz=1;const full=4+(want('over')?1:0)+(want('hero')?1:0);
   // The roomiest place first (leaves hang wider than a trunk's collider). For somebody she looks at she may go a few steps nearer; a place
   // is looked at from where she is, and rather from a narrow stand than not at all.
   for(const now of list.length?[list,null]:[null]){barred=now;
   for(const room of foe?TALK.leaves.slice(0,3):TALK.leaves){
    for(const step of foe?TALK.steps:[0]){
     const d=Math.hypot(seen.x-from.x,seen.z-from.z);ux=(seen.x-from.x)/d;uz=(seen.z-from.z)/d;if(step&&d-step<TALK.stay)break;
     me=step?{x:from.x+ux*step,z:from.z+uz*step}:from;if(step&&(!reach(from,me)||!upright(me,list)))continue;base=ground(me.x,me.z);open=room;
     const side=Math.sign(Math.sin(camera.alpha)*ux-Math.cos(camera.alpha)*uz)||1;
     for(const s of [side,-side]){
      const sign={x:-uz*s,z:ux*s};opts.free=(eye,kind)=>{if(!barred)return true;const body=hers(me);if(kind==='face')return through(barred,{x:eye.x,y:base+seenTall-TALK.level,z:eye.z},{x:me.x,y:base+seenTall-TALK.middle,z:me.z},body,lens).cost<=0;
        const y=Math.max(base+tall+TALK.rise,ground(eye.x,eye.z)+.7);return through(barred,{x:eye.x,y,z:eye.z},{x:eye.x+ux*4,y:y-.12,z:eye.z+uz*4},body,lens).cost<=0;};
      const over=want('over')?overEye(me,ux,uz,sign,opts):null,her=want('hero')?faceEye(me,ux,uz,sign,opts):null,score=((first==='over'?over:her)?4:0)+(over?1:0)+(her?1:0);
      if(score>=4&&(!best||score>best.score))best={score,sign,over,her,me,ux,uz,base};
     }
     if(best?.score===full)break;
    }
    if(best?.score===full)break;
   }
   if(best)break;
   }
   // Only somebody of the village is in the way: without him.
   if(!best&&all.some(one=>one.member)&&!bare)return this.alone(at,lines,others,true);
   if(!best)return false;({me,ux,uz,base}=best);
   if(me!==from){actor.position.x=me.x;actor.position.z=me.z;api.world?.terrain?.place?.(actor.position);}
   talk={alone:true,things:list.length?list:null,member:{npc:{name:null}},guest:null,me,at:seen,sign:best.sign,over:best.over,her:best.her,tall,seenTall,ey:best.over?Math.max(base+tall+TALK.rise,ground(best.over.x,best.over.z)+.7):0,dx:0,dy:0,dz:0};
   saved={camera,radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
   if(actor.rotation)actor.rotation.y=Math.atan2(ux,uz)+turn;
   shot='';lone(first);return true;
  },
  // member: {npc, visual:{position,height}}. Returns whether the camera went there; false: the play's own view stays.
  // names: who speaks in this talk.
  begin(member,names=null){
   if(talk?.member===member)return true;if(talk)this.end();
   const camera=api.world?.camera,at=member?.visual?.position,actor=api.getPlayer?.();
   if(!camera||!Number.isFinite(camera.radius)||!Number.isFinite(camera.alpha)||!at||!actor?.position||api.world?.riding?.active||api.world?.firstPerson?.active)return false;
   const partner={x:at.x,z:at.z,height:member.visual.height??1.7},mate=third(),guest=mate&&names?.includes(mate.name)?mate:null,sits=member.visual.seated===true?member.npc?.yaw??0:null;let made=plan(partner,sits,guest?.id??null,guest?null:mate?.id??null),quiet=false;
   if(mate&&!guest){const place=made&&shoulder(made,partner);quiet=!!place&&stand(place)!==false;if(!quiet)made=plan(partner,sits);}
   if(!made){if(quiet)stand(null);return false;}
   if(made.guest&&stand(made.guest)===false)made.guest=null;
   talk={member,partner,...made,quiet,guestName:made.guest?guest.name:null,guestTall:guest?.height??1.8,height:member.visual.height??1.7,tall:heroHeight()??1.7,lines:0};
   saved={camera,radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
   if(made.me.x!==actor.position.x||made.me.z!==actor.position.z){actor.position.x=made.me.x;actor.position.z=made.me.z;api.world?.terrain?.place?.(actor.position);}
   if(actor.rotation)actor.rotation.y=made.yaw+(api.forwardYaw?.()??0);
   shot='';this.on('them');return true;
  },
  // name: 'them' the one talked to, 'hero', 'two' both, 'guest' who is with them.
  on(name){
   if(!talk||name===shot)return;if(talk.alone){lone(name);return;}const {me,partner,sign}=talk;
   if(name==='two'&&talk.both){const y=(ground(me.x,me.z)+ground(partner.x,partner.z))/2+Math.max(talk.height,talk.tall);look('two',talk.both,y-TALK.twoEye,(me.x+partner.x)/2,y-TALK.twoDrop,(me.z+partner.z)/2);clean(me,talk.tall,talk.both,y-TALK.twoEye);clean(partner,talk.height,talk.both,y-TALK.twoEye);return;}
   if(name==='guest'){const one=talk.guest,y=ground(one.x,one.z)+talk.guestTall;look('guest',one.eye,y-TALK.eye,one.x,y-TALK.drop,one.z);clean(one,talk.guestTall,one.eye,y-TALK.eye);return;}
  if(name==='aside'){const one=talk.aside,y=ground(one.x,one.z)+one.height;look('aside',one.eye,y-TALK.eye,one.x,y-TALK.drop,one.z);clean(one,one.height,one.eye,y-TALK.eye);return;}
   const hero=name==='hero'&&!!talk.her,who=hero?me:partner,eye=hero?talk.her:talk.them,y=ground(who.x,who.z)+(hero?talk.tall:talk.height);
   if(hero===(shot==='hero')&&shot&&shot!=='two'&&shot!=='guest'&&shot!=='aside')return;
   // A little off the middle, to the side the speaker looks from: the room is before the face.
   look(hero?'hero':'them',eye,y-TALK.eye+(eye.up??0),who.x+sign.x*TALK.aside,y-TALK.drop,who.z+sign.z*TALK.aside);clean(who,hero?talk.tall:talk.height,eye,y-TALK.eye+(eye.up??0));
  },
  // A line stands there: who says it, its number and how many there are. want: the shot the line itself asks for (data `shot`: 'hero',
  // 'them', 'two'), whoever speaks: while the chief tells what he hid, she is seen hearing it. No room for it: the one talked to.
  line(who,index=0,total=1,want=null){
   if(!talk)return;if(want){this.on(want);return;}const name=who==='나'||who===heroName()?'hero':who===talk.member.npc?.name||!who?'them':talk.guest&&who===talk.guestName?'guest':null;
   if(index===0&&total>=TALK.opening&&talk.both&&name!==null){this.on('two');return;}
   // Somebody else who stands there has his own shot (Halian beside his father, c2-plan); a voice from farther off: the picture stays.
   if(name)this.on(name);else if(who&&!talk.alone&&besideThem(who))this.on('aside');
  },
  update(dt){
   if(!talk)return;const camera=api.world?.camera;if(camera!==saved.camera){if(talk.guest||talk.quiet)stand(null);veiled.length=0;talk=saved=null;shot='';return;}
   if(dt>0)time+=dt;
   if(talk.alone&&shot==='over'){sight(dt>0?1-Math.exp(-TALK.follow*dt):0);const l=Math.hypot(talk.dx,talk.dy,talk.dz)||1;alpha=Math.atan2(-talk.dz,-talk.dx);beta=Math.acos(Math.max(-1,Math.min(1,-talk.dy/l)));}
   write(camera);
  },
  end(){
   if(!talk){saved=null;return;}const was=saved,camera=api.world?.camera;if(talk.guest||talk.quiet)stand(null);talk.turned?.visual.talk?.(false);letBack();talk=null;saved=null;shot='';
   if(!was||camera!==was.camera)return; // another map has its own
   camera.lowerRadiusLimit=was.lower;camera.upperRadiusLimit=was.upper;camera.upperBetaLimit=was.betaUpper;camera.minZ=was.minZ;camera.radius=was.radius;camera.beta=was.beta;camera.alpha=was.alpha;
  },
  // What is laid out for this talk ({me, partner, them, her, both, over, at, guest}), or null: whoever walks about keeps out of it (talk-room.js).
  get film(){return talk;},
  get active(){return !!talk;},get cameraFocus(){return talk?focus:null;},get shot(){return shot||null;},
  inspect:()=>talk?{shot,alpha:+alpha.toFixed(2),beta:+beta.toFixed(2),radius:+radius.toFixed(2),me:talk.me,both:!!talk.both,her:!!talk.her,guest:talk.guest?{x:talk.guest.x,z:talk.guest.z}:null}:null,
 };
}
