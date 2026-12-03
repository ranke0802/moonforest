// The warrior does not walk through people or monsters (2026-12-03 user: "플레이어가 모든 npc 몬스터
// 관통해서 지나가지 않도록"). Before, a walk into a monster pushed the monster away (boss-encounter.js
// contact separation) and people were not solid at all.
//
// Each body is a circle (x, z, the two radii added) in a flat list the caller reuses: no allocation per
// frame. A step into a circle is put back on its edge along the line from the centre to where the step
// ended, so the rest of the step slides round the body. Standing inside one already (a villager strolled
// in, a monster sprang) the warrior can leave or turn, but not go deeper: never stuck, never through.
// Static scenery is solved after this by the map's own navigation.
export const NPC_BODY_RADIUS=.3;
export function blockBodies(position,previous,bodies,count){
 let touched=0;
 for(let pass=0;pass<2;pass++){
  let hit=false;
  for(let index=0;index<count;index++){
   const at=index*3,cx=bodies[at],cz=bodies[at+1],radius=bodies[at+2];
   const dx=position.x-cx,dz=position.z-cz,sq=dx*dx+dz*dz;
   if(sq>=radius*radius)continue;
   const px=previous.x-cx,pz=previous.z-cz,was=Math.hypot(px,pz),keep=Math.min(radius,was),now=Math.sqrt(sq);
   if(now>=keep-1e-9)continue;
   if(now>1e-6){position.x=cx+dx/now*keep;position.z=cz+dz/now*keep;}
   else if(was>1e-6){position.x=cx+px/was*keep;position.z=cz+pz/was*keep;}
   else continue;
   hit=true;touched++;
  }
  if(!hit)return touched;
 }
 // Two bodies that push opposite ways (a gap narrower than the warrior): the step is not taken at all.
 // Without this the leftover overlap became the next frame's "already inside" and he crept through.
 for(let index=0;index<count;index++){
  const at=index*3,cx=bodies[at],cz=bodies[at+1],radius=bodies[at+2];
  const now=Math.hypot(position.x-cx,position.z-cz);
  if(now>=radius)continue;
  if(now<Math.min(radius,Math.hypot(previous.x-cx,previous.z-cz))-1e-6){position.x=previous.x;position.z=previous.z;return touched+1;}
 }
 return touched;
}
