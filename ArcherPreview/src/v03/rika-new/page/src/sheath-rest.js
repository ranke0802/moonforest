// (copied from the comparison page by sync.sh: do not change here)
// How the slim sheath (sheath.js) hangs on her left hip. It is no longer stiff on the hips: its straps draw it lightly in, and what is there keeps it out: places on her real skin, skirt and belt,
// brought to where they are in every picture. So its inner side lies on the skirt whether she stands, runs, fences, rolls or jumps, and the skirt and thigh push it aside by as much as they need.
// Along her side it hangs by its weight: a damped pendulum about its mouth, which the hips' own rise and fall and starts and stops set swinging a little.
// Two calls in a picture: before() as soon as the game has set its place (all that lays a hand on hilt or sheath, and the skirt's giving way, sees it where it hangs), update() when she stands as she will be drawn.
// leave() gives the game's own place back.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const REST=Object.freeze({
 // half its width and depth so far from the mouth (metres on her), then the guard, grip and pommel before it when the sword is in it: from, to, half width, half depth
 hull:[[0,.0371,.0113],[.02,.0362,.0102],[.045,.0352,.0088],[.10,.0350,.0080],[.15,.0346,.0078],[.20,.0337,.0077],[.30,.0318,.0077],[.40,.0302,.0078],[.50,.0281,.0079],[.592,.0256,.0079],[.65,.0224,.0078],[.666,.0209,.0079],[.685,.0164,.0068],[.70,.0117,.0056],[.72,.0062,.0042],[.738,.0005,.0005]],
 hilt:[[-.030,-.002,.098,.010],[-.245,-.030,.016,.017],[-.305,-.245,.030,.020]],
 edge:.022,                    // so far beside its edge a place still counts, less and less
 air:[.0010,.0045],            // it keeps this far off cloth, off skin
 // the straps: how they draw it in (metres at the mouth, radians of the point inwards), how quickly (rad/s) and how damped; as far as it goes at most
 pull:[-.0045,-.020,0],hertz:[2.6,2.0,3.0],damping:[1,.70,.9],most:[-.022,.095,-11*D,20*D,-10*D,17*D],guard:.030,
 inertia:[8,150],              // how much easier than going aside it turns about its mouth, and about its own length
 press:.010,                   // pushed out of its place it presses the cloth in by up to this much (the skirt gives way before it, a thigh does not)
 // its weight: the slant it goes for (degrees under the level), how much of the hips' tilt it takes over, between which; the pendulum
 slant:[42,.35,37,48],swing:{hertz:1.55,damping:.42,feel:.40,most:7*D},
 low:{pflug_left:[-.030,-.034],alber:[-.030,-.022]},ground:.022});
