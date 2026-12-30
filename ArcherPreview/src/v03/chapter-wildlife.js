import {CHAPTER_ONE_HP} from './monster-hp.js';
import {CAVE_NEW} from './cave-new/switch.js';
import {CAMPS} from './cave-new/places.js';
// Chapter-one camps use the existing forest paths and cave clearings.
// Keep the arrival, the cave mouth and Elena's arena free for story staging.
const inCave = (id, x, z, members) => CAVE_NEW ? camp(id, CAMPS[id][0], CAMPS[id][1], members, CAMPS[id][2]) : camp(id, x, z, members);
// yaw: which way it looks at home; sleeps: it lies there asleep and gets up when somebody comes near (monster-territory.js)
const camp = (id, x, z, members, {yaw=null, stroll=2.1, sleeps=false, near=7.2, home=1}={}) => members.map(([kind, dx, dz], i) =>
  Object.freeze({id:id+'-'+i,kind,x:x+dx,z:z+dz,yaw:yaw??Math.atan2(-dx,-dz),
    home:Object.freeze({x,z,radius:13,combatRadius:near,wanderRadius:stroll,returnRadius:home,reengageRadius:10,...(sleeps?{sleeps:true}:{})})}));
export const CHAPTER_CAMPS = Object.freeze({
  'monster-forest': Object.freeze([
    ...camp('trail-scouts',3,27,[['goblin-warrior',-1,0],['goblin-archer',1.7,1]]),
    ...camp('camp-west',0,1,[['goblin-warrior',-2,-.3],['goblin-warrior',.7,.3],['goblin-archer',2,2.7]]),
    ...camp('camp-east',28,12,[['goblin-warrior',1,-1],['goblin-archer',-1.8,.6]]),
    ...camp('grove',-20,-27,[['goblin-shaman',0,0],['goblin-warrior',-1.5,1.5]]),
    // 2026-11-27 (1127-chapter): was 26,-32, 6 m from the cave arrival (28,-38) and 2-3 m off every
    // route to the cave portal (28,-41): each pass fought it again and the fight shut the portal.
    // The clearing west of the cave mouth is 14.6 m or more off those routes (navigation paths, place checks).
    ...camp('inner-guard',8,-33,[['hobgoblin-boss',-1,0],['goblin-shaman',2,1.7]]),
  ]),
  'witch-cave': Object.freeze([
    ...inCave('drowned-road',-15,34,[['zombie',0,0]]),
    ...inCave('black-bear',17,26,[['corrupted-bear',0,0]]),
    ...inCave('ghoul-patrol',31,10,[['ghoul-warrior',0,0]]),
    ...inCave('bridge-sentry',-11,-11,[['zombie',0,0]]),
    ...inCave('black-wolf',-29,18,[['corrupted-wolf',0,0]]),
  ]),
});
// Longer than a boss preparation's own timeout (45 s, boss-preparation.js).
const STUCK_SECONDS=60;
const goblins=new Set(['goblin-warrior','goblin-archer','goblin-shaman','hobgoblin-boss']);
export function chapterQuestFamily(kind){return goblins.has(kind)?'goblin':kind;}

