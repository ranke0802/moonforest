// (copied from the comparison page by sync.sh: do not change here)
// jump.js : off the ground, through the air and down again. Nothing here runs by a clock: the push by how far the legs still reach the ground, the air by how fast she rises or falls (so it fits
// every height, and the second leap, which is a second drive with the other knee), the landing by how hard she came down. Upright all the way: with a skirt there is no somersault.
// Her left hand keeps the sheath (or the hilt in it); the right arm swings. Belt, sheath and a drawn sword hang from the warrior's hips: those are led along (carry()).
// see index.js for what comes in, kit.js for the tools.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix} from './kit.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
// One pose, degrees and metres. dy, dz: hips up, ahead; hip, back: how far pelvis and trunk (beyond the pelvis) lean ahead; turn: chest to the knee that leads; look: chin down;
// lead, trail: [thigh ahead, knee, foot stretched]; fore, rear: the arm across from the leading knee, and the other: [ahead of hanging, out to the side, elbow]
const P=(dy,dz,hip,back,turn,look,lead,trail,fore,rear)=>Float64Array.of(dy,dz,hip,back,turn,look,...lead,...trail,...fore,...rear),N=18;
export const JUMP_POSES=Object.freeze({
 // by the rise: 1 off the ground, 0 highest, -1 coming down
 air:[[1,P(.02,.02,3,0,5,-6,[60,70,32],[-13,6,33],[22,14,84],[-34,20,72])],[.8,P(.015,.02,8,7,10,-3,[88,100,26],[-11,8,33],[34,14,86],[-42,22,80])],[.25,P(0,.01,13,11,8,4,[88,102,22],[-5,24,32],[28,20,86],[-34,28,78])],[-.2,P(0,0,12,10,4,9,[72,88,20],[9,44,28],[18,32,74],[-14,38,70])],[-.62,P(0,0,8,8,1,13,[48,54,16],[3,32,24],[8,42,58],[-4,46,56])],[-1,P(0,0,6,7,0,14,[43,54,10],[1,17,30],[6,40,50],[-2,42,50])]],
 // the second leap: both arms thrown up ahead with it, at its top both knees drawn up tight, then all of it opens for the fall
 thrown:P(.02,.02,-1,-5,4,-7,[62,74,30],[-14,6,34],[52,22,46],[44,26,48]),tuck:P(0,.02,11,25,2,12,[98,124,18],[92,120,22],[18,26,80],[12,30,84]),
 // off a run: longer, the leg that pushed stays behind; coming down the foot ahead goes for the ground
 run:P(0,.01,4,4,2,0,[0,-8,0],[-12,8,0],[2,-2,2],[-6,-4,4]),
 crouch:P(-.16,-.02,21,15,0,-8,[40,70,0],[40,70,0],[-50,14,22],[-46,20,28]),crouchRun:P(-.07,0,8,6,2,-3,[40,70,0],[20,40,0],[-34,12,50],[-34,18,50]),
 // how far the leading and the other thigh stand out to their side (less than nothing: before her middle)
 splay:[-4,-1],
 // of the pelvis' lean only so much is done in the pelvis, the rest in the back: the skirt hangs from the pelvis
 pelvis:.45,
 // deepest, and as she stands up from it
 land:P(0,-.045,18,14,0,3,[0,0,0],[0,0,0],[16,36,50],[4,38,52]),stand:P(0,0,0,0,0,2,[0,0,0],[0,0,0],[2,14,18],[2,16,30])});
