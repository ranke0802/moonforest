// (copied from the comparison page by sync.sh: do not change here)
// Her linen shirt as cloth, and the soft weight of the chest under it (new Rika). Bones stay bones: only joints of the cloth's own are moved here (rika.glb, cloth.py), after everything else that poses her.
//  - the blouse over the belt: eight joints round her (cloth_bl0..7). It lags, swings and settles; lifts in a fall, drops on a landing, trails when she runs.
//  - the sleeves: four joints round each at the puff (cloth_puffL/R above, 1 ahead, 2 below, 3 behind), four in the middle of the upper arm (4..7). The whole sleeve hangs from the arm by its weight, in a soft
//    line from below the shoulder to the cuff, whichever side is below; above it lies on the arm; it slides along it and swings after it, and never comes nearer to the bone than the arm in it is thick.
//  - the chest: one weight on a damped spring a side (bust_L, bust_R), led by what the chest itself does in the world; it swings about where it is held, so nothing is dented.
//  - the fold in which the shirt lies under it (fold_L, fold_R): closed while she stands, drawn flat as the arms go up or she stretches, deeper as the chest sinks.
//  - collar tips and lace tremble.
// Every weight is carried by where its place goes: a change of that way is a blow to it, and between two pictures it swings as the formula of a damped swing says, for any length of time: the same at 30 or 144
// pictures a second, and never unstable. Lists of numbers, nothing is made while it runs. Missing joints: that part does nothing.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createJointLine} from '../../../pose-matrices.js';


const D=Math.PI/180,TAU=2*Math.PI,G=9.81,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const SHIRT=Object.freeze({
 jump:1.2,pause:.3,most:2.2,blow:.016,  // metres in one picture: set down elsewhere; seconds: asleep; m/s: the hardest blow; seconds over which one is given
 // the chest. hertz, damping: left, right; gain: how much of the chest's own way it feels (side, up, ahead); limit: metres at its foremost place, neared softly; turn: how much of it is a turn about where it is held
 chest:Object.freeze({hertz:[2.38,2.80],damping:[.38,.36],gain:[.050,.112,.060],each:[.92,.90],aside:.60,limit:.0138,turn:.58,at:[.050,1.205,.115],reach:.088}),
 // the fold: metres it is drawn outwards and up where it lies flat; from which angle of the upper arm (0 hanging) to which; how fast; what the chest's own way does to it
 fold:Object.freeze({out:.0112,up:.0025,from:58*D,to:128*D,soon:11,rise:.45,sink:.30,least:-.0035}),
 blouse:Object.freeze({hertz:[2.6,2.55,3.0],damping:.32,gain:.25,weight:.33,drag:.055,near:.20,up:.0140,down:.0090,out:.0130,into:.0055,round:.0110,lift:.0075,taut:.0045}),
 // each pair: at the puff, in the middle of the upper arm. weight: how far its own weight draws it (of g); gain: how much of the arm's way it feels; arm: how thick the arm in it is; out: the farthest it hangs
 sleeve:Object.freeze({hertz:[2.6,2.9],along:[4.3,5.2],damping:[.32,.36],gain:[.34,.27],weight:[.86,.84],drag:.075,arm:[.0360,.0368],out:[.0265,.0215],even:[.10,.52],free:.0205,most:.0262,down:[.0070,.0030],back:[.0140,.0100],girth:.42}),
 flutter:Object.freeze({from:3.2,to:9,most:.0042}),
 collar:Object.freeze({hertz:6.2,damping:.24,gain:.55,limit:.0038,long:.030}),lace:Object.freeze({hertz:4.1,damping:.20,gain:.6,limit:.0045}),
 breath:Object.freeze({chest:[.0010,.0013],blouse:[.0006,.0009],fold:.10})});
// The shade that lies in the fold while it is closed: a soft band close under each side of the chest, its upper edge under the cloth that hangs over it, running out downwards. Drawn on a skin of its own over
// the shirt (two small pieces), so that it is gone when the fold is drawn flat. line, deep: the same line and depth as in cloth.py.
export const SHADE=Object.freeze({tone:[112,92,104],most:.30,rest:.86,wide:.116,over:.006,under:.026,size:[192,32],lift:.0006,
 line:x=>{const a=Math.abs(x);return .0185*smooth(.054,.116,a)+.0075*(1-smooth(.010,.050,a));},deep:x=>{const a=Math.abs(x);return smooth(.017,.044,a)*(1-smooth(.054,.090,a));},
 // s: metres over the line
 at(x,s){const low=.0118+.0022*Math.sin(x*90+(x>0?.4:2.2))+.0012*Math.sin(x*210+1.);return smooth(.0032,.0010,s)*Math.pow(smooth(low,low*.12,-s),1.25)*Math.pow(this.deep(x),.75);}});
