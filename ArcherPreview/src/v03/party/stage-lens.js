// The lens of a told scene (stage-director.js; user 2026-12-24, over close-ups of chapter 2: "클로즈업 45도 측면이 문제", "좀 떨어진 장면,
// 전신에서는 측면도 나쁘지 않음"). Measured on the two heads at every angle: near by they are drawn for the front, from eye height or a
// little under it. At 30 to 70 degrees the far fringe cuts the far eye, and from 25 degrees above her eyes are gone under it.
// So a face that is large in the picture is seen from before it; a picture of two that would show one of them large and askew
// stands back until it does not. Small faces, whole figures and backs are left as they were set.
export const LENS=Object.freeze({
 head:.25,      // a head's height in metres
 large:.17,     // of the picture's height: from here on a face is near
 front:.34,     // radians off the front that are still the front
 stand:.27,     // where a face that was askew is taken from
 back:1.9,      // from here on it is the back of a head: nobody's face
 profile:Object.freeze({e:[1.31,1.75]}), // her profile holds near by, his does not
 low:-.21,high:.09, // the camera's height over the eyes, as an angle
 near:1.12,     // metres: no closer to a face than this
 bow:.13,       // how far a near face may be bowed; what the hands do is watched with the eyes
 meet:.34,      // and that of somebody who looks another in the eyes who is lower
 clear:.36,     // whoever stands this near the line between lens and face steps out of the picture
});
export const SOLO=Object.freeze({e:'e',j:'j',h:'h',c:'c',r:'r',n:'n',eface:'e',esit:'e',jface:'j',jsit:'j',bed2:'e',bed3:'e',v:'v',vface:'v',hface:'h',enear:'e',eside:'e',vnear:'v',s:'s'});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// one: {role, head:{x,y,z}, face} with face the way the head looks (radians). eye: the camera.
export function seen(one,eye,fov=.8){
 const dx=eye.x-one.head.x,dz=eye.z-one.head.z,dy=eye.y-one.head.y,flat=Math.hypot(dx,dz),far=Math.hypot(flat,dy)||1e-6;
 return {far,share:LENS.head/(2*far*Math.tan(fov/2)),turn:wrap(Math.atan2(dx,dz)-one.face),rise:Math.atan2(dy,flat||1e-6)};
}
export function askew(one,eye,fov=.8){
 const s=seen(one,eye,fov);if(s.share<LENS.large)return false;const turn=Math.abs(s.turn);if(turn>LENS.back)return false;
 const side=LENS.profile[one.role];if(side&&turn>=side[0]&&turn<=side[1])return s.rise>.2;
 return turn>LENS.front||s.rise>LENS.high+.06||s.rise<LENS.low-.06;
}
// Whether a head is inside the picture (with a little beyond its edge).
export function inPicture(one,eye,aim,fov=.8,aspect=16/9){
 const fx=aim.x-eye.x,fy=aim.y-eye.y,fz=aim.z-eye.z,l=Math.hypot(fx,fy,fz)||1e-6,h=Math.hypot(fx,fz)||1e-6,dx=one.head.x-eye.x,dy=one.head.y-eye.y,dz=one.head.z-eye.z,deep=(dx*fx+dy*fy+dz*fz)/l;
 if(deep<.05)return false;const right=(dx*fz-dz*fx)/h,up=(dy-fy/l*deep)/(h/l),t=Math.tan(fov/2)*deep*1.12;return Math.abs(up)<t&&Math.abs(right)<t*aspect;
}
// One face, large: the camera goes round it to the front, on the side it was on, at the height of the eyes. Writes eye and aim.
// lock (optional): per-cut horizontal side lock ({locked, sign, angle, turn}) so height and distance settle smoothly without crossing to the opposite side mid-cut.
export function face(one,eye,aim,fov=.8,lock=null){
 const s=seen(one,eye,fov);
 if(lock?.locked){
  if(s.share<LENS.large||Math.abs(s.turn)>LENS.back)return false;
  if(!lock.moved&&!askew(one,eye,fov))return false;
  const side=lock.sign||Math.sign(s.turn||1),want=lock.angle!=null?wrap(lock.angle-one.face):lock.turn??side*LENS.stand;
  const turn=want*side<0?0:Math.abs(want)<=LENS.front?want:side*LENS.front;
  const rise=clamp(s.rise,LENS.low*.5,LENS.high*.5),far=Math.max(LENS.near,s.far),to=one.face+turn,flat=far*Math.cos(rise),down=clamp(one.head.y-aim.y,.08,.17);
  eye.x=one.head.x+Math.sin(to)*flat;eye.z=one.head.z+Math.cos(to)*flat;eye.y=one.head.y+far*Math.sin(rise);
  aim.x=one.head.x;aim.z=one.head.z;aim.y=one.head.y-down;return true;
 }
 if(!askew(one,eye,fov))return false;if(Math.abs(s.turn)>LENS.back)return false;
 const turn=Math.abs(s.turn)<=LENS.front?s.turn:Math.sign(s.turn||1)*LENS.stand,rise=clamp(s.rise,LENS.low*.5,LENS.high*.5),far=Math.max(LENS.near,s.far),to=one.face+turn,flat=far*Math.cos(rise),down=clamp(one.head.y-aim.y,.08,.17);
 eye.x=one.head.x+Math.sin(to)*flat;eye.z=one.head.z+Math.cos(to)*flat;eye.y=one.head.y+far*Math.sin(rise);
 aim.x=one.head.x;aim.z=one.head.z;aim.y=one.head.y-down;return true;
}
// One face is what the shot is of, and another stands large and askew beside it: the camera looks from the other side of the
// face if that leaves the other one out. Says who is still in the picture so (they step out of it).
export function alone(one,others,eye,aim,fov=.8,aspect=16/9,lock=null){
 const spoil=at=>others.filter(other=>inTheWay(other,one,at)||inPicture(other,at,aim,fov,aspect)&&askew(other,at,fov)),here=spoil(eye);if(!here.length)return here;
 const s=seen(one,eye,fov);if(s.share<LENS.large||Math.abs(s.turn)>LENS.back)return here.filter(other=>inTheWay(other,one,eye));
 // Side already committed for this cut: veil intruders rather than jumping across the character's face mid-line.
 if(lock?.locked)return here;
 const flat=Math.hypot(eye.x-one.head.x,eye.z-one.head.z);let best=here,at=null;
 for(const turn of [-Math.sign(s.turn||1)*LENS.stand,0]){const to=one.face+turn,p={x:one.head.x+Math.sin(to)*flat,y:eye.y,z:one.head.z+Math.cos(to)*flat},left=spoil(p);if(left.length<best.length){best=left;at=p;}}
 if(at){eye.x=at.x;eye.z=at.z;}return best;
}
// More than one in the picture: straight back along the shot until no face in it is large and askew. most: metres it may go.
export function standBack(people,eye,aim,{fov=.8,aspect=16/9,most=2.2}={}){
 const dx=eye.x-aim.x,dy=eye.y-aim.y,dz=eye.z-aim.z,l=Math.hypot(dx,dy,dz)||1e-6;let gone=0;
 for(;gone<most;gone+=.06){let bad=false;for(const one of people)if(inPicture(one,eye,aim,fov,aspect)&&askew(one,eye,fov)){bad=true;break;}if(!bad)break;eye.x+=dx/l*.06;eye.y+=dy/l*.06;eye.z+=dz/l*.06;}
 return gone;
}
// Whoever stands between the lens and the face, or in the lens.
export function inTheWay(other,one,eye){
 const ax=one.head.x-eye.x,az=one.head.z-eye.z,l=ax*ax+az*az||1e-6,bx=other.head.x-eye.x,bz=other.head.z-eye.z,k=clamp((bx*ax+bz*az)/l,0,1);
 return k<.93&&Math.hypot(bx-ax*k,bz-az*k)<LENS.clear;
}
