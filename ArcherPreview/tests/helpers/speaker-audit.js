// Every line of the two chapters that somebody says who stands there, with the bodies as they are placed by the data, through the story's own cameras: gathered scenes
// (story-gather.js), talks (talk-shots.js) and told sets (party/stage-director.js). Who says it, what the lens sees of him, who is in the way (src/v03/clear-view.js).
import {CLEAR,bodyOf,covers,hides,inFrame} from '../../src/v03/clear-view.js';
import {createGather} from '../../src/v03/story-gather.js';
import {createTalkShots} from '../../src/v03/talk-shots.js';
import {ACTOR_VISUALS} from '../../src/v03/placeholder-actor.js';
import * as ONE from '../../src/v03/data/chapter1.js';
import {elenaJournal} from '../../src/v03/data/chapter2.js';
import {VillageNavigation} from '../../src/village-navigation.js';
import {villageObstacles} from '../../src/village-layout.js';
import {villageHeight} from '../../src/village-terrain.js';
import {plainsObstacles} from '../../src/great-plains-layout.js';
import {createGreatPlainsV03Terrain} from '../../src/great-plains-terrain.js';
import {forestObstacles} from '../../src/monster-forest-layout.js';
import {monsterForestHeight} from '../../src/monster-forest-terrain.js';
import {createWitchCaveTerrain} from '../../src/witch-cave-terrain.js';
import {setWorldCharacter,ARENA_RADIUS} from '../../src/world-limits.js';
import {villageTravelLimit} from '../../src/map-travel.js';
import {SOLO} from '../../src/v03/party/stage-lens.js';
import {STAGE_SETS} from '../../src/v03/data/chapter2/stage.js';
import {CHARACTER,createChapter2,play,useFrameClock} from './chapter2-fixture.js';
import {sceneryOf} from './lens-scenery.js';
import {mapScenePlacements} from './lens-places.js';

export const TWO=elenaJournal('ko'),LENS_FOV=.65;
// Held upright the phone shows the card that asks to turn it (orientation-gate.js): there is no such picture.
export const ASPECTS=Object.freeze({'16:9':16/9,'20:9':20/9,'4:3':4/3});
const once=make=>{let made;return ()=>made??=make();};
const CAVE=once(()=>createWitchCaveTerrain()),PLAINS=once(()=>createGreatPlainsV03Terrain()),NAV={village:once(()=>new VillageNavigation(villageObstacles())),'great-plains':once(()=>new VillageNavigation(plainsObstacles())),'monster-forest':once(()=>new VillageNavigation(forestObstacles()))};
const GROUND={village:villageHeight,'great-plains':(x,z)=>PLAINS().heightAt(x,z),'monster-forest':monsterForestHeight,'witch-cave':(x,z)=>CAVE().heightAt(x,z)};
const limitOn=map=>p=>map==='village'?villageTravelLimit(p,ARENA_RADIUS):ARENA_RADIUS;
export const groundOf=map=>GROUND[map]??(()=>0),navOf=map=>NAV[map]?.()??null;
const ELENA=1.6,JOACHIM=1.82,RIKA=1.7,tallOf=npc=>npc.visual?ACTOR_VISUALS[npc.visual]?.height??1.7:1.7;
// The wagon and the horse before it stand on no path of the map. Wagon of the chapter's first road: the horse 3.55 m ahead of it (story.js carriage).
const wagonAt=P=>({x:P.x,z:P.z,yaw:P.yaw,wide:.95,back:2.1,ahead:2.1}),horseAt=P=>({x:P.x+Math.sin(P.yaw)*3.55,z:P.z+Math.cos(P.yaw)*3.55,yaw:P.yaw,wide:.42,back:1.15,ahead:1.75});
const through=(box,a,b)=>{const s=Math.sin(box.yaw),c=Math.cos(box.yaw);for(let i=0;i<=60;i++){const k=i/60,x=a.x+(b.x-a.x)*k-box.x,z=a.z+(b.z-a.z)*k-box.z,along=x*s+z*c,across=x*c-z*s;if(along>-box.back&&along<box.ahead&&Math.abs(across)<box.wide)return true;}return false;};

