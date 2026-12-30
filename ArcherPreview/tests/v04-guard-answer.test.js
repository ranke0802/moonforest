// Guard and cut in one (0.4, user 2026-12-23: the side the next blow comes from is red on the ring of guards; moving there
// defends and strikes at once). guard-answer.js, the lever that carries it, and the ring that says it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {createV03LongswordRuntime} from '../src/v03/v03-longsword-runtime.js';
import {createLeverController,LEVER_CONFIG} from '../src/longsword-review/lever-controller.js';
import {classifyTransition,GUARDS} from '../src/longsword-review/meisterhau-data.js';
import {BANDS} from '../src/v03/blade-band.js';
import {answerArrow,answerCut,answerShift,keyedGuard,ANSWER,keyRingGuard,slantLetGo,KEY_SLACK_MS} from '../src/v03/guard-answer.js';
import {guardMeetsLine,LINES,LINE_GUARD} from '../src/v03/attack-lines.js';
import {evaluateSwordParry} from '../src/v03/sword-parry.js';
import {guardCutDamage,GUARD_CUT} from '../src/v03/strike-power.js';
import {HUD_GROUPS} from '../src/hud-layout.js';

const SIDES=LINES.filter(line=>line!=='center'),IDS=Object.keys(GUARDS),DT=1/60;
const threatOf=(line,more={})=>({foe:{brain:{profile:{}},actor:{position:new Vector3(0,0,1.8)},radius:.45},line,remaining:.3,serial:1,...more});

test('the cut that takes the lit guard is the plain cut: its damage, its time, and only while a blow is lit there',()=>{
 for(const line of LINES)for(const from of IDS)for(const to of IDS){
  if(from===to)continue;const plain=classifyTransition(from,to),answer=answerShift(from,to,plain,threatOf(line));
  if(!guardMeetsLine(to,line)){assert.equal(answer,null,`${from}>${to} ${line}`);assert.equal(plain.answers,undefined);continue;}
  if(to==='vom_tag'&&!classifyTransition(from,to).isStrike){assert.equal(answer,null,'drawn back, not cut');continue;}
  assert.ok(answer.isStrike&&answer.answers,`${from}>${to}`);
  if(!classifyTransition(from,to).isStrike){assert.equal(guardCutDamage(answer),GUARD_CUT.plain);assert.ok(answer.duration<=.31&&answer.stopAtEnemy);assert.ok(answer.activeWindow[0]*answer.duration<.1,'the edge is there within a tenth of a second');}
  else assert.equal(guardCutDamage(answer),guardCutDamage(classifyTransition(from,to)),'a longer cut stays the cut it is');
 }
 const plain=classifyTransition('zwerch_hub','ochs_left');
 assert.equal(answerShift('zwerch_hub','ochs_left',plain,null),null);assert.equal(answerShift('zwerch_hub','ochs_left',plain,threatOf(null)),null);
 assert.equal(answerShift('ochs_left','zwerch_hub',classifyTransition('ochs_left','zwerch_hub'),{...threatOf('center'),foe:{brain:{profile:{missile:'arrow'}}}}),null,'an arrow is turned, not cut at');
 assert.equal(answerShift('zwerch_hub','ochs_left',plain,threatOf('high_left',{remaining:.8}),4),null,'far away and not close to landing: the guard alone');
 assert.ok(answerShift('zwerch_hub','ochs_left',plain,threatOf('high_left',{remaining:.3}),4));assert.ok(answerShift('zwerch_hub','ochs_left',plain,threatOf('high_left',{remaining:.8}),1));
});

