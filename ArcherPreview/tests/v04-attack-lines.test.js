import test from 'node:test';
import assert from 'node:assert/strict';
import {createAttackLines,createLineBook,lineFor,guardMeetsLine,LINES,LINE_GUARD,LINE_VECTOR} from '../src/v03/attack-lines.js';
import {evaluateSwordParry,SWORD_PARRY_CONFIG} from '../src/v03/sword-parry.js';
import {parseHTML} from 'linkedom';
import {createThreatEdge,screenSide} from '../src/v03/threat-edge.js';
import {tellBrainDt,tellState,impactIn,unseen,TELL} from '../src/v03/attack-tells.js';
import {classifyFoeTelegraph} from '../src/v03/attack-telegraph-fx.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';

const node=(x,y,z)=>({getAbsolutePosition:()=>({x,y,z}),isDisposed:()=>false});
// A foe 2 m in front of a warrior at the origin who faces +z: his right is -x (right-handed scene).
function foe({tip=[0,1,2],windup=true,remaining=.2,serial=3,brain={},...more}={}){
 return {active:true,kind:'goblin-warrior',actor:{position:{x:0,y:0,z:2}},nodes:{'mixamorig:Head':node(0,1.4,2)},weaponTipNode:node(...tip),brain:{hp:10,mode:'attack',state:'attack',nextHit:0,move:{id:'cut'},profile:{},...brain},tellState:{serial,windup,remaining,held:true,charge:false},...more};
}
const watch=(list,book)=>{const lines=createAttackLines({encounters:()=>list,player:()=>({x:0,y:0,z:0}),book});return lines;};

