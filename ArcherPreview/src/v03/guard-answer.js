// Guard and cut in one (0.4, user 2026-12-23: "자세 변경 자체는 공격행위이자 방어행위. 공방일체 검술").
//
// While a blow is on its way the ring lights the guard that meets it (attack-lines.js). Taking that guard is one act: the
// blade crosses to that side as a plain cut and turns the blow with it. Nothing here is a number of its own: the cut is
// the plain guard-to-guard cut (strike-power.js 'plain', the stamina of any cut, the pause of any cut) and it turns the
// blow exactly when the bare guard shift it replaces would have (sword-parry.js reads `answers`). A shift that nothing is
// lit for stays the shift it was.
//
// Also here, because they belong to the same sign: which guard a push of the thumb, the mouse or the keys asks for while
// the guard is held, and the short arrow from the guard held now to the lit one. Pure: no scene, no DOM.
import {GUARDS} from '../longsword-review/meisterhau-data.js';
import {guardMeetsLine,LINE_GUARD,LINE_VECTOR} from './attack-lines.js';

// reach: beyond this (metres to its body) a blow that is not close yet is only met with the guard: a cut now would find air.
export const ANSWER=Object.freeze({reach:2.8,soon:.5,push:.5,back:.36,snap:.5,key:.3,quiet:.55,early:.25});

// The cut that takes `to` from `from`. Named by the way it travels, as classifyTransition names the longer ones.
export function answerCut(from,to){
 const a=GUARDS[from],b=GUARDS[to],dx=b.x-a.x,dy=b.y-a.y,right=Math.abs(dx)>.1?dx>0:b.x>=0,side=right?1:-1,upright=Math.abs(dx)<.4;
 const kind=dy<=-.55?(upright?'scheitel':right?'zorn_right':'zorn_left'):dy>=.55?'unterhau':Math.abs(dx)>=.95?(right?'zwerch_right':'zwerch_left'):right?'krump_right':'krump_left';
 // Out of the coil behind the back, and down beside the hip, the straight way bends the wrist too far and brushes the body
 // (measured on her skeleton): there the blade goes round crooked, as in the Krumphau.
 const whip=from==='vom_tag'?-1:a.y===0&&!a.isHub&&dy<=-.55?-Math.sign(b.x):0;
 return {
  kind,arcStyle:whip?'krumphau':'langort',whipDir:whip||side,label:kind,isStrike:true,answers:true,breaksBind:false,stopAtEnemy:true,
  stepDist:1,powerTier:1,lungeScale:.48,arcScale:1.12,
  attackZone:upright?(dy>0?'low_center':'high_center'):dy>=.55?(right?'low_left':'low_right'):(right?'high_left':'high_right'),
  edgeSign:upright?1:-side,duration:.30,activeWindow:[.22,.74],cooldownSec:.20,poiseDamage:28,interruptible:false,
  arcBoostFwd:.38,arcBoostUp:.13,weightShiftRight:upright?0:side*.07,
  step:{fwd:.70,right:upright?0:side*.18,leadFoot:right?'right':'left',lift:.12},damage:34,counters:[],
 };
}
// The transition a change of guard becomes while `threat` is lit, or null when it stays what it is. gap: metres to the foe's body.
export function answerShift(from,to,plain,threat,gap=0){
 if(!threat?.line||!guardMeetsLine(to,threat.line))return null;
 if(plain.isStrike){plain.answers=true;return plain;}
 // Up behind the back (Vom Tag) the blade is drawn, not cut with. An arrow is turned, not cut at; a foe still out of
 // reach is waited for.
 if(to==='vom_tag'||threat.foe?.brain?.profile?.missile||gap>ANSWER.reach&&threat.remaining>ANSWER.soon)return null;
 return answerCut(from,to);
}

// The guard a push asks for while the guard is held. x right, y up, 1 at the rim; from: the guard held now. Only guards
// that defend: the four quarters and the middle. The lit one takes a wider share of the ring, a thumb is not that exact.
export function pushedGuard(x,y,line,from='zwerch_hub'){
 const r=Math.hypot(x,y);if(r<(from==='zwerch_hub'?ANSWER.push:ANSWER.back))return 'zwerch_hub';
 const v=line&&line!=='center'?LINE_VECTOR[line]:null;
 if(v&&(x*v[0]+y*v[1])/(r*Math.hypot(v[0],v[1]))>=ANSWER.snap)return LINE_GUARD[line];
 return (y>=0?'ochs_':'pflug_')+(x<0?'left':'right');
}
// The movement keys have no slant of their own: left or right toward the lit side is enough, up or down must not
// contradict it; forward meets a straight blow. '' when they ask for nothing.
export function keyedGuard(x,y,line){
 if(!line)return '';const k=ANSWER.key,v=LINE_VECTOR[line];
 if(line==='center')return y>=k&&Math.abs(x)<k?LINE_GUARD.center:'';
 return Math.abs(x)>=k&&x*v[0]>0&&(Math.abs(y)<k||y*v[1]>0)?LINE_GUARD[line]:'';
}

// The arrow on the ring, in the ring's own units (viewBox 200, middle 100): from the guard held now to the lit one.
// '' when there is nowhere to go.
const RIM=50,HUB=19,HALF=4,HEAD=15,WING=10.5;
export function answerArrow(from,to){
 const a=GUARDS[from],b=GUARDS[to];if(!a||!b||from===to)return '';
 const x0=a.isHub?b.x*HUB:a.x*RIM,y0=a.isHub?-b.y*HUB:-a.y*RIM,x1=b.isHub?a.x*(HUB-5):b.x*RIM,y1=b.isHub?-a.y*(HUB-5):-b.y*RIM;
 const d=Math.hypot(x1-x0,y1-y0);if(d<1)return '';
 const ux=(x1-x0)/d,uy=(y1-y0)/d,head=Math.min(HEAD,d*.6),nx=x1-ux*head,ny=y1-uy*head;
 const p=(x,y,side,wide)=>`${(100+x-uy*side*wide).toFixed(1)} ${(100+y+ux*side*wide).toFixed(1)}`;
 return `M ${p(x0,y0,-1,HALF)} L ${p(nx,ny,-1,HALF)} L ${p(nx,ny,-1,WING)} L ${p(x1,y1,0,0)} L ${p(nx,ny,1,WING)} L ${p(nx,ny,1,HALF)} L ${p(x0,y0,1,HALF)} Z`;
}