test('it turns every blow the bare guard shift would have turned, at every moment, and no cut of another kind changes',()=>{
 const at={eligible:true,playerPos:{x:0,z:0},playerYaw:0,sourcePos:{x:0,z:2},stamina:100},turned=o=>o==='timing_parry'||o==='clash_parry';
 const ask=(to,transition,phase,age,line)=>evaluateSwordParry({...at,line,guardChangeAge:age,lsState:{active:true,mode:'lever_move',currentGuard:to,phase,transition}},{});
 for(const line of [null,...LINES])for(const to of ['zwerch_hub','ochs_left','ochs_right','pflug_left','pflug_right','vom_tag','alber'])for(let age=0;age<=.3;age+=.02){
  const bare=ask(to,{isStrike:false},1,age,line),cut=ask(to,answerCut(to==='zwerch_hub'?'ochs_left':'zwerch_hub',to),age/.3,age,line);
  if(turned(bare.outcome)){assert.equal(cut.outcome,'clash_parry',`${to} ${line} ${age}`);assert.equal(cut.staminaDelta,bare.staminaDelta);assert.equal(cut.damageScale,0);}
  else assert.ok(turned(cut.outcome)||cut.outcome===bare.outcome&&cut.damageScale===bare.damageScale,`${to} ${line} ${age}`);
 }
 assert.equal(ask('ochs_left',answerCut('zwerch_hub','ochs_left'),.9,.27,'high_left').reason,'answering_cut','to the very end of the swing');
 // An ordinary cut turns a blow only early in its swing, and only when it goes to the blow's side (user 2026-12-28).
 assert.equal(ask('ochs_left',{isStrike:true},.9,.3,'high_left').outcome,'none');assert.equal(ask('ochs_left',{isStrike:true},.3,.1,'high_left').reason,'meisterhau_clash');assert.equal(ask('ochs_left',{isStrike:true},.3,.1,'low_right').reason,'cut_elsewhere');assert.equal(ask('ochs_left',{isStrike:true},.3,.1,null).reason,'meisterhau_clash');
 assert.equal(evaluateSwordParry({...at,grab:true,lsState:{active:true,mode:'lever_move',currentGuard:'ochs_left',transition:answerCut('zwerch_hub','ochs_left')},line:'high_left',guardChangeAge:.1},{}).outcome,'none','a grab is for the feet');
});

test('the lever: one cut costs one cut; too soon after another, or out of breath, the guard is still taken',()=>{
 let spent=0,breath=true,line='high_left';
 const lever=createLeverController({onConsumeStrikeStamina:()=>{if(breath)spent++;return breath;},answerShift:(a,b,plain)=>answerShift(a,b,plain,threatOf(line))});
 const run=s=>{for(let t=0;t<s;t+=DT)lever.step(DT,{});},take=id=>lever.triggerGuard(id,{keepHolding:true});
 take('zwerch_hub');run(.2);take('ochs_left');assert.equal(lever.state.transition.answers,true);assert.equal(spent,1);
 let cut=false;for(let t=0;t<.34;t+=DT)cut=lever.step(DT,{}).activeCut||cut;assert.ok(cut);assert.equal(lever.state.currentGuard,'ochs_left');assert.equal(lever.state.mode,'lever_hold');
 // Straight on to the next blow: no second cut inside the pause, but the guard is there.
 line='high_right';assert.ok(lever.state.strikeCooldown>0);assert.equal(take('ochs_right'),true);assert.equal(lever.state.transition.isStrike,false);assert.equal(lever.state.currentGuard,'ochs_right');assert.equal(spent,1);
 run(.6);line='low_left';breath=false;assert.equal(take('pflug_left'),true);assert.equal(lever.state.transition.isStrike,false);assert.equal(lever.state.currentGuard,'pflug_left');assert.equal(spent,1);
 // Without a lit blow nothing is new.
 run(.6);breath=true;line=null;take('zwerch_hub');run(.4);take('ochs_left');assert.equal(lever.state.transition.kind,'guard_shift');assert.equal(spent,1);
});

test('J held: the keys toward the lit side ask for the guard that meets it',()=>{
 for(const line of SIDES){const g=GUARDS[LINE_GUARD[line]];assert.equal(keyedGuard(Math.sign(g.x),0,line),LINE_GUARD[line],'straight aside is near enough');assert.equal(keyedGuard(-Math.sign(g.x),0,line),'');}
 assert.equal(keyedGuard(-.7,-.7,'high_left'),'','down is not up');assert.equal(keyedGuard(0,0,'center'),'zwerch_hub');assert.equal(keyedGuard(0,1,'center'),'zwerch_hub');assert.equal(keyedGuard(-1,0,'center'),'');assert.equal(keyedGuard(-1,0,null),'');
});

