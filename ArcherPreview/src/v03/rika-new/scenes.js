// What the new Rika does with her body where the story poses the old one by hand (sit-pose.js, story-poses.js, elena-farewell.js): asleep in the wagon, pushing it up again, on her knees over
// Elena, an arm out before her. Those poses were fitted to steel legs of another length and to another reach: carried over they leave her in the boards, her hands beside what they hold and her
// short skirt over a raised knee. So the story only says here what it is about (told), and she does it with her own limbs, over whatever pose she is in. In play nothing of this runs.
//
//  const scenes=createScenes({rig,root,game,meshes,fit}); game(name): the old skeleton's joint (short name), where the story has it now; meshes: her drawn skins; fit(): her skirt (page/skirt-fit.js).
//  riding(): the horse; pets(): what a hand on an animal needs (pet-meeting.js); puppet(): the copy of the old skeleton on which sheath and belt hang (puppet.js).
//  scenes.told('sit',weight,doze) …: once a frame for as long as it goes on, by whoever poses the old one. ask(dt,state): before each picture (frame.js scene()): whether a scene has her, and what for.
//  adapt(): after her pose has been laid on her, before shoulders, arm limits and cloth (body.js).
// All in her model's own space (pose.js). Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {handTurns} from './page/src/grasp.js';
import {createHull,createPoser,PARTS} from './pose.js';
import {createRide} from './ride.js';
import {createThrown} from './thrown.js';
import {createTouch} from './touch.js';

// Her sheath when she is on her knees or on the ground: laid back past her hip, as a hand would (elena-farewell.js SHEATH_BACK). ASIDE: in the saddle it hangs a little farther out: its end lay up to 6 cm in the horse's flank.
const SHEATH=Object.freeze([-.30,-1,.34]),ASIDE=Object.freeze([-.87,-.44,.26]),NOTURN=Quaternion.Identity(),into=new Matrix(),ACROSS=Object.freeze(new Vector3(1,0,0)),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},mix=(a,b,k)=>a+(b-a)*k,smooth=v=>ease((v-.3)/.7);
const HIPS=Object.freeze({twist:'Hips',a:'RightUpLeg',b:'LeftUpLeg'}),CHEST=Object.freeze({twist:'Spine2',a:'RightArm',b:'LeftArm'});
const legs=(t,s,t2=[t[0],t[1],-t[2]],s2=[s[0],s[1],-s[2]])=>[['LeftUpLeg','LeftLeg',t],['LeftLeg','LeftFoot',s],['RightUpLeg','RightLeg',t2],['RightLeg','RightFoot',s2]];

// ---- asleep in the wagon: her back to the tailgate, her legs out along the boards, knees together and a little to one side, a hand on each thigh. Second: nodding.
export const SIT=Object.freeze([HIPS,['Hips','Spine',[1,-.20,0]],['Spine','Spine1',[1,-.18,0]],['Spine1','Spine2',[1,-.10,0],[1,-.04,0]],['Spine2','Neck',[1,-.02,0],[1,.16,0]],CHEST,
 ['Neck','Head',[1,.16,0],[.86,.56,.05]],['Head','HeadTop_End',[1,.02,0],[.66,.76,.08]],
 ...legs([.20,1,-.06],[-.10,1,0],[.20,1,.04],[-.10,1,0]),['LeftFoot','LeftToeBase',[.70,1,.26]],['RightFoot','RightToeBase',[.62,1,-.30]],
 ['LeftArm','LeftForeArm',[-1,.02,.22]],['RightArm','RightForeArm',[-1,.05,-.22]]]);
// hips: her hips' joint over the boards (old: the old one's); ankle: where each lies, over the boards [left, up, front of her hips]; hand: where on the thigh each wrist lies (share of its length,
// metres over the bone, to the outside); fingers: beside the thigh's own way [out of it, 1, left]; elbow, knee: to which side it goes.
export const SEAT=Object.freeze({old:.13,hips:.117,back:0,ankle:[[.064,.090,.754],[-.040,.090,.766]],knee:[[1,0,-.06],[1,0,.24]],hand:[[.52,.124,.016],[.60,.122,.010]],fingers:[[-.10,1,-.30],[-.10,1,.20]],elbow:[[-.5,-.7,.6],[-.5,-.7,-.6]]});

// ---- at the end of the boss: on both knees over Elena, sitting back a little, a hand before her lips, the other on her thigh; second: held down there, down on her heels, her weight on
// that hand, her head coming up against it.
export const KNEEL=Object.freeze([HIPS,['Hips','Spine',[1,.42,0],[1,1.10,0]],['Spine','Spine1',[1,.52,.02],[1,1.35,0]],['Spine1','Spine2',[1,.62,.03],[1,1.45,-.02]],['Spine2','Neck',[1,.70,.03],[1,1.30,-.04]],CHEST,['Neck','Head',[1,.92,.06],[1,.66,0]],['Head','HeadTop_End',[1,.80,.06],[1,.26,.02]],
 ...legs([-1,1.12,-.05],[0,-1,.02],[-1,1.12,.05],[0,-1,-.02]).map((r,i)=>i%2?r:[...r,[-1,1.26,i?.05:-.05]]),['LeftFoot','LeftToeBase',[-.10,-1,-.05]],['RightFoot','RightToeBase',[-.10,-1,.05]],
 ['LeftArm','LeftForeArm',[-1,.42,.20]],['RightArm','RightForeArm',[-1,.52,-.10]]]);
