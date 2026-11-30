import {linksOf,setLinks} from '../navigation.js';
import {obstacleClearance,sweepObstacle} from '../village-collision.js';

// Other original terrain and actor clearance was already decided when this
// grid was warmed. Adding boxes can only remove free nodes/edges. Check each
// new solid directly and only over the grid square its rounded OBB reaches.
export function applyRubbleGrids(base,navigation,boxes){
 for(const [key,original] of base.grids){
  const old=linksOf(original);if(!old)continue;
  const radius=Number(key.split(':')[0]),{n,step}=old,origin=original[0].x;
  const nodes=original.slice(),links={...old,mask:old.mask.slice()};
  const nodeRadius=radius+.035+.002,edgeRadius=radius+.025+.002;
  for(const box of boxes){
   const reach=box.radius+nodeRadius+step*1.42;
   const x0=Math.max(0,Math.floor((box.x-reach-origin)/step)),x1=Math.min(n-1,Math.ceil((box.x+reach-origin)/step));
   const z0=Math.max(0,Math.floor((box.z-reach-origin)/step)),z1=Math.min(n-1,Math.ceil((box.z+reach-origin)/step));
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const i=z*n+x,node=nodes[i];
    if(node.free&&obstacleClearance(node,box)<nodeRadius)nodes[i]={x:node.x,z:node.z,free:false};
   }
   // Directions are right, up, right-up and right-down (and their reverse bit).
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const i=z*n+x,a=nodes[i];
    for(const [d,reverse] of forwardEdges){
     if(!(links.mask[i]&(1<<d)))continue;
     const j=i+old.offsets[d],b=nodes[j];
     if(a.free&&b.free&&!sweepObstacle(a,{x:b.x-a.x,z:b.z-a.z},box,edgeRadius))continue;
     links.mask[i]&=~(1<<d);links.mask[j]&=~(1<<reverse);
    }
   }
  }
  setLinks(nodes,links);navigation.grids.set(key,nodes);
 }
}
const forwardEdges=[[0,1],[2,3],[4,7],[5,6]];