test('the arrow head points out to the side to take, or from the side held now back to the middle, inside the rim',()=>{
 const points=d=>[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[m[1]-100,100-m[2]]);
 for(const kind of ['touch','pc'])for(const from of IDS)for(const line of LINES){
  const to=LINE_GUARD[line],d=answerArrow(from,to,kind);if(from===to){assert.equal(d,'');continue;}
  const p=points(d),[tip,left,right]=p,base=[(left[0]+right[0])/2,(left[1]+right[1])/2];assert.equal(p.length,3);
  for(const [x,y] of p)assert.ok(Math.hypot(x,y)<BANDS[kind].unit,`${from}>${to} on the button`);
  const side=GUARDS[to].isHub?GUARDS[from]:GUARDS[to],out=(tip[0]-base[0])*side.x+(tip[1]-base[1])*side.y;
  assert.ok(GUARDS[to].isHub?out<0:out>0,`${from}>${to} points there`);assert.ok(base[0]*side.x+base[1]*side.y>0,'at that side');
 }
});

// The whole ring, with a warrior at the origin who faces +z and one foe before him.
function ring({input='pc',style='longsword',rest=null}={}){
 const {document}=parseHTML(`<html><head></head><body><div id="app" data-hud-input="${input}"><button id="attack-button" type="button"></button></div><canvas id="c"></canvas></body></html>`),win=document.defaultView;
 const spot=(x,y,d)=>()=>({left:x-d/2,top:y-d/2,width:d,height:d,right:x+d/2,bottom:y+d/2});document.getElementById('attack-button').getBoundingClientRect=spot(742,302,84);
 const player={position:new Vector3(0,0,0),rotation:{y:0},getDescendants:()=>[]},foe={active:true,actor:{position:new Vector3(0,0,1.8)},brain:{hp:50,profile:{}},radius:.45},move={x:0,y:0},threat={foe:null,line:null,remaining:-1,serial:0};
 const ctrl={state:'idle',stamina:100,spent:0,action:null,spendStamina(){ctrl.spent++;return true;}},view=[1,0,0,0, 0,1,0,0, 0,0,1,1, 0,0,0,0];
 const taps=[],rt=createV03LongswordRuntime({doc:document,root:document.getElementById('app'),canvas:document.getElementById('c'),getWorld:()=>null,getPlayer:()=>player,getAnimator:()=>null,getController:()=>ctrl,getCamera:()=>({alpha:-Math.PI/2,getTransformationMatrix:()=>({m:view})}),
  getBattle:()=>({combatCount:1,encounters:[foe],nearestTarget:()=>foe}),getScabbard:()=>null,getMoveInput:()=>move,isEligible:()=>true,getDoppelganger:()=>null,getThreat:()=>threat,getRestGuard:()=>rest,getStyle:()=>style,onTapAttack:()=>taps.push(1)});
 const pad=document.getElementById('v03-ls-pad');
 const fire=(node,type,props)=>{const e=new win.Event(type,{bubbles:true,cancelable:true});Object.assign(e,props);node.dispatchEvent(e);};
 let serial=0;
 return {document,win,pad,rt,ctrl,foe,move,threat,taps,fire,
  run(s){for(let t=0;t<s;t+=DT){if(threat.line)threat.remaining=Math.max(0,threat.remaining-DT);rt.stepBeforeAnim(DT,{x:0,y:0});}},
  blow(line,remaining=.6,far=1.8){foe.actor.position.z=far;Object.assign(threat,{foe,line,remaining,serial:++serial});},calm(){Object.assign(threat,{foe:null,line:null,remaining:-1});},
  hit:line=>rt.evaluateIncomingHit({foe,line}),has:name=>pad.classList.contains(name),lit:()=>[...pad.querySelectorAll('.is-threat')].length,arrow:()=>pad.querySelector('.ls-answer').getAttribute('d')};
}

