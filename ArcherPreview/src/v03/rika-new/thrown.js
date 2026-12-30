// The new Rika thrown down, lying there and getting up again, and held by a foot and swung. The old clips throw her on her back with one leg in the air and lift her by swinging both legs up; under
// plates that is a fall, in a short skirt it is not to be shown, and it leaves this body, which has no plates, a hand's breadth over the ground. So in the same seconds she goes down her own way: her
// legs give way, she comes down on her right hip, knees together and laid to one side, one hand on the ground behind her, the other on her skirt; then over her knees and up. Trunk, arms and head
// stagger as the clip has it before. Whoever holds her by the foot has HER ankle in his hand, her legs are together and her skirt goes with them.
//
//  const thrown=createThrown({rig,root,poser,hull,inside,onThigh,old}); thrown.ask(told,dt): whether she is thrown, held or still getting up (told: frame.js, its `result`); then
//  thrown.pose(dt) as a scene's pose; thrown.skirt, thrown.floor (where the ground is, how far the strips behind her hang), thrown.down 0..1.
// All in her model's own space (pose.js), directions as [up, front, left]. Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},mix=(a,b,k)=>a+(b-a)*k;
const CHEST=Object.freeze({twist:'Spine2',a:'RightArm',b:'LeftArm'}),HIPS=Object.freeze({twist:'Hips',a:'RightUpLeg',b:'LeftUpLeg'});
// Seconds of the clips (knockdown 2.27, getUp .97): when her legs give way and when she is down; when she is off her hip and over her knees, when she lets go of the ground, when she stands.
export const TIMES=Object.freeze({gives:.42,lands:.84,sways:.62,off:.40,lets:[.03,.30],stands:[.38,.94]});
// On her right hip. Second directions: as she comes down, before she catches herself.
export const SIDE=Object.freeze({up:[.50,-.62,-.58],front:[.46,.82,-.30],
 rows:Object.freeze([['Spine','Spine1',[.72,-.56,-.40],[.64,-.66,-.40]],['Spine1','Spine2',[.82,-.42,-.36],[.72,-.60,-.36]],['Spine2','Neck',[.88,-.28,-.32],[.78,-.55,-.32]],CHEST,['Neck','Head',[1,-.02,-.02],[.88,-.42,-.14]],['Head','HeadTop_End',[.95,.24,.06],[.95,.12,0]],
  ['LeftUpLeg','LeftLeg',[-.09,1,.06]],['LeftLeg','LeftFoot',[-.15,-.50,.84]],['RightUpLeg','RightLeg',[-.05,1,.16]],['RightLeg','RightFoot',[-.01,-.40,.90]],['LeftFoot','LeftToeBase',[-.25,-.30,.92]],['RightFoot','RightToeBase',[-.12,-.20,.96]]]),
 /* the right one on the ground: its wrist over it, front of her hips, left; and with a sword in it */hand:[.018,-.22,-.37],hilt:[.095,-.27,-.43],fingers:[-.25,.10,-1],palm:[-1,0,.2],/* and with the sword in it */fist:[[-.72,.22,-.66],[-.55,.05,.80]],elbow:[.2,-1,-.35],thigh:[.42,.118,.012,.30],lies:[-.20,1,-.22],at:[-.75,-.35,.75]});
// Over her knees, coming up.
export const RISE=Object.freeze([HIPS,['Hips','Spine',[1,.30,0]],['Spine','Spine1',[1,.40,0]],['Spine1','Spine2',[1,.46,0]],['Spine2','Neck',[1,.48,0]],CHEST,['Neck','Head',[1,.30,0]],['Head','HeadTop_End',[1,.10,0]],
 ['LeftUpLeg','LeftLeg',[-1,.52,-.05]],['LeftLeg','LeftFoot',[-.12,-1,.02]],['RightUpLeg','RightLeg',[-1,.52,.05]],['RightLeg','RightFoot',[-.12,-1,-.02]],['LeftFoot','LeftToeBase',[-.55,-1,-.05]],['RightFoot','RightToeBase',[-.55,-1,.05]]]);
