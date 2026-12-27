// The first meeting with the Fallen Saint (0.4, user 2026-12-28: "첫 만남부터 클로즈업이 없음. 모델의 장점이 눈에 안들어옴", "장점을 살리고 미장센을 살려서 해당 장면
// 전체 퀄리티 업해줘"). Until then all her lines were seen from 4.8 m, on the empty floor fourteen metres from the altar.
//
// For the talk she stands before the altar, Rika a few steps behind her. She has her back to us and speaks to nobody; her face is first seen from the altar's
// side; at the name of Halian she turns round. The things of the place are in the pictures on purpose: the two lamps and the wreath over the altar about her,
// the suppressor between the two of them, the wreath over her head like a halo in the last one, over which her name comes up.
// Under the cut at the end both are back where the fight begins.
//
// Lens places are metres from her place at the altar: [x, up, z], as the cave lies (the altar toward -z). from, to: where the lens is and what it looks at,
// at the beginning and at the end of the shot; at: seconds into the line at which the shot begins; push: seconds of its move.
const clamp=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);};
const S=(at,from,from1,to,to1,fov,push=5)=>Object.freeze({at,from:Object.freeze([from,from1].map(Object.freeze)),to:Object.freeze([to,to1].map(Object.freeze)),fov,push});
export const ENTRANCE=Object.freeze({
 // Her place, before the altar's steps; Rika's; turn: seconds she takes to come round; hold: seconds of the last picture with her name after the talk.
 her:Object.freeze({x:29,z:-33.6}),hero:Object.freeze([.72,3.75]),turn:.42,hold:2.3,clear:.45,
 // Which line of 'elena-start' has which shots (chapter1.js `cut`); a line of Rika's without one: 'call', of hers: 'face'.
 shots:Object.freeze({
  altar:Object.freeze([S(0,[0,1.25,6.4],[0,1.30,5.0],[0,1.62,-2.4],[0,1.58,-2.2],.60,4.2),S(3.0,[.54,1.42,-1.78],[.44,1.44,-1.56],[0,1.38,0],[0,1.39,0],.54,5)]),
  grief:Object.freeze([S(0,[-1.24,1.46,-1.16],[-1.02,1.47,-1.02],[.03,1.41,0],[.03,1.42,0],.52,6)]),
  call:Object.freeze([S(0,[1.62,1.66,5.35],[1.52,1.64,5.0],[.12,1.22,0],[.10,1.24,0],.54,3),S(1.9,[.02,1.36,2.0],[.08,1.37,2.15],[.72,1.25,3.75],[.72,1.25,3.75],.54,5)]),
  burst:Object.freeze([S(0,[.36,1.26,1.46],[.26,1.29,1.20],[-.01,1.43,0],[-.01,1.44,0],.56,2.4)]),
  doubt:Object.freeze([S(0,[1.62,1.34,2.14],[1.54,1.35,2.28],[.66,1.25,3.75],[.66,1.25,3.75],.52,5)]),
  apart:Object.freeze([S(0,[-4.5,1.30,4.6],[-4.1,1.30,4.2],[1.0,1.02,1.15],[1.0,1.02,1.15],.70,4),S(2.6,[-.56,1.42,1.58],[-.45,1.43,1.34],[.04,1.40,0],[.04,1.41,0],.52,5)]),
  halo:Object.freeze([S(0,[0,1.02,3.1],[0,1.16,2.4],[0,1.42,-.6],[0,1.42,-.6],.60,5)]),
  face:Object.freeze([S(0,[-.56,1.42,1.58],[-.45,1.43,1.34],[.04,1.40,0],[.04,1.41,0],.52,5)]),
 }),
 // Her look for a line, and whether she faces Rika by then.
 looks:Object.freeze({altar:'sad',grief:'sad',burst:null,apart:null,halo:null}),
 turned:Object.freeze(['burst','doubt','apart','halo','face']),
});
export const entranceShots=(said,hers)=>ENTRANCE.shots[said?.cut]?said.cut:hers?'face':'call';
// The lens for second t of a line with the shots `name`, written into view as the follow camera takes it: a focus, two angles, a distance.
export function entranceView(view,name,t,place,still=false){
 const L=ENTRANCE.shots[name]??ENTRANCE.shots.face;let i=0;while(i+1<L.length&&t>=L[i+1].at)i++;
 const s=L[i],u=still?.5:ease((t-s.at)/s.push),[a,b]=s.from,[c,d]=s.to,key=name+i;
 const x=c[0]+(d[0]-c[0])*u,y=c[1]+(d[1]-c[1])*u,z=c[2]+(d[2]-c[2])*u,dx=a[0]+(b[0]-a[0])*u-x,dy=a[1]+(b[1]-a[1])*u-y,dz=a[2]+(b[2]-a[2])*u-z,r=Math.hypot(dx,dy,dz);
 view.cut=view.key!==key;view.key=key;view.x=place.x+x;view.y=place.y+y;view.z=place.z+z;view.radius=r;view.alpha=Math.atan2(dz,dx);view.beta=Math.acos(dy/r);view.fov=s.fov;return view;
}
