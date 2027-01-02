// Trees, bushes and what grows by them, put on a running map and taken off again. The map's own old trees stay where they are (they are what stops a walker, what gives way to the eye and what the
// game's lists count); they are only not drawn. Everything new is drawn in five calls at the most (trees-draw.js).
// Lifetime: made for one visit of one map; dispose() gives the old trees back and frees everything but the stock, which waits for the next map (trees-keep.js).
import {createPace} from './trees-library.js';
import {TreeField} from './trees-draw.js';
import {takeStock} from './trees-keep.js';
import {OLD,acrossTheBorder,makeRoom,planting,spotsOf,undergrowing} from './trees-place.js';
import {createTreeView} from './trees-view.js';
import {createFalls} from './trees-fall.js';
import {createMotes} from './trees-motes.js';
import {cherryPlaces} from '../cherry-layout.js';
import {VILLAGE_BLOSSOMS} from '../village-blossoms.js';
import {landIsNew} from './sky-old.js';

// The meshes of the present blossom road (cherry-trees.js), by the names it gives them.
const CHERRY=/^(cherry-near|cherry-far|v04-cherry-)/,COVER='v03-ambush-bush-';
export function createTrees(ctx){
 const {scene,light,map}=ctx,hidden=new Set(),veiled=new Map();let field=null,view=null,falls=null,felled=0,rows=[],places=[],known=-1,clock=0,disposed=false,library=null,cherries=null;
 const state={ready:false,trees:0};let worn=true,prepared=false;   // worn: the new trees are to be seen, not the old ones
 // Which of the map's things are ours, and where their feet are.
 function survey(){
  const records=map?.villageRenderRecords??[],out=[],foot=(x,z,other=0)=>{const h=map.terrain?.heightAt?.(x,z);return Number.isFinite(h)?h:other;};
  for(const record of records){const p=record.placement;if(!p||!OLD[p.asset])continue;out.push({id:p.id,asset:p.asset,x:p.x,z:p.z,scale:p.scale??1,yaw:p.yaw??0,collider:p.foot??p.colliderRadius,villagePlainsOutskirts:p.villagePlainsOutskirts===true,villageBoundary:p.villageBoundary===true,sourcePlacementId:p.sourcePlacementId,n:p.n,y:(p.elevation??foot(p.x,p.z,record.root?.position?.y))-.03,record,beyond:p.villagePlainsOutskirts===true});}
  // the blossom road stands beside the map's lists (cherry-layout.js: they are what stops a walker), and in the village its first trees are seen beyond the north gate
  if(map?.mapId==='great-plains')for(const p of cherryPlaces(map.placements??[]))out.push({id:p.id,asset:'cherry',x:p.x,z:p.z,scale:p.scale,yaw:p.yaw,y:foot(p.x,p.z)-.05});
  if(map?.mapId==='village')for(const p of VILLAGE_BLOSSOMS)out.push({id:p.id,asset:'cherry',x:p.x,z:p.z,scale:p.scale,yaw:p.yaw,y:p.y-.05,beyond:true});
  acrossTheBorder(out,map?.mapId);
  // What the author has placed by hand stands in a list of its own; the map's own thing of the same name is struck out there (trees-view.js leaves it away). It comes a moment after the map and stands last here:
  // so nothing that is seen already gets another shape.
  for(const record of map?.authoredPlacementRecords??[]){
   const p=record.placement,asset=record.instance?.assetId,at=record.root?.position;if(!p||!at||!OLD[asset]||record.authoredSuppressed)continue;
   const [ax,ay,az]=record.instance.transform?.aspect??[1,1,1],q=record.root.rotationQuaternion,yaw=q?Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)):0;
   out.push({id:p.id,asset,x:at.x,z:at.z,scale:(p.scale??1)*ay,broad:(ax+az)*.5/ay,yaw,y:at.y-.03,record,byHand:true});}
  // The wolf's cover by the wagon of the first road (story-wagon-cover.js): three copies of the map's bushes that stand in no list.
  if(cover0()){
   const like=records.find(r=>r.placement?.asset==='bush'&&r.root),unit=(like?.root.scaling.x||1)/(like?.placement.scale||1);
   for(let i=0;i<9;i++){const root=scene.getTransformNodeByName(COVER+i);if(!root)break;const at=root.position;out.push({id:root.name,asset:'bush',x:at.x,z:at.z,scale:root.scaling.x/unit,yaw:root.rotation.y,y:at.y+.02,record:{root,meshes:root.getChildMeshes()}});}
  }
  return out;
 }
 // (looked for by its name twice a second for as long as there is none, on that one map only)
 let coverRoot=null;const cover0=()=>{if(coverRoot?.isDisposed())coverRoot=null;if(!coverRoot&&map?.mapId==='great-plains')coverRoot=scene.getTransformNodeByName?.(COVER+0)??null;return coverRoot;};
 // Metres free around a trunk before the next house, wall or well: the crown does not grow into it (trees-place.js).
 const room=list=>makeRoom(list,map?.villageRenderRecords??[]);
 // Records whose model has not come yet: it is hidden in the very frame in which it does.
 let waiting=[];const cover=record=>{for(let i=0;i<record.meshes.length;i++){const mesh=record.meshes[i];if(mesh.isVisible){mesh.isVisible=false;hidden.add(mesh);}}};
 function watch(){let n=0;for(let i=0;i<waiting.length;i++){const record=waiting[i];if(record.meshes.length)cover(record);else waiting[n++]=record;}waiting.length=n;}
 function hide(){
  // (every place of ours, also one on which nothing new was planted)
  waiting=[];for(const {record} of places){if(!record)continue;cover(record);if(!record.meshes.length&&!record.noMesh)waiting.push(record);}
  // (its petals are the motes' matter: trees-motes.js)
  if(cherries)for(const mesh of cherries)if(!mesh.isDisposed()&&!veiled.has(mesh)&&!/^v04-cherry-(petals|fallen)/.test(mesh.name)){veiled.set(mesh,[mesh.layerMask,mesh.isVisible]);mesh.layerMask=0;if(mesh.name==='v04-cherry-shade')mesh.isVisible=false;}
 }
 function bare(){
  for(const mesh of hidden)if(!mesh.isDisposed?.())mesh.isVisible=true;hidden.clear();
  for(const [mesh,[mask,seen]] of veiled)if(!mesh.isDisposed?.()){mesh.layerMask=mask;if(mesh.name==='v04-cherry-shade')mesh.isVisible=seen;}veiled.clear();
 }
 // The old cherry road comes some seconds after the map (story.js), and goes with the chapter's cast. Where the new land is worn from the start there is none (sky-old.js).
 const none=landIsNew(map);
 function look(){
  if(none)return;
  const list=scene.meshes.filter(m=>CHERRY.test(m.name));cherries=list.length?list:null;
 }
 // Plants everything anew, a few milliseconds a frame; what stood stays until the new list is whole.
 const pace=createPace();let busy=false;
 const grown=async steps=>{for(;;){const r=steps.next();if(r.done)return r.value;await pace();}};
 async function settle(){
  if(busy)return;busy=true;
  try{
   look();known=count();const list=survey();room(list);await pace();list.push(...await grown(undergrowing(list,map,ctx.sun.toward)));const next=await grown(planting(list,library,map?.mapId));if(disposed)return;
   falls.reset();felled=0;places=list;rows=next;field.setTrees(rows);const spots=spotsOf(rows.filter(t=>!places[t.place].soft),places,library),before=rows.filter(t=>t.kind!=='fern'&&t.kind!=='log');state.spots=spots;
   // whatever has leaves above a man's knee can stand before the lens, saplings too
   view.set(rows,places,before);ctx.veil?.trees?.(spotsOf(before,places,library),before.length);state.trees=rows.length;await pace();if(disposed)return;
   field.update(ctx.focus);if(!prepared){await field.prepare();if(disposed)return;prepared=true;}
   if(worn){field.visible=true;hide();view.rest(true);}state.ready=rows.length>0;ctx.shade?.trees?.(spots,spots.length/8);
  }finally{busy=false;}
 }
 // What is to stand: how many things the map has, and which trees the author has placed by hand (they come a moment after the map; what else changes in that list is no matter of the trees).
 let revision=NaN,byHand=0;const count=()=>{
  const now=map?.placementRevision??0;if(now!==revision){revision=now;byHand=0;for(const record of map?.authoredPlacementRecords??[]){const at=record.root?.position;if(at&&OLD[record.instance?.assetId]&&!record.authoredSuppressed)byHand+=1+at.x*.137+at.z*.0713+(record.placement?.scale??1)*.311;}}
  const bush=cover0();return (map?.villageRenderRecords?.length??0)*2+byHand+(bush?.7+bush.position.x*.0137+bush.position.z*.00713:0);};
 // The cherries are in bloom in spring; that is also the season of the first chapter (story.js landSeason).
 const bloom=()=>ctx.season==='spring';
 const done=(async()=>{
  const from=performance.now(),stock=await takeStock(ctx,pace);if(disposed||scene.isDisposed||!stock)return;const had=performance.now();library=stock.library;pace.fresh();
  field=new TreeField({scene,light,stock,season:()=>ctx.season??'summer',bloom});await pace();if(disposed)return;falls=createFalls({scene});view=createTreeView({map,veil:()=>ctx.veil,falls});await settle();
  // milliseconds: until the stock was there, until the trees stood, and how much of it was work of this thread
  state.ms={stock:Math.round(had-from),planted:Math.round(performance.now()-had),...pace.inspect()};
 })().catch(error=>{if(!disposed)console.warn('[MoonForest look] trees',error);});
 const part={
  ready:done,state,bloom,get field(){return field;},get rows(){return rows;},get places(){return places;},get spots(){return state.spots;},
  // Nothing of it is under way: while lens and people stand where they stood it need not be asked in every picture (index.js).
  get calm(){return !!field?.shown&&!!view&&!busy&&!waiting.length&&field.turned>=1&&view.calm&&!falls.turning;},
  /** The land as it was and back again: nothing is freed, nothing fetched. */
  show(on){if(on===worn)return;worn=on;if(!prepared||disposed)return;if(on){hide();view.rest(true);field.visible=true;}else{falls.reset();if(felled){felled=0;field.setTrees(rows);}bare();view.rest(false);field.visible=false;}},
  /** One tree gives way as a whole: share 0..1 of it stays (1: it comes back). tree: its name in the map's list. The eye's own rule is ctx.veil. */
  fadeTree(tree,share){return view?.fade(tree,share)??false;},
  // The season is read every frame (trees-draw.js turns the crowns over); `at` snaps immediately (settings / initial reveal).
  season(_name,at=false){if(at&&field)field.snapSeason?.();},
  update(dt){
   if(!field?.shown||!view)return;watch();field.update(ctx.focus,dt);if(view.update(dt,ctx.focus())){const ghosts=falls.ghosts;if(ghosts.length||felled||falls.turning){felled=ghosts.length;field.fell(falls.numbers);if(field.trees.length!==rows.length+felled)field.setTrees(felled?[...rows,...ghosts]:rows);}field.touch();}
   // the game goes on bringing its models: whatever has come since is hidden too
   if((clock-=dt)<=0){clock=.5;look();if(count()!==known)settle().catch(error=>console.warn('[MoonForest look] trees',error));else hide();}
  },
  cost:()=>field?{draws:4,...field.sent,bytes:field.bytes,ms:state.ms}:{draws:0},
  dispose(){if(disposed)return;disposed=true;falls?.dispose();falls=null;view?.dispose();view=null;bare();field?.dispose();field=null;rows=[];places=[];waiting=[];cherries=null;if(ctx.lookTrees===part)ctx.lookTrees=null;ctx.shade?.trees?.(null,0);ctx.veil?.trees?.(null,0);},
 };
 ctx.lookTrees=part;return part;
}

/** The motes know the trees they fall from: the part that was made just before this one. */
export function createAir(ctx){return createMotes(ctx,{trees:()=>ctx.lookTrees});}