const soft=(v,up,down)=>v>0?up*Math.tanh(v/up):-down*Math.tanh(-v/down);

const short=n=>n.replace(/^.*mixamorig:/,'');
// the mesh of the model that this joint holds
const heldBy=(meshes,name)=>meshes?.find(m=>m.skeleton&&m.getTotalVertices?.()>0&&m.metadata?.moonforestOutline!==true&&!/outline|silhouette/i.test(m.name)&&(()=>{const j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),k=m.skeleton.bones.findIndex(b=>short(b.name)===name);if(k<0||!j)return false;for(let i=0;i<j.length;i++)if(j[i]===k&&w[i]>.2)return true;return false;})())??null;
// The faces of the shirt round the fold, one piece a side, with the shade's own picture coordinates. meshes: the model's; at: the places of fold_L and fold_R in the bind pose
export function shadePieces(meshes,at,spec=SHADE){
 const src=heldBy(meshes,'fold_L');if(!src)return null;
 const P=src.getVerticesData('position'),N=src.getVerticesData('normal'),J=src.getVerticesData('matricesIndices'),W=src.getVerticesData('matricesWeights'),I=src.getIndices(),names=src.skeleton.bones.map(b=>short(b.name)),fold=names.map(n=>/^(fold_[LR]|bust_[LR]|cloth_bl\d)$/.test(n)),y0=(at[0].y-spec.line(at[0].x)+at[1].y-spec.line(at[1].x))/2,n=P.length/3,use=new Uint8Array(n);
 for(let i=0;i<n;i++){const x=P[i*3],s=P[i*3+1]-y0-spec.line(x);if(Math.abs(x)>spec.wide||s>spec.over+.006||s<-spec.under-.006||P[i*3+2]<at[0].z-.075)continue;let w=0;for(let k=0;k<4;k++)if(fold[J[i*4+k]])w+=W[i*4+k];if(w>.02)use[i]=1;}
 const [w,h]=spec.size,alpha=new Float32Array(w*h);for(let r=0;r<h;r++)for(let c=0;c<w;c++)alpha[r*w+c]=spec.at(((c+.5)/w*2-1)*spec.wide,spec.over-(r+.5)/h*(spec.over+spec.under));
 return {src,alpha,size:spec.size,sides:[1,-1].map(g=>{const map=new Map(),o={positions:[],normals:[],uvs:[],matricesIndices:[],matricesWeights:[],indices:[]};
  for(let t=0;t<I.length;t+=3){const T=[I[t],I[t+1],I[t+2]];if(!T.every(i=>use[i])||(P[T[0]*3]+P[T[1]*3]+P[T[2]*3])*g<=0)continue;{let x=0,q=0,m=0;for(const i of T){const X=P[i*3],s=P[i*3+1]-y0-spec.line(X);x+=X/3;q+=s/3;m=Math.max(m,spec.at(X,s));}if(Math.max(m,spec.at(x,q))<.012)continue;}for(const i of T){if(!map.has(i)){map.set(i,o.positions.length/3);const x=P[i*3],s=P[i*3+1]-y0-spec.line(x);for(let e=0;e<3;e++){o.positions.push(P[i*3+e]+N[i*3+e]*spec.lift);o.normals.push(N[i*3+e]);}o.uvs.push((x/spec.wide+1)/2,(spec.over-s)/(spec.over+spec.under));for(let k=0;k<4;k++){o.matricesIndices.push(J[i*4+k]);o.matricesWeights.push(W[i*4+k]);}}o.indices.push(map.get(i));}}return o;})};
}
export function createShirt({nodes,root,bones,meshes=null,draw=null,spec=SHIRT,level=1}){
 const find=n=>nodes.find(x=>x.name===n||x.name.endsWith(':'+n))??null,row=n=>bones.find(b=>b.name===n)??null;
 // ---- the bones that carry it: how each stands now against how it was bound (12 numbers: a place of the bind pose -> the world)
 const NAMES=['Hips','Spine','Spine1','Spine2','LeftArm','RightArm'],carry=NAMES.map(n=>{const b=row(n);if(!b)return null;const q=Quaternion.Inverse(b.restQ),p=b.restP.applyRotationQuaternion(q).scaleInPlace(-1),x=new Vector3(1,0,0).applyRotationQuaternion(q),y=new Vector3(0,1,0).applyRotationQuaternion(q),z=new Vector3(0,0,1).applyRotationQuaternion(q);
  // inv: bind place -> the bone's own frame; the same three ways turn a way of the bind pose into that frame
  return {node:b.node,inv:Float64Array.of(x.x,x.y,x.z,y.x,y.y,y.z,z.x,z.y,z.z,p.x,p.y,p.z),q,restP:b.restP};});
 if(carry.some(c=>!c))return none();
 const S=new Float64Array(NAMES.length*12),line=createJointLine(root,carry.map(c=>c.node)),HIPS=0,SPINE=1,SPINE1=2,CHEST=3,ARM=[4,5];
 function see(){line.freshen();for(let b=0;b<carry.length;b++){const m=carry[b].node.getWorldMatrix().m,i=carry[b].inv,o=b*12;for(let r=0;r<4;r++){const x=i[r*3],y=i[r*3+1],z=i[r*3+2];S[o+r*3]=x*m[0]+y*m[4]+z*m[8];S[o+r*3+1]=x*m[1]+y*m[5]+z*m[9];S[o+r*3+2]=x*m[2]+y*m[6]+z*m[10];}S[o+9]+=m[12];S[o+10]+=m[13];S[o+11]+=m[14];}}
 // ---- the weights: one row each. at: its place in the bind pose; bone: who carries it; y, v: where it is and goes, against that, in the bind pose's axes (her left, up, ahead); w: world place and way a picture ago
 const list=[],add=(name,bone,at,more={})=>{const node=find(name);if(!node)return null;node.rotationQuaternion=node.rotationQuaternion??node.rotation.toQuaternion();const r=row(name),o={i:list.length,name,node,bone,rest:node.position.clone(),turn:node.rotationQuaternion.clone(),at:at??r.restP.asArray(),...more};list.push(o);return o;};
 const C=spec.chest,arm=[row('LeftArm').restP,row('RightArm').restP],elbow=[row('LeftForeArm')?.restP,row('RightForeArm')?.restP];
 const bust=[0,1].map(i=>add('bust_'+'LR'[i],CHEST,[(i?-1:1)*C.at[0],C.at[1],C.at[2]])),fold=[0,1].map(i=>add('fold_'+'LR'[i],CHEST)),blouse=[...Array(8)].map((_,i)=>add('cloth_bl'+i,SPINE1)),sleeve=[0,1].flatMap(s=>[0,1,2,3,4,5,6,7].map(k=>add('cloth_puff'+'LR'[s]+(k||''),ARM[s],null,{side:s,k:k&3,mid:k>>2}))),collar=[0,1].map(i=>add('cloth_col'+'LR'[i],CHEST)),lace=[add('cloth_lace',CHEST)];
 const has={bust:bust.every(Boolean),fold:fold.every(Boolean),blouse:blouse.every(Boolean),sleeve:sleeve.every(Boolean)&&!!elbow[0]&&!!elbow[1],collar:collar.every(Boolean),lace:!!lace[0]};
 const n=list.length,Y=new Float64Array(n*3),V=new Float64Array(n*3),P=new Float64Array(n*3),W=new Float64Array(n*3),K=new Float64Array(n*3),J=new Float64Array(n*3),T=new Float64Array(n*3),own=new Float64Array(n*3),out=new Float64Array(n*3),AT=new Float64Array(n*3),speed=new Float64Array(n);list.forEach(o=>AT.set(o.at,o.i*3));
 // each sleeve: along the bone, and round it (up, ahead, down, behind, square to the bone)
 const ways=[0,1].map(s=>{if(!has.sleeve)return null;const a=elbow[s].subtract(arm[s]).normalize(),u=new Vector3(0,1,0);u.subtractInPlace(a.scale(Vector3.Dot(u,a))).normalize();const f=new Vector3(0,0,1),r=[u,f,u.scale(-1),f.scale(-1)],t=[f,u.scale(-1),f.scale(-1),u];return {a:Float64Array.from(a.asArray()),r:Float64Array.from(r.flatMap(v=>v.asArray())),t:Float64Array.from(t.flatMap(v=>v.asArray()))};});
 // the room between the arm and the cloth each joint holds: by the nearest tenth of that cloth, or by the joint's own place if the model is not at hand
 if(has.sleeve){const from=(o,x,y,z)=>{const a=ways[o.side].a,p=arm[o.side];x-=p.x;y-=p.y;z-=p.z;const l=x*a[0]+y*a[1]+z*a[2];return Math.hypot(x-l*a[0],y-l*a[1],z-l*a[2]);},src=heldBy(meshes,'cloth_puffL'),held=new Map();
  if(src){const p=src.getVerticesData('position'),j=src.getVerticesData('matricesIndices'),w=src.getVerticesData('matricesWeights'),of=src.skeleton.bones.map(b=>sleeve.find(o=>o.name===short(b.name)));for(let i=0;i<w.length;i++){const o=w[i]>.45?of[j[i]]:null;if(!o)continue;const v=i>>2;if(!held.has(o))held.set(o,[]);held.get(o).push(from(o,p[v*3],p[v*3+1],p[v*3+2]));}}
  for(const o of sleeve){const r=held.get(o)?.sort((a,b)=>a-b);o.room=Math.max(.0015,(r?.length>8?r[Math.floor(r.length*.1)]:from(o,...o.at))-spec.sleeve.arm[o.mid]);}}
 const ring=Float64Array.from([...Array(8)].flatMap((_,i)=>{const f=i*Math.PI/4;return [Math.sin(f),Math.cos(f)];}));
 // what of the bones carries the blouse where it lies: near the belt more of the hips
 const MIX=[.10,.32,.58];
 // how dark each side's fold is now: 1 closed and pressed, 0 drawn flat
 const dark=new Float64Array([SHADE.rest,SHADE.rest]),pieces=meshes&&has.fold?shadePieces(meshes,fold.map(o=>({x:o.at[0],y:o.at[1],z:o.at[2]}))):null,veil=pieces&&draw?draw(pieces,SHADE):null;
 let live=false,fresh=true,strength=level,phase=0,given=1;const open=new Float64Array(2),raise=new Float64Array(2),down=new Float64Array(3),q=new Quaternion(),r=new Quaternion(),X=new Vector3(1,0,0),U=new Vector3(0,1,0),Z=new Vector3(0,0,1);
 // ---- one swing over a stretch of time: y'' = -w²(y-t) - 2zw y'
 const swing=new Float64Array(4);
 function over(hertz,z,dt){const w=TAU*hertz,e=Math.exp(-z*w*dt),d=w*Math.sqrt(1-z*z),c=Math.cos(d*dt),s=Math.sin(d*dt)/d;swing[0]=e*(c+z*w*s);swing[1]=e*s;swing[2]=-e*w*w*s;swing[3]=e*(c-z*w*s);}
 function go(e,to){const y=Y[e]-to,v=V[e];Y[e]=to+swing[0]*y+swing[1]*v;V[e]=swing[2]*y+swing[3]*v;}
 // never farther than so much past its limit, or it would stay there
 function hold(e,a,b){if(Y[e]>a){Y[e]=a;if(V[e]>0)V[e]*=.3;}else if(Y[e]<-b){Y[e]=-b;if(V[e]<0)V[e]*=.3;}}
 // where a weight's place is in the world, and what blow its new way is to it, in its own axes (K); T: the pull of weight and wind there
 function place(o,x,y,z){const b=o.bone*12;P[o.i*3]=x*S[b]+y*S[b+3]+z*S[b+6]+S[b+9];P[o.i*3+1]=x*S[b+1]+y*S[b+4]+z*S[b+7]+S[b+10];P[o.i*3+2]=x*S[b+2]+y*S[b+5]+z*S[b+8]+S[b+11];}
 function feel(o,dt,drag){
  const i=o.i*3,b=o.bone*12,vx=(P[i]-o.x)/dt,vy=(P[i+1]-o.y)/dt,vz=(P[i+2]-o.z)/dt;o.x=P[i];o.y=P[i+1];o.z=P[i+2];if(fresh){W[i]=vx;W[i+1]=vy;W[i+2]=vz;}
  // the blow is given over a few hundredths of a second, and no more of it than cloth would take: so it is the same however many pictures there are
  let x=J[i]+vx-W[i],y=J[i+1]+vy-W[i+1],z=J[i+2]+vz-W[i+2];W[i]=vx;W[i+1]=vy;W[i+2]=vz;const l=Math.sqrt(x*x+y*y+z*z);if(l>spec.most){const k=spec.most/l;x*=k;y*=k;z*=k;}
  const g=given;J[i]=x*(1-g);J[i+1]=y*(1-g);J[i+2]=z*(1-g);x*=g;y*=g;z*=g;
  K[i]=-(x*S[b]+y*S[b+1]+z*S[b+2]);K[i+1]=-(x*S[b+3]+y*S[b+4]+z*S[b+5]);K[i+2]=-(x*S[b+6]+y*S[b+7]+z*S[b+8]);
  const u=Math.sqrt(vx*vx+vy*vy+vz*vz);speed[o.i]=u;if(drag){const k=-drag*Math.min(u,9);T[i]=k*(vx*S[b]+vy*S[b+1]+vz*S[b+2]);T[i+1]=k*(vx*S[b+3]+vy*S[b+4]+vz*S[b+5]);T[i+2]=k*(vx*S[b+6]+vy*S[b+7]+vz*S[b+8]);}
 }
 // an offset in the bind pose's axes onto the joint
 function put(o,x,y,z){const i=carry[o.bone].inv,p=o.rest;out[o.i*3]=x;out[o.i*3+1]=y;out[o.i*3+2]=z;o.node.position.copyFromFloats(p.x+x*i[0]+y*i[3]+z*i[6],p.y+x*i[1]+y*i[4]+z*i[7],p.z+x*i[2]+y*i[5]+z*i[8]);}
 function turn(o){carry[o.bone].q.multiplyToRef(q,r);o.node.rotationQuaternion.copyFrom(r);}
 function rested(){for(const o of list){o.node.position.copyFrom(o.rest);o.node.rotationQuaternion.copyFrom(o.turn);}out.fill(0);}
 function still(){Y.fill(0);V.fill(0);K.fill(0);J.fill(0);T.fill(0);open.fill(0);live=false;fresh=true;}
 const F=spec.flutter;
 function shake(o,by){const u=smooth(F.from,F.to,speed[o.i]);return u?F.most*u*Math.sin(phase*by+o.i*2.1):0;}
 function update(seconds,breath=0){
  if(!(seconds>0)||!n)return;see();
  // ---- where everything is carried
  if(has.bust)for(const o of bust)place(o,AT[o.i*3],AT[o.i*3+1],AT[o.i*3+2]);
  if(has.sleeve)for(const o of sleeve)place(o,AT[o.i*3],AT[o.i*3+1],AT[o.i*3+2]);
  if(has.collar)for(const o of collar)place(o,AT[o.i*3],AT[o.i*3+1]+.03,AT[o.i*3+2]);if(has.lace)place(lace[0],AT[lace[0].i*3],AT[lace[0].i*3+1],AT[lace[0].i*3+2]);
  if(has.blouse)for(const o of blouse){const i=o.i*3,x=AT[i],y=AT[i+1],z=AT[i+2];let a=0,b=0,c=0;for(let k=0;k<3;k++){const s=k*12,w=MIX[k];a+=w*(x*S[s]+y*S[s+3]+z*S[s+6]+S[s+9]);b+=w*(x*S[s+1]+y*S[s+4]+z*S[s+7]+S[s+10]);c+=w*(x*S[s+2]+y*S[s+5]+z*S[s+8]+S[s+11]);}P[i]=a;P[i+1]=b;P[i+2]=c;}
  const lead=(has.bust?bust[0]:blouse[0]??list[0]).i*3,dx=P[lead]-(list[lead/3].x??0),dy=P[lead+1]-(list[lead/3].y??0),dz=P[lead+2]-(list[lead/3].z??0);
  if(!live||seconds>spec.pause||dx*dx+dy*dy+dz*dz>spec.jump*spec.jump){still();for(const o of list){const i=o.i*3;o.x=P[i];o.y=P[i+1];o.z=P[i+2];}live=true;settle(breath);return;}
  given=1-Math.exp(-seconds/spec.blow);
  // ---- how far each arm is up, seen from the chest
  for(let s=0;s<2;s++){if(!has.sleeve)break;const a=ways[s].a,b=ARM[s]*12,x=a[0]*S[b]+a[1]*S[b+3]+a[2]*S[b+6],y=a[0]*S[b+1]+a[1]*S[b+4]+a[2]*S[b+7],z=a[0]*S[b+2]+a[1]*S[b+5]+a[2]*S[b+8],c=CHEST*12;raise[s]=Math.acos(clamp(-(x*S[c+3]+y*S[c+4]+z*S[c+5])/Math.sqrt(S[c+3]*S[c+3]+S[c+4]*S[c+4]+S[c+5]*S[c+5]),-1,1));}
  if(has.bust)chest(seconds,breath);if(has.fold)crease(seconds,breath);if(has.sleeve)sleeves(seconds);if(has.blouse)hem(seconds,breath);if(has.collar||has.lace)small(seconds);
  phase+=seconds*TAU*(3.2+.55*Math.min(9,has.sleeve?speed[sleeve[0].i]:0));if(phase>1e4)phase-=1e4;fresh=false;
 }
 // laid as it hangs at rest in the pose of this picture
 function settle(breath){for(const o of sleeve)if(o)hang(o,1e3);if(has.sleeve)lay();if(has.bust)for(const o of bust)put(o,0,0,0);if(has.fold)for(const o of fold)put(o,0,0,0);if(has.blouse)for(const o of blouse)put(o,0,0,0);for(const o of [...collar,...lace])if(o){o.node.position.copyFrom(o.rest);o.node.rotationQuaternion.copyFrom(o.turn);}}
 function chest(dt,breath){
  for(let k=0;k<2;k++){const o=bust[k],i=o.i*3,L=C.limit;feel(o,dt,0);K[i+1]+=(k?-1:1)*C.aside*K[i];over(C.hertz[k],C.damping[k],dt);for(let e=0;e<3;e++){V[i+e]+=K[i+e]*C.gain[e]*C.each[k];go(i+e,0);hold(i+e,L*1.5,L*1.5);}
   let x=Y[i]*strength,y=Y[i+1]*strength,z=Y[i+2]*strength;const l=Math.sqrt(x*x+y*y+z*z);if(l>1e-7){const f=L*Math.tanh(l/L)/l;x*=f;y*=f;z*=f;}o.sx=x;o.sy=y;
   const c=1-C.turn;put(o,x*c,y*c+spec.breath.chest[0]*breath,z+spec.breath.chest[1]*breath);
   Quaternion.RotationAxisToRef(X,-y*C.turn/C.reach,q);Quaternion.RotationAxisToRef(U,x*C.turn/C.reach,r);r.multiplyInPlace(q);q.copyFrom(r);turn(o);}
 }
 function crease(dt,breath){const f=spec.fold;for(let k=0;k<2;k++){const o=fold[k],want=smooth(f.from,f.to,raise[k]),y=bust[k]?.sy??0;open[k]+=(want-open[k])*(1-Math.exp(-dt*f.soon));const w=clamp(open[k]+spec.breath.fold*breath*.5,0,1),d=w*f.out+(y>0?y*f.rise*(1-w):Math.max(f.least,y*f.sink*(1-w)));o.w=w;put(o,(bust[k]?.sx??0)*.35,w*f.up+y*.42,d);
  dark[k]=clamp((1-w*1.25)*(SHADE.rest-y*(y>0?46:14)),0,1);}veil?.show(dark);}
 // ---- sleeves
 function hang(o,dt){const L=spec.sleeve,m=o.mid,i=o.i*3,b=o.bone*12,g=L.weight[m]*G,w=TAU*L.hertz[m],wa=TAU*L.along[m],a=ways[o.side].a;
  // which way is down, seen from the arm
  const x=-S[b+1],y=-S[b+4],z=-S[b+7],n=Math.sqrt(x*x+y*y+z*z),al=(x*a[0]+y*a[1]+z*a[2])/n,
   // (an arm that hangs, or nearly, has its sleeve even all round; from a hand's breadth out it hangs)
   p=smooth(L.even[0],L.even[1],Math.sqrt(Math.max(0,1-al*al))),gx=g*p*(x/n-al*a[0]),gy=g*p*(y/n-al*a[1]),gz=g*p*(z/n-al*a[2]),ta=T[i]*a[0]+T[i+1]*a[1]+T[i+2]*a[2],along=(ta+g*al)/(wa*wa)-ta/(w*w),tx=(T[i]+gx)/(w*w)+a[0]*along,ty=(T[i+1]+gy)/(w*w)+a[1]*along,tz=(T[i+2]+gz)/(w*w)+a[2]*along;
  if(dt>100){Y[i]=tx;Y[i+1]=ty;Y[i+2]=tz;V[i]=V[i+1]=V[i+2]=0;return;}go(i,tx);go(i+1,ty);go(i+2,tz);}
 // Which way a ring of the sleeve is drawn square to the bone (u), and how far (s): below it hangs so far, above it comes to lie on the arm after the little room there is, whatever side of the arm that is;
 // the two flanks go down half way and in, for as much cloth goes round the arm as before.
 function lay(){const L=spec.sleeve;for(let c=0;c<4;c++){const q=c>>1,m=c&1,w=ways[q],a=w.a,wr=w.r,first=q*8+m*4;
   for(let k=0;k<4;k++){const o=sleeve[first+k],i=o.i*3,e=k*3,x=Y[i],y=Y[i+1],z=Y[i+2],al=x*a[0]+y*a[1]+z*a[2];let ux=x-al*a[0],uy=y-al*a[1],uz=z-al*a[2];const far=Math.sqrt(ux*ux+uy*uy+uz*uz)+1e-9;ux/=far;uy/=far;uz/=far;
    // how much room there is on the side it is drawn away from
    let room=0;for(let n=0;n<4;n++){const d=-(ux*wr[n*3]+uy*wr[n*3+1]+uz*wr[n*3+2]);if(d>0)room+=d*d*sleeve[first+n].room;}
    const top=room*Math.tanh(far/room),low=L.out[m]*Math.tanh(far/L.out[m]),h=ux*wr[e]+uy*wr[e+1]+uz*wr[e+2],v=clamp(h/1.3+.5,0,1),d=top+(Math.max(low,top)-top)*v*v*(3-2*v),g=(1-h*h)*Math.max(0,low-top)*L.girth,aa=soft(al,L.down[m],L.back[m]),n1=shake(o,1)-g,n2=shake(o,.71)*.7;
    let X=ux*d+wr[e]*n1+w.t[e]*n2+a[0]*aa,Y_=uy*d+wr[e+1]*n1+w.t[e+1]*n2+a[1]*aa,Z_=uz*d+wr[e+2]*n1+w.t[e+2]*n2+a[2]*aa;
    // inwards never farther than there is room
    const into=-(X*wr[e]+Y_*wr[e+1]+Z_*wr[e+2]);if(into>0){const back=into-o.room*Math.tanh(into/o.room);X+=wr[e]*back;Y_+=wr[e+1]*back;Z_+=wr[e+2]*back;}
    const l=Math.sqrt(X*X+Y_*Y_+Z_*Z_),f=l>L.free?(L.free+(L.most-L.free)*Math.tanh((l-L.free)/(L.most-L.free)))/l:1;put(o,X*f,Y_*f,Z_*f);}}}
 function sleeves(dt){const L=spec.sleeve;for(let m=0;m<2;m++){over(L.hertz[m],L.damping[m],dt);for(const o of sleeve){if(o.mid!==m)continue;feel(o,dt,L.drag);const i=o.i*3;for(let e=0;e<3;e++)V[i+e]+=K[i+e]*L.gain[m];hang(o,dt);for(let e=0;e<3;e++)hold(i+e,.040,.040);}}lay();}
 // ---- the blouse
 function hem(dt,breath){
  const L=spec.blouse,b=SPINE1*12;for(const o of blouse)feel(o,dt,L.drag);
  // weight: only what is otherwise than when she stands
  down[0]=-S[b+1]*G*L.weight;down[1]=(1-S[b+4])*G*L.weight;down[2]=-S[b+7]*G*L.weight;
  for(let e=0;e<3;e++){over(L.hertz[e],L.damping,dt);const w=(TAU*L.hertz[e])**2;for(let k=0;k<8;k++){const i=blouse[k].i*3+e,p=blouse[(k+7)&7].i*3+e,m=blouse[(k+1)&7].i*3+e;V[i]+=K[i]*L.gain;const to=(T[i]+down[e])/w+L.near*((Y[p]+Y[m])*.5-Y[i]);go(i,to);hold(i,.024,.024);}}
  for(let k=0;k<8;k++){const o=blouse[k],i=o.i*3,s=ring[k*2],c=ring[k*2+1],x=Y[i],y=Y[i+1],z=Y[i+2],left=.5+.5*s,up=open[0]*left+open[1]*(1-left);
   const ra=soft(x*s+z*c,L.out,L.into)*(1-.5*up)-L.taut*up+spec.breath.blouse[1]*breath+shake(o,.9)*.6,ta=soft(x*c-z*s,L.round,L.round),ya=soft(y,L.up,L.down)*(1-.4*up)+L.lift*up+spec.breath.blouse[0]*breath+shake(o,1.13)*.5;
   // where the bones under it carry it, against the one its joint hangs from
   const X0=AT[i],Y0=AT[i+1],Z0=AT[i+2],gx=P[i]-(X0*S[b]+Y0*S[b+3]+Z0*S[b+6]+S[b+9]),gy=P[i+1]-(X0*S[b+1]+Y0*S[b+4]+Z0*S[b+7]+S[b+10]),gz=P[i+2]-(X0*S[b+2]+Y0*S[b+5]+Z0*S[b+8]+S[b+11]);
   own[i]=ta;own[i+1]=ya;own[i+2]=ra;put(o,ra*s+ta*c+gx*S[b]+gy*S[b+1]+gz*S[b+2],ya+gx*S[b+3]+gy*S[b+4]+gz*S[b+5],ra*c-ta*s+gx*S[b+6]+gy*S[b+7]+gz*S[b+8]);}
 }
 // ---- collar tips and lace
 function small(dt){if(has.collar)tremble(collar,spec.collar,dt);if(has.lace)tremble(lace,spec.lace,dt);}
 function tremble(part,L,dt){over(L.hertz,L.damping,dt);for(let k=0;k<part.length;k++){const o=part[k],i=o.i*3;feel(o,dt,.02);for(let e=0;e<3;e++){V[i+e]+=K[i+e]*L.gain;go(i+e,0);hold(i+e,L.limit*1.6,L.limit*1.6);}
   const x=soft(Y[i],L.limit,L.limit),z=soft(Y[i+2],L.limit,L.limit),y=soft(Y[i+1],L.limit,L.limit),long=L.long??.022,g=L.long?1:-1;Quaternion.RotationAxisToRef(X,g*z/long,q);Quaternion.RotationAxisToRef(Z,-g*x/long,r);r.multiplyInPlace(q);q.copyFrom(r);turn(o);if(!L.long)put(o,0,y*.5,0);}
 }
 function none(){return {present:false,sides:[],get level(){return 1;},set level(v){},reset(){},update(){},show(){},say(){return {};}};}
 // how far she has breathed in (about -1.2 to 1.2): what living-face.js has just turned the chest by; before, after: the chest joint's own turn
 const bx=new Vector3(1,0,0).applyRotationQuaternion(carry[SPINE1].q);
 function breathes(a,b){const x=-b.w*a.x+b.x*a.w-b.y*a.z+b.z*a.y,y=-b.w*a.y+b.x*a.z+b.y*a.w-b.z*a.x,z=-b.w*a.z-b.x*a.y+b.y*a.x+b.z*a.w,w=b.w*a.w+b.x*a.x+b.y*a.y+b.z*a.z;return clamp(-2*(x*bx.x+y*bx.y+z*bx.z)*(w<0?-1:1)/.011,-2.4,2.4);}
 return {present:n>0,has,breathes,veil,list,out,own,pieces,dark,get sides(){return bust;},
  // 0: the chest goes with the bones alone
  get level(){return strength;},set level(v){strength=clamp(+v||0,0,2);},
  reset(){still();rested();},update,
  // for the checks: the chest held at this place (up, side, ahead)
  show(up,side,ahead){for(const o of bust){if(!o)continue;const c=1-C.turn;put(o,side*c,up*c,ahead);Quaternion.RotationAxisToRef(X,-up*C.turn/C.reach,q);Quaternion.RotationAxisToRef(U,side*C.turn/C.reach,r);r.multiplyInPlace(q);q.copyFrom(r);turn(o);}},
  say(){return {blouse:has.blouse?blouse.map(o=>[own[o.i*3],own[o.i*3+1],own[o.i*3+2]].map(v=>+(v*1000).toFixed(2))):null,sleeve:has.sleeve?sleeve.map(o=>[out[o.i*3],out[o.i*3+1],out[o.i*3+2]].map(v=>+(v*1000).toFixed(2))):null,dark:Array.from(dark),open:Array.from(open),raise:Array.from(raise,v=>v/D),chest:bust.map(o=>o?[o.sx??0,o.sy??0]:null)};}};
}