// ---- one picture ----
const NAMES={face:'얼굴',breast:'가슴',size:'크기',lens:'렌즈',frame:'화면 밖',wall:'벽',horse:'말',away:'듣는 이나 물건을 보여 주는 화면'};
export const wordFor=kind=>NAMES[kind]??kind;
export function verdict({eye,aim,fov=LENS_FOV,aspect,who,others,wall=null,boxes=[]}){
 const out=[];if(!inFrame(who,eye,aim,fov,aspect))out.push(['frame','']);
 const far=Math.hypot(who.x-eye.x,who.z-eye.z);
 for(const one of others){
  if(one===who||one.veiled)continue;const near=Math.hypot(one.x-eye.x,one.z-eye.z);if(near<CLEAR.lens&&!one.lies)out.push(['lens',one.id]);
  const s=hides(one,who,eye,{});if(s.face>0)out.push(['face',`${one.id} ${Math.round(s.face*100)}%`]);if(s.breast>CLEAR.breast)out.push(['breast',`${one.id} ${Math.round(s.breast*100)}%`]);
  if(near<far-CLEAR.before){const area=covers(one,eye,aim,fov,aspect);if(area>(one.listens?CLEAR.listener:CLEAR.large))out.push(['size',`${one.id} ${Math.round(area*100)}%`]);}
 }
 const to=who.head??who;if(wall&&!wall(eye,to))out.push(['wall','']);for(const box of boxes)if(through(box,eye,to))out.push(['horse','']);
 return out;
}
export function eyeOf(camera,f){const o=camera.radius*Math.sin(camera.beta);return {x:f.x+Math.cos(camera.alpha)*o,y:f.y+camera.radius*Math.cos(camera.beta),z:f.z+Math.sin(camera.alpha)*o};}

// ---- who stands where ----
const keyOf=(quest,step)=>quest.id+'/'+step.id;
function present(content,key,map){const seen=new Set();return content.NPCS.filter(npc=>{if(npc.map!==map||npc.clue||npc.near||npc.during&&!npc.during.includes(key)||npc.absent?.includes(key)||seen.has(npc.id))return false;seen.add(npc.id);return true;});}
export const stepsOf=content=>content.QUESTS.flatMap(quest=>quest.steps.map(step=>({quest,step,key:keyOf(quest,step)})));
function companyAt(content,key){let row=null;const keys=stepsOf(content).map(one=>one.key),until=keys.indexOf(key);for(const one of content.PARTY??[]){const i=keys.indexOf(one.at);if(i>=0&&i<=until)row=one;}return row;}

