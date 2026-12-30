// What stands between the lens and the people, picture by picture, with the real things of the map (lens-scenery.js) and the story's own cameras: talks at the village gate, gathered scenes.
// (Told sets of chapter 2: lens-told.js.) Measured with four times the sight lines the cameras themselves use.
import {look,stands} from '../../src/v03/lens-things.js';
import {createTalkShots} from '../../src/v03/talk-shots.js';
import {createGather} from '../../src/v03/story-gather.js';
import * as ONE from '../../src/v03/data/chapter1.js';
import {STANDS,TWO,around,eyeOf,groundOf,navOf,stageOf,stepsOf,talksOf} from './speaker-audit.js';
import {sceneryOf} from './lens-scenery.js';
import {mapScenePlacements} from './lens-places.js';

export const MOST=.12;   // of a picture that may lie behind things nearer than the one who is seen
const LENS=.65,once=new Map();
export function sceneAt(map,at,reach=13){const key=map+' '+at.map(p=>p.x+','+p.z).join(' ');if(!once.has(key))once.set(key,(async()=>sceneryOf(map,await mapScenePlacements(map),at,{reach,ground:groundOf(map)}))());return once.get(key);}
// The things a camera is given, with those it takes out of the picture for a shot.
// blind: as it was before 30 December, the camera knows only the paths of the map.
export function handed(scene,blind=false){const hidden=new Set();if(blind)return {hidden,things:()=>null};return {hidden,things:(x,z)=>{const list=scene.things(x,z);for(const o of list)o.hide=on=>on?hidden.add(o):hidden.delete(o);return list;}};}
export function measure(scene,hidden,eye,aim,who,aspect,fov=LENS){const r=look(scene.things(eye.x,eye.z,12).filter(o=>!hidden.has(o)),eye,{x:aim.x,y:aim.y,z:aim.z},who,{aspect,fov,fine:2,share:MOST});return {...r,bad:r.bad.map(o=>o.id)};}
const row=(r,hidden,rest)=>({...rest,share:r.share,face:r.face,breast:r.breast,lens:r.lens,cost:r.cost,bad:r.bad,hidden:[...hidden].map(o=>o.id)});
export const say=r=>`${r.name}: ${Math.round(r.share*100)}%${r.face?' face '+Math.round(r.face*100)+'%':''}${r.breast?' breast '+Math.round(r.breast*100)+'%':''}${r.lens?' at the lens':''} ${r.bad.join(' ')} (eye ${[r.eye.x,r.eye.y,r.eye.z].map(v=>v.toFixed(2)).join(', ')})`;

