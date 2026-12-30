// A bout's worth of longsword states for pose tests: every guard to every other, the thrust, the throw, the finishing
// thrust, a deflected blade, steps forward and aside, the run in guard, the one-handed stance, a blade held in a bind.
import {Vector3} from '@babylonjs/core';
import {createLeverController} from '../../src/longsword-review/lever-controller.js';
import {classifyTransition} from '../../src/longsword-review/meisterhau-data.js';
import {guardMeetsLine,LINES} from '../../src/v03/attack-lines.js';
import {answerCut} from '../../src/v03/guard-answer.js';
export const GUARD_IDS=Object.freeze(['zwerch_hub','vom_tag','ochs_right','zwerch_right','pflug_right','alber','pflug_left','zwerch_left','ochs_left']);
const DT=1/60;
// each(frame, context, label): a fresh context per frame, the same for every rig the caller poses with it.
export function runSwordStates(each,{every=1,pairs=true}={}){
 const lever=createLeverController({});let frame=0;const target=new Vector3(.4,1.2,2.4),bind={active:true,guardPull:new Vector3(.02,-.03,-.09),tipPull:new Vector3(-.05,.02,-.04),contactTarget:new Vector3(.1,1.25,.75)};
 const walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0};
 const hold=(label,frames,change={})=>{for(let i=0;i<frames;i++){lever.step(DT,{});walk.phase=(walk.phase+.021)%1;if(frame++%every===0)each(frame,{leverState:lever.state,floorY:0,targetWorldPos:frame%3?target:null,walk,bindPull:null,oneHanded:false,...change},label);}};
 const settle=id=>{lever.clearStrikeCooldown();lever.triggerGuard(id,{keepHolding:true});};
 if(pairs)for(const from of GUARD_IDS)for(const to of GUARD_IDS){if(from===to)continue;settle(from);hold('to '+from,14);settle(to);hold(from+' > '+to,22);}
 lever.triggerThrust({});hold('thrust',34);lever.clearStrikeCooldown();lever.beginWrestleThrow();hold('throw',60);lever.reset();
 settle('ochs_right');hold('guard',10);lever.beginNeckExecution();hold('finish',60);lever.reset();
 settle('pflug_left');hold('guard',10);lever.applyDeflect('alber',{staggerSec:.35,wide:true,blowDown:true});hold('deflected',30);
 for(const [mode,forward,right] of [['walk_fb',1,0],['walk_fb',-1,0],['strafe',0,1]]){Object.assign(walk,{blend:1,mode,localFwd:forward,localRight:right,stride:mode==='strafe'?.22:.34});settle('ochs_left');hold('steps '+mode,30);}
 Object.assign(walk,{blend:1,sprintBlend:1,useClipRun:true,localFwd:1,localRight:0});settle('vom_tag');hold('run in guard',24);Object.assign(walk,{blend:0,sprintBlend:0,useClipRun:false});
 settle('zwerch_left');hold('one hand',24,{oneHanded:true});settle('pflug_right');hold('bind',24,{bindPull:bind});
 lever.releaseToIdle();hold('let go',24);return frame;
}
// Every guard to every other from a guard that is really held (in the bout above each cut breaks off the way into its guard): four frames still, the cut in
// 22, four frames still.
// only: a guard; the ways into it and out of it alone. run: all of it on the run (the clip under it is the caller's).
export function runCleanCuts(each,{only=null,run=false}={}){
 let frame=0,seq=run?19000:9000;const target=new Vector3(.2,1.2,2.4),walk={blend:run?1:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:run,sprintBlend:run?1:0},on=run?'run ':'';
 const at=(from,to,mode,phase,transition,label,deterministic)=>each(frame++,{leverState:{active:true,weight:1,mode,fromGuard:from,toGuard:to,currentGuard:to,phase,stepProgress:phase,holdClock:mode==='lever_hold'?.3:0,leverNx:0,leverNy:0,pivotSeq:seq,activeCut:!!transition&&phase>=transition.activeWindow[0]&&phase<=transition.activeWindow[1],transition},floorY:0,targetWorldPos:target,walk,bindPull:null,oneHanded:false,deterministic},on+label);
 for(const from of GUARD_IDS)for(const to of GUARD_IDS){
  if(from===to||only&&from!==only&&to!==only)continue;const plain=classifyTransition(from,to);
  // the cut itself; and where it is only a shift, the cut that answers a blow (v03/guard-answer.js)
  for(const transition of [plain,!run&&!plain.isStrike&&to!=='vom_tag'&&LINES.some(line=>guardMeetsLine(to,line))?answerCut(from,to):null]){
   if(!transition)continue;const n=transition.answers?18:22;seq++;for(let i=0;i<4;i++)at(from,from,'lever_hold',1,null,'ready '+from,i===0);
   seq++;for(let i=1;i<=n;i++)at(from,to,'lever_move',i/n,transition,from+' > '+to+(transition.answers?' answer':''),false);for(let i=0;i<4;i++)at(to,to,'lever_hold',1,null,'ready '+to,false);
  }
 }
 return frame;
}
// What the bout above leaves out: the thrust from every guard that has one, a blade flung aside each way, steps and the run in every guard.
// clip(name): the clip under the pose from here on ('idle' or 'run').
export function runMoreSwordStates(each,{every=1,clip=()=>{}}={}){
 const lever=createLeverController({});let frame=0;const target=new Vector3(.2,1.2,2.4),walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0};
 const hold=(label,frames)=>{for(let i=0;i<frames;i++){lever.step(DT,{});walk.phase=(walk.phase+.021)%1;if(frame++%every===0)each(frame,{leverState:lever.state,floorY:0,targetWorldPos:target,walk,bindPull:null,oneHanded:false},label);}};
 const settle=id=>{lever.clearStrikeCooldown();lever.triggerGuard(id,{keepHolding:true});};
 for(const from of GUARD_IDS){if(from==='vom_tag')continue;settle(from);hold('ready '+from,34);lever.clearStrikeCooldown();lever.triggerThrust({});hold('thrust '+from,34);}
 for(const from of GUARD_IDS)for(const [name,how] of [['down',{blowDown:true}],['back left',{blowBack:true,blowSide:-1}],['back right',{blowBack:true}],['left',{blowSide:-1}],['right',{}]]){settle(from);hold('ready '+from,30);lever.applyDeflect('alber',{staggerSec:.42,wide:true,...how});hold('flung '+name+' from '+from,30);}
 for(const from of GUARD_IDS){settle(from);hold('ready '+from,30);for(const [mode,forward,right] of [['walk_fb',1,0],['walk_fb',-1,0],['strafe',0,1],['strafe',0,-1]]){Object.assign(walk,{blend:1,mode,localFwd:forward,localRight:right,stride:mode==='strafe'?.22:.34});hold('steps in '+from,48);}
  Object.assign(walk,{sprintBlend:1,useClipRun:true,localFwd:1,localRight:0,mode:'walk_fb'});clip('run');hold('run in '+from,44);settle(from==='pflug_right'?'ochs_left':'pflug_right');hold('cut on the run from '+from,24);Object.assign(walk,{blend:0,sprintBlend:0,useClipRun:false});clip('idle');hold('halt',10);}
 return frame;
}