export function stageOf({content,key,map,at,aspect,yaw=0,alpha=null}){
 setWorldCharacter(CHARACTER[map]);const nav=navOf(map),ground=groundOf(map),limit=limitOn(map),row=content.PARTY?companyAt(content,key):null,members=row?.members??['rika'],active=row?.active??members[0],mateId=members.find(id=>id!==active)??null;
 const tall=id=>id==='elena'?ELENA:id==='joachim'?JOACHIM:RIKA,player={position:{x:at.x,y:ground(at.x,at.z),z:at.z},rotation:{y:yaw}};
 const camera={alpha:alpha??Math.atan2(-Math.cos(yaw),-Math.sin(yaw)),beta:1.1,radius:9,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:LENS_FOV,getEngine:()=>({getRenderWidth:()=>1000*aspect,getRenderHeight:()=>1000})};
 const cast=present(content,key,map).map(npc=>{const spot=npc,position={x:spot.x,z:spot.z},member={npc,x:spot.x,z:spot.z,veiled:false,visual:{height:tallOf(npc),position,yaw:npc.yaw??0,roam(){},talk(){},gesture(){},veil(on){member.veiled=on;},place(x,y,z,turn){position.x=x;position.z=z;this.yaw=turn;},walkTo(x,z,{yaw:turn=0}={}){position.x=x;position.z=z;this.yaw=turn;}}};return member;});
 // He who is with them comes a step behind (party.js), unless he has a post.
 const mate=mateId?{id:mateId,x:at.x-Math.sin(yaw)*1.3+Math.cos(yaw)*.7,z:at.z-Math.cos(yaw)*1.3-Math.sin(yaw)*.7,yaw,height:tall(mateId),veiled:false}:null;
 const horses=map==='great-plains'&&key.startsWith('E21')?[wagonAt({x:-78.4,z:-29.4,yaw:-2.078}),horseAt({x:-78.4,z:-29.4,yaw:-2.078})]:[];
 const api={movementLimit:limit,world:{camera,mapId:map,riding:{active:false},terrain:{heightAt:ground,place(p){p.y=ground(p.x,p.z);}},navigation:nav},getPlayer:()=>player,forwardYaw:()=>0,viewPartner(){}};
 const NAME={elena:'엘레나',joachim:'요아힘'},third=()=>mate?{id:mate.id,name:NAME[mate.id],height:mate.height}:null,stand=spot=>{if(spot&&mate)Object.assign(mate,{x:spot.x,z:spot.z,yaw:spot.yaw});return true;};
 const people=()=>[...cast.map(member=>Object.assign(Object.create(member.visual.position),{height:member.visual.height,member})),...(mate?[mate]:[])];
 const heroHeight=()=>active==='rika'?1.54:tall(active),heroName=()=>NAME[active]??'나';
 const bodies=()=>[{...bodyOf(player.position,tall(active),ground(player.position.x,player.position.z)),id:'hero',name:heroName()},...cast.map(member=>({...bodyOf(member.visual.position,member.visual.height,ground(member.visual.position.x,member.visual.position.z)),id:member.npc.id,name:member.npc.name,veiled:member.veiled})),...(mate?[{...bodyOf(mate,mate.height,ground(mate.x,mate.z)),id:mate.id,name:NAME[mate.id],veiled:mate.veiled===true}]:[])];
 const wall=(a,b)=>nav?.segmentClear?.({x:a.x,y:0,z:a.z},{x:b.x,y:0,z:b.z},.02,true)!==false;
 const veil=(one,on)=>{if(one.member)one.member.visual.veil(on);else if(one===mate)mate.veiled=on;};
 const solid=()=>horses.length?horses:null;
 return {api,camera,player,cast,mate,third,stand,people,heroHeight,heroName,heroTop:()=>tall(active),bodies,wall,horses,solid,veil,nav,active,played:()=>active};
}
// seen: who the line itself asks to be shown while another one speaks (data `shot`), or null.
function lookAt(s,focus,name,aspect,seen=null,to=null,partner=to){
 const eye=eyeOf(s.camera,focus),all=s.bodies();if(!all.some(one=>one.name===name))return null;const who=all.find(one=>seen?one.id===seen:one.name===name&&(one.id==='hero'||one.id===partner))??all.find(one=>one.name===name);
 for(const one of all)one.listens=who.id==='hero'||who.id===s.mate?.id?one.id===to:one.id==='hero';return verdict({eye,aim:focus,aspect,who,others:all,wall:s.wall,boxes:s.horses});
}
export const around=(p,radius,n=8,from=0)=>Array.from({length:n},(_,i)=>{const a=from+i/n*Math.PI*2;return {x:p.x+Math.sin(a)*radius,z:p.z+Math.cos(a)*radius};});
const PLAY={x:0,y:0,z:0};
// The play's own camera behind the one who is played.
function ownView(s){const p=s.player.position;PLAY.x=p.x;PLAY.y=p.y+1.35;PLAY.z=p.z;return PLAY;}

