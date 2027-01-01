// (copied from the comparison page by sync.sh: do not change here)
// draw.js : drawing and sheathing. See index.js for what comes in, kit.js for the tools.
// The game says when the blade is out and when it hits; here is what her body, her hands, the sheath and the blade do in that time:
//  draw    : the right hand goes to the hilt and closes round it, the left holds the sheath by its throat and draws it back (Sayabiki), the blade leaves on the sheath's axis until its
//            point is out, then goes over into whatever the game does next; her left foot steps out into the stance
//  sheathe : the point finds the mouth, the left hand guides, in along the axis, a last push; the hands leave one after the other
//  ring    : a guard called with the sword in its sheath: the same in a third of the time
//  leads   : where the game changes from one pose to another in one frame (an attack's end, a draw broken off), body and blade are led over in about a tenth of a second
// Blade and sheath are only shown elsewhere: the places the game gave them are put back at the beginning of the next frame.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
import {readPose} from '../../../../../v03/party/party-rig.js';
import {createArmLimits} from '../../arm-limits.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
const ATTACKS=new Set(['attack','slash','judgment']),GUARD=.5,GRIP=.62,TIP=-.95;// along the blade, in its own measure
export const DRAW=Object.freeze({hand:.21,pull:.245,out:.625,back:.055,past:.012,left:.14,step:[.02,.205],lift:.06,sink:.062,wide:[.045,.05],point:.375,seat:.745,open:.79,leave:.90,lead:24,swing:26*D,fingers:[.56,.70],ring:{hand:.055,pull:.06,out:.15,fly:.235,turn:38*D}});
// how the fingers of her right hand lie round a hilt (the warrior's, as cast.js closeLike() reads them)
const FIST={Index1:[.336,-.93,-.132,.068],Index2:[-.411,-.12,-.363,.828],Index3:[-.365,.131,-.098,.917],Index4:[.182,.029,-.015,.983],Middle1:[-.281,.734,.393,.477],Middle2:[-.341,-.609,.357,.621],Middle3:[.029,-.005,.523,.852],Middle4:[.005,.03,-.075,.997],Ring1:[.519,-.735,.042,.435],Ring2:[.205,-.079,-.295,.93],Ring3:[.446,-.196,-.495,.719],Ring4:[-.098,.031,.02,.995],Pinky1:[.581,-.705,.1,.394],Pinky2:[.369,.039,-.196,.908],Pinky3:[.481,-.281,-.031,.83],Pinky4:[-.24,.032,-.032,.97],Thumb1:[-.356,.818,.316,.324],Thumb2:[-.238,-.194,.231,.923],Thumb3:[.189,.523,-.324,.765],Thumb4:[.202,.013,.199,.959]};
const inv=q=>Quaternion.Inverse(q),rot=(v,q)=>v.applyRotationQuaternion(q),lerp=(a,b,k)=>Vector3.Lerp(a,b,k),slerp=(a,b,k)=>Quaternion.Slerp(a,b,k),V=(x,y,z)=>new Vector3(x,y,z);
const across=(v,n)=>{const r=v.subtract(n.scale(Vector3.Dot(v,n)));return r.lengthSquared()<1e-9?r:r.normalize();};
const log=q=>{const s=q.w<0?-1:1,l=Math.hypot(q.x,q.y,q.z);if(l<1e-7)return V(0,0,0);const a=2*Math.atan2(l,Math.abs(q.w));return V(q.x*s*a/l,q.y*s*a/l,q.z*s*a/l);};
const exp=v=>{const a=v.length();return a<1e-7?Quaternion.Identity():Quaternion.RotationAxis(v.scale(1/a),a);};
const most=(v,m)=>{const l=v.length();return l>m?v.scaleInPlace(m/l):v;};
// something that is left over from a jump and dies away: x, with the speed it had
const rest0=()=>({x:V(0,0,0),v:V(0,0,0)}),fade=(o,k,dt)=>{const E=Math.exp(-k*dt);for(const n of ['x','y','z']){const m=(o.v[n]+k*o.x[n])*dt;o.v[n]=(o.v[n]-k*m)*E;o.x[n]=(o.x[n]+m)*E;}};
export function create({kit,rig}){
 const J=kit.J,hips=J('Hips'),spine=['Spine','Spine1','Spine2'].map(J),neck=J('Neck'),head=J('Head');
 const body=rig.joints.filter(j=>j.restQ&&!/Hand(Thumb|Index|Middle|Ring|Pinky)|^cloth|^half|End$/.test(j.name)),rows=body.map(j=>({j,o:rest0(),in:new Quaternion(),was:new Quaternion(),before:new Quaternion(),inWas:new Quaternion()})),row=n=>rows.find(r=>r.j.name===n);
 const LEFT=['LeftShoulder','LeftArm','LeftForeArm','LeftHand'].map(row),RIGHT=['RightShoulder','RightArm','RightForeArm','RightHand'].map(row),TRUNK=['Spine','Spine1','Spine2','Neck','Head'].map(row);
 const hands=['Left','Right'].map((s,i)=>{const c=J(s+'Hand'),m=J(s+'HandMiddle1'),x=J(s+'HandIndex1'),k=J(s+'HandPinky1'),f=m.restP.subtract(c.restP).normalize(),t=across(k.restP.subtract(x.restP).scale(-1),f),palm=basis(f,t);
  return {i,s,c,a:J(s+'Arm'),b:J(s+'ForeArm'),collar:J(s+'Shoulder'),back:inv(palm).multiply(c.restQ).normalize(),size:Vector3.Distance(c.restP,m.restP),la:Vector3.Distance(J(s+'Arm').restP,J(s+'ForeArm').restP),lb:Vector3.Distance(J(s+'ForeArm').restP,c.restP),from:null,shut:0,
   fingers:rig.joints.filter(j=>new RegExp('^'+s+'Hand(Thumb|Index|Middle|Ring|Pinky)\\d$').test(j.name)).map(j=>({j,key:j.name.replace(s+'Hand',''),fist:null}))};});
 // her left fist is the right one in the mirror
 {const w=new Map([[hands[0].c,hands[0].c.restQ],[hands[1].c,hands[1].c.restQ]]);for(const f of hands[1].fingers){const q=FIST[f.key];if(!q)continue;f.fist=Quaternion.FromArray(q).normalize();w.set(f.j,w.get(rig.joints[f.j.parent]).multiply(f.fist));}
  for(const f of hands[0].fingers){const r=hands[1].fingers.find(g=>g.key===f.key),up=w.get(rig.joints[f.j.parent]);if(!r?.fist||!up||!f.j.restQ||!r.j.restQ){w.set(f.j,up?.multiply(f.j.node.rotationQuaternion));continue;}const d=w.get(r.j).multiply(inv(r.j.restQ)),q=new Quaternion(d.x,-d.y,-d.z,d.w).multiply(f.j.restQ);w.set(f.j,q);f.fist=inv(up).multiply(q).normalize();}}
 const turnOf=j=>j.q.multiply(inv(j.restQ));
 // a foot flat on the ground, turned as it is
 const heading=(f,q)=>{const v=rot(f.toe.restP.subtract(f.c.restP),q.multiply(inv(f.c.restQ)));return Math.atan2(v.x,v.z);},flat=(f,q)=>Quaternion.RotationAxis(Y,heading(f,q)-heading(f,f.c.restQ)).multiply(f.c.restQ).normalize();
 const feet=['Left','Right'].map((s,i)=>({i,limb:s+'UpLeg',c:J(s+'Foot'),toe:J(s+'ToeBase'),knee:J(s+'Leg'),at:null,q:null,from:null,fromQ:null,t:0,takes:0,wait:0,held:0}));
 function basis(f,t){const n=Vector3.Cross(f,t),q=new Quaternion();Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f,t,n,new Matrix()),q);return q;}
 // ---- the things she handles: found once, shown elsewhere for one frame, put back
 let scene=null,root=null,things=null;const find=()=>{if(things)return things;scene=hips.node.getScene();let n=hips.node;while(n.parent)n=n.parent;root=n;const sword=rig.body.sword,sheath=rig.body.anchor,harness=rig.body.harness;if(!sword||!sheath)return null;
  const thing=n=>({n,p:V(0,0,0),q:new Quaternion(),s:V(1,1,1),P:V(0,0,0),Q:new Quaternion(),S:V(1,1,1),on:false});return things={sword:thing(sword),sheath:thing(sheath),harness:harness?thing(harness):null};};
 const same=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.z-b.z)<1e-9;
 const undo=o=>{if(!o?.on)return;o.on=false;o.n.rotationQuaternion??=new Quaternion();if(same(o.n.position,o.P)){o.n.position.copyFrom(o.p);if(same(o.n.rotationQuaternion,o.Q))o.n.rotationQuaternion.copyFrom(o.q);}if(same(o.n.scaling,o.S))o.n.scaling.copyFrom(o.s);o.n.markAsDirty();};
 const line=n=>{const l=[];for(let q=n;q;q=q.parent)l.unshift(q);for(const q of l){q.markAsDirty?.();q.computeWorldMatrix(true);}},toModel=new Matrix(),rootQ=new Quaternion();
 // where a thing is, in model space: {p, q, s: how large}
 const S3=V(0,0,0),place=n=>{line(n);const m=n.getWorldMatrix().multiply(toModel),p=V(0,0,0),q=new Quaternion();m.decompose(S3,q,p);return {p,q:q.normalize(),s:Math.abs(S3.y)};};
 const show=(o,p,q,s=null)=>{const n=o.n;n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.s.copyFrom(n.scaling);const up=n.parent.getWorldMatrix().multiply(toModel),upP=V(0,0,0),upQ=new Quaternion();up.decompose(S3,upQ,upP);n.rotationQuaternion.copyFrom(inv(upQ.normalize()).multiply(q).normalize());n.position.copyFrom(Vector3.TransformCoordinates(p,Matrix.Invert(up)));if(s!=null)n.scaling.scaleInPlace(s);o.P.copyFrom(n.position);o.Q.copyFrom(n.rotationQuaternion);o.S.copyFrom(n.scaling);o.on=true;n.markAsDirty();n.computeWorldMatrix(true);};
 // ---- out of the sheath into a guard: the blade goes round her, never through her: its point out to her left and ahead, for a guard behind the shoulder on over the top; a.. b: [guard's place, turn]
 const wayOf=(q)=>rot(Y,q).scale(-1).normalize();function swing(a,b,k){const from=wayOf(a.q),end=wayOf(b.q),P=[from,V(.78,.02,.62).normalize()];if(end.z<.25&&end.y<.80)P.push(V(.30,.93,.22).normalize());P.push(end);const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.acos(clamp(Vector3.Dot(P[i-1],P[i]),-1,1)));const all=L.at(-1),N=36;
  // corners rounded: the way is gone over twice, a little before and a little after
  const at=x=>{x=clamp(x,0,1)*all;let i=1;while(i<P.length-1&&x>L[i])i++;const u=(x-L[i-1])/Math.max(1e-6,L[i]-L[i-1]),q=new Quaternion();Quaternion.FromUnitVectorsToRef(P[i-1],P[i],q);return rot(P[i-1],Quaternion.Slerp(Quaternion.Identity(),q,u));},dir=x=>{const w=.16*Math.min(1,4*x*(1-x)+1e-6);return at(x-w).add(at(x+w)).addInPlace(at(x)).normalize();};
  let q=a.q.clone(),qk=null,was=from,wayK=null;const t=new Quaternion();for(let i=1;i<=N;i++){const x=i/N;if(qk===null&&k<=x){const d=dir(k);Quaternion.FromUnitVectorsToRef(was,d,t);qk=t.multiply(q).normalize();wayK=d;}const d=dir(x);Quaternion.FromUnitVectorsToRef(was,d,t);q=t.multiply(q).normalize();was=d;}
  const over=b.q.multiply(inv(q));let roll=2*Math.atan2(over.x*end.x+over.y*end.y+over.z*end.z,over.w);while(roll>Math.PI)roll-=2*Math.PI;while(roll<-Math.PI)roll+=2*Math.PI;const turned=Quaternion.RotationAxis(wayK,roll*k).multiply(qk).normalize(),u=1-k,mid=lerp(a.g,b.g,.5).add(V(-.02,.03,.15));return {g:a.g.scale(u*u).add(mid.scale(2*u*k)).add(b.g.scale(k*k)),q:turned};}
 // ---- what is remembered
 const was={drawT:0,rolls:false,drawing:null,ring:false,inSheath:true,state:'idle',rollT:null,airborne:false},blade={p:rest0(),q:rest0(),x:0,free:false,lp:null,lq:null,bp:null,bq:null,sinceFree:9,size:1};
 let first=true,kind=null,t=0,x0=0,ringing=false,lead=0,back=glide(26),aside=glide(24),ringTurn=glide(45),swivel=glide(26),pull=glide(34),ward=glide(40),room=glide(45),sink=glide(24),sway=glide(24),look=glide(12),down=glide(12),kLeft=0,kRight=0,hold=[0,0],since=9,changed=false,shake=0,busyWas=false,own=0,resume=0,rollShake=0;
 const trigger=(list,dt)=>{for(const r of list){r.o.x=log(r.was.multiply(inv(r.in)));if(r.o.x.length()>150*D){r.o.x.scaleInPlace(.999);}const go=log(r.in.multiply(inv(r.inWas)));if(go.length()>11*D)go.setAll(0);r.o.v=dt>0&&!/Leg|Foot|Toe/.test(r.j.name)?most(log(r.was.multiply(inv(r.before))).subtract(go).scale(.85/dt),9):V(0,0,0);r.on=true;}lead=.45;};
 const drop=list=>{for(const r of list){r.o.x.setAll(0);r.o.v.setAll(0);}};
 function put(j,q){kit.set(j,q);}
 // the hand round a rod: at: where along it, d: the rod's way to the guard, elbow side
 function grasp(h,at,d,side,off=.32){const S=h.a.p,far=Vector3.Distance(S,at),A=at.subtract(S).normalize(),sd=across(side,A),half=clamp(far/2,.02,h.la),elbow=S.add(A.scale(half)).add(sd.scale(Math.sqrt(Math.max(0,h.la*h.la-half*half)))),F=across(at.subtract(elbow).normalize(),d),N=Vector3.Cross(d,F).normalize().scale(h.i?1:-1);
  const n=Vector3.Cross(d,F).normalize(),q=basis(F,d).multiply(h.back).normalize();void N;return {p:at.subtract(F.scale(h.size*.85)).subtract(n.scale(h.size*off*(h.i?1:-1))),q,pole:sd};}
 // where her right elbow stands on its circle while the hand is on the hilt: the forearm turned no more than a forearm turns, the wrist nearly straight, clear of her chest, near to `like` and to where it was
 const elbow={at:null};function side(h,at,d,like,dt){const S=h.a.p,A=at.subtract(S),far=Math.max(.05,A.length());A.scaleInPlace(1/far);const pr=across(like,A),n=Vector3.Cross(A,pr),chest=J('Spine2'),up=chest.q.multiply(inv(chest.restQ)),back=inv(up);let was=0;if(elbow.at){const w=across(elbow.at,A);was=Math.atan2(Vector3.Dot(w,n),Vector3.Dot(w,pr));}
  const half=clamp(far/2+(h.la*h.la-h.lb*h.lb)/(2*far),.02,h.la*.995),out=Math.sqrt(Math.max(0,h.la*h.la-half*half));let best=0,least=1e9;for(let i=-12;i<=12;i++){const a=i*7.5*D,sd=pr.scale(Math.cos(a)).add(n.scale(Math.sin(a))),E=S.add(A.scale(half)).add(sd.scale(out)),f=at.subtract(E).normalize(),nu=across(S.subtract(E),f),th=across(d,f),turn=Math.atan2(Vector3.Dot(Vector3.Cross(nu,th),f),Vector3.Dot(nu,th))/D,bend=Math.asin(clamp(Math.abs(Vector3.Dot(f,d)),0,1))/D,c=rot(E.subtract(chest.p),back),m=rot(E.add(at).scale(.5).subtract(chest.p),back);
   const inside=p=>Math.max(0,1-Math.hypot(p.x/.17,(p.z-.03)/.145))*(p.y<.12?1:0);let dev=Math.abs(a-was);if(dev>Math.PI)dev=2*Math.PI-dev;const cost=(Math.max(0,Math.abs(turn)-50)/22)**2+(Math.max(0,bend-14)/16)**2*.5+(1-Math.cos(a))*1.1+dev*dev*.35+(inside(c)+inside(m))*14+Math.max(0,c.y-.06)*14;if(cost<least){least=cost;best=a;}}
  let go=best-was;while(go>Math.PI)go-=2*Math.PI;while(go<-Math.PI)go+=2*Math.PI;const a=elbow.at?was+clamp(go*(1-Math.exp(-dt*26)),-16*D,16*D):best;elbow.at=pr.scale(Math.cos(a)).add(n.scale(Math.sin(a)));elbow.cost=least;h.at=elbow.at;return elbow.at;}
 // the left hand round the sheath's throat: palm to her side, thumb along it to the mouth
 function throat(h,m){const d=m.d,c=across(m.z,d),F=Vector3.Cross(d,c).normalize(),q=basis(F,d).multiply(h.back).normalize();return {p:m.p.add(d.scale(-.080)).subtract(F.scale(h.size*.80)).subtract(c.scale(h.size*.35)),q,pole:V(.6,-.25,-1).normalize()};}
 // the arm to the hand's place; the upper arm turned so that the elbow folds as an elbow does, also when the arm is all but straight
 const known=createArmLimits({bones:rig.joints}).arms;for(const h of hands){const k=known.find(o=>o.i===h.i);h.k=k;h.own=inv(basis(k.u,across(k.to,k.u)));}
 function lay(h,to){kit.reach(h.s+'Arm',to.p,{pole:to.pole??null,keep:true});const S=h.a.p,E=h.b.p,W=h.c.p,u=E.subtract(S).normalize(),f=W.subtract(E).normalize(),bent=Math.acos(clamp(Vector3.Dot(u,f),-1,1));let fold=across(f,u);if(to.pole){const by=across(to.pole.scale(-1),W.subtract(S).normalize()),k=smooth(6*D,22*D,bent);fold=across(lerp(across(by,u),fold,k),u);}
  const qa=basis(u,fold).multiply(h.own).normalize(),qf=qa.multiply(h.k.rel).normalize(),t=new Quaternion();Quaternion.FromUnitVectorsToRef(rot(h.k.f,qf),f,t);kit.set(h.a,qa);kit.set(h.b,t.multiply(qf).normalize());kit.set(h.c,to.q);readPose(rig);}
 // where the elbow stands when nobody asks for another place: where the pose has it, gone to without a jump
 function eased(h,dt,k=22){if(h.own1){h.own1=0;return h.at;}const A=h.c.p.subtract(h.a.p).normalize(),v=h.b.p.subtract(h.a.p),o=v.subtract(A.scale(Vector3.Dot(v,A))),l=o.length(),want=l>1e-5?o.scale(1/l):Y;if(!h.at)h.at=want;else{const was=across(h.at,A);h.at=across(lerp(was,want,(1-Math.exp(-dt*k))*smooth(.01,.05,l)),A);}return h.at;}
 const between=(a,b,k)=>({p:lerp(a.p,b.p,k),q:slerp(a.q,b.q,k),pole:b.pole});
 // fingers round the flat sheath: nearly straight over its side, the tips bent in below it
 for(const f of hands[0].fingers){const up=rig.joints[f.j.parent];f.flat=f.fist&&f.j.restQ&&up.restQ?slerp(inv(up.restQ).multiply(f.j.restQ),f.fist,/^Thumb/.test(f.key)?.12:/1$/.test(f.key)?DRAW.fingers[0]:DRAW.fingers[1]).normalize():null;}
 function wrap(h,k){if(k<.004)return;for(const f of h.fingers)if(f.flat){Quaternion.SlerpToRef(f.j.node.rotationQuaternion,f.flat,k,f.j.node.rotationQuaternion);f.j.node.markAsDirty();}}
 // the sheath swings out round its throat when her left thigh comes up against it (skirt and all)
 const leg={U:J('LeftUpLeg'),L:J('LeftLeg'),out:glide(22)},LONG=.80;function clearOf(B,dt,on){let want=0;const m=B.p,d=rot(Y,B.q).scale(-1),u=leg.U.p,w=leg.L.p.subtract(u),axis=across(V(0,1,0),d);if(on){const gap=ang=>{const e=rot(d,Quaternion.RotationAxis(axis,ang));let low=1;for(let i=1;i<=10;i++){const p=m.add(e.scale(LONG*i/10)),k=clamp(Vector3.Dot(p.subtract(u),w)/w.lengthSquared(),0,1),q=u.add(w.scale(k)),r=Vector3.Distance(p,q)-mix(.112,.088,k);if(p.x<q.x+.0)low=Math.min(low,-Math.abs(r)-.02);else low=Math.min(low,r);}return low;},need=.034;const sg=Vector3.Cross(axis,d).x>0?1:-1;for(let i=0;i<=8;i++){want=i*2.5*D*sg;if(gap(want)>=need)break;}}
  leg.out.to(want,dt);if(Math.abs(leg.out.x)<1e-4)return false;B.q.copyFrom(Quaternion.RotationAxis(axis,leg.out.x).multiply(B.q).normalize());return true;}
 const pose=j=>({p:j.p.clone(),q:j.q.clone()});
 let busyNow=false;return {leads:()=>busyNow,leave(){const T=find();if(T){undo(T.sword);undo(T.sheath);undo(T.harness);}},rest(){kind=null;for(const r of rows){r.o=rest0();}lead=0;blade.free=false;blade.x=0;blade.p=rest0();blade.q=rest0();blade.lp=null;for(const f of feet)f.at=null;for(const h of hands)h.from=null;for(const g of [back,aside,ringTurn,swivel,sink,sway,look,down,leg.out])g.set(0);first=true;},
  tell:()=>({out:leg.out.x/D,cost:elbow.cost,kind,t,x:blade.x,free:blade.free,lead,miss:hands[1].miss}),
  update(dt,s){
   const T=find();if(!T)return;undo(T.sword);undo(T.sheath);undo(T.harness);readPose(rig);for(const r of rows)r.in.copyFrom(r.j.node.rotationQuaternion);
   const attacking=ATTACKS.has(s.state)&&!s.ring;
   // ---- what begins, what ends
   if(first){first=false;for(const r of rows){r.was.copyFrom(r.in);r.before.copyFrom(r.in);}Object.assign(was,{drawing:s.drawing,ring:s.ring,inSheath:s.inSheath,state:s.state,attacking});blade.free=!s.inSheath;}
   const begins=s.drawing!==was.drawing?s.drawing:null,ends=was.drawing&&!s.drawing;
   const rolls=s.rollT!=null;if(begins){elbow.at=null;own=resume=0;}if(begins==='draw'&&!rolls){kind='draw';t=0;x0=blade.x;hands.forEach(h=>h.from=h.last?{p:h.last.p.clone(),q:h.last.q.clone(),pole:h.last.pole.clone()}:pose(h.c));for(const f of feet){f.at=f.lastP?f.lastP.clone():f.c.p.clone();f.q=f.lastQ?f.lastQ.clone():f.c.q.clone();f.free=0;f.landed=false;f.el=null;f.gone=0;f.goal=null;toWorld(f);}}
   else if(begins==='sheathe'&&!rolls){kind='sheathe';t=0;hands.forEach(h=>h.from=h.last?{p:h.last.p.clone(),q:h.last.q.clone(),pole:h.last.pole.clone()}:pose(h.c));}
   if(s.ring&&!was.ring&&was.inSheath&&!s.inSheath){kind='ring';t=0;elbow.at=null;x0=blade.x;hands.forEach(h=>h.from=h.last?{p:h.last.p.clone(),q:h.last.q.clone(),pole:h.last.pole.clone()}:pose(h.c));}
   const ended=was.attacking&&!attacking&&!s.ring&&!s.airborne,starts=!was.attacking&&attacking&&since<.12;since=s.drawing?0:since+dt;if(ended||starts||was.drawing&&!s.drawing){shake=3;if(!blade.free||!busyWas){hands[1].rel=null;}}else if(shake>0)shake--;changed=shake>0||s.drawing!==was.drawing;
   if(kind==='draw'&&!s.drawing||kind==='sheathe'&&!s.drawing){const by=kind;kind=null;trigger(rows.filter(r=>r.j!==hips&&!(/Leg|Foot|Toe/.test(r.j.name))),dt);void by;}
   else if(rolls&&(kind||!was.rolls&&since<.3)){kind=null;blade.fly=null;shake=3;rollShake=2;}if(shake>0&&(!rolls||since<.3&&!was.rolls||rollShake-->0))trigger(rows.filter(r=>r.j!==hips&&!(/Leg|Foot|Toe/.test(r.j.name))),dt);was.rolls=rolls;
   if(kind==='draw'){if(s.airborne)resume=Math.max(DRAW.pull,own);else own+=Math.max(0,s.drawT-(begins?0:was.drawT));t=own;}else if(kind==='sheathe')t=s.drawT;else if(kind==='ring'){t+=dt;if(!s.ring||t>.55){if(t<=.4)trigger(rows.filter(r=>r.j!==hips&&!(/Leg|Foot|Toe/.test(r.j.name))),dt);kind=null;blade.fly=null;}}
   if(lead>0){lead-=dt;for(const r of rows){fade(r.o,DRAW.lead,dt);}if(lead<=0)drop(rows);}
   const busy=busyNow=busyWas=!!(kind||swivel.x>.002||aside.x>.0005||lead>0||blade.sinceFree<.5||blade.x>.0005&&!blade.free||back.x>.0005||Math.abs(leg.out.x)>1e-3||Math.abs(sink.x)>.0005||look.x>.004||down.x>.004||feet.some(f=>f.at));
   if(busy||!s.inSheath||blade.seat==null){root.computeWorldMatrix(true);root.getWorldMatrix().invertToRef(toModel);}
   if(busy)work(dt,s,T,attacking);else{blade.free=!s.inSheath;blade.x=0;if(s.inSheath&&blade.seat==null)blade.seat=place(T.sword.n).s;/* how large it is in its sheath: known before the first draw */if(s.inSheath)blade.lp=blade.bp=null;else{const g=place(T.sword.n);blade.bp=blade.lp;blade.bq=blade.lq;blade.bs=blade.ls;blade.lp=g.p;blade.lq=g.q;blade.ls=g.s;}}
   s.tube=busy&&!blade.free;// (stance.js: the blade is still inside)
   // ---- kept for the next frame
   if(busy)readPose(rig);
   for(const h of hands){if(!h.last)h.last={p:V(0,0,0),q:new Quaternion(),pole:V(0,0,0)};h.last.p.copyFrom(h.c.p);h.last.q.copyFrom(h.c.q);h.last.pole.copyFrom(across(h.b.p.subtract(h.a.p),h.c.p.subtract(h.a.p).normalize()));}
   for(const f of feet){(f.lastP??=V(0,0,0)).copyFrom(f.c.p);(f.lastQ??=new Quaternion()).copyFrom(f.c.q);}
   for(const r of rows){r.inWas.copyFrom(r.in);r.before.copyFrom(r.was);r.was.copyFrom(r.j.node.rotationQuaternion);}was.drawing=s.drawing;was.drawT=s.drawT;was.ring=s.ring;was.inSheath=s.inSheath;was.state=s.state;was.attacking=attacking;
  }};
 function toWorld(f){const m=root.getWorldMatrix();f.w=Vector3.TransformCoordinates(f.at,m);f.wq=root.rotationQuaternion.multiply(f.q);}
 function work(dt,s,T,attacking){
  const [L,R]=hands;if(kind!=='sheathe')R.lean=0;const p=t,G=place(T.sword.n),A=place(T.sheath.n),stand=!s.moving&&!s.airborne&&s.rollT==null,easeIn=(a,b)=>smooth(a,b,p);
  // each hand as the game has it, seen from the blade as the game has it
  const gq=inv(G.q),seen=hands.map(h=>({p:rot(h.c.p.subtract(G.p),gq),q:gq.multiply(h.c.q)}));
  if(kind==='draw'&&was.inSheath&&!s.inSheath)trigger(TRUNK,dt);
  // the game puts the sword from the sheath into her hand, or back, from one picture to the next, and the body under her stands otherwise with it than without (her trunk by 4 to 7 degrees): that is led over, before the lean
  // after the hilt is laid on it
  if(kind==='draw'&&was.inSheath&&!s.inSheath||kind==='sheathe'&&!was.inSheath&&s.inSheath){for(const r of TRUNK){r.o.x=log((lead>0?exp(r.o.x).multiply(r.inWas):r.inWas).multiply(inv(r.in)));r.o.v=V(0,0,0);r.on=true;}lead=.45;}
  // a hand that lets go is led over from where it was
  if(kind==='sheathe'&&p>=DRAW.open&&!R.let){R.let=true;R.from=R.last;R.lets=0;}if((kind==='draw'&&p>=.80||kind==='sheathe'&&p>=DRAW.leave)&&!L.let){L.let=true;trigger(LEFT,dt);}
  // ---- the body: what is left of a jump, hips, trunk, head
  if(lead>0){for(const r of rows)if(r.j!==hips&&r.o.x.lengthSquared()>1e-10){r.j.node.rotationQuaternion.copyFrom(exp(r.o.x).multiply(r.in).normalize());r.j.node.markAsDirty();}}
  readPose(rig);const H0={p:hips.p.clone(),q:hips.q.clone()},soles=!stand?null:feet.map(f=>({p:f.c.p.clone(),q:f.c.q.clone(),k:f.knee.p.subtract(f.c.p.add(J(f.limb).p).scale(.5))}));let lowered=false;
  {const want=!stand?0:kind==='draw'?-DRAW.sink*(easeIn(0,.24)*(1-.45*easeIn(.45,1))):kind==='ring'?-.02*smooth(0,.06,t)*(1-smooth(.12,.3,t)):kind==='sheathe'?-.012*easeIn(.2,.5)*(1-easeIn(.72,1)):0;sink.to(want,dt);sway.to(!stand||kind!=='draw'?0:.018*easeIn(0,.22)-.036*easeIn(.26,.62)+.018*easeIn(.75,1),dt);if(Math.abs(sink.x)+Math.abs(sway.x)>1e-5){kit.shift(V(sway.x,sink.x,0));lowered=true;}}
  ringTurn.to(kind==='ring'?DRAW.ring.turn*smooth(0,DRAW.ring.hand,t)*(1-smooth(DRAW.ring.out-.03,DRAW.ring.out+.19,t)):0,dt);if(ringTurn.x>1e-3){kit.read();const share=[.3,.35,.35];spine.forEach((j,i)=>{kit.turn(j,Y,ringTurn.x*share[i]);kit.read();});}
  // putting away: her hips turn a little to the hilt, her trunk stays nearly upright, the left hand swings the sheath's mouth round to the point
  {const w=kind==='sheathe'?easeIn(.02,.34)*(1-easeIn(.56,.80)):kind==='draw'&&!s.airborne?clamp((rot(Y,A.q).x+.52)/.42,0,1)*easeIn(.20,.52)*(1-easeIn(.72,1)):0;swivel.to(w,dt);if(swivel.x>1e-3){kit.read();const f2=stand&&!s.moving?['Left','Right'].map(n=>pose(J(n+'Foot'))):null,by=-11*D*swivel.x;kit.turn(hips,Y,by);kit.read();kit.turn(spine[0],Y,-by);kit.read();if(f2)['Left','Right'].forEach((n,i)=>{kit.reach(n+'UpLeg',f2[i].p,{pole:soles?.[i].k.length()>.01?soles[i].k:null,keep:false});kit.set(J(n+'Foot'),f2[i].q);});kit.read();}
   if(kind==='sheathe'||kind==='draw'&&!s.airborne){kit.read();const v=neck.p.subtract(hips.p).normalize(),tilt=Math.acos(clamp(v.y,-1,1)),most=9*D+5*D*(1-Math.exp(-Math.max(0,tilt-9*D)/(5*D)));if(tilt>9*D){const ax=Vector3.Cross(v,Y).normalize(),by=(tilt-most)*smooth(0,.12,p);spine.forEach((j,i)=>{kit.turn(j,ax,by*[.4,.4,.35][i]);kit.read();});}}}
  if(lowered&&soles){kit.read();feet.forEach((f,i)=>{kit.reach(f.limb,soles[i].p,{pole:soles[i].k.length()>.01?soles[i].k:null,keep:false});kit.set(f.c,soles[i].q);});}
  readPose(rig);
  // the sheath goes with her hips, and back along itself in her left hand
  {const want=kind==='draw'?DRAW.back*easeIn(.18,.60)*(1-easeIn(.70,1)):kind==='ring'?.05*smooth(.04,.14,t)*(1-smooth(.2,.36,t)):0;back.to(want,dt);}
  const turn=hips.q.multiply(inv(H0.q)),moved=q=>({p:hips.p.add(rot(q.p.subtract(H0.p),turn)),q:turn.multiply(q.q).normalize()}),B=moved(A),d=rot(Y,B.q).normalize();
  if(back.x>1e-5||Math.abs(sink.x)+Math.abs(sway.x)>1e-5){B.p.subtractInPlace(d.scale(back.x));}
  aside.to(kind==='draw'?.016*easeIn(.05,.3)*(1-easeIn(.9,1)*.3):kind==='sheathe'?.008*easeIn(.02,.2)*(1-easeIn(.86,1)):kind==='ring'?.016*smooth(.02,.09,t)*(1-.6*smooth(.3,.5,t)):0,dt);B.p.addInPlace(rot(V(aside.x,0,0),turnOf(hips)));
  if(swivel.x>1e-3){B.q.copyFrom(Quaternion.RotationAxis(Y,-DRAW.swing*swivel.x).multiply(B.q).normalize());B.p.addInPlace(V(-.012,.008,.03).scale(swivel.x));}
  const swung=clearOf(B,dt,false)/* sheath-rest.js keeps it clear of thigh and skirt */;
  if(swung||swivel.x>1e-3||aside.x>1e-5||back.x>1e-5||Math.abs(sink.x)+Math.abs(sway.x)>1e-5){const how=B.q.multiply(inv(A.q));show(T.sheath,B.p,B.q);if(T.harness){const h=place(T.harness.n);show(T.harness,B.p.add(rot(h.p.subtract(A.p),how)),how.multiply(h.q).normalize());}}
  const mouth={p:B.p,d:rot(Y,B.q).normalize(),z:rot(V(0,0,1),B.q).normalize()};// (z: through the sheath, to her)
  // ---- the blade: in the sheath, `x` out of it; or free
  const seatS=G.s*(T.sword.seat??=1),len=(GUARD-TIP),scaleSeat=s.inSheath?1:Math.min(1,(blade.seat??G.s)/G.s);if(s.inSheath&&!(s.drawing==='draw'&&p>.6))blade.seat=G.s;void seatS;
  const full=len*(blade.seat??G.s)+DRAW.past,tube=x=>({p:mouth.p.add(mouth.d.scale(x-GUARD*(blade.seat??G.s))),q:B.q.clone()});let W=null,sz=null;
  const free=()=>{// as the game has it, and what is left of the way there
   fade(blade.p,DRAW.lead,dt);fade(blade.q,DRAW.lead,dt);const q=exp(blade.q.x).multiply(G.q).normalize(),g=G.p.add(rot(V(0,GUARD*G.s,0),G.q)).add(blade.p.x);return {p:g.subtract(rot(V(0,GUARD*G.s,0),q)),q};};
  const drop2=()=>{blade.p=rest0();blade.q=rest0();},letGo=()=>{// from where the blade was shown last
   const g=(o,k)=>o.p.add(rot(V(0,GUARD*k,0),o.q)),now=g(G,G.s),L={p:blade.lp,q:blade.lq};if(!L.p){blade.p=rest0();blade.q=rest0();return;}const lg=g(L,blade.ls),bg=blade.bp?g({p:blade.bp,q:blade.bq},blade.bs):lg;blade.p.x=lg.subtract(now);const gt=blade.gq?log(G.q.multiply(inv(blade.gq))):V(0,0,0),gm=blade.gp?now.subtract(blade.gp):V(0,0,0);if(gt.length()>45*D||gm.length()>.09){gt.setAll(0);gm.setAll(0);}blade.p.v=dt>0?most(lg.subtract(bg).subtract(gm).scale((shake>0?.2:.6)/dt),4):V(0,0,0);blade.q.x=log(blade.lq.multiply(inv(G.q)));blade.q.v=dt>0&&blade.bq?most(log(blade.lq.multiply(inv(blade.bq))).subtract(gt).scale(.9/dt),24):V(0,0,0);};
  if(!blade.free){// ---- in the sheath
   let want=0;if(kind==='draw'){if(s.airborne)want=x0=blade.x*Math.exp(-dt*20);else{const from=Math.max(DRAW.pull,Math.min(resume,DRAW.out-.02)),u=clamp((p-from)/(DRAW.out-from),0,1);want=Math.min(mix(x0,full,u*u*(1.9-.9*u)),blade.x+dt*full/.095);}}else if(kind==='ring'){const u=clamp((t-DRAW.ring.pull)/(DRAW.ring.out-DRAW.ring.pull),0,1);want=mix(x0,full,u*u*(1.8-.8*u));}
   else if(kind==='sheathe'){const a=clamp((p-DRAW.point)/(.455-DRAW.point),0,1),b=clamp((p-.455)/(DRAW.seat-.455),0,1);want=full+.02-.045*a-(full-.025)*(b<.86?smooth(0,1,b/.86*.93)/smooth(0,1,.93)*.955:mix(.955,1,1-(1-(b-.86)/.14)**2));want=Math.max(0,want);}
   else if(!s.inSheath){want=Math.min(full,blade.x+dt*full/.09);}else if(s.drawing){const gx=clamp(Vector3.Dot(G.p.add(rot(V(0,GUARD*G.s,0),G.q)).subtract(A.p),rot(Y,A.q)),0,full);want=blade.x+(gx-blade.x)*(1-Math.exp(-dt*40));}else want=blade.x*Math.exp(-dt*20);
   blade.x=want;if(want>=full-1e-4&&kind!=='sheathe'){W=tube(full);blade.free=true;blade.sinceFree=0;blade.bp=blade.lp;blade.bq=blade.lq;blade.bs=blade.ls;blade.lp=W.p;blade.lq=W.q;blade.ls=G.s*scaleSeat;blade.fly=kind==='ring'?{g:W.p.add(rot(V(0,GUARD*G.s*scaleSeat,0),W.q)),q:W.q}:null;if(!s.inSheath)letGo();}else W=tube(want);sz=scaleSeat;}
  else{blade.sinceFree+=dt;
   if(s.inSheath&&kind!=='sheathe'){W=tube(blade.x=full);sz=1;blade.pending=true;}// out a frame before the game has it in her hand
   else{const leapt=!attacking&&blade.gq&&(Math.acos(clamp(Math.abs(Quaternion.Dot(G.q,blade.gq)),0,1))*2>32*D||Vector3.Distance(G.p.add(rot(V(0,GUARD*G.s,0),G.q)),blade.gp)>.10);if(blade.pending||changed||leapt){blade.pending=false;letGo();}
    const F=s.rollT!=null?{p:G.p.clone(),q:G.q.clone()}:free();if(kind==='sheathe'){const k=smooth(.02,DRAW.point,p),E=tube(full+.02);W={p:lerp(F.p.add(rot(V(0,GUARD*G.s,0),F.q)),E.p.add(rot(V(0,GUARD*G.s,0),E.q)),k),q:slerp(F.q,E.q,k)};W.p.subtractInPlace(rot(V(0,GUARD*G.s,0),W.q));if(p>=DRAW.point){blade.free=false;blade.x=full+.02;W=E;}}
    else if(kind==='ring'&&blade.fly){const u=clamp(blade.sinceFree/DRAW.ring.fly,0,1),k=mix(u,smooth(0,1,u),.6),b={g:G.p.add(rot(V(0,GUARD*G.s,0),G.q)),q:G.q},w=swing(blade.fly,b,k);W={p:w.g.subtract(rot(V(0,GUARD*G.s,0),w.q)),q:w.q};const j=1-smooth(0,.12,blade.sinceFree);if(j>0&&scaleSeat<1)sz=mix(1,scaleSeat,j);if(u>=1){blade.fly=null;drop2();}}
    else{W=F;const k=1-smooth(0,.12,blade.sinceFree);if(k>0&&scaleSeat<1)sz=mix(1,scaleSeat,k);}}}
  const herOwn=!attacking&&(!!kind||lead>0);if(W&&blade.free&&!s.inSheath&&s.rollT==null&&kind!=='sheathe'&&(herOwn||pull.x>1e-4||ward.x>1e-4||room.x>1e-4)){const g=W.p.add(rot(V(0,GRIP*G.s,0),W.q)).subtract(R.a.p),n=g.length(),over=n-(R.la+R.lb)*.985-.03;pull.to(herOwn?Math.max(0,over):0,dt);if(pull.x>1e-4)W.p.subtractInPlace(g.scale(pull.x/n));
   const near=W.p.add(rot(V(0,GRIP*G.s,0),W.q)),low=J('Spine2').p.z+.25*smooth(.42,.20,Math.abs(near.x-R.a.p.x))-near.z;ward.to(herOwn||since<.15?Math.max(0,low)*(kind?1:1-smooth(.1,.4,since)):0,dt);W.p.z+=ward.x;const arm=W.p.add(rot(V(0,GRIP*G.s,0),W.q)).subtract(R.a.p),long=arm.length();room.to((herOwn||since<.15)?Math.max(0,.33-long)*(kind?1:1-smooth(.1,.4,since)):0,dt);if(room.x>1e-4)W.p.addInPlace(arm.scale(room.x/Math.max(long,.05)));}else{room.set(0);pull.set(0);ward.set(0);}
  if(W){const k=sz==null||Math.abs(sz-1)<1e-4?null:sz;if(k!=null){/* the guard stays where it is */}show(T.sword,W.p,W.q,k);}const Ws=G.s*(sz??1);blade.gp=G.p.add(rot(V(0,GUARD*G.s,0),G.q));blade.gq=G.q;
  blade.bp=blade.lp;blade.bq=blade.lq;blade.bs=blade.ls;blade.lp=W.p.clone();blade.lq=W.q.clone();blade.ls=Ws;
  const guard=W.p.add(rot(V(0,GUARD*Ws,0),W.q)),grip=W.p.add(rot(V(0,GRIP*Ws,0),W.q)),toGuard=rot(V(0,-1,0),W.q).normalize();if(s.hilt){s.hilt.p.copyFrom(grip);s.hilt.t.copyFrom(toGuard);}void guard;
  // ---- head: on the foe; when she puts the blade away a short look down to the mouth
  {look.to((kind==='draw'||kind==='ring')&&!s.airborne?1:0,dt);down.to(kind==='sheathe'?easeIn(.10,.26)*(1-easeIn(.52,.68)):0,dt);
   if(look.x+down.x>.004){head.fwd??=rot(V(0,0,1),inv(head.restQ));const now=rot(head.fwd,head.q).normalize(),eye=head.p.add(V(0,.09,0)),foe=V(0,-.04,1).normalize(),low=mouth.p.subtract(eye).normalize();let to=now.clone();to=lerp(to,foe,look.x*.85).normalize();to=lerp(to,low,down.x*.5).normalize();
    const ax=Vector3.Cross(now,to),l=ax.length();if(l>1e-4){ax.scaleInPlace(1/l);const by=Math.atan2(l,Vector3.Dot(now,to));kit.turn(neck,ax,by*.4);kit.read();kit.turn(head,ax,by*.6);}}}
  // ---- feet: a planted foot stays, a foot that goes steps
  if(feet.some(f=>f.at)){if(!stand)for(const f of feet)f.at=null;else{const bare=root.getWorldMatrix().clone().invert(),rq=inv(root.rotationQuaternion);
   feet.forEach((f,i)=>{if(!f.at)return;const base=f.base0={p:f.c.p.clone(),q:f.c.q.clone()};if(kind==='draw'){base.q=flat(f,f.c.q);base.p.y=f.c.restP.y;}let at=Vector3.TransformCoordinates(f.w,bare),q=rq.multiply(f.wq);const el=kind==='draw'?p*.42:f.el=(f.el??.42)+dt;if(kind==='draw')f.el=el;
    if(i===0){const u=clamp((el-DRAW.step[0])/(DRAW.step[1]-DRAW.step[0]),0,1);if(u>0&&!f.landed){const k=smooth(0,.86,u);{let to=base.p.add(V(DRAW.wide[0],0,DRAW.wide[1]));if(u>=.6){f.goal??=Vector3.TransformCoordinates(to,root.getWorldMatrix());to=Vector3.TransformCoordinates(f.goal,bare);}at=lerp(at,to,k);}q=slerp(q,base.q,k);at.y=mix(at.y,base.p.y,0)+DRAW.lift*Math.sin(Math.PI*Math.pow(u,1.0));q=Quaternion.RotationAxis(X,(.30*Math.sin(Math.PI*Math.min(1,u*1.6))*(u<.625?1:0)-.16*Math.sin(Math.PI*clamp((u-.5)*2,0,1)))).multiply(q);if(u>=1){f.landed=true;f.at=at.clone();f.q=q.clone();toWorld(f);}}}
    f.put={p:at,q};});
   for(const f of feet)if(f.put){let k=1;if(attacking||kind!=='draw'){f.gone=(f.gone??0)+dt;k=1-smooth(0,.16,f.gone);}const b=f.base0,to=lerp(b.p,f.put.p,k);kit.reach(f.limb,to,{keep:true});kit.set(f.c,slerp(b.q,f.put.q,k));f.put=null;if(k<=0){f.at=null;}}
   if(!feet.some(f=>f.at))for(const f of feet){f.gone=0;f.landed=false;f.el=null;}}}
  readPose(rig);
  // ---- a hilt beyond her arm: she turns and leans after it from the waist
    const reachTo=(h,to,k)=>{const slow=kind==='sheathe',had=h.lean??0,pace=150*D*dt;let left=slow?Math.min(9*D,had+pace):(kind==='ring'?16:9)*D,all=0,round_=null;for(let n=0;n<3;n++){const a=to.subtract(h.a.p),far=a.length(),miss=(far-(h.la+h.lb)*.965)*k;h.miss=miss;if(miss<.002||left<=0)break;a.scaleInPlace(1/far);const b=h.a.p.subtract(spine[0].p),c=Vector3.Cross(b,a),lever=c.length();if(lever<.05)break;c.scaleInPlace(1/lever);const by=Math.min(miss/lever,left);left-=by;all+=by;round_=c;h.leant=all;const share=[.3,.35,.35];spine.forEach((j,i)=>{kit.turn(j,c,by*share[i]);kit.read();});}
     // (when the hilt comes nearer from one picture to the next she comes up again no faster than that)
     if(slow&&all<had-pace&&(round_??=h.about)){const by=had-pace-all;all+=by;spine.forEach((j,i)=>{kit.turn(j,round_,by*[.3,.35,.35][i]);kit.read();});}h.lean=all;h.about=round_??h.about;};
  // a hand on the hilt: as it lies there now, and from there to where the game has it, without a jump
  const keep=(h,to)=>{const q=inv(W.q);h.rel={p:rot(to.p.subtract(W.p),q),q:q.multiply(to.q)};},rides=h=>{const o=seen[h.i];if(!h.rel)h.rel={p:o.p.clone(),q:o.q.clone()};else{const k=1-Math.exp(-dt*mix(3,17,smooth(0,.10,blade.sinceFree)));h.rel.p=lerp(h.rel.p,o.p,k);h.rel.q=slerp(h.rel.q,o.q,k).normalize();}return {p:W.p.add(rot(h.rel.p,W.q)),q:W.q.multiply(h.rel.q).normalize(),pole:null};},rel=()=>{const o=seen[1];R.own1=0;if(!R.at)elbow.at=null;else elbow.at=R.at;if(Math.hypot(o.p.x,o.p.z)>.125||o.p.y<GUARD*G.s-.10||o.p.y>1.12*G.s+.10){R.own1=1;const g=grasp(R,grip,toGuard,side(R,grip,toGuard,V(-.85,-.35,.2),dt)),q=inv(W.q);o.p=rot(g.p.subtract(W.p),q);o.q=q.multiply(g.q);}return rides(R);};
  // ---- right hand
  {const h=R;let to=null,shut=0;const round=()=>grasp(h,grip,toGuard,sideNow??(sideNow=side(h,grip,toGuard,lerp(V(-.80,-.45,.40),V(-.85,.05,.45),blade.free?1:smooth(0,full*.8,blade.x)),dt)));let sideNow=null;
   if(kind==='draw'||kind==='ring'){const k=kind==='draw'?easeIn(0,DRAW.hand):smooth(0,DRAW.ring.hand,t),g0=round();reachTo(h,g0.p,k);sideNow=null;const g=round();shut=kind==='draw'?smooth(.13,.235,p):smooth(.02,.06,t);
     if(k<1&&h.from){to=between(h.from,g,k);to.p.addInPlace(V(-.02,.03,.07).scale(Math.sin(Math.PI*k)));to.pole=lerp(h.from.pole??g.pole,g.pole,k);}else to=g;
     keep(h,to);if(blade.free&&!s.inSheath&&blade.sinceFree>0){to=rel();to.pole=eased(h,dt);}}
   else if(kind==='sheathe'&&p<DRAW.open){const u=smooth(.03,DRAW.point-.05,p),g0=round();reachTo(h,g0.p,u);sideNow=null;const g=round(),r=rel();to=u<1?between(r,g,u):g;to.pole=lerp(eased(h,dt),g.pole,u);if(u<1)keep(h,to);shut=1-smooth(DRAW.seat,DRAW.open,p);h.let=false;}
   else if(kind==='sheathe'&&h.from){reachTo(h,h.a.p,0);h.lets+=dt;const u=smooth(0,.21,h.lets);if(u<1){to=between(h.from,pose(h.c),u);to.p.addInPlace(V(-.03,.015,.06).scale(Math.sin(Math.PI*u)));to.pole=lerp(h.from.pole,across(h.b.p.subtract(h.a.p),h.c.p.subtract(h.a.p).normalize()),u);}}
   else if(!s.inSheath&&(lead>0||blade.sinceFree<.5)){to=rel();to.pole=eased(h,dt);}
   else if(!s.inSheath===false&&blade.x>.002&&s.rollT==null&&!s.airborne){to=round();shut=1;}
   if(s.rollT!=null){to=null;// rolled away while drawing: the hand stays on the hilt until the blade is out and her roll has her arms
    const u=blade.free?1-smooth(.02,.20,blade.sinceFree):1;if(s.drawing||u>0&&blade.sinceFree<.2&&since<.4){sideNow=null;const g=round(),b=pose(h.c);if(u>0){to=between(b,g,u);to.pole=lerp(across(h.b.p.subtract(h.a.p),h.c.p.subtract(h.a.p).normalize()),g.pole,u);}}}
   if(to)lay(h,to);void shut;}
  // ---- left hand
  {const h=L;let to=null,shut=0;const th=throat(h,mouth);
   if(kind==='draw'){const k=easeIn(0,DRAW.left);if(p<.80){to=k<1&&h.from?between(h.from,th,k):th;shut=smooth(.04,.16,p);h.let=false;s.palm=k;}}
   else if(kind==='ring'){const k=smooth(0,.045,t);to=k<1&&h.from?between(h.from,th,k):th;shut=s.palm=k;if(t>DRAW.ring.out+.05){const r={p:W.p.add(rot(seen[0].p,W.q)),q:W.q.multiply(seen[0].q).normalize(),pole:eased(h,dt)},u=smooth(DRAW.ring.out+.05,DRAW.ring.out+DRAW.ring.fly,t);to=between(th,r,u);to.pole=lerp(th.pole,r.pole,u);shut=s.palm=1-u;}}
   else if(kind==='sheathe'){if(p<DRAW.leave){const k=easeIn(0,.16);to=k<1&&h.from?between(h.from,th,k):th;shut=smooth(.03,.2,p);h.let=false;s.palm=k;}}
   else if(s.ring&&!s.inSheath&&blade.sinceFree<.5)to={p:W.p.add(rot(seen[0].p,W.q)),q:W.q.multiply(seen[0].q).normalize(),pole:eased(h,dt)};
   if(to)lay(h,to);wrap(h,shut);}
 }
}
