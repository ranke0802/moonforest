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
 // the chest: a weight a side in the teardrop's low, full part. upright: hertz up and down (below its place, above it: drawn taut it is stiffer than slack); across, front: hertz; damping: up and down (sinking,
 // rising: it comes up slower than it falls); each, later, own: her left, her right, never quite together (how much it feels, how much later, its own rhythm); gain: how much of the chest's own way it feels (across, up, ahead); sag: metres it goes with its weight when she
 // leans over; up, down, side, fore: how far at most, neared softly; at: where the weight is; turn, reach: how much of it is a turn about where it is held; long: how much longer it gets as it sinks
 chest:Object.freeze({upright:[3.05,2.70],across:2.55,front:3.3,damping:[.34,.44],aside:.40,ahead:.42,each:[1,1.10],later:[1,1.6],own:[1,1.03],gain:[.075,.140,.06],pace:[.80,2.4,4.2],sag:[.0045,.0042,.0030],up:.0078,down:.0092,side:.0060,fore:.0040,at:[.0600,1.188,.128],turn:.50,reach:.074,long:.035,cross:.07}),
 // an arm that lies against it presses it aside: thickness of upper arm and forearm with their cloth, of the full part; how far it gives at most; behind: so far behind its middle it is held by the ribs, and from
 // there the way is seen in which it gives; hertz: how fast it gives and comes back; holds: how much of its own swing an arm that lies on it takes;
 // hilt: the pommel's, when both hands are on it (nearer to each other than `both`), so far beyond the rear hand
 press:Object.freeze({arm:.046,fore:.043,round:.044,most:.017,behind:.045,hertz:5,holds:.45,hilt:.020,both:.25,beyond:.38}),
 // the fold: metres it is drawn outwards and up where it lies flat; from which angle of the upper arm (0 hanging) to which; how fast; what the chest's own way does to it
 fold:Object.freeze({out:.0112,up:.0025,from:58*D,to:128*D,soon:11,rise:.30,sink:.16,least:-.0035,goes:.74,sinks:.60}),
 blouse:Object.freeze({hertz:[2.6,2.55,3.0],damping:.36,gain:.18,weight:.26,drag:.045,near:.20,up:.0085,down:.0042,out:.0085,into:.0028,round:.0070,lift:.0045,taut:.0010}),
 // each pair: at the puff, in the middle of the upper arm. weight: how far its own weight draws it (of g); gain: how much of the arm's way it feels; arm: how thick the arm in it is; out: the farthest it hangs
 sleeve:Object.freeze({hertz:[2.6,2.9],along:[4.3,5.2],damping:[.32,.36],gain:[.34,.27],weight:[.86,.84],drag:.075,arm:[.0360,.0368],out:[.0265,.0215],even:[.10,.52],free:.0205,most:.0262,down:[.0070,.0030],back:[.0140,.0100],girth:.42}),
 // where a hanging sleeve lies on her flank: how far the sleeve reaches there from its bone; shares: how much of what is too much the soft flank gives, how much the sleeve's cloth (towards the arm); at most; seconds
 flank:Object.freeze({reach:.0530,gives:.50,cloth:.30,most:.0170,soon:.04}),
 flutter:Object.freeze({from:3.2,to:9,most:.0042}),
 collar:Object.freeze({hertz:6.2,damping:.24,gain:.55,limit:.0038,long:.030}),lace:Object.freeze({hertz:4.1,damping:.24,gain:.45,limit:.0040,lies:.30}),
 breath:Object.freeze({chest:[.0017,.0021],blouse:[.0006,.0009],fold:.10})});
