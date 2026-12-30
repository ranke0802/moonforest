// Acts 1 and 2 of chapter 2 told by the models (author 2026-12-30: "일단 2장에서 사이사이에 원화 들어가는거 다 빼자"): the sets of data/chapter2/stage-act12.js and their plays (party/plays/act12-*.js, sky-hung.js).
// Real bodies, the real director, a NullEngine: nothing is drawn, everything stands where it would be drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {ACT12_SETS} from '../src/v03/data/chapter2/stage-act12.js';
import {ACT3_SETS} from '../src/v03/data/chapter2/stage-act3.js';
import {ACT4A_SETS} from '../src/v03/data/chapter2/stage-act4a.js';
import {ACT4B_SETS} from '../src/v03/data/chapter2/stage-act4b.js';
import {STREAM_SETS} from '../src/v03/data/chapter2/stage-stream.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {sunDirectionForHour} from '../src/v03/remaster-theme.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {skipWaits} from './helpers/skip-waits.js';

(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));
const quiet=t=>{const warn=console.warn,said=[];console.warn=(...a)=>{const text=a.map(v=>String(v?.stack??v)).join(' ');if(/in the picture/.test(text))said.push(text.slice(0,300));};t.after(()=>{console.warn=warn;});return said;};
test('acts 1 and 2 name two paintings, the thorn and the cloak in the rain, and nothing is said on a black screen there',()=>{
 const {QUESTS,DIALOGUES}=elenaJournal('ko'),seen=new Set();
 for(const quest of QUESTS)if(/^E2[1-7]$/.test(quest.id))for(const step of quest.steps)for(const line of DIALOGUES[step.scene]??[]){if(line.illustration)seen.add(line.illustration.replace(/^.*\/|\.\w+$/g,''));assert.ok(!line.cue?.black,step.scene+': '+line.text);}
 assert.deepEqual([...seen].sort(),['excuse','rain-tree']);
});
// 2026-12-30: two workers called a set `vigil`; the later one won, and a night in the ward would have been told in the cave.
test('no two pictures of the chapter have one name',()=>{
 const parts={ACT12_SETS,ACT3_SETS,ACT4A_SETS,ACT4B_SETS,STREAM_SETS},of=new Map();
 for(const [part,sets] of Object.entries(parts))for(const id in sets){assert.ok(!of.has(id),`${id} is in ${of.get(id)} and in ${part}`);of.set(id,part);assert.equal(STAGE_SETS[id],sets[id],id+' is its own');}
});
test('a night and an afternoon go by before one’s eyes: the light runs with every frame rate, and never jumps, however quickly somebody reads',async t=>{
 const said=quiet(t),restore=useFrameClock();t.after(restore);
 for(const at of ['E25/wake','E22/eased'])for(const slow of [0,2.5,12]){
  const g=createChapter2({at});let hour=null;const jumps=[],set=g.sky.setHour;g.sky.setHour=h=>{const gap=hour===null?0:Math.abs(((h-hour+36)%24)-12);if(gap>=.4&&!g.director.covered&&!g.director.night)jumps.push(`${g.director.set}/${g.director.inspect().cam} ${hour.toFixed(2)} to ${h.toFixed(2)}`);hour=h;return set.call(g.sky,h);};
  // slow: seconds a reader looks at each picture before he goes on
  assert.ok(await play(g,g.step,{onLine:async()=>{if(slow)await g.frames(Math.round(slow*30));}}),at);assert.deepEqual(jumps,[],at+' '+slow);g.dispose();
 }
 assert.deepEqual(said,[],'every play stood');
});
async function tower(t){
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),sky={vectors:{},setVector3(name,v){this.vectors[name]=[v.x,v.y,v.z];}},world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null,sky:{material:sky}},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{director.dispose();for(const body of bodies.values())body.dispose();});
 const frame=dt=>{director.update(dt);act?.draw(dt,bodies);for(const body of bodies.values()){body.record.living?.update(dt);body.record.cloth?.update(dt);}scene.onBeforeRenderObservable.notifyObservers(scene);};
 return {scene,director,bodies,sky,frame,get act(){return act;},async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});/* the picture goes up in its own (real) time: hardly any of the story's goes by in it, however fast the machine is */for(let i=0;i<600&&!up;i++){frame(1/1000);await new Promise(done=>setTimeout(done,2));}assert.ok(director.active);}};
}
const root=body=>body.record.encounter.actor,joint=(one,name)=>{const node=one.rig.find('mixamorig:'+name);node.computeWorldMatrix(true);return node.absolutePosition;};
test('in the tower his head sinks and comes down on her shoulder: slowly, never through her, his feet where they were; the moon hangs where each picture looks, and nothing is left of it',async t=>{
 const said=quiet(t),s=await tower(t),{director:d,bodies}=s,E=bodies.get('elena'),J=bodies.get('joachim');
 await s.open({set:'moonlit',cam:'lean',e:{face:'neutral'}});for(let i=0;i<12;i++)s.frame(1/30);
 const one=d.person('j'),head=()=>joint(one,'Head').clone(),feet=()=>['LeftFoot','RightFoot'].map(name=>joint(one,name).clone()),from=head(),stood=feet();assert.equal(one.pose,'nodSit');
 // frames of 60 and 144 a second and a few that took long, as they come on a phone
 const steps=[1/60,1/60,1/144,1/144,1/60,1/30,1/60,1/144,1/22,1/60];let last=from,fast=0,back=0,deep=0,slid=0,time=0;
 for(let i=0;time<4;i++){
  const dt=steps[i%steps.length];s.frame(dt);time+=dt;const now=head(),way=now.subtract(last).length()/dt,near=now.x-last.x;fast=Math.max(fast,way);if(time>.6&&time<2.6)back=Math.max(back,-near);last=now;
  feet().forEach((foot,k)=>{slid=Math.max(slid,Math.hypot(foot.x-stood[k].x,foot.z-stood[k].z));});
  if(i%16===0)for(const [a,b] of [[E,J],[J,E]])for(const row of checkPenetration(root(a),root(b)).parts)if(/^(head|body|hand|arm)/.test(row.part))deep=Math.max(deep,row.depth);
 }
 t.diagnostic(`his head ${(last.x-from.x).toFixed(3)} m nearer and ${(from.y-last.y).toFixed(3)} lower, ${fast.toFixed(2)} m/s at most, back by ${(back*1000).toFixed(1)} mm, feet ${(slid*1000).toFixed(1)} mm, ${(deep*1000).toFixed(0)} mm in one another`);
 assert.equal(one.pose,'sleepLean');assert.ok(last.x-from.x>.15);assert.ok(fast<.6,'no jerk: '+fast);assert.ok(back<.002,'no trembling: '+back);assert.ok(slid<.006,'his feet: '+slid);assert.ok(deep<=.012,'in one another: '+deep);
 // The moon of the last picture, over the roofs of the gate: as the set has it, sinking a little.
 d.line({cue:{cam:'moon'}});for(let i=0;i<30;i++)s.frame(1/30);
 const row=STAGE_SETS.moonlit.cams.moon.moon,[x,y,z]=s.sky.vectors.moonDirection,yaw=Math.atan2(x,z)*180/Math.PI,high=Math.asin(y)*180/Math.PI;assert.ok(Math.abs(yaw-row[0])<.01,'yaw '+yaw);assert.ok(high<row[1]&&high>row[1]-row[3],'high '+high);
 d.end();s.sky.vectors={};for(let i=0;i<3;i++)s.frame(1/30);assert.deepEqual(s.sky.vectors,{},'nobody hangs it when the picture is down');assert.deepEqual(said,[]);
});
// The first evening. "지금 저녁이에요", and under it stood the blue sky of an afternoon; the picture in which both look at the sun had none (canon, 2026-12-30).
test('c2-meet is an evening: one light from the first word after the fight to Halian’s boots, the sun still up as they fight; in the picture where both look at it, it hangs over the palisade and beside their heads, and nowhere else',async t=>{
 const {QUESTS,PARTY}=elenaJournal('ko'),said=quiet(t),hourOf=key=>{let row=null;for(const quest of QUESTS)for(const step of quest.steps){const at=quest.id+'/'+step.id;row=PARTY.find(one=>one.at===at)??row;if(at===key)return row.hour;}throw new Error(key);};
 const evening=['wound','tend','meet','cover'].map(id=>hourOf('E22/'+id)),fight=['alarm','gate'].map(id=>hourOf('E22/'+id));assert.ok(evening.every(h=>h===evening[0]&&h>=18.8&&h<=19.2),evening.join());assert.ok(sunDirectionForHour(evening[0])[1]>0,'it is not down yet');assert.ok(fight.every(h=>h===fight[0]&&h>=18&&evening[0]-h<=.7),fight.join());
 assert.ok(hourOf('E29/promise')>=18.8&&hourOf('E29/promise')<=19.2);
 const s=await tower(t),{director:d,scene}=s;await s.open({set:'gate',cam:'ej',e:{pose:'kneel',at:[-.02,.72,170]},j:{pose:'sitOffer'}});for(let i=0;i<20;i++)s.frame(1/30);assert.equal(s.sky.vectors.sunDirection,undefined,'where the sky has it');
 const camera=scene.activeCamera;d.line({cue:{cam:'dusk',e:{look:'out'},j:{look:'out'}}});for(let i=0;i<40;i++){s.frame(1/30);const f=d.cameraFocus;camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}
 const eye=camera.globalPosition,to=new Vector3(...s.sky.vectors.sunDirection).normalize(),apart=(a,b)=>Math.acos(Math.min(1,Vector3.Dot(a,b)))*180/Math.PI,ahead=camera.target.subtract(eye).normalize();assert.ok(apart(to,ahead)<27,'in the picture: '+apart(to,ahead));
 // the points of the palisade there: three metres and a half high, twenty-five metres off
 assert.ok(Math.asin(to.y)*180/Math.PI>Math.atan2(3.6-eye.y,25)*180/Math.PI+1.6,'over the palisade: '+Math.asin(to.y)*180/Math.PI);for(const role of ['e','j']){const one=d.person(role),head=joint(one,'Head').add(new Vector3(0,.10,0)).subtract(eye),wide=Math.atan2(.17,head.length())*180/Math.PI;assert.ok(apart(to,head.normalize())>wide+1.8,role+' stands before it');}
 d.line({cue:{cam:'j'}});s.sky.vectors={};s.frame(1/30);assert.equal(s.sky.vectors.sunDirection,undefined,'in no other picture');d.end();assert.deepEqual(said,[]);
});
// 2026-12-30: in c2-meet it lay on the side where she kneels, under her knees, and only its grip and pommel were seen past his leg; in the rain under the hem of her skirt; as he slept at the wall of the tower under his boots.
test('his sword, taken off as he sits down, lies beside him and in nobody: at the gate, under the oak, up in the tower',async t=>{
 const s=await tower(t),{director:d}=s,LOW=['LeftLeg','RightLeg','LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftHand','RightHand','LeftHandMiddle1','RightHandMiddle1'];let least=9;
 // From its pommel to the tip of the sheath, metres before and behind its mouth (party-sword.js lay()); skin reaches about 6 cm from a joint, a boot's tip 10, the sheath 4 cm from its middle. (Where it lay before: 0.00, 0.06 and 0.14 m.)
 const near=(p,l)=>{const S=Math.sin(l.yaw),C=Math.cos(l.yaw),along=Math.max(-.92,Math.min(.29,(p.x-l.x)*S+(p.z-l.z)*C));return Math.hypot(p.x-l.x-S*along,p.z-l.z-C*along);};
 const asked=async(name,cues)=>{for(const cue of cues){if(cue.set)await s.open(cue);else d.line({cue});for(let i=0;i<40;i++)s.frame(1/30);const lies=s.act.laid('joachim');assert.ok(lies,name+' he sits and it is off');
   for(const role of ['e','j'])for(const bone of LOW){const p=joint(d.person(role),bone);if(p.y-(lies.y-.03)>.22)continue;const by=near(p,lies);least=Math.min(least,by);assert.ok(by>.16,`${name} ${cue.cam} ${role} ${bone} ${by.toFixed(3)} m`);}}
  d.end();for(let i=0;i<3;i++)s.frame(1/30);};
 await asked('c2-meet',[{set:'gate',cam:'ej',j:{pose:'sitOffer',look:'e'},e:{pose:'kneel',look:'j',at:[-.02,.72,170]}},{cam:'ribbon2',j:{pose:'sitTie'},e:{pose:'kneelTie',look:'arm',at:[.40,.745,172]}}]);
 await asked('c2-rain',[{set:'tree',cam:'both',e:{pose:'sitHeels',look:'j'},j:{pose:'sitClose',look:'e',at:[-.33,0,12]}}]);
 await asked('c2-moon',[{set:'tower',cam:'both',e:{pose:'sit',look:'out'},j:{pose:'sitB',look:'out',at:[-.42,.06,10]}},{cam:'hands',j:{pose:'sitTieUp'},e:{pose:'tie',look:'arm',at:[.35,.13,-97]}}]);
 await asked('c2-ring',[{set:'tower',cam:'bell',e:{pose:'ring',look:'j',at:[.215,-.275,215]},j:{pose:'sleepWall',at:[-.46,.42,175]}}]);
 t.diagnostic(`nobody nearer than ${least.toFixed(3)} m`);
});