// Her arms when the blow takes her: they stay behind, before her.
export const FLUNG=Object.freeze([['LeftArm','LeftForeArm',[-.55,.62,.62]],['LeftForeArm','LeftHand',[.10,1,.25]],['RightArm','RightForeArm',[-.55,.62,-.62]],['RightForeArm','RightHand',[.10,1,-.25]]]);
// Her arms as she comes up: loose, a little ahead of her.
export const LOOSE=Object.freeze([['LeftArm','LeftForeArm',[-1,.12,.30]],['LeftForeArm','LeftHand',[-1,.62,.02]],['RightArm','RightForeArm',[-1,.12,-.30]],['RightForeArm','RightHand',[-1,.62,-.02]]]);
// Held by the right foot: legs together, arms where the swing takes them.
export const HELD=Object.freeze([['Spine','Spine1',[1,-.05,0]],['Spine1','Spine2',[1,-.08,0]],['LeftUpLeg','LeftLeg',[-1,.16,-.05]],['LeftLeg','LeftFoot',[-1,-.14,-.02]],['RightUpLeg','RightLeg',[-1,.10,.05]],['RightLeg','RightFoot',[-1,-.05,.02]],
 ['LeftArm','LeftForeArm',[.75,.10,.66]],['LeftForeArm','LeftHand',[1,.30,.10]],['RightArm','RightForeArm',[.75,.10,-.66]],['RightForeArm','RightHand',[1,.30,-.10]]]);
