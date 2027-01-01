// The ground is drawn only where the lens looks (2026-12-30). Off: ?fast-squares=0 (or ?fast=0).
//
// The ground of a map is one net of 160 or 216 squares a side, 51,200 or 93,312 triangles, and all of them were sent to the graphics chip in every picture, also what lies behind the lens. Of the plains a phone held upright sees
// eight in a hundred, one that lies on its side twenty-six. A phone's chip works out every corner before it knows that nobody sees it, and one that draws in tiles keeps a note of every triangle besides.
//
// The net is taken as squares of eight by eight, and the list of its triangles on the chip is put in another order: square after square along Hilbert's curve, on which neighbours in the list are neighbours on the ground. What a lens
// sees is then a few long runs of that list (MOST of them; small gaps between two runs are drawn along with them), and it stays one draw where the browser knows a word for several runs of one list (WEBGL_multi_draw, both phones), else one for
// every run, with nothing changed in between. Inside a square a corner is worked out once for nearly all triangles round it, not twice as with rows as long as the map.
//
// The picture is the same to the last value: the same triangles with the same corners in the same turn, less those whose whole square lies beyond one side of what the lens sees. Asked with the numbers the chip will use at this very draw
// (scene.getTransformMatrix()), so it holds for whoever looks: the lens, the mirror in the water. While one strip of the kept land is drawn (kept-strip.js) only what lies in that strip is sent. The ground throws no shadow and is in no shadow map.
//
// mesh.getIndices() is what it was, in rows (ground-trodden.js, terrain-edit.js and the picking read it): only the chip's copy lies in the other order. If that copy is not ours any more (the list has been set anew, the graphics
// chip had lost everything), all of it is drawn until it is there again.
import {fastSwitch} from './fast-switch.js';
import {strip} from './v03/look/kept-strip.js';

// mesh[RUNS]: {draw(part,pieces)} what draw-lane.js does instead of one draw of the whole range. Babylon's own way comes here through mesh._draw. pieces: 0, or 1 where the ground is drawn as one instance of itself (it is in every map of
// the outdoors: scene-lighting.js registerMeshes gives everything that gets shadows a value for its instances).
export const RUNS=Symbol('of its triangles only those runs that the lens sees');
export const CELLS=8,MOST=8,MULTI_MOST=24;
const HALF=4;
// Metres that a square may lie beyond the edge before it is left out: far more than the chip's own rounding. BESIDE: the same for the two edges of a strip, as a share of the picture's width (some three to eight points).
const EDGE=.05,BESIDE=.004;
let on=fastSwitch('squares',value=>{on=value;});
let floorChunks=fastSwitch('floorchunks',value=>{floorChunks=value;});
export const floorChunksOn=()=>floorChunks;
export function setFloorChunks(value){floorChunks=!!value;}

/** The place of square (c,r) on Hilbert's curve through n by n of them, n a power of two. */
export function placeOnCurve(n,c,r){
 let d=0;for(let s=n>>1;s>0;s>>=1){const a=(c&s)>0?1:0,b=(r&s)>0?1:0;d+=s*s*((3*a)^b);if(b===0){if(a===1){c=n-1-c;r=n-1-r;}const t=c;c=r;r=t;}}
 return d;
}

