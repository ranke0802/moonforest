// One large still net is drawn only where the lens looks (0.4, 2026-12-31). Off: ?fast-pieces=0 (or ?fast=0).
//
// The village's outer works, seen from the plains, are one net of 32,459 triangles, 78 by 87 metres. A thing is left out of the picture only when its ball and its box lie beyond one and the same side of it, and those of so large a thing hardly ever do:
// counted on the plains (2026-12-30) all of it was sent in every one of five views, in three of them not a corner of it was in the picture; and the same once more whenever the sun's map was drawn anew. The bank of the stream and its water are such nets too.
//
// So its triangles are put in another order once, piece after piece along Hilbert's curve over the ground, some hundred and fifty in each, and every piece has a box of its own. What is sent is a few runs of that list (MOST of them; small gaps are drawn
// along). The picture is the same: the same triangles, less those whose piece lies wholly beyond one side. Asked with the numbers the chip will use at this very draw: of the lens, of a mirror, of one strip of the kept land (kept-strip.js), and of the sun
// where its map is drawn (there only the four sides: whoever stands nearer to the sun than the map begins still throws his shadow).
//
// Same contract as ground-squares.js: mesh[RUNS].draw(part,pieces) is what draw-lane.js does instead of one draw, and mesh._draw brings Babylon's own way here. For a net that stands by itself, or for the source of one single instance.
import {fastSwitch} from './fast-switch.js';
import {strip} from './v03/look/kept-strip.js';
import {RUNS,placeOnCurve} from './ground-squares.js';
import {sunOf} from './shadow-depth-only.js';

export const PIECE=150,MOST=8,LARGE=Object.freeze({triangles:2000,metres:18});
const GRID=64,EDGE=.05,BESIDE=.004;
let on=fastSwitch('pieces',value=>{on=value;});

/** indices: triangles, points: x, y, z of every corner. room: metres that a corner may be moved by the paint (waves), added to every box. */
export class Pieces{
 constructor(indices,points,{size=PIECE,most=MOST,room=0}={}){
  const n=indices.length/3,lo=[Infinity,Infinity],hi=[-Infinity,-Infinity],place=new Float64Array(n),order=new Uint32Array(n),across=new Float32Array(n),along=new Float32Array(n);
  for(let i=0;i<n;i++){let x=0,z=0;for(let k=0;k<3;k++){const p=indices[i*3+k]*3;x+=points[p];z+=points[p+2];}across[i]=x/3;along[i]=z/3;lo[0]=Math.min(lo[0],x/3);hi[0]=Math.max(hi[0],x/3);lo[1]=Math.min(lo[1],z/3);hi[1]=Math.max(hi[1],z/3);order[i]=i;}
  const wide=Math.max(hi[0]-lo[0],hi[1]-lo[1],1e-6)/GRID*1.0001;
  // (within one cell of the curve they stay in the order they had: the chip knows the corners of the last ones)
  for(let i=0;i<n;i++)place[i]=placeOnCurve(GRID,Math.floor((across[i]-lo[0])/wide),Math.floor((along[i]-lo[1])/wide))*n+i;
  order.sort((a,b)=>place[a]-place[b]);this.list=new (indices.constructor===Array?Uint32Array:indices.constructor)(indices.length);for(let i=0;i<n;i++)for(let k=0;k<3;k++)this.list[i*3+k]=indices[order[i]*3+k];
  this.count=Math.ceil(n/size);this.size=size*3;this.total=indices.length;this.most=most;this.boxes=new Float32Array(this.count*6);
  for(let b=0,o=0;b<this.count;b++,o+=6){const B=this.boxes;B[o]=B[o+1]=B[o+2]=Infinity;B[o+3]=B[o+4]=B[o+5]=-Infinity;for(let i=b*this.size;i<Math.min(this.total,(b+1)*this.size);i++)for(let k=0,p=this.list[i]*3;k<3;k++){const v=points[p+k];if(v-room<B[o+k])B[o+k]=v-room;if(v+room>B[o+3+k])B[o+3+k]=v+room;}}
  this.planes=new Float64Array(24);this.eye=new Float64Array(19).fill(NaN);this.from=new Uint32Array(this.count+1);this.to=new Uint32Array(this.count+1);this.runs=0;this.drawn=0;
 }
 /** What is seen with these sixteen numbers (from the net's own metres to the picture), of the picture's width only from left to right; sides: 6, or 4 without the near and the far one. True when it is another choice than the last time. */
 look(m,left=0,right=1,sides=6){
  const {eye}=this;let same=eye[16]===left&&eye[17]===right&&eye[18]===sides;for(let i=0;i<16;i++)if(eye[i]!==m[i]){eye[i]=m[i];same=false;}if(same)return false;eye[16]=left;eye[17]=right;eye[18]=sides;
  const {planes,boxes,from,to,count,size,total}=this;
  for(let i=0;i<sides;i++){
   const k=i>>1,s=i&1?-1:1,o=i*4,w=i===0&&left>0?1-2*(left-BESIDE):i===1&&right<1?2*(right+BESIDE)-1:1,a=w*m[3]+s*m[k],b=w*m[7]+s*m[4+k],c=w*m[11]+s*m[8+k],l=1/(Math.sqrt(a*a+b*b+c*c)||1);planes[o]=a*l;planes[o+1]=b*l;planes[o+2]=c*l;planes[o+3]=(w*m[15]+s*m[12+k])*l;
  }
  let runs=0;for(let b=0,o=0;b<count;b++,o+=6){
   let out=false;for(let p=0;p<sides*4;p+=4){const x=planes[p],y=planes[p+1],z=planes[p+2];if(x*boxes[o+(x>0?3:0)]+y*boxes[o+(y>0?4:1)]+z*boxes[o+(z>0?5:2)]+planes[p+3]<-EDGE){out=true;break;}}
   if(out)continue;const start=b*size,end=Math.min(total,start+size);if(runs>0&&to[runs-1]===start)to[runs-1]=end;else{from[runs]=start;to[runs++]=end;}
  }
  while(runs>this.most){let least=0;for(let i=1;i<runs-1;i++)if(from[i+1]-to[i]<from[least+1]-to[least])least=i;to[least]=to[least+1];for(let i=least+1;i<runs-1;i++){from[i]=from[i+1];to[i]=to[i+1];}runs--;}
  this.runs=runs;let drawn=0;for(let i=0;i<runs;i++)drawn+=to[i]-from[i];this.drawn=drawn/3;return true;
 }
}
const isLarge=mesh=>{const ball=mesh.getBoundingInfo?.().boundingSphere;return mesh.getTotalIndices()/3>=LARGE.triangles&&ball?.radius>=LARGE.metres;};
const C=new Float64Array(16);
// a, then b (Babylon's order: rows)
function times(a,b){for(let r=0;r<4;r++)for(let c=0;c<4;c++)C[r*4+c]=a[r*4]*b[c]+a[r*4+1]*b[4+c]+a[r*4+2]*b[8+c]+a[r*4+3]*b[12+c];return C;}

