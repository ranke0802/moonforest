// (copied from the comparison page by sync.sh: do not change here)
// cut.js : the cuts from guard to guard, the thrusts and the tap attacks. The old Rika's movement stays: her timing, stance, reach. What her steel hid is mended here:
//  arms : a hand may lie on the round hilt anywhere, an elbow may stand anywhere on its circle. The old pose jumps from one such place to another in a frame (by 150 degrees), asks the forearm for
//         more turn than a forearm has, and puts arms through her head. Each frame the best place for both is looked for (near hers, clear of head and trunk, forearm within its turn) and gone to
//         without a jump; hilt, sword and the hands' places on it stay as they are. For the cuts and thrusts that way is known beforehand from end to end (cut-ways.js, made by tools/cut-bake.mjs:
//         run it again when the borrowed movement or the girdle changes); the search in the frame is for the taps and for what has no way of its own.
//  feet : a foot that travels over the ground leaves it (heel first) and comes down; places that change in one frame are gone to in a few.
// Fades itself in at the start of a cut and out after it: when a guard is held nothing here is left.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
import {createArmLimits} from '../../arm-limits.js';
import {WAYS} from './cut-ways.js';
const PI=Math.PI,wrap=a=>a-2*PI*Math.round(a/(2*PI)),dot=Vector3.Dot,sub=(a,b)=>a.subtract(b),cross=Vector3.Cross,inv=q=>Quaternion.Inverse(q);
export const CUT=Object.freeze({
 till:.42,gone:.68,tapGone:.35,// a cut: seconds after which the arms go back to the borrowed places, and are there
 tap:[.60,.82],// the same after a cut of the tap (four from guard to guard; tools/tap-bake.mjs lays their ways)
 thrust:[.60,.86],// the same after a thrust
 elbow:34,roll:40,// how fast an elbow and a hand on the hilt go to their places (1/s)
 twist:66*D,twistMost:120*D,wrist:27*D,// the forearm's turn (asked of forearm and wrist together) and the wrist's bend that cost nothing
 head:{at:[-.003,.089,-.023],r:[.128,.142,.132]},upper:.040,fore:.034,
 trunk:{r:[.125,.085],ahead:.03},
 foot:{cap:.022,turn:7*D,k:24,lift:.055,from:.35,full:2.6,toes:20*D,knee:14*D,aside:48*D}});