export function createSheathRest({rig,meshes,scale=()=>1,spec=REST}){
 const V=()=>new Vector3(),Q=()=>new Quaternion(),hips=rig.joint('Hips'),short=n=>n.replace(/^.*mixamorig:/,'');let A=null;
 const find=()=>A=rig.body.anchor,line=n=>{const l=[];for(let k=n;k;k=k.parent)l.unshift(k);for(const k of l){k.markAsDirty?.();k.computeWorldMatrix(true);}};
 // ---- the places: the outermost of skirt and belt on her left, of the shirt over them, and of the left leg, one in each small field
 const bones=[],bone=new Map(),P=[];for(const m of meshes){const sk=m.skeleton;if(!sk||m.metadata?.moonforestOutline===true||m.getTotalVertices()<100)continue;const p=m.getVerticesData('position'),j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),names=sk.bones.map(b=>short(b.name)),cells=new Map(),at=n=>rig.joint(n)?.restP,n=p.length/3,U=at('LeftUpLeg'),K=at('LeftLeg'),F=at('LeftFoot');
  for(let i=0;i<n;i++){let cloth=0,leg=0,trunk=0;for(let k=0;k<4;k++){const g=w[i*4+k];if(!g)continue;const nm=names[j[i*4+k]];if(/^cloth_sk/.test(nm))cloth+=g;else if(/^Left(UpLeg|Leg|Foot|Toe)/.test(nm))leg+=g;else if(/^(Hips|Spine|Spine1)$/.test(nm))trunk+=g;}
   const x=p[i*3],y=p[i*3+1],z=p[i*3+2];let key,far,kind;
   if(cloth>.30&&x>-.02){const a=Math.atan2(x,z)/D;if(a<-5||a>172)continue;kind=0;key='c'+Math.floor(a/5)+'/'+Math.floor(y/.014);far=Math.hypot(x,z);}
   else if(trunk>.8&&y>.90&&y<1.16&&x>.02&&cloth<.1){const a=Math.atan2(x,z)/D;if(a>120)continue;kind=0;key='t'+Math.floor(a/9)+'/'+Math.floor(y/.03);far=Math.hypot(x,z);}
   else if(leg>.8&&x>0&&U&&K&&F){if(y>.76||y<.02)continue;/* (over the hem the skirt lies on it) */const t=y>K.y?(U.y-y)/(U.y-K.y):(K.y-y)/(K.y-F.y),a0=y>K.y?U:K,b0=y>K.y?K:F,cx=a0.x+(b0.x-a0.x)*clamp(t,0,1),cz=a0.z+(b0.z-a0.z)*clamp(t,0,1),a=Math.atan2(x-cx,z-cz)/D;if(a<-30||a>210&&a<330)continue;kind=1;key='l'+Math.floor(a/24)+'/'+Math.floor(y/.026);far=Math.hypot(x-cx,z-cz);}
   else continue;
   const had=cells.get(key);if(!had||far>had.far)cells.set(key,{far,i,kind});}
  for(const {i,kind} of cells.values()){const r=[];for(let k=0;k<4;k++){const g=w[i*4+k];if(g>.01){const b=sk.bones[j[i*4+k]],nm=names[j[i*4+k]];if(!bone.has(nm)){bone.set(nm,bones.length);bones.push({node:b.getTransformNode?.()??rig.joint(nm)?.node,inv:b.getAbsoluteInverseBindMatrix().clone(),M:new Matrix()});}r.push(bone.get(nm),g);}}P.push({x:p[i*3],y:p[i*3+1],z:p[i*3+2],kind,r});}}
 const N=P.length,px=new Float64Array(N*3),pk=new Uint8Array(N),from=new Uint32Array(N+1),bi=[],bw=[];P.forEach((o,i)=>{px[i*3]=o.x;px[i*3+1]=o.y;px[i*3+2]=o.z;pk[i]=o.kind;let s=0;for(let k=1;k<o.r.length;k+=2)s+=o.r[k];for(let k=0;k<o.r.length;k+=2){bi.push(o.r[k]);bw.push(o.r[k+1]/s);}from[i+1]=bi.length;});
 // ---- what it asks for, along its length: the greatest need in each step of 1.5 cm, and where
 const LONG=spec.hull.at(-1)[0],B0=-.32,STEP=.015,NB=Math.ceil((LONG-B0)/STEP)+1,N2=NB*2,need=new Float64Array(N2),where=new Float64Array(N2),side=new Float64Array(N2),was=new Float64Array(N2);
 const half=[0,0],hull=s=>{const H=spec.hull;let i=1;while(i<H.length-1&&H[i][0]<s)i++;const a=H[i-1],b=H[i],t=clamp((s-a[0])/(b[0]-a[0]),0,1);half[0]=a[1]+(b[1]-a[1])*t;half[1]=a[2]+(b[2]-a[2])*t;return half;};
 // t: metres out at the mouth; y: radians, the point out; r: radians about its own length, its lower edge out; s: radians steeper; and how fast. fix: what a guard moves its mouth by
 const st={t:0,y:0,s:0,r:0,vt:0,vy:0,vs:0,vr:0},done={t:0,y:0,s:0,r:0,x:0,l:0},low=V(),base={p:V(),q:Q(),on:false},v={p:V(),v:V(),a:V(),on:false};let first=true,on=true,live=false,deepest=0,held=false;const next={t:0,y:0,s:0,r:0,x:0,l:0},same=(a,b)=>{for(const k in next)a[k]=b[k];};
 const q=Q(),q1=Q(),q2=Q(),a=V(),b=V(),c=V(),e=V(),inv=new Matrix(),X=Vector3.RightReadOnly,Zz=new Vector3(0,0,1);
 // the correction as a turn and a way in the anchor's own axes (across x, to the hilt y, to her z)
 const Yy=Vector3.UpReadOnly,q3=Q(),turnOf=(o,out)=>{Quaternion.RotationAxisToRef(Zz,o.s,q1);Quaternion.RotationAxisToRef(X,o.y,q2);q1.multiplyToRef(q2,q3);Quaternion.RotationAxisToRef(Yy,o.r,q2);return q3.multiplyToRef(q2,out);};
 const lay=(n,o,k)=>{// child side: L' = C * L
  turnOf(o,q);a.copyFromFloats(o.x/k,o.l/k,-o.t/k);a.rotateByQuaternionToRef(n.rotationQuaternion,b);n.position.addInPlace(b);n.rotationQuaternion.multiplyInPlace(q);n.rotationQuaternion.normalize();n.markAsDirty();},
  lift=(n,o,k)=>{// and off again
  turnOf(o,q);Quaternion.InverseToRef(q,q2);n.rotationQuaternion.multiplyInPlace(q2);a.copyFromFloats(o.x/k,o.l/k,-o.t/k);a.rotateByQuaternionToRef(n.rotationQuaternion,b);n.position.subtractInPlace(b);};
 const unit=n=>{const m=n.getWorldMatrix().m;return Math.hypot(m[4],m[5],m[6])/scale();};
 function ask(m,k,sheathed){// m: the sheath's place with nothing but its slant put right; needs are metres on her
  need.fill(-9);const ox=m[12],oy=m[13],oz=m[14],i3=1/k;let xl=1/Math.hypot(m[0],m[1],m[2]),yl=1/Math.hypot(m[4],m[5],m[6]),zl=1/Math.hypot(m[8],m[9],m[10]);const x0=m[0]*xl,x1=m[1]*xl,x2=m[2]*xl,y0=m[4]*yl,y1=m[5]*yl,y2=m[6]*yl,z0=m[8]*zl,z1=m[9]*zl,z2=m[10]*zl;
  for(let i=0;i<N;i++){const o=i*3,X0=px[o],Y0=px[o+1],Z0=px[o+2];let x=0,y=0,z=0;for(let f=from[i];f<from[i+1];f++){const M=bones[bi[f]].M.m,w=bw[f];x+=w*(X0*M[0]+Y0*M[4]+Z0*M[8]+M[12]);y+=w*(X0*M[1]+Y0*M[5]+Z0*M[9]+M[13]);z+=w*(X0*M[2]+Y0*M[6]+Z0*M[10]+M[14]);}
   x-=ox;y-=oy;z-=oz;const s=-(x*y0+y*y1+z*y2)*i3;if(s<B0||s>LONG)continue;const us=(x*x0+y*x1+z*x2)*i3,u=us<0?-us:us;let hw,ht;
   if(s>=0||!sheathed&&s>-.014){hull(s<0?0:s);hw=half[0];ht=half[1];}else{if(!sheathed)continue;let h=null;for(const r of spec.hilt)if(s>=r[0]&&s<r[1])h=r;if(!h)continue;hw=h[2];ht=h[3];}
   if(u>hw+spec.edge)continue;const w=(x*z0+y*z1+z*z2)*i3;if(w<-.16||w>.16)continue;let d;if(u<hw){const t=u/hw;d=ht*Math.pow(1-Math.pow(t,2.6),.3846);}else{const t=(u-hw)/spec.edge;d=-.045*t*t;}
   const r=d+spec.air[pk[i]]-w,g=Math.floor((s-B0)/STEP)*2+(us>0?1:0);if(r>need[g]){need[g]=r;where[g]=s;side[g]=us>hw?hw:us<-hw?-hw:us;}}}
 return {state:st,places:N,done,need,where,side,B0,STEP,get deepest(){return deepest;},get turn(){return st.y;},get on(){return on;},set on(k){on=k;if(!k)this.rest();},
  // as soon as the game has set it: where it hung in the picture before, from there on
  before(){const n=find();if(!n||!n.isEnabled())return;n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);(n.metadata??={}).press=spec.press*smooth(.004,.024,st.t);n.metadata.guard=held;base.p.copyFrom(n.position);base.q.copyFrom(n.rotationQuaternion);base.on=true;base.up=n.parent;done.on=false;if(!on||!live)return;line(n);const k=unit(n);same(done,next);lay(n,done,k);done.on=true;n.computeWorldMatrix(true);},
  leave(){if(!base.on||!A)return;base.on=false;if(A.parent!==base.up)return;A.position.copyFrom(base.p);A.rotationQuaternion.copyFrom(base.q);A.markAsDirty();},
  rest(){this.leave();for(const k in st)st[k]=0;for(const k in next)next[k]=done[k]=0;low.setAll(0);first=true;live=false;v.on=false;},
  update(dt,s,busy=false){
   const n=find();if(!n||!n.isEnabled()||!base.on||!on)return;line(n);const k=unit(n),size=scale();for(const o of bones){line(o.node);o.inv.multiplyToRef(o.node.getWorldMatrix(),o.M);}
   if(done.on)lift(n,done,k);n.computeWorldMatrix(true);
   // ---- its slant: weight, and what sets it swinging
   const m=n.getWorldMatrix().m,yl=1/Math.hypot(m[4],m[5],m[6]),dy=m[5]*yl,flat=Math.sqrt(Math.max(1e-6,1-dy*dy)),slant=Math.atan2(dy,flat)/D,hx=-m[4]*yl/flat,hz=-m[6]*yl/flat,S=spec.swing,up=hips.node.absoluteRotationQuaternion;Quaternion.InverseToRef(hips.restQ,q);up.multiplyToRef(q,q1);Vector3.UpReadOnly.rotateByQuaternionToRef(q1,c);
   const upright=smooth(.72,.94,c.y)*(s.rollT!=null||s.plain?0:1)*(s.airborne?.7:1),want=clamp(spec.slant[0]+(slant-spec.slant[0])*spec.slant[1],spec.slant[2],spec.slant[3]),goal=(want-slant)*D*upright;
   e.copyFromFloats(m[12],m[13],m[14]);let push=0;if(!v.on||!(dt>0)||dt>.2||Vector3.DistanceSquared(e,v.p)>.25){v.v.setAll(0);v.a.setAll(0);v.on=true;}else{e.subtractToRef(v.p,a);a.scaleInPlace(1/(dt*size));a.subtractToRef(v.v,b);b.scaleInPlace(1/dt);v.v.copyFrom(a);const g=1-Math.exp(-dt/.030);v.a.x+=(clamp(b.x,-30,30)-v.a.x)*g;v.a.y+=(clamp(b.y,-30,30)-v.a.y)*g;v.a.z+=(clamp(b.z,-30,30)-v.a.z)*g;const ahead=-(v.a.x*hx+v.a.z*hz);push=clamp((v.a.y*flat-ahead*dy)*1.5/LONG*S.feel,-22,22)*upright;}v.p.copyFrom(e);
   // ---- in steps of a 240th of a second
   if(first){st.s=goal;st.vs=0;}const steps=Math.max(1,Math.ceil(Math.min(dt,.1)*240)),h=Math.min(dt,.1)/steps;
   if(!first){const w=2*Math.PI*S.hertz;for(let i=0;i<steps;i++){st.vs+=(-w*w*(st.s-goal)-2*S.damping*w*st.vs+push)*h;st.s+=st.vs*h;if(Math.abs(st.s-goal)>S.most){st.s=goal+Math.sign(st.s-goal)*S.most;st.vs*=.5;}}}
   // the mouth's own place in a guard
   const L=!busy&&!s.inSheath&&s.rollT==null&&!s.airborne?spec.low[s.guard]:null;a.copyFromFloats(L?L[0]:0,L?L[1]:0,0);low.addInPlace(a.subtractInPlace(low).scaleInPlace(first?1:1-Math.exp(-dt*12)));
   // ---- her body: asked with the slant right and the mouth in its place
   const o={t:0,y:0,s:st.s,r:0,x:0,l:0};if(low.lengthSquared()>1e-9){// (given in her own axes: ahead, up)
    c.copyFromFloats(low.x*-hx,low.y,low.x*-hz);const xl=1/Math.hypot(m[0],m[1],m[2]);o.x=c.x*m[0]*xl+c.y*m[1]*xl+c.z*m[2]*xl;o.l=c.x*m[4]*yl+c.y*m[5]*yl+c.z*m[6]*yl;}
   held=!!s.inSheath;lay(n,o,k);n.computeWorldMatrix(true);was.set(need);ask(n.getWorldMatrix().m,size,!!s.inSheath);
   if(held){let mx=-9;const g0=Math.ceil(-B0/STEP)*2;for(let g=g0-2;g<g0+10;g++)if(need[g]>mx)mx=need[g];mx=Math.max(mx,.012)+spec.guard;for(let g=0;g<g0-1;g++)if(need[g]>mx)need[g]=mx;}
   const wt=2*Math.PI*spec.hertz[0],wy=2*Math.PI*spec.hertz[1],wr=2*Math.PI*spec.hertz[2],J=spec.inertia[0],R1=spec.inertia[1],M=spec.most,dm=spec.damping,pl=spec.pull,rounds=first?90:steps,hh=first?1/120:h;
   for(let i=0;i<rounds;i++){const f=first?1:(i+1)/steps,t0=st.t,y0=st.y,r0=st.r;st.vt+=(wt*wt*(pl[0]-st.t)-2*dm[0]*wt*st.vt)*hh;st.vy+=(wy*wy*(pl[1]-st.y)-2*dm[1]*wy*st.vy)*hh;st.vr+=(wr*wr*(pl[2]-st.r)-2*dm[2]*wr*st.vr)*hh;st.t+=st.vt*hh;st.y+=st.vy*hh;st.r+=st.vr*hh;
    for(let n1=0;n1<6;n1++){let any=false;for(let g=0;g<N2;g++){let R=need[g];if(R<-1)continue;const R0=was[g];if(R0>-1&&f<1)R=R0+(R-R0)*f;const x=where[g],u=side[g],C=R-st.t-st.y*x-st.r*u;if(C>0){any=true;const l=C/(1+J*x*x+R1*u*u);st.t+=l;st.y+=l*J*x;st.r+=l*R1*u;}}if(!any)break;}
    st.t=clamp(st.t,M[0],M[1]);st.y=clamp(st.y,M[2],M[3]);st.r=clamp(st.r,M[4],M[5]);if(hh>0){st.vt=clamp((st.t-t0)/hh,-1.4,1.4);st.vy=clamp((st.y-y0)/hh,-4,4);st.vr=clamp((st.r-r0)/hh,-6,6);}}
   if(first){st.vt=st.vy=st.vr=0;}deepest=0;for(let g=0;g<N2;g++)if(need[g]>-1)deepest=Math.max(deepest,need[g]-st.t-st.y*where[g]-st.r*side[g]);
   lift(n,o,k);next.t=st.t;next.y=st.y;next.s=st.s;next.r=st.r;next.x=o.x;next.l=o.l;
   // while she draws or puts away the blade slides along it and her hand is round it already: then it goes there with the next picture, and stays now as they found it
   const put=busy?done:next;lay(n,put,k);n.computeWorldMatrix(true);
   // its point stays off the ground
   {const w=n.getWorldMatrix().m,l=1/Math.hypot(w[4],w[5],w[6]),tip=w[13]-w[5]*l*LONG*size,lack=rig.body.ground+spec.ground-tip;if(lack>0&&!busy){const c1=Math.sqrt(Math.max(.01,1-(w[5]*l)**2));lift(n,put,k);next.s-=Math.min(.6,lack/(LONG*size*c1));lay(n,put,k);n.computeWorldMatrix(true);}}
   same(done,put);
   done.on=true;live=true;first=false;for(const x of n.getChildren()){x.markAsDirty?.();}n.computeWorldMatrix(true);for(const x of n.getDescendants(false))x.computeWorldMatrix?.(true);}};
}
