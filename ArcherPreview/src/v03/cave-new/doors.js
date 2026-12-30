// What shuts a way in the new cave beside the bars of the back stair (cave-gate.js) and the cracked wall (destruction-world.js):
//  dawn   the fall of rock before the gap one leaves by at dawn: it comes down in the moment Vivian breaks the suppressor
//  mine, lip, drain   mana stones that have grown across the ways on from their hall and from the laboratory: they crumble once what lives there has fallen, and stay
//         gone for this record (places.js CHOICES.roomsLock; the author, 30 Dec 2026: the first time only). Nobody is ever shut in: whoever stands behind them opens them.
// Bodies ask one layer of the cave's navigation, the lens asks walls.js, what is seen belongs to the cave (view.js shut). Nothing here when the page has the old cave.
import {CAVE_NEW} from './switch.js';
import {BARS,PLUG,DOORS} from './plan.js';
import {CHOICES} from './places.js';
import {fields,at} from './fields.js';
import {setShut} from './walls.js';
import {dawnIs} from './way-out.js';
import {syncCaveNavLayer,releaseCaveNavLayer} from '../cave-nav-layers.js';
import {createGateDust} from '../gate-dust.js';

const LAYER='v04-cave-new-doors',KEY='v04-cave-doors-v1',FALL=2.6,CRUMBLE=1.15,F=Object.freeze;
const box=(id,x,z,yaw,halfWidth,halfDepth,height)=>F({id:LAYER+'-'+id,shape:'box',x,z,yaw,halfWidth,halfDepth,radius:Math.hypot(halfWidth,halfDepth),height,source:LAYER});
const dawnDoor=DOORS.find(door=>door.id==='dawn'),stoneX=PLUG.map(s=>[s[0]-s[3],s[0]+s[3]]),west=Math.min(...stoneX.map(s=>s[0]))+.35,east=Math.max(...stoneX.map(s=>s[1]))-.35;
/** What a body meets while each is shut. */
export const SHUT_BODIES=F({
 dawn:box('dawn',(west+east)/2,(dawnDoor.a[1]+dawnDoor.b[1])/2,Math.PI/2,Math.abs(dawnDoor.a[1]-dawnDoor.b[1])/2+.6,(east-west)/2,9),
 ...Object.fromEntries(BARS.map(bar=>[bar.id,box(bar.id,bar.x,bar.z,bar.yaw,bar.half,.95,bar.high)])),
});
const IDS=F(Object.keys(SHUT_BODIES)),ALL=F(Object.values(SHUT_BODIES).map(b=>b.id));
/** Metres past the bar on the side one goes on to (negative before it), and how far beside its middle. */
export const pastBar=(bar,p)=>(p.x-bar.x)*bar.out[0]+(p.z-bar.z)*bar.out[1];
const besideBar=(bar,p)=>Math.abs((p.x-bar.x)*Math.cos(bar.yaw)-(p.z-bar.z)*Math.sin(bar.yaw));
let stones=null;
/** Is a lens at this place in what is shut? */
export function insideShut(id,x,y,z,padding=.3){
 if(id==='dawn'){
  if(x<43||x>51||z<-49.5||z>-36.5)return false;stones??=PLUG.map(([sx,sz,up,a,b,c])=>({x:sx,y:at(fields().height,sx,sz)+up,z:sz,a,b,c}));
  for(const s of stones){const dx=(x-s.x)/(s.a+padding),dy=(y-s.y)/(s.b+padding),dz=(z-s.z)/(s.c+padding);if(dx*dx+dy*dy+dz*dz<1.1)return true;}return false;
 }
 const bar=BARS.find(one=>one.id===id),dx=x-bar.x,dz=z-bar.z,C=Math.cos(bar.yaw),S=Math.sin(bar.yaw);
 return Math.abs(dx*C-dz*S)<bar.half+padding&&Math.abs(dx*S+dz*C)<.95+padding&&y<at(fields().height,bar.x,bar.z)+bar.high+padding;
}
const NOTHING=F({bind(){},update(){},release(){},dispose(){},isShut:()=>false,inspect:()=>null});
export function createCaveDoors({api,hud,t,storage=()=>null}){
 if(!CAVE_NEW)return NOTHING;
 let key=KEY,gone=new Set(),visit=null,clock=0,toldAt=-Infinity;// gone: bars that have crumbled in this record
 const world=()=>api.world;
 const load=()=>{gone=new Set();try{for(const id of JSON.parse(storage()?.getItem(key)??'[]'))if(BARS.some(bar=>bar.id===id))gone.add(id);}catch{/* all stand */}};
 const save=()=>{if(CHOICES.roomsLock!=='first')return;try{storage()?.setItem(key,JSON.stringify([...gone]));}catch{/* open for this visit */}};
 const show=(id,k)=>world()?.caveAtmosphere?.shut?.set(id,k);
 function collide(){
  const open=IDS.filter(id=>visit.open.has(id)),mark=open.join();if(visit.mark===mark&&visit.nav===world().navigation)return;visit.mark=mark;
  for(const id of IDS)setShut(id,visit.open.has(id)?null:(x,y,z,padding)=>insideShut(id,x,y,z,padding));
  try{syncCaveNavLayer(world(),LAYER,{key:mark,obstacles:IDS.filter(id=>!visit.open.has(id)).map(id=>SHUT_BODIES[id]),removedIds:ALL});}catch(error){console.warn('[MoonForest 0.4] cave doors',error);}
  visit.nav=world().navigation;
 }
 // quiet: it was gone before anybody came (a record opened again): no fall, no dust.
 function opens(id,quiet=false){
  if(visit.open.has(id))return;visit.open.add(id);
  if(quiet){show(id,1);return;}
  visit.moving.set(id,0);const b=SHUT_BODIES[id];api.playSound?.(id==='dawn'?'boss_slam':'v04_emblem_shatter',{position:{x:b.x,y:at(fields().height,b.x,b.z),z:b.z},volume:id==='dawn'?1:.9,rate:id==='dawn'?.55:.8});
  try{const y=at(fields().height,b.x,b.z);(visit.dust[id]??=createGateDust(world().scene,{x:b.x,y,z:b.z,half:b.halfWidth,yaw:b.yaw,name:'v04-cave-dust-'+id})).raise(id==='dawn'?.62:.4);}catch{/* it falls without dust */}
  if(id!=='dawn')hud.guide?.(t('caveNew.opened'),{seconds:3});
 }
 function crumble(id){gone.add(id);save();opens(id);}
 function release(){
  const v=visit;visit=null;dawnIs(false);for(const id of IDS)setShut(id,null);if(!v)return;releaseCaveNavLayer(world(),LAYER);for(const d of Object.values(v.dust))d.dispose();
 }
 return {
  bind(recordKey,fresh=false){key=recordKey?recordKey+':cave-doors':KEY;if(fresh){gone=new Set();try{storage()?.removeItem(key);}catch{/* optional */}}else load();release();},
  /** mapId; player: her position or null; cleared: the search for the saint is over (M08); broken: the suppressor has been broken; free: she may be told something. */
  update(dt,{mapId,player,cleared=false,broken=false,free=true}){
   const w=world();if(mapId!=='witch-cave'||!w?.scene||!w.terrain){if(visit)release();return;}
   if(visit&&visit.ground!==w.ground)release();
   const first=!visit;visit??={ground:w.ground,open:new Set(),moving:new Map(),dust:{},mark:null,nav:null,seen:null};clock+=Math.max(0,dt||0);
   if(broken&&CHOICES.endsAtDawn)opens('dawn',first);dawnIs(visit.open.has('dawn'),player);
   for(const bar of BARS){
    if(visit.open.has(bar.id))continue;
    if(cleared||CHOICES.roomsLock==='never'||CHOICES.roomsLock==='first'&&gone.has(bar.id)){opens(bar.id,true);continue;}
    if(!player)continue;const past=pastBar(bar,player),beside=besideBar(bar,player);
    if(past>.5&&past<9&&beside<bar.half){crumble(bar.id);continue;}
    if(w.chapterResidents?.quiet?.(bar.camps)===true){crumble(bar.id);continue;}
    if(free&&past<=0&&past>-3&&beside<bar.half&&clock-toldAt>=12){toldAt=clock;hud.guide?.(t('caveNew.barred'),{seconds:4});}
   }
   for(const [id,age] of visit.moving){const next=age+Math.max(0,dt||0),k=Math.min(1,next/(id==='dawn'?FALL:CRUMBLE));show(id,k);if(k>=1)visit.moving.delete(id);else visit.moving.set(id,next);}
   for(const id in visit.dust)visit.dust[id].update(dt);
   // The cave's own meshes come a moment after the map: what is shut or open is said again when they are there.
   const seen=w.caveAtmosphere?.shut??null;if(seen!==visit.seen){visit.seen=seen;for(const id of IDS)if(!visit.moving.has(id))show(id,visit.open.has(id)?1:0);}
   collide();
  },
  isShut:id=>!!visit&&!visit.open.has(id),
  inspect:()=>visit?{open:[...visit.open],moving:[...visit.moving.keys()]}:null,
  release,dispose:release,
 };
}
