// What stands on a map, as it really stands there (new look of the land, L1, 2026-12-30): the map's own list, without what a duel leaves out, with what the author has moved, added or taken away by hand in his
// editor (authored-placement-runtime.js: map.placementOverlay; on the plains 5 rocks, 6 trees, 3 fences and the wagon, in the village 4 trees, a fence, a bush). The site map, the stones and the tests ask here.
// No engine, nothing kept: new rows for the moved ones, the others are the map's own.
import {CHERRY,cherryPlaces} from '../cherry-layout.js';
import {filterDuelArenaPlacements} from '../duel-mode.js';

const KIND=[[/^tree|^forest-0[12]/,'tree'],[/^rock/,'rock'],[/fence/,'fence'],[/^bush|bramble/,'shrub'],[/^garden|fungi/,'garden'],[/^grass/,'ground-detail']];
/** one row of the editor's document as a placement; base: the map's own row it stands for, if any */
function byHand(row,base){
 const {position:[x,y,z],rotation,scale,aspect}=row.transform,wide=aspect?.[0]??1;
 return {...base,id:row.instanceId,asset:row.assetId,kind:base?.kind??KIND.find(([name])=>name.test(row.assetId))?.[1]??'prop',x,z,yaw:2*Math.atan2(rotation[1],rotation[3]),scale,
  // it stands exactly where he set it down, not where the map's rule would sink it
  footY:y+(row.attachment?.offset??0),elevation:undefined,topElevation:undefined,yOffset:undefined,length:row.assetId==='rail-fence'?3.78*scale*wide:undefined,byHand:true};
}
export function standsOf(map){
 let list=map.placements??[];if(map.duelArena)list=filterDuelArenaPlacements(list,map.duelArena);
 const own=map.duelArena?null:map.placementOverlay;
 if(own?.instances?.length||own?.removedBaseIds?.length){
  const gone=new Set(own.removedBaseIds??[]),by=new Map();for(const row of own.instances??[]){if(row.sourceInstanceId)gone.add(row.sourceInstanceId);by.set(row.sourceInstanceId??row.instanceId,row);}
  const base=new Map();for(const p of list)if(by.has(p.id))base.set(p.id,p);
  list=list.filter(p=>!gone.has(p.id));for(const [id,row] of by)list.push(byHand(row,base.get(id)));
 }
 if(map.mapId!=='great-plains')return list;
 const all=list.slice();for(const p of cherryPlaces(map.placements??[]))all.push({...p,asset:'v04-cherry',kind:'tree',colliderOffset:[0,0],trunk:CHERRY.trunk});return all;
}
