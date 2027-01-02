// The new Rika and the horse: the whistle, getting on and off, the seat, the reins. The old one's way (riding-transfer-pose.js: the far leg swung over the croup, the near foot in an iron as high
// as her hips) bares the leg under a short skirt, her seat is fitted to steel breeches and her hands to other arms. The old skeleton goes on riding as before (the seat of the camera, of blows, of a
// fall); this body takes the horse in its own way, in the same seconds: up on her hands with her legs together, the near foot in the iron when her hips are over it, the far leg folded across
// (the way Elena has, riding-transfer-pose.js `skirted`); then her own weight in the saddle, her feet in irons let down to the length of her legs, a rein in each fist.
//
//  const ride=createRide({scene,rig,root,poser,hull,riding,fingers}); riding(): the horse as riding-horse.js gives it out, or null.
//  ride.ask(state) → true while she is about it; then ride.pose(dt) instead of a scene's; ride.after(): the reins, when her hands are where they stay.
// Told in the saddle's own metres [to the near side (her left), up, toward the horse's head]. Lifetime: with the body. Nothing is made per frame.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createRiderTransferPose,SKIRTED} from '../riding-transfer-pose.js';
import {setLeathers} from '../riding-saddle.js';
import {createHorseBack} from './horse-back.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},smooth=(a,b,v)=>ease((v-a)/(b-a));
export const ASTRIDE=Object.freeze([{twist:'Hips',a:'RightUpLeg',b:'LeftUpLeg'},['Hips','Spine',[1,.03,0]],['Spine','Spine1',[1,.07,0]],['Spine1','Spine2',[1,.09,0]]]);
// hips: her hips' joint; irons: how much lower and farther out they hang for her legs; tread: where the ball of her foot stands; knee: to which side it goes [up, front, left];
// cloth: how high the skirt lies behind her; toe: where the foot points; hand: her wrist; elbow; lean: how far her trunk goes forward at a gallop.
export const SADDLE=Object.freeze({hips:[0,.217,-.040],irons:Object.freeze({up:-.05,out:.055}),tread:[.41,-.405,.166],foot:[-.12,1,.16],knee:[.10,.82,1],hand:[.095,.315,.215],elbow:[-1,-.35,.42],cloth:.108,fingers:[.02,1,-.22]});
// The saddle was made to steel breeches: a pad on each side as high as her thigh is thick, a hollow in the middle for the plates behind. For her it is an ordinary one: along its middle [from the horse's
// tail to its head, how high], and lower to the sides [from the middle, by how much].
const SEAT=[[-.21,.085],[-.15,.116],[-.10,.098],[-.06,.088],[0,.088],[.04,.100],[.083,.140],[.131,.105],[.17,.095]],FALL=[[0,0],[.055,.006],[.10,.026],[.135,.052],[.175,.080],[.21,.104]];
// The irons (riding-saddle.js): the middle between their two branches, and how much wider they are for her.
const IRON=[.4135,1.34];
const along=(rows,v)=>{let i=1;while(i<rows.length-1&&v>rows[i][0])i++;const a=rows[i-1],b=rows[i],k=clamp((v-a[0])/(b[0]-a[0]));return a[1]+(b[1]-a[1])*k;};
export function fitSeat(saddle){
 const own=saddle?.metadata?.leathers;if(!own||own.hers||own.now)return false;own.hers=true;const P=own.points,hung=new Set(own.hung);
 for(let i=0;i<P.length/3;i++){const x=Math.abs(P[i*3]),y=P[i*3+1],z=P[i*3+2];if(hung.has(i)){const m=Math.sign(P[i*3]);/* the irons are so wide that her boot goes between their branches, not into them */if(y<-.255)P[i*3]=m*(IRON[0]+(x-IRON[0])*IRON[1]);/* the straps run along the inside of her calf */else P[i*3]-=m*.030*Math.sin(Math.PI*clamp((-.03-y)/.23));continue;}if(x>.2101||z<-.2101||z>.1701)continue;const top=along(SEAT,z)-along(FALL,x);if(y>top||x<.09&&z>-.12&&z<-.045&&y>-.001&&y<top&&y>.009)P[i*3+1]=top;}
 const normals=[];VertexData.ComputeNormals(P,saddle.getIndices(),normals,{useRightHandedSystem:saddle.getScene().useRightHandedSystem});saddle.updateVerticesData('normal',Float32Array.from(normals));return true;
}
// Elena's way up (riding-transfer-pose.js SKIRTED); Rika's legs are longer: less of a crouch before she springs, or her knees would fly.
// The most that a joint of an arm turns in 1/30 s on the way (radians).
const STEP=.40;
const WAY=Object.freeze({...SKIRTED,stand:[[.10,0,-.045,.0],[.19,-.02,-.075,.005]],off:[.13,.255]});
// The horse round her and the saddle on it, in the saddle's metres (measured on the model): [from the tail to the head, half its breadth, half its height, how high its middle], and so much air to the cloth; her cape is let go on the way up between FREE.
const TRUNK=Object.freeze([[-1.00,.20,.40,-.62],[-.80,.27,.45,-.48],[-.65,.37,.42,-.41],[-.40,.385,.35,-.28],[-.25,.365,.36,-.24],[0,.37,.39,-.23],[.17,.345,.385,-.23],[.35,.30,.42,-.20],[.60,.26,.50,-.15],[.80,.20,.50,-.10]]),OFF=.02,FREE=Object.freeze([.55,.80]);
// How far from coat and leather the net of the cape lies on the horse's back (its cloth, and what lies between two of its places); the last row of it that goes with her chest (cloth.js from).
const LAID=.016,LIES=4;
// The whistle: two fingers of the right hand at her lips: upper arm, forearm.
export const WHISTLE=Object.freeze([['RightArm','RightForeArm',[-.62,.62,-.34]],['RightForeArm','RightHand',[.865,-.11,.49]]]);