// ---- gathered scenes ----
const WARD={x:-4.6,z:-1.2};
export const STANDS={'E22/arrive':around({x:.4,z:46.8},2.6),'E22/alarm':around(WARD,1.4),'E25/cart':[...around({x:.2,z:65},2.5,6),{x:.2,z:65}],'E25/salt':[...around({x:.2,z:65},2.5,6),{x:.2,z:65}],'E30/bell':[{x:-3.7,z:-1.2},...around({x:-3.2,z:-1.2},1.2,6)],'E21/thanks':[...around({x:-81.8,z:-31.4},2.4,10)],'M14/home':[[.3,59.5],[.3,61.6],[-1.8,60.4],[2.4,58.6],[1.6,61.8],[-.6,57.6]].map(([x,z])=>({x,z}))};
export function gatheredRows(aspectName){
 const aspect=ASPECTS[aspectName],rows=[];
 for(const content of [ONE,TWO])for(const {step,key} of stepsOf(content)){
  if(!step.gather)continue;const lines=content.DIALOGUES[step.scene];if(lines[0]?.cue?.set)continue;
  for(const at of STANDS[key]??[step.at]){
   const nav=navOf(step.map);if(nav&&!nav.free(at,.34,Infinity))continue;const boxes=key==='E21/thanks'?[horseAt({x:-78.4,z:-29.4,yaw:-2.078}),wagonAt({x:-78.4,z:-29.4,yaw:-2.078})]:[];
   if(boxes.some(box=>through({...box,wide:box.wide+.35,back:box.back+.35,ahead:box.ahead+.35},at,at)))continue;
   const s=stageOf({content,key,map:step.map,at,aspect,yaw:Math.atan2(step.gather[0].x-at.x,step.gather[0].z-at.z)});
   for(const row of step.gather){const member=s.cast.find(one=>one.npc.id===row.id);if(member)member.visual.place(row.x,0,row.z,row.yaw??0);}
   const gather=createGather({api:s.api,cast:s.cast,log:{step:()=>step},third:s.third,mate:()=>s.mate,stand:s.stand,played:s.played,solid:s.solid,heroHeight:s.heroTop}),shots=createTalkShots({...s,reduced:()=>true});
   gather.begin(step,lines[0].who);let comer=null;
   lines.forEach((line,i)=>{
    gather.line(i,line.who);if(i===1&&step.talkWith){comer=s.cast.find(one=>one.npc.id===step.talkWith);gather.settle();shots.begin(comer,lines.map(one=>one.who));}
    if(comer)shots.line(line.who,i,lines.length,line.shot??null);if(!line.who||line.illustration)return;
    const shot=gather.cameraFocus?step.shots?.[i]:null,on=shot?.on,seen=line.who.length&&/^\(/.test(line.text)&&on&&on!=='hero'?on:null,focus=gather.cameraFocus??shots.cameraFocus,wrong=lookAt(s,focus??ownView(s),line.who,aspect,seen,comer?.npc.id??step.shots?.[i]?.from??step.gather[0].id);if(!wrong)return;
    rows.push({part:'모임',scene:step.scene,key,line:i,who:line.who,at,camera:gather.cameraFocus?'gather':shots.shot??'play',away:!!seen,wrong});
   });shots.end();gather.end();
  }
 }
 return rows;
}

// ---- talks ----
export function talksOf(content){
 const out=[],seen=new Set(),D=content.DIALOGUES;
 const add=(id,key,npc,what)=>{const name=id+'@'+npc.map+':'+npc.x+','+npc.z+(what==='idle'?'':key);if(!D[id]||seen.has(name))return;seen.add(name);out.push({scene:id,key,npc,what});};
 for(const {step,key} of stepsOf(content)){
  for(const id of step.targets??[]){const npc=content.NPCS.filter(one=>one.id===id&&!one.clue).find(one=>present(content,key,one.map).includes(one));if(npc&&step.dialogues?.[id])add(step.dialogues[id],key,npc,'quest');}
  for(const map of ['village','great-plains','monster-forest'])for(const npc of present(content,key,map)){if(npc.greet)add(npc.greet,key,npc,'idle');const idle=npc.idleAt?.[key]??npc.idle;if(idle)add(idle,key,npc,'idle');}
 }
 for(const errand of content.ERRANDS??[])for(const id of [errand.offer,errand.wait,errand.done]){const key='M03/ask',npc=content.NPCS.find(one=>one.id===errand.giver);if(npc)add(id,key,npc,'errand');}
 return out;
}
export function talkRows(aspectName,{ways=8,far=1.8}={}){
 const aspect=ASPECTS[aspectName],rows=[];
 for(const content of [ONE,TWO])for(const talk of talksOf(content)){
  const nav=navOf(talk.npc.map),lines=content.DIALOGUES[talk.scene];
  for(const at of around(talk.npc,far,ways,talk.npc.yaw??0)){
   if(nav&&(!nav.free(at,.34,Infinity)||!nav.segmentClear(at,talk.npc,.05)))continue;
   const s=stageOf({content,key:talk.key,map:talk.npc.map,at,aspect,yaw:Math.atan2(talk.npc.x-at.x,talk.npc.z-at.z)}),member=s.cast.find(one=>one.npc.id===talk.npc.id),shots=createTalkShots({...s,reduced:()=>true});if(!member)continue;
   if(s.cast.some(one=>one!==member&&Math.hypot(one.visual.position.x-at.x,one.visual.position.z-at.z)<.5))continue;
   shots.begin(member,lines.map(line=>line.who));
   lines.forEach((line,i)=>{shots.line(line.who,i,lines.length,line.shot??null);if(!line.who||line.illustration)return;const seen=line.shot&&line.shot===shots.shot?line.shot==='hero'?'hero':line.shot==='them'?talk.npc.id:null:null,wrong=lookAt(s,shots.cameraFocus??ownView(s),line.who,aspect,seen,talk.npc.id);if(wrong)rows.push({part:'대화',scene:talk.scene,key:talk.key,line:i,who:line.who,at,camera:shots.shot??'play',wrong});});shots.end();
  }
 }
 return rows;
}

// ---- told sets, played from the chapter's first line to its last ----
// Under the roofs of the clinic, the ward and (over the anvil, which one walks round) the smithy the walking map above is no judge: it is the village without them (village-works.js), with the oak that stood there until they were built, and with none of their walls. There
// what is asked is what the lens meets: the way from it to the face against the real shapes of the place (lens-scenery.js), all but what the set puts away for its scene (`hide`).
const ROOMS=new Set(['clinic','ward','smithy']),built=new Map();
/** (eye, face) → true: nothing solid between them. null: this set stands under none of these roofs. */
export async function roomView(name){
 const set=STAGE_SETS[name];if(!ROOMS.has(set?.needs))return null;
 if(!built.has(set.needs))built.set(set.needs,(async()=>sceneryOf('village',await mapScenePlacements('village'),[{x:set.at.x,z:set.at.z}],{reach:16}))());
 const things=(await built.get(set.needs)).list.filter(one=>!set.hide?.includes(one.id));return (a,b)=>!things.some(one=>one.meets(a.x,a.y,a.z,b.x,b.y,b.z));
}
const ROLE={엘레나:'e',요아힘:'j',할리안:'h',촌장:'c',리카:'r',약초사:'n',비비앙:'v','꼬마 훈련병':'g',대장장이:'s'},/* pray: her face from right above as she lies; a stand-in body has no lying head to look for (it was looked at in the picture) */THINGS=new Set(['boots','palms','him','stoneLow','device','hands','pray']),LOW=new Set(['lying','lyingWake','lyingPray','lyingHear','abed','abedWake']);
// A figure of the village keeps no head of a pose here: how high it is as the picture has her (metres over her ground). voice: the one who is heard is not there yet, the picture is of her who hears it.
const KNEELS={vassal:.80,vKnee:1.00},HEARS={voice:'e'};
// every: also the lines nobody says; then it is of whoever of the set is nearest to the lens (rows {told:true}; lens-told.js).
export async function toldRows(name,{from=null,every=false}={}){
 const aspect=ASPECTS[name];
 const views=new Map();for(const id of Object.keys(STAGE_SETS))views.set(id,await roomView(id));
 const warn=console.warn;console.warn=()=>{};const restore=useFrameClock(),rows=[],visual=new Map(TWO.NPCS.map(npc=>[npc.id,npc.visual]));let g=null;
 try{
  g=createChapter2({at:from,member:id=>({height:ACTOR_VISUALS[visual.get(id)]?.height??1.7})});
  Object.defineProperty(g.world,'navigation',{get:()=>navOf(g.state.mapId)??bare,configurable:true});const bare={obstacles:[],grids:new Map(),free:()=>true,findFree:p=>({x:p.x,z:p.z}),constrain(){},path:(a,b)=>[{x:b.x,z:b.z}]};
  g.world.camera.fov=LENS_FOV;g.world.camera.getEngine=()=>({getRenderWidth:()=>1000*aspect,getRenderHeight:()=>1000});
  g.world.terrain.heightAt=(x,z)=>groundOf(g.state.mapId)(x,z);
  /* bed: how high he lies whom this one sits or kneels by */const bedOf=(who,all)=>{const beside=all.filter(one=>one.lies&&Math.hypot(one.x-who.x,one.z-who.z)<1.4);return beside.length?Math.max(...beside.map(one=>one.head.y)):null;},pictureOf=(now,who,all)=>({bed:bedOf(who,all),eye:{...now.lens.eye},aim:{...now.lens.aim},fov:g.world.camera.fov,map:g.state.mapId,set:now.set,who:{x:who.x,z:who.z,foot:who.foot,crown:who.crown,head:{...who.head},lies:who.lies}});
  const onLine=(line,index,id)=>{
   if(!line||!line.who&&!every||line.illustration||!g.director.active||g.director.covered)return;g.frame(1/30);const now=g.director.inspect(),role=ROLE[line.who];if(!role&&!every)return;
   const shownNow=new Set(now.lens.faces.map(one=>one.role)),out=new Set(now.veiled??now.people.map(row=>row.role).filter(id=>{const one=g.director.person(id);return one.body&&!one.leave&&!LOW.has(one.pose)&&one.pose!=='collapse'&&!shownNow.has(id);})),all=now.people.map(row=>{const one=g.director.person(row.role),head={x:one.head.x,y:!one.body&&KNEELS[one.pose]?one.y+KNEELS[one.pose]:one.head.y,z:one.head.z};return {id:row.role,x:one.body?head.x:one.x,z:one.body?head.z:one.z,foot:one.y,crown:head.y+CLEAR.brow,head,lies:LOW.has(one.pose),veiled:out.has(row.role),look:one.look};}),lain=all.find(one=>one.id==='g');
   // The boy on the cot has no body here: his face as his own shot has it.
   if(lain){const S=STAGE_SETS.cot,[r,f,u]=S.cams.boy.aim,s=Math.sin(S.yaw),c=Math.cos(S.yaw);lain.x=S.at.x+c*r+s*f;lain.z=S.at.z-s*r+c*f;lain.head={x:lain.x,y:groundOf('village')(S.at.x,S.at.z)+u,z:lain.z};lain.lies=true;}
   const speaker=all.find(one=>one.id===role);
   if(!speaker){if(!every)return;const {eye,aim}=now.lens,deep=one=>(one.head.x-eye.x)*(aim.x-eye.x)+(one.head.y-eye.y)*(aim.y-eye.y)+(one.head.z-eye.z)*(aim.z-eye.z),who=all.filter(one=>!one.veiled&&deep(one)>0).sort((a,b)=>deep(a)-deep(b))[0];if(who)rows.push({part:'무대',told:true,scene:id,key:g.key(),line:index,who:line.who||'-',camera:now.set+'/'+now.cam,aspect:name,away:true,pic:pictureOf(now,who,all),wrong:[]});return;}
   // The face of the one who listens, a hand, a thing: then it is that one who must be seen.
   const heard=HEARS[now.cam]??SOLO[now.cam],seen=heard&&heard!==role?heard:null,away=!!seen||THINGS.has(now.cam),who=seen?all.find(one=>one.id===seen)??speaker:speaker;for(const one of all)one.listens=one!==who&&(who.look===one.id||one.look===who.id);if(THINGS.has(now.cam)){rows.push({part:'무대',scene:id,key:g.key(),line:index,who:line.who,camera:now.set+'/'+now.cam,aspect:name,away,wrong:[]});return;}
   const nav=navOf(g.state.mapId),wall=now.set==='tower'?null:views.get(now.set)??((a,b)=>nav?.segmentClear?.({x:a.x,y:0,z:a.z},{x:b.x,y:0,z:b.z},.02,true)!==false);
   rows.push({part:'무대',scene:id,key:g.key(),line:index,who:line.who,camera:now.set+'/'+now.cam,aspect:name,away,/* the picture itself, for lens-told.js */pic:pictureOf(now,who,all),wrong:verdict({eye:now.lens.eye,aim:now.lens.aim,aspect,who,others:all,wall})});
  };
  for(let i=0;i<200&&g.key()!=='#end';i++)if(!await play(g,g.step,{onLine}))throw new Error('stuck at '+g.key());
 }finally{g?.dispose();restore();console.warn=warn;}
 return rows;
}
