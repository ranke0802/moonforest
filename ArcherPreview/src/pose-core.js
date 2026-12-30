import {Bone} from '@babylonjs/core/Bones/bone.js';
import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {POSE_CORE} from './pose-core-wasm.js';
import {fastSwitch} from './fast-switch.js';

// The palette of a skeleton (one matrix a bone, what the graphics chip bends the skin with) made by a small WebAssembly module (1.6 KB, scripts/pose-core/pose.c)
// from flat rows of numbers. Babylon copies ten numbers of each joint into its bone, composes, multiplies twice and stores, each through four or five objects:
// some 200 to 400 ns a bone, 650 bones a frame in the village. Here one row of the joints' numbers goes in and the palette comes out, to the last bit the same
// (tests/v04-pose-core.test.js). still-pose-skip.js calls it where it would call the engine.
//
// The engine makes the first palette of every skeleton (its arrays, its texture). From the second on it is done here, if every bone is led by a joint with a
// quaternion and nobody listens; whatever changes in a skeleton (a joint led by another node, a new rest place, a bone more) sends it back to the engine once.
// The bones themselves (Bone.position, getFinalMatrix, ...) are not kept up to date, since no frame asks them; whoever does ask gets them made at that moment.
// No WebAssembly with SIMD in the browser: everything stays the engine's. Off: ?fast-pose=0 (or ?fast=0).
//
// Lifetime: the numbers of a skeleton lie in a block of the module's memory. Skeleton.dispose() gives the block back; for a skeleton that is only forgotten,
// the browser's own collector does (FinalizationRegistry). The memory itself (4 MB of addresses, what is used of it) stays for the page.
export const poseCore={bodies:0,bones:0,palettes:0,engine:0,settled:0,full:0};
let on=fastSwitch('pose',value=>{on=value;},poseCore);
export function setPoseCore(value){on=!!value;}

const PAGES=64;let core=null;
function start(){
 try{
  const bytes=Uint8Array.from(atob(POSE_CORE),c=>c.charCodeAt(0)),memory=new WebAssembly.Memory({initial:PAGES,maximum:PAGES}),{palette,heap}=new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{memory}}).exports,at=heap();
  core={buffer:memory.buffer,palette,free:[[at,memory.buffer.byteLength-at]]};
 }catch{core=null;on=false;}
}
// Blocks: a list of free [where, how long], by place. The smallest that fits is cut; what comes back is joined to its neighbours.
function take(bytes){
 const free=core.free;let best=-1;for(let i=0;i<free.length;i++)if(free[i][1]>=bytes&&(best<0||free[i][1]<free[best][1]))best=i;
 if(best<0)return -1;const [at,length]=free[best];if(length===bytes)free.splice(best,1);else free[best]=[at+bytes,length-bytes];return at;
}
function give(at,bytes){
 const free=core.free;let i=0;while(i<free.length&&free[i][0]<at)i++;free.splice(i,0,[at,bytes]);
 if(i+1<free.length&&at+bytes===free[i+1][0]){free[i][1]+=free[i+1][1];free.splice(i+1,1);}
 if(i>0&&free[i-1][0]+free[i-1][1]===at){free[i-1][1]+=free[i][1];free.splice(i,1);}
}
const lost=typeof FinalizationRegistry==='function'?new FinalizationRegistry(block=>release(block)):null;
function release(block){if(block.at<0)return;give(block.at,block.bytes);block.at=-1;poseCore.bodies--;poseCore.bones-=block.bones;}