const UP=new Vector3(0,1,0);
export function create({kit,rig}){
 const J=n=>rig.joint(n),V3=()=>new Vector3(),Q4=()=>new Quaternion(),inv=q=>Quaternion.Inverse(q),K=JUMP_POSES;
 const way=(a,b)=>b.restP.subtract(a.restP).normalize(),across=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize(),M=new Matrix();
 const frame=(f,t)=>{const q=Q4(),l=across(t,f);Matrix.FromXYZAxesToRef(f,l,Vector3.Cross(f,l),M);Quaternion.FromRotationMatrixToRef(M,q);return q;};
 const about=(axis,deg)=>Quaternion.RotationAxis(axis,deg*D),at=(v,q)=>v.applyRotationQuaternion(q);
 const hips=J('Hips'),spine=['Spine','Spine1','Spine2'].map(J),neck=J('Neck'),head=J('Head'),FORE=[.35,.7,1];
 const legs=['Left','Right'].map((s,i)=>{const a=J(s+'UpLeg'),b=J(s+'Leg'),c=J(s+'Foot'),t=J(s+'ToeBase'),u=way(a,b),v=way(b,c);
  return {i,sg:i?-1:1,a,b,c,t,la:Vector3.Distance(a.restP,b.restP),lb:Vector3.Distance(b.restP,c.restP),fa:inv(frame(u,Z)).multiply(a.restQ),fb:inv(frame(v,Z)).multiply(b.restQ),toe:at(t.restP.subtract(c.restP),Quaternion.Identity()),
   spot:V3(),down:false,held:0,tip:0,stood:null,yaw:0};});
 const arms=['Left','Right'].map((s,i)=>{const a=J(s+'Arm'),b=J(s+'ForeArm'),c=J(s+'Hand'),m=J(s+'HandMiddle1'),x=J(s+'HandIndex1'),k=J(s+'HandPinky1'),f=way(c,m),t=across(way(k,x),f);
  return {i,sg:i?-1:1,collar:J(s+'Shoulder'),a,b,c,la:Vector3.Distance(a.restP,b.restP),lb:Vector3.Distance(b.restP,c.restP),size:Vector3.Distance(c.restP,m.restP),back:inv(frame(f,t)).multiply(c.restQ).normalize(),ua:way(a,b),ub:way(b,c)};});
 const all=[hips,...spine,neck,head,...legs.flatMap(l=>[l.a,l.b,l.c,l.t]),...arms.flatMap(a=>[a.collar,a.a,a.b,a.c])],was=new Map(all.map(j=>[j,{q:Q4(),l:Q4(),p:V3()}])),last=new Map(all.map(j=>[j,{q:Q4(),l:Q4(),p:V3()}])),born=new Map(all.map(j=>[j,{q:Q4(),l:Q4(),p:V3()}]));let from=was,kept=false;
 const note=to=>{for(const j of all){const o=to.get(j);o.q.copyFrom(j.q);o.p.copyFrom(j.p);o.l.copyFrom(j.node.rotationQuaternion);}};
 // ---- what is going on
 let w=0,legW=0,armW=0,on=false,lead=0,serial=null,twice=0,since=9,ran=false,pace=0,height=0,down=0,deep=.12,held=1,rolls=0,fresh=true,side=1,rest1=1;
 // how far she herself has gone since the picture before, seen from her (her root comes after the place the game gives her: a planted foot was carried along by 5 cm a picture while she crouched for a leap in the run)
 const top=(()=>{let n=hips.node;while(n.parent)n=n.parent;return n;})(),gone={x:0,z:0},stood=new Vector3(NaN,0,0);
 const goes=yaw=>{const p=top.position,k=1/(top.scaling.y||1),x=(p.x-stood.x)*k,z=(p.z-stood.z)*k,c=Math.cos(yaw),q=Math.sin(yaw);if(Math.abs(x)+Math.abs(z)<1){gone.x=x*c-z*q;gone.z=x*q+z*c;}else gone.x=gone.z=0;stood.copyFrom(p);};
 const now=new Float64Array(N),speed=new Float64Array(N),want=new Float64Array(N),ground={toe:.048,hip:.938,x:0,z:0};// how she stands at ease, taken from her while she does
 const to=(k,dt)=>{for(let i=0;i<N;i++){if(fresh){now[i]=want[i];speed[i]=0;continue;}const x=now[i]-want[i],m=(speed[i]+k*x)*dt,E=Math.exp(-k*dt);speed[i]=(speed[i]-k*m)*E;now[i]=want[i]+(x+m)*E;}fresh=false;};
 const pose=(p,k=1,add=false)=>{for(let i=0;i<N;i++)want[i]=add?want[i]+p[i]*k:p[i];},between=(a,b,k)=>{for(let i=0;i<N;i++)want[i]=mix(a[i],b[i],k);};
 const flying=u=>{const R=K.air;if(u>=R[0][0])return pose(R[0][1]);for(let i=1;i<R.length;i++)if(u>=R[i][0])return between(R[i][1],R[i-1][1],(u-R[i][0])/(R[i-1][0]-R[i][0]));pose(R.at(-1)[1]);};
 const fades=(v,goal,rate,dt)=>v+(goal-v)*(1-Math.exp(-rate*dt));
 // the warrior's own hips and right hand: from the one hang belt and sheath, from the other the drawn sword. led(): one of them moved as a stiff body, by `turn` about p0, which goes to p1.
 let his=null;const world=n=>{const line=[];for(let k=n;k&&k.name!=='__root__';k=k.parent)line.unshift(k);const q=Quaternion.Identity(),p=V3();let above=1;for(const k of line){p.addInPlace(at(k.position.scale(above),q));q.multiplyInPlace(k.rotationQuaternion);above*=k.scaling.x;}return {q,p,above};};
 // The clips turn that hand but never set its place in the forearm (joint-care.js took those tracks out): leave() puts it back before the next frame's pose. cast.js has to call it where the
 // warrior is let go of; as long as nobody does, the sword is not led and goes as the borrowed clip has it.
 let hooked=false;
 const back=()=>{if(his?.moved){his.hand.position.copyFrom(his.own);his.hand.markAsDirty();his.moved=false;}};
 function led(which,turn,p0,p1){
  if(his===null){const n=rig.body.saddle,find=x=>n?.getChildTransformNodes(false).find(k=>k.name.endsWith(':'+x)),h=find('Hips');his=h?{hips:h,hand:find('RightHand'),saddle:n}:false;if(his){let r=hips.node;while(r.parent)r=r.parent;his.root=r;his.own=his.hand.position.clone();}}
  if(!his)return;const node=his[which],fit=his.root.absoluteScaling.y/his.saddle.absoluteScaling.y,up=world(node.parent),B=inv(up.q),p=at(node.position.scale(up.above),up.q).addInPlace(up.p).scaleInPlace(1/fit),q=at(p.subtract(p0),turn).addInPlace(p1).scaleInPlace(fit).subtractInPlace(up.p);
  node.position.copyFrom(at(q,B).scaleInPlace(1/up.above));node.rotationQuaternion.copyFrom(B.multiply(turn).multiply(up.q).multiply(node.rotationQuaternion).normalize());node.markAsDirty();if(which==='hand')his.moved=true;
 }
 // what hangs from them, told where it is now: grasp.js asks for it, and so does the picture (a node already asked in this picture keeps its old place otherwise)
 const settle=()=>{if(!his)return;if(!his.line){his.line=[];for(let k=his.hand;k&&k!==his.saddle;k=k.parent)his.line.unshift(k);}for(const k of his.line){k.markAsDirty();k.computeWorldMatrix(true);}for(const k of [...his.hand.getDescendants(false),...his.hips.getChildren()].filter(k=>k.computeWorldMatrix&&!/mixamorig/.test(k.name))){k.computeWorldMatrix(true);if(k.parent===his.hips)for(const c of k.getDescendants(false))c.computeWorldMatrix?.(true);}};
 // a drawn sword in the air: held ready before her right side, as she stands with it; between that and where the borrowed pose has it, it goes in a sweep and never in one frame
 const READY={p:new Vector3(-.232,.985,.235),q:new Quaternion(.224,.431,.874,-.012).normalize()},sword={on:false,p1:V3(),q1:Q4(),p:V3(),q:Q4(),t:0};
 // the left hand on a drawn sword, seen from the right one
 let both=0,grab=0;const pair={on:false,p:V3(),q:Q4()},lies=(from,v,q)=>{const t=Q4();Quaternion.FromUnitVectorsToRef(from,v,t);return t.multiply(q);},qaOf=(l,U,lie)=>lies(at(l.ua,lie),U,lie.multiply(l.a.restQ)),qbOf=(l,F,lie)=>lies(at(l.ub,lie),F,lie.multiply(l.b.restQ));
 // where the ankle is when the ball of the foot lies on `ball`, its heel up by `tip` degrees
 const footAt=(l,tip,yaw=l.yaw)=>about(Y,yaw).multiply(about(X,tip)),ankleOver=(l,ball,q)=>ball.subtract(at(l.toe,q));
 function begin(s){
  const L=legs.map(l=>born.get(l.t).p);ran=s.moving||s.sprinting||pace>.25;fresh=!(w>.02);
  // off a run the foot that is on the ground pushes; standing, the left knee leads: the right arm goes up with it
  lead=ran?(L[0].y-L[1].y>.02?0:L[1].y-L[0].y>.02?1:L[0].z>L[1].z?0:1):0;side=lead?-1:1;twice=0;since=9;
  for(const l of legs){const t=born.get(l.t).p,c=born.get(l.c).p;l.spot.copyFrom(t);l.yaw=clamp(Math.atan2(t.x-c.x,t.z-c.z)/D-Math.atan2(l.toe.x,l.toe.z)/D,-20,20);l.down=!ran||l.i!==lead;l.held=l.down?1:0;l.left=l.down?0:9;/* (a leg that swings when she leaps has left the ground long ago: it was drawn back by 34 cm for a picture) */l.tip=0;l.lands=false;}
  if(fresh){// from how she is: no jump in anything
   pose(K.stand);for(let i=0;i<N;i++)now[i]=want[i],speed[i]=0;fresh=false;now[1]=0;rest1=1;}
 }
 return {
  poses:K,get w(){return w;},legs,ground,get now(){return now;},
  leave(){hooked=true;back();},rest(){back();sword.on=false;kept=false;from=was;w=legW=armW=0;on=false;fresh=true;serial=null;down=0;since=9;for(const l of legs)l.stood=null;},
  update(dt,s){
   const j=s.jump;if(!j||!(dt>0))return;goes(s.yaw);const acting=/attack|slash|judgment|plunge/.test(s.state)||s.plunge||s.ring,rolling=s.rollT!=null,air=s.airborne,crouch=j.phase==='crouch';
   const start=air&&!on,still=!air&&s.state==='idle'&&!s.moving&&!rolling&&!acting&&!s.back&&s.speed<.3;
   if(!air&&!on&&w<.001){// on the ground, and nothing of this here: remember how she stands
    pace=Math.min(1,(s.speed||0)/5);if(still&&s.landed>1){for(const l of legs){const o=l.stood??={ball:V3(),yaw:0};o.ball.copyFrom(l.t.p);const v=l.t.p.subtract(l.c.p);o.yaw=(Math.atan2(v.x,v.z)-Math.atan2(l.toe.x,l.toe.z))/D;}ground.hip=hips.p.y;ground.x=hips.p.x;ground.z=hips.p.z;}
    if(!sword.on){both=grab=s.holds?.[0]&&s.holds[1]?1:0;pair.on=false;if(both){const R=J('RightHand'),L=J('LeftHand'),B=inv(R.q);pair.p.copyFrom(at(L.p.subtract(R.p),B));pair.q.copyFrom(B.multiply(L.q));pair.on=true;}note(last);kept=true;return;}}
   kit.read();note(was);
   const kept0=kept;if(start){if(kept){for(const j of all){const a=born.get(j),b=last.get(j);a.q.copyFrom(b.q);a.p.copyFrom(b.p);a.l.copyFrom(b.l);}}else note(born);from=born;kept=false;begin(s);serial=j.doubleSerial;}
   if(!start&&air&&j.doubleSerial!==serial&&serial!==null){serial=j.doubleSerial;lead=1-lead;twice=1;since=0;for(const l of legs)l.down=false;}
   if(from===born&&(!air||acting||w>.995))from=was;const src=from;
   on=air;since+=dt;if(twice&&since>.2&&(j.vy??0)<-.4&&s.jump&&pace<.99)lead=0;side=fades(side,lead?-1:1,twice&&since>.2?13:24,dt);
   const lifted=j.height/(his?.root?.absoluteScaling.y??1);height=lifted;const flies=air&&!crouch,vy=j.vy??0,pushes=flies&&j.airTime<.066&&!twice,going=s.moving&&!air;
   if(flies)pace=fades(pace,Math.min(1,Math.hypot(j.dx,j.dz)/dt/5),12,dt);
   if(air){down=0;rolls=0;}else{if(down===0)deep=clamp(.05+.017*(j.landingSpeed||5),.08,.20)*(going?.55:1);down+=dt;}
   // how soon she is down
   const soon=flies&&vy<0?height/Math.max(.5,-vy):9,reach=flies&&!j.plunge?1-smooth(.02,.13,soon):0;
   // ---- how much of it is hers now
   const ends=!air&&(still?down>.62:down>.02);if(air&&!acting){w=fades(w,1,start&&ran?26:44,dt);armW=fades(armW,1,40,dt);legW=fades(legW,1,44,dt);}
   else if(acting||rolling){const k=rolling?26:34;w=fades(w,0,k,dt);armW=fades(armW,0,k+10,dt);legW=air&&!rolling?fades(legW,1,40,dt):fades(legW,0,k,dt);/* cutting in the air her legs stay together under the skirt */}
   else if(still&&down<.7){w=Math.min(w,1-smooth(.26,.66,down));armW=w;legW=down>.66?0:Math.max(legW,0);}
   else{w=fades(w,0,14,dt);armW=fades(armW,0,11,dt);legW=Math.min(legW,1-smooth(.03,.21,down));}
   if(!air&&(w<.004||ends&&still&&w<.02)&&legW<.004){w=legW=armW=0;if(!sword.on)return;}
   // ---- the pose
   if(crouch){pose(ran?K.crouchRun:K.crouch);to(ran?60:85,dt);}
   else if(flies){const u=pushes||twice&&since<.075?1.05:clamp(vy/6,-1,1);flying(u);if(twice){const T=smooth(.72,.42,u)*smooth(-.62,-.30,u),up=smooth(.45,.8,u);if(up>0)for(let i=0;i<N;i++)want[i]=mix(want[i],K.thrown[i],i<12?up*.6:up);if(T>0)for(let i=0;i<N;i++)want[i]=mix(want[i],K.tuck[i],T);}{const more=pace*(twice?smooth(.3,.8,Math.abs(u)):1);pose(K.run,more,true);if(u<-.6){const q=smooth(-.6,-1,u)*pace;want[6]=mix(want[6],28,q);want[7]=mix(want[7],24,q);want[9]=mix(want[9],-14,q);want[10]=mix(want[10],38,q);}}if(acting){want[6]=Math.min(want[6],44);want[7]=Math.min(want[7],72);want[9]=clamp(want[9],-4,16);want[10]=Math.min(want[10],44);}if(twice&&since<.07){want[12]=want[15]=-24;want[13]=want[16]=26;want[14]=want[17]=36;want[6]=14;want[7]=26;}to(pushes?38:twice&&since<.2?36:37,dt);}
   else{// down: knees and hips give at once, and come back slowly
    const t=Math.max(0,down-.012)/.12,give=t*Math.exp(1-t)+.10*smooth(.05,.15,down)*(1-smooth(.18,.42,down)),lean=smooth(0,.09,down)*(1-smooth(.13,.44,down));between(K.stand,K.land,lean);want[0]=-deep*give;if(going){const q=smooth(0,.13,down);want[6]=mix(24,-8,q);want[7]=mix(26,24,q);want[8]=mix(8,20,q);want[9]=mix(-14,28,q);want[10]=mix(40,92,q);want[11]=24;want[12]=26;want[13]=20;want[14]=80;want[15]=-20;want[16]=20;want[17]=74;}to(30,dt);now[0]=want[0];speed[0]=0;}
   const [dy,dz,,,turn,look]=now,f=side,hipP=now[2]*K.pelvis,backP=now[3]+now[2]*(1-K.pelvis);
   // ---- pelvis; belt, sheath and sword with it
   const H0=was.get(hips),Hs=src.get(hips),mid=V3();{const L=legs[0].spot,R=legs[1].spot,over=!air&&still?1-smooth(.36,.62,down):0;mid.copyFromFloats(mix(ground.x,(L.x+R.x)/2,over*.8),ground.hip+dy,mix(0,(L.z+R.z)/2-.05,over*.5)+dz);}
   if(crouch&&!ran){mid.x=mix(ground.x,(legs[0].spot.x+legs[1].spot.x)/2,.4);}
   const Hq=about(Y,-f*turn*.6).multiply(about(X,hipP)).multiply(hips.restQ),hq=Quaternion.Slerp(Hs.q,Hq,w).normalize(),hp=Vector3.Lerp(Hs.p,mid,w),turned=hq.multiply(inv(H0.q)).normalize();
   led('hips',turned,H0.p,hp);kit.shift(hp.subtract(H0.p));kit.set(hips,hq);const along=p=>at(p.subtract(H0.p),turned).addInPlace(hp),turned2=hq.multiply(inv(Hs.q)).normalize(),along2=p=>at(p.subtract(Hs.p),turned2).addInPlace(hp);
   // ---- trunk, neck, head: her eyes stay ahead
   spine.forEach((o,i)=>{const G=about(Y,f*turn*FORE[i]-f*turn*.6*(1-FORE[i])).multiply(about(X,hipP+backP*FORE[i])).multiply(o.restQ),own=rig.joints[o.parent].q.multiply(src.get(o).l);kit.set(o,Quaternion.Slerp(own,G,w).normalize());});
   {const G=about(Y,f*turn*.2).multiply(about(X,look)),H=Quaternion.Slerp(src.get(head).q,G.multiply(head.restQ),w).normalize(),lean=about(X,(hipP+backP)*.45+look*.5).multiply(neck.restQ);kit.set(neck,Quaternion.Slerp(rig.joints[neck.parent].q.multiply(src.get(neck).l),lean,w).normalize());kit.set(head,H);}
   kit.read();
   // ---- legs
   const ahead=Z.applyRotationQuaternion(hips.q.multiply(inv(hips.restQ))),face=about(Y,air?clamp(Math.atan2(ahead.x,ahead.z)/D,-75,75)*(1-w):0);
   for(const l of legs){
    const first=l.i===lead,o=l.sg*side*.5+.5,F=mix(now[9],now[6],o),Kn=Math.max(3,mix(now[10],now[7],o)),T=mix(now[11],now[8],o),S=l.a.p,W=src.get(l.c),out=l.sg*mix(K.splay[1],K.splay[0],o)*Math.min(1,Math.abs(F)/40+.25)*D;
    // in the air: from the hip joint, thigh and shin
    const u=new Vector3(Math.sin(out),-Math.cos(F*D),Math.sin(F*D)).normalize().applyRotationQuaternion(face),v=new Vector3(Math.sin(out)*.6,-Math.cos((F-Kn)*D),Math.sin((F-Kn)*D)).normalize().applyRotationQuaternion(face),knee=S.add(u.scale(l.la)),free=knee.add(v.scale(l.lb));
    let foot=face.multiply(about(Y,l.sg*5)).multiply(about(X,Kn-F+T)),ankle=free,bend=0,pole=knee.subtract(S.add(free).scaleInPlace(.5)).addInPlace(at(new Vector3(l.sg*.004,0,.03),face)),toe=null;
    const floor=ground.toe-height;
    if(crouch||pushes||l.held>.001&&flies&&vy>0){// ---- pushing off: the ball of the foot stays where it stands, the heel comes up as the leg runs out of length
     if(l.down){l.spot.x-=gone.x;l.spot.z-=gone.z;}
     const ball=new Vector3(l.spot.x,floor,l.spot.z),long=(l.la+l.lb)*.992,most=first&&flies?22:44;let tip=0,A=null,q=null;for(;tip<=most;tip+=2){q=footAt(l,tip);A=ankleOver(l,ball,q);if(Vector3.Distance(A,S)<=long)break;}
     if(l.down&&flies)tip=Math.max(tip,most*.9*smooth(-.05,.15,height));
     if(l.down&&flies&&(tip>most||first&&height>.05)){l.down=false;}
     if(l.down)l.left=0;else if(flies){l.left=(l.left??0)+dt;l.held=1-smooth(-.01,first?.085:.10,l.left);}l.tip+=clamp(Math.min(tip,most)-l.tip,-1100*dt,960*dt);q=footAt(l,l.tip);A=ankleOver(l,ball,q);const d=A.subtract(S),n=d.length();if(n>long)A=S.add(d.scale(long/n));
     const k=l.held;ankle=Vector3.Lerp(free,A,k);foot=Quaternion.Slerp(foot,q,k);bend=l.tip*k;pole=Vector3.Lerp(pole,new Vector3(Math.sin(l.yaw*D)*.6,0,1).scaleInPlace(.1),k);
    }else if(reach>0&&!acting||!air){// ---- coming down: toes first, then heels
     if(air){const early=l.soon=pace>.15?first:!first,o=l.stood,x=pace>.15?l.sg*.075:(o?o.ball.x:l.sg*.10)+(l.i?-.012:.062),z=pace>.15?(first?.20:-.12)*pace+.05:(o?o.ball.z:l.i?-.05:.07)+(l.i?-.04:.06);const near=Math.min(.05,soon)/dt,c=Math.cos(s.yaw),q=Math.sin(s.yaw);/* it comes to the ground as fast as the ground goes by */l.spot.copyFromFloats(x+(j.dx*c-j.dz*q)*near,ground.toe,z+(j.dx*q+j.dz*c)*near);l.yaw=o&&pace<=.15?o.yaw:l.sg*6;l.lands=true;l.step=0;l.tip=mix(l.tip,24,.4);l.held=early?reach:0;}
     else{l.tip=(l.pitch??24)*(1-smooth(l.soon?0:.05,l.soon?.075:.14,down));l.held=going&&!first?l.held*Math.exp(-dt*24):1;if(!l.lands){l.spot.copyFrom(was.get(l.t).p);l.lands=true;}/* the ground goes by under the foot, as fast as she goes on */l.spot.x-=gone.x;l.spot.z-=gone.z;}
     let ball=new Vector3(l.spot.x,air?Math.max(floor,-9):ground.toe,l.spot.z),yaw=l.yaw;
     if(!air&&still){// into her stand: first the one foot, then the other goes the little way there is
      const B=was.get(l.t).p,C=was.get(l.c).p,k=l.i?smooth(.50,.64,down):smooth(.33,.52,down),far=Math.hypot(B.x-l.spot.x,B.z-l.spot.z),y=(Math.atan2(B.x-C.x,B.z-C.z)-Math.atan2(l.toe.x,l.toe.z))/D;ball=new Vector3(mix(l.spot.x,B.x,k),mix(ground.toe,B.y,k)+Math.min(.05,far*.7)*Math.sin(Math.PI*k),mix(l.spot.z,B.z,k));yaw=mix(l.yaw,y,k);l.gone=k;}
     // one foot is down first (off a run the one ahead, else the long leg), the other a moment later
     if(!air&&l.over){const k=smooth(l.soon?-.006:-.04,l.soon?.03:.10,down);if(k<1)ball=Vector3.Lerp(l.over,ball,k);}
     const q=about(Y,yaw).multiply(about(X,l.tip));let A=ankleOver(l,ball,q);const d=A.subtract(S),n=d.length(),long=(l.la+l.lb)*(air?.968:.994);if(n>long)A=S.add(d.scale(long/n));
     const k=l.held;ankle=Vector3.Lerp(free,A,k);foot=Quaternion.Slerp(foot,q,k);bend=l.tip*k;pole=Vector3.Lerp(pole,new Vector3(Math.sin((yaw+l.sg*4)*D),0,1).scaleInPlace(.1),k);
    }
    // ---- to there, from where the borrowed pose has it
    const joints=!air&&!still||acting||rolling;let k=joints?1:legW,kr=joints?1:legW;if(!air&&still){k=1;kr=1-(l.gone??0);foot=Quaternion.Slerp(foot,W.q.multiply(inv(l.c.restQ)),l.gone??0);}
    const w0=src.get(l.b).p.subtract(src.get(l.a).p.add(W.p).scaleInPlace(.5)).normalize();
    const goal=k<1?Vector3.Lerp(flies?along2(W.p):W.p,ankle,k):ankle;if(k<1&&!air){goal.y=Math.max(goal.y,W.p.y,.10);}
    let G=Quaternion.Slerp(W.q,foot.multiply(l.c.restQ),k<1?k:1).normalize(),p=pole.normalize().scale(kr).addInPlace(w0.scale(1-kr)),d=goal.subtract(S);let far=d.length();d.scaleInPlace(1/far);far=Math.min(far,(l.la+l.lb)*.9985);
    p.subtractInPlace(d.scale(Vector3.Dot(p,d))).normalize();const cos=clamp((l.la*l.la+far*far-l.lb*l.lb)/(2*l.la*far),-1,1),ua=d.scale(cos).addInPlace(p.scale(Math.sqrt(1-cos*cos))),E=S.add(ua.scale(l.la)),ub=S.add(d.scale(far)).subtractInPlace(E).normalize();
    const front=across(at(Z,face).scale(.2).add(p),ua),fb=Vector3.Cross(Vector3.Cross(ua,front),ub).normalize(),qa=frame(ua,front).multiply(l.fa),qb=frame(ub,fb).multiply(l.fb),lie=(a,b,q)=>{const t=Q4();Quaternion.FromUnitVectorsToRef(a,b,t);return t.multiply(q);},a0=src.get(l.a),b0=src.get(l.b);
    let QA=Quaternion.Slerp(lie(b0.p.subtract(a0.p).normalize(),ua,a0.q),qa,kr).normalize(),QB=Quaternion.Slerp(lie(W.p.subtract(b0.p).normalize(),ub,b0.q),qb,kr).normalize();
    if(joints&&legW<1){// into a run, a roll, a cut: joint by joint, and no foot through the ground
     const la=inv(hips.q).multiply(QA),lb=inv(QA).multiply(QB),lc=inv(QB).multiply(G);QA=hips.q.multiply(Quaternion.Slerp(a0.l,la,legW)).normalize();QB=QA.multiply(Quaternion.Slerp(b0.l,lb,legW)).normalize();G=QB.multiply(Quaternion.Slerp(W.l,lc,legW)).normalize();kr=legW;}
    kit.set(l.a,QA);kit.set(l.b,QB);kit.set(l.c,G);
    if(flies){l.pitch=clamp(mix(Kn-F+T,l.tip,l.held),0,75);}
    if(flies)(l.over??=V3()).copyFrom(ankle.add(at(l.toe,foot))).y+=height;
    // the toes stay flat under a heel that is up
    const lie2=inv(l.c.restQ).multiply(about(X,-bend)).multiply(l.t.restQ);l.t.node.rotationQuaternion.copyFrom(Quaternion.Slerp(src.get(l.t).l,lie2,kr).normalize());l.t.node.markAsDirty();
    if(joints&&!air&&legW>0){kit.read();const low=Math.min(l.t.p.y-.036,l.c.p.y-.075);if(low<0){const g=l.c.p.clone();g.y-=low;kit.reach((l.i?'Right':'Left')+'UpLeg',g);}}
   }
   kit.read();
   // ---- the drawn sword
   const right=arms[1],armed=hooked&&!!s.holds?.[1]&&!s.drawing&&!s.inSheath;let shove=null;
   if(armed){const R=was.get(right.c),p1=along(R.p),q1=turned.multiply(R.q).normalize(),k=air&&!acting?armW:0,up=clamp(vy/6,-1,1)*k,ready=hq.multiply(inv(hips.restQ)).multiply(about(X,-hipP*.6-14*up)),P1=Vector3.Lerp(p1,at(READY.p.subtractFromFloats(0,ground.hip,0),about(X,hipP*.3)).addInPlace(hp).addInPlaceFromFloats(0,.05*up,.02*up),k),Q1=Quaternion.Slerp(q1,ready.multiply(READY.q),k).normalize();
    if(start||!sword.on){const b=kept0?born.get(right.c):{p:p1,q:q1};sword.p.copyFrom(start?b.p:p1);sword.q.copyFrom(start?b.q:q1);sword.p1.copyFrom(sword.p);sword.q1.copyFrom(sword.q);sword.on=true;sword.t=0;}
    if(air)sword.t=0;else sword.t+=dt;const cuts=/attack|slash|judgment|plunge/.test(s.state)||rolling||s.strikeT!=null||s.plunge;sword.cut=cuts?(sword.cut??0)+dt:0;const rate=cuts?sword.cut>.11?1e4:mix(62,150,smooth(0,.1,sword.cut)):air?48:mix(30,130,smooth(.20,.36,sword.t)),e=1-Math.exp(-dt*rate);
    Vector3.LerpToRef(sword.p1,P1,e,sword.p1);Vector3.LerpToRef(sword.p,sword.p1,e,sword.p);Quaternion.SlerpToRef(sword.q1,Q1,e,sword.q1);Quaternion.SlerpToRef(sword.q,sword.q1,e,sword.q);
    // no nearer to her shoulder than an elbow folds
    {const d=sword.p.subtract(right.a.p),n=d.length();if(n<.175)sword.p.addInPlace(d.scale((.175-n)/Math.max(n,.02)));}
    shove={turn:sword.q.multiply(inv(q1)).normalize(),p0:p1,p1:sword.p.clone(),far:clamp(Vector3.Distance(sword.p,P1)/.2+Math.acos(clamp(Math.abs(Quaternion.Dot(sword.q,Q1)),0,1))/.7,0,1)};led('hand',shove.turn,p1,sword.p);if(!air&&sword.t>.36)sword.on=false;}
   else sword.on=false;
   settle();
   {const yes=!!s.holds?.[0]&&!(air&&!acting);grab=!pair.on||!air&&!sword.on?+yes:clamp(grab+(yes?dt/.13:-dt/.10),0,1);both=smooth(0,1,grab);}if(both<.01&&!s.holds?.[0])pair.on=false;
   const gripAt=p=>shove?at(p.subtract(shove.p0),shove.turn).addInPlace(shove.p1):p,gripQ=q=>shove?shove.turn.multiply(q):q;
   // ---- arms
   rest1=air?fades(rest1,0,34,dt):fades(rest1,down>.09?1:0,13,dt);held=fades(held,s.inSheath&&!s.drawing?1:0,24,dt);const chest=spine[2],lie=chest.q.multiply(inv(chest.restQ));
   for(const l of arms){
    const S0=was.get(l.c),grips=s.holds?.[l.i]||l.i===1&&s.hilt;let U,Fo,HQ;
    const c0=Quaternion.Slerp(chest.q.multiply(src.get(l.collar).l),lie.multiply(l.collar.restQ),armW).normalize();kit.set(l.collar,c0);kit.read();const S=l.a.p;
    const reachTo=(goal,pole)=>{const d=goal.subtract(S);let far=d.length();d.scaleInPlace(1/far);far=clamp(far,Math.abs(l.la-l.lb)*1.05,(l.la+l.lb)*.998);const p=across(pole,d),cos=clamp((l.la*l.la+far*far-l.lb*l.lb)/(2*l.la*far),-1,1);U=d.scale(cos).addInPlace(p.scale(Math.sqrt(1-cos*cos)));Fo=d.scale(far).subtractInPlace(U.scale(l.la)).normalize();};
    let k=armW;
    const hilted=()=>{// a hilt in it: the hand goes with the hilt
     const own=l.i===1||s.holds?.[0],P=own?along(S0.p):null;let g,Q;if(own){g=gripAt(P);Q=gripQ(turned.multiply(S0.q)).normalize();if(l.i===0&&armed){const B=inv(sword.q);pair.p.copyFrom(at(g.subtract(sword.p),B));pair.q.copyFrom(B.multiply(Q));pair.on=true;}}else{g=at(pair.p,sword.q).addInPlace(sword.p);Q=sword.q.multiply(pair.q);}
     const e=was.get(l.b).p,m=was.get(l.a).p.add(S0.p).scaleInPlace(.5),aside=new Vector3(l.sg*.62,-.55,-.62),pole=own?Vector3.Lerp(at(e.subtract(m),turned).normalize(),aside,Math.max(shove?shove.far:0,armW,l.i?0:1-both)):aside;reachTo(g,pole);HQ=Q;};
    const blend=(go,k,out)=>{const U0=U,F0=Fo,Q0=HQ;go();if(k>=.999)return;const E=Vector3.Lerp(U0.scale(l.la),U.scale(l.la),k),H=Vector3.Lerp(U0.scale(l.la).add(F0.scale(l.lb)),U.scale(l.la).add(Fo.scale(l.lb)),k);H.x+=out*Math.sin(Math.PI*k);reachTo(S.add(H),E.subtract(H.scale(.5)));HQ=Quaternion.Slerp(Q0,HQ,k).normalize();};
    if(l.i===1&&grips||l.i===0&&both>.999){hilted();k=1;}
    else{const c=l.sg*side*-.5+.5,p=mix(now[15],now[12],c)*D,wide=l.i?0:1,o=(mix(now[16],now[13],c)+14*wide)*D,e=Math.min(96,mix(now[17],now[14],c)+6*wide)*D,f=p+e,yaw=about(Y,side*turn*.5);U=at(new Vector3(l.sg*Math.sin(o),-Math.cos(o)*Math.cos(p),Math.cos(o)*Math.sin(p)),yaw).normalize();Fo=at(new Vector3(l.sg*Math.sin(o)*(l.i?.45:.8),-Math.cos(f),Math.sin(f)),yaw).normalize();
     HQ=frame(Fo,new Vector3(-l.sg*.35,Math.sin(f),Math.cos(f))).multiply(l.back);
     if(l.i===0&&s.mouth&&rest1>.001)blend(()=>{// on the hilt in its sheath, or on the empty sheath's mouth: thumb along it, palm to her side (as carriage.js lays it)
      const dir=at(s.mouth.d,turned),m=along(s.mouth.p),n=across(at(new Vector3(-1,0,0),turned),dir),F=Vector3.Cross(dir,n).normalize(),h=-22*D,g=m.add(dir.scale(-.075+.155*held)).subtractInPlace(F.scale(l.size*.85)).subtractInPlace(n.scale(l.size*.42));
      reachTo(g,new Vector3(.55,-.25,-1));HQ=frame(F.scale(Math.cos(h)).add(dir.scale(Math.sin(h))),dir.scale(Math.cos(h)).subtract(F.scale(Math.sin(h)))).multiply(l.back);},rest1,.06);
     if(l.i===0&&both>.001&&pair.on){// from the drawn sword, or to it
      if(k<1){const a=Quaternion.Slerp(l.collar.q.multiply(src.get(l.a).l),qaOf(l,U,lie),k),b=Quaternion.Slerp(a.multiply(src.get(l.b).l),qbOf(l,Fo,lie),k);U=at(at(l.ua,inv(l.a.restQ)),a).normalize();Fo=at(at(l.ub,inv(l.b.restQ)),b).normalize();HQ=Quaternion.Slerp(b.multiply(src.get(l.c).l),HQ,k).normalize();}
      blend(hilted,both,.02);k=1;}}
    const qa=qaOf(l,U,lie),qb=qbOf(l,Fo,lie);
    if(l.i===1&&grips||l.i===0&&both>.999){const a0=was.get(l.a),b0=was.get(l.b);const own=l.i?Math.max(armW,shove?shove.far:0):0;kit.set(l.a,Quaternion.Slerp(lies(b0.p.subtract(a0.p).normalize(),U,a0.q).normalize(),qa,own).normalize());kit.set(l.b,Quaternion.Slerp(lies(S0.p.subtract(b0.p).normalize(),Fo,b0.q).normalize(),qb,own).normalize());kit.set(l.c,HQ.normalize());}
    else{kit.set(l.a,Quaternion.Slerp(l.collar.q.multiply(src.get(l.a).l),qa,k).normalize());kit.set(l.b,Quaternion.Slerp(l.a.q.multiply(src.get(l.b).l),qb,k).normalize());kit.set(l.c,Quaternion.Slerp(l.b.q.multiply(src.get(l.c).l),HQ,k).normalize());}
   }
  }};
}
