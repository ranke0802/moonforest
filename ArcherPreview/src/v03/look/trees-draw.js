// Draws every tree, bush, fern and log of a map in five draws (trees-glsl.js says how; the wood within some twelve metres of the lens has a program of its own), and four more only while a tree gives way to the eye. This file keeps the lists: which trees the lens sees, in which weight each is drawn, near ones first.
// The form of a tree does not change with distance: all bunches at their own size, near and in the middle; its wood is one skin (trees-wood.js), drawn with every ring as far as NEAR_WOOD, with every second one beyond, and without
// its thin twigs past TWIGS, where they are finer than a pixel; under FAR_PIXELS of height one picture of the same tree (trees-far.js).
// From one to the next it goes by a dissolve of equal size within half a second: the new one comes in over the old one, which stays whole until then, so that nothing is ever half there.
// Per frame: one look at the camera; the lists are written again only when it has moved a quarter of a metre or turned a degree and a half, or while a tree changes or gives way. No objects are made.
// Lifetime: a field belongs to one visit of one map (dispose() frees its meshes and materials); its stock, the textures with the shapes, the painted cells and the far pages, is handed from map to map (trees-keep.js).
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {RawTexture2DArray} from '@babylonjs/core/Materials/Textures/rawTexture2DArray.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import '@babylonjs/core/Engines/Extensions/engine.alphaToCoverage.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {CARD,PATCH,PATCH_POINTS,ACROSS,ALONG} from './trees-grow.js';
import {CELL_SIZE,TEXTURE_WIDTH,CARDS_A_ROW,PATCHES_A_ROW,fromHalf} from './trees-library.js';
import {BARKS,DRESSES,FAR_STEPS,LEAF_BLOCK,TONES,WOOD_BLOCK,farFragment,farVertex,leafFragment,leafVertex,woodFragment,woodVertex} from './trees-glsl.js';
import {SIDES,UNDER,farLayout,farTextures,farTurn,sideOf} from './trees-far.js';
import {cardMesh} from './trees-cut.js';
import {BARK_TONES,dressForHour} from './trees-dress.js';
import * as options from './options.js';
import {RUNS} from '../../ground-squares.js';
import {strip} from './kept-strip.js';
import {fastSwitch} from '../../fast-switch.js';
import {groundLayOn,groundLayStats} from './ground-lay-fast.js';