test('a blow is read from the side the weapon is drawn back to, as the warrior sees it',()=>{
 for(const [tip,line] of [[[-.6,1.3,2],'high_right'],[[.6,1.3,2],'high_left'],[[-.6,.3,2],'low_right'],[[.6,.3,2],'low_left'],[[.02,1.2,1.4],'center']]){
  const f=foe({tip}),threat=watch([f]).update();
  assert.equal(threat.line,line);assert.equal(f.attackLine.settled,true);assert.equal(threat.foe,f);
 }
 assert.equal(lineFor(.05,1,1.5),'center');
 for(const line of LINES)assert.ok(guardMeetsLine(LINE_GUARD[line],line),line+' is met by the guard that is lit');
});
test('the pose is read once it has formed; the next time the same attack is marked at once',()=>{
 const book=createLineBook(),f=foe({tip:[-.6,1.3,2],remaining:.8});f.tellState.held=false;
 const lines=watch([f],book);assert.equal(lines.update().line,null,'nothing is guessed from a pose that has not formed');
 f.tellState.remaining=.4;assert.equal(lines.update().line,'high_right');
 f.tellState.serial=4;f.tellState.remaining=.8;assert.equal(lines.update().line,'high_right','known from the first time');assert.equal(lines.threat.settled,false);
 f.weaponTipNode=node(.6,1.3,2);f.tellState.remaining=.3;assert.equal(lines.update().line,'high_left','and corrected when the pose says otherwise');
});
test('the soonest blow is the one to answer; charges, far foes and the fallen are not',()=>{
 const late=foe({tip:[-.6,1.3,2],remaining:.6}),soon=foe({tip:[.6,1.3,2],remaining:.2}),list=[late,soon],lines=watch(list);
 assert.equal(lines.update().foe,soon);
 soon.tellState.charge=true;assert.equal(lines.update().foe,late,'a charge is left to the feet');assert.equal(soon.attackLine.line,null);
 late.brain.hp=0;assert.equal(lines.update().line,null);
 const far=foe();far.actor.position.z=30;assert.equal(watch([far]).update().line,null);
 const archer=foe({brain:{move:null,profile:{missile:'arrow'}}});assert.equal(watch([archer]).update().line,'center','an arrow comes straight');
});
test('a guard toward the blow turns it; held for long it only stops it; the wrong way lets half through',()=>{
 const base={eligible:true,playerPos:{x:0,z:0},playerYaw:0,sourcePos:{x:0,z:2},stamina:100};
 const hold=guard=>({mode:'lever_hold',active:true,currentGuard:guard,transition:null});
 const ask=(guard,line,age=.8,more={})=>({...evaluateSwordParry({...base,lsState:hold(guard),guardChangeAge:age,line,...more})});
 assert.equal(ask('ochs_right','high_right').outcome,'timing_parry');assert.equal(ask('ochs_right','high_right').reason,'line_met');
 assert.equal(ask('zwerch_right','high_right').outcome,'timing_parry','the guard next to it is close enough');
 const held=ask('ochs_right','high_right',SWORD_PARRY_CONFIG.lineFreshSec+.1);assert.equal(held.outcome,'blade_block');assert.equal(held.damageScale,0);assert.ok(held.staminaDelta<0);
 const wrong=ask('ochs_left','low_right');assert.equal(wrong.outcome,'blade_block');assert.equal(wrong.damageScale,SWORD_PARRY_CONFIG.wrongLineDamageScale);
 assert.equal(ask('alber','high_right').outcome,'none','a guard that defends nothing is hit');
 assert.equal(ask('zwerch_hub','center').outcome,'timing_parry');assert.equal(ask('ochs_left','center').damageScale,SWORD_PARRY_CONFIG.wrongLineDamageScale);
 // Timing alone still works, whatever the line; grabs and blows from behind are still for the feet.
 assert.equal(ask('zwerch_hub','low_left',.1).outcome,'timing_parry');
 assert.equal(ask('ochs_right','high_right',.8,{grab:true}).outcome,'none');assert.equal(ask('ochs_right','high_right',.8,{sourcePos:{x:0,z:-2}}).outcome,'none');
});
test('the lit guard follows the picture: right is right, up is up',()=>{
 for(const line of LINES){const [x,y]=LINE_VECTOR[line];if(line.endsWith('right'))assert.ok(x>0);if(line.startsWith('high'))assert.ok(y>0);if(line==='center')assert.deepEqual([x,y],[0,0]);}
});
test('a point behind the eye is not seen, one in the middle of the picture is',()=>{
 // Perspective: x/z, y/z with w=z.
 const m=[1,0,0,0, 0,1,0,0, 0,0,1,1, 0,0,0,0],out={};
 assert.equal(screenSide(m,0,0,5,out).seen,true);assert.equal(screenSide(m,9,0,5,out).seen,false);assert.equal(out.behind,false);
 assert.equal(screenSide(m,0,0,-5,out).behind,true);assert.equal(out.seen,false);
});
test('an arrow points at a foe out of the picture; without one the page is not asked for its size',()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),host=doc.getElementById('app'),edge=createThreatEdge({doc,host});
 let asked=0;const box={get clientWidth(){asked++;return 800;},get clientHeight(){return 400;}},m=[1,0,0,0, 0,1,0,0, 0,0,1,1, 0,0,0,0];
 const at=(x,z,windup=true)=>({active:true,brain:{hp:5},attackLine:{line:'center'},tellState:{windup,remaining:.6},actor:{position:{x,y:0,z}}});
 edge.update([at(0,5),at(9,5,false)],m,box);edge.update([],m,box);edge.update(null,m,box);assert.equal(asked,0);assert.equal(edge.showing,false);
 edge.update([at(9,5),at(-9,5)],m,box);assert.equal(asked,1);assert.equal(edge.showing,true);
 const arrows=[...edge.element.children];assert.match(arrows[0].style.transform,/^translate\(366px/);assert.match(arrows[1].style.transform,/^translate\(-366px/);assert.equal(arrows[2].style.opacity||'0','0');
 edge.reset();assert.equal(edge.showing,false);edge.dispose();
});
test('every blow of a combination is told, the follow-up with a floor of its own',()=>{
 const brain=new ChapterEnemyBrain(CHAPTER_COMBAT['goblin-warrior'],{idle:1,walk:1,attack:1,hit:.5,death:1},'goblin-warrior');
 brain.engaged=true;brain.hasSight=true;brain.change('attack','attack');brain.move=brain.moves.find(move=>move.hits.length===2);
 const f={kind:'goblin-warrior',brain,active:true};let first=0,second=0,clock=0;const dt=1/60;
 for(let i=0;i<240&&brain.mode==='attack';i++){
  const step=tellBrainDt(f,dt),pass=brain.nextHit;brain.update(step,1,true);clock+=dt;
  if(brain.nextHit!==pass){if(pass===0)first=clock;else if(!second)second=clock-first;}
 }
 assert.ok(first>=TELL.min-.03,'first blow after '+first);assert.ok(second>=TELL.followMin-.03,'second blow '+second+' after the first');
 assert.equal(impactIn({kind:'elena',brain}),-1);assert.ok(tellState(f));
});

// The hidden bear of the herb hill (user, 2026-12-23: a red cross and a sound where nobody stood).
test('a foe the story keeps out of sight announces nothing; one it holds in sight does',()=>{
 const f=foe({tip:[-.6,1.3,2]});f.actor.isEnabled=()=>f.shown;f.shown=true;f.storyHold=()=>{};f.actor.rotation={y:0};
 assert.equal(unseen(f),false);assert.ok(watch([f]).update().foe,'the lesson\'s wolf is held and still shows its blow');assert.equal(classifyFoeTelegraph(f,{}),true);
 f.shown=false;assert.equal(unseen(f),true);
 assert.equal(watch([f]).update().foe,null);assert.equal(classifyFoeTelegraph(f,{}),false);
 f.storyHold=null;assert.equal(unseen(f),false,'only the story hides a foe for good');
});