// back: how far behind their place her hips go (over her, held down); hand: the left one's place on its thigh (SEAT); floor: where the right one stands on the ground [left, front of her knees], how high its wrist.
export const FLOOR=Object.freeze({back:[0,.10],hand:[.56,.112,.014],fingers:[-.06,1,-.14],elbow:[[-.4,-.6,.8],[-.6,-.5,-.6]],prop:[-.17,.10,.100],over:[-.42,1,.20],flat:[.06,1,.22],reach:[.02,-.17,.14],behind:[.35,.75],/* how far her right hand bends from its forearm: over her, on the ground */bend:[30,60]});

// ---- writing a letter at the inn desk (chapter 1 home-letter, letter-night.js): seated on a wooden chair, torso leaning slightly forward over the desk, left hand steadying the sheet, right hand holding a quill.
// Second (a = glance 0..1): head turns gently toward Milona at her right-side doorway.
export const WRITE=Object.freeze([HIPS,['Hips','Spine',[1,.10,0]],['Spine','Spine1',[1,.12,0]],['Spine1','Spine2',[1,.14,0]],['Spine2','Neck',[1,.18,0],[1,.08,-.16]],CHEST,
 ['Neck','Head',[.96,.22,0],[.95,.05,-.38]],['Head','HeadTop_End',[.94,.22,0],[.95,.02,-.36]],
 ...legs([.02,1,-.04],[-.98,.08,0],[.02,1,.04],[-.98,.08,0]),['LeftFoot','LeftToeBase',[.12,1,.08]],['RightFoot','RightToeBase',[.12,1,-.08]],
 ['LeftArm','LeftForeArm',[-.60,.66,.44]],['RightArm','RightForeArm',[-.60,.66,-.44]]]);
// chair: seat height over the room floor; hips: hips joint height over the floor; feet: ankles on the floor [left, up, front]; write: wrists over the desk [left, up from floor, front]; journal: wrists on the opened journal to her left.
// Right hand is supinated into a natural tripod writing posture (pinky edge near paper, thumb-index web open upward) so a hand-attached quill rests cleanly between thumb, index and middle fingertips without piercing the hand.
export const PEN_GRIP=Object.freeze([34,-10,4,40,16,42,-2,2,46,20,66,5,-3,70,34,72,10,-8,72,36,30,-16,-29,12,10]);
export const DESK=Object.freeze({chair:.45,hips:.515,feet:[[.11,.095,.37],[-.11,.095,.36]],knee:[[1,0,.06],[1,0,-.06]],
 write:[[.21,.786,.47],[-.088,.842,.452]],journal:[[.28,.790,.46],[.02,.798,.47]],
 fingers:[[-.08,.99,-.08],[-.18,.88,.42]],journalFingers:[[-.08,.99,-.08],[-.22,.97,.12]],
 palm:[[-.18,-1,0],[.68,-.72,-.14]],journalPalm:[[-.18,-1,0],[.22,-1,0]],
 elbow:[[-.52,-.56,.64],[-.52,-.56,-.64]]});

// ---- both hands against the wagon, a foot before the other. Second: the hands over her shoulders.
export const PUSH=Object.freeze([HIPS,['Hips','Spine',[1,.34,0],[1,.22,0]],['Spine','Spine1',[1,.38,0],[1,.22,0]],['Spine1','Spine2',[1,.42,0],[1,.24,0]],['Spine2','Neck',[1,.44,0],[1,.26,0]],CHEST,['Neck','Head',[1,.22,0],[1,.02,0]],['Head','HeadTop_End',[1,.02,0],[1,-.16,0]]]);
// The wagon as it is set up again, measured on its model (tip 1: on its side; metres from its middle line, beside its middle where she pushes): [tip, where she stands, how high her hands are, where its
// side is there]. The old one's hands were half a metre short of it at the end, and in the canopy at the beginning.
export const WAGON=Object.freeze([[0,1.72,1.40,.86],[.15,1.78,1.42,1.275],[.25,2.09,1.45,1.59],[.333,2.49,1.45,1.99],[.4,2.78,1.45,2.28],[.5,3.16,1.45,2.66],[.6,3.79,1.45,3.29],[.667,4.19,1.42,3.68],[.7,4.35,1.38,3.82],[.75,4.55,1.32,4.00],[.8,4.69,1.25,4.13],[.9,4.85,1.10,4.28],[1,4.86,1.02,4.29]].map(Object.freeze));
// hips: how high and how far ahead; feet: ahead and behind at rest, a step begins when one is farther behind than `late`, takes `swing` seconds, `lift` high; palm: from the wrist to what it lies on, and how much more where
// the hands are low; pace: metres a second she goes after the wagon as it swings up.
export const STANCE=Object.freeze({hips:[.79,.02],wide:.105,ahead:.31,behind:-.34,late:-.40,swing:.20,lift:.085,palm:.075,low:.045,far:.49,pace:1.9,apart:.165,elbow:[[-1,-.25,.55],[-1,-.25,-.55]]});

