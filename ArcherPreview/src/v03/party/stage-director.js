// Told scenes of chapter 2 played in the world itself (0.4, user 2026-12-22: the player must be drawn into what is
// between Elena and Joachim). While the dialogue window runs, a line's cue sets the two of them down, gives them a pose
// and someone to look at, and cuts the camera; a "beat" is the same frame waiting for one key of the player's.
//
// Cue (data/chapter2/act*.js): {act (of the set's play, stage-plays.js), set, cam, hour, weather, slow (seconds the weather takes, before the reader’s eyes), fade, sound, flash, silence, hold, then, halt, by (whose words they are, a role, where two have one name), e:{pose, look}, j:{…}, h:{…}, c:{…}}
//   season: 'bloom' | 'green' | 'autumn' | 'winter' (snow: [how deep it lies, how thick it falls], 0..1), until another cue names one, null, or the stage comes down; white: this change goes through white, slowly, not through the dark.
//   r:{blade}: how Rika has her sword (party-rival.js): 'stance', 'low', 'drawn', 'sheathed'; ['drawn','sheathed',1.2]: first so, 1.2 s later so.
//   e Elena, j Joachim, h Halian, c the chief, r Rika, n the herbalist, s the smith. look: 'e'|'j'|'h'|'c'|'n'|'s' that person's face, 'arm' the other's hands, 'hand' his own (the higher one), 'driver' the coachman beside her, 'down', 'out', 'sky'.
//
// The warrior's actor waits at the played one's place; the bodies are the party's (party.js hands them over while a stage
// is up). Camera: story.js cameraFocus → main.js follows it exactly. Cuts, with a slow drift inside a shot.
// Lifetime: one per game; a stage belongs to one map visit (leave()).
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {openSpot} from './party-ground.js';
import {POSES,createActorPose,layBody} from './party-poses.js';
import {HINGES} from '../joint-settle.js';
import {wantsNewRika} from '../rika-new/flag.js';
import {STAGE_SETS} from '../data/chapter2/stage.js';
import {LENS,SOLO,alone,face,seen,standBack} from './stage-lens.js';
import {CLEAR,aspectOf,covers,hides,inFrame,judge} from '../clear-view.js';
import {jolt} from '../wagon-rig.js';
import {createRibbonTie,crossedAt,knotAt,slackAt,tyingAt,TYING_TIMES} from './ribbon-tie.js';
import {STAGE_PLAYS} from './stage-plays.js';
import {createVillagerPose} from './stage-villager.js';
import {allBack,goesAway} from '../look/away.js';

const STYLE='v04-stage-style',CSS=`
.v04-fade{position:fixed;inset:0;z-index:840;background:#07060a;opacity:0;pointer-events:none;transition:opacity .28s ease}
.v04-fade.is-on{opacity:1}
.v04-fade.is-white{background:#f1eff3}
/* On a journey the loading picture is seen through the dark, and what it says when something failed: the veil lies over the whole of #app. */
html[data-loading] .v04-fade{visibility:hidden}
/* The name of the next step stood alone on the black (seen 2026-12-24). */
html:has(.v04-fade.is-on) .v03-quest{visibility:hidden}
.v04-beat{all:unset;box-sizing:border-box;position:fixed;left:50%;bottom:clamp(64px,calc(17vh / var(--v03-ui,1)),150px);transform:translateX(-50%);z-index:850;display:flex;align-items:center;gap:12px;padding:12px 24px 12px 14px;border-radius:999px;cursor:pointer;color:#fff4d6;font:600 clamp(15px,calc(2.3vmin / var(--v03-ui,1)),19px)/1.3 var(--v03-font,inherit);background:linear-gradient(180deg,#2d2418e8,#17120ce8);border:1px solid #dfb48199;box-shadow:0 8px 26px #000a;touch-action:manipulation;-webkit-tap-highlight-color:transparent;animation:v04-beat-in .5s ease both}
.v04-beat[hidden]{display:none}
.v04-beat kbd{min-width:34px;height:34px;padding:0 8px;box-sizing:border-box;display:grid;place-items:center;border-radius:9px;font:700 15px/1 var(--v03-font,inherit);color:#241a0c;background:#f0cf94}
.v04-beat:active{transform:translateX(-50%) scale(.96)}
.v04-beat:focus-visible{outline:2px solid #fff2ce;outline-offset:3px}
html:has(#app[data-hud-input=touch]) .v04-beat kbd{display:none}
html:has(#app[data-hud-input=touch]) .v04-beat{padding:14px 28px}
/* On a phone it stood on his chin as she lays her hand on him (E34, seen 2026-12-24). Nothing else is at the bottom edge while it asks. */
@media (pointer:coarse) and (max-height:480px){html:has(#app[data-hud-input=touch]) .v04-beat{bottom:max(12px,env(safe-area-inset-bottom));padding:11px 28px}}
.v04-numb{position:fixed;inset:0;z-index:24;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 48%,#0000 22%,#120a1ab0 62%,#07040bf5 100%)}
@keyframes v04-beat-in{from{opacity:0}to{opacity:1}}
/* The words as a caption: in a told scene, and since 2026-12-24 in every talk (talk-shots.js holds the camera there). */
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-portrait:not(.is-journal){display:none!important}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue{background:linear-gradient(0deg,#050408d9 0%,#05040899 15%,#0000 38%)}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-box{min-height:0;background:none;border-color:transparent;box-shadow:none;max-width:min(880px,92vw);padding-bottom:4px}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-box::before,html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-box::after{display:none}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-text{min-height:0;text-align:center;font-size:clamp(17px,2.7vmin,23px);text-shadow:0 2px 6px #000,0 0 14px #000}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-head{justify-content:center}
html:is([data-v04-stage],[data-v03-talk]) .v03-dialogue-hint{display:none}
html:is([data-v04-stage],[data-v03-talk]) #stream-loading{display:none!important}
/* The name of the chapter over its first morning (data/chapter2/act1.js title): words alone, in the sky. */
.v03-dialogue.is-title{background:none!important}
.v03-dialogue.is-title .v03-dialogue-box{position:absolute;left:50%;top:30%;bottom:auto;transform:translate(-50%,-50%);width:max-content;max-width:88vw;margin:0;padding:0;animation:v04-title-in 1.6s ease both}
.v03-dialogue.is-title :is(.v03-dialogue-head,.v03-dialogue-actions){display:none}
.v03-dialogue.is-title .v03-dialogue-text{font-size:clamp(26px,7.2vmin,54px)!important;letter-spacing:.06em;line-height:1.3;color:#fff8e6;text-shadow:0 2px 10px #1a1408cc,0 0 34px #1a140880}
@keyframes v04-title-in{from{opacity:0}to{opacity:1}}
html[data-v04-stage] .v04-chat{bottom:clamp(20px,calc(6vh / var(--v03-ui,1)),60px)}
@media (prefers-reduced-motion:reduce){.v04-fade{transition:none}.v04-beat{animation:none}}
`;
const ROLE=Object.freeze({e:'elena',j:'joachim',h:'halian',c:'chief',r:'rika',n:'herbalist',v:'vivian',g:'sick-boy',a:'guard-1',b:'guard-2',i:'innkeeper',m:'trainee-boy',y:'youth',s:'smith'}); // g: he who lies in the ward (sickbed.js); a, b: the two guards; m: Baltan's pupil (for the miller's child, whose face nobody sees)
// Who says a line, by the name it is written under.
const ROLE_OF=Object.freeze({엘레나:'e',요아힘:'j',할리안:'h',촌장:'c',리카:'r',약초사:'n',비비앙:'v','꼬마 훈련병':'g','여관 주인':'i',보초병:'a',대장장이:'s'});
const lerp=(a,b,k)=>a+(b-a)*k;
const RIDE_WAITS=125;
const FADE_MS=280,SLOW='.9s',WHITE_MS=920; /* the light after a journey, and a change through white */
// How long a picture may stay dark for the people in it (their models are on the way), in ms: as a scene opens, and
// between two of its lines.
const GATHER_MS=12000,GATHER_LINE_MS=7000,FILM_MS=20000,FILM_FIRST_MS=20000; /* the prologue's people are there before its first word (boot.js waits for them behind the loading picture) */
const FIRST=Object.freeze(['j','e']),ROLES=Object.freeze(Object.keys(ROLE)),ours=role=>role==='e'||role==='j';
// Two cues as one: what a later line asks while the picture of an earlier one is still coming.
const joined=(a,b)=>{if(!a)return b;const out={...a,...b};for(const role of ROLES)if(a[role]&&b[role])out[role]={...a[role],...b[role]};return out;};

