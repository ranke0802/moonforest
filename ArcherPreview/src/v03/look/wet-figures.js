// Who is wet: everybody who is drawn, found by his drawing (0.4, 2026-12-30). No list of figures is kept anywhere: the paint asks for each mesh it colours (wet-shade.js), and whoever has a skeleton is somebody.
//
// One figure has one state (wet.js), whatever he is made of: body, head, cape, sword and sheath ask for the same. It lies with his skeleton, so it goes over from map to map with him and is gone when he is.
// Somebody out of the picture costs nothing; when he comes into it again he is as wet as the time between has made him.
// What is about him: rain and light from the look (index.js ctx), the water from water-wade.js, roofs and crowns from wet-shelter.js, fires from the same; the last three are asked twice a second.
// Lifetime: `live` holds those drawn a moment ago and is emptied with the map; everything else hangs on the figure's own skeleton and joints.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {WET,dryOut,isWet,leap,openSky,settle,step,wetState} from './wet.js';
import {readBody} from './wet-body.js';

const OWN=Symbol('who is wet'),joints=new WeakMap(),bodies=new WeakMap(),INK=/outline/i,TRIES=240;
const live=[],sky=openSky();let count=0,round=1,now=0,world=null,most=1,white=1,era=1;   // era: a new one with every game that is begun or loaded
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;