// Her skirt on what she sits or kneels on: a strip that would hang through it leans out until its hem lies there. floor.y: its height in her model's space, along her own upright;
// floor.behind 0..1: the strips behind her are not led by her thighs (skirt-fit.js hold), they hang from the waist and lie down behind her.
// floor.tuck 0..1: she lies on her right hip: what is under it goes along floor.way (the world, level: the way of that thigh), it does not come out beside her.
const AIR=.010;
export function layOnFloor(cloth,root,hipsJoint,floor){
 const hips=hipsJoint.node,plumb=cloth.strips.map(s=>Quaternion.Inverse(hipsJoint.restQ).multiply(s.qa).normalize());
 const n=new Vector3(),at=new Vector3(),A=new Vector3(),B=new Vector3(),u=new Vector3(),o=new Vector3(),w=new Vector3(),to=new Vector3(),q=new Quaternion(),t=new Quaternion(),r=new Quaternion(),back=cloth.strips.map(s=>Quaternion.Inverse(s.bindB)),hung=cloth.update;
 const aim=(node,from,want)=>{Quaternion.FromUnitVectorsToRef(from,want,t);t.multiplyToRef(node.absoluteRotationQuaternion,r);Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,q);q.multiplyToRef(r,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();node.computeWorldMatrix(true);};
 // the way down to a height `drop` below, `long` metres long, leaning out
 const lean=(drop,long)=>{const c=clamp(drop/long,-1,1);return to.copyFrom(n).scaleInPlace(-c).addInPlace(A.copyFrom(o).scaleInPlace(Math.sqrt(1-c*c))).normalize();};
 cloth.update=(seconds,size)=>{hung(seconds,size);floor.after?.();if(!floor.on)return;
  n.copyFromFloats(0,1,0).rotateByQuaternionToRef(root.rotationQuaternion,n);at.copyFrom(n).scaleInPlace(floor.y*size).addInPlace(root.position);const level=Vector3.Dot(n,at)+AIR,h=p=>Vector3.Dot(n,p)-level;hips.computeWorldMatrix();
  for(let i=0;i<cloth.strips.length;i++){const s=cloth.strips[i];o.copyFromFloats(s.dx,0,s.dz).rotateByQuaternionToRef(root.rotationQuaternion,o);if(floor.tuck>0&&s.dx<-.05){Vector3.LerpToRef(o,floor.way,floor.tuck*Math.min(1,-s.dx*2.2),o);o.normalize();}if(floor.behind>0&&s.dz<-.3){const k=floor.behind;Quaternion.SlerpToRef(s.a.rotationQuaternion,plumb[i],k,s.a.rotationQuaternion);Quaternion.SlerpToRef(s.b.rotationQuaternion,s.rel,k,s.b.rotationQuaternion);Vector3.LerpToRef(s.b.position,s.keep,k,s.b.position);s.b.scaling.setAll(s.b.scaling.y+(1-s.b.scaling.y)*k);s.a.markAsDirty();s.b.markAsDirty();}
   s.a.computeWorldMatrix(true);s.b.computeWorldMatrix(true);
   let high=h(s.a.absolutePosition);s.b.absolutePosition.subtractToRef(s.a.absolutePosition,u);let long=u.length();if(h(s.b.absolutePosition)<0&&long>1e-4){u.scaleInPlace(1/long);aim(s.a,u,lean(high,long));s.b.computeWorldMatrix(true);}
   s.dirB.rotateByQuaternionToRef(back[i],w);w.rotateByQuaternionToRef(s.b.absoluteRotationQuaternion,w);w.normalize();long=s.L2*size*s.b.scaling.y;high=h(s.b.absolutePosition);if(high+Vector3.Dot(w,n)*long<0)aim(s.b,w,lean(high,long));}
 };return ()=>{cloth.update=hung;};
}

// The front of it on both thighs as she sits or kneels: how skirt-fit.js is to hold the hem while a scene has her (its own `lap` is made for a somersault and stands a hand's breadth off).
// [before her, the other strips]: snug: metres nearer to the legs than it is cut; mid, hem: how far middle and hem go with the thighs; long: metres farther down them; shut: drawn in between them.
export const LAP=Object.freeze({kneel:Object.freeze({snug:[.040,.012],mid:[.10,.25],hem:[1,1],long:[.080,.050],shut:[0,0]}),sit:Object.freeze({snug:[.050,.012],mid:[.06,.20],hem:[1,1],long:[.135,.080],shut:[0,0]}),ride:Object.freeze({snug:[.020,.010],mid:[.10,.30],hem:[.62,1],long:[.030,.030],shut:[0,0]})});