/** A net of side by side corners in rows, two triangles to each of its squares (MeshBuilder.CreateGround), taken as squares of cells by cells. indices: its list; points: x, y, z of every corner. */
export class Squares{
 constructor(indices,points,{cells=CELLS,most=MOST}={}){
  const side=Math.round(Math.sqrt(points.length/3)),n=side-1,across=Math.ceil(n/cells);if(n<1||side*side*3!==points.length||indices.length!==n*n*6)throw new Error('not a net of rows');
  let wide=1,top=0;while(wide<across){wide*=2;top++;}
  this.indices=indices;this.side=side;this.cells=cells;this.across=across;this.most=most;this.top=top;this.count=wide*wide;
  // at: which square lies at each place of the curve (-1: none, the curve is wider than the net); first: where in the list its triangles begin
  this.at=new Int32Array(this.count).fill(-1);for(let r=0;r<across;r++)for(let c=0;c<across;c++)this.at[placeOnCurve(wide,c,r)]=r*across+c;
  this.first=new Uint32Array(this.count+1);let k=0;for(let d=0;d<this.count;d++){this.first[d]=k;const q=this.at[d];if(q>=0){const c=q%across,r=(q-c)/across;k+=(Math.min(n,(c+1)*cells)-c*cells)*(Math.min(n,(r+1)*cells)-r*cells)*6;}}this.first[this.count]=k;
  // The spaces they take (x, y, z from and to), and of four, sixteen .. neighbours together: on the curve these stand one after the other. base: where those of a step begin.
  this.base=[];let boxes=0;for(let l=0;l<=top;l++){this.base.push(boxes);boxes+=this.count>>2*l;}this.boxes=new Float32Array(boxes*6);this.measure(points);
  this.planes=new Float64Array(24);this.eye=new Float64Array(18).fill(NaN);
  // the runs: from and how many, in places of the list; runs of them, drawn triangles together
  this.from=new Uint32Array(this.count+1);this.to=new Uint32Array(this.count+1);this.runs=0;this.drawn=0;
 }
 /** The corners have been moved (terrain-edit.js). */
 measure(points){
  const {boxes,base,at,across,cells,side}=this,n=side-1;boxes.fill(-Infinity);for(let o=0;o<boxes.length;o+=6)boxes[o]=boxes[o+1]=boxes[o+2]=Infinity;
  for(let d=0;d<this.count;d++){
   const q=at[d],o=d*6;if(q<0)continue;const c=q%across*cells,r=(q-q%across)/across*cells;
   for(let j=r;j<=Math.min(n,r+cells);j++)for(let i=c;i<=Math.min(n,c+cells);i++)for(let k=0,p=(j*side+i)*3;k<3;k++,p++){if(points[p]<boxes[o+k])boxes[o+k]=points[p];if(points[p]>boxes[o+3+k])boxes[o+3+k]=points[p];}
  }
  for(let l=1;l<=this.top;l++)for(let i=0;i<this.count>>2*l;i++)for(let one=0;one<4;one++)for(let k=0,o=(base[l]+i)*6,p=(base[l-1]+i*4+one)*6;k<3;k++){if(boxes[p+k]<boxes[o+k])boxes[o+k]=boxes[p+k];if(boxes[p+3+k]>boxes[o+3+k])boxes[o+3+k]=boxes[p+3+k];}
  this.eye?.fill(NaN);
 }
 /** The list in the order of the curve, for the chip: every triangle with its three corners as they were. In a square two strips of HALF, the one down and the other up: whatever chip, it still knows the row before (0.68 to 0.8 corners
  *  worked out for a triangle; in rows as long as the map 1.0). */
 list(){
  const {indices,at,across,cells,side}=this,n=side-1,out=side*side>65535?new Uint32Array(indices.length):new Uint16Array(indices.length);let k=0;
  for(let d=0;d<this.count;d++){
   const q=at[d];if(q<0)continue;const c=q%across*cells,r=(q-q%across)/across*cells,right=Math.min(n,c+cells),down=Math.min(n,r+cells)-r;
   for(let s=c,up=false;s<right;s+=HALF,up=!up)for(let j=0;j<down;j++){const row=(up?r+down-1-j:r+j)*n;for(let i=(row+s)*6;i<(row+Math.min(right,s+HALF))*6;i++)out[k++]=indices[i];}
  }
  return out;
 }
 /** What is seen with these sixteen numbers (world to picture, Babylon's order), of the picture's width only from left to right (shares of it). True when it is another choice than the last time. */
 look(m,left=0,right=1){
  const {eye}=this;let same=eye[16]===left&&eye[17]===right;for(let i=0;i<16;i++)if(eye[i]!==m[i]){eye[i]=m[i];same=false;}if(same)return false;eye[16]=left;eye[17]=right;
  // The six sides of what is seen, their inside positive, in metres.
  const {planes,boxes,base,first,top,count,from,to}=this;
  for(let i=0;i<6;i++){
   // (of the two at the sides: where the strip begins and ends, -1 to 1 across the picture)
   const k=i>>1,s=i&1?-1:1,o=i*4,w=i===0&&left>0?1-2*(left-BESIDE):i===1&&right<1?2*(right+BESIDE)-1:1,a=w*m[3]+s*m[k],b=w*m[7]+s*m[4+k],c=w*m[11]+s*m[8+k],l=1/(Math.sqrt(a*a+b*b+c*c)||1);planes[o]=a*l;planes[o+1]=b*l;planes[o+2]=c*l;planes[o+3]=(w*m[15]+s*m[12+k])*l;
  }
  let runs=0,d=0,step=top;
  while(d<count){
   const size=1<<2*step,start=first[d],end=first[d+size];let out=start===end,whole=true;
   if(!out)for(let p=0,o=(base[step]+(d>>2*step))*6;p<24;p+=4){
    const a=planes[p],b=planes[p+1],c=planes[p+2],e=planes[p+3],x=a>0?3:0,y=b>0?4:1,z=c>0?5:2;
    if(a*boxes[o+x]+b*boxes[o+y]+c*boxes[o+z]+e<-EDGE){out=true;break;}
    if(whole&&a*boxes[o+3-x]+b*boxes[o+5-y]+c*boxes[o+7-z]+e<0)whole=false;
   }
   if(!out&&!whole&&step>0){step--;continue;}
   if(!out){if(runs>0&&to[runs-1]===start)to[runs-1]=end;else{from[runs]=start;to[runs++]=end;}}
   d+=size;while(step<top&&(d&(4<<2*step)-1)===0)step++;
  }
  // Not more runs than most: the smallest gaps are drawn along.
  while(runs>this.most){let least=0;for(let i=1;i<runs-1;i++)if(from[i+1]-to[i]<from[least+1]-to[least])least=i;to[least]=to[least+1];for(let i=least+1;i<runs-1;i++){from[i]=from[i+1];to[i]=to[i+1];}runs--;}
  this.runs=runs;let drawn=0;for(let i=0;i<runs;i++)drawn+=to[i]-from[i];this.drawn=drawn/3;return true;
 }
}