let made=0;
class Figure{
 constructor(skeleton){
  this.state=wetState();this.shown=new Float32Array(6);   // rain, dry, line, fresh | airy, clock: what the paint reads
  this.of=new WeakRef(skeleton);this.mesh=null;this.seen=0;this.left=-1;this.x=NaN;this.z=NaN;this.y=0;this.speed=0;this.ask=0;this.cover=0;this.fire=0;this.level=-1e3;
  this.unit=1;this.floor=0;this.tall=1.7;this.fur=0;this.measured=false;this.era=0;this.seed=0;this.high=1.7;this.drip=null;this.dripping=0;   // drip: the places he drips from (wet-drops.js)
  this.vx=this.vz=0;this.ax=NaN;this.az=0;this.jolt=0;this.shaken=0;this.stride=0;this.foot=1;this.effort=0;this.breath=(made*.37)%1;this.lay=0;   // his pace; which way he looks; how hard he has just turned or stopped (wet-drops.js takes it back); how much he has run; how far his breath is; how much snow lay on him before this step
  this.sun=1;this.lit=NaN;this.litAsk=0;this.litX=this.litZ=0;this.air=null;   // how much sun he has (1: all of it), what was last asked, when and where (figure-shade.js); what his paint makes of it (character-air.js)
  this.body=undefined;this.heads=new Float32Array(16).fill(-1);this.waits=null;   // what was read off his net (wet-body.js), null: nothing to read; how far each run of water is on its way, less than 0: none
 }
}
// A new figure: his joints and what holds them are his, so that what hangs on them (a sword in the hand, a cape on the back) finds him.
function create(mesh){
 const skeleton=mesh.skeleton,f=new Figure(skeleton);f.seed=(made++*.618)%1;bodies.set(skeleton,f);let top=null;
 for(const bone of skeleton.bones){const node=bone.getTransformNode?.();if(!node)continue;joints.set(node,f);top??=node;}
 // up from the hips as far as what holds his own mesh as well, and no farther: above that is the world, which is everybody's
 if(top){const over=new Set();for(let n=mesh.parent;n;n=n.parent)over.add(n);for(let n=top.parent;n;n=n.parent){if(joints.has(n))break;joints.set(n,f);if(over.has(n))break;}}
 // of several skins on these joints the longest is his body, whichever is drawn first
 let long=0;for(const other of mesh.getScene().meshes){
  const skin=other.skeleton,e=skin&&!INK.test(other.name)?other.geometry?.extend:null;if(!e||!(e.maximum.y-e.minimum.y>long))continue;
  if(skin!==skeleton){const node=skin.bones[0]?.getTransformNode?.();if(!node||joints.get(node)!==f)continue;}
  long=e.maximum.y-e.minimum.y;if(skin!==f.of.deref()){f.of=new WeakRef(skin);bodies.set(skin,f);}
 }
 return f;
}
function find(mesh){
 const own=mesh.skeleton?bodies.get(mesh.skeleton):null;if(own)return own;
 // a second skin on the same joints (the old hero's cape and cuirass) is the same person
 if(mesh.skeleton)for(const bone of mesh.skeleton.bones){const node=bone.getTransformNode?.(),f=node&&joints.get(node);if(f&&f.of.deref()?.bones.some(b=>b.getTransformNode?.()===node)){bodies.set(mesh.skeleton,f);return f;}}
 for(let n=mesh.parent;n;n=n.parent){
  const f=joints.get(n);if(!f)continue;
  // cloth with bones of its own hangs on somebody's joints; a rider sits on them, and he has a head of his own
  return mesh.skeleton&&mesh.skeleton!==f.of.deref()&&somebody(mesh.skeleton)?create(mesh):f;
 }
 return mesh.skeleton?create(mesh):loose(mesh);
}
// Its corners are written anew for every picture: cloth that is reckoned (a cape).
const written=mesh=>mesh.getVertexBuffer?.('position')?.isUpdatable?.()===true,spot=new Vector3();
// A cape whose corners stand in the world hangs on no joint. It says on whom it hangs (metadata.hangsOn: a joint of his, royal-cape-mesh.js), or it is his who stands in it.
function loose(mesh){
 for(let n=mesh.metadata?.hangsOn;n;n=n.parent){const f=joints.get(n);if(f)return f;}
 if(!mesh.metadata?.characterStyleGroup||mesh.metadata.hangsOn||!written(mesh))return null;
 const p=mesh.getVerticesData?.('position');if(!p)return null;Vector3.TransformCoordinatesFromFloatsToRef(p[0],p[1],p[2],mesh.worldMatrixFromCache,spot);let best=null,least=.64;
 for(let i=0;i<count;i++){const m=live[i].mesh.worldMatrixFromCache.m,dx=m[12]-spot.x,dz=m[14]-spot.z,d=dx*dx+dz*dz;if(d<least&&Math.abs(m[13]-spot.y)<2.4){least=d;best=live[i];}}
 return best;
}
const somebody=skeleton=>skeleton.bones.some(b=>/head$/i.test(b.name));
/** Whose mesh this is; null: nobody's (a cart, a tree in the same paint). */
export function meet(mesh){
 let f=mesh[OWN];
 if(typeof f!=='object'){
  // a sword may be drawn before the one who holds it: asked again for a while, then it is a thing
  const tries=f??0;if(tries>TRIES)return null;f=find(mesh);if(f===null){if(world!==null)mesh[OWN]=tries+1;return null;}mesh[OWN]=f;
 }
 if(f.seen!==round)greet(f,mesh);return f;
}
function greet(f,mesh){
 // behind the picture of a journey nobody knows yet what weather it is: he stays as he looked
 const away=f.mesh===null;f.seen=round;if(!away||world===null)return;
 // his own body stands for him, not what he carries
 if(mesh.skeleton!==f.of.deref()){f.seen=0;return;}
 f.mesh=mesh;live[count++]=f;measure(f,mesh);if(f.body===undefined)ask(f,mesh);f.x=NaN;f.ask=0;weatherNow();about(f,0);
 if(f.era!==era){f.era=era;settle(f.state,sky);}else if(now>f.left)leap(f.state,sky,now-f.left);
 show(f);
}
// How large he is, from the shape he was built in: the longest way up through all that hangs on his bones, and how long a unit of the model is in the world now.
function measure(f,mesh){
 const skeleton=mesh.skeleton,w=mesh.worldMatrixFromCache.m,m=skeleton._transformMatrices;
 if(!f.measured){
  f.measured=true;let lo=Infinity,hi=-Infinity;for(const other of mesh.getScene().meshes){if(other.skeleton!==skeleton||INK.test(other.name))continue;const e=other.geometry?.extend;if(!e||!(e.maximum.y>e.minimum.y))continue;lo=Math.min(lo,e.minimum.y);hi=Math.max(hi,e.maximum.y);}
  if(hi>lo){f.floor=lo;f.high=hi-lo;}else{f.floor=0;f.high=1.7;}
  const names=skeleton.bones.map(b=>b.name).join(' ');f.fur=/paw|hoof|fetlock/i.test(names)?1:0;
 }
 // a joint turns and carries, and it also brings the model's own units to metres: the length of its first row times the world's
 let a=1,b=0,c=0;if(m&&m.length>=16){a=m[0];b=m[1];c=m[2];}
 const X=a*w[0]+b*w[4]+c*w[8],Y=a*w[1]+b*w[5]+c*w[9],Z=a*w[2]+b*w[6]+c*w[10],unit=Math.sqrt(X*X+Y*Y+Z*Z);if(unit>1e-6)f.unit=unit;
 f.tall=f.high*f.unit;if(!f.fur&&f.tall>2.15)f.fur=1;   // the great bear goes upright on a person's bones
}
// ---- his net, read once for all who share it: how much rain reaches each corner, folds, hems, what is tucked away, runs and ends of water (wet-body.js). Beginning when he is first seen, wet or not; beside the picture in a
// worker where there is one (readBeside), else in small pieces between the pictures. Until it is read he gets wet by facing alone. Whoever waits behind a curtain may have it at once (readAll).
const nets=new WeakMap(),SHEET=/ \/ (face|lids)|^(V6[_-]Face|Face[_-]Skin)/,ARM=/(Left|Right)[_ ]?(Arm|ForeArm|Hand)|(upper|fore)_?arm|^(l|r)_?hand/i,queue=[];let reading=null,makeHelper=null,helper=null,order=0,answer=null;
/** make(): a worker that runs wet-body-worker.js. null: none. */
export function readBeside(make){makeHelper=make;}
function letHelperGo(){helper?.terminate?.();helper=null;answer=null;}
function* beside(work){
 if(helper===null){helper=makeHelper();helper.onmessage=({data})=>{answer=data;};helper.onerror=()=>{answer={id:order,error:'the worker could not start'};};}
 const id=++order,copies=work.parts.map(q=>({p:Float32Array.from(q.p),n:Float32Array.from(q.n),i:Uint32Array.from(q.i),arm:q.arm,head:q.head}));answer=null;helper.postMessage({id,order:{...work,parts:copies}},copies.flatMap(q=>[q.p.buffer,q.n.buffer,q.i.buffer]));
 for(;;){if(answer!==null&&answer.id===id){const a=answer;answer=null;if(a.error){console.warn('wet:',a.error);letHelperGo();makeHelper=null;return null;}return a.read;}yield 'wait';}
}
function ask(f,mesh){const known=nets.get(mesh.geometry);if(known!==undefined){f.body=known;return;}f.body=null;if(typeof mesh.getVerticesData==='function'&&!queue.includes(f))queue.push(f);}
function* readNet(f){
 const skeleton=f.of.deref(),first=f.mesh;if(!skeleton||!first||first.isDisposed())return;const parts=[],had=new Set(),arms=skeleton.bones.map(b=>ARM.test(b.name)),top=skeleton.bones.findIndex(b=>/head$/i.test(b.name)),scene=first.getScene();
 for(const m of scene.meshes){
  const g=m.geometry;if(m.skeleton!==skeleton||!g||had.has(g)||INK.test(m.name)||/silhouette/i.test(m.name)||m.metadata?.moonforestOutline||SHEET.test(m.material?.name??''))continue;const p=m.getVerticesData('position'),n=m.getVerticesData('normal'),i=m.getIndices(),j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights');
  if(!p||!n||!j||!w||!i||i.length<300)continue;had.add(g);const arm=new Uint8Array(p.length/3),head=new Uint8Array(p.length/3);for(let v=0;v<arm.length;v++){let s=0,h=0;for(let k=0;k<4;k++){const b=j[v*4+k],a=w[v*4+k];if(arms[b])s+=a;else if(b===top)h+=a;}arm[v]=s>.5?1:0;head[v]=h>.6?1:0;}parts.push({p,n,i,arm,head,j,w,g});yield;
 }
 if(!parts.length){nets.set(first.geometry,null);return;}
 const work={parts,unit:f.unit,floor:f.floor,tall:f.tall,fur:f.fur===1},read=(makeHelper!==null&&!hurry?yield* beside(work):null)??(yield* readBody({...work,parts:parts.map(({p,n,i,arm,head})=>({p,n,i,arm,head}))})),engine=scene.getEngine(),bytes=data=>({size:4,stride:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true,useBytes:true,updatable:false,data});
 // an end is sixteen numbers: its place in the pose he was built in and how high that is, the four joints that carry it and their shares; then what a drop needs (wet-drops.js). The mouth is twelve of the same.
 const hung=(e,q,v=e.corner)=>[q.p[v*3],q.p[v*3+1],q.p[v*3+2],e.height??0,q.j[v*4],q.j[v*4+1],q.j[v*4+2],q.j[v*4+3],q.w[v*4],q.w[v*4+1],q.w[v*4+2],q.w[v*4+3]];
 const ends=new Float32Array(read.ends.length*16);read.ends.forEach((e,k)=>ends.set([...hung(e,parts[e.part]),e.land,e.water,e.zone+e.push,e.run],k*16));
 const body={ends,runs:read.runs,mouth:read.mouth?Float32Array.from(hung(read.mouth,parts[read.mouth.part])):null};
 parts.forEach((q,k)=>{for(const [kind,data] of [['wetMask',read.mask[k]],['wetRun',read.run[k]]]){const o=bytes(data);q.g.setVerticesBuffer(new VertexBuffer(engine,data,kind,o));}nets.set(q.g,body);});
 for(let i=0;i<count;i++){const other=live[i];if(other.mesh.geometry===first.geometry||nets.get(other.mesh.geometry)===body)other.body=body;}f.body=body;
}
let hurry=false;
function readOn(most){const end=performance.now()+most;for(;;){if(reading===null){const f=queue.shift();if(!f){if(helper!==null)letHelperGo();return;}if(f.body||f.mesh===null){f.body??=undefined;continue;}reading=readNet(f);}let r;try{r=reading.next();}catch(e){console.warn('wet: a net could not be read',e);r={done:true};}if(r.done){reading=null;if(!queue.length&&helper!==null)letHelperGo();}else if(r.value==='wait'&&!hurry)return;if(performance.now()>end)return;}}
/** Every net that is asked for, now: behind a curtain, or for a picture. */
export function readAll(){hurry=true;if(helper!==null){letHelperGo();if(reading!==null){reading=null;}for(const f of asked())if(!queue.includes(f))queue.push(f);}try{readOn(1e6);}finally{hurry=false;}}
function asked(){const list=[];for(let i=0;i<count;i++)if(live[i].body===null&&typeof live[i].mesh.getVerticesData==='function'&&nets.get(live[i].mesh.geometry)===undefined)list.push(live[i]);return list;}
/** Is there a net still to be read? */
export const readingOn=()=>reading!==null||queue.length>0;
// ---- runs: only a few at a time, each at its own pace; none on what is dry
let turn=0,ended=null;const lot=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};
/** fn(figure, end): a run of water has come to the end of cloth or hair (wet-drops.js lets a drop go). null: nobody listens. */
export function whenRunEnds(fn){ended=fn;}
function flow(f,dt,falls){
 const b=f.body,s=f.state,h=f.heads;if(!b||!b.runs.length)return;const n=Math.min(13,b.runs.length);f.waits??=Float32Array.from({length:13},(_,i)=>.4+lot(f.seed*91+i)*5);
 const wet=Math.max(Math.min(1,s.rain)*Math.max(0,1-s.dry),s.line>.05?1-s.airy:0),want=s.fresh*(falls>.05?3.5+3*falls:4)*clamp((wet-.18)/.3);let on=0;for(let i=0;i<n;i++)if(h[i]>=0)on++;
 for(let i=0;i<n;i++){
  const r=b.runs[i];
  if(h[i]>=0){const was=h[i];h[i]+=dt*(r.zone===0?.115:.085)*(.75+.7*lot(i*7+f.seed*31));if(was<r.length&&h[i]>=r.length)ended?.(f,r.end);if(h[i]>r.length+.30){h[i]=-1;f.waits[i]=1.2+6*lot(++turn);}continue;}
  f.waits[i]-=dt;if(f.waits[i]>0||on+1>want||s.fresh<.03)continue;
  // who has waded has water only below its line: it begins there
  const high=s.rain*(1-Math.min(1,s.dry))>.3?0:Math.max(0,1-(s.line-r.low)/Math.max(.05,r.high-r.low));if(high>=.8){f.waits[i]=1;continue;}h[i]=high*r.length;on++;
 }
}
const shapes=new WeakMap(),carried=new Float32Array(4);
const back=new Matrix(),way=new Matrix();
function secondSkin(f,mesh){
 const first=f.of.deref();if(!first)return null;
 for(const bone of mesh.skeleton.bones){
  const node=bone.getTransformNode?.(),same=node&&first.bones.find(b=>b.getTransformNode?.()===node);if(!same)continue;
  // from this skin's numbers into the joint's own, and from there into the first skin's
  same.getAbsoluteInverseBindMatrix().invertToRef(back);bone.getAbsoluteInverseBindMatrix().multiplyToRef(back,way);const m=way.m,k=Math.sqrt(m[4]*m[4]+m[5]*m[5]+m[6]*m[6]);if(!(k>0)||m[5]<.9*k)return null;
  return new Float32Array([f.unit*k,(f.floor-m[13])/k,f.tall,f.fur]);
 }
 return null;
}
// Cloth whose corners are worked out anew for every picture (the hero's cape, royal-cape-mesh.js: a mesh without bones whose corners may be written) has no place in a pose it was built in: where on it something is, is said by its own picture's coordinates, across and down.
function clothOf(mesh){
 const p=mesh.getVerticesData?.('position'),uv=mesh.getVerticesData?.('uv');if(!p||!uv||p.length<9)return null;
 // the two corners farthest apart across, and down, tell how many metres one of its coordinates is
 let u0=9,u1=-9,v0=9,v1=-9,y0=1e9,y1=-1e9,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<uv.length;i+=2){u0=Math.min(u0,uv[i]);u1=Math.max(u1,uv[i]);v0=Math.min(v0,uv[i+1]);v1=Math.max(v1,uv[i+1]);}for(let i=0;i<p.length;i+=3){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1]);z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);}
 const w=mesh.worldMatrixFromCache.m,k=Math.sqrt(w[0]*w[0]+w[1]*w[1]+w[2]*w[2]),wide=Math.max(x1-x0,z1-z0)*k,far=Math.max(x1-x0,y1-y0,z1-z0)*k;if(!(u1-u0>1e-6&&v1-v0>1e-6&&far>0))return null;
 return new Float32Array([Math.max(.1,wide)/(u1-u0),v0,far/(v1-v0),3]);
}
/** What brings a mesh's own numbers to metres on him: [metres a unit (less than 0: something stiff he carries), his soles in the model's units, how tall he is, 1 fur 0 person]; cloth by its own coordinates: [metres across, where it begins, metres down, 3]. */
export function shapeOf(f,mesh){
 if(mesh.skeleton&&mesh.skeleton===f.of.deref()){let s=shapes.get(f);if(!s)shapes.set(f,s=new Float32Array(4));s[0]=f.unit;s[1]=f.floor;s[2]=f.tall;s[3]=f.fur;return s;}
 if(mesh.skeleton){
  // a second skin on his joints: the same pose to be built in, perhaps in other units; cloth with bones of its own (a cape): from the nape to the calves, by its own height
  let s=shapes.get(mesh);if(s===undefined){s=secondSkin(f,mesh);if(s)shapes.set(mesh,s);}if(!s){const e=mesh.geometry?.extend,span=e?Math.max(1e-4,e.maximum.y-e.minimum.y):1;shapes.set(mesh,s=new Float32Array([.68*f.tall/span,(e?.minimum.y??0)-.16*span/.68,f.tall,0]));}return s;
 }
 let cloth=shapes.get(mesh);
 if(cloth===undefined){
  const isCloth=mesh.metadata?.royalCape===true||written(mesh);
  cloth=isCloth?clothOf(mesh):null;
  // Do not permanently cache null for dynamic cloth meshes before their first vertex upload (far===0)!
  if(cloth!==null||!isCloth)shapes.set(mesh,cloth);
 }
 if(cloth!==null)return cloth;
 const w=mesh.worldMatrixFromCache.m;carried[0]=-Math.sqrt(w[0]*w[0]+w[1]*w[1]+w[2]*w[2]);carried[1]=0;carried[2]=f.tall;carried[3]=0;return carried;
}
// The weather is the same for everybody: asked once for all of them.
let rains=0,snows=0,shines=0,dark=0;function weatherNow(){const c=world;rains=c?c.rain():0;snows=c?.snow?c.snow():0;shines=c?c.sun():0;dark=c?c.night():0;}
// What is about him now, into the one `sky`.
function about(f,dt){
 sky.shake=0;
 const m=f.mesh.worldMatrixFromCache.m,x=m[12],y=m[13],z=m[14],c=world;
 if(dt>0&&f.x===f.x){const dx=x-f.x,dz=z-f.z,v=Math.sqrt(dx*dx+dz*dz)/dt,k=Math.min(1,dt*9);f.speed+=(Math.min(v,14)-f.speed)*Math.min(1,dt*6);
  if(v<14){const vx=dx/dt,vz=dz/dt,change=Math.sqrt((vx-f.vx)**2+(vz-f.vz)**2);f.vx+=(vx-f.vx)*k;f.vz+=(vz-f.vz)*k;
   // a figure is turned by its root or by its hips: the hips' matrix knows both
   const p=f.of.deref()?._transformMatrices;let a=m[8],b=m[10];if(p&&p.length>=16){a=p[8]*m[0]+p[9]*m[4]+p[10]*m[8];b=p[8]*m[2]+p[9]*m[6]+p[10]*m[10];}const l=Math.sqrt(a*a+b*b)||1;a/=l;b/=l;const turn=f.ax===f.ax?Math.abs(a*f.az-b*f.ax)/dt:0;f.ax=a;f.az=b;
   f.shaken=Math.max(0,f.shaken-dt);const hard=Math.max((turn-3.2)/6,(change-2.2)/3);if(hard>0&&f.shaken===0){f.jolt=sky.shake=Math.min(1.5,.4+hard);f.shaken=.7;}}else f.vx=f.vz=0;
 }else{f.speed=0;f.vx=f.vz=0;f.ax=NaN;}
 f.x=x;f.y=y;f.z=z;
 if((f.ask-=dt)<=0){f.ask=.4+.2*f.seed;f.cover=c?.shelter?clamp(c.shelter(x,z)):0;f.fire=c?.fire?clamp(c.fire(x,y,z)):0;if(dt>0)measure(f,f.mesh);}
 const water=c?.map?.wading?.of(f.of.deref())??null;sky.deep=water?Math.max(0,water.deep):0;sky.spray=water?water.spray:0;f.level=sky.deep>0?water.level:-1e3;
 sky.rain=rains;sky.snow=snows;sky.sun=shines*(1-.7*f.cover);sky.night=dark;sky.cover=f.cover;sky.fire=f.fire;sky.speed=f.speed;
}
function show(f){const s=f.state,o=f.shown,k=most;const snow=s.snow>0&&white>0?4*Math.round(250*s.snow*white):0;if(!(k>0&&isWet(s))&&snow===0){o[0]=o[1]=o[2]=o[3]=0;return;}o[0]=s.rain*k;o[1]=s.dry+snow;   // (one number for both: he may be damp under his snow)
 o[2]=s.line*k;o[3]=s.fresh*k;o[4]=s.airy;o[5]=now%512;}