export function createStageDirector({doc,api,party,member=()=>null,rehome=()=>{},others=()=>[],sound=()=>{},sky=()=>{},carriage=()=>null,makeFilm=null,cot=null,hidden=()=>false,sets=STAGE_SETS,plays=STAGE_PLAYS}){
 if(doc.head&&!doc.getElementById(STYLE)){const style=doc.createElement('style');style.id=STYLE;style.textContent=CSS;doc.head.append(style);}
 const veil=doc.createElement('div');veil.className='v04-fade';veil.setAttribute('aria-hidden','true');doc.body?.append(veil);
 const dim=doc.createElement('div');dim.className='v04-numb';dim.setAttribute('aria-hidden','true');dim.hidden=true;doc.body?.append(dim);let dimmed=0;
 const button=doc.createElement('button');button.type='button';button.className='v04-beat';button.hidden=true;const key=doc.createElement('kbd'),label=doc.createElement('span');button.append(key,label);doc.body?.append(button);
 const people=new Map(),focus={x:0,y:0,z:0,snap:true,lowSubject:false,free:false},eye=new Vector3(),aim=new Vector3(),eye0=new Vector3(),aim0=new Vector3(),a=new Vector3(),b=new Vector3();
 let home=null,set=null,setId=null,cam='two',active=false,shotAge=0,saved=null,beat=null,closing=null,disposed=false,scene=null,covered=false,night=false,drift=0,turnAt=0,coming=null,missed=null,way=null,settle=false,close1=null,cutLock=null,film=null;const veiled=new Set();const late=[];let speaker=null,returns=null;
 const later=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 // The prologue's own shots (spring-film.js): a set names them (`film`), the module has their people, things and lens. Made ahead (prepareFilm), gone with the last of its shots.
 const filmed=(id,name)=>!!sets[id]?.film?.includes(name),reel=()=>film??=makeFilm?.()??null,cutFilm=()=>{film?.close();};
 const height=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 // What else moves in a set (stage-plays.js): made ready with it, up and gone with it. waits: the one that is being made ready, by the set's name.
 let play=null;const waits={id:null,job:null,made:null};
 const staged={api,sound:(name,options)=>sound(name,options),people,spot:row=>spot(row),height,get scene(){return api.world?.scene??null;},get set(){return set;},get cam(){return cam;},get age(){return shotAge;},veiled:role=>veiled.has(role),lens:value=>longer(value),/* the wagon stops where it is, and its horse does this */horse:clip=>{if(way)way.clip=clip;},cue:(row,cutting=false)=>{if(active)apply(row,cutting);},season:(name,snow)=>wear(name,{open:true,snow})};
 // A shot with a longer lens than the game's (cams {fov}, or a play's own): radians of the picture's height. The game's own is back with the next shot and with the end.
 const longer=value=>{const camera=api.world?.camera;if(camera&&Number.isFinite(saved?.fov))camera.fov=value??saved.fov;};
 // The season of a told picture (cue `season`; a play: stage.season(name)), in the words of chapter2.js. It holds until another is named; null gives the story's own back, and so does the end of the stage, whatever
 // ends it: the scene, its being passed over, a journey, another record (story.js landSeason asks for `season` first). On a cut the land turns at once, snow and all, and the dark waits for it (look/game.js tell); in the
 // open (a play) the crowns turn over in their own two and a half seconds.
 const LAND=Object.freeze({bloom:'spring',green:'summer',autumn:'autumn',winter:'winter'}),SNOW=Object.freeze([1,.2]),BARE=Object.freeze([0,0]);let worn=null,landed=null;
 function wear(name,{open=false,snow=null}={}){
  name=LAND[name]?name:null;if(name===worn)return;worn=name;landed=null;const land=api.world?.look;if(!land)return;
  if(!land.tell||open&&!snow){land.look?.turn?.();if(!land.tell)return;}
  const [lie,fall]=snow??(name==='winter'?SNOW:BARE);landed=Promise.resolve(land.tell(name?{season:LAND[name],lie,fall,...(open?{slow:true}:{})}:null)).catch(()=>false);
 }
 function readyPlay(id){
  const name=sets[id]?.play;if(!name)return Promise.resolve(true);if(waits.id===id&&waits.job)return waits.job;waits.made?.close?.();waits.id=id;waits.made=null;
  return waits.job=(async()=>{try{const module=await plays[name]();if(disposed||waits.id!==id)return false;const made=waits.made=module.default(staged,sets[id]);await made.prepare?.();return true;}catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] '+name+' in the picture',error);if(waits.id===id){const half=waits.made;waits.made=null;shut(half);}return false;}})();
 }
 // A play that could not be made, or that fails while it runs, is left out: words, bodies and lens go on without it.
 const shut=one=>{try{one?.close?.();}catch{/* half made */}},broken=error=>{console.warn('[MoonForest 0.4] '+sets[setId]?.play+' in the picture',error);const old=play;play=null;shut(old);};
 function openPlay(id){closePlay();if(waits.id!==id||!waits.made)return;play=waits.made;waits.id=waits.job=waits.made=null;try{play.open?.();}catch(error){console.warn('[MoonForest 0.4] '+sets[id].play+' in the picture',error);play.close?.();play=null;}}
 function closePlay(){const old=play;play=null;old?.close?.();}
 const cover=(on,slow=false,white=false)=>{if(on&&!covered)veil.classList.toggle('is-white',white);covered=on;veil.style.transitionDuration=slow?SLOW:'';veil.classList.toggle('is-on',on);};
 const mark=on=>{const data=doc.documentElement?.dataset;if(!data)return;if(on)data.v04Stage='';else delete data.v04Stage;const now=api.world?.scene?.metadata;if(now)now.toldScene=on;api.world?.authoredPlacements?.hideChests?.(on);}; // faces keep more of their light in a told scene (character-air.js), and no treasure stands in it (town-treasure.js)

 // What hangs into this set's pictures (hide: names of nodes, or of things the map itself has placed) is put away while it is up, and so is what comes or is shown again meanwhile: the wagon's models were still on
 // their way as the winter road began, and one stood there without horse or driver, before the line that tells of it (2026-12-30). By name it is looked for only when the scene has got other nodes than at the last look.
 const put=new Map(),known=new Map(),rows=new Map(),foot=new Set();let nodes=-1;
 const putAway=names=>{for(const [one,mask] of put)if(!one.isDisposed?.()){if(one.metadata?.stageHidden)delete one.metadata.stageHidden;if(mask===null)one.setEnabled(true);else if(mask!==false)one.layerMask=mask;}put.clear();known.clear();rows.clear();foot.clear();allBack();nodes=-1;putMore(names);};
 function putMore(names){
  if(!names)return;const now=api.world?.scene,n=now?.transformNodes?.length??0,anew=n!==nodes,placed=api.world?.authoredPlacements?.records;nodes=n;
  for(const name of names){
   let node=known.get(name);if(anew&&(!node||node.isDisposed())){node=now?.getTransformNodeByName?.(name)??null;if(node)known.set(name,node);}
   if(node&&!node.isDisposed()){const on=node.isEnabled(false);if(!put.has(node))put.set(node,on?null:false);node.metadata={...node.metadata,stageHidden:true};if(on)node.setEnabled(false);}
   let row=placed?.get?.(name)??rows.get(name)??null;if(!row&&anew){row=api.world?.villageRenderRecords?.find?.(one=>one.placement?.id===name)??null;if(row)rows.set(name,row);}const own=row?.meshes;if(own?.length&&!foot.has(name)){foot.add(name);const p=row.placement;/* the dark earth at its foot goes with it */if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z))goesAway(p.x,p.z,p.colliderRadius??.6);}if(own)for(let i=0;i<own.length;i++)if(own[i].layerMask){put.set(own[i],own[i].layerMask);own[i].layerMask=0;}
  }
 }

 // ---- people ----
 // A place in the set's own frame: metres to its right and ahead, a turn from its heading, and metres up from its floor.
 function spot(row){
  const s=Math.sin(set.yaw),c=Math.cos(set.yaw),[right,ahead,turn=0,up=0]=row;
  const x=set.at.x+c*right+s*ahead,z=set.at.z-s*right+c*ahead;return {x,z,y:(set.y??height(x,z))+up,yaw:set.yaw+turn*Math.PI/180};
 }
 const rigOf=body=>createActorPose(body.root,{nodes:body.rig.joints.map(joint=>joint.node),height:body.height,bones:body.rig.joints,hinge:HINGES[body.spec?.id],eyes:body.record?.living?.eyes??null});
 function person(role){
  let one=people.get(role);if(one)return one;
  const id=ROLE[role],body=party.body?.(id);
  if(ours(role)&&body?.ready){one={role,id,body,rig:rigOf(body),height:body.height};}
  else if(id&&!ours(role)){const row=member(id);if(!row)return null;one={role,id,npc:row,height:row.visual.height??1.75};}
  else return null;
  Object.assign(one,{x:0,y:0,z:0,yaw:0,pose:null,look:null,leave:0,clip:null,head:new Vector3(),eyes:new Vector3(),raise:0});
  people.set(role,one);return one;
 }
 function stand(role,row){
  const one=person(role);if(!one)return null;const p=spot(row);Object.assign(one,p,{leave:0,raise:0});one.head.set(p.x,p.y+one.height*.9,p.z);one.eyes.set(0,one.height*.92,0);aboard(one);
  if(one.npc){const v=one.npc.visual;v.roam?.(null);v.place(p.x,p.y,p.z,p.yaw);}
  return one;
 }
 // Where the wagon was when this head was last drawn: the lens asks for the head before this frame's body is posed (carry).
 function aboard(one){const from=one.from??={x:0,y:0,z:0};from.x=set.at.x;from.y=set.y??0;from.z=set.at.z;}
 // A villager looks where the scene has him look, from the moment he is set down: until 2026-12-26 only a cue of his own told him, and in a new set he went on looking at whom
 // he had looked at in the last one.
 function regard(one){if(one.npc&&one.role!=='g')one.npc.visual.talk?.(true,one.sight??=()=>{const at=lookAt(one);if(!at)return null;const to=one.seen??={x:0,y:0,z:0,eyes(out){out.x=this.x;out.y=this.y;out.z=this.z;return true;}};to.x=at.x;to.y=at.y;to.z=at.z;return to;});}
 // A villager in a pose of party-poses.js, as the two take them (stage-villager.js): over his own clips, until he just stands again.
 function figure(one,cut=true){
  if(!one.npc||one.role==='g'||one.pose==='stand'&&!one.figure)return;
  one.figure??=createVillagerPose(one,{look:()=>lookAt(one),reach:kind=>one.rig?reachOf(one,kind):null,near:()=>close1===one.role});if(!one.figure)return;
  if(!Object.getOwnPropertyDescriptor(one,'rig')?.get)Object.defineProperty(one,'rig',{get:()=>one.figure?.rig??null,configurable:true});one.figure.set(one.pose,{cut});
 }
 // What the set starts somebody with.
 function dress(one){one.pose=set.pose?.[one.role]??'stand';one.tying=POSES[one.pose]?.tie?0:undefined;if(one.npc)figure(one);else{one.rig?.set(POSES[one.pose]??POSES.stand,{cut:true});one.rig?.reset();}one.clip=null;one.look=set.look?.[one.role]??(one.role==='e'?'j':'e');one.mood='neutral';if(one.role==='g')cot?.pose(one.pose);regard(one);}
 // The party has been built anew while they stand here (Elena light, then dark): the same mark and pose in the new body.
 function embody(one){
  const body=party.body?.(one.id);if(!body?.ready)return false;if(body===one.body)return true;
  one.body=body;one.height=body.height;one.rig=rigOf(body);one.rig.set(POSES[one.pose]??POSES.stand,{cut:true});one.rig.reset();one.clip=null;return true;
 }
 // What of the other one the hands are at; the nape is his own (E30: the dart, his hand flies up).
 const held=pose=>pose.reach==='nape'?undefined:pose.reach;
 const CUT_FACE=Object.freeze({blend:0});   // a new picture opens with the face it means
 function give(role,cue,cut,cuts=false){
  // Nobody comes on without a mark.
  const one=people.get(role)??(cue.at&&stand(role,cue.at));if(!one)return;if(!one.pose)dress(one);
  // Nobody is seen sinking to the ground inside a new shot: with a cut he is down already. So are her hands where they hold the
  // other one: on their way there from the last pose they went up through his arm (the ribbon, filmed 2026-12-23).
  if(cue.pose!==undefined){const name=cue.pose,pose=POSES[name]??POSES.stand,was=POSES[one.pose]??POSES.stand;if(pose!==was)one.tying=pose.tie?0:undefined;if(cuts&&(cue.at||pose.rest!==was.rest||held(pose)!==held(was)))cut=true;one.pose=name;if(one.body){one.rig.set(pose,{cut});one.clip=null;if(cut)settle=true;}else figure(one,cut);}
  if(role==='g'&&cue.pose!==undefined)cot?.pose(cue.pose);
  // Set down anew he is as tall as he stands until he is posed: for one frame the lens was half a metre over whoever sits (E25, 2026-12-29).
  if(cue.at){stand(role,cue.at);if(cuts)settle=true;/* Another place and another pose at once: the head does not come round from where it was held in the last one. */if(cut&&one.body&&cue.pose!==undefined)one.rig.reset();}
  if(cue.look!==undefined)one.look=cue.look;
  // The expression (face-sheet.js FACES), kept until another is asked for or the set comes down. Not `face`: that is the way the head looks (stage-lens.js),
  // and with both under one name every shot took the expression away (2026-12-25; tests/v04-stage-faces.test.js).
  if(cue.face!==undefined){one.mood=cue.face;one.npc?.visual.face?.(cue.face);}
  // Whoever goes looks where they go. The turned head is in the pose the walk grows out of (party-body.js memory) and is not turned once more on top of it.
  if(cue.leave){one.leave=1;if(one.body)one.rig?.reset();}
  if(cue.clip&&one.npc)one.npc.visual.gesture?.(cue.clip);
  if(cue.blade&&one.npc)one.npc.visual.blade?.(cue.blade,cuts);
  regard(one);
 }
 const far=new Vector3(),near=new Vector3();
 // No set, nowhere to look: a villager's eyes stay on what he looked at for a moment after the scene (cast-models.js GAZE_LINGER) and ask once more when it is down already
 // (2026-12-29: Jena, turned from the bed, looked "out" of a set that was gone, and the game stopped).
 function lookAt(one){
  const look=one.look;if(!set||!look||look==='down')return null;
  // The set's own play says where (stage-plays.js sees): a needle between her fingers, a light that comes from behind.
  if(look==='play')return play?.sees?.(one,far)?far:null;
  // The one who drives, beside her.
  if(look==='driver'){if(!way)return null;if(carriage().driver?.visual.eyes?.(far))return far;const F=carriage().seat.feet,aside=set.ride.aside??0,s=Math.sin(set.yaw),c=Math.cos(set.yaw);return far.set(set.at.x+s*F[2]+c*aside,set.y+F[1]+1.30,set.at.z+c*F[2]-s*aside);}
  if(look==='out'&&way&&set.ride.edge)return far.set(set.at.x+Math.sin(set.yaw)*1.4,set.y+1.8,set.at.z+Math.cos(set.yaw)*1.4);
  if(look==='out'){const yaw=set.out??set.yaw;return far.set(one.head.x+Math.sin(yaw)*9,one.head.y-.35,one.head.z+Math.cos(yaw)*9);}
  // Up over the meadow, where the clouds open.
  if(look==='sky'){const yaw=set.out??set.yaw;return far.set(one.head.x+Math.sin(yaw)*9,one.head.y+3.1,one.head.z+Math.cos(yaw)*9);}
  // His own hand, the higher of the two, before his eyes.
  if(look==='hand'){const l=one.rig?.find('mixamorig:LeftHand'),r=one.rig?.find('mixamorig:RightHand');if(!l||!r)return null;return far.copyFrom(l.absolutePosition.y>=r.absolutePosition.y?l.absolutePosition:r.absolutePosition);}
  if(look==='arm'){const other=people.get(one.role==='e'?'j':'e')??people.get('g');if(!other)return null;const own=one.rig&&POSES[one.pose]?.reach,to=own&&own!=='rope'&&own!=='nape'?reachOf(one,own):null;if(to?.left&&to.right)return far.copyFrom(to.left).addInPlace(to.right).scaleInPlace(.5);return handsOf(other,far);}
  const other=people.get(look);if(!other)return null;
  if(other.role==='g')return cot?.face(near)?near:null;
  // Their eyes, as they stood over their place when they were last drawn: whoever rolls on the wagon has gone on since.
  if(other.npc?.visual.eyes?.(near))return near;/* a villager who lies there and has not been drawn yet (layBody) */if(other.npc&&POSES[other.pose]?.lay){const k=other.height*.23;return near.set(other.x-Math.sin(other.yaw)*k,other.y+.17,other.z-Math.cos(other.yaw)*k);}return near.set(other.x+other.eyes.x,other.y+other.eyes.y,other.z+other.eyes.z);
 }
 const bed={x:0,y:0,z:0,yaw:0};
 // Her hands on his forearm: one near the elbow, one at the wrist, laid on from her side (the wrists beside it and a little over it,
 // the fingers down on it: party-poses.js kneel.points; measured, both touch and neither goes in deeper than 1 cm).
 const grip={left:new Vector3(),right:new Vector3()},lay=new Vector3();
 function armOf(one){
  const other=people.get(one.role==='e'?'j':'e');if(!other?.rig)return null;const elbow=other.rig.find('mixamorig:LeftForeArm'),wrist=other.rig.find('mixamorig:LeftHand');if(!elbow||!wrist)return null;
  elbow.computeWorldMatrix(true);wrist.computeWorldMatrix(true);const E=elbow.absolutePosition,W=wrist.absolutePosition;lay.set(one.x-(E.x+W.x)/2,0,one.z-(E.z+W.z)/2).normalize().scaleInPlace(.105);
  for(const [side,k] of [['left',.86],['right',.34]]){const at=grip[side];Vector3.LerpToRef(E,W,k,at);at.addInPlace(lay);at.y+=.088;}
  // Each hand takes the end on its own side (rig.left: which way along the body's x its left is), so her arms never cross.
  const rx=Math.cos(one.yaw),rz=-Math.sin(one.yaw);if(((grip.left.x-grip.right.x)*rx+(grip.left.z-grip.right.z)*rz)*one.rig.left<0){lay.copyFrom(grip.left);grip.left.copyFrom(grip.right);grip.right.copyFrom(lay);}
  return grip;
 }
 // The ribbon on his upper arm: thumb and finger of each hand at an end of it (ribbon-tie.js says where at which time; pose.tie: from the wrist to between thumb and finger, [up, front, left]
 // in her own frame). knot: the joint its ends hang from; out: from there to her, level; across: her left.
 const tied={knot:new Vector3(),out:new Vector3(),across:new Vector3(),left:new Vector3(),right:new Vector3(),place:{l:[0,0,0],r:[0,0,0]},ends:null,band:null,how:{slack:0,crossed:0,out:null,across:null}};tied.how.out=tied.out;tied.how.across=tied.across;
 // pose.shift: both hands farther out, to her left, up, where the knot does not look at her (metres).
 const CENTRED=Object.freeze([0,0,0]);
 function ribbonOf(one){
  const other=people.get(one.role==='e'?'j':'e'),pose=POSES[one.pose],band=other?.rig?.find('cloth_band'),pinch=pose?.tie;if(!band||!pinch)return null;band.parent.computeWorldMatrix(true);band.computeWorldMatrix(true);
  const {knot,out,across,place}=tied,sx=Math.sin(one.yaw),cz=Math.cos(one.yaw),l=one.rig.left;knot.copyFrom(band.absolutePosition);out.set(one.x-knot.x,0,one.z-knot.z);if(out.lengthSquared()<1e-6)out.set(-sx,0,-cz);out.normalize();across.set(out.z,0,-out.x);if(across.x*cz*l-across.z*sx*l<0)across.scaleInPlace(-1);
  tyingAt(one.tying??TYING_TIMES.rest,place);
  const [away,aside,up]=pose.shift??CENTRED;
  for(const side of ['left','right']){const at=side==='left'?place.l:place.r,to=tied[side],off=pinch[side];to.copyFrom(knot);to.x+=out.x*(at[0]+away)+across.x*(at[1]+aside);to.z+=out.z*(at[0]+away)+across.z*(at[1]+aside);to.y+=at[2]+up;
   grip[side].set(to.x-sx*off[1]-cz*l*off[2],to.y-off[0],to.z-cz*off[1]+sx*l*off[2]);}
  tied.band=band;return grip;
 }
 // After the two are posed: the ends between the knot and her fingers; the knot's own come when it is drawn.
 function ribbonEnds(one){
  const t=one.tying??TYING_TIMES.rest,done=knotAt(t);if(!tied.band)return;tied.band.scaling.setAll(Math.max(.001,done));
  if(done>=1){tied.ends?.hide();return;}
  const now=api.world?.scene;if(!tied.ends&&now){try{tied.ends=createRibbonTie(now);}catch(error){console.warn('[MoonForest 0.4] the ribbon’s ends',error);}}
  tied.how.slack=slackAt(t);tied.how.crossed=crossedAt(t);tied.ends?.draw(tied.knot,tied.left,tied.right,tied.how);
 }
 function ribbonDone(all=false){if(tied.band){if(!tied.band.isDisposed?.())tied.band.scaling.setAll(1);tied.band=null;}tied.ends?.hide();if(all){tied.ends?.dispose();tied.ends=null;}}
 // Both his hands, held out palms up to be looked over: each of hers under the one on its side, her fingers under his (metres from his wrist toward her, and down).
 // Until 2026-12-25 she took whichever hand was farther out between both of hers, so close that it lay before her breast, and went from one to the other.
 const UNDER=Object.freeze([.215,.050]);
 function palmOf(one){
  const other=people.get(one.role==='e'?'j':'e'),l=other?.rig?.find('mixamorig:LeftHand'),r=other?.rig?.find('mixamorig:RightHand');if(!l||!r)return null;
  const rx=Math.cos(one.yaw)*one.rig.left,rz=-Math.sin(one.yaw)*one.rig.left,a=l.absolutePosition,b=r.absolutePosition,mine=(a.x-b.x)*rx+(a.z-b.z)*rz>0,bx=-Math.sin(one.yaw)*UNDER[0],bz=-Math.cos(one.yaw)*UNDER[0];
  for(const [to,at] of [[grip.left,mine?a:b],[grip.right,mine?b:a]])to.set(at.x+bx,at.y-UNDER[1],at.z+bz);return grip;
 }
 // The bell (the set's own): it swings as she pulls, and its rope with it; her hands stay on the rope, the left one over the right.
 // toll: seconds since the pull began, below 0 while it hangs still. pull: radians toward her; draw: seconds of the pull; beat, die: how it swings out.
 const TOLL=Object.freeze({pull:.125,draw:.55,beat:1.55,die:.95,strike:.72,over:5}),rope={left:new Vector3(),right:new Vector3()},axis=new Vector3();let toll=-1,lean=0;
 const swung=t=>t<0||t>TOLL.over?0:t<TOLL.draw?TOLL.pull*ease(t/TOLL.draw):TOLL.pull*Math.cos((t-TOLL.draw)/TOLL.beat*Math.PI*2)*Math.exp(-(t-TOLL.draw)*TOLL.die);
 function hang(angle){
  lean=angle;const node=set?.bell&&api.world?.scene?.getTransformNodeByName?.(set.bell.node);if(!node)return;
  if(!angle)node.rotationQuaternion=null;else{const one=people.get('e'),[r,f]=set.bell.at,at=spot([r,f]);if(!one)return;axis.set(at.z-one.z,0,one.x-at.x).normalize();Quaternion.RotationAxisToRef(axis,angle,node.rotationQuaternion??=new Quaternion());}
  // It is still scenery: its matrices stand unless it swings (scenery-items.js).
  node.computeWorldMatrix(true);for(const mesh of node.getChildMeshes?.()??[])mesh.freezeWorldMatrix?.();
 }
 // The wrists beside the rope, metres before it and to the hand’s own side: measured on her hands, the rope goes through both fists.
 const FIST=Object.freeze([.043,.027]);
 function ropeOf(one){
  if(!set?.bell)return null;const [r,f,known]=set.bell.at,own=api.world?.scene?.getTransformNodeByName?.(set.bell.node),u=own?own.position.y-(set.y??0):known,at=spot([r,f,0,u]),fx=Math.sin(one.yaw),fz=Math.cos(one.yaw),lx=Math.cos(one.yaw)*one.rig.left,lz=-Math.sin(one.yaw)*one.rig.left;
  let dx=one.x-at.x,dz=one.z-at.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;
  for(let i=0;i<2;i++){const side=i?rope.right:rope.left,s=i?-1:1,down=u-set.bell.hands[i],out=Math.sin(lean)*down;side.set(at.x+dx*out-fx*FIST[0]+lx*FIST[1]*s,at.y-Math.cos(lean)*down,at.z+dz*out-fz*FIST[0]+lz*FIST[1]*s);}
  return rope;
 }
 const breast=new Vector3();
 // Both hands on his breast, as he lies: on her side of it (measured: they lie on him, her knees and her skirt do not reach him).
 function chestOf(one){
  const other=people.get(one.role==='e'?'j':'e'),spine=other?.rig?.find('mixamorig:Spine2'),ill=!other&&people.has('g')&&cot?.breast(breast);if(!ill&&(!spine||!POSES[other.pose]?.lay))return null;
  if(!ill)spine.computeWorldMatrix(true);const p=ill?breast:spine.absolutePosition,rx=Math.cos(one.yaw),rz=-Math.sin(one.yaw),s=one.rig.left,near=set.breast??.18,nx=-Math.sin(one.yaw)*near,nz=-Math.cos(one.yaw)*near;grip.left.set(p.x+rx*.07*s+nx,p.y+(set.rise??.105),p.z+rz*.07*s+nz);grip.right.set(p.x-rx*.05*s+nx,p.y+(set.rise??.105),p.z-rz*.05*s+nz);return grip;
 }
 // A hand to his own neck, where the dart went in: the wrist beside it (metres to his right, up from the head, ahead), the fingers on it (party-poses.js points).
 const NAPE=Object.freeze([.16,-.07,.03]);
 const nape={left:null,right:new Vector3()};
 function napeOf(one){const s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig.left;nape.right.set(one.head.x-c*l*NAPE[0]+s*NAPE[2],one.head.y+NAPE[1],one.head.z+s*l*NAPE[0]+c*NAPE[2]);return nape;}
 // Where a pose's hands go: the two of hers (what they are at is also what she looks at: look 'arm'). 'play': the set's own play says it (stage-plays.js reach).
 const reachOf=(one,kind)=>kind==='play'?play?.reach?.(one)??null:kind==='rope'?ropeOf(one):kind==='chest'?chestOf(one):kind==='palm'?palmOf(one):kind==='nape'?napeOf(one):kind==='ribbon'?ribbonOf(one):armOf(one);
 function handsOf(one,out){
  const left=one.rig?.find('mixamorig:LeftHand'),right=one.rig?.find('mixamorig:RightHand');if(!left||!right)return out.set(one.x,one.y+1,one.z);
  // The hand that is held out: the one farther from the hips.
  const l=left.absolutePosition,r=right.absolutePosition,dl=(l.x-one.x)**2+(l.z-one.z)**2,dr=(r.x-one.x)**2+(r.z-one.z)**2;return out.copyFrom(dl>=dr?l:r);
 }

 // Side by side and looking at each other, neck and chest do not reach (TURN.from): whoever just stands there turns to the other with the rest of it, at once with a cut, else
 // slowly. Somebody behind is looked at over the shoulder, as the scene has it (TURN.most).
 const TURN=Object.freeze({from:1.02,most:.80,ease:3});
 function turnedTo(one,dt){
  let want=0;if(one.pose==='stand'&&!one.leave&&!way&&ROLE[one.look]){const at=lookAt(one);if(at){const off=wrapped(Math.atan2(at.x-one.x,at.z-one.z)-one.yaw),more=Math.abs(off)-TURN.from;if(more>0&&more<=TURN.most)want=Math.sign(off)*more;}}
  one.turn=shotAge<.05?want:(one.turn??0)+(want-(one.turn??0))*(1-Math.exp(-dt*TURN.ease));return one.turn;
 }

 // ---- party.js hands its bodies over ----
 const act={
  // Whoever sits on the ground has taken the sword off: where it lies (the set's own place, else at the right hand).
  laid:id=>{const one=people.get('j');if(!set||one?.id!==id||!one.body||!POSES[one.pose]?.sits&&!POSES[one.pose]?.unarmed&&!(set.sword&&POSES[one.pose]?.lay)/* a set that says where his sword lies: at the hip of one who lies there it stood up before his face */)return null;
   const own=set.swords?.[one.pose]??set.sword;if(own)return Object.assign(bed,spot(own),{y:(set.y??0)+.03+(set.y===undefined?height(one.x,one.z):0)});
   const s=Math.sin(one.yaw),c=Math.cos(one.yaw);bed.x=one.x+c*.44+s*.12;bed.z=one.z-s*.44+c*.12;bed.y=(set.y??height(bed.x,bed.z))+.03;bed.yaw=one.yaw;return bed;},
  holds:id=>{for(const one of people.values())if(one.id===id&&one.body)return true;return false;},
  // Whoever lies has no sword at the hip: it stood up out of him (E33/fall, 2026-12-30). A set that says where it lies (`sword`) shows it there.
  lying:id=>{for(const one of people.values())if(one.id===id)return !!POSES[one.pose]?.lay&&!set?.sword;return false;},
  // Once a frame, after every other layer. bodies: Map id → body.
  draw(dt,bodies){
   for(const one of people.values())if(one.body)embody(one);
   // Who lies, sits or kneels in the new meadow (look/ground-clear.js) is not grown through: the blades there stay low for as long as the scene stands.
   {const low=api.world?.lookClear;if(low&&set&&set.y===undefined)for(const one of people.values()){const p=POSES[one.pose];if(p?.lay)low(one.x,one.z,1.6,.5);else if(p?.sits||p?.low||/^(kneel|sit|tie$|tend|beside)/.test(one.pose))low(one.x,one.z,.85,.5);}}
   for(const body of bodies.values()){let held=false;for(const one of people.values())if(one.body===body)held=true;if(!held)body.show(false);}
   // He first: her hands go to where his arm is in this very frame.
   for(const role of FIRST){const one=people.get(role);
    if(!one?.body?.ready)continue;const body=one.body,pose=POSES[one.pose]??POSES.stand,near=one.role===close1;
    // Whoever is left out of the picture is posed all the same and hidden after it: a body that is not shown takes no pose, and the look, laid over the
    // last one again and again, spun the head he is looked at by (2026-12-25).
    body.show(true);
    if(one.leave){one.x+=Math.sin(one.yaw)*dt*1.25;one.z+=Math.cos(one.yaw)*dt*1.25;one.y=set?.y??height(one.x,one.z);body.play('Casual_Walk',{rate:.95});}
    else if(one.clip!==pose){one.clip=pose;const from=pose.at??0;body.play(pose.clip,{rate:pose.at!==undefined?0:1,loop:!pose.once&&pose.at===undefined,restart:pose.at!==undefined||pose.once===true,time:from>0&&from<=1?from*body.length(pose.clip)*.999:from});}
    const facing=one.yaw+turnedTo(one,dt);body.at(one.x,one.y+one.raise,one.z,facing);body.perch?.(one.pose==='bench');body.pose(dt);
    // A scene says where they look. Eyes: shut in sleep and in death (nobody breathes there who should not), half lowered over what the hands do.
    const living=body.record?.living;if(living){living.set({look:false,breath:one.id==='joachim'&&pose.lay?0:pose.breath??.8/* (whose hands lie in another's breathes softly: with every breath they went up to five millimetres into them) */});living.face?.(one.mood??'neutral',shotAge<.05?CUT_FACE:undefined);living.shut(pose.eyes??(pose.asleep?1:one.look==='down'||near&&one.look==='arm'?.3:0));}
    if(pose.lay)layBody(one,body.root);
    if(one.tying!==undefined)one.tying+=dt;
    const look=one.leave?null:lookAt(one);
    const ask={look,toward:look&&people.get(one.look)?.head||null,down:one.look==='down'?.42:0,facing,reach:pose.reach?reachOf(one,pose.reach):null,bow:near&&!pose.lay&&!pose.asleep?ROLE[one.look]||one.look==='driver'?LENS.meet:LENS.bow:null,cut:shotAge<.05},height0=one.raise;one.raise=one.rig.apply(dt,ask);
    // Down in this very frame (a cut): the hands had reached from the height before and were 40 cm off. Once more from where she kneels.
    if(ask.reach&&Math.abs(one.raise-height0)>.02){body.at(one.x,one.y+one.raise,one.z,facing);body.pose(0);/* who lies there lies there the second time too: he stood upright with his hand held out (c2-fall, 2026-12-30) */if(pose.lay)layBody(one,body.root);one.raise=one.rig.apply(0,ask);}
    if(!pose.lay&&Math.abs(body.root.position.y-(one.y+one.raise))>1e-4){body.root.position.y=one.y+one.raise;body.root.computeWorldMatrix(true);}
    const head=one.rig.head;if(head){head.computeWorldMatrix(true);one.head.copyFrom(head.absolutePosition);one.head.y+=.06;if(one.rig.eyes){one.rig.eyes.at(one.eyes);one.eyes.x-=one.x;one.eyes.y-=one.y;one.eyes.z-=one.z;}if(way)aboard(one);}
    if(veiled.has(one.role)||film?.active&&film.alone)body.show(false);
   }
   if(way&&filmed(setId,cam))film?.draw(dt);
   play?.draw?.(dt);
   {let she=null;for(const one of people.values())if(one.body?.ready&&one.tying!==undefined&&!one.leave)she=one;if(she&&ribbonOf(she))ribbonEnds(she);else if(tied.band)ribbonDone();}
   for(const one of people.values())if(one.npc){const p=one.npc.visual.position;if(p){one.x=p.x;one.z=p.z;}if(!one.figure?.head(one.head)){/* nobody has said where it is: as high as his pose has it (tall) */const tall=POSES[one.pose]?.tall??.93;one.head.set(one.x,one.y+one.height*tall,one.z);one.eyes.y=one.height*(tall-.01);}}
   // Somebody is down (or up) at once: the shot is taken again where the face is now, before this frame is drawn.
   if(settle){settle=false;if(active&&!way)frame(0);}
  },
 };

 // ---- the camera ----
 const dirOf=(from,to,out)=>{out.set(to.x-from.x,0,to.z-from.z);if(out.lengthSquared()<1e-6)out.set(Math.sin(set.yaw),0,Math.cos(set.yaw));return out.normalize();};
 // The camera stays on one side of the line between them (the set's `side`: 1 = behind it, -1 = ahead).
 function close(one,other,distance=1.32,open=LENS.stand){
  if(other)dirOf(one.head,other.head,a);else a.set(Math.sin(one.yaw),0,Math.cos(one.yaw));
  const sx=-Math.sin(set.yaw)*(set.side??1),sz=-Math.cos(set.yaw)*(set.side??1);
  let best=cutLock?.closeRole===one.role?cutLock.closeSign:null,score=-Infinity;
  if(best===null){
   best=1;
   for(const sign of [1,-1]){const x=a.x*Math.cos(open)+a.z*Math.sin(open)*sign,z=a.z*Math.cos(open)-a.x*Math.sin(open)*sign,v=x*sx+z*sz;if(v>score){score=v;best=sign;}}
   cutLock={...(cutLock??{}),closeRole:one.role,closeSign:best};
  }
  const c=Math.cos(open),s=Math.sin(open)*best;eye.set(one.head.x+(a.x*c+a.z*s)*distance,one.head.y+.03,one.head.z+(a.z*c-a.x*s)*distance);aim.copyFrom(one.head);aim.y-=.17;
 }
 function middle(out){let n=0;out.set(0,0,0);for(const one of people.values()){if(set.people&&!set.people[one.role])continue;out.addInPlace(one.head);n++;}if(n)out.scaleInPlace(1/n);else out.set(set.at.x,(set.y??0)+1.5,set.at.z);return out;}
 // The way somebody's head looks once it has turned to what they look at (party-poses.js turns it no further than this).
 function faceOf(one){const look=one.leave?null:lookAt(one);return look?one.yaw+(one.turn??0)+Math.max(-1.15,Math.min(1.15,wrapped(Math.atan2(look.x-one.head.x,look.z-one.head.z)-one.yaw-(one.turn??0)))):one.yaw;}
 const wrapped=v=>Math.atan2(Math.sin(v),Math.cos(v)),faces=[];
 // Whoever is seen has nobody before him (clear-view.js, user 2026-12-29). The one he talks with may stand at the edge with a shoulder; everybody else, the villagers too,
 // is left out of that one picture. Where all of them are seen, a lens that has not the width for it turns to whoever speaks.
 const TURNED=.78/* the lens creeps nearer, and he goes toward the edge */,TURNS=new Set(['two','wide','both','light','aside']),bodyFor=one=>{const own=one.solid??={head:one.head,x:0,z:0,foot:0,crown:0,lies:false,listens:false,who:one};own.x=one.body||one.figure?one.head.x:one.x;own.z=one.body||one.figure?one.head.z:one.z;own.foot=one.y;own.crown=one.head.y+CLEAR.brow;own.lies=!!POSES[one.pose]?.lay||one.role==='g';return own;};
 const crowdAt=[],pictured={fov:.65,aspect:16/9,bad:body=>veiled.add(body.who.role)};
 function freed(name,fov){
  const solo=people.get(SOLO[name]);pictured.fov=fov;pictured.aspect=aspectOf(api.world?.camera);
  if(solo&&!way){const me=bodyFor(solo);crowdAt.length=0;for(const one of people.values())if(one!==solo&&!veiled.has(one.role)&&one.role!=='g'){const it=bodyFor(one);it.listens=one.look===solo.role||solo.look===one.role;crowdAt.push(it);}judge(me,crowdAt,eye,aim,pictured);}
  else if(TURNS.has(name)&&!way){const one=people.get(speaker);if(one&&one.role!=='g'&&!one.leave){const me=bodyFor(one),x=aim.x,y=aim.y,z=aim.z;for(let k=.1;k<=.95&&!inFrame(me,eye,aim,fov,pictured.aspect,TURNED);k+=.1){aim.x=lerp(x,one.head.x,k);aim.y=lerp(y,one.head.y-.2,k);aim.z=lerp(z,one.head.z,k);}}}
  for(const one of people.values())one.npc?.visual.veil?.(veiled.has(one.role));
 }
 // Whoever of the village stands about is sent out near the middle of a set (clear). The lens of a wide picture is five metres off it, and he may stand between the two: he steps out too (user
 // 2026-12-30: nothing stands before the people of a told picture). Asked with the cut, not per frame.
 const IDLE=.04,idler={x:0,z:0,foot:0,crown:0,head:null,lies:false,listens:false,who:null},hid={face:0,breast:0};
 function uncrowd(fov){
  if(way||!set)return;const aspect=aspectOf(api.world?.camera);let nearest=Infinity;for(const one of people.values())if(!veiled.has(one.role)&&!one.leave)nearest=Math.min(nearest,Math.hypot(one.head.x-eye.x,one.head.z-eye.z));if(nearest===Infinity)return;
  for(const other of others()){
   if(other.npc.clue||set.stay?.includes(other.npc.id)||aside.includes(other))continue;const at=other.visual.position??other;let ours=false;for(const one of people.values())if(one.npc===other)ours=true;if(ours||at.y<-20)continue;
   idler.x=at.x;idler.z=at.z;idler.foot=at.y??height(at.x,at.z);idler.crown=idler.foot+(other.visual.height??1.75);const near=Math.hypot(at.x-eye.x,at.z-eye.z);let out=near<CLEAR.lens||near<nearest-CLEAR.before&&covers(idler,eye,aim,fov,aspect)>IDLE;
   if(!out)for(const one of people.values()){if(veiled.has(one.role)||one.leave||Math.hypot(one.head.x-eye.x,one.head.z-eye.z)<near)continue;hides(idler,bodyFor(one),eye,hid);if(hid.face>0||hid.breast>0){out=true;break;}}
   if(out)sendOut(other,at);
  }
 }
 // Somebody else speaks in the same picture and it is too narrow for him (a tablet).
 function turnTo(){const one=people.get(speaker);if(!active||way||!one||one.leave||one.role==='g'||!TURNS.has(cam)||inFrame(bodyFor(one),eye0,aim0,api.world?.camera?.fov??.8,aspectOf(api.world?.camera)))return;shoot(cam);}
 // Every shot goes through here before it is taken: no large face askew (stage-lens.js).
 function lens(name){
  veiled.clear();close1=null;const fov=api.world?.camera?.fov??.8,solo=people.get(SOLO[name]);faces.length=0;
  for(const one of people.values()){const pose=POSES[one.pose];if((one.body||one.figure||one.role==='g')&&(pose?.lay||pose?.asleep)||one.leave)continue;one.face=faceOf(one);faces.push(one);}
  if(solo&&faces.includes(solo)){
   const lock=cutLock?.locked&&cutLock.role===solo.role?cutLock:null,ex0=eye.x,ez0=eye.z;
   const movedFace=face(solo,eye,aim,fov,lock);if(seen(solo,eye,fov).share>=LENS.large)close1=solo.role;
   for(const one of alone(solo,faces.filter(one=>one!==solo&&one.body),eye,aim,fov,aspectOf(api.world?.camera),lock))veiled.add(one.role);
   if(!lock){
    const s=seen(solo,eye,fov),moved=movedFace||Math.hypot(eye.x-ex0,eye.z-ez0)>1e-4;
    cutLock={...(cutLock??{}),role:solo.role,locked:true,moved,sign:Math.sign(s.turn)||1,turn:s.turn,angle:way?null:Math.atan2(eye.x-solo.head.x,eye.z-solo.head.z)};
   }
  }else if(!way&&!STILL.has(name))standBack(faces,eye,aim,{fov});
  freed(name,fov);
 }
 // Pictures of a place, from the air or of the ground: nobody's face is what they show.
 const STILL=new Set(['rain','boots','high','high2','moonwide','back','back2','jback','wide','low','stance','device','rikaLow','pleaLow','stoneLow','light']);
 function shoot(name){
  if(way){if(!filmed(setId,name)||!film?.look(name,shotAge,eye,aim))rollingShot(name);eye0.copyFrom(eye);aim0.copyFrom(aim);return;}
  const e=people.get('e'),j=people.get('j'),h=people.get('h'),mid=middle(b),fx=Math.sin(set.yaw),fz=Math.cos(set.yaw),side=set.side??1,ox=Math.sin(set.out??set.yaw),oz=Math.cos(set.out??set.yaw);
  const own=set.cams?.[name];drift=.03;longer(own?.fov);
  if(play?.look?.(name,shotAge,eye,aim)){veiled.clear();close1=null;if(shotAge<.05)uncrowd(api.world?.camera?.fov??.8);eye0.copyFrom(eye);aim0.copyFrom(aim);drift=0;return;}
  if(name==='n'&&!own&&people.get('n'))close(people.get('n'),e,1.5);
  else if(own){const put=(row,out)=>{const [r,f,u]=row;out.set(set.at.x+fz*r+fx*f,(set.y??height(set.at.x,set.at.z))+u,set.at.z-fx*r+fz*f);};put(own.eye,eye);put(own.aim,aim);drift=own.drift??.03;/* no lens under the hem of the new Rika's skirt */if(own.hem&&wantsNewRika())eye.y+=own.hem-own.eye[2];}
  else if(name==='e'&&e)close(e,j??h??people.get('r')??people.get('n'));
  else if(name==='j'&&j)close(j,h&&j.look==='h'?h:e);
  else if(name==='h'&&h)close(h,h.look==='j'||!e?j??e:e,1.4);
  else if(name==='r'&&people.get('r'))close(people.get('r'),e,1.6);
  else if(name==='ej'&&e&&j){dirOf(e.head,j.head,a);eye.set(j.head.x+a.x*.72-fx*side*.5,j.head.y+.08,j.head.z+a.z*.72-fz*side*.5);aim.copyFrom(e.head);aim.y-=.13;}
  else if(name==='hands'&&e){handsOf(e,aim);const other=j&&POSES[e.pose]?.reach!=='ribbon'?handsOf(j,a):null;if(other)aim.addInPlace(other).scaleInPlace(.5);eye.set(aim.x-fx*side*.82+fz*.22,aim.y+.4,aim.z-fz*side*.82-fx*.22);}
  else if(name==='jback'&&j){eye.set(j.x-Math.sin(j.yaw)*1.75+Math.cos(j.yaw)*.5,j.head.y+.05,j.z-Math.cos(j.yaw)*1.75-Math.sin(j.yaw)*.5);aim.copyFrom(j.head);aim.y-=.12;}
  else if(name==='back'||name==='back2'){const far=name==='back'?3.3:2.3;eye.set(mid.x-ox*far+oz*.35,mid.y+.32,mid.z-oz*far-ox*.35);aim.set(mid.x+ox*5,mid.y-.35,mid.z+oz*5);drift=.02;}
  else if(name==='moonwide'){eye.set(mid.x+ox*6.4+oz*2.6,mid.y-1.5,mid.z+oz*6.4-ox*2.6);aim.set(mid.x,mid.y+.15,mid.z);drift=.02;}
  else if(name==='high'||name==='high2'){const up=name==='high'?4.4:2.5,low=set.low??0;eye.set(mid.x-fx*(1.1+low),mid.y+up,mid.z-fz*(1.1+low));aim.set(mid.x-fx*low,mid.y-.1,mid.z-fz*low);}
  else{const away=(name==='wide'?5.2:2.75)*(set.reach??1);eye.set(mid.x-fx*side*away+fz*(name==='wide'?1.3:.25),mid.y+(name==='wide'?.45:.02),mid.z-fz*side*away-fx*(name==='wide'?1.3:.25));aim.set(mid.x,mid.y-(name==='wide'?.55:.46),mid.z);}
  lens(name);if(shotAge<.05)uncrowd(api.world?.camera?.fov??.8);eye0.copyFrom(eye);aim0.copyFrom(aim);
 }
 function frame(dt){
  const camera=api.world?.camera;if(!camera||!set)return;shotAge+=dt;
  if(set.hide)putMore(set.hide);
  if(way&&people.has('e'))heed();
  // The bodies settle into their pose in the first moments of a shot: it follows them until then.
  if(shotAge<.35||way||play?.look)shoot(cam);
  const k=way?0:Math.min(1,shotAge/9)*drift*3;eye.set(lerp(eye0.x,aim0.x,k),lerp(eye0.y,aim0.y,k*.5),lerp(eye0.z,aim0.z,k));
  const ground=height(eye.x,eye.z)+.22;if(eye.y<ground)eye.y=ground;
  const dx=eye.x-aim0.x,dy=eye.y-aim0.y,dz=eye.z-aim0.z,radius=Math.max(.3,Math.hypot(dx,dy,dz));
  focus.x=aim0.x;focus.y=aim0.y;focus.z=aim0.z;focus.lowSubject=set.floor===true;focus.free=set.free===true;camera.alpha=Math.atan2(dz,dx);camera.beta=Math.acos(Math.max(-1,Math.min(1,dy/radius)));camera.radius=radius;
 }
 // The night of the prologue on that road: neither the wagon nor who sits on it is there yet.
 const wagonless=()=>{if(way)carriage()?.veil?.(film?.active===true&&film.alone===true);};
 const cut=name=>{
  // Past its shots, or passed over before the first of them: her second body does not wait in the wings.
  if(film&&!filmed(setId,name))cutFilm();
  cam=name;shotAge=0;cutLock=null;if(way)place(name);
  if(way&&film?.ready&&!film.active&&filmed(setId,name)){const at=set.at,a=way.along,fx=Math.sin(set.yaw),fz=Math.cos(set.yaw);film.open({x:at.x+fx*a,z:at.z+fz*a,fx,fz});film.wagon=set.at;}
  if(film?.active)film.update(0,name);wagonless();try{play?.shot?.(name);}catch(error){broken(error);}if(set)shoot(name);
 };

 // ---- a set on wheels (`ride`): the wagon rolls, and she and the camera with it ----
 // The same road and the same wagon as in chapter 1, half a year earlier; not its pictures.
 const RIDE=Object.freeze({speed:.85,ease:2.2}),ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
 function place(name){
  const from=set.ride.at?.[name];way.fixed=way.held=null;
  if(from!==undefined)way.along=from;else if(!way.halt&&way.along<4)way.along=set.ride.again;
  travel(0);
 }
 function travel(dt){
  // Told to stop it comes to rest on its place; else it never quite gets there, however long somebody reads.
  // It moves off: from its place on, quicker by the second.
  if(way.clip)way.speed=Math.max(0,way.speed-1.5*dt);
  else if(set.ride.off)way.speed=Math.min(set.ride.off.speed,way.speed+set.ride.off.rate*dt);
  else way.speed=way.halt?Math.min(RIDE.speed,Math.sqrt(2*RIDE.speed/RIDE.ease*Math.max(0,way.along-.002))):RIDE.speed*Math.min(1,Math.max(.12,(way.along-1.4)/4));
  way.along=set.ride.off?way.along-way.speed*dt:Math.max(way.halt?0:1.4,way.along-way.speed*dt);way.time+=dt;
  const at=carriage().roll(way.along,way.speed,dt,way.clip&&way.speed<.3?way.clip:way.halt?way.speed<.3?'Horse_Idle':'Horse_Walk':null);set.at.x=at.x;set.at.z=at.z;set.y=at.y;set.yaw=at.yaw;
  if(set.ride.edge){
   // She stands at the edge of the trees and it goes by.
   const O=way.edge??=carriage().edge(),one=people.get('e');if(one)Object.assign(one,{x:O.x,z:O.z,y:height(O.x,O.z),yaw:Math.atan2(set.at.x+Math.sin(set.yaw)*1.4-O.x,set.at.z+Math.cos(set.yaw)*1.4-O.z)});return;}
  for(const role in set.people){const one=people.get(role);if(!one||one.npc)continue;const [right,ahead,turn=0,up=0]=set.people[role];Object.assign(one,spot([right,ahead,turn,up+jolt(way.time+.12,way.speed)]));}
 }
 // The coachman turns to her beside him while he speaks (cast-models.js look); in a near picture of him only a little, or it would show the back of his cheek.
 const heeds=new Vector3();
 function heed(){
  const visual=carriage()?.driver?.visual;if(!visual?.look)return;if(cam!=='driver'&&cam!=='driver2'){const she=people.get('e');visual.look(heeds.set(she.x+she.eyes.x,she.y+she.eyes.y,she.z+she.eyes.z));return;}
  const F=carriage().seat.feet,fx=Math.sin(set.yaw),fz=Math.cos(set.yaw),ahead=F[2]+3.2,left=(set.ride.aside??0)-1.1;visual.look(heeds.set(set.at.x+fx*ahead+fz*left,set.y+F[1]+.88,set.at.z+fz*ahead-fx*left));
 }
 // A face on the rolling wagon (user 2026-12-28, on his phone: "성녀 마차씬에서 매우 떨림"). The lens goes round the head, and the head it knew was that of the frame before: at 33 ms a
 // frame the picture trailed the wagon by 28 mm, and by more or less with every frame that took longer or shorter. With the frame times of his own record her face jumped 33 pixels, the wagon
 // behind her 93 (scripts in tests/v04-wagon-steady.test.js). Now the heads are brought along with the wagon first, and once the pose of the shot has settled the lens is fixed to the wagon:
 // nothing that moves her head moves the camera.
 const SETTLE=.35,CREEP=.10;
 function carry(){for(const one of people.values())if(one.from&&!(set.ride.edge&&one.role==='e')&&!one.npc){one.head.x+=set.at.x-one.from.x;one.head.y+=(set.y??0)-one.from.y;one.head.z+=set.at.z-one.from.z;aboard(one);}}
 function rollingShot(name){
  const held=way.held,at=set.at,g=set.y??0;
  if(held?.name===name&&shotAge>=SETTLE){
   if(!held.own){rideShot(name);return;}
   const k=CREEP*ease((shotAge-SETTLE)/6);aim.set(at.x+held.ax,g+held.ay,at.z+held.az);eye.set(aim.x+(held.ex-held.ax)*(1-k),aim.y+(held.ey-held.ay)*(1-k),aim.z+(held.ez-held.az)*(1-k));return;
  }
  way.held=null;carry();rideShot(name);const x=eye.x,y=eye.y,z=eye.z,u=aim.x,v=aim.z;lens(name);
  if(shotAge>=SETTLE&&!set.ride.edge)way.held={name,own:Math.abs(eye.x-x)+Math.abs(eye.y-y)+Math.abs(eye.z-z)+Math.abs(aim.x-u)+Math.abs(aim.z-v)>1e-9,ex:eye.x-at.x,ey:eye.y-g,ez:eye.z-at.z,ax:aim.x-at.x,ay:aim.y-g,az:aim.z-at.z};
 }
 function rideShot(name){
  const W=set.at,g=set.y,fx=Math.sin(set.yaw),fz=Math.cos(set.yaw),rx=fz,rz=-fx,t=shotAge,car=carriage(),F=car.seat.feet,see=(out,ahead,right,up)=>out.set(W.x+fx*ahead+rx*right,g+up,W.z+fz*ahead+rz*right);
// How it begins (user 2026-12-28; until then from high over the plains, as chapter 1 does): her hands on her bag, close, and up to her face as she looks out.
  if(name==='lap'){const k=ease((t-.9)/2.6);see(eye,F[2]+lerp(1.02,1.16,k),lerp(-.92,-.80,k),lerp(1.74,2.06,k));see(aim,F[2]+lerp(.16,-.04,k),lerp(-.26,-.28,k),lerp(1.50,1.92,k));}
  // From under the canvas, over their shoulders: the road in bloom as the two of them see it.
  // A year later (E32), as chapter 1 began.
  else if(name==='plains'){const k=ease(t/2.6),hold=Math.min(1.6,Math.max(0,t-2.6)/3);see(eye,-(48-26*k-1.6*hold),24-13*k-.8*hold,42-29*k-.8*hold);see(aim,14-8*k,0,1);}
  else if(name==='within'){const k=ease(t/7);see(eye,-.35+.22*k,-.02,2.20);see(aim,6,-.05,1.72);}
  // The two on the bench, from ahead over the horse's back, the canopy behind them: she looks at him as he talks, and from her own side that
  // showed the back of her head. bed2: she alone, looking ahead; bed3: she alone, turned to him.
  else if(name==='bed'){const k=ease(t/6);see(eye,3.25-.25*k,.50-.10*k,2.18);see(aim,F[2]-.05,.0,1.84);}
  else if(name==='bed2'){const near=1.22-.12*ease(t/5);see(eye,F[2]+near*.86,-.31-near*.62,2.10);see(aim,F[2]-.06,-.27,1.94);}
  else if(name==='bed3'){const near=1.20-.12*ease(t/5);see(eye,F[2]+near*.90,-.31+near*.42,2.12);see(aim,F[2]-.06,-.27,1.93);}
  else if(name==='driver'||name==='driver2'){const near=(name==='driver'?1.55:1.25)-.16*ease(t/5);/* from before his face, as every near one (stage-lens.js): at 47 degrees the far eye lay on the edge of his cheek */see(eye,F[2]+near*.86,near*.52,F[1]+1.02);see(aim,F[2],0,F[1]+(name==='driver'?.99:1.02));}
  else if(set.ride.edge&&(name==='over'||name==='over2'||name==='eface'||name==='far'||name==='near')){
   // By her: over her shoulder to the road, her face, the wagon as she sees it.
   const O=way.edge??=car.edge(),y=height(O.x,O.z),tx=W.x+fx*1.6,tz=W.z+fz*1.6,dx=tx-O.x,dz=tz-O.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,k=ease(t/6);
   if(name==='eface'){const c=Math.cos(.5),q=Math.sin(.5),r=1.35-.12*k;eye.set(O.x+(ux*c+uz*q)*r,y+1.47,O.z+(uz*c-ux*q)*r);aim.set(O.x,y+1.36,O.z);}
   else if(name==='far'){const m=Math.max(5.5,Math.min(8.5,d*.45))-.6*k;eye.set(tx-ux*m,g+2.1,tz-uz*m);aim.set(tx,g+1.9,tz);}
   else{const back=name==='over'?2.5-.3*k:name==='over2'?1.7:1.25,side=name==='near'?-.5:.62;eye.set(O.x-ux*back+uz*side,y+(name==='over'?1.72:1.58),O.z-uz*back-ux*side);aim.set(tx,g+1.35,tz);}
  }
  // From beside the wagon, over the horse, down the road under the blossoms: at its end the gate and the palisade of the people who never see it (user 2026-12-26: the canvas had stood
  // across a third of the picture). Their Witch will stand among these trees.
  else if(name==='trees'){const k=ease(t/6);see(eye,.6+.2*k,-1.85,2.35);see(aim,8,-.2,1.5);}
  else if(name==='pass'){way.fixed??=new Vector3(W.x+fx*12.5+rx*4.6,height(W.x+fx*12.5+rx*4.6,W.z+fz*12.5+rz*4.6)+1.25,W.z+fz*12.5+rz*4.6);eye.copyFrom(way.fixed);see(aim,2.3,0,1.75);}
  // From where it stood, ahead of it and to the side: it comes on and by, the lens stays.
  else if(name==='away'){way.fixed??=new Vector3(W.x+fx*8.6+rx*4.4,height(W.x+fx*8.6+rx*4.4,W.z+fz*8.6+rz*4.4)+1.75,W.z+fz*8.6+rz*4.4);eye.copyFrom(way.fixed);see(aim,2.2,-.1,1.35);}
  // All of him from beside, ears and hooves, his bad leg well over the words (user 2026-12-26: his hooves had stood behind them and his head outside).
  else if(name==='limp'){see(eye,5,4.9,1.95);see(aim,3.9,0,.95);}
  // It has stopped: low and near, on this side of the blossom tree that stands where chapter 1's own shot is taken from.
  else{const k=ease(t/6);see(eye,7.8-.9*k,4.6-.5*k,2.4-.2*k);see(aim,1.9,0,1.05);}
 }

 // ---- a set goes up and comes down ----
 function begin(id){
  const next=sets[id];if(!next)return false;const camera=api.world?.camera;if(!camera)return false;
  // Never half a picture: without the bodies of the two it names, it does not go up at all.
  if(!bodied(id))return false;
  scene=api.world.scene;closing=null;
  // Nobody is told of in the saddle: the horse would stand in the middle of the two. It is called again after.
  const riding=api.world.riding;if(riding&&(riding.phase??'on-foot')!=='on-foot')riding.leave?.();
  if(!saved)saved={fov:camera.fov,radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,minZ:camera.minZ};
  camera.lowerRadiusLimit=.3;camera.upperRadiusLimit=Math.max(camera.upperRadiusLimit??0,40);camera.minZ=Math.min(camera.minZ,.08);
  const changed=setId!==id;if(way&&changed){way=null;carriage()?.end();}
  if(changed)cutLock=null;
  set=next.ride?{...next,at:{x:0,z:0}}:next;setId=id;active=true;mark(true);api.input?.setSuspended?.(true);
  if(next.ride&&!way){way={along:next.ride.from,speed:0,halt:false,time:0,fixed:null,edge:null};carriage().begin(next.ride.from,next.ride.aside??0);travel(0);camera.upperRadiusLimit=Math.max(camera.upperRadiusLimit,90);}
  if(changed){if(next.horse)riding?.stand?.(Object.assign(spot(next.horse),{drinks:next.drinks===true}));else riding?.unstand?.();}
  late.length=0;if(changed){putAway(next.hide);openPlay(id);/* a set that goes up at once (a beat): its play comes a moment later */if(next.play&&!play)void readyPlay(id).then(()=>{if(active&&setId===id&&!play&&!disposed){openPlay(id);try{play?.shot?.(cam);}catch(error){broken(error);}}});}
  if(changed)for(const role of ROLES){if(next.people[role]){if(!stand(role,next.people[role]))late.push(role);}else{const old=people.get(role);if(old){letGo(old);people.delete(role);}}}
  for(const one of people.values())if(changed||!one.pose)dress(one);
  const lead=people.get(party.active==='joachim'?'j':'e')??people.get('e')??people.get('j'),actor=api.getPlayer?.();
  /* back: whoever is played was brought here for the picture alone and stands where she stood before when it is over (c2-road) */if(set.back&&actor&&!returns)returns={x:actor.position.x,z:actor.position.z,yaw:actor.rotation.y};
  if((lead||set.wait)&&actor&&!way&&!set.alone){const at=set.wait?spot(set.wait):lead,free=openSpot(api,{x:at.x,z:at.z});actor.position.x=free.x;actor.position.z=free.z;api.world.terrain?.place?.(actor.position);actor.rotation.y=(lead??at).yaw+(api.forwardYaw?.()??0);}
  clear();if(!set.alone)party.stage?.(act);return true;
 }
 // Whoever else happens to stand in the picture steps out of it until the stage comes down.
 const aside=[];
 const sendOut=(other,at)=>{aside.push(other);other.visual.roam?.(null);other.visual.place(at.x,-60,at.z,other.npc.yaw??0);};
 function clear(){for(const other of others()){if([...people.values()].some(one=>one.npc===other)||aside.includes(other)||other.npc.clue||set.stay?.includes(other.npc.id)||way&&other===carriage()?.driver)continue;const at=other.visual.position??other;if(Math.hypot(at.x-set.at.x,at.z-set.at.z)>(set.clear??4.2))continue;sendOut(other,at);}}
 function letBack(){for(const other of aside.splice(0))rehome(other);}
 const letGo=one=>{if(one.npc){one.figure?.end();if(one.mood!=='neutral')one.npc.visual.face?.('neutral');one.npc.visual.veil?.(false);one.npc.visual.blade?.(null,true);rehome(one.npc);}one.body?.record?.living?.face?.('neutral');one.body?.perch?.(false);};
 // Everybody a set names, on stage only when their bodies have come: the two of the party in the form the story has them
 // in now (party.js builds them anew when Elena turns dark), the villagers and Rika as their models settle.
 const bodied=id=>{const who=sets[id]?.people??{};if(sets[id]?.ride&&!carriage()?.ready)return false;for(const role in who)if(ours(role)&&!party.body?.(ROLE[role])?.ready)return false;return true;};
 // What a set stands on (`needs`: an asset of the map) is streamed in by nearness, so whoever is played is taken there first,
 // in the dark. Without it he would lie on air; when a near tier (level 0) exists, wait for it so close-up walls never open blurry.
 const standing=id=>{
  const need=sets[id]?.needs;if(!need)return true;
  const all=(api.world?.villageRenderRecords??[]).filter(record=>record.placement?.asset===need);
  if(!all.length)return true;
  if(!all.some(record=>record.meshes?.length>0))return false;
  const asset=api.world?.villagePrepared?.assets?.get?.(need);
  if(asset&&asset.baseLevel>0&&asset.levels?.some(l=>l.level===0))return false;
  return true;
 };
 async function gathered(id,ms){
  const roles=Object.keys(sets[id]?.people??{});let over=false;const limit=later(ms).then(()=>{over=true;});
  if(!standing(id)){const actor=api.getPlayer?.(),at=sets[id].at,free=openSpot(api,{x:at.x,z:at.z});if(actor){actor.position.x=free.x;actor.position.z=free.z;api.world.terrain?.place?.(actor.position);}while(!standing(id)&&!over&&!disposed)await later(80);}
  if(sets[id]?.play)await Promise.race([readyPlay(id),limit]);
  // The wagon is put on the map while the chapter opens: its models are still to be asked for.
  if(sets[id]?.film&&coming&&filmed(id,coming.cam)&&reel())await Promise.race([film.prepare(),limit]);
  if(sets[id]?.ride){
   // A wagon that never comes (a model that did not load) is told without the picture after a while.
   for(let waits=0;waits<RIDE_WAITS&&!carriage()?.ready&&carriage()?.comes&&!over&&!disposed;waits++)await later(120);if(!carriage()?.ready)return false;
  }
  // Asked again when the build it waited for was given up for a newer one, or failed.
  for(let tries=0;tries<4&&!over&&!disposed;tries++){
   await Promise.race([Promise.allSettled([bodied(id)?null:party.prepare?.(),sets[id]?.ride?carriage()?.settled():null,...roles.map(role=>ours(role)?null:member(ROLE[role])?.visual?.settled)]),limit]);
   if(bodied(id))return true;await later(60);
  }
  return bodied(id);
 }
 // Somebody who was late for the picture steps into it.
 function admit(){for(let i=late.length-1;i>=0;i--){const role=late[i],one=people.has(role)?null:stand(role,set.people[role]);if(!one&&!people.has(role))continue;late.splice(i,1);if(one)dress(one);}}
 // Whoever else had the picture last gives way to this one.
 const turn=()=>{coming=missed=null;return ++turnAt;};
 // missed: what a scene opened with and was waited for in vain. The talk goes on in the plain window and in the light, not in
 // the dark once more at every line; the picture comes with the first line that finds everybody there.
 // The picture changes in the dark: covered, everybody there, the new one, light again. A line that asks for something
 // meanwhile (the reader is quick) has it added, so no set, pose or shot of an earlier line is lost. Resolves with whether it
 // is up, null when something else took its turn.
 async function change(cue,ms){
  coming=joined(coming,cue);home=api.world?.mapId??null;const mine=++turnAt,white=!!cue.white;cover(true,white,white);await later(white?WHITE_MS:FADE_MS+20);
  if(!disposed&&mine===turnAt&&coming.set)await gathered(coming.set,ms);
  if(disposed||mine!==turnAt)return null;
  const now=coming;coming=null;if(now.set)night=false;apply(now,true);await Promise.all([later(140),landed]);if(mine===turnAt)cover(false,white);return active;
 }
 // gone: they are off to another map or the title; nothing of the picture stays behind.
 function end(dark=false,gone=false){
  if(!active)return;if(way)carriage()?.driver?.visual?.look?.(null);const camera=api.world?.camera;active=false;closing=null;cutLock=null;wear(null);
  const lead=party.active==='joachim'?'j':'e',other=people.get(lead==='j'?'e':'j');
  for(const one of people.values())letGo(one);ribbonDone(true);
  if(returns){const actor=api.getPlayer?.(),from=returns;returns=null;if(actor&&!gone){actor.position.x=from.x;actor.position.z=from.z;api.world?.terrain?.place?.(actor.position);actor.rotation.y=from.yaw;}}
  letBack();cutFilm();closePlay();if(way){way=null;carriage()?.end();}
  const hitched=!gone&&set?.tether===true,wasAlone=set?.alone===true;if(!wasAlone)party.stage?.(null,other&&set&&!set.y&&!other.leave?{x:other.x,z:other.z,yaw:other.yaw}:null);people.clear();late.length=0;veiled.clear();close1=null;set=null;setId=null;mark(false);putAway(null);{const horse=api.world?.riding;if(hitched&&horse?.keep)horse.keep();else horse?.unstand?.();}cover(dark||night);
  if(camera&&saved){camera.lowerRadiusLimit=saved.lower;camera.upperRadiusLimit=saved.upper;camera.minZ=saved.minZ;camera.fov=saved.fov;camera.radius=saved.radius;camera.beta=saved.beta;camera.alpha=saved.alpha;}
  saved=null;api.input?.setSuspended?.(false);
 }
 // One cue. cutting: the picture changes under a fade.
 function apply(cue,cutting){
  if(cue.hour!=null||cue.weather)sky(cue);
  // A set that cannot go up leaves the talk in the plain window, not the last picture with the wrong marks.
  if(cue.set&&(cue.set!==setId||!active)&&!begin(cue.set)&&active)end();
  if(active&&cue.season!==undefined)wear(cue.season,{snow:cue.snow??null});
  // Whose hand or arm the other one takes hold of in this very shot holds it out already: hers went after it through the air (filmed 2026-12-25).
  const taken=role=>{const reach=!!cue.cam&&ours(role)&&POSES[cue[role==='e'?'j':'e']?.pose]?.reach;return reach==='arm'||reach==='ribbon'||reach==='palm';};
  if(active)for(const role of ROLES)if(cue[role])give(role,cue[role],cutting||taken(role),!!cue.cam);
  if(active&&way&&cue.halt)way.halt=true;
  if(active&&(cue.cam||cue.set))cut(cue.cam??set.cam??'two');
  if(active&&cue.act)try{play?.act?.(cue.act);}catch(error){broken(error);}
  if(cue.flash){veil.style.transition='none';veil.style.background='#fff';veil.style.opacity='.75';void veil.offsetWidth;veil.style.transition='';veil.style.opacity='';setTimeout(()=>{veil.style.background='';},320);}
 }
 function press(event){
  if(!beat||disposed)return;const code=event?.code;
  // The keys belong to a window that is open over the picture (the bag, the settings).
  if(event?.type==='keydown'&&doc.querySelector('dialog[open]'))return;
  if(event&&event.type==='keydown'){if(event.repeat||!beat.codes.includes(code))return;event.preventDefault();event.stopImmediatePropagation();}
  const now=beat;beat=null;button.hidden=true;now.resolve(true);
 }
 const click=event=>{event.preventDefault();event.stopPropagation();press();};
 doc.addEventListener('keydown',press,true);button.addEventListener('click',click);
 return {
  get active(){return active;},get alone(){return set?.alone===true;},get covered(){return covered;},get cameraFocus(){return active?focus:null;},get set(){return setId;},get waiting(){return !!beat;},/* the season this picture is told in, null: the story's own */get season(){return worn;},/* whose words a line is where two have one name (cue `by`: 'b'): story.js opens his mouth, not the nearest one's */idOf:role=>ROLE[role]??null,
  // Before a told scene opens: its stage goes up behind a short fade. Resolves when the first line may be said.
  // within: how long, in milliseconds, it may be waited for what the set is still in want of (a talk of the village).
  async open(cue,{within=GATHER_MS}={}){
   closing=null;
   // Told in the dark: whatever stood here is taken down behind it, and it stays dark until the next set is up.
   if(cue?.black){const mine=turn();cover(true);night=true;await later(FADE_MS+20);if(mine===turnAt&&!disposed)end(true);return false;}
   // A scene with no set of its own goes on in the picture that is up (the painting over it, then the same two again).
   if(!cue?.set){turn();night=false;cover(false);return active;}
   if(!sets[cue.set]||party.on===false&&sets[cue.set].alone!==true){turn();night=false;if(active)end();else cover(false);return false;}
   if(active&&cue.set===setId&&bodied(setId)){turn();cover(false);apply(cue,false);if(cue.hold){await later(cue.hold*1000);if(!disposed&&active&&setId===cue.set&&cam===cue.cam&&cue.then)cut(cue.then);}return !disposed;}
   // hold: seconds of the picture alone before the first line; then: the shot the line begins in.
   // The prologue opens on its picture (user 2026-12-29 and 2026-12-30: black with voices was taken for a fault): not a word before it stands. Only where it does not come at
   // all are its words said in the dark.
   if(sets[cue.set].film?.includes(cue.cam)&&reel()){
    const mine=turn();cover(true);night=true;const there=await Promise.race([film.prepare(),later(FILM_FIRST_MS)])===true;if(disposed||mine!==turnAt)return false;
    if(!there){end(true);missed=cue;return false;}
   }
   night=false;missed=null;const up=await change(cue,within);if(up===false&&!disposed)missed=cue;if(up&&cue.hold&&!disposed){/* not while the loading picture is still over it */for(let waits=0;waits<200&&hidden()&&!disposed;waits++)await later(100);await later(cue.hold*1000);if(active&&setId===cue.set&&cue.then)cut(cue.then);}return up&&active;
  },
  // Each line as it is shown (dialogue.js onLine).
  line(line,first=false){
   if(line?.who)speaker=line.cue?.by??ROLE_OF[line.who]??null;film?.said?.(line?.who,line?.text);
   let cue=line?.cue;if(!cue){turnTo();return;}
   if(cue.ribbon)party.tie?.(true);
   if(cue.sound)sound(cue.sound);if(cue.silence)sound('silence');
   if(missed){
    if(cue.black||cue.set&&cue.set!==missed.set)missed=null;
    else{cue=joined(missed,cue);if(!bodied(cue.set)){missed=cue;return;}missed=null;}
   }
   if(first)return;
   // Said in the dark, the picture gone; it stays dark until the next one is up.
   if(cue.black){const mine=turn();cover(true);night=true;void later(FADE_MS+20).then(()=>{if(mine===turnAt&&!disposed)end(true);});return;}
   // (out of the dark too when the same picture has not gone yet: a quick reader took it down with the dark's own end, and the rest of the scene stayed black.)
   if(coming||cue.set&&night||cue.fade&&active||active&&cue.season!==undefined&&(LAND[cue.season]?cue.season:null)!==worn||cue.set&&(cue.set!==setId||!active)){
    // The picture comes after its first line (its models were late): it still goes on to the shot the line is said in.
    void change(cue,sets[cue.set]?.film?FILM_MS:GATHER_LINE_MS).then(async up=>{if(!up||!cue.then)return;await later(Math.min(2.4,cue.hold??0)*1000);if(active&&setId===cue.set&&cam===cue.cam)cut(cue.then);});
   }
   else if(active){apply(cue,false);turnTo();}
  },
  // The scene is over. The stage stays a moment: the next step may go on in the same picture.
  // A picture that was still coming does not go up over the play.
  close(wait=.5){missed=null;if(coming){turn();cover(night);}if(active)closing=wait;},
  // The rest of the scene is passed over (scene-skip.js): what its lines leave behind them stays, the hour and the weather, and
  // the dark where the last picture of it is told in the dark.
  pass(lines){
   let last=null;for(const line of lines){const cue=line.cue;if(!cue)continue;if(cue.hour!=null||cue.weather)sky(cue);if(cue.set||cue.black)last=cue;}
   if(last?.black)this.line({cue:{black:1}});
  },
  end,
  // What the prologue is made of, asked for while it is still dark (chapter-stage.js). It waits for nobody.
  prepareFilm(){return reel()?.prepare()??Promise.resolve(false);},
  // hidden: something of the shell lies over the whole page (the cover of a record that is opened, boot.js): the first words of the prologue went by under it.
  // Whether what is written stands before what it is about: a picture still on its way keeps the line that waits by itself (dialogue.js auto).
  get showing(){return !hidden()&&!coming&&(!covered||night);},
  // One key of the player's inside the picture. codes: KeyboardEvent codes; the button does it on a touch screen.
  beat({codes,key:shown,label:text,cue=null}){
   closing=null;turn();cover(false);if(cue)apply(cue,false);key.textContent=shown;key.hidden=!shown;label.textContent=text;button.hidden=false;
   return new Promise(resolve=>{beat={codes,resolve};});
  },
  // She pulls the bell's rope. Resolves as the bell strikes.
  async pull(){toll=0;await later(TOLL.strike*1000);},
  // Still dark between two told scenes (chapter-stage.js lets go of it when the story goes on by itself).
  get night(){return night;},day(slow=false){if(!night)return;night=false;turn();cover(false,slow);},
  // It is over, whatever was up or still coming: light, and the play.
  light(slow=false){night=false;missed=null;turn();if(active)end();cover(false,slow);},
  // Whether that picture could go up as it is, nobody waited for.
  can:id=>!!sets[id]&&(party.on!==false||sets[id].alone===true)&&bodied(id),
  cue:(cue,cutting=false)=>apply(cue,cutting),
  // The sight going, 0..1.
  numb(level){const v=Math.round(level*50)/50;if(v===dimmed)return;dimmed=v;dim.hidden=v<=0;dim.style.opacity=String(v);},
  // Nothing to be seen (his last fight ends in it). Its end leaves a scene alone that is already on its way up.
  black(on){if(!on&&coming)return;turn();cover(on);},
  // Dark while the story steps on to another hour or another company: whatever stood here is taken down behind it.
  // Resolves, once nothing is to be seen, with what lets the light back in (a scene that opens meanwhile keeps it).
  async curtain(){const mine=turn();closing=null;cover(true);await later(FADE_MS+20);if(mine===turnAt&&!disposed)end(true);return ()=>void later(240).then(()=>{if(mine===turnAt&&!disposed)cover(night);});},
  // The same over a picture that stays up, or over the play.
  async through(work){const mine=turn();cover(true);await later(FADE_MS+20);work();await later(160);if(mine===turnAt&&!disposed)cover(night);},
  person:role=>people.get(role)??null,
  // Whether one of the story's people is in the picture (or stepped out of it): they go when it comes down, not before.
  keeps:member=>{if(!active)return false;for(const one of people.values())if(one.npc===member)return true;return aside.includes(member);},
  update(dt){
   if(!active)return;if(api.world?.scene!==scene){this.leave();return;}
   if(api.input&&api.input.suspended!==true)api.input.setSuspended(true);
   if(late.length)admit();
   if(toll>=0){toll+=dt;if(toll>TOLL.over)toll=-1;hang(swung(toll));}
   if(way)travel(dt);if(film?.active&&filmed(setId,cam)){film.update(dt,cam);wagonless();}if(play?.update)try{play.update(dt);}catch(error){broken(error);}
   if(set?.alone){if(play?.draw)try{play.draw(dt);}catch(error){broken(error);}for(const one of people.values())if(one.npc){const p=one.npc.visual.position;if(p){one.x=p.x;one.z=p.z;}if(!one.figure?.head(one.head)){const tall=POSES[one.pose]?.tall??.93;one.head.set(one.x,one.y+one.height*tall,one.z);one.eyes.y=one.height*(tall-.01);}}}
   frame(dt);
   if(closing!==null&&(closing-=dt)<=0){closing=null;const mine=turn();cover(true);void later(FADE_MS+20).then(()=>{if(mine===turnAt&&!disposed)end();});}
  },
  // Whether a picture is on its way up on this map: a scene may open in the very first frame there (wait 0), before the
  // chapter stage has seen the new map.
  opens:map=>!!coming&&home===map,
  // A map trip, the title: everything as it was, at once.
  leave(){cutFilm();this.numb(0);if(beat){const now=beat;beat=null;button.hidden=true;now.resolve(false);}turn();end(false,true);people.clear();cover(night);},
  dispose(){if(disposed)return;night=false;this.leave();disposed=true;waits.made?.close?.();waits.id=waits.job=waits.made=null;film?.dispose();film=null;doc.removeEventListener('keydown',press,true);veil.remove();button.remove();dim.remove();},
  inspect:()=>({active,set:setId,cam,film:film?.active?film.inspect():null,veiled:[...veiled],people:[...people.values()].map(one=>({role:one.role,pose:one.pose,look:one.look,x:+one.x.toFixed(2),y:+(one.y+one.raise).toFixed(2),z:+one.z.toFixed(2)})),beat:!!beat,late:[...late],lens:{eye:{x:eye.x,y:eye.y,z:eye.z},aim:{x:aim.x,y:aim.y,z:aim.z},free:!!way||STILL.has(cam),faces:active?faces.filter(one=>!veiled.has(one.role)).map(one=>({role:one.role,face:one.face,head:{x:one.head.x,y:one.head.y,z:one.head.z}})):[]}}),
 };
}
