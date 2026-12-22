// The ring of Baltan's sparring (village-doppelganger.js, 2026-12-22): he used to end up between the two swordsmen,
// because the bout started from his own place. He sits in a chair and cannot walk (seated-instructor.js), so the ring
// keeps off instead: the two stand across his view, a few steps in front of him, and he looks on from its edge.
// Pure numbers; the duel itself (distances, moves, resets) is untouched.
export const RING=Object.freeze({front:Object.freeze([3.3,3.8,3]),turns:Object.freeze([0,.3,-.3,.6,-.6]),half:1.85,free:.52,line:.35,seat:.95});
// seat {x,z,yaw}: where he sits and looks; player {x,z}: takes the nearer end. Two free places in sight of each other,
// {p,r} as placeDuelists() takes them, or null when nothing in front of him is free.
export function ringBeside(seat,navigation,player=seat){
 if(!seat||!Number.isFinite(seat.x)||!Number.isFinite(seat.z)||!Number.isFinite(seat.yaw))return null;
 for(const front of RING.front)for(const turn of RING.turns){
  const yaw=seat.yaw+turn,sin=Math.sin(yaw),cos=Math.cos(yaw),x=seat.x+sin*front,z=seat.z+cos*front;
  const a={x:x+cos*RING.half,z:z-sin*RING.half},b={x:x-cos*RING.half,z:z+sin*RING.half};
  if(navigation?.free&&!(navigation.free(a,RING.free)&&navigation.free(b,RING.free)&&navigation.segmentClear?.(a,b,RING.line)!==false))continue;
  return Math.hypot(a.x-player.x,a.z-player.z)<=Math.hypot(b.x-player.x,b.z-player.z)?{p:a,r:b}:{p:b,r:a};
 }
 return null;
}