export function createScenes({rig,root,scene=root.getScene(),game,meshes=[],fit=()=>null,fingers=()=>null,riding=()=>null,pets=()=>null,puppet=()=>null,record=null,sole=.106}){
 const p=createPoser(rig),{J}=p,sit=p.rows(SIT),kneel=p.rows(KNEEL),push=p.rows(PUSH),write=p.rows(WRITE),penGrip=handTurns(rig,'Right',PEN_GRIP),say={sit:{on:false,w:0,a:0,b:0,c:0,d:0},push:{on:false,w:0,a:0,b:0,c:0,d:0},fall:{on:false,w:0,a:0,b:0,c:0,d:0},write:{on:false,w:0,a:0,b:0,c:0,d:0}};
 const hull=createHull(rig,meshes,{...PARTS,Seat:/^(Hips|LeftUpLeg|RightUpLeg)$/}),floor={on:false,y:0,behind:0,tuck:0,way:new Vector3(0,0,1),after:null},turned=new Quaternion(),way=[0,0,0];let unlaid=null,laps=null;
 // which way the hem is held: one of LAP, or null: the page's own
 const lapOf=way=>{const cloth=fit();if(!cloth?.HOLD||laps===way)return;own??=cloth.HOLD.lap;cloth.HOLD.lap=way??own;laps=way;cloth.cut();};let own=null;
 const v=new Vector3(),w=new Vector3(),x=new Vector3(),y=new Vector3(),spot=new Vector3(),back=new Quaternion(),flat=[0,0],skirt={hold:0,lap:0},dir=(o,out)=>out.copyFromFloats(o[2],o[0],o[1]);
 // a place of the world in her model's space, and the old skeleton's joints there
 const inside=(at,out)=>{at.subtractToRef(root.position,out);Quaternion.InverseToRef(root.rotationQuaternion,back);out.rotateByQuaternionToRef(back,out);return out.scaleInPlace(1/root.scaling.y);};
 const old=(name,out)=>{const n=game(name);if(!n)return null;n.computeWorldMatrix(true);return inside(n.getAbsolutePosition(),out);};
 // a hand laid on her own thigh: i 0 left; at: [share of the thigh, over the bone, outward]
 function onThigh(i,at,fingers,pole){const L=p.limbs[i?'RightUpLeg':'LeftUpLeg'],o=i?-1:1;p.fresh(L.B);L.B.p.subtractToRef(L.A.p,v);v.scaleToRef(at[0],w);w.addInPlace(L.A.p);v.normalize();x.copyFromFloats(0,1,0);x.subtractInPlace(v.scaleToRef(v.y,y)).normalize();/* out of the thigh, upward */w.addInPlace(x.scaleToRef(at[1],y));w.x+=at[2]*o;
  p.reach(i?'RightArm':'LeftArm',w,dir(pole,y));p.elbow(i);/* v: along the thigh */v.addInPlace(y.copyFrom(x).scaleInPlace(fingers[0]));v.x+=fingers[2];x.scaleInPlace(-1);p.hand(i,v,x);}
 const does={
  sit(o){if(!old('Hips',v))return;const size=root.scaling.y,boards=v.y-SEAT.old/size,z=v.z+SEAT.back;p.lay(sit,o.a);p.fresh(p.hips);p.hipsTo(v.x,boards+SEAT.hips/size,z);
   for(let i=0;i<2;i++){const a=SEAT.ankle[i];p.reach(i?'RightUpLeg':'LeftUpLeg',x.copyFromFloats(v.x+a[0],boards+a[1]/size,z+a[2]),dir(SEAT.knee[i],y));}p.knees();for(let i=0;i<2;i++)onThigh(i,SEAT.hand[i],SEAT.fingers[i],SEAT.elbow[i]);skirt.hold=skirt.lap=1;lapOf(LAP.sit);floor.on=true;floor.y=boards;floor.behind=1;},
  fall(o){const down=clamp(o.w),pressed=clamp(o.a),size=root.scaling.y,ground=(o.c-root.position.y)/size;old('RightHand',spot);p.fresh(p.hips);const hx=p.hips.p.x,hz=p.hips.p.z;p.lay(kneel,pressed);p.hipsTo(hx,p.hips.p.y,hz-mix(FLOOR.back[0],FLOOR.back[1],pressed));p.knees();
   // knees and the backs of her feet on the stone, both
   for(let n=0;n<2;n++){p.read();for(let i=0;i<2;i++){const L=p.limbs[i?'RightUpLeg':'LeftUpLeg'],knee=hull.low(i?'RightKnee':'LeftKnee'),boot=hull.low(i?'RightBoot':'LeftBoot'),far=Math.abs(L.C.p.z-L.B.p.z)+.08;Quaternion.RotationAxisToRef(ACROSS,clamp((boot-knee)/far,-.4,.4)*-1,back);back.multiplyToRef(L.B.q,turned);p.set(L.B,turned.normalize());}}
   p.read();const low=Math.min(hull.low('LeftKnee'),hull.low('RightKnee'),hull.low('LeftBoot'),hull.low('RightBoot'));p.hipsTo(p.hips.p.x,p.hips.p.y+ground-low,p.hips.p.z);p.fresh(J('RightLeg'));
   const knee=J('RightLeg').p,F=FLOOR.prop,F0=FLOOR.reach;w.copyFromFloats(hx+F[0],ground+F[2]/size,knee.z+F[1]);spot.x+=F0[0];spot.y+=F0[1];spot.z+=F0[2];Vector3.LerpToRef(spot,w,pressed,spot);p.reach('RightArm',spot,dir(FLOOR.elbow[1],y));
   for(let k=0;k<3;k++)way[k]=mix(FLOOR.over[k],FLOOR.flat[k],pressed);p.elbow(1);p.hand(1,dir(way,v),w.copyFromFloats(.5*(1-pressed),-1,.1*(1-pressed)),1,mix(FLOOR.bend[0],FLOOR.bend[1],pressed));onThigh(0,FLOOR.hand,FLOOR.fingers,FLOOR.elbow[0]);
   skirt.hold=skirt.lap=ease(down*1.6);lapOf(LAP.kneel);floor.on=true;floor.y=ground;floor.behind=mix(FLOOR.behind[0],FLOOR.behind[1],pressed);},
  push(o){const size=root.scaling.y,ground=(o.a-root.position.y)/size,W=wagonAt(o.b),high=clamp((W[1]-1)/.9);p.lay(push,high);p.fresh(p.hips);const S=STANCE;p.hipsTo(0,ground+S.hips[0],S.hips[1]);walk(ground,size);
   const ahead=Math.min(S.far,(o.c-W[2])/size-S.palm-S.low*clamp((1.25-W[1])/.23));for(let i=0;i<2;i++){const m=i?-1:1;p.reach(i?'RightArm':'LeftArm',w.copyFromFloats(m*S.apart,ground+W[1]/size,ahead),dir(S.elbow[i],y));p.hand(i,v.copyFromFloats(m*.04,1,.30),x.copyFromFloats(0,-.12,1));}},
  write(o){const size=root.scaling.y||1,k=clamp(o.w),glance=clamp(o.a),journal=clamp(o.b),writeT=o.d||0,writing=1-journal;
   // Lift root to the upstairs room floor so cullBody frustum sphere, hero-net distance, and cape height match her real position (otherwise main.js terrain-clamped actor.y leaves root 3 m below the room and Cut 3 culls her body).
   root.position.y=mix(root.position.y,o.c,k);root.computeWorldMatrix(true);
   const floorY=(o.c-root.position.y)/size;p.lay(write,glance);p.fresh(p.hips);p.hipsTo(0,floorY+DESK.hips/size,0);
   for(let i=0;i<2;i++){const f=DESK.feet[i];p.reach(i?'RightUpLeg':'LeftUpLeg',x.copyFromFloats(f[0]/size,floorY+f[1]/size,f[2]/size),dir(DESK.knee[i],y));}p.knees([1,1]);
   const swayX=Math.sin(writeT*2.8)*.006*writing,swayZ=Math.cos(writeT*1.9)*.0035*writing;
   for(let i=0;i<2;i++){const a0=DESK.write[i],a1=DESK.journal[i],wx=mix(a0[0],a1[0],journal)+(i?swayX:0),wy=mix(a0[1],a1[1],journal),wz=mix(a0[2],a1[2],journal)+(i?swayZ:0);
    p.reach(i?'RightArm':'LeftArm',w.copyFromFloats(wx/size,floorY+wy/size,wz/size),dir(DESK.elbow[i],y));p.elbow(i);
    const fd0=DESK.fingers[i],fd1=DESK.journalFingers[i],pl0=DESK.palm[i],pl1=DESK.journalPalm[i];
    p.hand(i,v.copyFromFloats(mix(fd0[2],fd1[2],journal),mix(fd0[0],fd1[0],journal),mix(fd0[1],fd1[1],journal)),x.copyFromFloats(mix(pl0[0],pl1[0],journal),mix(pl0[1],pl1[1],journal),mix(pl0[2],pl1[2],journal)),1,22);}
   if(penGrip&&writing*k>.001){const g=writing*k;for(const [node,q] of penGrip){Quaternion.SlerpToRef(node.rotationQuaternion,q,g,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();}}
   skirt.hold=skirt.lap=1;lapOf(LAP.sit);floor.on=true;floor.y=floorY+DESK.chair/size;floor.behind=1;},
 };
 // ---- her feet as she walks against it: each stands where it was set down until it is left behind, then it is carried ahead; one at a time.
 const feet=[0,1].map(()=>({at:new Vector3(),from:new Vector3(),near:new Vector3(),t:-1,high:0,goal:0})),outside=(q,out)=>{q.rotateByQuaternionToRef(root.rotationQuaternion,out);return out.scaleInPlace(root.scaling.y).addInPlace(root.position);};let walks=false,seconds=0,still=0;const stood=new Vector3();
 function walk(ground,size){const S=STANCE;still=walks&&Math.hypot(root.position.x-stood.x,root.position.z-stood.z)<.25*seconds?still+seconds:0;stood.copyFrom(root.position);
  // come to a halt with her feet together she sets one before the other again
  let to=null;if(still>.12&&feet[0].t<0&&feet[1].t<0){const a=inside(feet[0].at,v).z,b=inside(feet[1].at,v).z,k=a>=b?0:1;if(Math.max(a,b)<S.ahead-.12)to=feet[k];else if(Math.min(a,b)>S.behind+.14)to=feet[1-k];if(to){to.t=0;to.goal=to===feet[k]?S.ahead:S.behind;to.from.copyFrom(to.at);}}
  for(let i=0;i<2;i++){const o=feet[i],m=i?-1:1,home=x.copyFromFloats(m*S.wide,0,i?S.behind:S.ahead);inside(o.at,w);if(!walks||Math.abs(w.z)>1.2){outside(home,o.at);o.t=-1;inside(o.at,w);}
   if(o.t<0&&w.z<S.late&&(feet[1-i].t<0||feet[1-i].t>.7)){o.t=0;o.goal=S.ahead;o.from.copyFrom(o.at);}
   let up=0;if(o.t>=0){o.t=Math.min(1,o.t+seconds/S.swing);const k=ease(o.t);home.z=o.goal;outside(home,v);Vector3.LerpToRef(o.from,v,k,o.at);up=Math.sin(Math.PI*o.t)*S.lift;inside(o.at,w);if(o.t>=1)o.t=-1;}
   o.high=ground+up;o.near.copyFromFloats(w.x,ground+sole+up,w.z);flat[i]=o.t<0?1:.4;}
  // The soles as they are drawn: an ankle that does not bend so far has the heel off the ground.
  for(let n=0;n<3;n++){for(let i=0;i<2;i++)p.reach(i?'RightUpLeg':'LeftUpLeg',feet[i].near,x.copyFromFloats(i?-.12:.12,0,1));p.knees(flat);if(n<2){p.read();for(let i=0;i<2;i++)feet[i].near.y+=feet[i].high-hull.low(i?'RightBoot':'LeftBoot');}}walks=true;}
 const wall=[0,0,0];/* where she stands, how high, where its side is */
 function wagonAt(tip){let i=1;while(i<WAGON.length-1&&tip>WAGON[i][0])i++;const a=WAGON[i-1],b=WAGON[i],k=clamp((tip-a[0])/(b[0]-a[0]));for(let n=0;n<3;n++)wall[n]=mix(a[n+1],b[n+1],k);return wall;}
 // ---- what hangs at her hip goes where her hips go: the copy's are moved as hers were moved by the pose. way: where the sheath points then [up, front, left], or null: as it hangs.
 const q0=new Quaternion(),r0=new Quaternion(),p0=new Vector3(),p1=new Vector3(),q1=new Quaternion(),q2=new Quaternion(),q3=new Quaternion();
 const world=(q,at)=>{const h=p.hips;root.rotationQuaternion.multiplyToRef(h.q,q);h.p.rotateByQuaternionToRef(root.rotationQuaternion,at);at.scaleInPlace(root.scaling.y).addInPlace(root.position);};
 const place=(node,q,at)=>{const up=node.parent;up.computeWorldMatrix(true);if(at){Vector3.TransformCoordinatesToRef(at,up.getWorldMatrix().invertToRef(into),node.position);}Quaternion.InverseToRef(up.absoluteRotationQuaternion,q3);q3.multiplyToRef(q,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();};
 function before(){p.fresh(p.hips);world(q0,p0);}
 function gear(k=0,way=null){const copy=puppet(),hips=copy?.joint?.('Hips');if(!hips?.parent)return;p.fresh(p.hips);world(q1,p1);Quaternion.InverseToRef(q0,r0);q1.multiplyToRef(r0,q2);hips.computeWorldMatrix(true);
  hips.absolutePosition.subtractToRef(p0,v);v.rotateByQuaternionToRef(q2,v);v.addInPlace(p1);q2.multiplyToRef(hips.absoluteRotationQuaternion,q1);place(hips,q1,v);hips.computeWorldMatrix(true);
  const sheath=copy.body?.anchor;if(!way||!(k>0)||!sheath?.parent||!sheath.rotationQuaternion)return;sheath.computeWorldMatrix(true);Vector3.TransformNormalToRef(Vector3.DownReadOnly,sheath.getWorldMatrix(),v);v.normalize();dir(way,w).normalize();w.rotateByQuaternionToRef(root.rotationQuaternion,w);
  Quaternion.FromUnitVectorsToRef(v,w,q2);Quaternion.SlerpToRef(NOTURN,q2,Math.min(1,k),q2);q2.multiplyToRef(sheath.absoluteRotationQuaternion,q1);place(sheath,q1,null);}
 // ---- a hand on an animal (touch.js), over her own stance
 let touch=null;const pats={root},pat={hold:0,lap:0};
 const ride=createRide({scene,rig,root,poser:p,hull,riding,fingers});floor.after=()=>{ride.after();if(grips){grips=false;blade();}};
 // ---- thrown down, held by a foot, getting up (thrown.js). A drawn sword goes where her hand goes: its hilt lay in it before the pose, and lies in it when her arms are where they stay.
 const thrown=createThrown({root,poser:p,hull,inside,onThigh,old}),fist=J('RightHand'),q4=new Quaternion(),p4=new Vector3();let grips=false;
 const hand=(q,at)=>{p.fresh(fist);root.rotationQuaternion.multiplyToRef(fist.q,q);fist.p.rotateByQuaternionToRef(root.rotationQuaternion,at);at.scaleInPlace(root.scaling.y).addInPlace(root.position);};
 function blade(){const sword=puppet()?.body?.sword;if(!sword?.parent||!sword.rotationQuaternion)return;hand(q1,p1);Quaternion.InverseToRef(q4,r0);q1.multiplyToRef(r0,q2);sword.computeWorldMatrix(true);sword.absolutePosition.subtractToRef(p4,v);v.rotateByQuaternionToRef(q2,v);v.addInPlace(p1);q2.multiplyToRef(sword.absoluteRotationQuaternion,q1);place(sword,q1,v);sword.computeWorldMatrix(true);
  // its point on the ground, never in it: it lies loosely in her hand
  tip??=pointOf(sword);v.copyFrom(tip);const M=sword.getWorldMatrix();Vector3.TransformCoordinatesToRef(v,M,w);const at=sword.absolutePosition,least=thrown.floor*root.scaling.y+root.position.y+.012;if(w.y>=least)return;
  w.subtractToRef(at,v);const long=v.length(),y1=clamp((least-at.y)/long,-.98,.98),flatly=Math.hypot(v.x,v.z)||1e-6,k=Math.sqrt(1-y1*y1)/flatly;w.copyFromFloats(v.x*k,y1,v.z*k);Quaternion.FromUnitVectorsToRef(v.scaleInPlace(1/long),w,q2);q2.multiplyToRef(sword.absoluteRotationQuaternion,q1);place(sword,q1,null);sword.computeWorldMatrix(true);}
 // the point of the blade, in the sword's own measure
 let tip=null;function pointOf(sword){let low=0;sword.computeWorldMatrix(true).invertToRef(into);const back=into.clone();for(const m of [sword,...sword.getChildMeshes?.(false)??[]]){if(!m.getTotalVertices?.())continue;for(const c of m.getBoundingInfo().boundingBox.vectorsWorld??[]){Vector3.TransformCoordinatesToRef(c,back,w);if(w.y<low)low=w.y;}}return new Vector3(0,low,0);}
 function fallen(){unlaid??=fit()?layOnFloor(fit(),root,p.hips,floor):null;p.read();before();if(thrown.own.armed){hand(q4,p4);grips=true;}const size=root.scaling.y,cloth=fit(),down=thrown.down;thrown.pose(((stands??puppet()?.body?.ground??root.position.y)-root.position.y)/size);gear(clamp(down*1.4),SHEATH);
  if(cloth){lapOf(down>.02?LAP.sit:null);cloth.hold=thrown.skirt.hold;cloth.lap=thrown.skirt.lap;}floor.on=down>.35;floor.y=thrown.floor;floor.behind=smooth(down);
  floor.tuck=thrown.own.side;const L=p.limbs.RightUpLeg;p.fresh(L.B);L.B.p.subtractToRef(L.A.p,v);v.rotateByQuaternionToRef(root.rotationQuaternion,v);v.y=0;if(v.lengthSquared()>1e-6)floor.way.copyFrom(v.normalize());}
 let stands=null;
 const order=['push','fall','sit','write'],NONE=Object.freeze([false,false]);
 // Down (or up) until the lowest of her boots, and of her knees if they may, is on the ground.
 function settle(ground,knees){p.read();let low=Math.min(hull.low('LeftBoot'),hull.low('RightBoot'));if(knees)low=Math.min(low,hull.low('LeftKnee'),hull.low('RightKnee'));p.hipsTo(p.hips.p.x,p.hips.p.y+ground-low,p.hips.p.z);}
 function strokes(_rig,dt=0){const meet=pets();unlaid??=fit()?layOnFloor(fit(),root,p.hips,floor):null;p.read();before();if(touch)touch.low=0;const ground=root.position.y;meet.poseLater(dt,pats);const low=touch?.low??0,cloth=fit();gear(clamp(low*1.4),SHEATH);
  pat.hold=pat.lap=ease(low*1.5);if(cloth){lapOf(LAP.kneel);cloth.hold=pat.hold;cloth.lap=pat.lap;}floor.on=low>.3;floor.y=(ground-root.position.y)/root.scaling.y;floor.behind=FLOOR.behind[0]*smooth(low);}
 function mounted(_rig,dt=0){unlaid??=fit()?layOnFloor(fit(),root,p.hips,floor):null;const cloth=fit();if(ride.what==='whistle')lapOf(null);else if(cloth){lapOf(LAP.ride);cloth.hold=ride.skirt.hold;cloth.lap=ride.skirt.lap;}p.read();before();ride.pose(dt);gear(ride.what==='whistle'?0:ride.skirt.behind,ASIDE);floor.on=ride.what!=='whistle'&&ride.skirt.behind>0;floor.y=ride.skirt.floor;floor.behind=ride.skirt.behind;}
 function adapt(_rig,dt=0){
  skirt.hold=skirt.lap=0;floor.on=false;seconds=dt;unlaid??=fit()?layOnFloor(fit(),root,p.hips,floor):null;p.read();before();
  for(let i=0;i<order.length;i++){const o=say[order[i]];if(!o.on)continue;const k=clamp(o.w);if(k>.001){p.read();p.keep();does[order[i]](o);p.mix(k);}
   if(order[i]==='fall')settle((o.c-root.position.y)/root.scaling.y,k>.5);}
  gear(say.sit.on||say.write.on?1:clamp(say.fall.on?say.fall.w:0),say.sit.on||say.fall.on||say.write.on?SHEATH:null);if(!say.push.on)walks=false;const cloth=fit();if(cloth){cloth.hold=skirt.hold;cloth.lap=skirt.lap;}
  // told anew every frame
  say.sit.on=say.push.on=say.fall.on=say.write.on=false;
 }
 // (her hem is cut anew only when it is held in another way than in the frame before)
 const clear=()=>{floor.on=false;floor.tuck=0;walks=false;skirt.hold=skirt.lap=0;};
 return {
  poser:p,hull,skirt,say,ride,
  /** What the story does with her now: 'sit' weight, doze; 'push' weight, ground, tip of the wagon, her distance from its middle line; 'fall' down, pressed, barring, floor. */
  told(what,w,a=0,b=0,c=0,d=0){const o=say[what];if(!o)return;o.on=w>.001||(what==='fall'&&b>.001);o.w=w;o.a=a;o.b=b;o.c=c;o.d=d;},
  /** Where she stands to push it (metres from its middle line). */
  stands:tip=>wagonAt(tip)[0],
  /** How much of the way to (x, z) she goes in dt, of what the story would have (k): the wagon swings up faster than she walks. */
  pace(at,x,z,k,dt){const far=Math.hypot(x-at.x,z-at.z);return far>1e-6?Math.min(k,STANCE.pace*dt/far):k;},
  /** Her hands for an animal (pet-meeting.js), made when she first touches one. */
  touch(){return touch??=createTouch({rika:{rig,root,record,height:1.64},poser:p,hull});},
  thrown,get busy(){return say.sit.on||say.push.on||say.fall.on||say.write.on;},
  ask(dt,state){
   if(this.busy){state.plain=true;state.adapt=adapt;state.skirt=skirt;state.holds=NONE;state.hands=false;return true;}
   clear();if(ride.ask(state)){state.adapt=mounted;state.skirt=ride.skirt;state.holds=NONE;state.hands=false;return true;}
   if(pets()?.busy){state.adapt=strokes;return true;}
   if(thrown.ask(state.now,dt)){stands=state.ground;state.plain=true;state.adapt=fallen;state.skirt=thrown.skirt;state.holds=state.on=thrown.holds;state.hands=thrown.own.armed;return true;}
   lapOf(null);return false;},
  quiet(){clear();lapOf(null);},
  adapt,
  /** Her skirt as it hangs from itself for as long as fn takes (a picture of her standing while she rides). */
  loose(fn){const cloth=fit(),h=cloth?.hold??0,l=cloth?.lap??0,on=floor.on;if(cloth)cloth.hold=cloth.lap=0;floor.on=false;try{return fn();}finally{floor.on=on;if(cloth){cloth.hold=h;cloth.lap=l;}}},
  rest(){for(const o of Object.values(say))o.on=false;thrown.rest();grips=false;this.quiet();},
  dispose(){this.rest();unlaid?.();unlaid=null;ride.dispose();},
 };
}
