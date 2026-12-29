// Whoever speaks is seen, and nobody stands before him (user 2026-12-29, Jena's head over half the picture while Jeffrey called out: "고블린 부를 때 제나에
// 가려서 제프리가 안보임. 이런식의 연출은 전체적으로 지양해야 함"). One rule for the three cameras of the story: gathered scenes (story-gather.js), talks (talk-shots.js),
// told sets (party/stage-director.js). Two things are asked of a picture:
//  - no head, body or animal lies over the speaker's face, and at most a corner of one over his breast;
//  - nobody who is nearer to the lens than he is takes more than `large` of the picture, the one he speaks to (over whose shoulder it is taken) more than `listener`.
// Bodies are a ball for the head with its hair and an upright column below it. A body: {x, z, foot, crown} in metres, head: {x,y,z} where it is not over the feet.
// Asked as a shot is chosen, never per frame.
export const CLEAR=Object.freeze({
 head:.155,trunk:.21,     // radii
 brow:.15,neck:.31,       // the middle of the head and the shoulders, below the crown
 large:.12,listener:.30,  // shares of the picture's area
 breast:.26,              // of the speaker's breast that may be covered
 before:.3,               // metres nearer to the lens than he is: from here on somebody stands before him, not beside him
 lens:.42,                // nobody nearer to the eye than this
 edge:.9,                 // the speaker's face is inside this share of the picture's half width and height
});
// Of the speaker: across, below the crown; the first five are his face.
const POINTS=Object.freeze([[0,.15],[-.065,.15],[.065,.15],[0,.08],[0,.225],[-.12,.36],[.12,.36],[0,.42],[0,.54]]),FACE=5;
const headX=b=>b.head?b.head.x:b.x,headZ=b=>b.head?b.head.z:b.z,headY=b=>b.head?b.head.y:b.crown-CLEAR.brow;
export const bodyOf=(at,height=1.7,foot=0)=>({x:at.x,z:at.z,foot,crown:foot+height});

