// The lens of chapter 1's opening (story.js updateScene plays it): where the eye stands in each of its shots and what it looks at. Arithmetic only: tests/v04-opening-lens.test.js measures every
// picture of it with the land, the trees and the things as they stand there.
// Shot 0 (user 2026-12-30: "시작 컷씬에서 마차가 안보임. 구도 바꾸는게 좋을 듯."): since 3 December the plains were seen from high above, behind the wagon and to its right; then a road of blossoms was
// planted on that side (cherry-layout.js), and their crowns lay over wagon, horse and road from the first picture to the last. Now it is seen from the open meadow on the other side, under the
// crowns: first from behind, the road running on ahead of it, then the lens comes up beside it, wheels, driver and horse, as it rolls. One slow move, no hold.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
// In seconds from the first picture.
export const SCENE=Object.freeze({sleepShot:5.6,driverShot:8.8,tense:10.1,wolfShot:11.2,attack:13.0,pounce:14.2,bite:14.75,joltShot:15.6,crash:16.4,throw:16.45,tipStart:16.8,tipSeconds:.65,heroShot:18.2,rollAt:18.3,settle:20.0,end:21.6});
// Metres from the wagon's middle: ahead, to its right, up from its ground. eye, aim: at the beginning and at the end of the move.
export const ROAD_SHOT=Object.freeze({eye:Object.freeze([Object.freeze([-11.5,-5,4.6]),Object.freeze([-4.2,-7.9,2.1])]),aim:Object.freeze([Object.freeze([3.2,.4,2.1]),Object.freeze([1.4,0,1.65])]),seconds:5.4});
// Where the wolf's run is seen from as it begins: metres ahead of the wagon, to the side away from the wolf, up.
const WOLF_SHOT=Object.freeze([6.5,5.5,2.9]);
/** Where the Witch of Grief stands on the first road: beside a trunk at the edge of the trees, on the side the wolf comes from. trees: [{x,z}]. */
export function omenPlace(trees,S,f,r,side=1){
 let best=null,score=Infinity;
 for(const p of trees){
  const dx=p.x-S.x,dz=p.z-S.z,d=Math.hypot(dx,dz);if(d<11||d>30)continue;
  const across=(dx*r.x+dz*r.z)*side/d,ahead=(dx*f.x+dz*f.z)/d;if(across<.25)continue;
  const value=Math.abs(d-17)+(1-across)*6+Math.abs(ahead-.25)*5;if(value<score){score=value;best={x:p.x,z:p.z,ux:dx/d,uz:dz/d};}
 }
 if(!best)return {x:S.x+(r.x*side*.92+f.x*.38)*18,z:S.z+(r.z*side*.92+f.z*.38)*18};
 return {x:best.x-best.uz*1.7-best.ux*.5,z:best.z+best.ux*1.7-best.uz*.5};
}
/** shot 0..7. s: {now, W (the wagon {x,z}), ground (its height), f, r (its heading and its right), heightAt, jolt, side (of the wolf), feet, bed, back (wagon-seat), O (the omen), wolf {x,z}, feed (where it springs to), S, H (wagon and horse where they stop), emerge, guard}.
 *  Writes and returns out {ex,ey,ez,tx,ty,tz}. */