export function createRide({scene,rig,root,poser:p,hull,riding,fingers=()=>null}){
 const J=p.J,seat=p.rows(ASTRIDE),whistle=p.rows(WHISTLE),v=new Vector3(),w=new Vector3(),x=new Vector3(),y=new Vector3(),back=new Quaternion(),flat=[0,0],dir=(o,out,m=1)=>out.copyFromFloats(o[2]*m,o[0],o[1]);
 const inside=(at,out)=>{at.subtractToRef(root.position,out);Quaternion.InverseToRef(root.rotationQuaternion,back);out.rotateByQuaternionToRef(back,out);return out.scaleInPlace(1/root.scaling.y);};
 let saddle=null;const on=(a,b,c,out)=>{v.copyFromFloats(a,b,c);Vector3.TransformCoordinatesToRef(v,saddle.getWorldMatrix(),v);return inside(v,out);};
 // a hand closed round something thin (cast.js: the fist of a free hand)
 const close=(i,k)=>{const f=fingers()?.[i];if(!f?.free)return;for(let n=0;n<f.row.length;n++){const r=f.row[n];Quaternion.SlerpToRef(r.open,f.free[n],k,r.node.rotationQuaternion);r.node.markAsDirty();}};
 // ---- in the saddle
 function sit(){
  const S=SADDLE;saddle.computeWorldMatrix(true);p.read();p.lay(seat);p.fresh(p.hips);on(S.hips[0],S.hips[1],S.hips[2],w);p.hipsTo(w.x,w.y,w.z);
  for(let i=0;i<2;i++){const m=i?-1:1;on(m*(S.tread[0]+S.irons.out),S.tread[1]+S.irons.up,S.tread[2],w);const L=p.limbs[i?'RightUpLeg':'LeftUpLeg'];
   // the ball of the foot on the tread: the ankle behind and above it
   dir(S.foot,x,1);x.x*=m;x.normalize();const long=Vector3.Distance(L.C.restP,L.T.restP);w.subtractInPlace(x.scaleInPlace(long));w.y+=L.T.restP.y;p.reach(i?'RightUpLeg':'LeftUpLeg',w,dir(S.knee,y).multiplyByFloats(m,1,1));
   dir(S.foot,x);x.x*=m;point(L,x);}
  p.knees(flat);
  for(let i=0;i<2;i++){const m=i?-1:1;on(m*S.hand[0],S.hand[1],S.hand[2],w);dir(S.elbow,y);y.x*=m;p.reach(i?'RightArm':'LeftArm',w,y);dir(S.fingers,x);x.x*=m;p.hand(i,x,y.copyFromFloats(-m,-.12,0));close(i,.88);}
 }
 function point(L,to){p.fresh(L.T);L.T.p.subtractToRef(L.C.p,y).normalize();Quaternion.FromUnitVectorsToRef(y,to.normalize(),back);back.multiplyToRef(L.C.q,turned);p.set(L.C,turned.normalize());}
 const turned=new Quaternion();
 // ---- up and down: riding-transfer-pose.js on this body, carried by its own root. The anchor is where she stands, turned as she stands.
 const anchor=new TransformNode('rika-new mount ground',scene),base=new Quaternion(),from=new Vector3(),spun=new Quaternion(),far=new Vector3(),joints=new Map(),also=[];anchor.rotationQuaternion=new Quaternion();
 for(const {name,node} of rig.joints){if(!joints.has('mixamorig:'+name))joints.set('mixamorig:'+name,node);if(!/^cloth_|^half_/.test(name))also.push(node);}
 const lift={position:new Vector3(),rotation:new Vector3(),markAsDirty(){this.position.rotateByQuaternionToRef(anchor.rotationQuaternion,far);root.position.copyFrom(from).addInPlace(far);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,this.rotation.y,spun);spun.multiplyToRef(base,root.rotationQuaternion);root.markAsDirty();}};
 let climbing=false;const transfer=createRiderTransferPose(anchor,{lift,joints,also,bones:rig.joints,skirted:WAY});
 const seated=()=>{sit();root.markAsDirty();base.copyFrom(root.rotationQuaternion);from.copyFrom(root.position);lift.position.setAll(0);lift.rotation.setAll(0);};
 // The pose she stands in now, her soles on the ground, is where the way up begins and the way down ends.
 function stand(){p.read();p.hipsTo(p.hips.p.x,p.hips.p.y-Math.min(hull.low('LeftBoot'),hull.low('RightBoot')),p.hips.p.z);anchor.position.copyFrom(root.position);anchor.rotationQuaternion.copyFrom(root.rotationQuaternion);anchor.markAsDirty();root.markAsDirty();for(let i=0;i<rig.joints.length;i++)rig.joints[i].node.markAsDirty();transfer.capture();}
 stand();
 function climb(horse,dt){
  const t=horse.climbing,spot=horse.standing,down=horse.phase==='dismounting';saddle.computeWorldMatrix(true);
  if(!climbing){climbing=true;root.position.y=spot.y;if(!down)stand();else{anchor.rotationQuaternion.copyFrom(root.rotationQuaternion);}anchor.position.copyFromFloats(spot.x,spot.y,spot.z);anchor.markAsDirty();}
  // (every picture begins where she has been put for it. What was left of the one before was added to it until 2026-12-30: her root went off, seventy metres in the real game, and head and body with it out of
  // the picture, while everything that is told in the world, cape and sheath, stood on the horse)
  base.copyFrom(root.rotationQuaternion);from.copyFrom(root.position);lift.position.setAll(0);lift.rotation.setAll(0);
  transfer.apply(t,saddle,anchor.position,seated,down,0);
  // What carried her there goes into her hips, and her root stays where she has been put: what goes over from one pose into the next (body.js) is told from there, and so is her place in the picture.
  p.read();const h=p.hips;h.p.rotateByQuaternionToRef(root.rotationQuaternion,w);w.scaleInPlace(root.scaling.y).addInPlace(root.position);root.rotationQuaternion.multiplyToRef(h.q,turned);
  root.position.copyFrom(from);root.rotationQuaternion.copyFrom(base);root.markAsDirty();Quaternion.InverseToRef(base,back);back.multiplyToRef(turned,spun);p.fresh(h);p.set(h,spun.normalize());inside(w,x);p.hipsTo(x.x,x.y,x.z);
  // An arm that lets go of the saddle does not fly to her side.
  const most=STEP*Math.min(2,dt*30);for(const o of arms){const q=o.node.rotationQuaternion;if(o.on){const c=Math.min(1,Math.abs(Quaternion.Dot(o.q,q))),turn=2*Math.acos(c);if(turn>most){Quaternion.SlerpToRef(o.q,q,most/turn,q);o.node.markAsDirty();}}o.q.copyFrom(q);o.on=dt>0;}
 }
 const arms=['Left','Right'].flatMap(s=>['Shoulder','Arm','ForeArm','Hand'].map(n=>J(s+n))).filter(Boolean).map(j=>({node:j.node,q:new Quaternion(),on:false}));
 // ---- her cape on the way: it hangs on her side of the horse. X: its places in the world, three numbers each, from place `first` on (cloak.js hands it to the cloth, page/src/fur-cape/cloth.js). Seen from the line between
 // her hips and her neck nothing of it lies behind the horse: what the way there goes through is brought out of it, to that side where she is, the farther in the more; when she comes to be over the saddle it is let
 // go again: then it lies on the horse's back (rest).
 const H=new Vector3(),N=new Vector3(),beam=TRUNK.map(row=>row.slice()),back_=createHorseBack();
 function keep(X,first,count){
  if(what!=='climb'&&what!=='sit'||!saddle)return;const horse=riding(),t=what==='sit'?1:horse?.climbing??1,w=1-smooth(...FREE,t);if(w>0)bring(X,first,count,w);if(w<1&&back_.of(horse?.root??null,saddle)&&back_.read())rest(X,first,count,1-w);
 }
 keep.active=()=>((what==='climb'||what==='sit')&&!!saddle);
 // What comes down on the horse's back lies on it: from where it meets coat or saddle it goes on along them, away from her, as long as it is. first: so many places are in a row of the net (one row under the other, cloth.js);
 // its first LIES rows go with her chest. Up and down it follows the back in the same picture; along it it slides softly (slid: how far each place lies from where it would hang, to her left and ahead), as wool does on a coat.
 let slid=new Float64Array(0),asked=0,laidAt=-9,passed=0;const NEAR=.018,SOFT=.10;
 function rest(X,first,count,w){
  const m=saddle.getWorldMatrix().m,ll=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]),fresh=asked-laidAt>1||slid.length!==count*2,g=fresh?1:1-Math.exp(-passed/SOFT);if(slid.length!==count*2)slid=new Float64Array(count*2);laidAt=asked;
  {const n=p.hips.node.getWorldMatrix().m,x=n[12]-m[12],y=n[13]-m[13],z=n[14]-m[14];H.copyFromFloats((x*m[0]+y*m[1]+z*m[2])*ll,0,(x*m[8]+y*m[9]+z*m[10])*ll);}
  for(let c=0;c<first;c++){let lx=0,ly=0,lz=0,px=0,py=0,pz=0;for(let k=LIES*first+c,r=0;k<count;k+=first,r++){const i=k*3,o=k*2;
   const x0=X[i]-m[12],y0=X[i+1]-m[13],z0=X[i+2]-m[14],x=(x0*m[0]+y0*m[1]+z0*m[2])*ll,y=(x0*m[4]+y0*m[5]+z0*m[6])*ll,z=(x0*m[8]+y0*m[9]+z0*m[10])*ll;if(!r){lx=px=x;ly=py=y;lz=pz=z;continue;}
   const ex=x-lx,ey=y-ly,ez=z-lz;lx=x;ly=y;lz=z;let ax=px+ex,ay=py+ey,az=pz+ez;
   // how far it would lie from there: as high as the back has it, and as much farther out as it is long
   let tx=ax-x,tz=az-z;{let h=above(ay,back_.high(ax,az)+LAID);if(h>ay){const u=px-H.x,v=pz-H.z,f=.35+.65*smooth(-.12,.05,v)/* (behind her mostly straight back, beside her to the side) */,q=1/Math.sqrt(u*u*f*f+v*v+1e-6),dx=u*f*q,dz=v*q,a=Math.max(ex*dx+ez*dz,.02)/* (never quite plumb: what only just touches slides off softly) */;let far=0;
    for(let n=0;n<3;n++){const dy=h-py,room=ey*ey-dy*dy,s=room>0?Math.sqrt(a*a+room)-a:0;far=n?(far+s)/2:s;h=above(ay,back_.high(ax+dx*far,az+dz*far)+LAID);}tx+=dx*far;tz+=dz*far;}}
   slid[o]+=(tx-slid[o])*g;slid[o+1]+=(tz-slid[o+1])*g;ax=x+slid[o];az=z+slid[o+1];ay=above(ay,back_.high(ax,az)+LAID);
   px=ax;py=ay;pz=az;const gx=(ax-x)*w,gy=(ay-y)*w,gz=(az-z)*w;if(gx*gx+gy*gy+gz*gz<1e-10)continue;X[i]+=gx*m[0]+gy*m[4]+gz*m[8];X[i+1]+=gx*m[1]+gy*m[5]+gz*m[9];X[i+2]+=gx*m[2]+gy*m[6]+gz*m[10];}}
 }
 // the higher of the two, going over softly within NEAR: what comes down does not knock
 const above=(y,h)=>{const u=y-h;return u>=NEAR?y:u<=-NEAR?h:h+(u+NEAR)*(u+NEAR)/(4*NEAR);};
 function bring(X,first,count,w){
  const m=saddle.getWorldMatrix().m,ll=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]);
  const local=(node,out)=>{const n=node.getWorldMatrix().m,x=n[12]-m[12],y=n[13]-m[13],z=n[14]-m[14];return out.copyFromFloats((x*m[0]+y*m[1]+z*m[2])*ll,(x*m[4]+y*m[5]+z*m[6])*ll,(x*m[8]+y*m[9]+z*m[10])*ll);};
  local(p.hips.node,H);local(J('Neck').node,N);const ax=N.x-H.x,ay=N.y-H.y,az=N.z-H.z,aa=1/(ax*ax+ay*ay+az*az+1e-9);
  for(let i=first*3;i<count*3;i+=3){
   const x0=X[i]-m[12],y0=X[i+1]-m[13],z0=X[i+2]-m[14],x=(x0*m[0]+y0*m[1]+z0*m[2])*ll,y=(x0*m[4]+y0*m[5]+z0*m[6])*ll,z=(x0*m[8]+y0*m[9]+z0*m[10])*ll;if(z<beam[0][0]||z>beam.at(-1)[0])continue;
   let j=1;while(z>beam[j][0])j++;const A=beam[j-1],B=beam[j],k=(z-A[0])/(B[0]-A[0]),a=1/((A[1]+(B[1]-A[1])*k)+OFF),b=1/((A[2]+(B[2]-A[2])*k)+OFF),mid=A[3]+(B[3]-A[3])*k;
   let s=((x-H.x)*ax+(y-H.y)*ay+(z-H.z)*az)*aa;s=s<0?0:s>1?1:s;const dx=H.x+ax*s-x,dy=H.y+ay*s-y,dz=H.z+az*s-z,u=x*a,v=(y-mid)*b,du=dx*a,dv=dy*b,q=du*du+dv*dv+1e-9,h=u*du+v*dv,c=u*u+v*v-1,root2=h*h-q*c;if(root2<=0)continue;const out=(-h+Math.sqrt(root2))/q;if(out<=0||out>=1&&c>0)continue;
   // (how deep the way goes: a place whose way only grazes it stays, or the cloth would leap)
   const near=-h/q,deep=near<=0?-c:root2/q,g=(out>1?1:out)*w*smooth(0,.30,deep);X[i]+=(dx*m[0]+dy*m[4]+dz*m[8])*g;X[i+1]+=(dx*m[1]+dy*m[5]+dz*m[9])*g;X[i+2]+=(dx*m[2]+dy*m[6]+dz*m[10])*g;}
 }
 let what=null;const skirt={hold:0,lap:0,floor:0,behind:0},hands=['LeftHandMiddle1','RightHandMiddle1'].map(n=>J(n).node);
 return {
  skirt,get what(){return what;},keep,
  ask(state){const horse=riding?.();what=null;if(!horse||horse.crew){climbing=false;return false;}const phase=horse.phase;
   if(phase==='mounted')what='sit';else if(phase==='mounting'||phase==='dismounting')what='climb';else if(horse.whistling>0)what='whistle';if(what!=='climb'){climbing=false;for(const o of arms)o.on=false;}if(!what)return false;
   saddle=horse.saddle;if(what!=='whistle'&&!saddle){what=null;return false;}const k=what==='sit'?1:what==='climb'?1:0;skirt.hold=skirt.lap=k;state.plain=what!=='whistle';return true;},
  pose(dt){asked++;passed=dt;const horse=riding();if(what==='whistle'){p.read();p.keep();p.lay(whistle);p.mix(horse.whistling);return;}
   fitSeat(saddle);setLeathers(saddle,SADDLE.irons.up,SADDLE.irons.out);if(what==='sit')sit();else climb(horse,dt);
   // the back of her skirt comes to lie on the leather as she sits down
   const k=what==='sit'?1:smooth(.86,1,horse.climbing);skirt.behind=k;skirt.floor=on(0,SADDLE.cloth,-.10,w).y;},
  // the reins to her hands, when they are where they stay
  after(){if(what!=='sit'&&what!=='climb')return;const horse=riding();if(!horse?.reins)return;if(what==='climb'&&horse.climbing<.18)return;for(const n of hands)n.computeWorldMatrix(true);horse.reins(hands[0],hands[1]);},
  dispose(){anchor.dispose();back_.forget();saddle=null;},
 };
}
