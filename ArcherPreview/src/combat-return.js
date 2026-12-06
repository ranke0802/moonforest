// Where the hero comes back after dying in a fight (main.js resetBeforeCombat, 0.3).
//
// The hero returns to the last place they stood before the fight. When that place is inside a living
// foe's combat ring the fight would restart on the first frame, so the point moves out of the ring.
// Until 2026-12-06 it moved straight away from the foe's centre and, when that landed in a wall,
// took the nearest free cell (navigation.findFree). In Elena's room that pushed a hero who had stood
// south of her 11-12 m south, into the altar, and the nearest free cell was a sliver against the altar
// behind Joachim's coffin, where the user got stuck (2026-12-06 report).
//
// Now a new point must (1) be outside every living foe's ring, (2) be free with room to spare (margin),
// and (3) be reachable from where the hero stood in a straight line (navigation.segmentClear), so it is
// never behind a wall, an altar or a coffin. Of those, open floor wins over a spot next to something
// (each metre of room up to 2 m counts as 2 m less walking), then the one nearest to where the hero stood.
// With none, the hero returns to where they stood: a fight that restarts is better than a hero in a wall.
//
// foes: [{x,z,combatRadius,watchRadius}] of the living foes. limitFor(point) -> the movement limit there.
const ROOM_MAX=2,ROOM_STEP=.25;
export function combatReturnPoint(navigation,start,foes,radius,limitFor,{margin=.6,angles=32,ringStep=.75}={}){
  const out={x:start.x,z:start.z};
  if(!foes?.length)return out;
  const inside=p=>{
    for(let i=0;i<foes.length;i++){const f=foes[i];if(Math.hypot(p.x-f.x,p.z-f.z)<f.combatRadius+1.6)return true;}
    return false;
  };
  if(!inside(start)||!navigation)return out;
  const usable=p=>!inside(p)&&navigation.free(p,radius+margin,limitFor(p))!==false&&
    (typeof navigation.segmentClear!=='function'||navigation.segmentClear(start,p,radius));
  let best=null,bestDistance=Infinity;
  for(const f of foes){
    if(Math.hypot(start.x-f.x,start.z-f.z)>=f.combatRadius+1.6)continue;
    const near=f.combatRadius+2,far=Math.max(near,(f.watchRadius??f.combatRadius+5)-1);
    for(let r=near;r<=far+1e-6;r+=ringStep){
      for(let i=0;i<angles;i++){
        const a=i*2*Math.PI/angles,p={x:f.x+Math.sin(a)*r,z:f.z+Math.cos(a)*r};
        const distance=Math.hypot(p.x-start.x,p.z-start.z);
        if(distance-2*ROOM_MAX>=bestDistance||!usable(p))continue;
        let room=0;while(room<ROOM_MAX&&navigation.free(p,radius+margin+room+ROOM_STEP,limitFor(p))!==false)room+=ROOM_STEP;
        const score=distance-2*room;
        if(score<bestDistance){best=p;bestDistance=score;}
      }
    }
  }
  if(best){out.x=best.x;out.z=best.z;}
  return out;
}