// User 2026-12-28, of the guard button beside it: "없애. 지금 방식에서는 칼 하나로 막기 다하는거임. 레슬링도 없애자."
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),HOLD=LEVER_CONFIG.holdEnterSec*1000+30;
test('one sword button does it all: no second button, and F, Q and the right mouse button raise no guard',()=>{
 for(const input of ['pc','touch']){
  const r=ring({input}),c=r.document.getElementById('c');assert.equal(r.document.querySelectorAll('button').length,1);r.blow('center',.2);
  for(const code of ['KeyF','KeyQ'])r.fire(r.win,'keydown',{code});
  r.fire(c,'pointerdown',{pointerType:'mouse',pointerId:3,button:2,buttons:2,clientX:9,clientY:9});r.fire(c,'pointerup',{pointerType:'mouse',pointerId:3,button:2,buttons:0,clientX:9,clientY:9});
  r.run(DT*3);assert.equal(r.rt.state.active,false,input);assert.equal(r.hit('center').outcome,'none');for(const gone of ['pressDefence','triggerWrestle','triggerParryTap'])assert.equal(gone in r.rt,false);r.rt.dispose();
 }
});
test('J and A: the red side is taken with the key, the blow is turned and the foe is cut, for one cut of stamina',async()=>{
 const r=ring();r.foe.actor.position.z=5;r.run(.1);r.blow('high_left',.9);r.run(DT);
 assert.ok(r.has('has-threat'));assert.equal(r.lit(),1);assert.ok(!r.has('is-met'));assert.equal(r.arrow(),answerArrow('zwerch_hub','ochs_left','pc'));
 r.rt.keyAttack(true);await wait(HOLD);r.run(.2);assert.equal(r.rt.state.currentGuard,'zwerch_hub');assert.ok(r.has('is-lever-open'),'held: the ring is open');assert.ok(!r.has('is-met'));
 r.move.x=-1;r.run(DT*2);assert.equal(r.rt.state.currentGuard,'ochs_left');assert.ok(r.rt.state.transition.answers);assert.ok(r.has('is-met'),'blue at once: the way there is the parry');assert.equal(r.ctrl.spent,1);
 let cut=false;for(let i=0;i<8;i++){r.run(DT*.9);cut||=r.rt.state.activeCut;}assert.ok(cut);
 const met=r.hit('high_left');assert.equal(met.outcome,'clash_parry');assert.equal(met.reason,'answering_cut');assert.equal(met.damageScale,0);
 r.move.x=0;r.calm();r.rt.keyAttack(false);r.run(1.2);assert.equal(r.rt.state.active,false,'let go, the blade comes down');r.rt.dispose();
});
test('J held and a key that was down for walking answers nothing; pressed again it does',async()=>{
 const r=ring();r.foe.actor.position.z=5;r.rt.keyAttack(true);await wait(HOLD);r.move.x=-1;r.run(.8);const walked=r.rt.state.currentGuard;assert.equal(walked,'zwerch_left');
 r.blow('low_left',.9);r.run(.2);assert.equal(r.rt.state.currentGuard,walked);r.move.x=0;r.run(DT*2);r.move.x=-1;r.run(.25);assert.equal(r.rt.state.currentGuard,'pflug_left');assert.ok(r.has('is-met'));r.rt.dispose();
});
// User 2026-12-30: "지금 키보드로 플레이할 때 j 누른 상태에서 방향키 상하 좌우만 됨. 대각선도 적용해줘."
test('J held: two keys at once are the slants of the ring, one key the straight ones, and letting one go a moment early swings nowhere else',async()=>{
 const S=Math.SQRT1_2,ways=[[0,1,'vom_tag'],[S,S,'ochs_right'],[1,0,'zwerch_right'],[S,-S,'pflug_right'],[0,-1,'alber'],[-S,-S,'pflug_left'],[-1,0,'zwerch_left'],[-S,S,'ochs_left']];
 for(const [x,y,id] of ways){assert.equal(keyRingGuard(x,y),id);assert.equal(keyRingGuard(Math.sign(x)*(Math.abs(x)>.1),Math.sign(y)*(Math.abs(y)>.1)),id,'also where the keys are not made one long');assert.ok(Math.sign(GUARDS[id].x)===Math.sign(x)&&Math.sign(GUARDS[id].y)===Math.sign(y),id+' lies there on the ring');}
 assert.equal(keyRingGuard(0,0),'');assert.equal(slantLetGo('ochs_right',0,1),true);assert.equal(slantLetGo('ochs_right',0,0),true);assert.equal(slantLetGo('ochs_right',0,-1),false);assert.equal(slantLetGo('vom_tag',1,0),false);assert.equal(slantLetGo('ochs_right',-S,S),false);
 const r=ring();r.foe.actor.position.z=5;r.rt.keyAttack(true);await wait(HOLD);
 for(const [x,y,id] of ways){r.move.x=x;r.move.y=y;r.run(DT);await wait(KEY_SLACK_MS+20);r.run(.5);assert.equal(r.rt.state.currentGuard,id);}
 // From the slant: one key up a moment before the other and before J. The cut comes out of the slant.
 r.move.x=S;r.move.y=S;r.run(.5);assert.equal(r.rt.state.currentGuard,'ochs_right');r.move.x=0;r.run(DT*2);assert.equal(r.rt.state.currentGuard,'ochs_right','not yet');r.move.y=0;r.run(DT);assert.equal(r.rt.state.currentGuard,'ochs_right');
 r.rt.keyAttack(false);r.run(DT);assert.equal(r.rt.state.transition.isStrike,true);r.run(1.4);
 // Held longer with one key it is that key's guard.
 r.rt.keyAttack(true);await wait(HOLD);r.move.x=S;r.move.y=S;r.run(.5);r.move.x=0;r.move.y=1;r.run(DT);await wait(KEY_SLACK_MS+20);r.run(.5);assert.equal(r.rt.state.currentGuard,'vom_tag');r.rt.dispose();
});
// User 2026-12-28, of the guard before Elena: "옥스로 막도록 해줘. 공격 자체도 상반신 공격이기도 하고."
test('before Elena the sword held comes up high, turns her light, and goes back there from another side',async()=>{
 for(const by of ['mouse','J']){
  const r=ring({rest:'ochs_left'}),c=r.document.getElementById('c');c.setPointerCapture=()=>{};r.foe.actor.position.z=6;r.run(.1);
  const at=(type,x,y,more={})=>r.fire(c,type,{pointerType:'mouse',pointerId:1,button:0,buttons:1,clientX:x,clientY:y,movementX:0,movementY:0,...more});
  if(by==='J'){r.rt.keyAttack(true);await wait(HOLD);}else at('pointerdown',300,300);
  let met=null;for(let i=0;i<30&&r.rt.state.currentGuard!=='ochs_left';i++)r.run(DT);assert.equal(r.rt.state.currentGuard,'ochs_left',by);assert.ok(!r.rt.state.transition.isStrike,'no cut in it');
  met=r.hit(null);assert.ok(['timing_parry','clash_parry'].includes(met.outcome),met.outcome);assert.equal(met.damageScale,0);
  r.run(.8);assert.equal(r.rt.state.currentGuard,'ochs_left');assert.equal(r.hit(null).outcome,'blade_block');
  if(by==='mouse'){at('pointermove',330,300);r.run(.5);assert.equal(r.rt.state.currentGuard,'zwerch_right');at('pointermove',300,300);r.run(.9);assert.equal(r.rt.state.currentGuard,'ochs_left','back in the middle it is the high one again');}
  r.rt.dispose();
 }
});
test('the ring held with the left button, and the thumb on the sword, answer too',()=>{
 const r=ring(),c=r.document.getElementById('c');c.setPointerCapture=()=>{};r.foe.actor.position.z=5;r.blow('low_left',.7);r.run(DT);
 const at=(type,x,y,more={})=>r.fire(c,type,{pointerType:'mouse',pointerId:1,button:0,buttons:1,clientX:x,clientY:y,movementX:0,movementY:0,...more});
 at('pointerdown',300,300);r.run(.2);at('pointermove',272,328);r.run(DT*2);assert.equal(r.rt.state.currentGuard,'pflug_left');assert.ok(r.rt.state.transition.answers);r.rt.dispose();
 const f=ring({input:'touch'}),sword=f.document.getElementById('attack-button'),thumb=(type,x,y)=>f.fire(sword,type,{pointerType:'touch',pointerId:7,button:0,clientX:x,clientY:y});f.foe.actor.position.z=5;f.blow('low_right',.9);f.run(DT);
 assert.equal(f.pad.style.left,'742.0px');assert.ok(f.has('has-threat'));thumb('pointerdown',742,302);f.run(.3);assert.ok(f.has('is-lever-open'));assert.equal(f.arrow(),answerArrow('zwerch_hub','pflug_right'));
 f.move.x=-1;f.run(.1);assert.equal(f.rt.state.currentGuard,'zwerch_hub','the stick of the other thumb only walks');
 thumb('pointermove',782,342);f.run(DT*3);assert.equal(f.rt.state.currentGuard,'pflug_right');assert.ok(f.has('is-met'));assert.equal(f.hit('low_right').outcome,'clash_parry');f.rt.dispose();
});