/** The map one is on. here: {map, rain(), sun(), night() 0..1, shelter(x,z)?, fire(x,y,z)? 0..1, share() 0..1 how much of it is to be seen; snow()? 0..1 how thick it snows, white()? 0..1 the same as share for the snow on him}. null: none. */
export function enter(here){world=here;leaveAll();}
function leaveAll(){for(let i=0;i<count;i++){const f=live[i];f.left=now;f.mesh=null;live[i]=undefined;}count=0;}
export function update(dt){
 if(!(dt>0))return;now+=dt;round++;most=world?.share?world.share():1;white=world?.white?world.white():1;weatherNow();
 for(let i=0;i<count;i++){
  const f=live[i];
  if(round-f.seen>6||f.mesh.isDisposed()){f.left=now;f.mesh=null;live[i]=live[--count];live[count]=undefined;i--;continue;}
  about(f,dt);f.lay=f.state.snow;step(f.state,sky,dt);show(f);if(f.shown[0]+f.shown[2]>0)flow(f,dt,sky.rain*(1-sky.cover));
 }
 if(reading!==null||queue.length||helper!==null)readOn(.7);
}
/** Those drawn a moment ago: figureAt(0) .. figureAt(figures()-1). */
export const figures=()=>count,figureAt=i=>live[i];
/** Everybody as he would be who has stood here all the time: a game is begun, loaded, or another chapter with another hero (boot.js enterPlay). Also those who are not in the picture now. */
export function begin(){era++;weatherNow();for(let i=0;i<count;i++){const f=live[i];f.era=era;f.ask=0;about(f,0);settle(f.state,sky);show(f);}}
/** Whoever a joint, a mesh or a skeleton belongs to, for paint with a shader of its own (wet-cape.js): shown, as the paint reads it; y, his soles in the world; tall. null: nobody. */
export function shownOf(thing){return thing?bodies.get(thing)??joints.get(thing)??(typeof thing[OWN]==='object'?thing[OWN]:null):null;}
/** His state, or null. */
export const wetOf=thing=>shownOf(thing)?.state??null;
/** How much of its swing cloth and hair keep: 1 dry .. .6 soaked. For whoever moves capes, skirts and plaits. */
export function swingOf(thing){const s=wetOf(thing);return s===null?1:1-s.weight*most*WET.heavy;}
/** For the tests and a page that is left. */
export function forgetAll(){leaveAll();queue.length=0;reading=null;letHelperGo();world=null;most=1;now=0;round=1;era++;}
export function dry(thing){const f=bodies.get(thing);if(f){dryOut(f.state);show(f);}}
