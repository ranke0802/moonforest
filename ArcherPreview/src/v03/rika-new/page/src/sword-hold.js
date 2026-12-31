// (copied from the comparison page by sync.sh: do not change here)
// A drawn sword in her right hand alone goes where that hand goes: her arm swings its own way when she runs, lands or recovers from a cut, and the game's place for the blade was up to 7 cm beside it.
// Where the grip lies in her palm says grasp.js. While she draws or rolls the hand goes to the sword instead; there the sword only gives what her arm is too short for.
// And the sword TURNS OVER TIME. The game's place for it leaps from one picture to the next (72 degrees in every cut from vom Tag, up to 178 about itself where the way is counted from the other hand; a guard broken by a
// roll: 67 cm). From guard to guard, in the thrusts and the four cuts it goes the way laid beforehand (BLADE, tools/way-lay.mjs: the game's own way as a sword can go it, its middle at the same moment, so that a blow
// falls when it falls). Whatever else leaps is left behind and made good softly; and nothing goes faster than CUT degrees a second: filmed cuts turn 1000 to 2000 at their fastest.
// (A blade with two edges looks the same turned half about itself: such a half turn is none, and not shown.)
// Shown for one frame, leave() puts it back, so hits and trail keep the game's place.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BLADE,SHOWN} from './grasp-table.js';
import {createGrasp,createTrunk} from './grasp.js';
// most, speed: metres on her the most it is moved to her hand, and how fast it is taken along (1/s)
// cut: never faster than so many metres and degrees a second against her chest; back: what was left behind is made good so fast (1/s), with both hands on it and with one; ends: before the end of a laid way the game's own is gone over to
// rest: a guard held longer than the first (s) lies still: what goes slower than so many metres and degrees a second is followed softly (the last, 1/s), from twice that on at once (a parry, a bind)
// near: grip and pommel as thick as the first (m, half) stay out of her trunk but for the second, moved no farther than the third and so fast (1/s; drawn back to her after the first cut the pommel lay 55 mm in her corset)
export const HOLD=Object.freeze({most:.20,speed:36,cut:[7,1500],back:[30,24],ends:.20,rest:[.9,.18,40,12],near:[.020,.003,.09,34]});
export function createSwordHold({rig,scale=()=>1,spec=HOLD}){
 const grip=createGrasp({rig}),d=new Vector3(),was=new Vector3(),wasQ=new Quaternion(),inv=new Matrix(),s=grip.sides[1];let n=null,up=null,on=false,w=0;
 // ---- seen from her chest: the grip's place (g) and the sword's turn (c), as the game has them; p0, q0: as they were shown last; gone: what is left behind, and how fast it is made good
 const trunk=createTrunk({rig}),chest=rig.joint('Spine2'),unchest=Quaternion.Inverse(chest.restQ),V=()=>new Vector3(),Q=()=>new Quaternion(),C=Q(),iC=Q(),g=V(),y=V(),e=V(),p0=V(),gone={p:V(),v:V(),r:V(),u:V(),on:false},at=V(),b=Q(),c=Q(),c0=Q(),t=Q(),r=Q(),q0=Q(),laid={g:V(),q:Q(),as:Q()};const aside=V();let seen=false,key=null;
 const fades=(x,v,k,dt)=>{const E=Math.exp(-k*dt);for(const a of ['x','y','z']){const m=(v[a]+k*x[a])*dt;v[a]=(v[a]-k*m)*E;x[a]=(x[a]+m)*E;}},none=()=>{for(const k of ['p','v','r','u'])gone[k].setAll(0);gone.on=false;};
 const half=q=>q.copyFromFloats(-q.z,q.w,q.x,-q.y),far4=(a,b)=>Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w),nearer=(q,to)=>{const n=far4(q,to);t.copyFrom(q);half(t);if(far4(t,to)>n)q.copyFrom(t);return q;};// (q turned half about the sword's own axis: q (0 1 0 0))
 const bend=(q,o)=>{const k=q.w<0?-1:1,n=Math.sqrt(q.x*q.x+q.y*q.y+q.z*q.z),a=n<1e-9?0:2*Math.atan2(n,q.w*k)*k/n;return o.copyFromFloats(q.x*a,q.y*a,q.z*a);},turn=(v,o)=>{const l=v.length(),h=l<1e-9?.5:Math.sin(l/2)/l;return o.copyFromFloats(v.x*h,v.y*h,v.z*h,Math.cos(l/2));};
 // the laid way of a movement at a time: thirty times a second the grip's place (three numbers, 1/20000 m) and the turn (four)
 const tagOf=k=>rig.trunk?.hung&&k.includes('vom_tag')?'hung '+k:k;/* (vom Tag as it was before 30 Dec has ways of its own: stance.js TURN.tagBlade) */const ways=new Map(),wayOf=k=>{let w=ways.get(k);if(w===undefined){const text=BLADE?.[k];w=null;if(text){const s=atob(text);w=new Float32Array(s.length>>1);for(let n=0;n<w.length;n++){let v=s.charCodeAt(n*2)|s.charCodeAt(n*2+1)<<8;if(v>32767)v-=65536;w[n]=n%7<3?v/20000:v/32767;}}ways.set(k,w);}return w;};
 function way(what,k){const w=what?.key?wayOf(tagOf(what.key)):null;if(!w)return 0;const n=w.length/7,end=(n-1)/30,left=(end-what.time)/spec.ends;if(!(left>0))return 0;const f=Math.max(0,Math.min(n-1.0001,what.time*30)),i=f|0,u=f-i,at=j=>{const r=m=>w[Math.max(0,Math.min(n-1,m))*7+j],p=r(i-1),q=r(i),x=r(i+1),v=r(i+2);return q+.5*((x-p)*u+(2*p-5*q+4*x-v)*u*u+(3*q-p-3*x+v)*u*u*u);};
  laid.g.copyFromFloats(at(0)*k,at(1)*k,at(2)*k);laid.q.copyFromFloats(at(3),at(4),at(5),at(6)).normalize();laid.as.copyFrom(laid.q);return left<1?left*left*(3-2*left):1;}
 // A guard called with the sword in its sheath, or in her hanging hand: the game has no way for it that a sword can go (through her hair, mostly). From where it is, out to her left and ahead, if the guard lies behind her
 // over the top, to where every way to that guard ends; the grip in a bow before her
 const ent={on:false,t:0,T:.3,guard:null,g0:V(),g1:V(),mid:V(),q:[],way:'',w:V()},endOf=g=>{const old=tagOf('>'+g).startsWith('hung'),k=Object.keys(BLADE??{}).find(k=>k.endsWith('>'+g)&&k.startsWith('hung ')===old),w=k&&wayOf(k);return w?w.slice(w.length-7):null;},dirOf=(q,o)=>o.copyFromFloats(0,-1,0).rotateByQuaternionToRef(q,o),arc=(a,b,u)=>{const w=Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(a,b)))),s=Math.sin(w);return s<1e-5?a.clone():a.scale(Math.sin((1-u)*w)/s).addInPlace(b.scale(Math.sin(u*w)/s)).normalize();};
 const endsQ=new Map(),endQ=g0=>{const g=g0,id=tagOf(g0);let q=endsQ.get(id);if(q===undefined){const e=endOf(g);q=e?new Quaternion(e[3],e[4],e[5],e[6]).normalize():null;endsQ.set(id,q);}return q;};
 function sets(what,k,sheathed){const e=endOf(what.guard);if(!e)return;ent.on=true;ent.t=0;ent.guard=what.guard;ent.g0.copyFrom(p0);ent.g1.copyFromFloats(e[0]*k,e[1]*k,e[2]*k);const q1=new Quaternion(e[3],e[4],e[5],e[6]).normalize(),a=dirOf(q0,V()),b=dirOf(q1,V()),P=[a],N=24;
  if(sheathed)P.push(new Vector3(.78,.02,.62).normalize());else if(Vector3.Dot(a,b)<.2)P.push(new Vector3(a.x*.4,.05,.9).normalize());if(b.z<.25&&b.y<.8)P.push(new Vector3(.30,.93,.22).normalize());P.push(b);
  const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(P[i-1],P[i])))));const all=L[L.length-1]||1e-6,at=x=>{x=Math.max(0,Math.min(1,x))*all;let i=1;while(i<P.length-1&&x>L[i])i++;return arc(P[i-1],P[i],(x-L[i-1])/Math.max(1e-6,L[i]-L[i-1]));},dir=x=>{const w=.16*Math.min(1,4*x*(1-x)+1e-6);return at(x-w).addInPlace(at(x)).addInPlace(at(x+w)).normalize();};
  // taken along by the blade alone, and what is left to turn about itself (never more than a quarter: half turned it is the same) spread over the way
  const q=q0.clone(),u=Q(),out=[q0.clone()];let was=a;for(let i=1;i<=N;i++){const d=dir(i/N);Quaternion.FromUnitVectorsToRef(was,d,u);q.copyFrom(u.multiply(q)).normalize();out.push(q.clone());was=d;}
  nearer(q1,q);const left=bend(q1.multiply(Quaternion.Inverse(q)),V()),rest=Vector3.Dot(left,b);out.forEach((x,i)=>{const v=i/N,h=v*v*(3-2*v),f=dirOf(x,V());x.copyFrom(turn(f.scaleInPlace(rest*h),u).multiply(x)).normalize();});ent.q=out;ent.T=Math.max(.24,1.7*all/(spec.cut[1]*Math.PI/180));Vector3.LerpToRef(ent.g0,ent.g1,.5,ent.mid);ent.mid.addInPlaceFromFloats(0,.03*k/1.3,(b.z<-.2?.28:.15)*k/1.3);}
 // where it is now -> g, c
 function enters(dt){ent.t+=dt;const x=Math.min(1,ent.t/ent.T),k=x*x*(3-2*x),n=ent.q.length-1,f=Math.min(n-1e-6,k*n),i=f|0,v=1-k;Quaternion.SlerpToRef(ent.q[i],ent.q[i+1],f-i,c);g.copyFromFloats(ent.g0.x*v*v+2*ent.mid.x*v*k+ent.g1.x*k*k,ent.g0.y*v*v+2*ent.mid.y*v*k+ent.g1.y*k*k,ent.g0.z*v*v+2*ent.mid.z*v*k+ent.g1.z*k*k);}
 function calm(dt,sword,both,what,alone=false){
  for(const l of line(chest.node))l.computeWorldMatrix(true);sword.computeWorldMatrix(true);const m=sword.getWorldMatrix().m,k=Math.hypot(m[4],m[5],m[6]),far=k*.62;b.copyFrom(sword.absoluteRotationQuaternion);const T=rig.trunk?.on?rig.trunk:null;/* (the chest as it was before she turned to the hilt, stance.js: the sword stays where it is in the world) */at.copyFrom(chest.node.getAbsolutePosition());if(T){chest.node.absoluteRotationQuaternion.multiplyToRef(T.L,t);t.multiplyToRef(unchest,C);T.d.rotateByQuaternionToRef(chest.node.absoluteRotationQuaternion,e);at.addInPlace(e.scaleInPlace(scale()));}else chest.node.absoluteRotationQuaternion.multiplyToRef(unchest,C);Quaternion.InverseToRef(C,iC);
  g.copyFromFloats(m[12]+m[4]*.62,m[13]+m[5]*.62,m[14]+m[6]*.62).subtractInPlace(at).rotateByQuaternionToRef(iC,g);iC.multiplyToRef(b,c);c0.copyFrom(c);
  // (vom Tag: the game's blade hangs down behind her back there; "from the roof" it stands up and back at her shoulder, the edge to who stands before her: author, 12-30)
  {const as=both&&what?.guard?SHOWN?.[tagOf(what.guard)]:null;if(as){g.copyFromFloats(as[0]*k,as[1]*k,as[2]*k);c.copyFromFloats(as[3],as[4],as[5],as[6]);}}
  // where it should be: as the game has it, or on its laid way
  const on1=both||alone&&what?.key?.startsWith('up>')?way(what,k):0;/* (the first cut out of her stand: her right hand alone lifts the sword there, on its laid way too) */let now=on1>0?what.key:null;const first=both&&what?.guard&&!what.key;
  if(!first)ent.on=false,ent.guard=null;else if(seen&&dt>0&&ent.guard!==what.guard&&!what.tube&&what.time<.6){sets(what,k,ent.sheathed);ent.straight=!!T&&what.guard==='vom_tag';if(ent.on&&T){/* (into vom Tag straight to where the hilt will be shown, not by way of the game's place high beside her head) */if(ent.straight){e.copyFrom(T.full).scaleInPlace(scale());ent.g1.addInPlace(e);ent.mid.addInPlace(e.scaleInPlace(.5));}else ent.g0.subtractInPlace(e.copyFrom(T.by).scaleInPlace(scale()));}}if(first&&what.tube)ent.sheathed=true;else if(!first)ent.sheathed=false;
  if(ent.on){const G1=e.copyFrom(g);if(T&&ent.straight)G1.addInPlace(y.copyFrom(T.full).scaleInPlace(scale()));const far=Vector3.Distance(G1,ent.g1),Q1=far4(c,ent.q[ent.q.length-1]),Q2=(t.copyFrom(c),half(t),far4(t,ent.q[ent.q.length-1]));/* (over when the game's own has come there too; as near as ten centimetres: with five the hilt stayed 7 cm beside its place for a whole second and then went there) */if(ent.t>ent.T&&(far<.10&&Math.max(Q1,Q2)>.99||what.time>1.1))ent.on=false;else{now='enter '+what.guard;enters(dt);if(T&&ent.straight)g.subtractInPlace(y.copyFrom(T.by).scaleInPlace(scale()));}}if(on1>0){nearer(laid.q,c);Quaternion.SlerpToRef(c,laid.q,on1,t);c.copyFrom(t);Vector3.LerpToRef(g,laid.g,on1,g);}if(T&&both)g.addInPlace(e.copyFrom(T.by).scaleInPlace(scale()));
  if(both&&trunk){trunk.see(scale());e.setAll(0);const O=chest.node.getAbsolutePosition(),[thick,free,most]=spec.near;for(let n=0;n<2;n++)for(const at of [.72,.86,1.09]){y.copyFromFloats(0,(at-.62)*k,0).rotateByQuaternionToRef(c,y);y.addInPlace(g).rotateByQuaternionToRef(C,y);y.addInPlace(O);const deep=trunk.at(y,thick)-free;if(deep>0){trunk.out.scaleToRef(deep,y);y.rotateByQuaternionToRef(iC,y);e.addInPlace(y);const l=e.length();if(l>most){y.setAll(0);e.scaleInPlace(most/l);}g.addInPlace(y);}}
   // (as much as that, but not from one picture to the next)
   g.subtractInPlace(e);const go=dt>0?1-Math.exp(-dt*spec.near[3]):1;aside.addInPlace(e.subtractInPlace(aside).scaleInPlace(go));g.addInPlace(aside);}else aside.setAll(0);
  if(seen&&dt>0){nearer(c,q0);const [vm,wm]=spec.cut,most=vm*dt*scale(),mw=wm*dt*Math.PI/180;let back=spec.back[both?0:1];
   // another way begins, or one is broken off: all of what lies between is left behind; else only what is faster than a sword goes
   p0.subtractToRef(g,e);if(now!==key){gone.p.copyFrom(e);gone.v.setAll(0);Quaternion.InverseToRef(c,t);q0.multiplyToRef(t,r);bend(r,gone.r);gone.u.setAll(0);gone.on=true;}
   // (in a held guard the old solver twitches as she breathes: two millimetres of the sword are eleven of a nearly straight arm's elbow)
   else if(both&&!(on1>0)&&!ent.on&&what?.time>spec.rest[0]){back=spec.rest[3];const soft=(x,v,most)=>{const h=2-v.length()/dt/most;if(h>0){x.addInPlace(v.scaleInPlace(h<1?h:1));gone.on=true;}};soft(gone.p,e.subtractInPlace(gone.p),spec.rest[1]);Quaternion.InverseToRef(c,t);q0.multiplyToRef(t,r);soft(gone.r,bend(r,e).subtractInPlace(gone.r),spec.rest[2]*Math.PI/180);}
   if(gone.on){fades(gone.p,gone.v,back,dt);fades(gone.r,gone.u,back,dt);if(gone.p.lengthSquared()<1e-7&&gone.r.lengthSquared()<1e-5)none();}
   // as it would be shown, and no faster than that from where it was
   g.addToRef(gone.p,y);y.subtractToRef(p0,e);const l=e.length();if(l>most){e.scaleInPlace(most/l);p0.addToRef(e,y);y.subtractToRef(g,gone.p);gone.v.setAll(0);gone.on=true;}
   turn(gone.r,t);t.multiplyToRef(c,b);Quaternion.InverseToRef(q0,t);b.multiplyToRef(t,r);bend(r,e);const a=e.length();if(a>mw){e.scaleInPlace(mw/a);turn(e,t);t.multiplyToRef(q0,b);Quaternion.InverseToRef(c,t);b.multiplyToRef(t,r);bend(r,gone.r);gone.u.setAll(0);gone.on=true;}
  }else{none();y.copyFrom(g);b.copyFrom(c);}
  key=now;p0.copyFrom(y);q0.copyFrom(b).normalize();seen=true;
  // for the hands (grasp.js): is it shown half turned against the way, or against how every way to this guard ends? Their palms are told from that
  if(what){what.half=null;const ref=on1>0?laid.as:both&&what.guard?endQ(what.guard):null;if(ref){const x=ent.on?ent.q[ent.q.length-1]:q0;t.copyFrom(ref);const n=far4(x,t);half(t);what.half=far4(x,t)>n?180:0;}}
  if(!gone.on&&!(on1>0)&&!(T&&both&&T.by.lengthSquared()>1e-9)&&far4(q0,c0)>1-1e-9)return;
  // there it is shown
  keep(sword);C.multiplyToRef(q0,t);y.rotateByQuaternionToRef(C,g);g.addInPlace(at);y.copyFromFloats(0,far,0).rotateByQuaternionToRef(t,y);g.subtractInPlace(y);
  const P=sword.parent;if(P){P.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(g,inv,sword.position);Quaternion.InverseToRef(P.absoluteRotationQuaternion,b);b.multiplyToRef(t,sword.rotationQuaternion);}else{sword.position.copyFrom(g);sword.rotationQuaternion.copyFrom(t);}
  sword.rotationQuaternion.normalize();sword.markAsDirty();sword.computeWorldMatrix(true);
 }
 const line=x=>{if(line.of!==x){line.of=x;line.l=[];for(let k=x;k?.computeWorldMatrix;k=k.parent)line.l.unshift(k);}return line.l;},keep=sword=>{if(on)return;sword.rotationQuaternion??=sword.rotation.toQuaternion();n=sword;was.copyFrom(sword.position);wasQ.copyFrom(sword.rotationQuaternion);on=true;up=sword.parent;};
 return {leave(){if(on&&n.parent!==up)on=false;if(on){n.position.copyFrom(was);n.rotationQuaternion?.copyFrom(wasQ);n.markAsDirty();on=false;}},rest(){this.leave();w=0;seen=false;key=null;ent.on=false;ent.guard=null;aside.setAll(0);none();},get gone(){return gone;},get ent(){return ent;},get shown(){return {g:p0,q:q0};},
  // held: the sword follows her right hand; gives: it only comes as near as her arm needs it; both: two hands on it; what: {key,time} of the movement that is on (grasp.js onWay)
  update(dt,sword,held,gives=false,both=false,what=null){follow(dt,sword,held,gives);if(sword)calm(dt,sword,both,what,gives);}};
 function follow(dt,sword,held,gives){
   w+=((held?1:0)-w)*(dt>0?1-Math.exp(-dt*spec.speed):0);if(!held&&w<.004)w=0;if(!sword||!s||!(w>0)&&!gives)return;const k=scale();if(!grip.offer(1,sword,k,d))return;
   const l=d.length(),most=spec.most*k;if(l>most)d.scaleInPlace(most/l);d.scaleInPlace(w);
   if(gives&&w<1){// from the shoulder to the wrist as it would be: longer than the arm?
    const x=s.W1.x+d.x-s.S.x,y=s.W1.y+d.y-s.S.y,z=s.W1.z+d.z-s.S.z,far=Math.hypot(x,y,z),lack=Math.min(most,far-(s.La+s.Lf)*.985);if(lack>0){d.x-=x/far*lack;d.y-=y/far*lack;d.z-=z/far*lack;}}
   if(d.lengthSquared()<1e-7)return;keep(sword);d.addInPlace(sword.getAbsolutePosition());if(up){up.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(d,inv,sword.position);}else sword.position.copyFrom(d);sword.markAsDirty();sword.computeWorldMatrix(true);
  }
}