test('behind a shield nothing of this happens',()=>{
 const r=ring({style:'shield'});r.run(.1);r.blow('high_left',.6);r.run(DT*2);assert.ok(!r.has('has-threat'));
 r.rt.lever.triggerGuard('zwerch_left',{keepHolding:true});r.run(DT);assert.equal(r.rt.state.transition.answers,undefined);assert.equal(r.rt.state.transition.isStrike,false);assert.equal(r.ctrl.spent,0);r.rt.dispose();
});

test('a foe behind the eye or beside the picture is marked outside the ring, one in sight is not',()=>{
 const r=ring();r.blow('high_left');r.run(DT);assert.ok(!r.has('is-unseen'));
 r.foe.actor.position.set(9,0,3);r.run(DT);assert.ok(r.has('is-unseen'));assert.equal(r.pad.querySelector('.ls-unseen').getAttribute('transform'),'rotate(80 100 100)');
 r.foe.actor.position.set(0,0,-3);r.run(DT);assert.equal(Math.abs(Number(/rotate\((-?\d+)/.exec(r.pad.querySelector('.ls-unseen').getAttribute('transform'))[1])),180,'behind: below');
 r.calm();r.run(DT);assert.ok(!r.has('is-unseen'));r.rt.dispose();
});

test('red comes, bright red lands, blue is held: no amber left; the band has no place of its own in the HUD editor',()=>{
 const r=ring(),css=r.document.getElementById('v03-longsword-style').textContent;
 for(const old of ['255,148,48','#ffd08a','255,92,40'])assert.ok(!css.includes(old),old);
 assert.match(css,/\.ls-wedge\.is-threat\{fill:rgba\(196,30,34/);assert.match(css,/is-threat-near \.ls-wedge\.is-threat\{fill:rgb\(255,58,48\)/);assert.match(css,/is-met \.ls-wedge\.is-threat\{fill:rgba\(120,196,255/);
 assert.equal(r.pad.querySelector('.ls-answer').closest('#v03-ls-pad'),r.pad);r.run(DT);assert.equal(r.pad.style.left,'742.0px','with the mouse too it stands round the attack button and goes where that goes');assert.equal(HUD_GROUPS.some(group=>r.document.querySelector(group.selector)===r.pad),false);r.rt.dispose();
});

test('while a blow stays lit the ring is not written again every frame',()=>{
 const r=ring();r.foe.actor.position.z=5;r.blow('high_left',.9);r.run(DT*2);let writes=0;
 for(const node of [r.pad,...r.pad.querySelectorAll('*')]){const own=node.setAttribute.bind(node);node.setAttribute=(...args)=>{writes++;own(...args);};}
 r.run(.3);assert.equal(writes,0);assert.equal(ANSWER.reach>2,true);r.rt.dispose();
});

// Seen on her skeleton: no answering cut brushes the body (CLAUDE.md, no model through a model) or misses a foe two steps away.
test('every answering cut keeps the blade and the arms off the body and reaches',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const rig=await createWarriorRig(scene),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false}),aim=new Vector3(0,1.1,1.9),walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0};bio.setSwordScale(1.15);let cuts=0;
 for(const from of IDS)for(const to of IDS){
  const line=LINES.find(l=>guardMeetsLine(to,l));if(from===to||!line||to==='vom_tag'||classifyTransition(from,to).isStrike)continue;
  let on=false,near=Infinity,far=0,bend=0;const lever=createLeverController({answerShift:(a,b,plain)=>on?answerShift(a,b,plain,threatOf(line)):null});
  const frames=(n,look)=>{for(let i=0;i<n;i++){lever.step(DT,{});bio.restore();rig.animator.update(DT);rig.root.computeWorldMatrix(true);bio.apply({leverState:lever.state,floorY:0,targetWorldPos:aim,walk,bindPull:null});if(!look)continue;const m=bio.metrics;near=Math.min(near,m.minBodyClearanceMm);bend=Math.max(bend,m.leftWristDeg,m.rightWristDeg);if(lever.state.activeCut)far=Math.max(far,m.tipWorld.z);}};
  lever.triggerGuard(from,{keepHolding:true});frames(36);on=true;lever.clearStrikeCooldown();lever.triggerGuard(to,{keepHolding:true});assert.equal(lever.state.transition.answers,true);frames(20,true);cuts++;
  assert.ok(near>20,`${from}>${to}: ${near.toFixed(0)} mm`);assert.ok(far>1.2,`${from}>${to} reaches ${far.toFixed(2)} m`);assert.ok(bend<112,`${from}>${to} bends ${bend.toFixed(0)}`);
 }
 assert.ok(cuts>24);
});
