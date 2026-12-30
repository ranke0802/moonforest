// Chins of the men (user 2026-12-26: "남자캐릭터 턱이 너무 뾰족함") and the light on the villagers' faces ("얼굴 퀄리티 차이가 엘레나랑 다른 캐릭터 사이에 큰 격차가 있음").
// The model files stay as they are: the corners of the net are moved once, when the body has been built, and with them the sheet of the face (face-sheet.js) and the lines of
// the jaw (face-line.js), by the same rule, so that nothing slides on anything. Paint keeps its place on the net. The body's ink shares the net and follows by itself.
//  chins: ?chin=old (or globalThis.moonforestChins=false before somebody is loaded) shows them as they were.
//  faces: ?faces=old (or globalThis.moonforestFaceCare=false) shows the villagers' light and ink as they were (npc-look.js asks here for the ink).
// Nothing is kept: a net is worked over once, and goes with its body.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {redrawShell} from '../mesh-simplify.js';
import {atOnce,inTurn} from './in-turn.js';

const told=(name,flag)=>globalThis[flag]??!new RegExp('[?&]'+name+'=old\\b').test(globalThis.location?.search??'');
export const newChins=()=>told('chin','moonforestChins');
export const newFaces=()=>told('faces','moonforestFaceCare');

// at: heights between the bottom of the chin (0) and the mouth (1); wide: how many times as far from the middle the corners stand there.
// x,y,z: middle, bottom and front of the chin where the model is bound, in metres; mouth: its height; lift: how much the lowest point is raised (a round end instead of a
// point); round: the end of the chin lies on a
// circle of this radius, and what hangs below it is drawn up (Jeffrey's had a drop on it, seen from the side); fore: how far the chin comes forward below the lip; unit: metres of one unit of the model.
const AT=Object.freeze([0,.1,.22,.36,.55,.8,1]);
export const CHINS=Object.freeze({
 joachim:Object.freeze({x:-.0035,y:1.4300,z:.112,mouth:1.4670,wide:Object.freeze([1.30,1.25,1.21,1.17,1.12,1.05,1]),unit:.01}),
 youth:Object.freeze({x:-.0035,y:1.5690,z:.078,mouth:1.6120,wide:Object.freeze([1.32,1.31,1.26,1.18,1.09,1.03,1]),round:.027,fore:.0025}),
 'chief-son':Object.freeze({x:-.0070,y:1.5505,z:.093,mouth:1.5870,wide:Object.freeze([1.20,1.22,1.22,1.17,1.11,1.04,1])}),
 chief:Object.freeze({x:-.0055,y:1.5680,z:.088,mouth:1.6130,wide:Object.freeze([1.32,1.30,1.24,1.17,1.10,1.03,1])}),
 'sword-instructor':Object.freeze({x:-.0055,y:1.1835,z:.088,mouth:1.2285,wide:Object.freeze([1.32,1.30,1.24,1.17,1.10,1.03,1])}),
 // The coachman has a generated head of his own since 2026-12-26: its shape stays as it was approved.
 smith:Object.freeze({x:0,y:1.5570,z:.082,mouth:1.6150,wide:Object.freeze([1.62,1.58,1.46,1.29,1.12,1.03,1]),lift:.006}),
});
const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const wide=(list,t)=>{if(t<=0)return list[0];for(let k=1;k<AT.length;k++)if(t<=AT[k]){const a=(t-AT[k-1])/(AT[k]-AT[k-1]);return list[k-1]+(list[k]-list[k-1])*a;}return 1;};
// Where a corner of the bound face at (x,y,z) metres goes; hold: how much of it the head holds. Written into out.
export function chinMove(c,x,y,z,hold,out){
 const t=(y-c.y)/(c.mouth-c.y),k=hold*step(-.30,-.04,t)*(1-step(.86,1.04,t))*step(c.z-.082,c.z-.040,z);
 out[0]=x;out[1]=y;out[2]=z;if(k<=0)return false;
 out[0]+=(x-c.x)*(wide(c.wide,t)-1)*k;
 if(c.lift)out[1]+=c.lift*(1-step(0,.22,t))*(1-step(.004,.020,Math.abs(x-c.x)))*k;
 if(c.round){const d=out[0]-c.x,floor=c.y+.0026+d*d/(2*c.round);if(out[1]<floor)out[1]+=(floor-out[1])*.75*(1-step(.013,.030,Math.abs(d)))*k;}
 if(c.fore)out[2]+=c.fore*step(-.02,.12,t)*(1-step(.35,.80,t))*(1-step(.012,.034,Math.abs(x-c.x)))*step(c.z-.030,c.z-.005,z)*k;
 return true;
}
// The light on a villager's head. Their nets are coarse (some 1,200 to 2,200 triangles a head; Elena's has 22,600) and the three flat tones of the villagers' paint (npc-look.js) broke along
// every facet of a cheek or a lock: the normals of the head are drawn towards those of one round head, so that a tone ends in a curve. The shape stays. round: how far; reach: beyond this many
// radii (a brim, a lock that stands off) a corner keeps its own.
export const ROUND=Object.freeze({share:.72,up:.085,fore:.012,radii:Object.freeze([.082,.125,.100]),near:1.22,reach:1.55});
export function roundNormal(x,y,z,head,hold,n,o=ROUND){
 const [a,b,c]=o.radii,dx=(x-head[0])/a,dy=(y-head[1]-o.up)/b,dz=(z-head[2]-o.fore)/c,d=Math.hypot(dx,dy,dz)||1,w=o.share*step(.45,.9,hold)*(1-step(o.near,o.reach,d))*step(.25,.6,d);if(w<=0)return false;
 let ex=dx/a,ey=dy/b,ez=dz/c;const l=Math.hypot(ex,ey,ez)||1;ex/=l;ey/=l;ez/=l;
 // what looks inward (the lining of a lock, the inside of a hat) is left alone
 const facing=n[0]*ex+n[1]*ey+n[2]*ez,k=w*step(-.15,.35,facing);if(k<=0)return false;
 n[0]+=(ex-n[0])*k;n[1]+=(ey-n[1])*k;n[2]+=(ez-n[2])*k;const s=Math.hypot(n[0],n[1],n[2])||1;n[0]/=s;n[1]/=s;n[2]/=s;return true;
}
const turn=(m,v,w)=>{const x=v[0],y=v[1],z=v[2];for(let k=0;k<3;k++)v[k]=x*m[k]+y*m[4+k]+z*m[8+k]+(w?m[12+k]:0);};
const moved=[0,0,0],side=[0,0,0],EPS=.0004;
// A net in place: positions and normals (as given back by the mesh, changed), at(i): the hold of the head on corner i; to/from: the matrix to where the model is bound and back, null when it stands there.
export function shapeChin(c,positions,normals,hold,to=null,from=null){
 const unit=c.unit??1,p=[0,0,0],n=[0,0,0];let changed=0;
 for(let i=0;i<positions.length/3;i++){
  const h=hold?hold(i):1;if(h<=.02)continue;
  for(let k=0;k<3;k++){p[k]=positions[i*3+k];if(normals)n[k]=normals[i*3+k];}if(to){turn(to,p,true);if(normals)turn(to,n,false);}
  const x=p[0]*unit,y=p[1]*unit,z=p[2]*unit;if(!chinMove(c,x,y,z,h,moved))continue;changed++;
  if(normals){
   // the normal by how the rule bends the place round it: rows of the rule's slope, their cross products turn it
   const X=moved[0],Y=moved[1],Z=moved[2],J=[];for(let k=0;k<3;k++){chinMove(c,x+(k===0?EPS:0),y+(k===1?EPS:0),z+(k===2?EPS:0),h,side);J.push([(side[0]-X)/EPS,(side[1]-Y)/EPS,(side[2]-Z)/EPS]);}
   const [a,b,d]=J,cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],A=cross(b,d),B=cross(d,a),D=cross(a,b);
   const nx=n[0]*A[0]+n[1]*B[0]+n[2]*D[0],ny=n[0]*A[1]+n[1]*B[1]+n[2]*D[1],nz=n[0]*A[2]+n[1]*B[2]+n[2]*D[2],l=Math.hypot(nx,ny,nz)||1;n[0]=nx/l;n[1]=ny/l;n[2]=nz/l;
   if(from){turn(from,n,false);const s=Math.hypot(...n)||1;n[0]/=s;n[1]/=s;n[2]/=s;}for(let k=0;k<3;k++)normals[i*3+k]=n[k];
   p[0]=X/unit;p[1]=Y/unit;p[2]=Z/unit;
  }else{p[0]=moved[0]/unit;p[1]=moved[1]/unit;p[2]=moved[2]/unit;}
  if(from)turn(from,p,true);for(let k=0;k<3;k++)positions[i*3+k]=p[k];
 }
 return changed;
}
// How much of each corner the head and what hangs from it hold.
function holdOf(mesh,bones){
 const head=bones.find(bone=>/(^|:)Head$/.test(bone.name)),joints=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);if(!head||!joints||!weights)return null;
 const own=new Set();for(const bone of bones)for(let one=bone;one;one=one.getParent())if(one===head){own.add(bone.getIndex());break;}
 return i=>{let sum=0;for(let k=0;k<4;k++)if(own.has(joints[i*4+k]))sum+=weights[i*4+k];return Math.min(1,sum);};
}
// A coarse head made round: every triangle that the head holds becomes four, and the new corners on its sides stand where a curve through both ends' normals passes (the middle of a PN triangle's
// side), so that skull, cheek, jaw and brim lose their facets. The corners that were there stay, and with them the paint. Both sides of a seam give the same place, for it is reckoned from the
// two ends alone; the outer sides of what is divided stay straight, or a crack would open to the rest. Where the drawn face lies (near: how much, 0..1), the net stays flat under it.
export const FINER=Object.freeze({most:3000,bulge:.11,clear:.008,full:.024});
export function finerHead(net,hold,near){return atOnce(finerHeadWork(net,hold,near));}
// The same a little at a time: it may be left for a while wherever it yields (in-turn.js). LEAF: triangles from one such place to the next. The net it is given stays as it is.
const LEAF=128;
function* finerHeadWork({indices,positions,normals,uvs,joints,weights},hold,near=()=>1){
 const total=positions.length/3,use=i=>hold[i]>.5,key=i=>Math.round(positions[i*3]*2e5)+','+Math.round(positions[i*3+1]*2e5)+','+Math.round(positions[i*3+2]*2e5),ids=new Map(),spot=new Int32Array(total);
 const mine=[];for(let t=0;t<indices.length;t+=3)if(use(indices[t])&&use(indices[t+1])&&use(indices[t+2]))mine.push(t);
 if(!mine.length)return null;
 let leaf=0;for(const t of mine){for(let k=0;k<3;k++){const i=indices[t+k],id=key(i);if(!ids.has(id))ids.set(id,ids.size);spot[i]=ids.get(id);}if(++leaf%LEAF===0)yield;}
 yield;
 // one normal a place
 const N=new Float64Array(ids.size*3),seen=new Uint8Array(total),sides=new Map();
 for(const t of mine)for(let k=0;k<3;k++){const i=indices[t+k],j=indices[t+(k+1)%3];if(!seen[i]){seen[i]=1;for(let d=0;d<3;d++)N[spot[i]*3+d]+=normals[i*3+d];}const a=Math.min(spot[i],spot[j]),b=Math.max(spot[i],spot[j]),side=a*65536+b;sides.set(side,(sides.get(side)??0)+1);}
 yield;
 for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}
 const P=[],M=[],U=[],J=[],W=[],made=new Map(),out=[],flat=[];
 const middle=(i,j)=>{
  const same=i<j?i*1048576+j:j*1048576+i;if(made.has(same))return made.get(same);
  const at=total+P.length/3,a=spot[i]*3,b=spot[j]*3,e=[0,1,2].map(d=>positions[j*3+d]-positions[i*3+d]),long=Math.hypot(...e),m=[0,1,2].map(d=>(positions[i*3+d]+positions[j*3+d])/2);
  const lo=Math.min(spot[i],spot[j]),hi=Math.max(spot[i],spot[j]),k0=near(m[0],m[1],m[2]);
  if(sides.get(lo*65536+hi)>1){
   const wa=e[0]*N[a]+e[1]*N[a+1]+e[2]*N[a+2],wb=-(e[0]*N[b]+e[1]*N[b+1]+e[2]*N[b+2]),off=[0,1,2].map(d=>-(wa*N[a+d]+wb*N[b+d])/8),l=Math.hypot(...off),most=long*FINER.bulge,k=k0*(l>most?most/l:1);
   for(let d=0;d<3;d++)m[d]+=off[d]*k;
  }
  if(k0<.02)flat.push(at,i,j);
  P.push(...m);const n=[0,1,2].map(d=>normals[i*3+d]+normals[j*3+d]),l=Math.hypot(...n)||1;M.push(n[0]/l,n[1]/l,n[2]/l);if(uvs)U.push((uvs[i*2]+uvs[j*2])/2,(uvs[i*2+1]+uvs[j*2+1])/2);
  const by=new Map();for(const c of [i,j])for(let k=0;k<4;k++)if(weights[c*4+k]>0)by.set(joints[c*4+k],(by.get(joints[c*4+k])??0)+weights[c*4+k]/2);
  const best=[...by].sort((x,y)=>y[1]-x[1]).slice(0,4),sum=best.reduce((v,x)=>v+x[1],0)||1;for(let k=0;k<4;k++){J.push(best[k]?.[0]??0);W.push((best[k]?.[1]??0)/sum);}
  made.set(same,at);return at;
 };
 const list=new Set(mine);for(let t=0;t<indices.length;t+=3){const a=indices[t],b=indices[t+1],c=indices[t+2];if(!list.has(t)){out.push(a,b,c);continue;}const x=middle(a,b),y=middle(b,c),z=middle(c,a);out.push(a,x,z,x,b,y,z,y,c,x,y,z);if(++leaf%LEAF===0)yield;}
 yield;
 const both=(old,more)=>{const all=new Float32Array(old.length+more.length);all.set(old);all.set(more,old.length);return all;};
 return {indices:Uint32Array.from(out),positions:both(positions,P),normals:both(normals,M),uvs:uvs?both(uvs,U):null,joints:both(joints,J),weights:both(weights,W),divided:mine.length,flat};
}
// Places all over the triangles of what lies on the face, none further than `gap` from the next: the triangles of a sheet are as wide as a cheek.
export function coverOf(places,sides,gap,out=[]){
 const known=new Set();
 for(let t=0;t<sides.length;t+=3){
  const a=sides[t]*3,b=sides[t+1]*3,c=sides[t+2]*3,long=(i,j)=>Math.hypot(places[i]-places[j],places[i+1]-places[j+1],places[i+2]-places[j+2]),most=Math.max(long(a,b),long(b,c),long(c,a));if(!(most<.5))continue;const n=Math.max(1,Math.ceil(most/gap));
  for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){const q=u/n,r=v/n,w=1-q-r,x=places[a]*w+places[b]*q+places[c]*r,y=places[a+1]*w+places[b+1]*q+places[c+1]*r,z=places[a+2]*w+places[b+2]*q+places[c+2]*r,key=Math.round(x/gap*2)+','+Math.round(y/gap*2)+','+Math.round(z/gap*2);if(known.has(key))continue;known.add(key);out.push(x,y,z);}
 }
 return out;
}
// What lies under a sheet that hangs from the head alone (face-sheet.js firm) is the head's alone too: beside it the old hold comes back over FIRM metres. over: places of the sheet, where the
// model is bound, [x,y,z,…] in its own unit. Few corners change (the mouth of these nets hung on the shoulders by a tenth), and nothing is made while the game runs.
export const FIRM=Object.freeze({near:.006,far:.034});
export function firmWeights(positions,joints,weights,own,head,over,unit=1){
 const next=Float32Array.from(weights);let changed=0;
 for(let i=0;i<positions.length/3;i++){
  let had=0,slot=-1;for(let k=0;k<4;k++)if(own.has(joints[i*4+k]))had+=next[i*4+k];for(let k=0;k<4;k++)if(joints[i*4+k]===head&&next[i*4+k]>0)slot=k;if(slot<0||had<.3||next[i*4+slot]>=.9999)continue;
  let best=1e9;const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];for(let j=0;j<over.length;j+=3){const a=over[j]-x,b=over[j+1]-y,c=over[j+2]-z,d=a*a+b*b+c*c;if(d<best)best=d;}
  const k=1-step(FIRM.near,FIRM.far,Math.sqrt(best)*unit);if(k<=0)continue;for(let q=0;q<4;q++)next[i*4+q]=next[i*4+q]*(1-k)+(q===slot?k:0);changed++;
 }
 return changed?next:null;
}
export function firmUnder(skins,sheets,unit=1){
 const over=[];for(const {p,i} of Object.values(sheets))coverOf(p,i,FIRM.near/unit,over);let count=0;
 for(const mesh of skins){
  const bones=mesh?.skeleton?.bones,head=bones?.find(bone=>/(^|:)Head$/.test(bone.name)),joints=head&&mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=head&&mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);if(!joints||!weights)continue;
  const own=new Set();for(const bone of bones)for(let one=bone;one;one=one.getParent())if(one===head){own.add(bone.getIndex());break;}
  const next=firmWeights(mesh.getVerticesData(VertexBuffer.PositionKind),joints,weights,own,head.getIndex(),over,unit);if(next){mesh.setVerticesData(VertexBuffer.MatricesWeightsKind,next);count++;}
 }
 return count;
}
// The bounds a mesh was given at its making (its posed ones, npc-world.js) outlast a change of its net.
function keepBounds(geometry,change){
 const held=[...geometry.meshes].map(mesh=>{const box=mesh.getBoundingInfo();return [mesh,box.minimum.clone(),box.maximum.clone()];});change();
 for(const [mesh,low,high] of held)mesh.getBoundingInfo().reConstruct(low,high,mesh.getWorldMatrix());
}
const READ=Object.freeze([['positions',VertexBuffer.PositionKind],['normals',VertexBuffer.NormalKind],['uvs',VertexBuffer.UVKind],['joints',VertexBuffer.MatricesIndicesKind],['weights',VertexBuffer.MatricesWeightsKind]]);
const KINDS=new Set([VertexBuffer.PositionKind,VertexBuffer.NormalKind,VertexBuffer.UVKind,VertexBuffer.MatricesIndicesKind,VertexBuffer.MatricesWeightsKind]);
// on: what lies on the face, as places where the model is bound, [x,y,z,…] of the model's unit.
// A little at a time as well; what is drawn changes in one go at the end. It goes on when the one it was begun for has left: others may wear the same net.
function* finer(mesh,hold,on,unit){
 const geometry=mesh.geometry;if(!geometry||round.has(geometry)||mesh.subMeshes?.length!==1||geometry.getVerticesDataKinds().some(kind=>!KINDS.has(kind)))return 0;round.add(geometry);
 const get=kind=>{const data=geometry.getVerticesData(kind);return data&&Float32Array.from(data);},indices=mesh.getIndices(),total=mesh.getTotalVertices(),held=Array.from({length:total},(_,i)=>hold(i));
 let count=0;for(let t=0;t<indices.length;t+=3)if(held[indices[t]]>.5&&held[indices[t+1]]>.5&&held[indices[t+2]]>.5)count++;if(!count||count>FINER.most)return 0;
 yield;
 // the drawn parts lie on one another: each place once; most of a head is not near any of them
 const places=[],known=new Set(),low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9],wide=FINER.full/unit;for(let i=0;i<on.length;i+=3){const key=on[i].toFixed(5)+on[i+1].toFixed(5)+on[i+2].toFixed(5);if(known.has(key))continue;known.add(key);for(let k=0;k<3;k++){places.push(on[i+k]);low[k]=Math.min(low[k],on[i+k]-wide);high[k]=Math.max(high[k],on[i+k]+wide);}}
 const near=(x,y,z)=>{if(x<low[0]||y<low[1]||z<low[2]||x>high[0]||y>high[1]||z>high[2])return 1;let best=1e9;for(let i=0;i<places.length;i+=3){const a=places[i]-x,b=places[i+1]-y,c=places[i+2]-z,d=a*a+b*b+c*c;if(d<best)best=d;}return step(FINER.clear,FINER.full,Math.sqrt(best)*unit);};
 // reading is the longest of it: the files keep their numbers short, and each has to be made a whole one
 const net={indices};for(const [name,kind] of READ){yield;if(geometry.isDisposed())return 0;net[name]=get(kind);}
 yield;const next=yield* finerHeadWork(net,held,near);if(!next||geometry.isDisposed())return 0;
 keepBounds(geometry,()=>{
  geometry.setVerticesData(VertexBuffer.PositionKind,next.positions,false);geometry.setVerticesData(VertexBuffer.NormalKind,next.normals,false);if(next.uvs)geometry.setVerticesData(VertexBuffer.UVKind,next.uvs,false);
  geometry.setVerticesData(VertexBuffer.MatricesIndicesKind,next.joints,false);geometry.setVerticesData(VertexBuffer.MatricesWeightsKind,next.weights,false);geometry.setIndices(next.indices,next.positions.length/3);
 });
 middles.set(geometry,next.flat);return next.divided;
}
const round=new WeakSet(),done=new WeakSet(),middles=new WeakMap();
// changes: what is to be put into the nets when all of it is worked out; now: what a net will hold then (geometry -> its places and normals).
function* work(mesh,c,hold,to,from,changes,now){
 const geometry=mesh?.geometry;if(!geometry||done.has(geometry))return 0;done.add(geometry);
 const positions=geometry.getVerticesData(VertexBuffer.PositionKind);yield;const normals=geometry.isDisposed()?null:geometry.getVerticesData(VertexBuffer.NormalKind);if(!positions)return 0;yield;
 const p=Float32Array.from(positions),n=normals?Float32Array.from(normals):null,count=shapeChin(c,p,n,hold,to,from);if(!count)return 0;
 // what lies on the face bends only at its corners: under it the net does the same, or it would come through
 const flat=middles.get(geometry);if(flat)for(let q=0;q<flat.length;q+=3){const a=flat[q]*3,b=flat[q+1]*3,d=flat[q+2]*3;for(let k=0;k<3;k++)p[a+k]=(p[b+k]+p[d+k])/2;}
 now.set(geometry,{p,n});changes.push(()=>{
  if(geometry.isDisposed())return;const updatable=geometry.getVertexBuffer(VertexBuffer.PositionKind)?.isUpdatable()??false;
  keepBounds(geometry,()=>geometry.setVerticesData(VertexBuffer.PositionKind,p,updatable));if(n)geometry.setVerticesData(VertexBuffer.NormalKind,n,geometry.getVertexBuffer(VertexBuffer.NormalKind)?.isUpdatable()??false);
 });return count;
}
const lit=new WeakSet();
function* light(mesh,head,hold,to,from,unit,changes,now){
 const geometry=mesh?.geometry;if(!geometry||lit.has(geometry)||geometry.isDisposed())return 0;lit.add(geometry);const own=now.get(geometry);
 const positions=own?own.p:geometry.getVerticesData(VertexBuffer.PositionKind);yield;const normals=own?own.n:geometry.isDisposed()?null:geometry.getVerticesData(VertexBuffer.NormalKind);if(!positions||!normals)return 0;yield;
 const out=Float32Array.from(normals),p=[0,0,0],n=[0,0,0];let count=0;
 for(let i=0;i<positions.length/3;i++){
  if(i%2048===2047)yield;const h=hold?hold(i):1;if(h<.45)continue;for(let k=0;k<3;k++){p[k]=positions[i*3+k];n[k]=normals[i*3+k];}if(to){turn(to,p,true);turn(to,n,false);const s=Math.hypot(...n)||1;for(let k=0;k<3;k++)n[k]/=s;}
  if(!roundNormal(p[0]*unit,p[1]*unit,p[2]*unit,head,h,n))continue;if(from){turn(from,n,false);const s=Math.hypot(...n)||1;for(let k=0;k<3;k++)n[k]/=s;}count++;for(let k=0;k<3;k++)out[i*3+k]=n[k];
 }
 if(count)changes.push(()=>{if(!geometry.isDisposed())geometry.setVerticesData(VertexBuffer.NormalKind,out,geometry.getVertexBuffer(VertexBuffer.NormalKind)?.isUpdatable()??false);});return count;
}
// key: whose (as in cast-life.js); skins: the drawn meshes of the body (its ink shares their nets); on: meshes that lie on the face, held by the head or skinned as it is.
// The finer net first: it is the longest of this work, and a villager may be built while one plays. 4 ms at a time (in-turn.js) since 2026-12-30; before that one head was one stop of 20 ms on a computer.
// Two of one model wear one net: the second waits until the first is through with it, or what he puts in would be lost under what the first still writes.
const busy=new WeakMap();
async function alone(meshes,work,pause){
 const nets=[...new Set(meshes.map(mesh=>mesh?.geometry).filter(Boolean))];for(let taken;taken=nets.find(net=>busy.has(net));)await busy.get(taken);
 let free;const through=new Promise(resolve=>{free=resolve;});for(const net of nets)busy.set(net,through);
 try{return await inTurn(work,pause);}finally{for(const net of nets)busy.delete(net);free();}
}
export const ownTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function refineHead(skins,on=[],pause=ownTask){
 if(!newFaces())return 0;const head=skins.find(mesh=>mesh?.skeleton)?.skeleton.bones.find(bone=>/(^|:)Head$/.test(bone.name));if(!head)return 0;
 const to=Matrix.Invert(head.getAbsoluteInverseBindMatrix()).m,over=[],p=[0,0,0];let count=0;
 for(const mesh of on){const places=mesh?.getVerticesData(VertexBuffer.PositionKind),sides=mesh?.getIndices();if(!places||!sides)continue;const laid=[];for(let i=0;i<places.length;i+=3){for(let k=0;k<3;k++)p[k]=places[i+k];if(!mesh.skeleton)turn(to,p,true);laid.push(p[0],p[1],p[2]);}coverOf(laid,sides,FINER.clear,over);}
 for(const mesh of skins){
  if(!mesh?.skeleton||mesh.isDisposed())continue;await pause();if(mesh.isDisposed())continue;const hold=holdOf(mesh,mesh.skeleton.bones);if(!hold)continue;
  count+=await alone([mesh],finer(mesh,hold,over,1),pause);
 }
 return count;
}
// Whose heads stay as their models have them, net, chin and light (npc-look.js plain).
export const PLAIN_HEADS=new Set(['herbalist','elder','innkeeper','guard','trainee-boy','trainee-girl']);
// No ink on the lids: where a generated head has lashes and folds in relief, the hull of the ink came through them as broken black strokes (user 2026-12-26: "컷씬에서 눈이나 입에 이상한 얼룩이
// 달려있음"). shells: the ink meshes; zones: [x,y,half width,half height] in metres where the model is bound, in front only. The body keeps every triangle; the shells draw the others.
export function bareInk(shells,zones,front=.04){
 let count=0;
 for(const shell of shells){
  const places=shell?.getVerticesData?.(VertexBuffer.PositionKind),indices=shell?.getIndices?.();if(!places||!indices)continue;
  const inside=i=>places[i*3+2]>front&&zones.some(([x,y,w,h])=>((places[i*3]-x)/w)**2+((places[i*3+1]-y)/h)**2<1),keep=[];
  for(let t=0;t<indices.length;t+=3)if(!(inside(indices[t])&&inside(indices[t+1])&&inside(indices[t+2])))keep.push(indices[t],indices[t+1],indices[t+2]);
  if(keep.length===indices.length||!keep.length)continue;if(redrawShell(shell,keep))count+=(indices.length-keep.length)/3;
 }
 return count;
}
// painted: a head with a painting of its own (Joachim), whose light is in the paint.
export function shapeFace(key,skins,on,options){return atOnce(shapeFaceWork(key,skins,on,options));}
// The same a little at a time; skin and sheet change in one go when all of it is worked out.
export const shapeFaceInTurn=(key,skins,on=[],options,pause=ownTask)=>alone([...skins,...on],shapeFaceWork(key,skins,on,options),pause);
function* shapeFaceWork(key,skins,on=[],{painted=false}={}){
 if(PLAIN_HEADS.has(key))return 0;
 const c=newChins()?CHINS[key]:null,care=!painted&&newFaces();if(!c&&!care)return 0;
 const first=skins.find(mesh=>mesh?.skeleton);if(!first)return 0;
 const bones=first.skeleton.bones,head=bones.find(bone=>/(^|:)Head$/.test(bone.name));if(!head)return 0;
 const from=head.getAbsoluteInverseBindMatrix(),to=Matrix.Invert(from),unit=c?.unit??1,at=[to.m[12]*unit,to.m[13]*unit,to.m[14]*unit],changes=[],now=new Map();let count=0;
 // of the body only what hangs on its bones: a chair or a sword beside it is no part of the face
 for(const mesh of [...skins,...on]){
  if(!mesh||!mesh.skeleton&&!on.includes(mesh))continue;const hold=mesh.skeleton?holdOf(mesh,mesh.skeleton.bones):null,[a,b]=mesh.skeleton?[null,null]:[to.m,from.m];
  if(c)count+=yield* work(mesh,c,hold,a,b,changes,now);if(care)count+=yield* light(mesh,at,hold,a,b,unit,changes,now);yield;
 }
 for(const change of changes)change();return count;
}