const BODY=Symbol('the joints of this skeleton in flat rows'),ENGINES=Object.freeze({engine:true});
class Body{
 constructor(skeleton,at,bytes){
  const bones=skeleton.bones,n=bones.length,buffer=core.buffer;
  this.n=n;this.bones=bones;this.nodes=bones.map(bone=>bone._linkedTransformNode);this.length=skeleton._transformMatrices.length;
  this.trs=at;this.inverse=at+n*80+(n*80&15);this.chain=this.inverse+n*64;this.out=this.chain+n*64;this.parent=this.out+n*64;this.to=this.parent+n*4;
  this.row=new Float64Array(buffer,this.trs,n*10);this.made=new Float32Array(buffer,this.out,n*16);
  // Bones behind the palette: true from the first palette made here until somebody asks a bone.
  this.ahead=false;this.block={at,bytes,bones:n};
  const inverse=new Float32Array(buffer,this.inverse,n*16),chain=new Float32Array(buffer,this.chain,n*16),parent=new Int32Array(buffer,this.parent,n),to=new Int32Array(buffer,this.to,n);
  bones.forEach((bone,i)=>{const above=bone.getParent();parent[i]=above?bones.indexOf(above):-1;to[i]=bone._index===null?i:bone._index;inverse.set(bone._absoluteInverseBindMatrix._m,i*16);chain.set(bone._finalMatrix._m,i*16);});
  this.made.set(skeleton._transformMatrices.subarray(0,n*16));
 }
}
const size=n=>n*80+(n*80&15)+n*64*3+(n*8+15&~15);
function plain(skeleton){
 const bones=skeleton.bones;if(!bones.length||!skeleton._transformMatrices||skeleton._transformMatrices.length<(bones.length+1)*16)return false;
 for(let i=0;i<bones.length;i++){const bone=bones[i],to=bone._index,above=bone.getParent();
  // A child stored before its parent hangs from the parent's place of the frame before: the engine's own affair.
  if(!bone._linkedTransformNode?._rotationQuaternion||to!==null&&!(to>=-1&&to<bones.length)||above&&!(bones.lastIndexOf(above,i-1)>=0&&i>0))return false;}
 return true;
}
/** The row for the joints' numbers of a skeleton (ten to a bone), kept in the module's memory once it is taken over; null: keep your own. */
export function adoptSkeleton(skeleton){
 if(!on||skeleton[BODY]===ENGINES)return null;
 if(skeleton[BODY])dismiss(skeleton,null);
 if(!core){start();if(!core)return null;}
 if(!plain(skeleton)){skeleton[BODY]=ENGINES;return null;}
 const bytes=size(skeleton.bones.length),at=take(bytes);if(at<0){poseCore.full++;skeleton[BODY]=ENGINES;return null;}
 const body=skeleton[BODY]=new Body(skeleton,at,bytes);poseCore.bodies++;poseCore.bones+=body.n;lost?.register(skeleton,body.block,body.block);return body;
}
/** Whether the row of `body` is still this skeleton's (a block that was given back may be another's by now: never read or write it then). */
export function holds(skeleton,body){return skeleton[BODY]===body;}
/** Makes the palette of an adopted skeleton from the numbers in its row and hands it to the graphics chip, as Skeleton.prepare does. false: the engine must. */
export function makePalette(skeleton,body){
 const palette=skeleton._transformMatrices;
 if(!on||skeleton[BODY]!==body||skeleton.bones!==body.bones||body.bones.length!==body.n||!palette||palette.length!==body.length||core.palette(body.n,body.trs,body.parent,body.to,body.inverse,body.chain,body.out)!==0){poseCore.engine++;return false;}
 palette.set(body.made);body.ahead=true;poseCore.palettes++;
 // What the engine leaves behind: the mark of the first bone is looked at (mourning-camera-culling.js), the others are not.
 body.bones[0]._childUpdateId++;skeleton._absoluteTransformIsDirty=true;
 const texture=skeleton._transformMatrixTexture;if(texture&&skeleton.isUsingTextureForMatrices)texture.update(palette);
 skeleton._isDirty=false;return true;
}
// Somebody asks a bone: all bones of the skeleton are brought to what the last palette was made of, as if the engine had made it.
function settle(skeleton,body){
 body.ahead=false;poseCore.settled++;const row=body.row,chain=new Float32Array(core.buffer,body.chain,body.n*16);
 for(let i=0,at=0;i<body.n;i++,at+=10){
  const bone=body.bones[i];if(bone._needToDecompose||!bone._localScaling)DECOMPOSE.call(bone);
  bone._localPosition.copyFromFloats(row[at],row[at+1],row[at+2]);bone._localRotation.copyFromFloats(row[at+3],row[at+4],row[at+5],row[at+6]);bone._localScaling.copyFromFloats(row[at+7],row[at+8],row[at+9]);
  bone._needToCompose=false;Matrix.ComposeToRef(bone._localScaling,bone._localRotation,bone._localPosition,bone._localMatrix);Matrix.FromArrayToRef(chain,i*16,bone._finalMatrix);
 }
}
// Back to the engine for good reason: its numbers go to the bones, the block goes back.
function dismiss(skeleton,next){
 const body=skeleton[BODY];if(!body||body===ENGINES){if(next&&skeleton[BODY]!==next)skeleton[BODY]=next;return;}
 if(body.ahead)settle(skeleton,body);skeleton[BODY]=next;lost?.unregister(body.block);release(body.block);
}
const B=Bone.prototype,DECOMPOSE=B._decompose,ask=bone=>{const body=bone._skeleton?.[BODY];if(body&&body.ahead===true)settle(bone._skeleton,body);};
for(const name of ['_compose','_decompose','getFinalMatrix']){const native=B[name];if(typeof native==='function')B[name]=function(){ask(this);return native.call(this);};}
// Another node leads a bone, another rest place, another parent: the skeleton is taken over anew after the engine's next palette.
for(const name of ['linkTransformNode','_updateAbsoluteBindMatrices','setParent']){const native=B[name];if(typeof native==='function')B[name]=function(...given){const skeleton=this._skeleton;if(skeleton?.[BODY])dismiss(skeleton,null);return native.apply(this,given);};}
// A mesh hung on a bone asks its matrix every frame: such a skeleton stays the engine's.
{const native=TransformNode.prototype.attachToBone;if(typeof native==='function')TransformNode.prototype.attachToBone=function(bone,...rest){const skeleton=bone?.getSkeleton?.();if(skeleton)dismiss(skeleton,ENGINES);return native.call(this,bone,...rest);};}
{const native=Skeleton.prototype.dispose;if(typeof native==='function')Skeleton.prototype.dispose=function(){const body=this[BODY];if(body&&body!==ENGINES){body.ahead=false;this[BODY]=ENGINES;lost?.unregister(body.block);release(body.block);}return native.call(this);};}
