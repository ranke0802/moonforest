// Story scenery hung on the map for one visit (2026-12-02): the Moonlit Rest sign on the inn.
// Built with the map's cast (story.js buildCast) behind the arrival cover, disposed with it (clearCast).
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {loadPropModel} from './prop-models.js';

// The inn guest wing (settlement-scenery.js: house-02-tall-home at -8.65, 11.45, yaw 90°, scale 1.05)
// faces east. Its front wall is at local z 1.72 (wall vertices 1.2-2.8 m up, measured from the
// shipped model), so x = -8.65 + 1.72 * 1.05 = -6.844. The sign's wall plate is its own -x end
// (x -0.27 in the model); its arm reaches east and the board reads along the lane (north-south).
// It hangs by the south corner (local x 1.45 → z 9.93), 1.95-2.75 m above the house's ground.
export const SCENERY_ITEMS=Object.freeze([
 Object.freeze({id:'inn-sign',model:'inn-sign',map:'village',x:-6.844+.264,z:9.93,yaw:0,lift:2.35,groundAt:Object.freeze([-8.65,11.45])}),
 // The bell of the east watchtower (settlement-scenery.js v03-gate-east-tower): under its roof, over the rail on the
 // inner side; the boards are 4.68 m up, the roof's beam 6.7. Its yoke lies on that beam (2026-12-23: it hung 12 cm above it, by the height of the ground).
 Object.freeze({id:'watch-bell',model:'watch-bell',map:'village',x:5.35,z:54.86,yaw:0,lift:6.74,groundAt:Object.freeze([5.4,55.7])}),
 // The blanket the watch sits on, in the same tower: wool over boards whose paint has run blue at the edges.
 Object.freeze({id:'watch-blanket',model:'watch-blanket',map:'village',x:5.35,z:55.68,yaw:0,lift:4.69,groundAt:Object.freeze([5.4,55.7])}),
]);

export function createSceneryItems(scene,mapId,{heightAt=()=>0,load,items=SCENERY_ITEMS}={}){
 const controller=new AbortController(),roots=[],assets=[];let disposed=false;
 const jobs=[];
 for(const item of items){
  if(item.map!==mapId)continue;
  const root=new TransformNode('v03-scenery-'+item.id,scene);roots.push(root);
  const [gx,gz]=item.groundAt??[item.x,item.z];
  root.position.set(item.x,heightAt(gx,gz)+(item.lift??0),item.z);root.rotation.y=item.yaw??0;root.computeWorldMatrix(true);
  jobs.push(loadPropModel(scene,item.model,{signal:controller.signal,load}).then(asset=>{
   if(disposed){asset.dispose();return;}
   assets.push(asset);for(const node of asset.rootNodes)node.parent=root;
   for(const mesh of asset.meshes){mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();}
  },error=>{if(!disposed&&error?.name!=='AbortError')console.warn('[MoonForest 0.4] scenery item unavailable',item.id,error);}));
 }
 return {
  settled:jobs.length?Promise.all(jobs).then(()=>true):null,
  get count(){return assets.length;},
  dispose(){if(disposed)return;disposed=true;controller.abort();for(const asset of assets)asset.dispose();assets.length=0;for(const root of roots)root.dispose();roots.length=0;},
 };
}
