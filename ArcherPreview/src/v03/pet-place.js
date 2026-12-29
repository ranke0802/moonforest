// Where the animals that go with somebody are to be (user 2026-12-29: several at once, each with a place of its own). Pure: no scene. Nothing is made per call but by the caller.
//  - Behind whoever they follow, on the way she has come (not where she looks: she may turn round on the spot and nobody runs about her).
//  - In a fight away from it, to the side of the lens.
export const FOLLOW=Object.freeze({
 // [back, aside] in metres for the first, second, … : a loose fan, 1.0 m apart and more.
 fan:Object.freeze([Object.freeze([1.45,.62]),Object.freeze([1.70,-.66]),Object.freeze([2.55,.18]),Object.freeze([2.75,-1.20])]),
 // One sets out when its place is so far off, and sits down when it is there; lost: metres, or seconds at a wall, after which it is set down behind the lens; settle: seconds she stands before they sit.
 start:1.15,stop:.22,lost:17,stuck:2.4,settle:1.3,
 // m/s: at ease, and at most (a sprint is 6.5); near its place it is as fast as it is far from it (pull).
 walk:1.5,most:8.2,pull:2.3,
 // In a fight: so far from her, and from any foe.
 aside:6.2,clear:4.2,
});
/** The place of the i-th behind (x, z), the way she came being `way` (radians: the way she goes). Written into out. */
export function placeBehind(out,i,x,z,way){
 const [back,side]=FOLLOW.fan[Math.min(FOLLOW.fan.length-1,i)],s=Math.sin(way),c=Math.cos(way);out.x=x-s*back+c*side;out.z=z-c*back-s*side;return out;
}
const TURNS=Object.freeze([0,.5,-.5,1,-1,1.6,-1.6,2.2,-2.2]);
/** A place out of a fight: away from the foes ({x, z}, their middle), not on the way from the lens to her, on open ground. Null: none, it stays where it is. */
export function placeAside(out,i,at,foe,eye,free){
 const away=Math.atan2(at.x-foe.x,at.z-foe.z),lens=eye?Math.atan2(eye.x-at.x,eye.z-at.z):NaN;let best=-Infinity,found=false;
 for(let k=0;k<TURNS.length;k++){
  const a=away+TURNS[k]+(i-1.5)*.22,x=at.x+Math.sin(a)*(FOLLOW.aside+i*.35),z=at.z+Math.cos(a)*(FOLLOW.aside+i*.35);if(!free(x,z))continue;
  const off=Number.isFinite(lens)?Math.abs(Math.atan2(Math.sin(a-lens),Math.cos(a-lens))):3,score=Math.cos(TURNS[k])-(off<.55?2-off*2:0);if(score>best){best=score;out.x=x;out.z=z;found=true;}
 }
 return found?out:null;
}
/** Behind the lens, where nobody sees it come: {x, z} or null. eye: where the lens is; at: her; free(x, z): open ground; seen(x, z): whether it would be in the picture. */
export function placeUnseen(out,i,at,eye,free,seen){
 const dx=eye?eye.x-at.x:0,dz=eye?eye.z-at.z:1,d=Math.hypot(dx,dz)||1,way=Math.atan2(dx,dz);
 for(let k=0;k<24;k++){const turn=((k+1)>>1)*(k&1?1:-1)*.22+(i-1.5)*.16,far=d+1.4+(k%3)*.9+i*.4,x=at.x+Math.sin(way+turn)*far,z=at.z+Math.cos(way+turn)*far;if(free(x,z)&&!seen(x,z)){out.x=x;out.z=z;return out;}}
 return null;
}