export function create({kit,rig}){
 const J=kit.J,rot=(v,q)=>v.clone().applyRotationQuaternionInPlace(q),about=(axis,a)=>Quaternion.RotationAxis(axis,a),across=(v,n)=>{const r=v.subtract(n.scale(dot(v,n)));return r;},unit=(v,f)=>v.lengthSquared()>1e-10?v.normalize():f.clone();
 const signed=(a,b,n)=>Math.atan2(dot(cross(a,b),n),dot(a,b)),carry=(a,b)=>{const q=new Quaternion();Quaternion.FromUnitVectorsToRef(a,b,q);return q;};
 const chest=J('Spine2'),neck=J('Neck'),head=J('Head'),hips=J('Hips');let root=hips.node;while(root.parent)root=root.parent;
 const known=createArmLimits({bones:rig.joints}).arms,arms=['Left','Right'].map((s,i)=>({s,i,out:i?-1:1,K:known[i],A:J(s+'Arm'),F:J(s+'ForeArm'),H:J(s+'Hand'),C:J(s+'Shoulder'),pole:null,ax:null,hand:null,beta:null,se:{v:0},sr:{v:0}}));
 const palm=(o,q,L)=>rot(o.K.h,q).scaleInPlace(.85*o.K.size*L).addInPlace(rot(o.K.palm,q).scaleInPlace(.32*o.K.size*L));
 // ---- what an arm looks like with its elbow at one place of its circle and its hand at one place round the hilt (plain numbers: some hundred of them are looked at in a frame)
 const basis=(a,c)=>{const q=new Quaternion();Quaternion.RotationQuaternionFromAxisToRef(a,c,cross(a,c),q);return q;},row=q=>[q.x,q.y,q.z,q.w],vec=v=>[v.x,v.y,v.z];
 const qm=(a,b,o)=>{const [ax,ay,az,aw]=a,[bx,by,bz,bw]=b;o[0]=aw*bx+ax*bw+ay*bz-az*by;o[1]=aw*by-ax*bz+ay*bw+az*bx;o[2]=aw*bz+ax*by-ay*bx+az*bw;o[3]=aw*bw-ax*bx-ay*by-az*bz;return o;};
 const qv=(q,v,o)=>{const [x,y,z,w]=q,[a,b,c]=v,t=2*(y*c-z*b),u=2*(z*a-x*c),n=2*(x*b-y*a);o[0]=a+w*t+y*n-z*u;o[1]=b+w*u+z*t-x*n;o[2]=c+w*n+x*u-y*t;return o;};
 for(const o of arms){const a=o.K.u,c=unit(across(o.K.to,o.K.u),X);o.bone=inv(basis(a,c));const k=o.bone.multiply(o.K.rel);// upper arm's frame -> the forearm that has no turn of its own
  o.k={fore:row(k),way:vec(rot(o.K.f,k)),rel:row(inv(o.K.relH)),h:vec(o.K.h),thumb:vec(o.K.thumb),palm:vec(palm(o,Quaternion.Identity(),1))};}
 const q1=[0,0,0,0],q2=[0,0,0,0],q3=[0,0,0,0],q4=[0,0,0,0],v1=[0,0,0],v2=[0,0,0],v3=[0,0,0],v4=[0,0,0],bar=[0,0,0],sd=[0,0,0];
 // the frame (a, c, a x c) as a quaternion
 const frame=(ax,ay,az,cx,cy,cz,o)=>{const nx=ay*cz-az*cy,ny=az*cx-ax*cz,nz=ax*cy-ay*cx,t=ax+cy+nz;let x,y,z,w;if(t>0){const k=Math.sqrt(t+1)*2;w=k/4;x=(cz-ny)/k;y=(nx-az)/k;z=(ay-cx)/k;}else if(ax>cy&&ax>nz){const k=Math.sqrt(1+ax-cy-nz)*2;w=(cz-ny)/k;x=k/4;y=(cx+ay)/k;z=(nx+az)/k;}else if(cy>nz){const k=Math.sqrt(1+cy-ax-nz)*2;w=(nx-az)/k;x=(cx+ay)/k;y=k/4;z=(ny+cz)/k;}else{const k=Math.sqrt(1+nz-ax-cy)*2;w=(ay-cx)/k;x=(nx+az)/k;y=(ny+cz)/k;z=k/4;}o[0]=x;o[1]=y;o[2]=z;o[3]=w;return o;};
 // what is in the way: head with hair (an egg), trunk (a flat pillar): how deep a point of an arm of this width is in it
 const [hx,hy,hz]=CUT.head.r,[tx,tz]=CUT.trunk.r;let Hd=null,Td=null;
 const inHead=(x,y,z,w)=>{sd[0]=x-Hd.at[0];sd[1]=y-Hd.at[1];sd[2]=z-Hd.at[2];qv(Hd.back,sd,v4);const n=Math.hypot(v4[0]/(hx+w),v4[1]/(hy+w),v4[2]/(hz+w));return n<1?(1-n)*(hx+w):0;};
 const inTrunk=(x,y,z,w)=>{sd[0]=x-Td.at[0];sd[1]=y-Td.at[1];sd[2]=z-Td.at[2];qv(Td.back,sd,v4);if(v4[1]>.13||v4[1]<-.46)return 0;const f=Math.max(0,-.20-v4[1])*.24,n=Math.hypot(v4[0]/(tx+w+f),(v4[2]-CUT.trunk.ahead)/(tz+w+f));return n<1?(1-n)*(tz+w+f):0;};
 const V={};
 // the hand turned by `r` round the hilt: everything that does not ask where the elbow is
 function turned(o,P,S,axis,side,r){const s=Math.sin(r/2);q2[0]=axis.x*s;q2[1]=axis.y*s;q2[2]=axis.z*s;q2[3]=Math.cos(r/2);const qh=qm(q2,row(P.q),V.qh??=[0,0,0,0]);sd[0]=P.W.x-P.g.x;sd[1]=P.W.y-P.g.y;sd[2]=P.W.z-P.g.z;qv(q2,sd,v1);
  let x=v1[0]+P.g.x-S.x,y=v1[1]+P.g.y-S.y,z=v1[2]+P.g.z-S.z,far=Math.hypot(x,y,z);x/=far;y/=far;z/=far;V.x=x;V.y=y;V.z=z;V.over=Math.max(0,far-(P.La+P.Lf)*.995)+Math.max(0,P.least-far);far=clamp(far,Math.abs(P.La-P.Lf)*1.02+.001,(P.La+P.Lf)*.9995);V.far=far;V.cos=clamp((P.La*P.La+far*far-P.Lf*P.Lf)/(2*P.La*far),-1,1);V.sin=Math.sqrt(1-V.cos*V.cos);
  const k=side.x*x+side.y*y+side.z*z;let a=side.x-k*x,b=side.y-k*y,c=side.z-k*z;const l=Math.hypot(a,b,c)||1;V.a=a/=l;V.b=b/=l;V.c=c/=l;V.d=y*c-z*b;V.e=z*a-x*c;V.f=x*b-y*a;qv(qh,o.k.h,V.h??=[0,0,0]);qv(qh,o.k.thumb,V.t??=[0,0,0]);qm(qh,o.k.rel,V.q??=[0,0,0,0]);}
 function judge(o,P,S,e,room=1e9){
  const ce=Math.cos(e),se=Math.sin(e),sx=V.a*ce+V.d*se,sy=V.b*ce+V.e*se,sz=V.c*ce+V.f*se,ax=V.x*V.cos+sx*V.sin,ay=V.y*V.cos+sy*V.sin,az=V.z*V.cos+sz*V.sin,Ex=S.x+ax*P.La,Ey=S.y+ay*P.La,Ez=S.z+az*P.La;let bx=S.x+V.x*V.far-Ex,by=S.y+V.y*V.far-Ey,bz=S.z+V.z*V.far-Ez;const lb=Math.hypot(bx,by,bz);bx/=lb;by/=lb;bz/=lb;
  V.Ex=Ex;V.Ey=Ey;V.Ez=Ez;V.bx=bx;V.by=by;V.bz=bz;V.ax=ax;V.ay=ay;V.az=az;
  // which way the elbow folds, the forearm without a turn of its own, and what turn the hand asks for beyond it
  const k=bx*ax+by*ay+bz*az;let cx=bx-k*ax,cy=by-k*ay,cz=bz-k*az,l=Math.hypot(cx,cy,cz);if(l<1e-4){cx=-sx;cy=-sy;cz=-sz;l=1;}cx/=l;cy/=l;cz/=l;frame(ax,ay,az,cx,cy,cz,q1);qv(q1,o.k.way,v1);const fx=v1[0],fy=v1[1],fz=v1[2],n=Math.hypot(fx,fy,fz);
  let qx=(fy*bz-fz*by)/n,qy=(fz*bx-fx*bz)/n,qz=(fx*by-fy*bx)/n,qw=1+(fx*bx+fy*by+fz*bz)/n;l=Math.hypot(qx,qy,qz,qw)||1;q3[0]=qx/l;q3[1]=qy/l;q3[2]=qz/l;q3[3]=qw/l;qm(q1,o.k.fore,q4);qm(q3,q4,q2);q2[0]=-q2[0];q2[1]=-q2[1];q2[2]=-q2[2];
  // (qh relH^-1) (forearm)^-1, its turn about the forearm
  qm(V.q,q2,q1);const t=wrap(2*Math.atan2(q1[0]*bx+q1[1]*by+q1[2]*bz,q1[3])),bend=Math.acos(clamp(bx*V.h[0]+by*V.h[1]+bz*V.h[2],-1,1)),sw=Math.asin(clamp(bx*V.t[0]+by*V.t[1]+bz*V.t[2],-1,1));
  V.ask=t;V.bend=bend;V.hit=V.body=0;let c=(Math.max(0,Math.abs(t)-CUT.twist)/(30*D))**2*2+(Math.max(0,bend-CUT.wrist)/(12*D))**2*.9+(Math.max(0,Math.abs(sw)-14*D)/(10*D))**2*.5+(V.over/.01)**2*2;if(c>room)return c;
  let hit=0,body=0;for(const f of [.45,.72,1])hit=Math.max(hit,inHead(S.x+ax*P.La*f,S.y+ay*P.La*f,S.z+az*P.La*f,CUT.upper));for(const f of [.35,.7,1])hit=Math.max(hit,inHead(Ex+bx*P.Lf*f,Ey+by*P.Lf*f,Ez+bz*P.Lf*f,CUT.fore));for(const f of [.4,.75,1])body=Math.max(body,inTrunk(Ex+bx*P.Lf*f,Ey+by*P.Lf*f,Ez+bz*P.Lf*f,CUT.fore));body=Math.max(body,inTrunk(Ex,Ey,Ez,CUT.upper)*.7);V.hit=hit;V.body=body;
  // an elbow does not stand above and inside of its shoulder
  sd[0]=ax*P.La;sd[1]=ay*P.La;sd[2]=az*P.La;qv(Td.back,sd,v4);const high=Math.max(0,v4[1]-.10)*Math.max(0,.02-v4[0]*o.out)*60;return c+(Math.max(0,hit-.01)/.02)**2*1.6+(Math.max(0,hit-.035)/.015)**2*3+(body/.02)**2*3+high;}
 // the borrowed places first, then farther and farther from them
 const ZERO=[0],near=l=>l.sort((a,b)=>Math.abs(a)-Math.abs(b)).map(x=>x*D),GE=near([-120,-90,-65,-45,-30,-18,-9,0,9,18,30,45,65,90,120]),GR=near([-180,-150,-120,-90,-60,-40,-20,0,20,40,60,90,120,150]);
 // ---- the ways laid beforehand: for each arm where the elbow stands (from the middle of the arm) and where the palm looks (from the hilt), seen from the chest, thirty times a second
 const laid=new Map(),wayAt=(key,i,t)=>{if(!key||globalThis.RIKA_BAKE)return null;let w=laid.get(key);if(w===undefined){const text=WAYS[key];w=null;if(text){const b=atob(text);w=new Float32Array(b.length);for(let n=0;n<b.length;n++)w[n]=((b.charCodeAt(n)<<24)>>24)/127;}laid.set(key,w);}if(!w)return null;
  const n=w.length/12,f=clamp(t*30,0,n-1),a=Math.min(n-2,Math.floor(f)),k=f-a,at=j=>{const p=a*12+i*6+j;return new Vector3(mix(w[p],w[p+12],k),mix(w[p+1],w[p+13],k),mix(w[p+2],w[p+14],k)).normalize();};return [at(0),at(3)];};
 // ---- feet
 const legs=['Left','Right'].map((s,i)=>({s,i,out:i?-1:1,U:J(s+'UpLeg'),L:J(s+'Leg'),F:J(s+'Foot'),T:J(s+'ToeBase'),e:new Vector3(),v:new Vector3(),p0:null,v0:new Vector3(),er:new Vector3(),wr:new Vector3(),q0:null,w0:new Vector3(),hop:0,ball:null,pole:null,kn:glide(30)}));
 const rotvec=q=>{const s=q.w<0?-1:1,l=Math.hypot(q.x,q.y,q.z);if(l<1e-9)return new Vector3();const a=2*Math.atan2(l,q.w*s)*s/l;return new Vector3(q.x*a,q.y*a,q.z*a);},fromvec=v=>{const l=v.length();return l<1e-9?Quaternion.Identity():Quaternion.RotationAxis(v.scale(1/l),l);};
 const settle=(e,v,k,dt)=>{// critically damped to nothing
  const E=Math.exp(-k*dt),m=v.add(e.scale(k)).scaleInPlace(dt);v.subtractInPlace(m.scale(k)).scaleInPlace(E);e.addInPlace(m).scaleInPlace(E);};
 const debug={};let on=false,turnWas=0,spin=0,past=9;
 function forget(){on=false;dodge.x.set(0);dodge.z.set(0);for(const o of arms){o.pole=null;o.beta=null;o.key=null;o.onWay=false;o.se.v=o.sr.v=0;}for(const l of legs){l.p0=null;l.e.setAll(0);l.v.setAll(0);l.er.setAll(0);l.wr.setAll(0);l.q0=null;l.hop=0;l.ball=null;l.pole=null;}}
 // The upper arm turns about itself with its elbow: the cap of the elbow away from the fold. The borrowed one does not, and jumps; arm-limits.js mends that by a turn of its own that may not jump either,
 // so what it has to add (o.beta) is taken from it and given back little by little.
 function roll(o,k,dt){const A=o.A,a=unit(sub(o.F.p,A.p),Y),d=unit(sub(o.H.p,A.p),Y),c=unit(across(d,a),X),r=basis(a,c).multiply(o.bone).multiply(inv(A.q)),by=wrap(2*Math.atan2(r.x*a.x+r.y*a.y+r.z*a.z,r.w));if(Math.acos(clamp(dot(a,unit(sub(o.H.p,o.F.p),a)),-1,1))<1.5*D)return;
  if(o.beta===null)o.beta=by;const want=k>.6?0:by,most=720*D*dt;o.beta=wrap(o.beta+clamp(wrap(want-o.beta),-most,most));const q=about(a,wrap(by-o.beta)),F=o.F.q.clone(),H=o.H.q.clone();kit.set(A,q.multiply(A.q).normalize());kit.set(o.F,F);kit.set(o.H,H);kit.read();}
 function doArms(dt,s,k,way,time){
  const up=chest.q.multiply(inv(chest.restQ)),Hq=head.q.multiply(inv(head.restQ)),T={back:inv(up)};Hd={at:vec(head.p.add(rot(new Vector3(...CUT.head.at),Hq))),back:row(inv(Hq))};Td={at:vec(chest.p),back:row(T.back)};
  const pose=arms.map(o=>({W:o.H.p.clone(),q:o.H.q.clone(),S:o.A.p.clone(),E:o.F.p.clone(),La:Vector3.Distance(o.A.p,o.F.p),Lf:Vector3.Distance(o.F.p,o.H.p)}));for(const [i,o] of arms.entries())pose[i].least=Math.sqrt(pose[i].La**2+pose[i].Lf**2+2*pose[i].La*pose[i].Lf*Math.cos(136*D)),pose[i].g=pose[i].W.add(palm(o,pose[i].q,pose[i].La));
  // the hilt: from the left hand's hollow to the right one's, or as it is told
  const both=s.ring&&!(s.tap&&s.raised<.97);/* (out of her stand the left hand is still on its way) */let ax=null;if(both){ax=sub(pose[1].g,pose[0].g);if(ax.length()<.03)ax=null;}else if(s.hilt?.t)ax=s.hilt.t.clone();if(ax)ax.normalize();
  for(const [i,o] of arms.entries()){const P=pose[i],holds=ax&&(both||i===1);
   const d=unit(sub(P.W,P.S),Y),side=unit(across(sub(P.E,P.S),d),Z),axis=ax??rot(o.K.h,P.q);// (side: where the borrowed elbow is)
   if(!o.pole){o.pole=rot(side,T.back);o.d=rot(d,T.back);o.ax=rot(axis,T.back);o.hand=T.back.multiply(P.q);}
   // where elbow and hand were, carried along without a turn of their own: how far that is from the borrowed ones now
   const du=rot(d,T.back),dax=rot(axis,T.back),was=rot(o.pole,carry(o.d,du)),nowE=signed(rot(side,T.back),unit(across(was,du),side),du),hq=carry(o.ax,dax).multiply(o.hand),r=T.back.multiply(P.q),rel=hq.multiply(inv(r)),nowR=holds?wrap(2*Math.atan2(rel.x*dax.x+rel.y*dax.y+rel.z*dax.z,rel.w)):0;
   // the collar bone will go up and along (girdle.js): the shoulder where it will be
   const S=P.S.clone();{const u=rot(sub(P.E,P.S).normalize(),T.back),rise=Math.acos(clamp(-u.y,-1,1)),flat=Math.hypot(u.x,u.z),az=flat>1e-4?Math.atan2(u.z,u.x*o.out):0;const a=clamp((rise-32*D)*.34,0,30*D),f=clamp((az-20*D)*.3,-12*D,24*D)*smooth(.1,.5,flat)*smooth(20*D,70*D,rise),c=rot(sub(P.S,o.C.p),T.back),q=about(Y,-f*o.out).multiply(about(Z,a*o.out)),len=c.length(),base=new Vector3(o.out*.995,-.03,0).normalize().scaleInPlace(len);S.copyFrom(o.C.p).addInPlace(rot(rot(base,q),up));}
   if(globalThis.RIKA_BAKE)globalThis.RIKA_BAKE.push({i,o,P,S,axis,side,d,holds,back:T.back,Hd,Td});
   const step=(gl,at,want,K)=>{// the same speed as before, from here
    const x=at-want,m=(gl.v+K*x)*dt,Ex=Math.exp(-K*dt);gl.v=(gl.v-K*m)*Ex;return want+(x+m)*Ex;};
   let e=0,rr=0,best=0,bE=0,bR=0;const known=holds&&s.ring?wayAt(way,i,time):null;if(s.tap&&s.ring&&!holds&&!i)o.onWay=false;
   if(known){// the way that is laid for this movement; what is left of the place she came from goes out
    bE=signed(side,unit(across(rot(known[0],up),d),side),d);const m=unit(across(rot(o.K.palm,P.q),axis),side);bR=signed(m,unit(across(rot(known[1],up),axis),m),axis);
    if(o.key!==way||!o.onWay){o.dE=wrap(nowE-bE);o.dR=wrap(nowR-bR);o.se.v=o.sr.v=0;}o.key=way;o.dE=step(o.se,o.dE,0,CUT.elbow*.7);o.dR=step(o.sr,o.dR,0,CUT.elbow*.7);e=wrap(bE+o.dE);rr=wrap(bR+o.dR);
    // the far end of the movement: on to the borrowed places by the nearer way
    e*=k;rr*=k;o.onWay=true;
   }else{o.onWay=false;
    best=1e9;if(k>.001)for(const r of holds?GR:ZERO){const c0=(Math.abs(wrap(r-nowR))/(80*D))**2*.5+(r/(75*D))**2;if(c0>=best)continue;turned(o,P,S,axis,side,r);for(const e of GE){let c=c0+(Math.abs(wrap(e-nowE))/(80*D))**2*.5+(e/(75*D))**2;if(c>=best)continue;c+=judge(o,P,S,e,best-c);if(c<best){best=c;bE=e;bR=r;}}}
    e=step(o.se,nowE,nowE+wrap(bE*k-nowE),CUT.elbow);rr=holds?step(o.sr,nowR,nowR+wrap(bR*k-nowR),CUT.roll):0;}
   const R=about(axis,rr),W=rot(sub(P.W,P.g),R).addInPlace(P.g),qh=R.multiply(P.q).normalize(),d2=unit(sub(W,P.S),d),pole=rot(unit(across(side,d2),side),about(d2,e));
   if(globalThis.RIKA_REF){turned(o,P,S,axis,side,rr);const c=judge(o,P,S,e);o.off=[e/D,rr/D];o.best=[bE/D,bR/D,best];o.now=[c,V.ask/D,V.bend/D,V.hit*100,V.body*100];}
if(Math.abs(e)>1e-4||Math.abs(rr)>1e-4){kit.reach(o.s+'Arm',W,{pole,keep:false});kit.set(o.H,qh);}
   roll(o,k,dt);
   o.pole=rot(pole,T.back).normalize();o.d=rot(d2,T.back);o.ax=dax;o.hand=T.back.multiply(qh);
  }}
 // An arm that must come by her head: she takes the head out of its way, from the neck, her eyes stay on what is ahead.
 const dodge={x:glide(20),z:glide(20)};
 function doHead(dt,k,ring){kit.read();const up=head.q.multiply(inv(head.restQ)),at=head.p.add(rot(new Vector3(...CUT.head.at),up)),back=inv(up),[a,b,c]=CUT.head.r;let x=0,z=0,most=0;
  for(const o of arms){const pts=[...[.45,.7,1].map(f=>[Vector3.Lerp(o.A.p,o.F.p,f),CUT.upper]),...[.35,.7,1].map(f=>[Vector3.Lerp(o.F.p,o.H.p,f),CUT.fore])];for(const [p,w] of pts){const d=sub(p,at),e=rot(d,back),n=Math.hypot(e.x/(a+w),e.y/(b+w),e.z/(c+w)),deep=(1-n)*(a+w);if(deep>.004&&n>.05){const l=Math.hypot(d.x,d.z)||1;if(deep>most){most=deep;x=-d.x/l*deep;z=-d.z/l*deep;}}}}
  if(ring){// and the pommel: it goes by her chin, not into it
   const [l,r]=arms.map(o=>o.H.p.add(palm(o,o.H.q,Vector3.Distance(o.A.p,o.F.p)))),ax=sub(l,r);if(ax.length()>.03){ax.normalize();for(const far of [.09,.13]){const d=sub(l.add(ax.scale(far)),at),e=rot(d,back),w=.028,n=Math.hypot(e.x/(a+w-.012),e.y/(b+w-.012),e.z/(c+w-.012)),deep=(1-n)*(a+w);if(deep>.002){const m=Math.hypot(d.x,d.z)||1;if(deep>most){most=deep;x=-d.x/m*deep;z=-d.z/m*deep;}}}}}
  const l=Math.hypot(x,z),f=l>1e-6?Math.min(l,.05)*k/l:0,X1=dodge.x.to(x*f,dt),Z1=dodge.z.to(z*f,dt),far=Math.hypot(X1,Z1);debug.head=far*100;if(far<5e-4)return;const keep=head.q.clone(),by=Math.min(17*D,far/.16);kit.turn(neck,new Vector3(Z1/far,0,-X1/far),by);kit.set(head,Quaternion.Slerp(neck.q.multiply(head.node.rotationQuaternion),keep,.65));}
 function doLegs(dt,s,k){
  kit.read();const G=root.rotationQuaternion,sc=root.scaling.y,f=CUT.foot,yaw=hipYaw(),dy=wrap(yaw-turnWas);turnWas=yaw;const whirl=spin?about(Y,dy):null;
  const want=legs.map(l=>{const p=l.F.p.clone(),q=l.F.q.clone(),h=l.U.p.clone(),kn=l.L.p.clone();return {p,q,h,kn};});
  legs.forEach((l,i)=>{const W=want[i],base=spin?new Vector3(hips.p.x,0,hips.p.z):Vector3.Zero(),y=spin?about(Y,-yaw):Quaternion.Identity(),p=rot(sub(W.p,base),y),q=y.multiply(W.q);
   if(!l.p0||l.spun!==spin){l.p0=p.clone();l.q0=q.clone();l.v0.setAll(0);l.w0.setAll(0);if(l.spun!==undefined&&l.spun!==spin){l.e.setAll(0);l.v.setAll(0);l.er.setAll(0);l.wr.setAll(0);}l.spun=spin;}
   if(dt>0){const v=sub(p,l.p0).scaleInPlace(1/dt),a=sub(v,l.v0),m=a.length(),most=f.cap/dt;if(m>most)l.v.subtractInPlace(a.scale(1-most/m));l.v0=v;l.p0=p.clone();settle(l.e,l.v,f.k,dt);
    const wv=rotvec(q.multiply(inv(l.q0))).scaleInPlace(1/dt),b=sub(wv,l.w0),n=b.length(),mt=f.turn/dt;if(n>mt)l.wr.subtractInPlace(b.scale(1-mt/n));l.w0=wv;l.q0=q.clone();settle(l.er,l.wr,f.k,dt);}
   const back=inv(y);let P=rot(p.add(l.e.scale(k)),back).addInPlace(base),Q=back.multiply(fromvec(l.er.scale(k)).multiply(q)).normalize();P.y=Math.max(P.y,Math.min(W.p.y,l.F.restP.y));
   // over the ground: how fast the ball of the foot goes, on the meadow
   const toe=rot(l.T.offset.scale(l.T.above),Q),ball=rot(P.add(toe).scaleInPlace(sc),G).addInPlace(root.position);let v=0;if(l.ball&&dt>0)v=Math.hypot(ball.x-l.ball.x,ball.z-l.ball.z)/dt;l.ball=ball;
   const wantHop=f.lift*smooth(f.from,f.full,v)*k;l.hop+=(wantHop-l.hop)*(1-Math.exp(-dt*(wantHop>l.hop?34:22)));const over=Math.max(0,P.y+toe.y-l.T.restP.y),give=l.hop*(1-smooth(0,l.hop*1.6+1e-4,over));
   if(give>1e-4){const by=f.toes*give/f.lift,side=cross(Y,new Vector3(toe.x,0,toe.z).normalize());Q=about(side,by).multiply(Q).normalize();const t2=rot(l.T.offset.scale(l.T.above),Q);P.y+=give+Math.max(0,toe.y-t2.y)*.9;}
   {const la=Vector3.Distance(l.U.p,l.L.p),lb=Vector3.Distance(l.L.p,l.F.p),most=Math.max(Math.sqrt(la*la+lb*lb+2*la*lb*Math.cos(CUT.foot.knee)),Math.min(Vector3.Distance(W.p,W.h),Math.sqrt(la*la+lb*lb+2*la*lb*Math.cos(5*D)))),v=sub(P,W.h),far=v.length();if(far>most)P.copyFrom(W.h).addInPlace(v.scale(mix(1,most/far,k)));}
   l.P=P;l.Q=Q;
   // the knee to the side it was, without a jump
   const d=unit(sub(P,W.h),Y.scale(-1)),mine=unit(across(sub(W.kn,W.h),d),Z);if(l.pole){const was=unit(across(rot(l.pole,spin?whirl:Quaternion.Identity()),d),mine),now=signed(mine,was,d),x=l.kv??={v:0},K=30,m=(x.v+K*now)*dt,Ex=Math.exp(-K*dt);x.v=(x.v-K*m)*Ex;const off=Math.abs(now)>2.6?0:(now+m)*Ex*k;l.off=off/D;l.pole=rot(mine,about(d,off));}else l.pole=mine;
   // ahead of the leg it stays, whatever was borrowed: over the toes, or at most so far beside them
   {const toe=rot(l.T.offset,Q).normalize(),fwd=unit(across(new Vector3(toe.x+Math.sin(yaw)*.6,0,toe.z+Math.cos(yaw)*.6),d),l.pole),by=signed(fwd,l.pole,d),most=CUT.foot.aside;if(Math.abs(by)>most)l.pole=rot(fwd,about(d,Math.sign(by)*most));}});
  for(const l of legs){kit.reach(l.s+'UpLeg',l.P,{pole:l.pole,keep:false});kit.set(l.F,l.Q);}}
 const hipYaw=()=>{const f=rot(rot(Z,inv(hips.restQ)),hips.q);return Math.atan2(f.x,f.z);};
 return {rest:forget,arms,legs,debug,look:{turned,judge,V,room(h,t){Hd=h;Td=t;}},
  update(dt,s){
   const tap=s.attackT!=null,thrusts=s.ring&&s.strikeT!=null&&s.strikeT<=s.guardT&&s.strikeT<CUT.thrust[1],cut=s.ring&&(thrusts||s.guardT<(s.tap?CUT.tap[1]:CUT.gone));past=tap||cut?0:past+dt;
   if(!(tap||cut)&&(past>CUT.tapGone||s.ring)){if(on)forget();return;}
   const time=thrusts?s.strikeT:s.guardT,k=tap?1:thrusts?1-smooth(...CUT.thrust,time):s.ring?s.tap?1-smooth(...CUT.tap,time):1-smooth(CUT.till,CUT.gone,time):1-smooth(0,CUT.tapGone*.9,past),way=!s.ring?null:s.tap?s.tapFrom?s.tapFrom+'>'+s.guard+' tap':null:thrusts?'thrust '+s.guard:s.wasGuard?s.wasGuard+'>'+s.guard:null;debug.w=k;debug.way=way;
   const z=/zwerch/;spin=s.ring&&z.test(s.guard??'')&&z.test(s.wasGuard??'')&&s.guard!==s.wasGuard&&s.guardT<.5?1:0;
   if(!on)turnWas=hipYaw();
   if(!s.airborne&&!s.planted)doLegs(dt,s,k);kit.read();doArms(dt,s,k,way,time);doHead(dt,k,s.ring);on=true;}};
}