// The shade that lies in the fold while it is closed: a soft band close under each side of the chest, its upper edge under the cloth that hangs over it, running out downwards. Drawn on a skin of its own over
// the shirt (two small pieces), so that it is gone when the fold is drawn flat. line, deep: the same line and depth as in cloth.py.
export const SHADE=Object.freeze({tone:[112,92,104],most:.30,rest:.86,wide:.116,over:.006,under:.026,size:[192,32],lift:.0006,
 line:x=>{const a=Math.abs(x);return .0240*smooth(.052,.118,a)+.0070*(1-smooth(.008,.046,a));},deep:x=>{const a=Math.abs(x);return smooth(.017,.044,a)*(1-smooth(.054,.090,a));},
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
 const NAMES=['Hips','Spine','Spine1','Spine2','LeftArm','RightArm','LeftForeArm','RightForeArm'],carry=NAMES.map(n=>{const b=row(n);if(!b)return null;const q=Quaternion.Inverse(b.restQ),p=b.restP.applyRotationQuaternion(q).scaleInPlace(-1),x=new Vector3(1,0,0).applyRotationQuaternion(q),y=new Vector3(0,1,0).applyRotationQuaternion(q),z=new Vector3(0,0,1).applyRotationQuaternion(q);
  // inv: bind place -> the bone's own frame; the same three ways turn a way of the bind pose into that frame
  return {node:b.node,inv:Float64Array.of(x.x,x.y,x.z,y.x,y.y,y.z,z.x,z.y,z.z,p.x,p.y,p.z),q,restP:b.restP};});
 if(carry.some(c=>!c))return none();
 const S=new Float64Array(NAMES.length*12),line=createJointLine(root,carry.map(c=>c.node)),HIPS=0,SPINE=1,SPINE1=2,CHEST=3,ARM=[4,5],FORE=[6,7];
 function see(){line.freshen();for(let b=0;b<carry.length;b++){const m=carry[b].node.getWorldMatrix().m,i=carry[b].inv,o=b*12;for(let r=0;r<4;r++){const x=i[r*3],y=i[r*3+1],z=i[r*3+2];S[o+r*3]=x*m[0]+y*m[4]+z*m[8];S[o+r*3+1]=x*m[1]+y*m[5]+z*m[9];S[o+r*3+2]=x*m[2]+y*m[6]+z*m[10];}S[o+9]+=m[12];S[o+10]+=m[13];S[o+11]+=m[14];}}
 // ---- the weights: one row each. at: its place in the bind pose; bone: who carries it; y, v: where it is and goes, against that, in the bind pose's axes (her left, up, ahead); w: world place and way a picture ago
 const list=[],add=(name,bone,at,more={})=>{const node=find(name);if(!node)return null;node.rotationQuaternion=node.rotationQuaternion??node.rotation.toQuaternion();const r=row(name),o={i:list.length,name,node,bone,rest:node.position.clone(),turn:node.rotationQuaternion.clone(),at:at??r.restP.asArray(),...more};list.push(o);return o;};
 const C=spec.chest,arm=[row('LeftArm').restP,row('RightArm').restP],elbow=[row('LeftForeArm')?.restP,row('RightForeArm')?.restP];
 const bust=[0,1].map(i=>add('bust_'+'LR'[i],CHEST,[(i?-1:1)*C.at[0],C.at[1],C.at[2]])),fold=[0,1].map(i=>add('fold_'+'LR'[i],CHEST)),blouse=[...Array(8)].map((_,i)=>add('cloth_bl'+i,SPINE1)),sleeve=[0,1].flatMap(s=>[0,1,2,3,4,5,6,7].map(k=>add('cloth_puff'+'LR'[s]+(k||''),ARM[s],null,{side:s,k:k&3,mid:k>>2}))),collar=[0,1].map(i=>add('cloth_col'+'LR'[i],CHEST)),lace=[add('cloth_lace',CHEST)],flank=[0,1].map(i=>add('cloth_side'+'LR'[i],CHEST));
 const has={bust:bust.every(Boolean),fold:fold.every(Boolean),blouse:blouse.every(Boolean),sleeve:sleeve.every(Boolean)&&!!elbow[0]&&!!elbow[1],collar:collar.every(Boolean),lace:!!lace[0],flank:flank.every(Boolean)};
 const n=list.length,PU=n*3,Y=new Float64Array(PU+6),V=new Float64Array(PU+6),P=new Float64Array(n*3),W=new Float64Array(n*3),K=new Float64Array(n*3),J=new Float64Array(n*3),T=new Float64Array(n*3),own=new Float64Array(n*3),out=new Float64Array(n*3),AT=new Float64Array(n*3),speed=new Float64Array(n);list.forEach(o=>AT.set(o.at,o.i*3));
 if(has.bust)for(const o of bust){const y=new Vector3(0,1,0).applyRotationQuaternion(Quaternion.Inverse(row(o.name).restQ)),v=[Math.abs(y.x),Math.abs(y.y),Math.abs(y.z)],m=Math.max(...v);o.tall=m>.985?v.indexOf(m):-1;}
 // each sleeve: along the bone, and round it (up, ahead, down, behind, square to the bone)
 const ways=[0,1].map(s=>{if(!has.sleeve)return null;const a=elbow[s].subtract(arm[s]).normalize(),u=new Vector3(0,1,0);u.subtractInPlace(a.scale(Vector3.Dot(u,a))).normalize();const f=new Vector3(0,0,1),r=[u,f,u.scale(-1),f.scale(-1)],t=[f,u.scale(-1),f.scale(-1),u];return {a:Float64Array.from(a.asArray()),r:Float64Array.from(r.flatMap(v=>v.asArray())),t:Float64Array.from(t.flatMap(v=>v.asArray()))};});
 // the room between the arm and the cloth each joint holds: by the nearest tenth of that cloth, or by the joint's own place if the model is not at hand
 if(has.sleeve){const from=(o,x,y,z)=>{const a=ways[o.side].a,p=arm[o.side];x-=p.x;y-=p.y;z-=p.z;const l=x*a[0]+y*a[1]+z*a[2];return Math.hypot(x-l*a[0],y-l*a[1],z-l*a[2]);},src=heldBy(meshes,'cloth_puffL'),held=new Map();
  if(src){const p=src.getVerticesData('position'),j=src.getVerticesData('matricesIndices'),w=src.getVerticesData('matricesWeights'),of=src.skeleton.bones.map(b=>sleeve.find(o=>o.name===short(b.name)));for(let i=0;i<w.length;i++){const o=w[i]>.45?of[j[i]]:null;if(!o)continue;const v=i>>2;if(!held.has(o))held.set(o,[]);held.get(o).push(from(o,p[v*3],p[v*3+1],p[v*3+2]));}}
  for(const o of sleeve){const r=held.get(o)?.sort((a,b)=>a-b);o.room=Math.max(.0015,(r?.length>8?r[Math.floor(r.length*.1)]:from(o,...o.at))-spec.sleeve.arm[o.mid]);}}
 const ring=Float64Array.from([...Array(8)].flatMap((_,i)=>{const f=i*Math.PI/4;return [Math.sin(f),Math.cos(f)];}));
 // what of the bones carries the blouse where it lies: near the belt more of the hips
 const MIX=blouse[0]&&blouse[0].at[1]>1.135?[0,.26,.64,.10]:[.10,.32,.58,0];
 // how dark each side's fold is now: 1 closed and pressed, 0 drawn flat
 const dark=new Float64Array([SHADE.rest,SHADE.rest]),pieces=meshes&&has.fold?shadePieces(meshes,fold.map(o=>({x:o.at[0],y:o.at[1],z:o.at[2]}))):null,veil=pieces&&draw?draw(pieces,SHADE):null;
 let live=false,fresh=true,strength=level,phase=0;let carried=0;const open=new Float64Array(2),raise=new Float64Array(2),down=new Float64Array(3),q=new Quaternion(),r=new Quaternion(),X=new Vector3(1,0,0),U=new Vector3(0,1,0),Z=new Vector3(0,0,1);
 // ---- time. Everything swings in steps of its own, always equally long, whatever the screen does; what is drawn lies evenly between the last two of them. The bones are led from picture to picture along the way
 // between, so the same comes out at 30 or 240 pictures a second and with uneven ones. A swing's numbers for that step are made once.
 const STEP=1/120,S0=new Float64Array(S.length),S1=new Float64Array(S.length),Y0=new Float64Array(PU+6),R=new Float64Array(PU+6),J2=new Float64Array(n*3);let acc=0;
 function swings(hertz,z){const w=TAU*hertz,e=Math.exp(-z*w*STEP),d=w*Math.sqrt(1-z*z),c=Math.cos(d*STEP),s=Math.sin(d*STEP)/d;return Float64Array.of(e*(c+z*w*s),e*s,-e*w*w*s,e*(c-z*w*s),w*w);}
 function go(e,to,c){const y=Y[e]-to,v=V[e];Y[e]=to+c[0]*y+c[1]*v;V[e]=c[2]*y+c[3]*v;}
 // never farther than so much past its limit, or it would stay there
 function hold(e,a,b){if(Y[e]>a){Y[e]=a;if(V[e]>0)V[e]*=.3;}else if(Y[e]<-b){Y[e]=-b;if(V[e]<0)V[e]*=.3;}}
 const GIVE=1-Math.exp(-STEP/(spec.blow*.62)),QUICK=1-Math.exp(-STEP*22);
 // where a weight's place is in the world, and what blow its new way is to it, in its own axes (K); T: the pull of weight and wind there
 function place(o,x,y,z){const b=o.bone*12;P[o.i*3]=x*S[b]+y*S[b+3]+z*S[b+6]+S[b+9];P[o.i*3+1]=x*S[b+1]+y*S[b+4]+z*S[b+7]+S[b+10];P[o.i*3+2]=x*S[b+2]+y*S[b+5]+z*S[b+8]+S[b+11];}
 const GIVES=C.later.map(k=>1-Math.exp(-STEP/(spec.blow*.62*k)));
 function feel(o,dt,drag,g=GIVE){
  const i=o.i*3,b=o.bone*12,vx=(P[i]-o.x)/dt,vy=(P[i+1]-o.y)/dt,vz=(P[i+2]-o.z)/dt;o.x=P[i];o.y=P[i+1];o.z=P[i+2];if(fresh){W[i]=vx;W[i+1]=vy;W[i+2]=vz;}
  // the blow is given over a few hundredths of a second, and no more of it than cloth would take: so it is the same however many pictures there are
  let x=J[i]+vx-W[i],y=J[i+1]+vy-W[i+1],z=J[i+2]+vz-W[i+2];W[i]=vx;W[i+1]=vy;W[i+2]=vz;const l=Math.sqrt(x*x+y*y+z*z);if(l>spec.most){const k=spec.most/l;x*=k;y*=k;z*=k;}
  J[i]=x*(1-g);J[i+1]=y*(1-g);J[i+2]=z*(1-g);x=J2[i]+x*g;y=J2[i+1]+y*g;z=J2[i+2]+z*g;J2[i]=x*(1-g);J2[i+1]=y*(1-g);J2[i+2]=z*(1-g);x*=g;y*=g;z*=g;
  K[i]=-(x*S[b]+y*S[b+1]+z*S[b+2]);K[i+1]=-(x*S[b+3]+y*S[b+4]+z*S[b+5]);K[i+2]=-(x*S[b+6]+y*S[b+7]+z*S[b+8]);
  const u=Math.sqrt(vx*vx+vy*vy+vz*vz);speed[o.i]+=(u-speed[o.i])*QUICK;if(drag){const k=-drag*Math.min(u,9);T[i]=k*(vx*S[b]+vy*S[b+1]+vz*S[b+2]);T[i+1]=k*(vx*S[b+3]+vy*S[b+4]+vz*S[b+5]);T[i+2]=k*(vx*S[b+6]+vy*S[b+7]+vz*S[b+8]);}
 }
 // an offset in the bind pose's axes onto the joint
 function put(o,x,y,z){const i=carry[o.bone].inv,p=o.rest;out[o.i*3]=x;out[o.i*3+1]=y;out[o.i*3+2]=z;o.node.position.copyFromFloats(p.x+x*i[0]+y*i[3]+z*i[6],p.y+x*i[1]+y*i[4]+z*i[7],p.z+x*i[2]+y*i[5]+z*i[8]);}
 function turn(o){carry[o.bone].q.multiplyToRef(q,r);o.node.rotationQuaternion.copyFrom(r);}
 function rested(){for(const o of bust)o?.node.scaling.setAll(1);for(const o of list){o.node.position.copyFrom(o.rest);o.node.rotationQuaternion.copyFrom(o.turn);}out.fill(0);}
 function still(){Y.fill(0);V.fill(0);K.fill(0);J.fill(0);J2.fill(0);T.fill(0);Y0.fill(0);R.fill(0);speed.fill(0);lies.fill(0);deep.fill(0);acc=0;carried=0;open.fill(0);live=false;fresh=true;}
 const F=spec.flutter;
 function shake(o,by){const u=smooth(F.from,F.to,speed[o.i]);return u?F.most*u*Math.sin(phase*by+o.i*2.1):0;}
 function places(){
  if(has.bust)for(let k=0;k<2;k++){const o=bust[k],i=o.i*3;place(o,AT[i],AT[i+1],AT[i+2]);}
  if(has.sleeve)for(let k=0;k<16;k++){const o=sleeve[k],i=o.i*3;place(o,AT[i],AT[i+1],AT[i+2]);}
  if(has.collar)for(let k=0;k<2;k++){const o=collar[k],i=o.i*3;place(o,AT[i],AT[i+1]+.03,AT[i+2]);}if(has.lace){const o=lace[0],i=o.i*3;place(o,AT[i],AT[i+1],AT[i+2]);}
  if(has.blouse)for(let u=0;u<8;u++){const o=blouse[u],i=o.i*3,x=AT[i],y=AT[i+1],z=AT[i+2];let a=0,b=0,c=0;for(let k=0;k<4;k++){const s=k*12,w=MIX[k];a+=w*(x*S[s]+y*S[s+3]+z*S[s+6]+S[s+9]);b+=w*(x*S[s+1]+y*S[s+4]+z*S[s+7]+S[s+10]);c+=w*(x*S[s+2]+y*S[s+5]+z*S[s+8]+S[s+11]);}P[i]=a;P[i+1]=b;P[i+2]=c;}
 }
 // one inner step, with the bones where they are in S
 function tick(){Y0.set(Y);places();if(has.bust){swing();presses();}if(has.sleeve)sleeves();if(has.blouse)hem();if(has.collar)tremble(collar,COLLAR,spec.collar);if(has.lace)tremble(lace,LACE,spec.lace);fresh=false;}
 const lead0=new Float64Array(3),lead=has.bust?bust[0]:blouse[0]??list[0];
 // seconds: since the last picture; breath: breathes(); held 0..1: how far the body itself holds the chest (1 in a roll, less as she strikes with every muscle)
 function update(seconds,breath=0,held=0){
  if(!(seconds>0)||!n)return;see();S1.set(S);places();
  const l=lead.i*3,dx=P[l]-lead0[0],dy=P[l+1]-lead0[1],dz=P[l+2]-lead0[2];lead0[0]=P[l];lead0[1]=P[l+1];lead0[2]=P[l+2];
  // ---- how far each arm is up, seen from the chest
  for(let s=0;s<2;s++){if(!has.sleeve)break;const a=ways[s].a,b=ARM[s]*12,x=a[0]*S[b]+a[1]*S[b+3]+a[2]*S[b+6],y=a[0]*S[b+1]+a[1]*S[b+4]+a[2]*S[b+7],z=a[0]*S[b+2]+a[1]*S[b+5]+a[2]*S[b+8],c=CHEST*12;raise[s]=Math.acos(clamp(-(x*S[c+3]+y*S[c+4]+z*S[c+5])/Math.sqrt(S[c+3]*S[c+3]+S[c+4]*S[c+4]+S[c+5]*S[c+5]),-1,1));}
  if(!live||seconds>spec.pause||dx*dx+dy*dy+dz*dz>spec.jump*spec.jump){still();for(let k=0;k<n;k++){const o=list[k],i=k*3;o.x=P[i];o.y=P[i+1];o.z=P[i+2];}S0.set(S1);live=true;settle(breath);return;}
  acc+=seconds;const k=Math.floor(acc/STEP+1e-7),m=S.length;for(let j=1;j<=k;j++){const f=clamp(1-(acc-j*STEP)/seconds,0,1);for(let i=0;i<m;i++)S[i]=S0[i]+(S1[i]-S0[i])*f;tick();}
  acc=Math.max(0,acc-k*STEP);S.set(S1);S0.set(S1);if(k&&has.blouse)places();const w=Math.min(1,acc/STEP);for(let i=0;i<Y.length;i++)R[i]=Y0[i]+(Y[i]-Y0[i])*w;
  for(let s=0;s<2;s++){const want=has.fold?smooth(spec.fold.from,spec.fold.to,raise[s]):0;open[s]+=(want-open[s])*(1-Math.exp(-seconds*spec.fold.soon));}
  phase+=seconds*TAU*(3.2+.55*Math.min(9,has.sleeve?speed[sleeve[0].i]:0));if(phase>1e4)phase-=1e4;
  if(has.flank&&has.sleeve)flanks(seconds);if(has.bust)chest(seconds,breath,held);if(has.fold)crease(breath);if(has.sleeve)lay();if(has.blouse)blouses(breath);if(has.collar)trembles(collar,spec.collar);if(has.lace)trembles(lace,spec.lace);
 }
 // laid as it hangs at rest in the pose of this picture
 function settle(breath){if(has.sleeve){for(const o of sleeve)hang(o,true);R.set(Y);Y0.set(Y);lay();}if(has.bust)for(const o of bust){o.sx=o.sy=0;put(o,0,0,0);}if(has.fold)for(const o of fold)put(o,0,0,0);if(has.blouse)for(const o of blouse)put(o,0,0,0);for(const o of [...collar,...lace])if(o){o.node.position.copyFrom(o.rest);o.node.rotationQuaternion.copyFrom(o.turn);}}
 // ---- the chest. UPR[side][below its place][rising]
 const UPR=C.own.map(k=>[[swings(C.upright[1]*k,C.damping[0]),swings(C.upright[1]*k,C.damping[1])],[swings(C.upright[0]*k,C.damping[0]),swings(C.upright[0]*k,C.damping[1])]]),ACR=C.own.map(k=>swings(C.across*k,C.aside)),FRO=swings(C.front,C.ahead);
 function swing(){const b=CHEST*12,u=1/Math.sqrt(S[b+3]*S[b+3]+S[b+4]*S[b+4]+S[b+5]*S[b+5]),gx=-S[b+1]*u,gy=1-S[b+4]*u,gz=-S[b+7]*u;
  for(let k=0;k<2;k++){const o=bust[k],i=o.i*3,e=C.each[k];feel(o,STEP,0,GIVES[k]);const ky=K[i+1]*C.gain[1]*e*(C.pace[0]+(1-C.pace[0])*smooth(C.pace[1],C.pace[2],speed[i/3]));
   V[i]+=K[i]*C.gain[0]*e+(k?-1:1)*C.cross*ky;V[i+1]+=ky;V[i+2]+=K[i+2]*C.gain[2];
   go(i,gx*C.sag[0],ACR[k]);const t=gy*C.sag[1];go(i+1,t,UPR[k][Y[i+1]<t?1:0][V[i+1]>0?1:0]);go(i+2,gz*C.sag[2],FRO);
   hold(i,C.side*2.2,C.side*2.2);hold(i+1,C.up*2.2,C.down*2.2);hold(i+2,C.fore*2,C.fore*2);}}
 const seg=new Float64Array(9),wrist=[row('LeftHand')?.restP,row('RightHand')?.restP],EL=[elbow[0]?.asArray(),elbow[1]?.asArray()],AR=[arm[0].asArray(),arm[1].asArray()],WR=[wrist[0]?.asArray(),wrist[1]?.asArray()];
 function inChest(b,p,o){const c=CHEST*12,x=p[0]*S[b]+p[1]*S[b+3]+p[2]*S[b+6]+S[b+9]-S[c+9],y=p[0]*S[b+1]+p[1]*S[b+4]+p[2]*S[b+7]+S[b+10]-S[c+10],z=p[0]*S[b+2]+p[1]*S[b+5]+p[2]*S[b+8]+S[b+11]-S[c+11],k=1/(S[c]*S[c]+S[c+1]*S[c+1]+S[c+2]*S[c+2]);seg[o]=(x*S[c]+y*S[c+1]+z*S[c+2])*k;seg[o+1]=(x*S[c+3]+y*S[c+4]+z*S[c+5])*k;seg[o+2]=(x*S[c+6]+y*S[c+7]+z*S[c+8])*k;}
 // How an arm that lies against it presses it (in the chest's axes): as deep as upper arm or forearm lies in it, the deeper one more (the elbow belongs to both and counts once). Which way it gives is seen from the
 // ribs behind it: what crosses it from ahead lays it flat, what comes from the side draws it over, and as an arm goes across its middle the way turns gently, it does not leap to the other side. It gives and comes
 // back as a damped thing does, in the inner steps, so an arm that flies past does not make it start.
 const PRESS=swings(spec.press.hertz,.86),lean=new Float64Array(4);
 function leans(px,py,pz,thick,cx,cy,cz){const F=spec.press;let x=cx-px,y=cy-py,z=cz-pz;const need=thick+F.round-Math.sqrt(x*x+y*y+z*z);if(!(need>0))return;z-=F.behind;const f=need*need*F.most*Math.tanh(need/F.most)/(Math.sqrt(x*x+y*y+z*z)+1e-6);lean[0]+=x*f;lean[1]+=y*f;lean[2]+=z*f;lean[3]+=need*need;}
 function presses(){const F=spec.press,both=EL[0]&&WR[0];for(let k=0;k<2;k++){const cx=C.at[0]*(k?-1:1),cy=C.at[1],cz=C.at[2]-.012;let X=0,Y_=0,Z=0;
   if(both){for(let s=0;s<2;s++){inChest(ARM[s]*12,AR[s],0);inChest(ARM[s]*12,EL[s],3);inChest(FORE[s]*12,WR[s],6);lean.fill(0);
     for(let u=0;u<2;u++){const a=u*3,ex=seg[a+3]-seg[a],ey=seg[a+4]-seg[a+1],ez=seg[a+5]-seg[a+2],t=clamp(((cx-seg[a])*ex+(cy-seg[a+1])*ey+(cz-seg[a+2])*ez)/(ex*ex+ey*ey+ez*ez),u?0:.30,1);leans(seg[a]+ex*t,seg[a+1]+ey*t,seg[a+2]+ez*t,u?F.fore:F.arm,cx,cy,cz);}
     if(lean[3]>0){X+=lean[0]/lean[3];Y_+=lean[1]/lean[3];Z+=lean[2]/lean[3];}}
    // the pommel, beyond the rear hand, while both hands are on the hilt
    inChest(FORE[0]*12,WR[0],0);inChest(FORE[1]*12,WR[1],3);const hx=seg[0]-seg[3],hy=seg[1]-seg[4],hz=seg[2]-seg[5],h=Math.sqrt(hx*hx+hy*hy+hz*hz),on=1-smooth(F.both*.8,F.both,h);
    if(on>0){const t=clamp(((cx-seg[0])*hx+(cy-seg[1])*hy+(cz-seg[2])*hz)/(h*h),-1,F.beyond);lean.fill(0);leans(seg[0]+hx*t,seg[1]+hy*t,seg[2]+hz*t,F.hilt,cx,cy,cz);if(lean[3]>0){X+=on*lean[0]/lean[3];Y_+=on*lean[1]/lean[3];Z+=on*lean[2]/lean[3];}}}
   const l=Math.sqrt(X*X+Y_*Y_+Z*Z),f=l>F.most?F.most/l:1,i=PU+k*3;go(i,X*f,PRESS);go(i+1,Y_*f,PRESS);go(i+2,Z*f,PRESS);}}
 // a sleeve on her flank: how deep the flank's place lies in it, and which way out; flank and cloth share it. lies: for each arm the way (in the arm's own axes) and the metres the cloth on that side goes to the arm
 const lies=new Float64Array(8),deep=new Float64Array(2);
 // a dozen corners of each flank, spread over it: x, y, z and how firmly the joint holds them (or the joint's own place, if the model is not at hand)
 const spots=[0,1].map(k=>{if(!has.flank)return null;const o=flank[k],src=heldBy(meshes,o.name),L=[];if(src){const p=src.getVerticesData('position'),j=src.getVerticesData('matricesIndices'),w=src.getVerticesData('matricesWeights'),b=src.skeleton.bones.findIndex(q=>short(q.name)===o.name),at=new Map();for(let i=0;i<w.length;i++)if(j[i]===b&&w[i]>.45){const v=(i>>2)*3,key=Math.floor(p[v+1]/.018)+'/'+Math.floor(p[v+2]/.020),had=at.get(key);if(!had||w[i]>had[3])at.set(key,[p[v],p[v+1],p[v+2],w[i]]);}L.push(...[...at.values()].sort((a,b)=>b[3]-a[3]).slice(0,14));}if(!L.length)L.push([...o.at,1]);return Float64Array.from(L.flat());});
 function flanks(dt){const F=spec.flank,g=1-Math.exp(-dt/F.soon),c=CHEST*12;for(let k=0;k<2;k++){const b=ARM[k]*12,a=ways[k].a,p=AR[k],Q=spots[k],n=1/(S[b]*S[b]+S[b+1]*S[b+1]+S[b+2]*S[b+2]);let U_=0,V_=0,W_=0,sum=0,sq=0;
   for(let e=0;e<Q.length;e+=4){const x=Q[e],y=Q[e+1],z=Q[e+2],wx=x*S[c]+y*S[c+3]+z*S[c+6]+S[c+9]-S[b+9],wy=x*S[c+1]+y*S[c+4]+z*S[c+7]+S[c+10]-S[b+10],wz=x*S[c+2]+y*S[c+5]+z*S[c+8]+S[c+11]-S[b+11];
    let u=(wx*S[b]+wy*S[b+1]+wz*S[b+2])*n-p[0],v=(wx*S[b+3]+wy*S[b+4]+wz*S[b+5])*n-p[1],w=(wx*S[b+6]+wy*S[b+7]+wz*S[b+8])*n-p[2];const l=u*a[0]+v*a[1]+w*a[2];u-=l*a[0];v-=l*a[1];w-=l*a[2];const d=Math.sqrt(u*u+v*v+w*w)+1e-6,h=Math.max(0,F.reach-d)*smooth(.02,.06,l)/Q[e+3];if(h>0){U_+=u/d*h;V_+=v/d*h;W_+=w/d*h;sum+=h;sq+=h*h;}}
   // (the deepest count most)
   const want=sum>0?Math.min(.05,sq/sum*1.12):0;deep[k]+=(want-deep[k])*g;const o=k*4,q_=Math.sqrt(U_*U_+V_*V_+W_*W_);if(q_>1e-7){const r_=lies[o+3]>0?g:1;lies[o]+=(U_/q_-lies[o])*r_;lies[o+1]+=(V_/q_-lies[o+1])*r_;lies[o+2]+=(W_/q_-lies[o+2])*r_;}
   const u=lies[o],v=lies[o+1],w=lies[o+2],e=F.most*Math.tanh(deep[k]*F.gives/F.most),h=1/Math.sqrt((S[c]*S[c]+S[c+1]*S[c+1]+S[c+2]*S[c+2])*(S[b]*S[b]+S[b+1]*S[b+1]+S[b+2]*S[b+2]));
   // the way out, from the arm's axes into the chest's
   const X_=u*S[b]+v*S[b+3]+w*S[b+6],Y_=u*S[b+1]+v*S[b+4]+w*S[b+7],Z_=u*S[b+2]+v*S[b+5]+w*S[b+8];put(flank[k],(X_*S[c]+Y_*S[c+1]+Z_*S[c+2])*h*e,(X_*S[c+3]+Y_*S[c+4]+Z_*S[c+5])*h*e,(X_*S[c+6]+Y_*S[c+7]+Z_*S[c+8])*h*e);lies[o+3]=Math.min(F.most,deep[k]*F.cloth);}}
 function chest(dt,breath,held){carried+=(clamp(held,0,1)-carried)*(1-Math.exp(-dt*9));const calm=1-.58*carried;
  for(let k=0;k<2;k++){const o=bust[k],i=o.i*3,up=open[k],p=PU+k*3,near=calm*(1-spec.press.holds*smooth(0,1,Math.sqrt(R[p]*R[p]+R[p+1]*R[p+1]+R[p+2]*R[p+2])/spec.press.most)),x=soft(soft(R[i]*strength,C.side,C.side)*near+R[p],C.side*1.12,C.side*1.12),y=soft(R[i+1]*strength,C.up,C.down)*near*(1-.35*up)+R[p+1]*.8+up*.0085,z=soft(R[i+2]*strength,C.fore,C.fore)*near+R[p+2]-up*.0030;o.sx=x;o.sy=y;
   const c=1-C.turn;put(o,x*c,y*c+spec.breath.chest[0]*breath,z+spec.breath.chest[1]*breath);
   Quaternion.RotationAxisToRef(X,-y*C.turn/C.reach,q);Quaternion.RotationAxisToRef(U,x*C.turn/C.reach,r);r.multiplyInPlace(q);q.copyFrom(r);turn(o);
   const s=1-C.long*clamp(y/.02,-1.2,1),w=1/Math.sqrt(s);if(o.tall===0)o.node.scaling.copyFromFloats(s,w,w);else if(o.tall===1)o.node.scaling.copyFromFloats(w,s,w);else if(o.tall===2)o.node.scaling.copyFromFloats(w,w,s);}
 }
 // the lip of the fold goes with it, the cloth on the ribs stays: so it opens as the chest rises (a jump, lifted arms) and closes as it sinks
 function crease(breath){const f=spec.fold;for(let k=0;k<2;k++){const o=fold[k],y=bust[k]?.sy??0,w=clamp(open[k]+spec.breath.fold*breath*.5,0,1),d=w*f.out*.6+(y>0?y*f.rise*(1-w):Math.max(f.least,y*f.sink*(1-w)));o.w=w;put(o,(bust[k]?.sx??0)*.45,w*f.up+y*(y>0?f.goes:f.sinks),d);
  dark[k]=clamp((1-w*1.1)*(SHADE.rest-y*(y>0?34:10)),0,1);}veil?.show(dark);}
 // ---- sleeves
 const SLV=[0,1].map(m=>swings(spec.sleeve.hertz[m],spec.sleeve.damping[m]));
 function hang(o,atOnce=false){const L=spec.sleeve,m=o.mid,i=o.i*3,b=o.bone*12,g=L.weight[m]*G,w=TAU*L.hertz[m],wa=TAU*L.along[m],a=ways[o.side].a;
  // which way is down, seen from the arm
  const x=-S[b+1],y=-S[b+4],z=-S[b+7],n=Math.sqrt(x*x+y*y+z*z),al=(x*a[0]+y*a[1]+z*a[2])/n,
   // (an arm that hangs, or nearly, has its sleeve even all round; from a hand's breadth out it hangs)
   p=smooth(L.even[0],L.even[1],Math.sqrt(Math.max(0,1-al*al))),gx=g*p*(x/n-al*a[0]),gy=g*p*(y/n-al*a[1]),gz=g*p*(z/n-al*a[2]),ta=T[i]*a[0]+T[i+1]*a[1]+T[i+2]*a[2],along=(ta+g*al)/(wa*wa)-ta/(w*w),tx=(T[i]+gx)/(w*w)+a[0]*along,ty=(T[i+1]+gy)/(w*w)+a[1]*along,tz=(T[i+2]+gz)/(w*w)+a[2]*along;
  if(atOnce){Y[i]=tx;Y[i+1]=ty;Y[i+2]=tz;V[i]=V[i+1]=V[i+2]=0;return;}go(i,tx,SLV[m]);go(i+1,ty,SLV[m]);go(i+2,tz,SLV[m]);}
 // Which way a ring of the sleeve is drawn square to the bone (u), and how far (s): below it hangs so far, above it comes to lie on the arm after the little room there is, whatever side of the arm that is;
 // the two flanks go down half way and in, for as much cloth goes round the arm as before.
 function lay(){const L=spec.sleeve;for(let c=0;c<4;c++){const q=c>>1,m=c&1,w=ways[q],a=w.a,wr=w.r,first=q*8+m*4;
   for(let k=0;k<4;k++){const o=sleeve[first+k],i=o.i*3,e=k*3,x=R[i],y=R[i+1],z=R[i+2],al=x*a[0]+y*a[1]+z*a[2];let ux=x-al*a[0],uy=y-al*a[1],uz=z-al*a[2];const far=Math.sqrt(ux*ux+uy*uy+uz*uz)+1e-9;ux/=far;uy/=far;uz/=far;
    // how much room there is on the side it is drawn away from
    let room=0;for(let n=0;n<4;n++){const d=-(ux*wr[n*3]+uy*wr[n*3+1]+uz*wr[n*3+2]);if(d>0)room+=d*d*sleeve[first+n].room;}
    const top=room*Math.tanh(far/room),low=L.out[m]*Math.tanh(far/L.out[m]),h=ux*wr[e]+uy*wr[e+1]+uz*wr[e+2],v=clamp(h/1.3+.5,0,1),d=top+(Math.max(low,top)-top)*v*v*(3-2*v),g=(1-h*h)*Math.max(0,low-top)*L.girth,aa=soft(al,L.down[m],L.back[m]),n1=shake(o,1)-g,n2=shake(o,.71)*.7;
    let X=ux*d+wr[e]*n1+w.t[e]*n2+a[0]*aa,Y_=uy*d+wr[e+1]*n1+w.t[e+1]*n2+a[1]*aa,Z_=uz*d+wr[e+2]*n1+w.t[e+2]*n2+a[2]*aa;
    // inwards never farther than there is room
    const into=-(X*wr[e]+Y_*wr[e+1]+Z_*wr[e+2]);if(into>0){const back=into-o.room*Math.tanh(into/o.room);X+=wr[e]*back;Y_+=wr[e+1]*back;Z_+=wr[e+2]*back;}
    // on her flank it is pressed to the arm
    if(has.flank){const q_=q*4,on=wr[e]*lies[q_]+wr[e+1]*lies[q_+1]+wr[e+2]*lies[q_+2];if(on>0){const h_=-on*lies[q_+3]*(m?1:.55);X+=lies[q_]*h_;Y_+=lies[q_+1]*h_;Z_+=lies[q_+2]*h_;}}
    const l=Math.sqrt(X*X+Y_*Y_+Z_*Z_),f=l>L.free?(L.free+(L.most-L.free)*Math.tanh((l-L.free)/(L.most-L.free)))/l:1;put(o,X*f,Y_*f,Z_*f);}}}
 function sleeves(){const L=spec.sleeve;for(let k=0;k<16;k++){const o=sleeve[k],i=o.i*3,m=o.mid;feel(o,STEP,L.drag);for(let e=0;e<3;e++)V[i+e]+=K[i+e]*L.gain[m];hang(o);for(let e=0;e<3;e++)hold(i+e,.040,.040);}}
 // ---- the blouse
 const BLO=spec.blouse.hertz.map(h=>swings(h,spec.blouse.damping));
 function hem(){
  const L=spec.blouse,b=SPINE1*12;for(let k=0;k<8;k++)feel(blouse[k],STEP,L.drag);
  // weight: only what is otherwise than when she stands
  down[0]=-S[b+1]*G*L.weight;down[1]=(1-S[b+4])*G*L.weight;down[2]=-S[b+7]*G*L.weight;
  for(let e=0;e<3;e++){const c=BLO[e];for(let k=0;k<8;k++){const i=blouse[k].i*3+e,p=blouse[(k+7)&7].i*3+e,m=blouse[(k+1)&7].i*3+e;V[i]+=K[i]*L.gain;const to=(T[i]+down[e])/c[4]+L.near*((Y[p]+Y[m])*.5-Y[i]);go(i,to,c);hold(i,.024,.024);}}
 }
 function blouses(breath){const L=spec.blouse,b=SPINE1*12;
  for(let k=0;k<8;k++){const o=blouse[k],i=o.i*3,s=ring[k*2],c=ring[k*2+1],x=R[i],y=R[i+1],z=R[i+2],left=.5+.5*s,up=open[0]*left+open[1]*(1-left);
   const ra=soft(x*s+z*c,L.out,L.into)*(1-.5*up)-L.taut*up+spec.breath.blouse[1]*breath+shake(o,.9)*.6,ta=soft(x*c-z*s,L.round,L.round),ya=soft(y,L.up,L.down)*(1-.4*up)+L.lift*up+spec.breath.blouse[0]*breath+shake(o,1.13)*.5;
   // where the bones under it carry it, against the one its joint hangs from
   const X0=AT[i],Y0=AT[i+1],Z0=AT[i+2],gx=P[i]-(X0*S[b]+Y0*S[b+3]+Z0*S[b+6]+S[b+9]),gy=P[i+1]-(X0*S[b+1]+Y0*S[b+4]+Z0*S[b+7]+S[b+10]),gz=P[i+2]-(X0*S[b+2]+Y0*S[b+5]+Z0*S[b+8]+S[b+11]);
   own[i]=ta;own[i+1]=ya;own[i+2]=ra;put(o,ra*s+ta*c+gx*S[b]+gy*S[b+1]+gz*S[b+2],ya+gx*S[b+3]+gy*S[b+4]+gz*S[b+5],ra*c-ta*s+gx*S[b+6]+gy*S[b+7]+gz*S[b+8]);}
 }
 // ---- collar tips and lace
 const COLLAR=swings(spec.collar.hertz,spec.collar.damping),LACE=swings(spec.lace.hertz,spec.lace.damping);
 function tremble(part,c,L){for(let k=0;k<part.length;k++){const o=part[k],i=o.i*3;feel(o,STEP,.02);for(let e=0;e<3;e++){V[i+e]+=K[i+e]*L.gain;go(i+e,0,c);hold(i+e,L.limit*1.6,L.limit*1.6);}}}
 // the lacing lies on the shirt over the valley: it goes with both sides as the shirt there does
 function trembles(part,L){const lying=part===lace&&has.bust?spec.lace.lies:0,bx=lying?(bust[0].sx+bust[1].sx)*.5*lying:0,by=lying?(bust[0].sy+bust[1].sy)*.5*lying:0;for(let k=0;k<part.length;k++){const o=part[k],i=o.i*3;
   const x=soft(R[i],L.limit,L.limit),z=soft(R[i+2],L.limit,L.limit),y=soft(R[i+1],L.limit,L.limit),long=L.long??.022,g=L.long?1:-1;Quaternion.RotationAxisToRef(X,g*z/long,q);Quaternion.RotationAxisToRef(Z,-g*x/long,r);r.multiplyInPlace(q);q.copyFrom(r);turn(o);if(!L.long)put(o,bx,y*.5+by,0);}}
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
  say(){return {blouse:has.blouse?blouse.map(o=>[own[o.i*3],own[o.i*3+1],own[o.i*3+2]].map(v=>+(v*1000).toFixed(2))):null,sleeve:has.sleeve?sleeve.map(o=>[out[o.i*3],out[o.i*3+1],out[o.i*3+2]].map(v=>+(v*1000).toFixed(2))):null,dark:Array.from(dark),open:Array.from(open),raise:Array.from(raise,v=>v/D),chest:bust.map(o=>o?[o.sx??0,o.sy??0]:null),push:Array.from(R.subarray(PU),v=>+(v*1000).toFixed(2)),flank:has.flank?[...Array.from(deep,v=>+(v*1000).toFixed(1)),...flank.flatMap(o=>[0,1,2].map(e=>+(out[o.i*3+e]*1000).toFixed(1)))]:null};}};
}
