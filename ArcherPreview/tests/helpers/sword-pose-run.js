// A bout's worth of longsword states for pose tests: every guard to every other, the thrust, the throw, the finishing
// thrust, a deflected blade, steps forward and aside, the run in guard, the one-handed stance, a blade held in a bind.
import {Vector3} from '@babylonjs/core';
import {createLeverController} from '../../src/longsword-review/lever-controller.js';
export const GUARD_IDS=Object.freeze(['zwerch_hub','vom_tag','ochs_right','zwerch_right','pflug_right','alber','pflug_left','zwerch_left','ochs_left']);
const DT=1/60;
// each(frame, context, label): a fresh context per frame, the same for every rig the caller poses with it.
export function runSwordStates(each,{every=1}={}){
 const lever=createLeverController({});let frame=0;const target=new Vector3(.4,1.2,2.4),bind={active:true,guardPull:new Vector3(.02,-.03,-.09),tipPull:new Vector3(-.05,.02,-.04),contactTarget:new Vector3(.1,1.25,.75)};
 const walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0};
 const hold=(label,frames,change={})=>{for(let i=0;i<frames;i++){lever.step(DT,{});walk.phase=(walk.phase+.021)%1;if(frame++%every===0)each(frame,{leverState:lever.state,floorY:0,targetWorldPos:frame%3?target:null,walk,bindPull:null,oneHanded:false,...change},label);}};
 const settle=id=>{lever.clearStrikeCooldown();lever.triggerGuard(id,{keepHolding:true});};
 for(const from of GUARD_IDS)for(const to of GUARD_IDS){if(from===to)continue;settle(from);hold('to '+from,14);settle(to);hold(from+' > '+to,22);}
 lever.triggerThrust({});hold('thrust',34);lever.clearStrikeCooldown();lever.beginWrestleThrow();hold('throw',60);lever.reset();
 settle('ochs_right');hold('guard',10);lever.beginNeckExecution();hold('finish',60);lever.reset();
 settle('pflug_left');hold('guard',10);lever.applyDeflect('alber',{staggerSec:.35,wide:true,blowDown:true});hold('deflected',30);
 for(const [mode,forward,right] of [['walk_fb',1,0],['walk_fb',-1,0],['strafe',0,1]]){Object.assign(walk,{blend:1,mode,localFwd:forward,localRight:right,stride:mode==='strafe'?.22:.34});settle('ochs_left');hold('steps '+mode,30);}
 Object.assign(walk,{blend:1,sprintBlend:1,useClipRun:true,localFwd:1,localRight:0});settle('vom_tag');hold('run in guard',24);Object.assign(walk,{blend:0,sprintBlend:0,useClipRun:false});
 settle('zwerch_left');hold('one hand',24,{oneHanded:true});settle('pflug_right');hold('bind',24,{bindPull:bind});
 lever.releaseToIdle();hold('let go',24);return frame;
}