/** Cuts a large net. room: as above; sun(): the generator whose map is drawn now, or null (then all of it is drawn). Gives null where there is nothing to win or the engine cannot; then everything stays as it was. */
export function cutIntoPieces(mesh,{room=0,sun=null,...options}={}){
 const {geometry}=mesh,scene=mesh.getScene(),engine=scene.getEngine(),part=mesh.subMeshes?.[0];
 if(!on||mesh[RUNS]||engine.isWebGPU||!geometry||geometry.meshes.length!==1||mesh.subMeshes?.length!==1||mesh.skeleton||mesh.morphTargetManager||part.indexStart!==0||part.indexCount!==mesh.getTotalIndices()||!isLarge(mesh))return null;
 const pieces=new Pieces(mesh.getIndices(),mesh.getVerticesData('position'),{room,...options}),total=pieces.total,native=mesh._draw,counts=new Int32Array(pieces.most),offsets=new Int32Array(pieces.most),once=new Int32Array(pieces.most).fill(1);let several=null,asked=false,filled=-1;
 geometry.setIndices(pieces.list,mesh.getTotalVertices());
 // Where it stands: by itself, or as the one instance of a model of the map (its source is drawn for it).
 const placed=()=>mesh.instances.length===0?mesh.getWorldMatrix().m:mesh.instances.length===1?mesh.instances[0].getWorldMatrix().m:null;
 const fits=one=>on&&one.indexStart===0&&one.indexCount===total&&mesh.getTotalIndices()===total;
 function draw(one,copies=0){
  let world=null;if(fits(one)&&(world=placed())!==null){
   const dark=!engine.getColorWrite(),light=dark?sun?.()??null:null,m=dark?light?.getTransformMatrix().m??null:scene.getTransformMatrix().m;
   if(m!==null){
    if(pieces.look(times(world,m),dark?0:strip.from,dark?1:strip.to,dark?4:6))filled=-1;const {runs,from,to}=pieces;if(runs===0)return 0;
    if(!asked){asked=true;several=engine._gl?.getExtension?.('WEBGL_multi_draw')??null;}
    if(several===null||runs===1){for(let i=0;i<runs;i++)engine.drawElementsType(0,from[i],to[i]-from[i],copies);return pieces.drawn*3;}
    const gl=engine._gl,wide=geometry._indexBuffer.is32Bits;if(filled!==runs){filled=runs;for(let i=0;i<runs;i++){counts[i]=to[i]-from[i];offsets[i]=from[i]*(wide?4:2);}}
    const type=wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;engine.applyStates();engine._reportDrawCall();
    if(copies===0)several.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,type,offsets,0,runs);else several.multiDrawElementsInstancedWEBGL(gl.TRIANGLES,counts,0,type,offsets,0,once,0,runs);return pieces.drawn*3;
   }
  }
  engine.drawElementsType(0,one.indexStart,one.indexCount,copies);return one.indexCount;
 }
 mesh._draw=function(one,mode,many){if(mode!==0||many>1||this.forcedInstanceCount||this._unIndexed||!fits(one))return native.call(this,one,mode,many);this._internalMeshDataInfo._onBeforeDrawObservable?.notifyObservers(this);draw(one,many?1:0);return this;};
 const lost=engine.onContextRestoredObservable?.add(()=>{asked=false;several=null;filled=-1;});mesh.onDisposeObservable.addOnce(()=>{engine.onContextRestoredObservable?.remove(lost);several=null;});
 return mesh[RUNS]={draw,pieces};
}
/** For `sun` above: whose map is being drawn just now (shadow-depth-only.js); null: none that is known. */
export const sunDrawing=engine=>sunOf.get(engine._currentRenderTarget)??null;