/** Two who talk anywhere in and round the gateway, the lens on either side. open: 1, 0 or between. */
export async function gateways({open=1,aspect=16/9,step=.8,blind=false}={}){
 const scene=await sceneAt('village',[{x:0,z:54}],14),nav=navOf('village'),ground=groundOf('village'),rows=[];scene.leaves(open);
 const free=(x,z)=>nav.free({x,z},.34,Infinity)&&stands(scene.things(x,z,2),x,ground(x,z),z);
 for(let px=-3.4;px<=3;px+=step)for(let pz=48.8;pz<=58.6;pz+=step){if(!free(px,pz))continue;
  for(const at of around({x:px,z:pz},1.9)){const {x,z}=at;if(!free(x,z)||!nav.segmentClear(at,{x:px,z:pz},.05)||scene.things(px,pz,3).some(o=>o.meets(x,ground(x,z)+1.3,z,px,ground(px,pz)+1.3,pz)))continue;
   for(const off of [-.6,.6]){
    const yaw=Math.atan2(px-x,pz-z),camera={alpha:Math.atan2(-Math.cos(yaw),-Math.sin(yaw))+off,beta:1.1,radius:9,fov:LENS,getEngine:()=>({getRenderWidth:()=>1000*aspect,getRenderHeight:()=>1000})},player={position:{x,y:ground(x,z),z},rotation:{y:yaw}},{hidden,things}=handed(scene,blind);
    const api={movementLimit:()=>undefined,world:{camera,mapId:'village',riding:{active:false},terrain:{heightAt:ground,place(p){p.y=ground(p.x,p.z);}},navigation:nav},getPlayer:()=>player,forwardYaw:()=>0,viewPartner(){}},member={npc:{id:'youth',name:'제프리'},visual:{position:{x:px,z:pz},height:1.62}};
    const shots=createTalkShots({api,things,heroHeight:()=>1.54,heroTop:()=>1.7,reduced:()=>true});if(!shots.begin(member,['제프리','나'])){rows.push({name:'no camera',eye:player.position,share:0,cost:1,bad:[],hidden:[]});continue;}
    for(const [who,index] of [['제프리',0],['제프리',1],['나',2]]){
     shots.line(who,index,4);const f=shots.cameraFocus,eye=eyeOf(camera,f),hero=shots.shot==='hero',p=hero?player.position:member.visual.position,foot=ground(p.x,p.z);
     rows.push(row(measure(scene,hidden,eye,f,{x:p.x,z:p.z,foot,crown:foot+(hero?1.7:1.62)},aspect),hidden,{name:`${shots.shot}, he at ${px.toFixed(1)},${pz.toFixed(1)}, she ${player.position.x.toFixed(1)},${player.position.z.toFixed(1)}, gate ${open}`,shot:shots.shot,who,eye,aim:{...f},me:{x:player.position.x,z:player.position.z},he:{x:px,z:pz},open}));
    }
    shots.end();if(hidden.size)throw new Error('left out for good: '+[...hidden].map(o=>o.id));
   }}}
 return rows;
}
/** Every talk of both chapters with somebody who stands within `reach` metres of a place of the village, from all round him. */
export async function talksNear({at={x:0,z:54},reach=9,open=1,aspect=16/9,ways=12,far=[1.4,2,2.6],map='village',blind=false}={}){
 const scene=await sceneAt(map,[at],reach+9),nav=navOf(map),ground=groundOf(map),rows=[];if(map==='village')scene.leaves(open);
 for(const content of [ONE,TWO])for(const talk of talksOf(content)){
  if(talk.npc.map!==map||Math.hypot(talk.npc.x-at.x,talk.npc.z-at.z)>reach)continue;const lines=content.DIALOGUES[talk.scene];
  for(const d of far)for(const p of around(talk.npc,d,ways,talk.npc.yaw??0)){
   if(!nav.free(p,.34,Infinity)||!nav.segmentClear(p,talk.npc,.05)||!stands(scene.things(p.x,p.z,2),p.x,ground(p.x,p.z),p.z))continue;
   const s=stageOf({content,key:talk.key,map,at:p,aspect,yaw:Math.atan2(talk.npc.x-p.x,talk.npc.z-p.z)}),member=s.cast.find(one=>one.npc.id===talk.npc.id);if(!member||s.cast.some(one=>one!==member&&Math.hypot(one.visual.position.x-p.x,one.visual.position.z-p.z)<.5))continue;
   const {hidden,things}=handed(scene,blind),shots=createTalkShots({...s,things,reduced:()=>true}),seen=new Set();shots.begin(member,lines.map(line=>line.who));
   lines.forEach((line,i)=>{shots.line(line.who,i,lines.length,line.shot??null);const f=shots.cameraFocus,shot=shots.shot;if(!line.who||line.illustration||seen.has(shot))return;if(!f){seen.add(shot);rows.push({name:`${talk.scene} ${i+1} ${line.who}: no camera of its own from ${p.x.toFixed(1)},${p.z.toFixed(1)}`,none:true,scene:talk.scene,line:i,eye:s.player.position,share:0,face:0,breast:0,cost:0,bad:[],hidden:[],at:p});return;}seen.add(shot);
    const eye=eyeOf(s.camera,f),who=s.bodies().find(one=>shot==='hero'?one.id==='hero':shot==='guest'?one.id===s.mate?.id:shot==='aside'?one.name===line.who:one.id===talk.npc.id);
    rows.push(row(measure(scene,hidden,eye,f,who,aspect),hidden,{name:`${talk.scene} ${i+1} ${line.who} (${shot}) from ${p.x.toFixed(1)},${p.z.toFixed(1)}, gate ${open}`,scene:talk.scene,line:i,shot,who:line.who,eye,aim:{...f},at:p,open}));});
   shots.end();
  }
 }
 return rows;
}
/** Every line of every gathered scene, from every place she may stand in. */
export async function gathered({aspect=16/9,blind=false}={}){
 const rows=[];
 for(const content of [ONE,TWO])for(const {step,key} of stepsOf(content)){
  if(!step.gather)continue;const lines=content.DIALOGUES[step.scene];if(lines[0]?.cue?.set)continue;const spots=STANDS[key]??[step.at],nav=navOf(step.map),ground=groundOf(step.map),scene=await sceneAt(step.map,spots);
  for(const at of spots){
   if(nav&&!nav.free(at,.34,Infinity)||!stands(scene.things(at.x,at.z,2),at.x,ground(at.x,at.z),at.z))continue;
   const s=stageOf({content,key,map:step.map,at,aspect,yaw:Math.atan2(step.gather[0].x-at.x,step.gather[0].z-at.z)}),{hidden,things}=handed(scene,blind);
   for(const one of step.gather){const member=s.cast.find(m=>m.npc.id===one.id);if(member)member.visual.place(one.x,0,one.z,one.yaw??0);}
   const gather=createGather({api:s.api,cast:s.cast,log:{step:()=>step},mate:()=>s.mate,stand:s.stand,played:s.played,solid:s.solid,things,heroHeight:s.heroTop}),shots=createTalkShots({...s,things,reduced:()=>true});gather.begin(step,lines[0].who);let comer=null;
   lines.forEach((line,i)=>{
    gather.line(i,line.who);if(i===1&&step.talkWith){comer=s.cast.find(one=>one.npc.id===step.talkWith);gather.settle();shots.begin(comer,lines.map(one=>one.who));}if(comer)shots.line(line.who,i,lines.length,line.shot??null);
    const focus=gather.cameraFocus??shots.cameraFocus;if(!line.who||line.illustration||!focus)return;
    const shot=gather.cameraFocus?step.shots?.[i]:null,all=s.bodies(),id=shot?.on==='hero'||shot?.on===s.active?'hero':shot?.on??shot?.two??null,who=(id?all.find(one=>one.id===id):null)??all.find(one=>one.name===line.who);if(!who)return;const eye=eyeOf(s.camera,focus);
    rows.push(row(measure(scene,hidden,eye,focus,who,aspect),hidden,{name:`${step.scene} ${i+1} ${line.who} ${JSON.stringify(shot??shots.shot)} from ${at.x.toFixed(1)},${at.z.toFixed(1)}`,scene:step.scene,line:i,who:line.who,eye,aim:{...focus},at}));});
   shots.end();gather.end();if(hidden.size)throw new Error('left out for good: '+[...hidden].map(o=>o.id));
  }
 }
 return rows;
}
