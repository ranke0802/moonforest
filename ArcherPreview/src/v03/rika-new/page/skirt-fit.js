// (copied from the comparison page by sync.sh: do not change here)
import {writeVertices} from '../../../vertex-write.js';
import {rikaClothOn,rikaClothStats} from '../../rika-cloth-fast.js';
// A short leather skirt over her own thighs. skirt-legs.js (the game's) gives the strips their weight, their lag and the wind; this looks once more, with the legs' real outside
// instead of round beads, and leans each strip out about its waist line by just as much as it still needs. Only cloth_sk* joints are turned.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {createJointLine} from '../../../pose-matrices.js';
import {createSkirtWrap} from './skirt-wrap.js';

export const FIT=Object.freeze({air:.012,share:.10,most:1.7,back:10,top:.045});
const N=8,clamp=(v,a,b)=>v<a?a:v>b?b:v;
// What is seen under the skirt: nothing but the skirt's own cloth. Her thighs go up into it bare; from the hips round the tops of the thighs lies a lining, and a panel closes the skirt from
// within, a hand's width over the hem, its rim on the strips, its middle under the seat. What the model wore there is taken out of the picture: the lining is where it was, a little wider.
export const LINING=Object.freeze({from:.80,to:1.0,out:-.007,bare:.864,panel:.045,within:.010,middle:.812,shade:.80,rings:[.74,.46]});
const short=n=>n.replace(/^.*mixamorig:/,'');
const root=(nodes,n)=>{while(n.parent&&nodes.includes(n.parent))n=n.parent;return n.parent??n;};// what her model hangs from
export function createLining({nodes,unit=1,spec=LINING}){
 const scene=nodes[0]?.getScene?.();if(!scene)return null;
 function under(m){const idx=m.getIndices(),p=m.getVerticesData('position'),j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),names=m.skeleton.bones.map(b=>short(b.name)),n=p.length/3,up=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};for(let t=0;t<idx.length;t+=3){up[f(idx[t])]=f(idx[t+1]);up[f(idx[t+1])]=f(idx[t+2]);}
  const sets=new Map();for(let i=0;i<n;i++){const r=f(i),o=sets.get(r)??{n:0,ok:true,leg:false};o.n++;const y=p[i*3+1]*unit;if(y<spec.from||y>spec.to)o.ok=false;let b=0,k0=0;for(let k=0;k<4;k++)if(w[i*4+k]>b){b=w[i*4+k];k0=j[i*4+k];}if(!/^(Hips|LeftUpLeg|RightUpLeg)$/.test(names[k0]))o.ok=false;if(/UpLeg$/.test(names[k0]))o.leg=true;sets.set(r,o);}
  const own=new Map();for(let i=0;i<n;i++){const o=sets.get(f(i));if(o.ok&&o.n>100)own.set(i,o.leg);}return own;}
 let src=null,own=null;for(const m of scene.meshes){if(!m.skeleton||!(m.getTotalVertices()>0)||m.metadata?.moonforestOutline||/outline|silhouette/i.test(m.name)||!m.skeleton.bones.some(b=>/cloth_sk0A$/.test(b.name)&&nodes.includes(b.getTransformNode?.()??b._linkedTransformNode)))continue;const u=under(m);if(u.size){src=m;own=u;break;}}if(!src)return null;
 const get=k=>src.getVerticesData(k),p=get('position'),nn=get('normal'),uv=get('uv'),j=get('matricesIndices'),w=get('matricesWeights'),names=src.skeleton.bones.map(b=>short(b.name)),idx=src.getIndices();
 // two quiet places of the picture: the brown of the skirt's back, the skin where the thighs end
 const quiet=(bone,to)=>{let best=1e9,at=0;for(let i=0;i<p.length/3;i++){if(own.has(i)||!bone.test(names[j[i*4]])||w[i*4]<.9)continue;const d=to(p[i*3]*unit,p[i*3+1]*unit);if(d<best){best=d;at=i;}}return [uv[at*2],uv[at*2+1]];},brown=quiet(/^cloth_sk4B$/,(x,y)=>Math.abs(y-.86)+Math.abs(x-.012)),skin=quiet(/^LeftUpLeg$/,(x,y)=>Math.abs(y-.77)+Math.abs(x-.08)*.2);
 const P=[],N=[],U=[],C=[],J=[],W=[],I=[],put=(v,out,tone,shade)=>{P.push(p[v*3]+nn[v*3]*out/unit,p[v*3+1]+nn[v*3+1]*out/unit,p[v*3+2]+nn[v*3+2]*out/unit);N.push(nn[v*3],nn[v*3+1],nn[v*3+2]);U.push(...tone);C.push(shade,shade,shade,1);for(let k=0;k<4;k++){J.push(j[v*4+k]);W.push(w[v*4+k]);}return P.length/3-1;};
 const bare=new Map(),cloth=new Map(),rest=[],y=v=>p[v*3+1]*unit,sleeve=v=>{if(!bare.has(v))bare.set(v,put(v,-.002,skin,1));return bare.get(v);},lined=v=>{if(!cloth.has(v))cloth.set(v,put(v,own.get(v)?spec.out*1:spec.out,brown,spec.shade));return cloth.get(v);};
 for(let t=0;t<idx.length;t+=3){const T=[idx[t],idx[t+1],idx[t+2]];if(!T.every(v=>own.has(v))){rest.push(...T);continue;}const leg=own.get(T[0]);if(leg&&T.every(v=>y(v)<.89))I.push(...T.map(sleeve));if(!leg||T.every(v=>y(v)>spec.bare-.002))I.push(...T.map(lined));}
 const mesh=new Mesh('rika-skirt-lining',scene),data=new VertexData();data.positions=P;data.normals=N;data.uvs=U;data.colors=C;data.matricesIndices=J;data.matricesWeights=W;data.indices=I;data.applyToMesh(mesh);src.setIndices(rest,p.length/3);
 const dress=(m,parent)=>{m.material=src.material;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.receiveShadows=false;m.metadata={skirtLining:true};m.renderingGroupId=src.renderingGroupId;m.layerMask=src.layerMask;m.useVertexColors=true;m.hasVertexAlpha=false;if(parent){m.parent=src.parent;m.position.copyFrom(src.position);if(src.rotationQuaternion)m.rotationQuaternion=src.rotationQuaternion.clone();m.scaling.copyFrom(src.scaling);}};
 mesh.skeleton=src.skeleton;dress(mesh,true);mesh.metadata.bare=bare.size;
 // the panel: built here, laid every frame by lay()
 const R=24,rings=1+spec.rings.length,V=R*rings+1,spots=new Float32Array(V*3),faces=[];for(let r=0;r<rings;r++)for(let i=0;i<R;i++){const a=r*R+i,b=r*R+(i+1)%R,c=r+1<rings?a+R:V-1,d=r+1<rings?b+R:V-1;faces.push(a,b,c,a,c,b);if(c!==d)faces.push(b,d,c,b,c,d);}
 const panel=new Mesh('rika-skirt-panel',scene),pd=new VertexData();pd.positions=spots;pd.normals=new Float32Array(V*3).map((_,i)=>i%3===1?-1:0);pd.uvs=new Float32Array(V*2).map((_,i)=>brown[i%2]);pd.colors=new Float32Array(V*4).map((_,i)=>i%4===3?1:spec.shade);pd.indices=faces;pd.applyToMesh(panel,true);dress(panel,false);
 // covered: the skirt lies on her legs (skirt-wrap.js) and the lid closes it: nothing of the lining can be seen, and it is not drawn, so that no corner of it comes through the cloth
 const made={mesh,panel,spots,R,rings,V,src,covered:false};const watch=scene.onBeforeRenderObservable.add(()=>{mesh.isVisible=src.isVisible&&!made.covered;panel.isVisible=src.isVisible&&src.isEnabled();});made.dispose=()=>{scene.onBeforeRenderObservable.remove(watch);mesh.dispose(true,false);panel.dispose(true,false);};
 return made;
}
// rows: every corner of the bound skin {x,y,z (metres), leg: 'Left'|'Right'|null, t} that a leg holds; measured: cast.js measureSkirt(); bones: bonesOf(); unit: metres of the bind pose's unit
export function createSkirtFit({nodes,bones,measured,legs,unit=1,spec=FIT}){
 const at=n=>bones.find(b=>b.name===n),find=n=>nodes.find(x=>x.name===n||x.name.endsWith(':'+n)),hips=at('Hips');if(!hips||!measured)return null;
 const back=Quaternion.Inverse(hips.restQ),strips=[];for(let i=0;i<N;i++){const a=at(measured.name+i+'A'),b=at(measured.name+i+'B');if(!a||!b)return null;const f=i*2*Math.PI/N;
  const y0=a.restP.y*unit,y1=b.restP.y*unit,r0=measured.at[i],r1=measured.knee[i],r2=measured.hem[i],y2=measured.heights[2];
  strips.push({i,a:a.node,b:b.node,dx:Math.sin(f),dz:Math.cos(f),axis:new Vector3(-Math.cos(f),0,Math.sin(f)),qa:a.restQ.clone(),back:Quaternion.Inverse(a.restQ),rel:Quaternion.Inverse(a.restQ).multiply(b.restQ).normalize(),y0,r0,A1:Math.atan2(r1-r0,y0-y1),L1:Math.hypot(r1-r0,y0-y1),A2:Math.atan2(r2-r1,y1-y2),L2:Math.hypot(r2-r1,y1-y2),out:0,near:[]});}
 const mx=measured.middle[0]+hips.restP.x*unit,mz=measured.middle[1]+hips.restP.z*unit;
 // the legs' outside: the farthest corner in each of 10 heights and 14 directions round the bone
 const sides=['Left','Right'].map(s=>{const up=at(s+'UpLeg'),bins=new Map();for(const r of legs)if(r.leg===s){const k=Math.floor(r.t*14)*100+Math.floor((r.round/(2*Math.PI)+.5)*14),had=bins.get(k);if(!had||had.far<r.far)bins.set(k,r);}
  const inv=Quaternion.Inverse(up.restQ),o=up.restP.scale(unit);return {node:up.node,rest:up,points:[...bins.values()].map(r=>new Vector3(r.x-o.x,r.y-o.y,r.z-o.z).applyRotationQuaternion(inv))};});
 const P=new Vector3(),H=new Vector3(),U=new Vector3(),qh=new Quaternion(),ih=new Quaternion(),q=new Quaternion(),r=new Quaternion(),lean=new Quaternion(),v=new Vector3(),down=new Vector3(),need=new Float64Array(N);
 // ---- held: the hem closed round the thighs, the cloth led by the legs and not by its weight (a roll, a fall). `hold` 0..1 is set from outside, frame by frame, and is to glide.
 // Each strip's hem goes with the thigh as the hem of short breeches would, its middle half way between hips and thigh; the waist stays on the hips. What the seat asks for more
 // than there is cloth is given between the two joints. `lap` 0..1: she sits or lies with her knees up; the front lies on both thighs down to near the knees and hangs before the gap.
 const HOLD={edge:.6,snug:[-.03,-.03],mid:[.5,.5],hem:[1,1],long:[.03,.03],shut:[0,0],lap:{snug:[-.03,-.03],mid:[.5,.5],hem:[1,1],long:[.05,.05],shut:[0,0]}},own=sides.map(s=>({rest:s.rest,node:s.node,o:s.rest.restP.scale(unit),back:Quaternion.Inverse(s.rest.restQ),turn:new Quaternion(),at:new Vector3()}));
 for(const s of strips){s.keep=s.b.position.clone();s.bindB=at(measured.name+s.i+'B').restQ;s.b0=at(measured.name+s.i+'B').restP.scale(unit);s.a0=at(measured.name+s.i+'A').restP.scale(unit);s.left=Math.abs(s.dx)<.1?.5:s.dx>0?1:0;}
 // where hem and middle are taken hold of, in the bind pose: closer to the legs, `long` farther down them, before and behind drawn in between the thighs by `shut`
 const of=(s,which)=>{const f=s.dz*.5+.5,h=HOLD[which],g=HOLD.lap[which],b=h[1]+(h[0]-h[1])*f;return b+(g[1]+(g[0]-g[1])*smooth01((s.dz-HOLD.edge)/(1-HOLD.edge))-b)*lap;},smooth01=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};let lap=0;
 function cut(){for(const s of strips){s.part={mid:of(s,'mid'),hem:of(s,'hem')};const snug=of(s,'snug'),r=s.r0+Math.sin(s.A1)*s.L1+Math.sin(s.A2)*s.L2-snug,k=s.left===.5?1-of(s,'shut'):1;s.mid0=s.b0.add(new Vector3(-s.dx*snug*.5,0,-s.dz*snug*.5));s.hem0=new Vector3(mx+s.dx*r,measured.heights[2]-of(s,'long'),mz+s.dz*r*k);s.dirA=s.b0.subtract(s.a0).normalize();s.dirB=new Vector3(mx+s.dx*(r+snug),measured.heights[2],mz+s.dz*(r+snug)).subtractInPlace(s.b0).normalize();}}cut();
 const M=new Vector3(),E=new Vector3(),W=new Vector3(),R1=new Quaternion(),R2=new Quaternion(),R3=new Quaternion(),qA=new Quaternion(),qB=new Quaternion(),t1=new Quaternion(),t2=new Quaternion(),was=new Vector3(),wasB=new Quaternion(),wasA=new Quaternion();
 function lay(k,size){
  // qh: the hips' turn from the bind pose; each thigh's turn, half and nearly whole of it seen from the hips
  for(const o of own){o.node.absoluteRotationQuaternion.multiplyToRef(o.back,o.turn);o.at.copyFrom(o.node.getAbsolutePosition());}
  const part=(s,which)=>s.part[which];
  const spot=(s,p0,which,out)=>{out.setAll(0);for(let i=0;i<2;i++){const w=i?1-s.left:s.left;if(!w)continue;p0.subtractToRef(own[i].o,W);Quaternion.SlerpToRef(qh,own[i].turn,part(s,which),R3);W.rotateByQuaternionToRef(R3,W);W.scaleInPlace(size).addInPlace(own[i].at);out.addInPlace(W.scaleInPlace(w));}return out;};
  const turned=(s,which,out)=>{const k=part(s,which);if(s.left===.5){Quaternion.SlerpToRef(own[0].turn,own[1].turn,.5,R3);}else R3.copyFrom(own[s.left?0:1].turn);Quaternion.SlerpToRef(qh,R3,k,out);return out;};
  const inv=Quaternion.Inverse(hips.node.absoluteRotationQuaternion);
  for(const s of strips){
   // as it hangs now
   s.a.position.scaleToRef(size,v);v.rotateByQuaternionToRef(hips.node.absoluteRotationQuaternion,v);v.addInPlace(H);hips.node.absoluteRotationQuaternion.multiplyToRef(s.a.rotationQuaternion,wasA);s.keep.scaleToRef(size,was);was.rotateByQuaternionToRef(wasA,was);was.addInPlace(v);wasA.multiplyToRef(s.b.rotationQuaternion,wasB);
   // as the legs hold it
   spot(s,s.mid0,'mid',M);spot(s,s.hem0,'hem',E);
   M.subtractToRef(v,W);W.normalize();turned(s,'mid',R1);Quaternion.SlerpToRef(qh,R1,.5,R1);s.dirA.rotateByQuaternionToRef(R1,P);Quaternion.FromUnitVectorsToRef(P,W,t1);t1.multiplyToRef(R1,qA);qA.multiplyToRef(s.qa,qA);
   E.subtractToRef(M,W);const grow=clamp(W.length()/(s.L2*size),.8,1.9);W.normalize();M.copyFrom(E).subtractInPlace(P.copyFrom(W).scaleInPlace(s.L2*size*grow));/* the hem itself is where it is held; what is wanting is given by the cloth above it */s.b.scaling.setAll(1+(grow-1)*k);turned(s,'hem',R2);s.dirB.rotateByQuaternionToRef(R2,P);Quaternion.FromUnitVectorsToRef(P,W,t1);t1.multiplyToRef(R2,qB);qB.multiplyToRef(s.bindB,qB);
   Quaternion.SlerpToRef(wasA,qA,k,qA);Quaternion.SlerpToRef(wasB,qB,k,qB);Vector3.LerpToRef(was,M,k,M);
   inv.multiplyToRef(qA,s.a.rotationQuaternion);s.a.rotationQuaternion.normalize();Quaternion.InverseToRef(qA,t1);M.subtractInPlace(v).rotateByQuaternionToRef(t1,M);s.b.position.copyFrom(M.scaleInPlace(1/size));t1.multiplyToRef(qB,s.b.rotationQuaternion);s.b.rotationQuaternion.normalize();s.a.markAsDirty();s.b.markAsDirty();
  }
 }
 let hold=0,held=false;
 const carried=createJointLine(root(nodes,hips.node),[hips.node,...['LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'].map(n=>at(n)?.node)].filter(Boolean));// their matrices, brought up to date once a picture
 const line=[];for(const s of sides)for(let n=s.node;n?.computeWorldMatrix;n=n.parent)if(!line.includes(n))line.push(n);line.sort((a,b)=>{const d=n=>{let k=0;for(let p=n.parent;p;p=p.parent)k++;return k;};return d(a)-d(b);});
 // how far (radians) strip s has to lean for a point `x` out from its waist line and `h` below it; gap: how much more the lower half leans than the upper
 function angle(s,x,h,gap){const far=Math.hypot(x,h),beta=Math.atan2(x,h);if(far<=s.L1)return beta;const c=Math.cos(gap),k=-s.L1*c+Math.sqrt(Math.max(0,far*far-s.L1*s.L1*(1-c*c)));if(k>s.L2)return -9;return beta-Math.atan2(k*Math.sin(gap),s.L1+k*c);}
 const lining=createLining({nodes,unit}),rim=[],pt=new Vector3(),mid=new Vector3(),sum=new Vector3();
 // the panel's rim, in the bind pose, each point held by the two strips beside it as the skirt is
 if(lining)for(let i=0;i<lining.R;i++){const f=i*N/lining.R,i0=Math.floor(f)%N,i1=(i0+1)%N,t=f-Math.floor(f),a=strips[i0],b=strips[i1],h=measured.heights[2]+LINING.panel,ang=f*2*Math.PI/N,rad=s=>{const r1=measured.knee[s.i],r2=measured.hem[s.i];return r1+(r2-r1)*clamp((s.y0-Math.cos(s.A1)*s.L1-h)/(Math.cos(s.A2)*s.L2),0,1);},r=rad(a)+(rad(b)-rad(a))*t-LINING.within,q0=new Vector3(mx+Math.sin(ang)*r,h,mz+Math.cos(ang)*r);
  rim.push([a,b,t,...[a,b].map(s=>q0.subtract(s.b0).applyRotationQuaternion(Quaternion.Inverse(s.bindB))),q0]);}
 // the panel, laid in the hips' own frame as they are bound; the joint itself carries it into the world. By the strips' angles; held (a roll) by where their joints really are
 const spotH=new Float64Array(3),lastSpots=lining?new Float32Array(lining.spots.length).fill(NaN):null;
 function close(size,byJoints){const {spots,R,rings,V}=lining;let sx=0,sy=0,sz=0;const lx=hips.restP.x*unit,ly=hips.restP.y*unit,lz=hips.restP.z*unit;
  if(byJoints)for(const s of strips){s.a.computeWorldMatrix(true);s.b.computeWorldMatrix();}
  for(let i=0;i<R;i++){const r=rim[i],a=r[0],b=r[1],t=r[2],o=i*3;
   if(byJoints){Vector3.TransformCoordinatesToRef(r[3],a.b.getWorldMatrix(),P);Vector3.TransformCoordinatesToRef(r[4],b.b.getWorldMatrix(),U);Vector3.LerpToRef(P,U,t,pt);pt.subtractInPlace(H).rotateByQuaternionToRef(ih,pt);spots[o]=pt.x/size+lx;spots[o+1]=pt.y/size+ly;spots[o+2]=pt.z/size+lz;}
   else{const q=r[5];acc.x=acc.y=acc.z=0;moved(a,q.x,q.y,q.z,1,acc);A3.x=A3.y=A3.z=0;moved(b,q.x,q.y,q.z,1,A3);spots[o]=acc.x+(A3.x-acc.x)*t;spots[o+1]=acc.y+(A3.y-acc.y)*t;spots[o+2]=acc.z+(A3.z-acc.z)*t;}
   sx+=spots[o];sy+=spots[o+1];sz+=spots[o+2];}
  // under the seat it hangs at least as low as the lining does there
  const mdx=sx/R,mdy=sy/R,mdz=sz/R,under=k=>{const far=Math.sqrt((spots[k]-mx)**2+(spots[k+2]-mz)**2),low=LINING.middle+Math.max(0,far-.075)*1.6;if(spots[k+1]>low)spots[k+1]=low;};
  for(let r=1;r<rings;r++){const g=LINING.rings[r-1];for(let i=0;i<R;i++){const k=(r*R+i)*3,o=i*3;spots[k]=mdx+(spots[o]-mdx)*g;spots[k+1]=mdy+(spots[o+1]-mdy)*g;spots[k+2]=mdz+(spots[o+2]-mdz)*g;under(k);}}
  const k=(V-1)*3;spots[k]=mdx;spots[k+1]=mdy;spots[k+2]=mdz;under(k);
  if(rikaClothOn()&&lastSpots&&lastSpots[0]===lastSpots[0]){let diff=0;for(let i=0;i<spots.length;i++){const d=Math.abs(spots[i]-lastSpots[i]);if(d>diff)diff=d;}if(diff<.0003)return;}
  if(lastSpots)lastSpots.set(spots);
  // (it hangs on the hips' own joint, below: wherever she is put between two updates, it goes with her)
  writeVertices(lining.panel,'position',spots);}
 // how far (metres) a place of the world lies outside the cloth as it hangs now, negative inside; null: above the waist or past the hem (checks)
 let laid=false;function outside(p,size){if(!laid){for(const c of cols)profile(c);laid=true;}p.subtractToRef(H,P);P.rotateByQuaternionToRef(ih,P);const X=P.x/size+hips.restP.x*unit-mx,y=P.y/size+hips.restP.y*unit,Z=P.z/size+hips.restP.z*unit-mz,g=((Math.atan2(X,Z)/(2*Math.PI)*COLS)%COLS+COLS)%COLS,A=cols[Math.floor(g)%COLS],B=cols[(Math.floor(g)+1)%COLS],k=g-Math.floor(g),u=Math.hypot(X,Z)-A.w0-(B.w0-A.w0)*k,h=waist-y,rho=Math.hypot(u,h);if(rho<.03||rho>A.long+(B.long-A.long)*k||h<-.02)return null;return (Math.atan2(u,h)-theta(A,rho)-(theta(B,rho)-theta(A,rho))*k)*rho;}
 // ---- how it hangs: eight strips of two links, seen in the hips' own frame. Heavy leather: each hangs from the waist as it was cut and as its weight will have it, and swings on a damped spring: when she starts,
 // stops or turns it comes a little after her, goes once past and is still. It gives way to her thighs by just as much as they need and no strip farther: the skirt's real inside against the skin's
 // real corners. The skin is brought to places about the waist line once a picture; what they ask of the strips is then a sum of two or four angles each, evened out in a few rounds.
 // hertz, damping: upper and lower half; feel: radians a second for each metre a second of a blow; sinks: how much of a drop of the hips lifts it; push: how fast a thigh may throw it (rad/s); fall: how the air lifts it as she falls
 const HANG=Object.freeze({air:.0095,plumb:.55,swing:.011,most:.09,hertz:[2.2,2.5],damping:[.55,.52],feel:[.72,.92],sinks:.30,blow:.018,hard:2.0,push:.75,fall:.006,spread:[.50,.22],soft:[14*Math.PI/180,6*Math.PI/180],flare:16*Math.PI/180,sheath:.015,give:.25,passes:12});
 const COLS=24,ROWS=[1.04,1.0,.965,.94,.915,.885,.855,.825,.795,.782],RHO=18,RSTEP=.019,wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)),waist=strips[0].y0,cols=[],skin=[],joints=[];
 for(const s of strips){Quaternion.RotationAxisToRef(s.axis,.1,q);v.copyFromFloats(0,-1,0).rotateByQuaternionToRef(q,v);s.sg=v.x*s.dx+v.z*s.dz<0?-1:1;s.a1=s.A1;s.b1=s.A2;s.va=s.vb=0;}
 if(lining){const m=lining.src,p=m.getVerticesData('position'),ji=m.getVerticesData('matricesIndices'),jw=m.getVerticesData('matricesWeights'),names=m.skeleton.bones.map(b=>short(b.name)),J=['Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'];for(const n of J){const b=at(n);joints.push({node:b.node,o:b.restP.scale(unit),back:Quaternion.Inverse(b.restQ),q:new Quaternion(),t:new Vector3()});}
  const cloth=[],bins=new Map();
  for(let i=0;i<p.length/3;i++){const x=p[i*3]*unit,y=p[i*3+1]*unit,z=p[i*3+2]*unit;let sk=0,low=0;const w=[0,0,0,0,0];let own=0;for(let k=0;k<4;k++){const g=jw[i*4+k];if(!g)continue;const n=names[ji[i*4+k]];if(/^cloth_sk/.test(n)){sk+=g;if(/B$/.test(n))low+=g;}const h=J.indexOf(n);if(h>=0){w[h]+=g;own+=g;}}
   if(sk>.5){cloth.push([Math.atan2(x-mx,z-mz),y,Math.hypot(x-mx,z-mz),low/sk]);continue;}if(own<.95||y<.500||y>.985||w[1]+w[2]+w[0]<.5)continue;
   const L=x>0?0:1,o=joints[1+L].o,key=L+'/'+Math.floor(y/.025)+'/'+Math.floor((Math.atan2(x-o.x,z-o.z)/(2*Math.PI)+.5)*16),far=Math.hypot(x-o.x,z-o.z),had=bins.get(key);if(!had||far>had.far)bins.set(key,{far,x,y,z,w:w.map(g=>g/own)});}
  skin.push(...bins.values());
  for(let c=0;c<COLS;c++){const f=c*2*Math.PI/COLS,g=c*N/COLS,i0=Math.floor(g)%N,rows=[];for(const y of ROWS){let near=cloth.filter(r=>Math.abs(wrapA(r[0]-f))<.16&&Math.abs(r[1]-y)<.022);if(near.length<2)near=cloth.filter(r=>Math.abs(wrapA(r[0]-f))<.30&&Math.abs(r[1]-y)<.035);const r=near.length?near.map(r=>r[2]).sort((a,b)=>a-b)[Math.floor(near.length*.2)]:.12,b=near.length?near.reduce((s,r)=>s+r[3],0)/near.length:+(y<.93);rows.push({r,y,b,x:0,h:0});}
   const w0=strips[i0].r0+(strips[(i0+1)%N].r0-strips[i0].r0)*(g-Math.floor(g));cols.push({f,dx:Math.sin(f),dz:Math.cos(f),a:strips[i0],b:strips[(i0+1)%N],t:g-Math.floor(g),rows,w0,th:new Float64Array(RHO),long:0});}}
 // one rest corner moved with strip s: along the strip's way (u) and down (y), about its waist, and below the middle about that
 function moved(s,x,y,z,low,out){if(s._caA!==s.a1){s._caA=s.a1;const da=s.a1-s.A1;s._ca=Math.cos(da);s._sa=Math.sin(da);}if(s._cbB!==s.b1){s._cbB=s.b1;const db=s.b1-s.A2;s._cb=Math.cos(db);s._sb=Math.sin(db);}const ca=s._ca,sa=s._sa,cb=s._cb,sb=s._sb;let X=0,Yy=0,Zz=0;
  if(low<1){const vx=x-s.a0.x,vy=y-s.a0.y,vz=z-s.a0.z,u=vx*s.dx+vz*s.dz,nu=u*ca-vy*sa,d=nu-u,w=1-low;X+=w*(x+d*s.dx);Yy+=w*(s.a0.y+vy*ca+u*sa);Zz+=w*(z+d*s.dz);}
  if(low>0){const mu=(s.b0.x-s.a0.x)*s.dx+(s.b0.z-s.a0.z)*s.dz,my=s.b0.y-s.a0.y,Mu=mu*ca-my*sa,My=my*ca+mu*sa,vx=x-s.b0.x,vy=y-s.b0.y,vz=z-s.b0.z,u=vx*s.dx+vz*s.dz,nu=u*cb-vy*sb,d=nu-u+Mu-mu;X+=low*(x+d*s.dx);Yy+=low*(s.a0.y+My+vy*cb+u*sb);Zz+=low*(z+d*s.dz);}
  out.x+=X;out.y+=Yy;out.z+=Zz;}
 const acc={x:0,y:0,z:0},A3={x:0,y:0,z:0};
 function profile(c){let n=0,pr=0,pt=0;const R=c.rows;for(const r of R){const x=mx+c.dx*r.r,z=mz+c.dz*r.r;acc.x=acc.y=acc.z=0;moved(c.a,x,r.y,z,r.b,acc);if(c.t>.001){A3.x=A3.y=A3.z=0;moved(c.b,x,r.y,z,r.b,A3);acc.x+=(A3.x-acc.x)*c.t;acc.y+=(A3.y-acc.y)*c.t;acc.z+=(A3.z-acc.z)*c.t;}
   const X=(acc.x-mx)*c.dx+(acc.z-mz)*c.dz-c.w0,h=waist-acc.y,rho=Math.hypot(X,h),th=Math.atan2(X,h);if(r===R[0]){pr=0;pt=th;}while(n<RHO&&n*RSTEP<=rho){const q=rho>pr?(n*RSTEP-pr)/(rho-pr):1;c.th[n]=pt+(th-pt)*q;n++;}pr=Math.max(pr,rho);pt=th;}c.long=pr;while(n<RHO)c.th[n++]=pt;}
 const theta=(c,rho)=>{const g=Math.min(RHO-1.001,rho/RSTEP),i=Math.floor(g);return c.th[i]+(c.th[i+1]-c.th[i])*(g-i);};
 // ---- lists of numbers for all of it. S: hips, thighs, shins: a place of the bind pose (metres) -> the world; M: -> the hips' own frame as they are bound
 const NJ=5,S=new Float64Array(NJ*12),M_=new Float64Array(NJ*12),inv=joints.map(j=>{const b=at(short(j.node.name)),q=Quaternion.Inverse(b.restQ),k=1/unit,p=b.restP.applyRotationQuaternion(q).scaleInPlace(-1),x=new Vector3(k,0,0).applyRotationQuaternion(q),y=new Vector3(0,k,0).applyRotationQuaternion(q),z=new Vector3(0,0,k).applyRotationQuaternion(q);return Float64Array.of(x.x,x.y,x.z,y.x,y.y,y.z,z.x,z.y,z.z,p.x,p.y,p.z);});
 const ns=skin.length,sp=new Float64Array(ns*3),from=new Uint16Array(ns+1),sj=[],sw=[];skin.forEach((o,i)=>{sp[i*3]=o.x;sp[i*3+1]=o.y;sp[i*3+2]=o.z;for(let j=0;j<NJ;j++)if(o.w[j]>.02){sj.push(j);sw.push(o.w[j]);}from[i+1]=sj.length;});const bj=Uint8Array.from(sj),bw=Float64Array.from(sw);
 const r0=Float64Array.from(strips,s=>s.r0),L1=Float64Array.from(strips,s=>s.L1),L2=Float64Array.from(strips,s=>s.L2),A1=Float64Array.from(strips,s=>s.A1),A2=Float64Array.from(strips,s=>s.A2),DX=Float64Array.from(strips,s=>s.dx),DZ=Float64Array.from(strips,s=>s.dz),give=new Float64Array(N).fill(1);
 // where each half is and goes; to: where it hangs; the way of each strip's waist in the world a picture ago, and what of a blow is still to come
 const a_=Float64Array.from(A1),b_=Float64Array.from(A2),va=new Float64Array(N),vb=new Float64Array(N),toA=new Float64Array(N),toB=new Float64Array(N),fa=new Float64Array(N),fb=new Float64Array(N),capA=new Float64Array(N),capB=new Float64Array(N),limA=new Float64Array(N).fill(1.6),limB=new Float64Array(N).fill(1.6),wp=new Float64Array(N*3),wv=new Float64Array(N*3),wj=new Float64Array(N*3),ea=new Float64Array(N),eb=new Float64Array(N);
 // two straight links hung at the waist line: at which angle they lie in each distance from it, and how far their end is. chord: laid out for all strips at the angles they have now
 const TH=new Float64Array(N*RHO),end=new Float64Array(N),pa=new Float64Array(N),pb=new Float64Array(N);
 function chord(i,a,b){const l=L1[i],c=Math.cos(b-a),n=Math.sin(b-a),sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),o=i*RHO,L=L2[i];end[i]=Math.sqrt(l*l+L*L+2*l*L*c);let last=a;for(let k=0;k<RHO;k++){const rho=k*RSTEP;if(rho>l){let t=-l*c+Math.sqrt(Math.max(0,rho*rho-l*l*n*n));if(t>L)t=L;last=Math.atan2(l*sa+t*sb,l*ca+t*cb);}TH[o+k]=last;}}
 const lie=(i,rho)=>{const n=Math.min(RHO-1.001,rho/RSTEP),k=Math.floor(n),o=i*RHO+k;return TH[o]+(TH[o+1]-TH[o])*(n-k);};
 // how far the cloth on and between the strips lies from them, as it was cut: by direction and distance
 for(let i=0;i<N;i++)chord(i,A1[i],A2[i]);const cut0=Float64Array.from(end),off=new Float64Array(COLS*RHO);if(cols.length)for(let c=0;c<COLS;c++){const C=cols[c];profile(C);for(let n=0;n<RHO;n++)off[c*RHO+n]=C.th[n]-(TH[C.a.i*RHO+n]*(1-C.t)+TH[C.b.i*RHO+n]*C.t);}
 const hemAt=Float64Array.from(cols,c=>c.long);
 // what the skin asks: strip, share of the next one, distance, angle, how much it counts
 const qi=new Uint8Array(ns),qt=new Float64Array(ns),qr=new Float64Array(ns),qn=new Float64Array(ns),qf=new Float64Array(ns);let asks=0;
 let live=false,fresh=true,sx=0,sz=0,fell=0,came=null;const place=new Vector3(),swift=new Vector3(),cross=new Vector3();let anchor,worst=0;
 const wave=new Float64Array(4);function over(hertz,z,dt){const w=2*Math.PI*hertz,e=Math.exp(-z*w*dt),d=w*Math.sqrt(1-z*z),c=Math.cos(d*dt),n=Math.sin(d*dt)/d;wave[0]=e*(c+z*w*n);wave[1]=e*n;wave[2]=-e*w*w*n;wave[3]=e*(c-z*w*n);}
 if(lining){const q=Quaternion.Inverse(hips.restQ),n=lining.panel;n.parent=joints[0].node;n.rotationQuaternion=q;n.scaling.setAll(1/unit);n.position.copyFrom(hips.restP.applyRotationQuaternion(q).scaleInPlace(-1));}
 function see(size){for(let j=0;j<NJ;j++){const m=joints[j].node.getWorldMatrix().m,i=inv[j],o=j*12;for(let r=0;r<4;r++){const x=i[r*3],y=i[r*3+1],z=i[r*3+2];S[o+r*3]=x*m[0]+y*m[4]+z*m[8];S[o+r*3+1]=x*m[1]+y*m[5]+z*m[9];S[o+r*3+2]=x*m[2]+y*m[6]+z*m[10];}S[o+9]+=m[12];S[o+10]+=m[13];S[o+11]+=m[14];}
  // the hips taken out again
  const k=1/(S[0]*S[0]+S[1]*S[1]+S[2]*S[2]);for(let j=0;j<NJ;j++){const o=j*12;for(let r=0;r<4;r++){const x=S[o+r*3]-(r===3?S[9]:0),y=S[o+r*3+1]-(r===3?S[10]:0),z=S[o+r*3+2]-(r===3?S[11]:0);M_[o+r*3]=(x*S[0]+y*S[1]+z*S[2])*k;M_[o+r*3+1]=(x*S[3]+y*S[4]+z*S[5])*k;M_[o+r*3+2]=(x*S[6]+y*S[7]+z*S[8])*k;}}}
 // the skin as places about the waist line; those that come near the cloth as it would hang are kept
 function near(){asks=0;for(let i=0;i<N;i++)chord(i,a_[i],b_[i]);const TAU=2*Math.PI;for(let i=0;i<ns;i++){const o=i*3,px=sp[o],py=sp[o+1],pz=sp[o+2];let x=0,y=0,z=0;for(let e=from[i];e<from[i+1];e++){const m=bj[e]*12,w=bw[e];x+=w*(px*M_[m]+py*M_[m+3]+pz*M_[m+6]+M_[m+9]);y+=w*(px*M_[m+1]+py*M_[m+4]+pz*M_[m+7]+M_[m+10]);z+=w*(px*M_[m+2]+py*M_[m+5]+pz*M_[m+8]+M_[m+11]);}
   const X=x-mx,Z=z-mz,h=waist-y,far=Math.sqrt(X*X+Z*Z);if(far<.03||h<-.03)continue;let g=Math.atan2(X,Z)/TAU*COLS;if(g<0)g+=COLS;const c=Math.floor(g)%COLS,k=g-Math.floor(g),c1=c+1===COLS?0:c+1,f=g*N/COLS,i0=Math.floor(f)%N,t=f-Math.floor(f),i1=(i0+1)&7,u=far-r0[i0]-(r0[i1]-r0[i0])*t,rho=Math.sqrt(u*u+h*h);if(rho<.05||rho>.36)continue;
   const hem=hemAt[c]+(hemAt[c1]-hemAt[c])*k+(end[i0]-cut0[i0])*(1-t)+(end[i1]-cut0[i1])*t,past=rho-hem;if(past>.034)continue;const be=Math.atan2(u,h);if(be<-.6||be>2.1)continue;const rr=rho<hem?rho:hem,n=Math.min(RHO-1.001,rr/RSTEP),n0=Math.floor(n),q=n-n0,d0=off[c*RHO+n0]+(off[c*RHO+n0+1]-off[c*RHO+n0])*q,d1=off[c1*RHO+n0]+(off[c1*RHO+n0+1]-off[c1*RHO+n0])*q,need=be+HANG.air/rho-d0-(d1-d0)*k;
   const T0=lie(i0,rr),T1=lie(i1,rr);if(need-T0-(T1-T0)*t<-.12)continue;
   qi[asks]=i0;qt[asks]=t;qr[asks]=rr;qn[asks]=need;qf[asks]=past>.012?1-(past-.012)/.022:1;asks++;}}
 function yieldTo(){let left=1,n=0;for(;n<HANG.passes&&left>.00012;n++){left=0;if(n)for(let i=0;i<N;i++)if(pa[i]||pb[i])chord(i,a_[i],b_[i]);pa.fill(0);pb.fill(0);
   for(let j=0;j<asks;j++){const i0=qi[j],i1=(i0+1)&7,t=qt[j],rho=qr[j],g0=rho<=L1[i0]?pa[i0]:(L1[i0]*pa[i0]+(rho-L1[i0])*pb[i0])/rho,g1=rho<=L1[i1]?pa[i1]:(L1[i1]*pa[i1]+(rho-L1[i1])*pb[i1])/rho,T0=lie(i0,rho)+g0,T1=lie(i1,rho)+g1,lack=(qn[j]-T0-(T1-T0)*t)*qf[j]-.0010;if(lack<=0)continue;if(lack*rho>left)left=lack*rho;
    const u0=give[i0],u1=give[i1],m=(1-t)*(1-t)*u0+t*t*u1;for(let k=0;k<2;k++){const w0_=k?t:1-t;if(w0_<.04)continue;const w=w0_*smooth01((w0_-.04)/.08),i=k?i1:i0,d=lack*w*(k?u1:u0)/m,a0=a_[i],b0=b_[i];let a=a0,b=b0;
     if(rho<=L1[i]+.012){a+=d;b+=d*.9;}else{const below=rho-L1[i],room=Math.max(0,a+HANG.flare-b),x=d*rho/(below+.02);if(x<=room)b+=x;else{const rest=d-room*(below+.02)/rho;b+=room;if(rest>0){a+=rest;b+=rest*.9;}}}
     if(a>1.95)a=1.95;if(b>2.2)b=2.2;if(b<a-.75)b=a-.75;a_[i]=a;b_[i]=b;pa[i]+=a-a0;pb[i]+=b-b0;}}}
  worst=left;}
 function hang(seconds,size){
  const dt=seconds>0?seconds:0;
  // ---- weight: which way is down for her hips; and how she goes: what trails behind lifts a little, and all of it as she falls
  const ux=-S[1],uy=-S[4],uz=-S[7],un=1/Math.sqrt(ux*ux+uy*uy+uz*uz),dx=ux*un,dy=uy*un,dz=uz*un;
  if(came&&dt>0){let x=H.x-came.x,y=H.y-came.y,z=H.z-came.z;if(x*x+y*y+z*z>1){x=y=z=0;live=false;}const k=un/dt,e=1-Math.exp(-dt*7),hx=(x*S[0]+y*S[1]+z*S[2])*k,hz=(x*S[6]+y*S[7]+z*S[8])*k;sx+=(clamp(hx,-7,7)-sx)*e;sz+=(clamp(hz,-7,7)-sz)*e;fell+=(clamp(-y/dt,0,4.5)-fell)*(1-Math.exp(-dt*9));}(came??=new Vector3()).copyFrom(H);if(dt>.3)live=false;
  const hangs=clamp((-dy-.15)/.5,0,1),flat=Math.max(.25,-dy);
  for(let i=0;i<N;i++){const tip=clamp(Math.atan2(dx*DX[i]+dz*DZ[i],flat),-.9,.9)*hangs,blow=clamp(-(sx*DX[i]+sz*DZ[i])*HANG.swing,-.02,HANG.most)+fell*HANG.fall;toA[i]=A1[i]+Math.max(-.02,HANG.plumb*Math.max(0,tip)+blow);toB[i]=A2[i]+Math.max(-.05,(HANG.plumb+.2)*tip+blow*1.4);if(toB[i]<toA[i]-.45)toB[i]=toA[i]-.45;capA[i]=capB[i]=1.6;}
  // ---- the sheath beside her: cloth it lies against goes in before it
  anchor??=(nodes.body?.anchor??null);
  if(anchor&&anchor.isEnabled()){anchor.getAbsolutePosition().subtractToRef(H,P);P.rotateByQuaternionToRef(ih,place);place.scaleInPlace(1/size);place.x+=hips.restP.x*unit;place.y+=hips.restP.y*unit;place.z+=hips.restP.z*unit;Vector3.TransformNormalToRef(Vector3.DownReadOnly,anchor.getWorldMatrix(),P);P.normalize().rotateByQuaternionToRef(ih,swift);/* (and the lower end of the sword's guard, while the sword is in it) */const wide=HANG.sheath+(anchor.metadata?.press??0);// (pushed out of its place it presses harder: sheath-rest.js)
   const low=anchor.metadata?.guard?18:16;if(low>16){Vector3.TransformNormalToRef(Vector3.RightReadOnly,anchor.getWorldMatrix(),P);P.normalize().rotateByQuaternionToRef(ih,cross);}
   for(let n=0;n<=low;n++){const e=n<17?0:n===17?.058:.090,d=e?-.012:n*.028-.02,X=place.x+swift.x*d+cross.x*e-mx,Z=place.z+swift.z*d+cross.z*e-mz,h=waist-place.y-swift.y*d-cross.y*e,far=Math.sqrt(X*X+Z*Z);if(far<.03)continue;let f=Math.atan2(X,Z)/(2*Math.PI)*N;if(f<0)f+=N;const i0=Math.floor(f)%N,t=f-Math.floor(f),i1=(i0+1)&7,u=far-r0[i0]-(r0[i1]-r0[i0])*t,rho=Math.sqrt(u*u+h*h),be=Math.atan2(u,h);if(rho<.05||rho>.36||be<-.2)continue;// (it is looked at in places a thumb apart: each lets go gently, over 1.3 radians, where it leaves a half of a strip, a strip, or the hem, so that no strip is ever let loose or taken hold of all at once)
    const most=be-Math.asin(Math.min(.9,(e?wide-.004:wide)/rho))+1.3*(smooth01((rho-.33)/.03)+smooth01((.10-rho)/.05)+smooth01((-.04-be)/.16));
    for(let k=0;k<2;k++){const i=k?i1:i0,w=k?t:1-t;if(w<.02)continue;const v=most+(1-w)*.12+1.3*smooth01((.12-w)/.10),d=(rho-L1[i]-.02)/.04,a=v+1.3*smooth01(d),b=v+1.3*smooth01(-d);if(a<capA[i])capA[i]=a;if(b<capB[i])capB[i]=b;}}}
  // ---- each half on its spring
  const start=!live;live=true;for(let i=0;i<N;i++){
   const o=i*3,px=mx+DX[i]*r0[i],pz=mz+DZ[i]*r0[i],x=px*S[0]+waist*S[3]+pz*S[6]+S[9],y=px*S[1]+waist*S[4]+pz*S[7]+S[10],z=px*S[2]+waist*S[5]+pz*S[8]+S[11];let kick=0,rise=0;
   if(start){wp[o]=x;wp[o+1]=y;wp[o+2]=z;wv[o]=wv[o+1]=wv[o+2]=wj[o]=wj[o+1]=wj[o+2]=0;}
   else if(dt>0){const vx=(x-wp[o])/dt,vy=(y-wp[o+1])/dt,vz=(z-wp[o+2])/dt;wp[o]=x;wp[o+1]=y;wp[o+2]=z;if(fresh){wv[o]=vx;wv[o+1]=vy;wv[o+2]=vz;}let jx=wj[o]+vx-wv[o],jy=wj[o+1]+vy-wv[o+1],jz=wj[o+2]+vz-wv[o+2];wv[o]=vx;wv[o+1]=vy;wv[o+2]=vz;const l=Math.sqrt(jx*jx+jy*jy+jz*jz);if(l>HANG.hard){const k=HANG.hard/l;jx*=k;jy*=k;jz*=k;}const g=1-Math.exp(-dt/HANG.blow);wj[o]=jx*(1-g);wj[o+1]=jy*(1-g);wj[o+2]=jz*(1-g);jx*=g;jy*=g;jz*=g;
    // outwards, and up along the hips' own upright
    const ox=DX[i]*S[0]+DZ[i]*S[6],oy=DX[i]*S[1]+DZ[i]*S[7],oz=DX[i]*S[2]+DZ[i]*S[8];kick=-(jx*ox+jy*oy+jz*oz)*un;rise=(jx*S[3]+jy*S[4]+jz*S[5])*un;}
   const soon=start?1:1-Math.exp(-dt*24);limA[i]+=(capA[i]-limA[i])*soon;limB[i]+=(capB[i]-limB[i])*soon;const A=Math.min(toA[i],Math.max(limA[i],A1[i]-.30)),B=Math.min(toB[i],Math.max(Math.min(limB[i],limA[i]+.25),A2[i]-.45)),lies=smooth01((.06-Math.min(limA[i]-toA[i],limB[i]-toB[i]))/.06),q=1+1.4*lies;
   give[i]=DX[i]>.6&&DZ[i]<.3?1-(1-HANG.give)*smooth01((.16-Math.min(limA[i]-a_[i],limB[i]-b_[i]))/.08):1;/* where the sheath lies the strip before it carries the thigh */
   if(start){a_[i]=A;b_[i]=B;va[i]=vb[i]=0;}else if(dt>0){rise*=HANG.sinks;va[i]+=(kick*Math.cos(a_[i])-rise*Math.sin(a_[i]))*HANG.feel[0];vb[i]+=(kick*Math.cos(b_[i])-rise*Math.sin(b_[i]))*HANG.feel[1];
    over(HANG.hertz[0]*q,HANG.damping[0]*(1+.7*lies),dt);let y=a_[i]-A;a_[i]=A+wave[0]*y+wave[1]*va[i];va[i]=wave[2]*y+wave[3]*va[i];over(HANG.hertz[1]*q,HANG.damping[1]*(1+.9*lies),dt);y=b_[i]-B;b_[i]=B+wave[0]*y+wave[1]*vb[i];vb[i]=wave[2]*y+wave[3]*vb[i];
    // never far inside of how it was cut, nor folded back on itself
    if(a_[i]<A1[i]-.32){a_[i]=A1[i]-.32;if(va[i]<0)va[i]=0;}if(b_[i]<a_[i]-.55){b_[i]=a_[i]-.55;if(vb[i]<va[i])vb[i]=va[i];}if(b_[i]>a_[i]+.60){b_[i]=a_[i]+.60;if(vb[i]>va[i])vb[i]=va[i];}}
   fa[i]=a_[i];fb[i]=b_[i];}
  if(dt>0)fresh=start;
  // ---- as far as the legs ask
  near();yieldTo();
  // what a thigh lifts takes its neighbours along a little; the far side hangs
  for(let i=0;i<N;i++){ea[i]=Math.max(0,a_[i]-fa[i]);eb[i]=Math.max(0,b_[i]-fb[i]);}
  for(let i=0;i<N;i++){const own_=(give[i]-HANG.give)/(1-HANG.give);if(own_<=0)continue;let p=0,q=0;for(let g=0;g<2;g++)for(let k=-1;k<2;k+=2){const n=(i+k*(g+1)+N)&7,m=HANG.soft[g],w=HANG.spread[g],x=ea[n]*w,y=eb[n]*w;p=Math.max(p,x<m?x:m);q=Math.max(q,y<m?y:m);}a_[i]=Math.max(a_[i],fa[i]+p*own_);b_[i]=Math.max(b_[i],fb[i]+q*own_);}
  // what the legs set right is a change of its speed too, as far as a thigh may throw it: no threshold in it, so nothing flickers however short a picture is
  if(dt>0&&!start)for(let i=0;i<N;i++){va[i]+=Math.min(Math.max(0,a_[i]-fa[i])/dt,Math.max(0,HANG.push-va[i]));vb[i]+=Math.min(Math.max(0,b_[i]-fb[i])/dt,Math.max(0,HANG.push*1.2-vb[i]));}
  for(let i=0;i<N;i++){const s=strips[i];s.a1=s.fa=a_[i];s.b1=s.fb=b_[i];s.left_=worst;}laid=false;
  // ---- onto the joints
  for(const s of strips){Quaternion.RotationAxisToRef(s.axis,(s.a1-s.A1)*s.sg,lean);lean.multiplyToRef(s.qa,qA);back.multiplyToRef(qA,s.a.rotationQuaternion);s.a.rotationQuaternion.normalize();s.a.markAsDirty();Quaternion.RotationAxisToRef(s.axis,(s.b1-s.A2)*s.sg,lean);lean.multiplyToRef(s.bindB,qB);Quaternion.InverseToRef(qA,q);q.multiplyToRef(qB,s.b.rotationQuaternion);s.b.rotationQuaternion.normalize();s.b.markAsDirty();}
 }
 const wrap=lining?createSkirtWrap({src:lining.src,lining,at,mx,mz,unit}):null;// held: laid on the legs corner by corner (skirt-wrap.js)
 const lastPose=new Float64Array(NJ*12+10).fill(NaN),prevA=new Float64Array(N).fill(NaN),prevB=new Float64Array(N).fill(NaN);let skirtAcc=0,skirtStepDelta=1;
 const writeStrips=()=>{for(const s of strips){Quaternion.RotationAxisToRef(s.axis,(s.a1-s.A1)*s.sg,lean);lean.multiplyToRef(s.qa,qA);back.multiplyToRef(qA,s.a.rotationQuaternion);s.a.rotationQuaternion.normalize();s.a.markAsDirty();Quaternion.RotationAxisToRef(s.axis,(s.b1-s.A2)*s.sg,lean);lean.multiplyToRef(s.bindB,qB);Quaternion.InverseToRef(qA,q);q.multiplyToRef(qB,s.b.rotationQuaternion);s.b.rotationQuaternion.normalize();s.b.markAsDirty();}};
 let wraps=true,way=null;return {lining,wrap,set wraps(v){wraps=v;},M:M_,strips,sides,need,cols,skin,HANG,outside,caps:{capA,capB,limA,limB,a:a_,b:b_,toA,toB,A1,A2,give,fa,fb},get asked(){return asks;},get worst(){return worst;},theta,get hold(){return hold;},set hold(v){hold=clamp(v,0,1);},get lap(){return lap;},set lap(v){v=clamp(v,0,1);if(v!==lap){lap=v;cut();}},HOLD,cut,update(seconds,size){if(held){held=false;for(const s of strips){s.b.position.copyFrom(s.keep);s.b.scaling.setAll(1);}}
  carried.freshen();
  // the body's own frame as it is bound, carried by the hips
  hips.node.absoluteRotationQuaternion.multiplyToRef(back,qh);Quaternion.InverseToRef(qh,ih);H.copyFrom(hips.node.getAbsolutePosition());
  if(lining){
   see(size);
   // Skip near() + 12-pass yieldTo() + panel bufferSubData when hips/legs/sheath barely moved and strip angles settled.
   if(rikaClothOn()&&!(hold>.001)&&live&&!fresh&&seconds>0&&seconds<.1&&lastPose[0]===lastPose[0]){
    let diff=0;
    for(let i=0;i<NJ*12;i++){const d=Math.abs(M_[i]-lastPose[i])*(i%12<9?.2:1);if(d>diff)diff=d;}
    const dH=Math.max(Math.abs(H.x-lastPose[60]),Math.abs(H.y-lastPose[61]),Math.abs(H.z-lastPose[62]));if(dH>diff)diff=dH;
    const dQ=Math.max(Math.abs(qh.x-lastPose[63]),Math.abs(qh.y-lastPose[64]),Math.abs(qh.z-lastPose[65]),Math.abs(qh.w-lastPose[66]))*.25;if(dQ>diff)diff=dQ;
    const an=anchor??(nodes.body?.anchor??null),ap=an&&an.isEnabled()?an.getAbsolutePosition():null;
    const ax=ap?ap.x:0,ay=ap?ap.y:0,az=ap?ap.z:0;
    const dA=Math.max(Math.abs(ax-lastPose[67]),Math.abs(ay-lastPose[68]),Math.abs(az-lastPose[69]));if(dA>diff)diff=dA;
    const settled=Math.abs(sx)<.01&&Math.abs(sz)<.01&&Math.abs(fell)<.01&&skirtStepDelta<.0003;
    // Only skip when pose & strips are sub-pixel frozen (<0.3mm); live idle breathing updates at full frame rate with zero stepping.
    if(diff<.0003&&settled&&skirtAcc+seconds<.05){
     skirtAcc+=seconds;rikaClothStats.skirtSkips++;
     wrap?.off();writeStrips();return;
    }
   }
   const stepSec=seconds>0?Math.min(.1,seconds+skirtAcc):seconds;skirtAcc=0;rikaClothStats.skirtSteps++;
   lastPose.set(M_,0);lastPose[60]=H.x;lastPose[61]=H.y;lastPose[62]=H.z;lastPose[63]=qh.x;lastPose[64]=qh.y;lastPose[65]=qh.z;lastPose[66]=qh.w;
   const an=anchor??(nodes.body?.anchor??null),ap=an&&an.isEnabled()?an.getAbsolutePosition():null;
   lastPose[67]=ap?ap.x:0;lastPose[68]=ap?ap.y:0;lastPose[69]=ap?ap.z:0;
   prevA.set(a_);prevB.set(b_);
   hang(stepSec,size);
   let sd=0;for(let i=0;i<N;i++){const da=Math.abs(a_[i]-prevA[i]),db=Math.abs(b_[i]-prevB[i]);if(da>sd)sd=da;if(db>sd)sd=db;}
   skirtStepDelta=sd;
  }
  if(!(hold>.001))way=null;else way??=!!wrap&&wraps&&wrap.ready();if(way&&wraps){close(size,false);
   // her own joints of the cloth go back to how it is cut: belt and straps lie quiet on her hips, and from there the net goes over to her legs. (The swinging itself, a_ and b_, goes on: as it lets go she has it back,
   // and has it wholly when half of the way is left: the skirt as it is cut knows nothing of a thigh that is up)
   const quiet=smooth01((hold-.5)/.45);for(const s of strips){back.multiplyToRef(s.qa,q);Quaternion.SlerpToRef(s.a.rotationQuaternion,q,quiet,s.a.rotationQuaternion);Quaternion.SlerpToRef(s.b.rotationQuaternion,s.rel,quiet,s.b.rotationQuaternion);s.a.markAsDirty();s.b.markAsDirty();}
   wrap.lay(hold,M_,seconds);wrap.lid(hold,M_,lining.spots);}
  else{wrap?.off();if(hold>.001){held=true;lay(hold,size);}if(lining)close(size,hold>.001);}
 },rest(){hold=0;wrap?.off();if(lap){lap=0;cut();}came=null;sx=sz=fell=0;live=false;fresh=true;va.fill(0);vb.fill(0);lastPose[0]=NaN;prevA.fill(NaN);prevB.fill(NaN);skirtStepDelta=1;skirtAcc=0;if(lastSpots)lastSpots[0]=NaN;}};
}
