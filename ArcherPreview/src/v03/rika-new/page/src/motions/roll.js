// (copied from the comparison page by sync.sh: do not change here)
// roll.js : the roll of the old Rika (Dodge_Roll), brought down to the ground it goes over. Her clip has the body's way right, its height not: it hangs 10 to 30 cm in the air before and after, while
// her hands go through the ground. Here feet, hands, shoulders, back and seat carry her in turn; hands and feet stay where they stand; the skirt is closed round the thighs meanwhile (skirt-fit.js hold).
// See index.js for what comes in, kit.js for the tools. All heights in metres of the model, u: how far the roll is, 0..1 (1.467 s).
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),V=(x=0,y=0,z=0)=>new Vector3(x,y,z),table=rows=>u=>{const n=rows.length;if(u<=rows[0][0])return rows[0][1];if(u>=rows[n-1][0])return rows[n-1][1];let i=0;while(rows[i+1][0]<u)i++;
 // a smooth line through the points that never overshoots them (Fritsch, Carlson)
 const s=k=>k<0||k>n-2?null:(rows[k+1][1]-rows[k][1])/(rows[k+1][0]-rows[k][0]),m=k=>{const a=s(k-1),b=s(k);return a===null?b:b===null?a:a*b<=0?0:2*a*b/(a+b);},h=rows[i+1][0]-rows[i][0],t=(u-rows[i][0])/h,t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*rows[i][1]+(t3-2*t2+t)*h*m(i)+(-2*t3+3*t2)*rows[i+1][1]+(t3-t2)*h*m(i+1);};