// How near the way from the eye to (px,py,pz) comes to a body: whether it goes through it. Whoever stands behind the point is none of its business.
function strikes(eye,px,py,pz,one){
 const dx=px-eye.x,dy=py-eye.y,dz=pz-eye.z,hx=headX(one),hy=headY(one),hz=headZ(one),l=dx*dx+dy*dy+dz*dz||1e-6,k=((hx-eye.x)*dx+(hy-eye.y)*dy+(hz-eye.z)*dz)/l;
 if(k>0&&k<.97&&Math.hypot(eye.x+dx*k-hx,eye.y+dy*k-hy,eye.z+dz*k-hz)<CLEAR.head)return true;
 if(one.lies)return false;
 const f=dx*dx+dz*dz||1e-6,q=((one.x-eye.x)*dx+(one.z-eye.z)*dz)/f;if(q<=0||q>=.97||Math.hypot(eye.x+dx*q-one.x,eye.z+dz*q-one.z)>=CLEAR.trunk)return false;
 const y=eye.y+dy*q;return y>one.foot&&y<headY(one)-(CLEAR.neck-CLEAR.brow);
}
// The shares of the speaker's face and breast that one other body hides from the eye; writes and returns `out`.
const shares={face:0,breast:0};
export function hides(one,who,eye,out=shares){
 const hx=headX(who),hz=headZ(who),top=headY(who)+CLEAR.brow,l=Math.hypot(hx-eye.x,hz-eye.z)||1e-6,ax=(hz-eye.z)/l,az=-(hx-eye.x)/l;let face=0,breast=0;
 for(let i=0;i<POINTS.length;i++){const [across,down]=POINTS[i],low=who.lies&&i>=FACE;if(low)continue;if(strikes(eye,hx+ax*across,top-down,hz+az*across,one))i<FACE?face++:breast++;}
 out.face=face/FACE;out.breast=breast/(POINTS.length-FACE);return out;
}
// ---- the picture ----
const view={fx:0,fy:0,fz:0,rx:0,rz:0,ux:0,uy:0,uz:0,t:1,aspect:1};
function look(eye,aim,fov,aspect){
 let x=aim.x-eye.x,y=aim.y-eye.y,z=aim.z-eye.z;const l=Math.hypot(x,y,z)||1e-6;x/=l;y/=l;z/=l;const h=Math.hypot(x,z)||1e-6;
 view.fx=x;view.fy=y;view.fz=z;view.rx=-z/h;view.rz=x/h;view.ux=-y*x/h;view.uy=h;view.uz=-y*z/h;view.t=Math.tan(fov/2);view.aspect=aspect;return view;
}
// Where a point falls: x, y from -1 to 1 over the picture (right is +x), deep: metres before the lens.
export function shown(eye,aim,px,py,pz,{fov=.65,aspect=16/9}={},out={x:0,y:0,deep:0}){
 const v=look(eye,aim,fov,aspect),dx=px-eye.x,dy=py-eye.y,dz=pz-eye.z,deep=dx*v.fx+dy*v.fy+dz*v.fz,d=Math.max(1e-3,deep)*v.t;
 out.deep=deep;out.x=(dx*v.rx+dz*v.rz)/(d*v.aspect);out.y=(dx*v.ux+dy*v.uy+dz*v.uz)/d;return out;
}
const clip=(lo,hi)=>Math.max(0,Math.min(1,hi)-Math.max(-1,lo))/2,spot={x:0,y:0,deep:0},lens={fov:.65,aspect:1.78};
// The share of the picture that one body takes, 0..1. Somebody the eye stands in takes all of it.
export function covers(one,eye,aim,fov=.65,aspect=16/9){
 lens.fov=fov;lens.aspect=aspect;const hx=headX(one),hy=headY(one),hz=headZ(one);let area=0;
 if(Math.hypot(hx-eye.x,hy-eye.y,hz-eye.z)<CLEAR.head+.05)return 1;
 const h=shown(eye,aim,hx,hy,hz,lens,spot),t=Math.tan(fov/2);
 if(h.deep>.12){const r=CLEAR.head/(h.deep*t);area+=.8*clip(h.x-r/aspect,h.x+r/aspect)*clip(h.y-r,h.y+r);}
 if(one.lies)return area;
 // The column, by its middle: from the shoulders down to the feet or to the foot of the picture.
 const y=Math.min(headY(one)-(CLEAR.neck-CLEAR.brow),Math.max(one.foot+.3,eye.y-.25)),b=shown(eye,aim,one.x,y,one.z,lens,spot),deep=Math.max(.22,b.deep);
 if(b.deep>-.05){const r=CLEAR.trunk/(deep*t*aspect),x=b.x*Math.max(1e-3,b.deep)/deep,top=shown(eye,aim,one.x,headY(one)-(CLEAR.neck-CLEAR.brow),one.z,lens,spot).y,low=shown(eye,aim,one.x,one.foot,one.z,lens,spot).y;area+=clip(x-r,x+r)*clip(Math.min(low,top),top);}
 return Math.min(1,area);
}
// What is wrong with a picture of `who`, for everybody of `others` in it ({body..., listens: he is spoken to}). cost: 0 is a clean picture. bad(one): called for each who spoils it.
export function judge(who,others,eye,aim,{fov=.65,aspect=16/9,bad=null}={}){
 let cost=0;const far=Math.hypot(headX(who)-eye.x,headZ(who)-eye.z);
 for(const one of others){
  if(one===who||!one)continue;const near=Math.hypot(one.x-eye.x,one.z-eye.z);let wrong=0;
  if(near<CLEAR.lens&&!one.lies)wrong+=1+(CLEAR.lens-near)*4;
  if(near<far+.5||one.head){const s=hides(one,who,eye);wrong+=s.face*6+Math.max(0,s.breast-CLEAR.breast)*3;}
  if(near<far-CLEAR.before){const most=one.listens?CLEAR.listener:CLEAR.large,area=covers(one,eye,aim,fov,aspect);if(area>most)wrong+=.3+(area-most)*5;}
  if(wrong>0){cost+=wrong;bad?.(one,wrong);}
 }
 return cost;
}
// Whether his face is in the picture, words and edge kept clear.
export function inFrame(who,eye,aim,fov=.65,aspect=16/9,edge=CLEAR.edge){lens.fov=fov;lens.aspect=aspect;const p=shown(eye,aim,headX(who),headY(who),headZ(who),lens,spot);return p.deep>.2&&Math.abs(p.x)<edge&&Math.abs(p.y)<CLEAR.edge;}
// Width over height of what is drawn now.
export function aspectOf(camera){const engine=camera?.getEngine?.(),w=engine?.getRenderWidth?.(),h=engine?.getRenderHeight?.();return w>0&&h>0?w/h:16/9;}