const {min,max,sqrt,abs,ceil,floor}=Math;
const NEAR_STEPS=64,STEP=64;
// Seconds in which the crowns turn from one season to the next; in which a tree changes from one weight to the next.
export const TURN=2.5,CHANGE=.5;
// Under so many pixels of height a tree is its far picture (for a picture of 104 texels; others in proportion). Metres from the lens to the stem within which its wood has every ring, and past which its thin twigs are gone
// (they thin out over the six metres before). Past SLIM the wood has two sides where it had three, past LIMBS only the stem and the thick limbs are left. One goes back a little later than one came (BACK), so that nothing flickers at the border.
export const FAR_PIXELS=160,NEAR_WOOD=12,TWIGS=26,SLIM=24,LIMBS=36,BACK=1.12;
// The same for a tree that stands bare: there are no leaves before its thin wood, so it is drawn farther out, and the picture takes over sooner (a crown of twigs is a veil in it as well).
export const BARE=Object.freeze({twigs:36,limbs:60,pixels:215});
// Radius (m at size 1) at which the thick limbs end when the thinner ones are not drawn, and the thinner ones without the twigs; the four that occur (trees-grow.js timber: shape.limb, shape.bole). There the wood runs out into a point instead of a cut.
export const ENDS=Object.freeze([.030,.046,.060,.085]);const BIG=new Set(['oak','lime','beech','sick']);
// The group in which the veil is drawn: after everything else, over the same depth.
const VEIL_GROUP=1;
// ?fast-order=0 (and while the page runs, moonforestQA.fast('order',false)): the wood always before the leaves (TreeField.arrange).
let leavesFirst=fastSwitch('order',value=>{leavesFirst=value;});
/** Shares of the four things a tree can be drawn with, at a level between 0 (near) and 2 (far): twigs and all, fewer twigs, bunches, picture. The one that comes is whole before the one that goes begins to go. */
export function sharesAt(level,out){
 const l=level;out[0]=l<=.5?1:l<1?2-2*l:0;out[1]=l<=0||l>=2?0:l<.5?2*l:l<=1.5?1:4-2*l;out[2]=l<=1.5?1:l<2?4-2*l:0;out[3]=l<=1?0:l<1.5?2*(l-1):1;return out;
}
// How far the limbs run out into a point (0..1), and at which of the four radii, in one number for the shader.
const ends=(much,at)=>{const m=Math.round(max(0,min(1,much))*15);return m?m+16*at:0;};
// How bare the land stands (trees-glsl.js trBare): in autumn the cherries alone, in winter all that shed their leaves. The gate of the village in the third act of chapter 2 needs the first ("지금은 가지만 있지만요").
export const howBare=season=>season==='winter'?2:season==='autumn'?1:0;
// Near the lens the wood in a crown lies up to a hand's breadth deeper than it is, in spots like leaves (trees-glsl.js woodFragment, own). A program that says its own depth takes the chip's early test away: it works out all of that
// wood, hidden or not (under the first cherries of the plains 160 % of the picture for 2 % that stay). But only limbs thicker than six centimetres and above two metres ever do it, and only where there are leaves: all other wood goes
// into a list without. DEEP: from where on, metres (height, radius), a hair below what the program says.
// ?fast-wooddepth=0: all near wood says its own depth. ?fast-wood=0: its programs read everything everywhere (woodFragment, lean). Both can be turned while the page runs (moonforestQA.fast).
export const DEEP=Object.freeze({high:1.999,thick:.0299});
let split=fastSwitch('wooddepth',value=>{split=!!value;}),lean=fastSwitch('wood',value=>{lean=!!value;});
const CHERRY=6,isBare=(s,t,how)=>s.wn>0&&(how===2||how===1&&t.dress===CHERRY);
// (as trees-glsl.js trBare says it, by the dress alone)
const standsBare=(dress,how)=>how===2?dress<5||dress===6||dress===7||dress===9:how===1&&dress===CHERRY;
const WORLD=['world0','world1','world2','world3'];
const mesh_=(name,scene,p,i)=>{const m=new Mesh(name,scene),d=new VertexData();d.positions=p;d.indices=i;d.applyToMesh(m);return m;};
function leafMesh(name,scene){const {p,i}=cardMesh(LEAF_BLOCK);return mesh_(name,scene,p,i);}
// every: 1 all rings of a patch, 2 every second one; slim: two strips across it instead of three
function woodMesh(name,scene,every=1,slim=false){
 const across=slim?[0,1,3]:[0,1,2,3];
 const p=[],i=[];for(let k=0;k<WOOD_BLOCK;k++){const o=k*PATCH_POINTS;for(let q=0;q<PATCH_POINTS;q++)p.push(q,k,0);
  for(let y=0;y<ALONG;y+=every)for(let x=0;x<across.length-1;x++){const r=o+y*(ACROSS+1),a=r+across[x],b=r+across[x+1],c=a+every*(ACROSS+1),e=b+every*(ACROSS+1);i.push(a,b,e,a,e,c);}}
 return mesh_(name,scene,p,i);
}
function farMesh(name,scene){const p=[],i=[];for(let y=0;y<=FAR_STEPS;y++){p.push(-1,y/FAR_STEPS,0,1,y/FAR_STEPS,0);if(y){const o=y*2;i.push(o-2,o-1,o+1,o-2,o+1,o);}}return mesh_(name,scene,p,i);}
function floats(scene,half,perRow,each){
 // whole rows of half floats, read by number (no filtering)
 const n=half.length/each,rows=max(1,ceil(n/perRow)),data=new Uint16Array(TEXTURE_WIDTH*rows*4);
 for(let r=0;r<rows;r++){const from=r*perRow*each;data.set(half.subarray(from,min(half.length,from+perRow*each)),r*TEXTURE_WIDTH*4);}
 const t=RawTexture.CreateRGBATexture(data,TEXTURE_WIDTH,rows,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;return {texture:t,bytes:data.byteLength};
}
// While one strip of the kept land is drawn (kept-strip.js: two or three of them, one in every picture as long as the lens rests) only the rows that reach into it are sent. For that they stand in an order: those that lie in the first strip
// alone, in the first and the second, in all, in the second alone, in the second and the third, in the third; within each near ones first as ever. So the rows of a strip stand together (of the third in two pieces), and it is drawn from the
// row at which they begin. In a picture that is drawn whole nothing of this is done. side: in which strips each row lies, one bit for each; PLACE: where in the order.
const PLACE=Uint8Array.from([2,0,3,1,5,2,4,2]),ORDER=[1,3,7,2,6,4],WAIT=40;let spare=new Float32Array(0);
// One list of instances: its rows, how many are written, and the views that send only those (made once).
class Rows{
 constructor(mesh,most,field){
  this.side=new Uint8Array(most);this.begins=new Int32Array(ORDER.length+1);this.field=field;this.sent=0;
  // what the lane and Babylon do instead of one draw of all rows
  const native=mesh._draw;mesh[RUNS]={draw:(part,pieces)=>this.draw(part,pieces)};mesh._draw=function(part,mode,many){if(mode!==0||!many||strip.from===0&&strip.to===1)return native.call(this,part,mode,many);this._internalMeshDataInfo._onBeforeDrawObservable?.notifyObservers(this);this[RUNS].draw(part,many);return this;};
  this.mesh=mesh;this.most=most;this.data=new Float32Array(most*16);this.n=0;this.prevN=-1;this.prevData=null;this.prevRes=null;this.views=Array.from({length:ceil(most/STEP)},(_,i)=>this.data.subarray(0,min(most,(i+1)*STEP)*16));mesh.thinInstanceSetBuffer('matrix',this.data,16,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);}
 /** Puts the rows into the order of the strips. */
 sort(){
  const {side,begins,data,n}=this;begins.fill(0);if(!n)return;for(let i=0;i<n;i++)begins[PLACE[side[i]]+1]++;for(let k=1;k<begins.length;k++)begins[k]+=begins[k-1];
  if(spare.length<n*16)spare=new Float32Array(this.most*16);const at=this.at??=new Int32Array(ORDER.length);for(let k=0;k<at.length;k++)at[k]=begins[k];
  for(let i=0;i<n;i++){const to=at[PLACE[side[i]]]++*16,from=i*16;for(let k=0;k<16;k++)spare[to+k]=data[from+k];}data.set(spare.subarray(0,n*16));
 }
 /** Draws all rows, or those of the strip that is being drawn. Gives how many places of the list of corners went to the chip. */
 draw(part,pieces){
  const {mesh,field,begins}=this,engine=mesh.getEngine();let a=0,b=pieces,c=0,d=0;
  if(strip.from!==0||strip.to!==1){
   // (which of how many. If the rows do not stand in that order yet, all are drawn, and they are put into it for the next picture)
   const many=Math.round(1/(strip.to-strip.from)),one=Math.round(strip.from*many);field.strips(many);
   if(field.cut===many&&pieces===this.n&&one<many&&typeof engine._gl?.vertexAttribPointer==='function'){
    if(one===0)b=begins[3];else if(one===1){a=begins[1];b=begins[5];}
    // (of the third strip in two pieces; what lies between them is drawn along when it is little)
    else{a=begins[2];b=begins[3];c=begins[4];d=begins[6];if(c-b<24){b=d;c=d=0;}}
   }
  }
  if(b>a){if(a>0)this.begin(a);engine.drawElementsType(0,part.indexStart,part.indexCount,b-a);}if(d>c){this.begin(c);engine.drawElementsType(0,part.indexStart,part.indexCount,d-c);}if(a>0||d>c)this.begin(0);
  this.sent=b-a+d-c;return part.indexCount*this.sent;
 }
 // The four rows of the matrices begin with this one, in the array of corners that is bound.
 begin(row){
  const {mesh}=this,engine=mesh.getEngine(),gl=engine._gl,effect=engine._currentEffect,buffer=mesh.getVertexBuffer('world0').getBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer.underlyingResource);engine._currentBoundBuffer[gl.ARRAY_BUFFER]=buffer;
  for(let i=0;i<4;i++){const at=effect.getAttributeLocationByName(WORLD[i]);if(at>=0)gl.vertexAttribPointer(at,4,gl.FLOAT,false,64,row*64+i*16);}
 }
 send(){const {mesh,n,data}=this;mesh.thinInstanceCount=n;if(mesh.isEnabled(false)!==n>0)mesh.setEnabled(n>0);if(!n){this.prevN=0;return;}
  if(groundLayOn()){
   const res=mesh.getVertexBuffer?.('world0')?.getBuffer?.()?.underlyingResource??null,len=n*16;
   if(res&&res===this.prevRes&&this.prevN===n&&this.prevData&&this.prevData.length>=len){
    const prev=this.prevData;let i=0;while(i<len&&prev[i]===data[i])i++;
    if(i===len){groundLayStats.treeBufSkips=(groundLayStats.treeBufSkips??0)+1;return;}
   }
   groundLayStats.treeBufUploads=(groundLayStats.treeBufUploads??0)+1;
   if(res){if(!this.prevData||this.prevData.length<len)this.prevData=new Float32Array(min(this.most,ceil(n/STEP)*STEP)*16);this.prevData.set(data.subarray(0,len));this.prevN=n;this.prevRes=res;}
   else{this.prevN=-1;this.prevRes=null;}
  }else{this.prevN=-1;this.prevRes=null;}
  mesh.thinInstancePartialBufferUpdate('matrix',this.views[min(this.views.length-1,ceil(n/STEP)-1)],0);
 }
}
// The balls round all blocks (trees-blocks.js) in one list, metres at size 1, and in every shape where its own begin: b0 leaves, bt winter's sprays, bw wood (-1: none). Null where the file has none: then every tree is sent whole.
function ballsOf(shapes){
 if(!shapes.every(s=>s.balls))return null;const all=[],put=list=>{const at=all.length/4;for(const v of list)all.push(v/100);return list.length?at:-1;};
 for(const s of shapes){s.b0=put(s.balls.leaf);s.bt=put(s.balls.twig);s.bw=put(s.balls.wood);s.o0=nearFirst(s.balls.leaf);s.ot=nearFirst(s.balls.twig);}return new Float32Array(all);
}
// How high and how thick every block of wood is at its most (m at size 1), by the number of its ball: DEEP. (Half floats above nought stand in the order of their numbers.)
function mostOf(shapes,wood,balls){
 if(!balls)return null;const most=new Float32Array(balls.length/2);
 for(const s of shapes)if(s.bw>=0){const [from,n]=s.wood[0];for(let k=0;k*WOOD_BLOCK<n;k++){
  let high=0,thick=0;for(let o=(from+k*WOOD_BLOCK)*PATCH,end=o+WOOD_BLOCK*PATCH;o<end;o+=PATCH/PATCH_POINTS){const y=wood[o+1],r=wood[o+11];if(y<0x7c00&&y>high)high=y;if(r<0x7c00&&r>thick)thick=r;}
  most[(s.bw+k)*2]=fromHalf(high);most[(s.bw+k)*2+1]=fromHalf(thick);}}
 return most;
}
// In a crown, too, near ones first: what stands before hides what stands behind, and the chip leaves it out before it has painted it (counted by ground-cache at the cherry road: the leaves' program runs for 72 of a hundred dots of the
// picture instead of 98). For each of TURNS ways to look at a tree, a step of its own turn, the numbers of its blocks from the near side to the far one; worked out once.
const TURNS=16,turnOf=(x,z,yaw)=>{const a=(Math.atan2(z,x)+yaw)/(2*Math.PI)*TURNS;return (Math.round(a)%TURNS+TURNS)%TURNS;};
function nearFirst(balls){
 const n=balls.length/4,out=new Uint8Array(n*TURNS);if(n>255)return null;for(let q=0;q<TURNS;q++){const a=q/TURNS*2*Math.PI,x=Math.cos(a),z=Math.sin(a),at=k=>balls[k*4]*x+balls[k*4+2]*z;out.set(Array.from({length:n},(_,k)=>k).sort((a,b)=>at(b)-at(a)||a-b),q*n);}return out;
}
// The address: fast-blocks=0 (or fast=0): every tree whole, as until 2026-12-30. (Read here: the lab's page has no fast-switch.js.)
const refused=()=>{try{const q=new URLSearchParams(globalThis.location?.search??'');return q.get('fast')==='0'||q.get('fast-blocks')==='0';}catch{return false;}};
const TEXTS={leaf:[leafVertex,leafFragment],wood:[woodVertex,woodFragment],near:[l=>woodVertex(l,true),l=>woodFragment(l,true)],woodFull:[woodVertex,l=>woodFragment(l,false,false)],nearFull:[l=>woodVertex(l,true),l=>woodFragment(l,true,false)],far:[farVertex,farFragment]};
/** What all maps share: the shapes as numbers, the painted cells and the far pages, on the chip once. */
export class TreeStock{
 // bare: how bare the trees stand in the far pictures it was given (howBare); ask: fetches the others (trees-keep.js)
 constructor({scene,library,cells,far=null,bare=0,ask=null}){
  const cards=floats(scene,library.cards,CARDS_A_ROW,CARD),wood=floats(scene,library.wood,PATCHES_A_ROW,PATCH);cards.texture.name='look-trees-cards';wood.texture.name='look-trees-points';
  const paint=new RawTexture2DArray(cells.data,CELL_SIZE,CELL_SIZE,cells.layers,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);paint.name='look-trees-cells';paint.wrapU=paint.wrapV=Texture.WRAP_ADDRESSMODE;paint.anisotropicFilteringLevel=2;
  const page=far?farTextures(scene,far):null;const balls=ballsOf(library.shapes);Object.assign(this,{library:{shapes:library.shapes,cardCount:library.cardCount,patchCount:library.patchCount,balls,most:mostOf(library.shapes,library.wood,balls)},cards:cards.texture,wood:wood.texture,paint,page,layout:far?farLayout(library.shapes):null,bare,ask,asked:bare,disposed:false});
  this.textures=[cards.texture,wood.texture,paint,...(page?[page.shade,page.way]:[])];this.bytes=cards.bytes+wood.bytes+Math.round(cells.data.byteLength*4/3)+(page?.bytes??0);
 }
 /** The far pictures of the other half of the year are fetched when they are needed for the first time, and put where these are. */
 turn(bare){
  if(!this.page||!this.ask||this.asked===bare)return;this.asked=bare;
  this.ask(bare).then(far=>{if(this.disposed||this.asked!==bare||!far)return;farTurn(this.page,far);this.bare=bare;}).catch(error=>{console.warn('[MoonForest look] trees: far pictures',error);});
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const t of this.textures)t.dispose();this.textures=[];}
}
export class TreeField{
 /** far: what loadFar() gave (or null: then every tree is drawn whole at any distance). pixels: FAR_PIXELS; near: NEAR_WOOD. */
 constructor({scene,light,stock=null,library,cells,far=null,season=()=>'summer',bloom=()=>false,most=1536,pixels=FAR_PIXELS,near=NEAR_WOOD}){
  this.owned=!stock;stock??=new TreeStock({scene,library,cells,far});const {cards,wood,paint,page}=stock;this.stock=stock;this.layout=stock.layout;this.bytes=stock.bytes;
  this.scene=scene;this.light=light;this.library=stock.library;this.season=season;this.bloom=bloom;this.trees=[];this.disposed=false;this.pixels=pixels;this.near=near;
  // blocks: only those of a tree that lie in the picture are sent (trees-blocks.js); here: the tree that is being written down, as within() needs it
  this.blocks=!!stock.library.balls&&!refused();this.here={part:false,x:0,y:0,z:0,cos:1,sin:0,size:1,wide:1,big:1,odd:0,lift:0,knee:1.4,sunk:0,slack:0};this.front=new Float64Array(4);
  // cut: for how many strips the rows stand in order now (0: none); want: how many are drawn; idle: pictures since the last strip; edges: the planes between them; mask: in which strips the thing lies that was asked last, whole: the tree
  this.cut=0;this.want=0;this.idle=0;this.turn=0;this.edges=new Float64Array(8);this.mask=7;this.whole=7;
  this.tones=new Float32Array(TONES*DRESSES*3);this.aim=new Float32Array(this.tones.length);this.before=new Float32Array(this.tones.length);this.turned=1;this.barks=new Float32Array((BARKS+1)*BARK_TONES*3);this.on=new Vector4(1,1,1,3);this.who=new Vector4(0,-99,0,.62);this.seasonal=new Vector4(0,0,0,0);
  this.stood=new Float32Array(64);for(let k=0;k<4;k++)for(let i=0;i<16;i++)this.stood[k*16+i]=i%5===0?1:0;
  // (as program-queue.js: the page of the phones has none)
  scene.getEngine()._gl?.getExtension?.('EXT_conservative_depth');
  // Babylon cuts the text at every semicolon, those in a remark too: remarks go first.
  const engine=scene.getEngine(),bare=text=>text.replace(/\/\/[^\n]*/g,''),made={},texts=kind=>made[kind]??={vertexSource:bare(TEXTS[kind][0](light.glsl)),fragmentSource:bare(TEXTS[kind][1](light.glsl))};
  this.materials=[];
  // way: 0 as it stands, 1 its depth alone, 2 the colour of the veil over that depth. The three of a kind share one program.
  const make=(name,kind,way)=>{
   const m=new ShaderMaterial(name,scene,texts(lean||kind!=='wood'&&kind!=='near'?kind:kind+'Full'),{attributes:['position'],uniforms:['viewProjection','lkWind','trOn','trWho','trFell','trVeil','trTones','trBarks','trSeason','trPage',...light.names],samplers:[kind==='leaf'?'trCards':kind==='far'?'trFar':'trWood',kind==='far'?'trFarWay':'trCells',...light.samplers],...(way?{needAlphaBlending:true}:{needAlphaTesting:true})});
   light.wear(m);m.backFaceCulling=false;
   // several samples a pixel here: the chip writes a share of them; in a mirror's picture with one sample whole pixels are left out
   m.onBindObservable.add(()=>{const many=engine.currentSampleCount>1;m.getEffect()?.setFloat2('trVeil',way,many?1:0);engine.setAlphaToCoverage(many&&way<2);});
   if(way===1){m.disableColorWrite=true;m.forceDepthWrite=true;m.alphaMode=Constants.ALPHA_DISABLE;}
   if(way===2){m.disableDepthWrite=true;m.depthFunction=Constants.EQUAL;m.alphaMode=Constants.ALPHA_COMBINE;}
   m.setVector4('trOn',this.on);m.setVector4('trWho',this.who);m.setVector4('lkWind',light.sun.wind);m.setVector4('trSeason',this.seasonal);m.setArray3('trTones',this.tones);m.setArray3('trBarks',this.barks);m.setArray4('trFell',this.stood);
   if(kind==='far'){m.setTexture('trFar',page.shade);m.setTexture('trFarWay',page.way);m.setVector4('trPage',this.pageAt=new Vector4(stock.bare,1/this.layout.width,1/this.layout.height,UNDER));}
   else{m.setTexture(kind==='leaf'?'trCards':'trWood',kind==='leaf'?cards:wood);m.setTexture('trCells',paint);}
   this.materials.push(m);return m;};
  const list=(name,kind,way,most,order=0,share=null)=>{
   const mesh=kind==='leaf'?leafMesh(name,scene):kind==='far'?farMesh(name,scene):woodMesh(name,scene,kind==='wood'&&!way&&!/close/.test(name)?2:1,/far/.test(name));mesh.material=share??make(name,kind,way);mesh.isPickable=false;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={lookPart:'trees'};
   if(way){mesh.renderingGroupId=VEIL_GROUP;mesh.alphaIndex=order;}mesh.onAfterRenderObservable.add(()=>engine.setAlphaToCoverage(false));return new Rows(mesh,most,this);};
  // (which of them is drawn first: arrange())
  this.fine=list('look-trees-wood-near','near',0,1536);this.close=list('look-trees-wood-close','wood',0,1536,0,make('look-trees-wood','wood',0));this.wood=list('look-trees-wood','wood',0,4096,0,this.close.mesh.material);this.slim=list('look-trees-wood-far','wood',0,4096,0,this.wood.mesh.material);this.leaf=list('look-trees-leaves','leaf',0,most);this.card=page?list('look-trees-far','far',0,768):null;
  // (?fast-wood turned while the page runs: the two other programs are made when they are asked for first, and take the places and the numbers of these)
  this.lean=lean;this.split=split;const pairs={[lean]:[this.fine.mesh.material,this.wood.mesh.material]};
  this.turnWood=()=>{const had=pairs[this.lean],now=pairs[lean]??=[make('look-trees-wood-near','near',0),make('look-trees-wood','wood',0)];now.forEach((m,i)=>{const n=m.uniqueId;m.uniqueId=had[i].uniqueId;had[i].uniqueId=n;});this.lean=lean;this.fine.mesh.material=now[0];for(const r of [this.close,this.wood,this.slim])r.mesh.material=now[1];};
  // the veil: both depths, then both colours
  this.veil=[list('look-trees-veil-leaves-depth','leaf',1,192,1),list('look-trees-veil-wood-depth','wood',1,384,2),list('look-trees-veil-leaves','leaf',2,192,3),list('look-trees-veil-wood','wood',2,384,4)];
  scene.setRenderingAutoClearDepthStencil?.(VEIL_GROUP,false,false,false);
  this.eye=[1e9,0,0];this.way=[0,0,0];this.dirty=true;this.shown=false;this.sent={trees:0,leaves:0,wood:0,far:0,veiled:0,triangles:0};this.stamp=-1;this.lit=[-1,-1,-1,-1,-1,-1];this.worn='';this.planes=new Float64Array(24);this.shares=[0,0,0,0];this.pass=0;this.step=0;this.px=0;
  // The place and the view of this very frame are known here, and nothing has been chosen yet.
  this.observer=scene.onBeforeCameraRenderObservable.add(camera=>{if(camera===scene.activeCamera)this.choose(camera);});
 }
 /** Which is drawn first, leaves or wood. The picture is the same, depth decides; but what is thrown away in parts, as both are, a phone's chip cannot sort by itself: whatever comes first is worked out under what comes later for nothing,
  *  and a dot of wood reads eight pictures where one of leaves reads one. Counted with the game's own lens, thirteen metres behind her under the first cherries of the plains (gc/trees/first.py, squares of 2x2 dots, of a hundred of the
  *  picture): wood 119 before the leaves, 27 after them; leaves 131 and 134. In winter it is the other way round: a bare spray hides nothing, a limb does.
  *  Babylon draws the things of one list by the number of their material (RenderingGroup.PainterSortCompare), so the three hand their numbers round among themselves, and nothing else changes its place: what comes before all trees
  *  (houses and their ink, which has no depth of its own) and after them (their far pictures) stays there. */
 arrange(bare){
  const first=leavesFirst&&bare<2;if(this.first===first)return;this.first=first;
  const row=[this.fine,this.wood,this.leaf].map(r=>r.mesh.material),ids=row.map(m=>m.uniqueId).sort((a,b)=>a-b);if(first)row.unshift(row.pop());row.forEach((m,i)=>{m.uniqueId=ids[i];});
 }
 get meshes(){return [this.leaf,this.wood,this.slim,this.fine,this.close,...(this.card?[this.card]:[]),...this.veil].map(r=>r.mesh);}
 /** list: [{shape (number in the library), x,y,z, yaw, size, lift (metres the crown is raised), wide (crown), girth (stem), tint:[r,g,b], phase, dress, bark, veil:0..1 (1: whole), none, cut}]; the rows stay the caller's: change them and call touch(). */
 setTrees(list){
  this.trees=list;const n=list.length;this.order=new Int32Array(n);this.half=new Uint8Array(n);this.dist=new Float32Array(n);this.slots=new Int32Array(NEAR_STEPS+1);
  for(let i=0;i<n;i++){const t=list[i],s=this.library.shapes[t.shape];t.lift??=0;t.wide??=1;t.girth??=1;t.veil??=1;t.cut??=0;t.level??=0;t.goal??=0;t.pass??=-9;t.side??=0;t.was??=0;t.turned??=1;t.middle=t.y+t.lift+(s.top*.55)*t.size;t.ball=max(s.reach*t.wide,s.top*.5)*t.size+.6;}
  this.dirty=true;
 }
 touch(){this.dirty=true;}
 /** On or off as a whole; what is built stays. */
 set visible(on){this.shown=on;this.dirty=true;if(!on)for(const m of this.meshes)m.setEnabled(false);}
 /** Builds the programs without holding a frame up; nothing of the field is drawn before show is set.
  *  (A list without a single row counts as one without rows, and that is another program than the one it is drawn with: each has one row while its program is asked for. Until 2026-12-30 every program of the trees was built twice, the
  *  second time in the first picture. The ground had the same fault, and there one saw it: ground-cover.js.)
  *  A driver that does not take the lean text of the wood (its word about the depth is a rare one) gets the full one: better slower than no wood. */
 prepare(){return Promise.all(this.meshes.map(async mesh=>{const had=mesh.thinInstanceCount,build=()=>mesh.material.forceCompilationAsync(mesh,{useInstances:true});if(!had)mesh.thinInstanceCount=1;const asked=mesh.material;try{await build().catch(error=>{if(mesh.material!==asked)return build();if(!this.lean||![this.fine,this.close,this.wood,this.slim].some(r=>r.mesh===mesh))throw error;console.warn('[MoonForest look] trees: the wood with its full program',error);lean=false;this.turnWood();return build();});}finally{if(!had&&!mesh.isDisposed()&&!mesh.isEnabled(false))mesh.thinInstanceCount=0;}}));}
 /** How the felled ones lie (trees-fall.js): four times four rows of a matrix, as plain numbers. */
 fell(numbers){for(const m of this.materials)m.setArray4('trFell',numbers);}
 /** Told at every draw of a strip: how many there are of them. */
 strips(many){this.idle=0;if(this.want!==many){this.want=many>1&&many<4?many:0;this.dirty=true;}}
 // In which strips something lies: its middle and how far it reaches, in metres.
 lies(x,y,z,r){
  const e=this.edges,a=e[0]*x+e[1]*y+e[2]*z+e[3];if(this.cut===2)return (a<r?1:0)|(a>-r?2:0);const b=e[4]*x+e[5]*y+e[6]*z+e[7];return ((a<r?1:0)|(a>-r&&b<r?2:0)|(b>-r?4:0))||7;
 }
 choose(camera){
  if(this.disposed||!this.shown||!this.trees.length)return;
  // (nobody draws strips any more: near ones first again)
  if(this.want&&++this.idle>WAIT){this.want=0;this.dirty=true;}
  const m=this.scene.getTransformMatrix().m,e=camera.globalPosition,eye=this.eye,way=this.way,moved=abs(e.x-eye[0])+abs(e.y-eye[1])+abs(e.z-eye[2]);
  const l=sqrt(m[3]*m[3]+m[7]*m[7]+m[11]*m[11])||1,wx=m[3]/l,wy=m[7]/l,wz=m[11]/l,turned=abs(wx-way[0])+abs(wy-way[1])+abs(wz-way[2]);
  // pixels a metre has at a metre's distance
  const px=this.scene.getEngine().getRenderHeight(true)*.5*abs(this.scene.getProjectionMatrix().m[5]);
  if(!this.dirty&&moved<.25&&turned<.026&&abs(px-this.px)<this.px*.02)return;
  // a cut of the camera changes nothing by halves
  const jump=moved>7||abs(px-this.px)>this.px*.3,step=this.step/CHANGE;this.step=0;this.px=px;this.pass++;
  this.dirty=false;eye[0]=e.x;eye[1]=e.y;eye[2]=e.z;way[0]=wx;way[1]=wy;way[2]=wz;
  const p=this.planes;for(let i=0;i<4;i++){const c=i>>1,sign=i&1?-1:1;let a=m[3]+sign*m[c],b=m[7]+sign*m[4+c],d=m[11]+sign*m[8+c],w=m[15]+sign*m[12+c];const k=1/(sqrt(a*a+b*b+d*d)||1);p[i*4]=a*k;p[i*4+1]=b*k;p[i*4+2]=d*k;p[i*4+3]=w*k;}
  this.cut=this.want;for(let j=1;j<this.cut;j++){const at=2*j/this.cut-1,o=j*4-4,a=m[0]-at*m[3],b=m[4]-at*m[7],d=m[8]-at*m[11],k=1/(sqrt(a*a+b*b+d*d)||1),g=this.edges;g[o]=a*k;g[o+1]=b*k;g[o+2]=d*k;g[o+3]=(m[12]-at*m[15])*k;}
  const trees=this.trees,dist=this.dist,order=this.order,half=this.half,shapes=this.library.shapes,limit=this.limit??1e9;let n=0;const f=this.front;f[0]=wx;f[1]=wy;f[2]=wz;f[3]=-(wx*e.x+wy*e.y+wz*e.z);
  for(let i=0;i<trees.length;i++){
   const t=trees[i],dx=t.x-e.x,dy=t.middle-e.y,dz=t.z-e.z,d=sqrt(dx*dx+dy*dy+dz*dz);dist[i]=1e9;
   if(t.none||t.veil<=.004||d-t.ball>limit||t.last&&d>t.last)continue;const r=t.ball+.5+d*.035,ahead=wx*dx+wy*dy+wz*dz;let out=false,some=ahead<r;
   for(let k=0;k<4;k++){const q=p[k*4]*t.x+p[k*4+1]*t.middle+p[k*4+2]*t.z+p[k*4+3];if(q<-r){out=true;break;}if(q<r)some=true;}
   if(out||ahead<-r)continue;dist[i]=d;half[i]=some?1:0;n++;
  }
  // near ones first (in steps of three metres): what stands before hides what stands behind, and the chip leaves it out
  const slots=this.slots;slots.fill(0);for(let i=0;i<trees.length;i++)if(dist[i]<1e8)slots[min(NEAR_STEPS,(dist[i]/3|0)+1)]++;
  for(let i=1;i<=NEAR_STEPS;i++)slots[i]+=slots[i-1];for(let i=0;i<trees.length;i++)if(dist[i]<1e8)order[slots[min(NEAR_STEPS-1,dist[i]/3|0)]++]=i;
  const {leaf,wood,slim,fine,close,card,veil,shares}=this,how=floor(this.seasonal.w/4);leaf.n=wood.n=slim.n=fine.n=close.n=veil[0].n=veil[1].n=0;if(card)card.n=0;let moving=false,veiled=0;
  for(let i=0;i<n;i++){
   const t=trees[order[i]],s=shapes[t.shape],d=dist[order[i]],L=card&&!t.cut?this.layout.list[t.shape]:null,dx=t.x-e.x,dz=t.z-e.z,from=s.wood[0][0],every=s.wood[0][1],limbs=s.wood[1][1],thick=s.wood[2][1];
   // which weight it should have, and how far it is on the way there
   const bare=isBare(s,t,how),high=s.top*t.size*px/d,least=L?this.pixels*(bare?BARE.pixels/FAR_PIXELS:1)*L.tall/104:0,was=t.goal;let goal=1;if(high<least*(was===2?BACK:1))goal=2;else if(dx*dx+dz*dz<this.near*this.near*(was===0?BACK*BACK:1))goal=0;
   this.turn=turnOf(-dx,-dz,t.yaw);this.stand(t,s,d,half[order[i]]===1||this.cut>0);if(this.cut)this.whole=this.lies(t.x,t.middle,t.z,t.ball+.5+d*.035);
   if(jump||t.pass<this.pass-1)t.level=goal;t.pass=this.pass;t.goal=goal;if(t.level!==goal){const k=goal-t.level;t.level=abs(k)<=step?goal:t.level+(k>0?step:-step);if(t.level!==goal)moving=true;}
   if(t.veil<.996){veiled++;this.putLeaves(veil[0],t,s,t.veil);this.putWood(veil[1],t,from,every,t.veil,s.bw);continue;}
   sharesAt(t.level,shares);
   // what is soft and small ends some way off: it fades there
   const fade=t.last?min(1,(t.last-d)/6):1;
   if(shares[2]>0)this.putLeaves(leaf,t,s,shares[2]*fade);if(shares[0]>0)this.putNear(t,s,from,every,shares[0]*fade,standsBare(t.dress,how));
   if(shares[1]>0){
    const away=sqrt(dx*dx+dz*dz),rows=away<SLIM?wood:slim,all=shares[1]*fade,some=max(0,min(1,((bare?BARE.limbs:LIMBS)-away)/8))*all,thin=max(0,min(1,((bare?BARE.twigs:TWIGS)-away)/6))*all,big=BIG.has(s.kind)?1:0;
    this.putWood(rows,t,from,thick,all,s.bw,limbs>thick?ends(1-some/all,2+big):0);if(some>.02&&limbs>thick)this.putWood(rows,t,from+thick,limbs-thick,some,s.bw+thick/WOOD_BLOCK,every>limbs?ends(1-thin/all,big):0);if(thin>.02&&every>limbs)this.putWood(rows,t,from+limbs,every-limbs,thin,s.bw+limbs/WOOD_BLOCK);}
   if(shares[3]>0){
    // the side one sees; a new one comes in over the old one
    const at=sideOf(e.x-t.x,e.z-t.z,t.yaw);let off=at-t.side;off-=SIDES*Math.round(off/SIDES);
    if(jump||shares[3]<.05||t.pass<this.pass-1){t.side=((Math.round(at)%SIDES)+SIDES)%SIDES;t.turned=1;}else if(abs(off)>.62&&t.turned>=1){t.was=t.side;t.side=((Math.round(at)%SIDES)+SIDES)%SIDES;t.turned=0;}
    if(t.turned<1){t.turned=min(1,t.turned+step);if(t.turned<1)moving=true;}
    if(t.turned>=1)this.putCard(t,L,t.side,shares[3]);else if(t.turned<.5){this.putCard(t,L,t.was,shares[3]);this.putCard(t,L,t.side,shares[3]*t.turned*2);}else{this.putCard(t,L,t.side,shares[3]);this.putCard(t,L,t.was,shares[3]*(2-2*t.turned));}
   }
  }
  if(this.cut){leaf.sort();fine.sort();close.sort();wood.sort();slim.sort();card?.sort();veil[0].sort();veil[1].sort();}
  leaf.send();fine.send();close.send();wood.send();slim.send();card?.send();
  // the colours of the veil are the same rows as its depths
  for(let k=0;k<2;k++){const a=veil[k],b=veil[k+2];b.n=a.n;b.begins.set(a.begins);if(a.n)b.data.set(a.data.subarray(0,a.n*16));a.send();b.send();}
  if(moving)this.dirty=true;
  const q=this.sent,leaves=leaf.n+2*veil[0].n,logs=wood.n+slim.n+fine.n+close.n+2*veil[1].n;q.trees=n;q.leaves=leaves;q.wood=logs;q.far=card?.n??0;q.veiled=veiled;q.triangles=leaves*LEAF_BLOCK*2+(wood.n+slim.n*2/3+2*(fine.n+close.n+2*veil[1].n))*WOOD_BLOCK*ACROSS*ALONG+q.far*FAR_STEPS*2;q.draws=(leaf.n?1:0)+(wood.n?1:0)+(slim.n?1:0)+(fine.n?1:0)+(close.n?1:0)+(q.far?1:0)+(veiled?4:0);
 }
 // The tree that is written down next. part: some of it may lie beyond the picture; then its blocks are asked one by one. (One that was felled lies as trees-fall.js has it, and a bush ducks under whoever walks through it: always whole.)
 stand(t,s,d,part){
  const h=this.here;h.part=part&&this.blocks&&!t.cut&&!t.bends&&t.phase<100;if(!h.part)return;const {size,wide,lift}=t,girth=t.girth,high=s.top*size+lift;h.x=t.x;h.y=t.y;h.z=t.z;h.cos=Math.cos(t.yaw);h.sin=Math.sin(t.yaw);h.size=size;h.wide=wide;h.big=max(1,wide,girth)*size;h.odd=abs(wide-girth)*size;h.lift=lift;
  // (firs begin lower: trees-glsl.js woodVertex; a loaded bough sinks: trSink)
  h.knee=.9;h.sunk=t.dress===5?.024*size:0;
  // what goes with the wind (trSway, a bough in itself), snow on a limb, the ways of the lens before the lists are written again
  h.slack=.0056*high*sqrt(high)+.05*size+.10+.28+(d+t.ball)*.035;
 }
 /** Is anything of this block in the picture? b: its ball; kind: 0 wood, 1 leaves, 2 winter's sprays. (Rather too often than once too seldom: what the shader does to a corner is reckoned at its most.) */
 within(b,kind){
  const B=this.library.balls,o=b*4,h=this.here,x=B[o],y=B[o+1],z=B[o+2],r=B[o+3],out=sqrt(x*x+z*z);let R=r*h.big+h.slack+h.sunk*(out+r)*(out+r);
  // near the axis the girth of the stem counts and not the width of the crown
  if(kind!==1&&out-r<2.2)R+=h.odd*min(2.2,out+r);
  // (leaves are raised by the whole of it, what is wood below the knee by a part)
  let up=h.y+y*h.size;if(h.lift>0){const low=kind===1?1:max(0,min(1,(y-r)/1.4)),high=kind===1?1:max(0,min(1,(y+r)/h.knee));up+=h.lift*(low+high)*.5;R+=h.lift*(high-low)*.5;}
  // whoever walks through it pushes what is low aside
  if(up-R<h.y+2.4)R+=.45;
  const X=h.x+(x*h.cos+z*h.sin)*h.wide*h.size,Z=h.z+(z*h.cos-x*h.sin)*h.wide*h.size,p=this.planes,f=this.front;
  for(let k=0;k<16;k+=4)if(p[k]*X+p[k+1]*up+p[k+2]*Z+p[k+3]<-R)return false;if(f[0]*X+f[1]*up+f[2]*Z+f[3]<-R)return false;if(this.cut)this.mask=this.lies(X,up,Z,R);return true;
 }
 // Its leaves, or in winter its bare twigs (a second list of the same kind); both while the season turns.
 putLeaves(rows,t,s,share){
  if(t.cut>0)return;const w=this.seasonal,now=isBare(s,t,floor(w.w/4)),was=isBare(s,t,w.w%4);
  if(!s.wn){this.putList(rows,t,s.c0,s.cn,share,t.dress,s.b0,s.o0);return;}
  if(!now||!was&&w.z<1)this.putList(rows,t,s.c0,s.cn,share,t.dress,s.b0,s.o0);if(now||was&&w.z<1)this.putList(rows,t,s.w0,s.wn,share,t.dress+16,s.bt,s.ot,2);
 }
 // near: its blocks from the near side to the far one (nearFirst())
 putList(rows,t,from,n,share,dress,ball=-1,near=null,kind=1){
  const A=rows.data,part=ball>=0&&this.here.part,blocks=ceil(n/LEAF_BLOCK),way=this.turn*blocks;
  for(let q=0;q<blocks&&rows.n<rows.most;q++){const k=(near?near[way+q]:q)*LEAF_BLOCK;if(part){if(!this.within(ball+k/LEAF_BLOCK,kind))continue;}else this.mask=this.whole;rows.side[rows.n]=this.mask;const o=rows.n++*16;A[o]=t.x;A[o+1]=t.y;A[o+2]=t.z;A[o+3]=t.size;A[o+4]=t.yaw;A[o+5]=t.lift;A[o+6]=t.wide;A[o+7]=from+k;A[o+8]=n-k;A[o+9]=t.girth;A[o+10]=share;A[o+11]=dress;A[o+12]=t.tint[0];A[o+13]=t.tint[1];A[o+14]=t.tint[2];A[o+15]=t.phase;}
 }
 // from: number of the first patch, n: how many; tip: how its limbs end (ends())
 putWood(rows,t,from,n,share,ball=-1,tip=0){
  const B=rows.data,part=ball>=0&&this.here.part;
  for(let k=0,blocks=ceil(n/WOOD_BLOCK);k<blocks&&rows.n<rows.most;k++){if(part){if(!this.within(ball+k,0))continue;}else this.mask=this.whole;rows.side[rows.n]=this.mask;const o=rows.n++*16;B[o]=t.x;B[o+1]=t.y;B[o+2]=t.z;B[o+3]=t.size;B[o+4]=t.yaw;B[o+5]=t.lift;B[o+6]=t.wide;B[o+7]=from+k*WOOD_BLOCK;B[o+8]=t.cut;B[o+9]=t.bends?-t.girth:t.girth;B[o+10]=share;B[o+11]=t.bark+16*t.dress+256*tip;B[o+12]=t.tint[0];B[o+13]=t.tint[1];B[o+14]=t.tint[2];B[o+15]=t.phase;}
 }
 // Near wood: what may lie deeper than it is into one list, all else into the other (DEEP). (Nothing in the program makes a point higher than its height times the size and the whole lift, or thicker than by the wider of crown and stem.)
 putNear(t,s,from,n,share,bare){
  const most=this.library.most,{fine,close}=this,wide=max(t.wide,t.girth)*t.size;if(!split||!most||s.bw<0){this.putWood(fine,t,from,n,share,s.bw);return;}
  for(let k=0,b=s.bw;k<n;k+=WOOD_BLOCK,b++)this.putWood(!bare&&most[b*2]*t.size+t.lift>DEEP.high&&most[b*2+1]*wide>DEEP.thick?fine:close,t,from+k,WOOD_BLOCK,share,b);
 }
 // (a crown that comes down to the ground has no bare stem whose girth has to be kept apart from it)
 putCard(t,L,side,share){
  const rows=this.card;if(rows.n>=rows.most)return;rows.side[rows.n]=this.whole;const C=rows.data,o=rows.n++*16,[x,y]=L.at[side],S=this.library.shapes[t.shape];C[o]=t.x;C[o+1]=t.y;C[o+2]=t.z;C[o+3]=t.size;C[o+4]=t.yaw;C[o+5]=t.lift;C[o+6]=floor((S.low>S.top*.30?t.girth:t.wide)*100+.5)+min(.499,t.wide*.5);C[o+7]=share;
  C[o+8]=L.half;C[o+9]=S.top;C[o+10]=x;C[o+11]=y+4096*(t.bark+16*t.dress+256*(L.tall>>3));C[o+12]=t.tint[0];C[o+13]=t.tint[1];C[o+14]=t.tint[2];C[o+15]=t.phase;
 }
 /** Snap crowns immediately to the current season (used when changing season in settings or initializing title). */
 snapSeason(){
  if(this.disposed)return;
  const season=this.season(),bloom=this.bloom(),look=bloom?season+'+':season,bare=howBare(season),cells=this.seasonal;
  cells.x=bloom?0:-2;cells.y=cells.x;cells.z=1;cells.w=bare+4*bare;
  this.turned=1;this.worn=look;this.lit[0]=-1;this.dirty=true;
  const stock=this.stock;if(stock&&stock.asked!==bare)stock.turn(bare);if(this.pageAt&&stock)this.pageAt.x=stock.bare;
 }
 /** who: whom the crowns make way for. The season may turn while one stands there (ctx.season): the crowns turn over with it bunch by bunch, in two and a half seconds. */
 update(who,dt=0){
  if(this.disposed)return;this.step+=dt;const at=who?.();if(at){this.who.x=at.x;this.who.y=at.y;this.who.z=at.z;}
  const sun=this.light.sun.color,sky=this.light.sun.sky,l=this.lit,season=this.season(),bloom=this.bloom(),look=bloom?season+'+':season,cells=this.seasonal;let paint=false;
  if(this.stamp!==options.stamp()){this.stamp=options.stamp();this.on.set(options.amount('scatter'),options.amount('rough'),options.amount('ao'),options.amount('noise')+2*options.amount('normal'));}
  if(look!==this.worn){
   const bare=howBare(season),was=cells.z>.5?floor(cells.w/4):cells.w%4;
   if(this.worn){this.before.set(this.tones);cells.x=cells.z>.5?cells.y:cells.x;cells.z=0;this.turned=0;}else{cells.x=bloom?0:-2;cells.z=1;}
   cells.y=bloom?0:-2;cells.w=(this.worn?was:bare)+4*bare;this.worn=look;l[0]=-1;this.dirty=true;
  }
  this.arrange(floor(cells.w/4));if(this.lean!==lean)this.turnWood();if(this.split!==split){this.split=split;this.dirty=true;}
  if(abs(sun.r-l[0])+abs(sun.g-l[1])+abs(sun.b-l[2])+abs(sky.r-l[3])+abs(sky.g-l[4])+abs(sky.b-l[5])>.002){l[0]=sun.r;l[1]=sun.g;l[2]=sun.b;l[3]=sky.r;l[4]=sky.g;l[5]=sky.b;dressForHour(this.aim,this.barks,season,sun,sky,bloom);paint=true;}
  // (what is far off changes at once, half way through)
  if(this.turned>=.5){const bare=howBare(season),stock=this.stock;if(stock.asked!==bare)stock.turn(bare);if(this.pageAt)this.pageAt.x=stock.bare;}
  if(this.turned<1){this.turned=min(1,this.turned+dt/TURN);cells.z=this.turned;paint=true;if(this.turned>=1)this.dirty=true;}
  if(paint){const k=this.turned,e=k*k*(3-2*k),a=this.before,b=this.aim,t=this.tones;if(k<1)for(let i=0;i<t.length;i++)t[i]=a[i]+(b[i]-a[i])*e;else t.set(b);}
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.scene.onBeforeCameraRenderObservable.remove(this.observer);this.scene.setRenderingAutoClearDepthStencil?.(VEIL_GROUP,true,true,true);
  for(const mesh of this.meshes)mesh.dispose();for(const m of this.materials)m.dispose();if(this.owned)this.stock.dispose();this.trees=[];this.library=this.stock=null;this.materials=[];
 }
}