// The caller owns one visit. Admissions run serially, proximity checks at 4 Hz;
// movement, animation and hits are handled once by the normal battle update.
export function createChapterWildlife({world,battle,getPlayer,makeEnemies,makeBeasts,onDefeat,onError=console.warn}) {
  let resting=false, disposed=false, pending=null, age=0, next=0, lastError=null, failures=0, told=0;
  const map=world.mapId, rows=CHAPTER_CAMPS[map]??[], live=new Map(), defeated=new Set(), retry=new Map(), missed=new Map();
  const current=()=>!disposed && world.mapId===map && !world.scene.isDisposed;
  function defeatedAt(event){
    if(!current()||defeated.has(event.id))return;
    defeated.add(event.id);
    onDefeat({...event,family:chapterQuestFamily(event.kind)});
  }
  let enemies, beasts;
  // Chapter 1's goblins are lighter (monster-hp.js); while chapter 2 is told the same camps keep the health they had.
  function soften(foe,kind){
    const share=world.v03?.laterChapter===true?1:CHAPTER_ONE_HP[kind]??1,brain=foe?.brain;
    if(share!==1&&brain?.maxHp>0)brain.hp=brain.maxHp=Math.round(brain.maxHp*share);
  }
  // The 4 Hz sweep of the live foes: Map.forEach visits, and skips deleted, entries as for...of does.
  let sweepFrom=null;
  function sweepFoe(handle,id){
    const actor=handle.encounter;
    if(actor.corpseGone||(!actor.active&&defeated.has(id))||
      (!defeated.has(id)&&actor.actor&&Math.hypot(actor.actor.position.x-sweepFrom.x,actor.actor.position.z-sweepFrom.z)>39)){
      live.delete(id);handle.dispose();
    }
  }
  return {
    // A run through the depths (cave-depths.js) has its own foes in every room: those who live here come in no more while it is on, and one who
    // stands out of reach goes (a bear and a ghoul of theirs made two rooms half as long again, played 2026-12-25).
    rest(on){
      if(resting===!!on)return;resting=!!on;const at=resting&&getPlayer()?.position;if(!at)return;
      live.forEach((handle,id)=>{const actor=handle.encounter,p=actor.actor?.position;if(!defeated.has(id)&&actor.engaged!==true&&p&&Math.hypot(p.x-at.x,p.z-at.z)>12){live.delete(id);handle.dispose();}});
    },
    // One of those who live here for a told picture (party/plays/act4a-*.js): made as they are made, from the same model, hidden and never in the fight. {encounter, dispose}; the caller's own.
    async figure(kind,{isCurrent=()=>true}={}){
      const beast=kind.startsWith('corrupted-'),valid=()=>current()&&isCurrent();if(!valid()||beast&&!makeBeasts)return null;
      return beast?(beasts??=makeBeasts({world,battle,onDefeat:defeatedAt})).create({kind,isCurrent:valid},{warmOnly:true}):(enemies??=makeEnemies({world,battle,onDefeat:defeatedAt})).create({kind,id:'told-'+kind+'-'+(++told),x:0,z:0,isCurrent:valid,warmOnly:true});
    },
    // Behind the loading cover (chapter-resident-visits.js; the arrival cover waits
    // for it, up to its 4 s cap): every camp kind of the visit, cave beasts included,
    // loads and compiles once before play instead of at the first approach. Nearest
    // camp first, so a cap reached early still leaves the camps met first ready.
    async prepare(){
      if(!current())return [];
      const at=getPlayer()?.position,near=new Map();
      for(const row of rows){const d=at?(row.x-at.x)**2+(row.z-at.z)**2:0;if(!near.has(row.kind)||d<near.get(row.kind))near.set(row.kind,d);}
      const kinds=[...near.keys()].sort((a,b)=>near.get(a)-near.get(b)),done=[];
      for(const kind of kinds){
        if(!current())break;
        const beast=kind.startsWith('corrupted-');if(beast&&!makeBeasts)continue;
        const factory=beast?(beasts??=makeBeasts({world,battle,onDefeat:defeatedAt})):(enemies??=makeEnemies({world,battle,onDefeat:defeatedAt}));
        if(factory.warm)done.push(...await factory.warm([kind],{isCurrent:current}));
      }
      return done;
    },
    async summonWitchDead(center,radius,ownerCurrent,adopt){
      if(map!=='witch-cave'||!current()||!ownerCurrent())return;
      const factory=enemies??=makeEnemies({world,battle,onDefeat:defeatedAt});
      const valid=()=>current()&&ownerCurrent(),player=getPlayer();
      if(!player)return;
      for(let side=0;side<2&&valid();side++){
        // Search each half of the announced circle on the actual cave navigation.
        for(let i=0;i<6;i++){
          const a=(side+i/6)*Math.PI,point={x:center.x+Math.cos(a)*radius*.68,z:center.z+Math.sin(a)*radius*.68};
          if(world.navigation&&(!world.navigation.free(point,.42)||world.navigation.segmentClear?.(center,point,.16)===false))continue;
          if(Math.hypot(point.x-player.position.x,point.z-player.position.z)<.85)continue;
          const handle=await factory.create({...point,kind:'zombie',player,emerge:true,
            home:{...center,radius:15,combatRadius:12},isCurrent:valid,onKill:()=>{}});
          if(valid())adopt(handle);else handle.dispose();
          break;
        }
      }
    },
    update(dt){
      if(!current()||world.elenaDomainActive)return;
      age+=dt;if(age<next)return;next=age+.25;
      const player=getPlayer();if(!player)return;
      const pos=player.position;
      sweepFrom=pos;live.forEach(sweepFoe);sweepFrom=null;
      // A create that never settles would hold every later camp back for the whole visit
      // (2026-11-27 forest report: no foes for 95 s). Past the preparation timeout it is dropped.
      if(pending&&age-pending.startedAt>STUCK_SECONDS){
        const id=pending.id;
        pending.cancelled=true;pending=null;lastError='stuck '+id;failures++;missed.set(id,(missed.get(id)??0)+1);
        retry.set(id,age+15);onError('[MoonForest] '+id,new Error('chapter foe creation did not settle'));
      }
      if(resting||pending||live.size>=6)return;
      let chosen=null,closest=25*25;
      for(const row of rows){
        if(live.has(row.id)||defeated.has(row.id)||age<(retry.get(row.id)??0))continue;
        const dist=(row.x-pos.x)**2+(row.z-pos.z)**2;
        if(dist>=3*3&&dist<closest){chosen=row;closest=dist;}
      }
      if(!chosen)return;
      const beast=chosen.kind.startsWith('corrupted-');
      const factory=beast?(beasts??=makeBeasts({world,battle,onDefeat:defeatedAt})):(enemies??=makeEnemies({world,battle,onDefeat:defeatedAt}));
      const request={id:chosen.id,startedAt:age,cancelled:false};
      pending=request;
      const ours=()=>current()&&!request.cancelled&&!resting;
      return Promise.resolve().then(()=>ours()?factory.create({...chosen,player,isCurrent:ours}):null)
        .then(handle=>{if(!handle)return;if(!ours()||live.has(chosen.id)){handle.dispose();return;}live.set(chosen.id,handle);soften(handle.encounter,chosen.kind);handle.encounter.questFamily=chapterQuestFamily(chosen.kind);})
        .catch(error=>{if(ours()){failures++;missed.set(chosen.id,(missed.get(chosen.id)??0)+1);lastError=chosen.id+': '+String(error?.message??error).slice(0,120);retry.set(chosen.id,age+15);onError('[MoonForest] '+chosen.id,error);}})
        .finally(()=>{if(pending===request)pending=null;});
    },
    // Has everybody of these camps fallen in this visit? (cave-new/doors.js: what bars the way on.) A foe that could not be made three times is not waited for.
    quiet(ids){return rows.length>0&&rows.every(row=>!ids.some(id=>row.id.startsWith(id+'-'))||defeated.has(row.id)||(missed.get(row.id)??0)>=3);},
    // Diagnostics (frame recording, 0.3): small and read once a second.
    inspect(){return {live:live.size,pending:!!pending,pendingSeconds:pending?Math.round(age-pending.startedAt):0,defeated:defeated.size,failures,lastError};},
    dispose(){if(disposed)return;disposed=true;for(const handle of live.values())handle.dispose();live.clear();enemies?.dispose();beasts?.dispose();}
  };
}