// How fast she goes from one into another when a clip begins in its middle (a second's share).
const RATE=6.5;
export function createThrown({root,poser:p,hull,inside,onThigh,old}){
 const {J}=p,side=p.rows(SIDE.rows),rise=p.rows(RISE),held=p.rows(HELD),loose=p.rows(LOOSE),flung=p.rows(FLUNG),v=new Vector3(),w=new Vector3(),x=new Vector3(),y=new Vector3(),frame=new Matrix(),turn=new Quaternion(),set=(o,out,m=1)=>out.copyFromFloats(o[2]*m,o[0],o[1]);
 const legs={LeftUpLeg:p.limbs.LeftUpLeg,RightUpLeg:p.limbs.RightUpLeg},skirt={hold:0,lap:0},own={what:null,t:0,side:0,rise:0,held:0,lean:0,hand:0,hang:0,fling:0,armed:false,plants:false},NONE=Object.freeze([false,false]),RIGHT=Object.freeze([false,true]),palm=new Vector3(),spot=[0,0,0];
 const to=(name,goal,dt)=>{const d=goal-own[name],most=RATE*dt;own[name]+=d>most?most:d<-most?-most:d;};
 // the pelvis: which way its up and its front look
 function hips(up,front){set(up,v).normalize();set(front,w);const k=Vector3.Dot(v,w);w.x-=v.x*k;w.y-=v.y*k;w.z-=v.z*k;w.normalize();Vector3.CrossToRef(v,w,x);Matrix.FromXYZAxesToRef(x,v,w,frame);Quaternion.FromRotationMatrixToRef(frame,turn);const h=p.fresh(p.hips);turn.multiplyToRef(h.restQ,turn);p.set(h,turn.normalize());}
 const arms=(rows,k)=>{p.read();p.keep();p.collar(0).collar(1);p.read();p.lay(rows);p.elbow(0).elbow(1);straight(0);straight(1);p.mix(k);};
 // a hand in line with its forearm, its palm to her thigh
 function straight(i){const L=i?p.limbs.RightArm:p.limbs.LeftArm;p.fresh(L.C);L.C.p.subtractToRef(L.B.p,v).normalize();p.hand(i,v,palm.copyFromFloats(i?1:-1,0,-.25));}
 return {
  skirt,own,floor:0,get down(){return Math.max(own.side,own.rise);},get holds(){return own.armed?RIGHT:NONE;},get held(){return own.held;},
  ask(told,dt){
   const R=told?.result,lying=!!(R?.knockedDown||R?.captured&&(R.state==='knockdown'||R.state==='getUp'));own.what=lying?R.state==='getUp'?'up':'down':R?.captured?'held':null;own.t=R?.clipTime??0;own.armed=told?.inSheath===false;const {what,t}=own,T=TIMES;
   to('side',what==='down'?ease((t-T.gives)/(T.lands-T.gives)):what==='up'?1-ease(t/T.off):0,dt);to('rise',what==='up'?1-ease((t-T.stands[0])/(T.stands[1]-T.stands[0])):0,dt);to('held',what==='held'?1:0,dt);
   own.lean=what==='down'?t<T.lands?1:Math.exp(-(t-T.lands)*3/T.sways):0;to('fling',what==='down'?ease(t/.18):0,dt);if(what==='up'){own.hang=1;own.fling=0;}else to('hang',0,dt);to('hand',what==='down'?ease((t-T.gives-.1)/(T.lands-T.gives-.1)):what==='up'?1-ease((t-T.lets[0])/(T.lets[1]-T.lets[0])):0,dt);
   if(!what&&own.side<.002&&own.rise<.002&&own.held<.002){own.side=own.rise=own.held=own.hand=own.hang=own.fling=0;return false;}
   const down=Math.max(own.side,own.rise);skirt.hold=Math.max(ease(down*1.8),own.held);skirt.lap=ease(down*1.8);return true;
  },
  // ground: its height in her model's space
  pose(ground){
   if(own.held>0){p.read();p.keep();p.collar(0).collar(1);p.read();p.lay(held);p.elbow(0).elbow(1);p.knees();p.mix(own.held);
    // her ankle where the old one is held
    p.fresh(legs.RightUpLeg.C);if(old('RightFoot',v)){v.subtractInPlace(legs.RightUpLeg.C.p).scaleInPlace(own.held);p.fresh(p.hips);p.hipsTo(p.hips.p.x+v.x,p.hips.p.y+v.y,p.hips.p.z+v.z);}}
   if(own.rise>0){p.read();p.keep();p.lay(rise);p.knees();p.mix(own.rise);}
   if(own.side>0){p.read();p.keep();hips(SIDE.up,SIDE.front);p.lay(side,own.lean);p.knees();p.mix(own.side);}
   if(own.held>=1){this.floor=ground;return;}
   // the lowest of her on the ground
   p.read();let low=Math.min(hull.low('LeftBoot'),hull.low('RightBoot'));if(own.side+own.rise>0)low=Math.min(low,hull.low('LeftKnee'),hull.low('RightKnee'),hull.low('Seat'));p.hipsTo(p.hips.p.x,p.hips.p.y+(ground-low)*(1-own.held),p.hips.p.z);this.floor=ground;
   if(own.fling>0)arms(flung,own.fling);if(own.hang>0)arms(loose,own.hang);
   if(own.hand>0){p.read();p.keep();p.collar(1);p.read();const S=SIDE;p.fresh(p.limbs.RightArm.C);const H=own.armed?S.hilt:S.hand;w.copyFromFloats(p.hips.p.x+H[2],ground+H[0],p.hips.p.z+H[1]);p.reach('RightArm',w,set(S.elbow,y));p.elbow(1);p.hand(1,set(own.armed?S.fist[0]:S.fingers,v),set(own.armed?S.fist[1]:S.palm,palm));p.mix(own.hand);}
   const laid=own.side;if(laid>0){p.read();p.keep();p.collar(0);p.read();const T=SIDE.thigh;spot[0]=mix(T[0],T[3],own.lean);spot[1]=T[1];spot[2]=T[2];onThigh(0,spot,SIDE.lies,SIDE.at);p.mix(laid);}
  },
  rest(){own.what=null;own.side=own.rise=own.held=own.hand=own.hang=own.fling=own.lean=0;skirt.hold=skirt.lap=0;},
 };
}