/** For the ground of a map (terrain-mesh.js). Gives null where the net is another one, the engine cannot or the address says no; then everything stays as it was. */
export function cutGround(mesh,options){
 const {geometry}=mesh,scene=mesh.getScene(),engine=scene.getEngine(),indices=mesh.getIndices(),points=mesh.getVerticesData('position'),side=Math.round(Math.sqrt((points?.length??0)/3));
 if(!on||mesh[RUNS]||engine.isWebGPU||!geometry||!indices||!side||mesh.subMeshes?.length!==1||side*side*3!==points.length||indices.length!==(side-1)*(side-1)*6)return null;
 const hasMulti=!!engine._gl?.getExtension?.('WEBGL_multi_draw');
 const wantMost=options?.most??(floorChunks&&hasMulti?MULTI_MOST:MOST);
 const squares=new Squares(indices,points,{...options,most:wantMost}),total=indices.length,cap=Math.max(squares.most,MULTI_MOST),counts=new Int32Array(cap),offsets=new Int32Array(cap),once=new Int32Array(cap).fill(1),native=mesh._draw;let ours=null,several=null,filled=-1;
 function lay(){
  // (after a lost context Babylon has laid the list in rows again)
  if(!geometry._indexBuffer||geometry.isDisposed?.())return;engine._releaseBuffer?.(geometry._indexBuffer);geometry._indexBuffer=ours=engine.createIndexBuffer(squares.list(),false,'ground, in squares');geometry._disposeVertexArrayObjects();
  several=engine._gl?.getExtension?.('WEBGL_multi_draw')??null;
  squares.most=options?.most??(floorChunks&&several?MULTI_MOST:MOST);
  squares.eye.fill(NaN);filled=-1;
 }
 const fits=part=>on&&part.indexStart===0&&part.indexCount===total&&geometry._indexBuffer===ours&&mesh.getWorldMatrix().isIdentity();
 /** The corners are bound. Gives how many places of the list were drawn. */
 function draw(part,pieces=0){
  if(!fits(part)){engine.drawElementsType(0,part.indexStart,part.indexCount,pieces);return part.indexCount;}
  if(squares.look(scene.getTransformMatrix().m,strip.from,strip.to))filled=-1;const {runs,from,to}=squares;if(runs===0)return 0;
  if(several===null||runs===1)for(let i=0;i<runs;i++)engine.drawElementsType(0,from[i],to[i]-from[i],pieces);
  else{
   const gl=engine._gl,wide=ours.is32Bits;if(filled!==runs){filled=runs;for(let i=0;i<runs;i++){counts[i]=to[i]-from[i];offsets[i]=from[i]*(wide?4:2);}}
   const type=wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;engine.applyStates();engine._reportDrawCall();
   if(pieces===0)several.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,type,offsets,0,runs);else several.multiDrawElementsInstancedWEBGL(gl.TRIANGLES,counts,0,type,offsets,0,once,0,runs);
  }
  return squares.drawn*3;
 }
 // Babylon's own way, whoever takes it (what draw-lane.js leaves to it, or all of it when that one is switched off).
 mesh._draw=function(part,mode,many){if(mode!==0||many>1||this.forcedInstanceCount||this._unIndexed||!fits(part))return native.call(this,part,mode,many);this._internalMeshDataInfo._onBeforeDrawObservable?.notifyObservers(this);draw(part,many?1:0);return this;};
 const back=engine.onContextRestoredObservable?.add(lay);mesh.onDisposeObservable.addOnce(()=>{engine.onContextRestoredObservable?.remove(back);ours=several=null;});
 lay();return mesh[RUNS]={draw,squares,measure(){squares.measure(mesh.getVerticesData('position'));}};
}