export const ROLL=Object.freeze({
 // how much lower the body goes than the clip has it, while hands, head, back and seat are what touches the ground
 sink:table([[.33,.115],[.356,.13],[.39,.13],[.425,.15],[.459,.18],[.494,.14],[.528,.115],[.563,.205],[.58,.24],[.597,.255],[.632,.285],[.666,.293],[.701,.212],[.735,.14]]),
 // and, once the feet stand, how high the hips are over it
 hips:table([[.70,.155],[.735,.165],[.770,.24],[.804,.39],[.839,.54],[.873,.665],[.907,.76],[.942,.83],[.976,.88],[1,.90]]),
 // how far ahead the root still goes, metres of the world, from there to the end
 left:table([[.563,1.20],[.597,1.04],[.632,.89],[.666,.77],[.701,.67],[.735,.57],[.770,.45],[.804,.33],[.839,.24],[.873,.18],[.907,.13],[.942,.08],[.976,.02],[1,0]]),
 aside:20*D,// so far she comes up turned to her right, away from the sheath
 stance:[[-.012,-.034],[-.182,-.174]],toes:[2*D,-8*D],// where her feet stand when she is at ease again: to her left, ahead
 // the arms as they come round the knees (upper arm, forearm, hand, each in its parent's space): they go there from the ground by the shortest way, whatever the knees do meanwhile
 tuck:[[[-.0148,.349,-.5709,.7431],[.0579,.0318,-.3671,.9278],[0,0,0,1]],[[-.224,-.4672,-.1866,.8347],[.2404,.4769,-.282,.797],[.009,.5774,-.0053,.8164]]].map(a=>a.map(q=>new Quaternion(...q).normalize())),
 knees:[.385,.48,.066,.062],// from here to there her thighs come together: a knee no farther out than this from her middle (the clip has them a hand and a half apart while her back is down)
 rise:-.04,// getting up she keeps her knees together: so far outwards (of one) they point, with her feet a hand and a half apart
 apart:12*D,// on her back her left thigh is drawn up by so much more than the middle of both, her right one by so much less: one knee before the other, two legs from every side
 hands:[[.30,.40],[-.16,.40]],// where the palms go down, seen from her at u .425
});
// out of it into a run: how long the foot takes that goes ahead, how high it comes and how far its toes hang, and how far the heel of the other comes up as she goes over it; how fast what is left of a distance goes off in the air, and the hips to where the run has them
const OUT={step:.13,lift:.075,toes:26*D,air:.055,hips:.22,heel:34*D};
export function create({kit,rig,skirt=()=>null}){
 const J=kit.J,S=['Left','Right'],inv=q=>Quaternion.Inverse(q),up=(j)=>rig.joints[j.parent];
 const basis=(f,p)=>{const a=f.clone().normalize(),b=p.subtract(a.scale(Vector3.Dot(p,a))).normalize(),q=new Quaternion();Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(a,b,Vector3.Cross(a,b),new Matrix()),q);return q;},about=(ax,a)=>Quaternion.RotationAxis(ax,a),turned=(v,q)=>v.applyRotationQuaternion(q);
 const square=(p,f)=>p.subtract(f.scale(Vector3.Dot(p,f)));
 // ---- legs and arms: two bones each, their hinge as it is bound
 const limb=(s,i,arm)=>{const a=J(s+(arm?'Arm':'UpLeg')),b=J(s+(arm?'ForeArm':'Leg')),c=J(s+(arm?'Hand':'Foot')),t=J(s+(arm?'HandMiddle1':'ToeBase')),out=arm?V(0,0,-1):V(0,0,1),u=b.restP.subtract(a.restP).normalize(),v=c.restP.subtract(b.restP).normalize();
  return {i,s,arm,a,b,c,t,sg:i?-1:1,la:Vector3.Distance(a.restP,b.restP),lb:Vector3.Distance(b.restP,c.restP),fa:inv(basis(u,out)).multiply(a.restQ),fb:inv(basis(v,out)).multiply(b.restQ),rel:inv(b.restQ).multiply(c.restQ),w:0,lock:null,off:V(),pts:arm?null:[V(c.restP.x,0,c.restP.z-.05),V(t.restP.x,0,t.restP.z),V(t.restP.x,0,t.restP.z+.075),V(t.restP.x+.038,0,t.restP.z),V(t.restP.x-.038,0,t.restP.z),V(c.restP.x+.03,0,c.restP.z-.03),V(c.restP.x-.03,0,c.restP.z-.03)].map(p=>turned(p.subtract(c.restP),inv(c.restQ))),
   fingers:arm?['Index','Middle','Ring','Pinky','Thumb'].flatMap(f=>[1,2,3].map(n=>J(s+'Hand'+f+n)).filter(Boolean)):null};};
 const body=['Spine','Spine1','Spine2','Neck'].map(J);
 const legs=S.map((s,i)=>limb(s,i,false)),arms=S.map((s,i)=>limb(s,i,true));
 // brings the end to `to` (k of the way), the joint between towards `pole`; end: the turn of hand or foot in model space
 function solve(l,to,pole,k,end=null){
  kit.read();const A=l.a.p.clone(),B=l.b.p.clone(),C=l.c.p.clone(),was=l.c.q.clone(),T=Vector3.Lerp(C,to,k),d=T.subtract(A);let far=d.length()||1e-6;d.scaleInPlace(1/far);far=clamp(far,Math.sqrt(l.la*l.la+l.lb*l.lb+2*l.la*l.lb*Math.cos((l.arm?108:142)*D)),(l.la+l.lb)*.9985);
  const own=square(B.subtract(A),d),n=own.length(),P=square(pole,d);if(P.lengthSquared()<1e-6)P.copyFrom(own);P.normalize();const side=n>.004?Vector3.Lerp(own.scale(1/n),P,k):P;const p=square(side,d).normalize();
  const cos=clamp((l.la*l.la+far*far-l.lb*l.lb)/(2*l.la*far),-1,1),sin=Math.sqrt(1-cos*cos),u=d.scale(cos).add(p.scale(sin)).normalize(),E=A.add(u.scale(l.la)),W=A.add(d.scale(far)),v=W.subtract(E).normalize(),axis=Vector3.Cross(u,p).normalize();
  const lead=(from,want,q)=>{const r=new Quaternion();Quaternion.FromUnitVectorsToRef(from,want,r);return r.multiply(q);},qa=basis(u,p).multiply(l.fa),qb=basis(v,Vector3.Cross(axis,v)).multiply(l.fb);
  const a1=Quaternion.Slerp(lead(B.subtract(A).normalize(),u,l.a.q),qa,k),b1=Quaternion.Slerp(lead(C.subtract(B).normalize(),v,l.b.q),qb,k);kit.set(l.a,a1);kit.set(l.b,b1);kit.set(l.c,Quaternion.Slerp(was,end??b1.multiply(l.rel),k));kit.read();
 }
 const own=l=>[l.a,l.b,l.c].map(j=>j.node.rotationQuaternion.clone()),put=(l,q)=>[l.a,l.b,l.c].forEach((j,i)=>{j.node.rotationQuaternion.copyFrom(q[i]);j.node.markAsDirty();}),between=(a,b,k)=>a.map((q,i)=>Quaternion.Slerp(q,b[i],k));
 // a hand too near its shoulder for the elbow goes farther out over the ground, not into it
 const away=(l,to)=>{const A=l.a.p,m2=l.la*l.la+l.lb*l.lb+2*l.la*l.lb*Math.cos(106*D),h=to.y-A.y,r=Math.hypot(to.x-A.x,to.z-A.z),want=Math.sqrt(Math.max(0,m2-h*h));if(r>=want)return to;const x=(to.x-A.x)+l.sg*.05,z=to.z-A.z+.03,n=Math.hypot(x,z)||1;to.x=A.x+x/n*want;to.z=A.z+z/n*want;return to;};
 const flat=(l,yaw)=>about(Y,yaw).multiply(l.c.restQ);
 const low=l=>Math.min(...l.pts.map(p=>turned(p,l.c.q).y+l.c.p.y));
 const heading=l=>{const f=turned(l.pts[1].subtract(l.pts[0]),l.c.q);return Math.atan2(f.x,f.z);},lies=l=>{const f=turned(l.pts[1].subtract(l.pts[0]),l.c.q);return smooth(.25,.6,Math.hypot(f.x,f.z)/(f.length()||1));};/* (a foot that points straight down has no heading) */
 // ---- where she stands in the world
 let root=null,saddle=null,anchor=null,belt=null,sword=null,rel=null,keptS=null,grown=1;const find=()=>{if(root)return;let n=J('Hips').node;while(n.parent)n=n.parent;root=n;const sc=root.getScene();saddle=rig.body.saddle;anchor=rig.body.anchor;belt=rig.body.harness;sword=rig.body.sword;};
 const world=p=>turned(p.scale(root.scaling.x),root.rotationQuaternion).add(root.position),model=p=>turned(p.subtract(root.position),inv(root.rotationQuaternion)).scale(1/root.scaling.x);
 const down=glide(45),veer={x:0,v:0,to(dt,k=13){const m=(this.v+k*this.x)*dt,e=Math.exp(-k*dt);this.v=(this.v-k*m)*e;return this.x=(this.x+m)*e;}},closed=glide(16);const same=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.z-b.z)+Math.abs(a.w-b.w)<1e-5;let last=null,fists=null,over=1,entry=null,before=null,feetYaw=0,hung=null,fresh=true,u=null,out=9,yaw=null,busy=false,plants=null,feet=null,trail=V(),goes=null,stood=0,floor_=0;
 function clear(){rel=fists=null;for(const l of [...legs,...arms]){l.w=0;l.lock=l.stay=l.soft=l.go=null;l.off.setAll(0);}goes=null;plants=feet=last=null;}
 // ---- out of the roll into a run. She is in a crouch with both feet on the ground, and the run has one of them well ahead already, on the ground. That one goes there through the air; the other pushes her off from where it
 // stands, its heel coming up over the ball, until the run lifts it. What is left of a distance goes off in the air. (Both went over the ground with her, 20 and 37 cm.)
 const inRoot=q=>inv(root.rotationQuaternion).multiply(q),deepest=(l,e,rigid=true)=>Math.min(...l.pts.map((p,n)=>n===2&&!rigid?9:turned(p,e).y));
 function setOff(more){kit.read();const front=legs[0].c.p.z>legs[1].c.p.z?0:1;for(const l of legs){const f=turned(l.pts[1].subtract(l.pts[0]),l.turn),air=low(l)-floor_-more>(l.i===front?.11:.05);
   l.go={m:air?'air':l.i===front?'step':'stand',t:0,at:l.at.clone(),turn:l.turn.clone(),ball:l.at.add(turned(l.pts[1],l.turn).scale(root.scaling.x)),yaw:Math.atan2(f.x,f.z),heel:0,d:null,r:null};}}
 // the ball of the foot stays at its place in the world, the heel comes up as far as the leg asks for
 function onBall(l,G,yw,dt){const b=model(G.ball),ax=V(Math.cos(yw),0,-Math.sin(yw)),base=flat(l,yw),most=(l.la+l.lb)*.985,at=a=>{const e=about(ax,a).multiply(base),r=turned(l.pts[1],e),to=V(b.x-r.x,floor_-deepest(l,e,false),b.z-r.z);return {e,to,far:Vector3.Distance(to,l.a.p)};},far=at(0).far;
  let a=0,end=false;if(far>most){let lo=0,hi=50*D;end=at(hi).far>most;for(let n=0;n<7;n++){const m=(lo+hi)/2;if(at(m).far>most)lo=m;else hi=m;}a=hi;}const past=(l.a.p.x-b.x)*Math.sin(yw)+(l.a.p.z-b.z)*Math.cos(yw);a=Math.max(a,24*D*smooth(.93*most,most,far),OUT.heel*smooth(-.02,.30,past));G.heel=Math.max(a-6*D,G.heel+(a-G.heel)*(1-Math.exp(-dt*50)));return {...at(G.heel),end,base};}
 // own: how high the run has the sole over the ground
 function goOn(l,c,q,own,more,dt,yaw,strolls){const G=l.go,P=V(c.x,c.y-more+Math.max(0,-own),c.z),pole=l.b.p.subtract(l.a.p.add(c).scale(.5)),toe=l.t.node.rotationQuaternion.clone();let to=P,e=q,base=null;G.t+=dt;
  if(G.m==='stand'){const r=onBall(l,G,G.yaw-yaw,dt);({to,e,base}=r);const W=world(c),swings=G.W&&dt>0?Math.hypot(W.x-G.W.x,W.z-G.W.z)/dt>1.6:false;G.W=W;/* (a slow walk hardly lifts them) */if(G.t>.045&&(own>.012||strolls&&swings)||r.end||G.t>.26){/* (in the first pictures its height is the roll's) */G.m='air';G.t=0;G.d=turned(to.subtract(P),root.rotationQuaternion);G.r=root.rotationQuaternion.multiply(e.multiply(inv(q))).multiply(inv(root.rotationQuaternion));}}
  else if(G.m==='step'){const x=Math.min(1,G.t/OUT.step),k=smooth(0,1,x),f=turned(l.pts[1].subtract(l.pts[0]),q),yw=Math.atan2(f.x,f.z);to=Vector3.Lerp(model(G.at),P,k);to.y+=OUT.lift*Math.sin(Math.PI*x);e=about(V(Math.cos(yw),0,-Math.sin(yw)),OUT.toes*Math.sin(Math.PI*Math.min(1,x*1.2))*(1-x)).multiply(Quaternion.Slerp(inRoot(G.turn),q,k));if(x>=1)G.m='free';}
  else if(G.m==='air'){const k=Math.exp(-G.t/OUT.air)*(1-smooth(.12,.24,G.t)),R=root.rotationQuaternion;G.d??=turned(model(G.at).subtract(P),R);G.r??=G.turn.multiply(inv(R.multiply(q)));to=P.add(turned(G.d,inv(R)).scale(k));to.y+=Math.max(0,Math.min(.05,.3*Math.hypot(G.d.x,G.d.z))*Math.sin(Math.PI*Math.min(1,G.t/.18))-Math.max(0,own));e=inv(R).multiply(Quaternion.Slerp(Quaternion.Identity(),G.r,k)).multiply(R).multiply(q);if(k<=0)G.m='free';}
  if(!base){const deep=deepest(l,e,!(own<.03))+to.y-floor_;if(deep<0)to.y-=deep;}
  if(G.m!=='free'||Math.abs(more)>1e-4||own<0){solve(l,to,pole.length()>.02?pole:Z,1,e);const n=l.t.node;if(base){kit.set(l.t,base.multiply(inv(l.c.restQ)).multiply(l.t.restQ));}const want=base?n.rotationQuaternion.clone():toe;n.rotationQuaternion.copyFrom(Quaternion.Slerp(l.toe??want,want,1-Math.exp(-dt*32)));n.markAsDirty();kit.read();}}
 const close={k:0,at:null,pole:null},st={sink:0,A:0,B:0,C:0};
 function rest(){u=null;out=9;yaw=null;busy=false;down.set(0);veer.x=veer.v=0;closed.set(0);clear();if(saddle)saddle.rotationQuaternion?.copyFromFloats(0,0,0,1);const f=skirt();if(f)f.hold=0;}
 function update(dt,s){
  const on=s.state==='dodge'&&s.rollT!=null;
  if(on){if(u===null||s.rollT<u-.2){clear();out=0;if(!busy){fresh=true;entry=before;}else entry=null;busy=true;}u=s.rollT;out=0;}else if(busy){out+=dt;u=null;if(out>.45&&Math.abs(veer.x)<.002&&closed.x<.004){rest();if(s.belt)saddle.rotationQuaternion?.copyFrom(s.belt.q);yaw=s.yaw;return;}}
  if(!busy){yaw=s.yaw;before=arms.map(own);return;}
  find();kit.read();
  // ---- she turns into her way, she does not jump into it
  if(yaw!==null&&out<.4)veer.x+=wrap(yaw-s.yaw);yaw=s.yaw;const v=veer.to(dt)-(s.state==='dodge'&&s.rollT!=null?ROLL.aside*smooth(.56,.67,s.rollT)*(1-smooth(.76,.93,s.rollT)):0);saddle.rotationQuaternion??=new Quaternion();Quaternion.RotationAxisToRef(Y,v,saddle.rotationQuaternion);
  // (run.js turns belt and sheath with her hips: a turn of the saddle and a shift with it. The turn was written over here and the shift stayed: she stood up to 5 cm beside herself till .45 s after a roll and was back in one picture)
  const hung_=s.belt??null;if(hung_)saddle.position.subtractInPlace(hung_.p);
  Quaternion.RotationAxisToRef(Y,s.yaw+v,root.rotationQuaternion);
  const t=u??1,far=Math.abs(wrap(feetYaw-s.yaw)),gone=on?1:1-smooth(mix(.10,0,smooth(20*D,60*D,far)),mix(.32,.16,smooth(20*D,60*D,far)),out);
  // ---- how low
  const feetLow=Math.min(low(legs[0]),low(legs[1])),A=on?smooth(.02,.10,t)*(1-smooth(.325,.36,t))+smooth(.93,.99,t):1-smooth(0,.30,out),C=on?smooth(.70,.75,t)*(1-smooth(.93,.99,t)):0,B=on?smooth(.325,.36,t)*(1-smooth(.70,.75,t)):0,hips=J('Hips').p.y;
  if(fresh){down.set(Math.max(0,feetLow));fresh=false;}let dy=-A*down.to(Math.max(0,feetLow),dt)-B*ROLL.sink(t)+C*(ROLL.hips(t)-hips);st.sink=dy;st.A=A;st.B=B;st.C=C;st.t=t;
  {if(on)trail.copyFromFloats(saddle.position.x,0,saddle.position.z);const k=on?1-smooth(0,.10,t):1,e=on?0:1-smooth(0,.20,out);saddle.position.x=saddle.position.x*k-trail.x*e;saddle.position.z=saddle.position.z*k-trail.z*e;}// (run.js lets her trail a little behind her place; in the roll that would be a hand's breadth. From its end on she trails as she runs: her hips had the run's whole speed from one frame to the next)
  const scale=root.scaling.x;grown=saddle.parent.absoluteScaling?.y||1;
  // as she runs on, her hips go over from where the roll has them to where the run has them; her feet know nothing of what they are higher (more)
  for(const n of [saddle.parent.parent,saddle.parent,saddle])n?.computeWorldMatrix(true);const high=hips+(saddle.getAbsolutePosition().y-rig.body.ground)/scale+dy;if(on)goes=null;else if(goes||s.moving&&feet&&!s.ring){goes??={t:0,from:stood};goes.t+=dt;}
  const more=goes?(goes.from-high)*(1-smooth(0,OUT.hips,goes.t)):0;stood=high+more;st.sink=dy+=more;saddle.position.y+=dy*scale/grown;{for(const n of [saddle.parent.parent,saddle.parent,saddle])n?.computeWorldMatrix(true);root.position.copyFrom(saddle.getAbsolutePosition());}/* (the saddle keeps what was added, and she is put on it anew each frame) */if(hung_){const V0=saddle.rotationQuaternion;saddle.position.addInPlace(turned(hung_.p,V0));saddle.rotationQuaternion=V0.multiply(hung_.q);saddle.computeWorldMatrix(true);}const floor=(rig.body.ground-root.position.y)/scale;floor_=floor;
  // ---- head tucked between the arms
  {const k=smooth(.40,.50,t)*(1-smooth(.68,.78,t))*(on?1:0);if(k>0){for(const [n,a] of [['Neck',13*D],['Head',12*D]]){const j=J(n),side=turned(X,J('Spine2').q.multiply(inv(J('Spine2').restQ)));kit.turn(j,side,a*k);kit.read();}}}
  // ---- sitting up, her back lengthens before her legs take over
  {const k=on?smooth(.68,.75,t)*(1-smooth(.80,.93,t)):0;if(k>0)for(const [n,a] of [['Spine',-9*D],['Spine1',-8*D],['Spine2',-5*D],['Head',8*D]]){const j=J(n),side=turned(X,J('Spine2').q.multiply(inv(J('Spine2').restQ)));kit.turn(j,side,a*k);kit.read();}}
  // ---- feet
  if(on&&!feet&&t>=.57){const e=ROLL.left(t),way=V(Math.sin(s.yaw)*s.rollWay.z+Math.cos(s.yaw)*s.rollWay.x,0,Math.cos(s.yaw)*s.rollWay.z-Math.sin(s.yaw)*s.rollWay.x),q=about(Y,s.yaw),end=V(root.position.x,0,root.position.z).add(way.scale(e));
   feetYaw=s.yaw;feet=ROLL.stance.map(([x,z])=>end.add(turned(V(x,0,z).scale(scale),q)));}
  // while she is over her hands and on her back her thighs lie side by side (the skirt lies close on them, skirt-wrap.js)
  {const k=on?smooth(ROLL.knees[0],ROLL.knees[1],t)*(1-smooth(.66,.72,t)):0;if(k>0){kit.read();const h=J('Hips'),R0=turned(X,h.q.multiply(inv(h.restQ))),m=legs[0].a.p.add(legs[1].a.p).scale(.5);for(const l of legs){const d=l.b.p.subtract(l.a.p).normalize(),x=Vector3.Dot(d,R0),want=clamp((l.sg*ROLL.knees[2]-Vector3.Dot(l.a.p.subtract(m),R0))/l.la,-.5,.5);if((x-want)*l.sg<=0)continue;const to=x+(want-x)*k,p=square(d,R0).normalize().scale(Math.sqrt(1-to*to)).add(R0.scale(to)),ax=Vector3.Cross(d,p),n=ax.length();if(n>1e-5)kit.turn(l.a,ax.scale(1/n),Math.asin(Math.min(1,n)));}kit.read();
   // and her boots beside each other, not in each other: the thigh turned about its own length by as much as the ankle lacks
   for(const l of legs){const u=l.b.p.subtract(l.a.p).normalize(),r=square(l.c.p.subtract(l.b.p),u),x=Vector3.Dot(l.c.p.subtract(m),R0)*l.sg,g=Vector3.Dot(Vector3.Cross(u,r),R0)*l.sg;if(x>=ROLL.knees[3]||Math.abs(g)<.08)continue;kit.turn(l.a,u,clamp((ROLL.knees[3]-x)/g*k,-.7,.7));}
   // one knee ahead of the other, as she comes over her hands: two knees side by side would be one round shape from behind
   {const a=ROLL.apart*smooth(.455,.53,t)*(1-smooth(.66,.72,t));if(a>0)for(const l of legs)kit.turn(l.a,R0,l.sg*-a);}kit.read();}}
  if(goes&&!legs[0].go)setOff(more);
  for(const l of legs){
   const o=l.i;kit.read();const c=l.c.p.clone(),q=l.c.q.clone(),clip=low(l)-floor;
   if(on&&t<.58){// running into it: the foot that is down stays down
    if(!l.lock&&t>.06&&t<.36&&clip<.012)l.lock=world(c);if(l.lock&&(clip>.045||t>.385))l.lock=null;
    if(l.lock){l.off=model(l.lock).subtract(c);l.off.y=0;const m=l.off.length();if(m>.10){l.off.scaleInPlace(.10/m);l.lock=world(c.add(l.off));}}else l.off.scaleInPlace(Math.exp(-dt*16));
    const bell=(a,b)=>t>a&&t<b?Math.sin(Math.PI*(t-a)/(b-a))**2:0,swing=o?.05*bell(.235,.335):.06*bell(.155,.255),under=Math.max(0,-clip),level=l.lock?1:0;l.w+=(level-l.w)*(1-Math.exp(-dt*22));if(swing>0||under>0||l.off.length()>.002||l.w>.01){const to=c.add(l.off);to.y+=under+swing;const pole=l.b.p.subtract(l.a.p.add(c).scale(.5));solve(l,to,pole.length()>.02?pole:Z,1,Quaternion.Slerp(q,flat(l,heading(l)),l.w*.8*lies(l)));}
   }else if(goes)goOn(l,c,q,clip-more,more,dt,s.yaw+v,!!s.strolls);
   else if(feet){// knees and ankles close, drawn up and to her right, until the feet come down
    const kt=on?smooth(.585,.645,t):0;if(o===0){close.k=kt;if(kt>0){const h=J('Hips'),hq=h.q.multiply(inv(h.restQ)),R0=turned(X,hq),up0=turned(Y,hq),r=about(up0,-22*D*kt),m=legs[0].a.p.add(legs[1].a.p).scale(.5);const mid=legs[0].c.p.add(legs[1].c.p).scale(.5).subtract(m),one=[0,1].map(n=>r.multiply(about(R0,(n?1:-1)*ROLL.apart)));close.at=one.map((q,n)=>turned(mid,q).add(m).add(turned(R0.scale(n?-.052:.052),r)));
      const kn=legs[0].b.p.add(legs[1].b.p).scale(.5).subtract(m.add(turned(mid,r).add(m)).scale(.5)),pole=kn.length()>.03?kn.normalize():turned(Z,hq);close.pole=one.map(q=>turned(pole,q));}}
    if(kt>0&&smooth(.63,.715,t)<1){solve(l,close.at[o],close.pole[o],kt,null);c.copyFrom(l.c.p);q.copyFrom(l.c.q);}
    // coming out: both down where she will stand
    const k=on?smooth(.63,.715,t):gone*(s.moving?1-smooth(0,.10,out):1);if(k>.001){const to=model(feet[o]);to.y=floor;const yw=ROLL.toes[o]+wrap(feetYaw-s.yaw),rise=.07*Math.sin(Math.PI*smooth(.63,.735,t));to.y+=on?rise:0;
     const lean=(o?44:40)*D*smooth(.63,.72,t)*(1-smooth(.82,.93,t))*(on?1:0),pole=V(l.sg*mix(.10,ROLL.rise,smooth(.70,.80,t))*(1-lean)-Math.sin(lean)*.99,.75*Math.cos(lean),.65*Math.cos(lean));const e=about(Z,lean*.3).multiply(flat(l,yw-lean*.5-v));to.y-=Math.min(...l.pts.map(p=>turned(p,e).y));solve(l,to,pole,k,e);}
    else{const c2=low(l)-floor;if(c2<0){const to=l.c.p.clone();to.y-=c2;solve(l,to,V(0,.3,1),1,l.c.q.clone());}}
   }
  }
  for(const l of legs){l.at=world(l.c.p);l.turn=root.rotationQuaternion.multiply(l.c.q);l.toe=l.t.node.rotationQuaternion.clone();}
  // ---- hands
  if(on&&!plants&&t>=.33){const e=.0,q=about(Y,s.yaw);plants=ROLL.hands.map(([x,z])=>{const p=V(root.position.x,0,root.position.z).add(turned(V(x,0,z+e).scale(scale),q));return p;});
   // the root has still to go so far to where these places were read (u .425)
   const way=V(Math.sin(s.yaw)*s.rollWay.z+Math.cos(s.yaw)*s.rollWay.x,0,Math.cos(s.yaw)*s.rollWay.z-Math.sin(s.yaw)*s.rollWay.x);for(const p of plants)p.addInPlace(way.scale(1.0));}
  for(const l of arms){
   // three poses of the arm, one gliding into the next joint by joint: as the clip has it, on the ground, round the knees
   const kp=on&&plants?smooth(.332,.478,t)*(1-smooth(.64,.68,t)):0,kt=on?smooth(.49,.66,t)*(1-smooth(.75,.92,t)):0;if(kp<.001&&kt<.001)continue;const free=own(l),chest=J('Spine2'),cq=chest.q.multiply(inv(chest.restQ)),side=l.sg;let now=free;
   if(kp>.001&&l.stay&&t>.501){now=between(now,l.stay,kp);}// she has rolled past her hands: they come along
   else if(kp>.001){// the palm lies down as far as a wrist lets it; the rest is on the fingers
    const p=model(plants[l.i]),armed=l.i===1&&s.holds[1],high=armed?.066:.032,to=V(p.x,floor+high,p.z),pole=V(side*1,.35,-.25),fwd=V(side*-.12,0,1).normalize(),h0=V(side,0,0),fold=inv(basis(h0,Y));let h=fwd;
    for(let n=0;n<2;n++){const mid=estimate(l,to,pole),v=to.subtract(mid).normalize(),a=Math.acos(clamp(Vector3.Dot(v,fwd),-1,1)),m=27*D;h=a<=m?fwd:v.scale(Math.sin(a-m)/Math.sin(a)).add(fwd.scale(Math.sin(m)/Math.sin(a))).normalize();to.y=floor+high+Math.max(0,-h.y)*.125;}
    away(l,to);solve(l,to,pole,1,basis(h,Y).multiply(fold).multiply(l.c.restQ));{const n=l.b.q.multiply(l.rel),r=l.c.q.multiply(inv(n)),v=l.c.p.subtract(l.b.p).normalize();l.pron=wrap(2*Math.atan2(r.x*v.x+r.y*v.y+r.z*v.z,r.w))/D;}const flatQ=basis(fwd,Y).multiply(fold);
    if(!(l.i===1&&s.holds[1]))for(const f of l.fingers){if(/Thumb/.test(f.name))continue;kit.read();kit.set(f,Quaternion.Slerp(f.q,flatQ.multiply(f.restQ),kp*(1-kt)));}
    l.stay=own(l);now=between(now,l.stay,kp);put(l,free);kit.read();}
   if(kt>.001){const leg=legs[l.i],to=Vector3.Lerp(leg.b.p,leg.c.p,.28).add(turned(V(side*(l.i?s.holds[1]?.075:.02:.10),0,l.i?.075:.05),leg.b.q.multiply(inv(leg.b.restQ))));{const d=to.subtract(l.a.p),n=d.length(),m=(l.la+l.lb)*.93;if(n>m)to.copyFrom(l.a.p.add(d.scale(m/n)));}solve(l,to,turned(l.i?V(side,.6,-.7):V(side,.1,-.1),cq),1,null);l.tuck=own(l);now=between(now,ROLL.tuck&&t<.70?between(ROLL.tuck[l.i],l.tuck,smooth(.63,.70,t)):l.tuck,kt);}
   // cloth and flesh have weight: nothing starts or stops from one frame to the next (not while the hands stand on the ground)
   if(t>.5&&l.soft)now=between(l.soft,now,1-Math.exp(-dt*mix(400,42,smooth(.5,.6,t))));l.soft=now;put(l,now);kit.read();
  }
  // the left arm keeps clear of sheath and belt while it comes down
  if(on){const l=arms[0],k=smooth(.70,.76,t)*(1-smooth(.95,1,t));if(k>.01){kit.read();const c=l.c.p.clone();solve(l,c.add(V(.055,0,.03).scale(k)),l.b.p.subtract(l.a.p.add(c).scale(.5)).add(V(.10*k,0,0)),1,l.c.q.clone());}}
  // nothing of an arm under the ground
  if(t>.46&&t<.98&&on)for(const l of arms){kit.read();const k=smooth(.462,.515,t),h=(Math.min(l.c.p.y,l.t.p.y)-floor-.032)*k,e=(l.b.p.y-floor-.045)*k;if(h<0||e<0){const to=l.c.p.clone();to.y+=Math.max(0,-h);away(l,to);const pole=l.b.p.subtract(l.a.p.add(l.c.p).scale(.5));pole.y+=Math.max(0,-e)*3;solve(l,to,pole,1,l.c.q.clone());}}
  // ---- a drawn sword goes with the hand that holds it, and the hand turns so that the blade lies out to her right, over the ground, and then ahead of her; the game holds it upright beside her
  // in the same place all the while, and her hand cannot stay there
  if(on&&s.holds[1]&&!s.inSheath&&sword&&(rel||t>.20&&t<.26)){const w=smooth(.24,.32,t)*(1-smooth(.76,.92,t)),ws=smooth(.24,.27,t)*(1-smooth(.90,1,t)),l=arms[1],H=l.c;
   if(!rel){const h=fresh4(H.node),b=fresh4(sword);rel={m:b.multiply(Matrix.Invert(h)),d:null};const tip=Vector3.TransformNormal(V(0,-1,0),b).normalize();rel.d=turned(tip,inv(H.node.absoluteRotationQuaternion));rel.f=turned(l.t.p.subtract(H.p).normalize(),inv(H.q));}
   if(ws>.001){kit.read();const v=H.p.subtract(l.b.p).normalize(),k=smooth(.50,.60,t),k0=1-smooth(.36,.44,t),want=Vector3.Lerp(turned(rel.d,H.q),V(mix(-1,-.72,k)+k0*.35,mix(.05,.42,k)+k0*.1,mix(.15,.55,k)+k0*.6),smooth(.24,.47,t));let f=v.add(V(0,0,0)),b0=square(rel.d,rel.f);
     // the way across the fist that brings the blade there, the wrist straight
     const base=inv(basis(rel.f,b0));let q=basis(f,want).multiply(base);for(let n=0;n<70&&H.p.y-floor+turned(rel.d,q).y<.10;n++){want.y+=.03;q=basis(f,want).multiply(base);}kit.set(H,Quaternion.Slerp(H.q,q,w));kit.read();
     const world4=rel.m.multiply(fresh4(H.node)),mine=world4.multiply(Matrix.Invert(fresh4(sword.parent))),S0=new Vector3(),Q0=new Quaternion(),P0=new Vector3();mine.decompose(S0,Q0,P0);sword.rotationQuaternion??=sword.rotation.toQuaternion();
     keptS={up:sword.parent,p:sword.position.clone(),q:sword.rotationQuaternion.clone()};sword.position.copyFrom(Vector3.Lerp(keptS.p,P0,ws));sword.rotationQuaternion.copyFrom(Quaternion.Slerp(keptS.q,Q0,ws));sword.markAsDirty();sword.computeWorldMatrix(true);}
  }
  // the arms go over into whatever comes next without a jump
  if(on){last={arms:arms.map(own),fists:arms.map(l=>l.fingers.map(f=>f.node.rotationQuaternion.clone())),body:body.map(j=>j.node.rotationQuaternion.clone())};over=0;}
  else if(last&&s.ring)last=null;// a guard has its own way in
  else if(last){over+=dt/(s.ring||/attack|slash|judgment/.test(s.state)||s.drawing?.13:.28);const k=smooth(0,1,over),b=smooth(0,.75,over);if(k<1){arms.forEach((l,i)=>{if(!(i&&(s.holds[1]||s.drawing)))put(l,between(last.arms[i],own(l),k));});body.forEach((j,i)=>{{j.node.rotationQuaternion.copyFrom(Quaternion.Slerp(last.body[i],j.node.rotationQuaternion,b));j.node.markAsDirty();}});kit.read();}else last=null;}
  // her hands stay closed until she stands
  if(!on&&last?.fists||fists){fists=last?.fists??fists;const k=smooth(.16,.44,out);if(on||k>=1)fists=null;else arms.forEach((l,i)=>{if(!s.holds[i]&&!s.ring&&!s.drawing)l.fingers.forEach((f,n)=>{f.node.rotationQuaternion.copyFrom(Quaternion.Slerp(fists[i][n],f.node.rotationQuaternion,k));f.node.markAsDirty();});});}
  if(on&&entry&&t<.13){const k=smooth(0,.13,t);arms.forEach((l,i)=>{if(!(i&&s.holds[1]))put(l,between(entry[i],own(l),k));});kit.read();}
  // ---- the skirt
  const f=skirt();if(f){f.hold=closed.to(on&&t>.04&&t<.90?1:0,dt);/* (it lies on her legs before the left thigh comes up, at u .18) */f.lap=on?smooth(.58,.67,t)*(1-smooth(.85,.95,t)):0;}
  // ---- the sheath: its tip on the ground, not in it (it turns about its throat, belt and sword with it)
  if(anchor){if(hung){if(same(anchor.rotationQuaternion,hung.now))anchor.rotationQuaternion.copyFrom(hung.base);if(belt){belt.position.copyFrom(hung.p);belt.rotationQuaternion.copyFrom(hung.q);}hung=null;}
   if(on&&t>.5&&t<.85){for(let n=anchor,c=[];;n=n.parent){if(!n){for(const x of c)x.computeWorldMatrix(true);break;}c.unshift(n);}
    const th=anchor.getAbsolutePosition(),q=anchor.absoluteRotationQuaternion,ax=turned(Y,q),least=rig.body.ground+.035,now=th.y-ax.y*.79;
    if(now<least+.06){const want=now>least-.06?least+(now-least+.06)*(now-least+.06)/.24:least,y=clamp((th.y-want)/.79,-.99,.99),flatAx=V(ax.x,0,ax.z).normalize(),to=flatAx.scale(Math.sqrt(1-y*y)).add(V(0,y,0)),r=new Quaternion();Quaternion.FromUnitVectorsToRef(ax,to,r);
     const base=anchor.rotationQuaternion.clone(),up=anchor.parent.absoluteRotationQuaternion;anchor.rotationQuaternion.copyFrom(inv(up).multiply(r).multiply(q)).normalize();hung={base,now:anchor.rotationQuaternion.clone(),p:belt?.position.clone(),q:null};if(belt){belt.rotationQuaternion??=belt.rotation.toQuaternion();hung.q=belt.rotationQuaternion.clone();const by=inv(up).multiply(r).multiply(up),o=anchor.position;belt.position.copyFrom(turned(belt.position.subtract(o),by).add(o));belt.rotationQuaternion.copyFrom(by.multiply(hung.q));belt.markAsDirty();}/* the straps carry a tongue along the whole sheath: they turn with it */anchor.markAsDirty();anchor.computeWorldMatrix(true);for(const n of anchor.getDescendants(false)){n.markAsDirty();n.computeWorldMatrix(true);}}}}
 }
 function estimate(l,to,pole){const A=l.a.p,d=to.subtract(A);let far=d.length();d.scaleInPlace(1/far);far=clamp(far,.15,(l.la+l.lb)*.9985);const p=square(pole,d).normalize(),cos=clamp((l.la*l.la+far*far-l.lb*l.lb)/(2*l.la*far),-1,1);return A.add(d.scale(cos*l.la)).add(p.scale(Math.sqrt(1-cos*cos)*l.la));}
 // before the next frame's pose is laid: what was led is put back where the game has it
 function leave(){if(keptS&&sword&&keptS.up===sword.parent){sword.position.copyFrom(keptS.p);sword.rotationQuaternion.copyFrom(keptS.q);sword.markAsDirty();}keptS=null;}
 // a node's place in the world as it is now, whatever was asked of it before in this frame
 function fresh4(n){const c=[];for(let p=n;p;p=p.parent)c.unshift(p);for(const x of c){x.markAsDirty();x.computeWorldMatrix(true);}return n.getWorldMatrix().clone();}
 return {rest,update,leave};
}