export function openingLens(shot,s,out){
 const {now,W,ground,f,r,heightAt,side}=s,jolt=s.jolt??0,put=(ex,ey,ez,tx,ty,tz)=>{out.ex=ex;out.ey=ey;out.ez=ez;out.tx=tx;out.ty=ty;out.tz=tz;return out;};
 if(shot===0){
  const k=ease(now/ROAD_SHOT.seconds),[a,b]=ROAD_SHOT.eye,[c,d]=ROAD_SHOT.aim,F=a[0]+(b[0]-a[0])*k,Q=a[1]+(b[1]-a[1])*k,up=a[2]+(b[2]-a[2])*k,aF=c[0]+(d[0]-c[0])*k,aQ=c[1]+(d[1]-c[1])*k,aU=c[2]+(d[2]-c[2])*k,x=W.x+f.x*F+r.x*Q,z=W.z+f.z*F+r.z*Q;
  return put(x,Math.max(ground+up,heightAt(x,z)+1.2),z,W.x+f.x*aF+r.x*aQ,ground+aU,W.z+f.z*aF+r.z*aQ);
 }
 if(shot===1){
  // Inside the canopy from the bench end: the warrior dozing against the tailgate.
  const k=ease((now-SCENE.sleepShot)/(SCENE.driverShot-SCENE.sleepShot)),sx=W.x-f.x*s.back,sz=W.z-f.z*s.back,B=ground+s.bed,near=1.5-.35*k;
  return put(sx+f.x*near+r.x*.3,B+1.02,sz+f.z*near+r.z*.3,sx,B+.62,sz);
 }
 if(shot===2){
  // The driver from the front quarter, chest up, the reins in his lap; he stiffens (tense) and the
  // camera closes on him.
  const F=s.feet,x=W.x+f.x*F[2],z=W.z+f.z*F[2],k=ease((now-SCENE.tense)/.22),near=1.55-.5*k;
  return put(x+f.x*near*.68+r.x*side*near*.74,ground+F[1]+1.02+jolt,z+f.z*near*.68+r.z*side*near*.74,x,ground+F[1]+.92+.06*k,z);
 }
 if(shot===3){
  // Past the driver's shoulder to the edge of the trees. The camera hardly moves: the world stands still with him.
  const F=s.feet,O=s.O,sx=W.x+f.x*F[2],sz=W.z+f.z*F[2],dx=O.x-sx,dz=O.z-sz,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,k=ease((now-SCENE.wolfShot)/(SCENE.attack-SCENE.wolfShot)),back=1.75-.35*k;
  return put(sx-ux*back-uz*.62,ground+F[1]+1.16,sz-uz*back+ux*.62,O.x,heightAt(O.x,O.z)+2.35,O.z);
 }
 if(shot===4){
  // The run and the spring: from beside the road past the horse to the pile of wood the wolf breaks out from, then round before the horse as it springs, side on to the two, on the side ahead of the
  // wagon (it never stands between). Until 2026-12-30 it began farther ahead: there a stem of the new blossoms stood before the horse and the village's cart before the wolf.
  const w=s.wolf,to=s.feed??w,hx=W.x+f.x*3.55,hz=W.z+f.z*3.55,mx=(hx+w.x)/2,mz=(hz+w.z)/2,ex=(hx+to.x)/2,ez=(hz+to.z)/2,lx=hx-to.x,lz=hz-to.z,length=Math.hypot(lx,lz)||1,k=ease((now-SCENE.attack)/(SCENE.pounce-SCENE.attack)),g=heightAt(mx,mz);
  let px=-lz/length,pz=lx/length;if(px*f.x+pz*f.z<0){px=-px;pz=-pz;}
  const far=Math.max(4.6,length*.85+2.2),ax=W.x+f.x*WOLF_SHOT[0]-r.x*side*WOLF_SHOT[1],az=W.z+f.z*WOLF_SHOT[0]-r.z*side*WOLF_SHOT[1],x=ax+(ex+px*far-ax)*k,z=az+(ez+pz*far-az)*k;
  return put(x,Math.max(heightAt(x,z)+1.2,g+WOLF_SHOT[2]+(2.1-WOLF_SHOT[2])*k)+jolt,z,mx,g+.95+jolt,mz);
 }
 if(shot===5){
  // The warrior jerks awake in the bed (the horse's scream).
  // Down to her lap, her head in the upper third (user 2026-12-29: her face stood in the very middle, cut at the shoulders).
  const sx=W.x-f.x*s.back,sz=W.z-f.z*s.back,B=ground+s.bed;
  return put(sx+f.x*1.3+r.x*.46,B+.98+jolt,sz+f.z*1.3+r.z*.46,sx,B+.58+jolt*.5,sz);
 }
 if(shot===6){
  // From the front quarter: the horse goes down, the driver is thrown clear ahead and the wagon goes over.
  // 2026-12-23: it was seen from 13 m off and 6 m up by a camera that stood still, the wagon a fifth of the picture high,
  // the one moment the scene is about. Now low, near enough to loom, and closing in as it falls.
  const mx=(s.S.x+s.H.x)/2,mz=(s.S.z+s.H.z)/2,g=heightAt(mx,mz),k=ease((now-SCENE.crash)/(SCENE.heroShot-SCENE.crash)),near=1-.15*k;
  return put(mx+(f.x*8.2+r.x*side*5.9)*near,g+2.7-.3*k+jolt,mz+(f.z*8.2+r.z*side*5.9)*near,mx-f.x*.2,g+1.15+jolt,mz-f.z*.2);
 }
 // She rolls out from behind the fallen wagon. Two thirds of the old distance, at the height of her shoulders, a little closer as she comes up.
 const mx=(s.emerge.x+s.guard.x)/2,mz=(s.emerge.z+s.guard.z)/2,g=heightAt(mx,mz),near=.72-.08*ease((now-SCENE.heroShot)/(SCENE.settle-SCENE.heroShot));
 return put(mx+(s.S.x-f.x*8+r.x*side*6.2-mx)*near,g+1.55+jolt,mz+(s.S.z-f.z*8+r.z*side*6.2-mz)*near,mx,g+.9,mz);
}
