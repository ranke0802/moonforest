// The wood of the trees near the lens (trees-draw.js putNear, trees-glsl.js woodFragment): what can never lie deeper than it is goes without a depth of its own, so the chip can leave out what is hidden of it; what may says that it only ever
// lies deeper; and no read of a picture that counts for nothing. The picture is the same (drawn by the game's own programs, gc/trees/split.py and lean.py, 2026-12-31).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {setFast} from '../src/fast-switch.js';
import {DEEP,TreeField} from '../src/v03/look/trees-draw.js';
import {WOOD_BLOCK,woodFragment} from '../src/v03/look/trees-glsl.js';
import {PATCH,PATCH_POINTS} from '../src/v03/look/trees-grow.js';
import {fromHalf,readLibrary} from '../src/v03/look/trees-library.js';
import {MORNING} from '../src/v03/look/trees-dress.js';
const library=await readLibrary(fs.readFileSync(new URL('../src/v03/look/files/trees.bin',import.meta.url))),{shapes,wood}=library,smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
function yard(){
 const engine=new NullEngine();engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const scene=new Scene(engine),camera=new FreeCamera('c',new Vector3(0,3,8),scene);camera.setTarget(new Vector3(0,3,0));
 const now=()=>[scene.meshes.length,scene.materials.length,scene.textures.length],before=now(),light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0)},glsl:'',names:[],samplers:[],wear:m=>m},say={season:'summer'};
 const field=new TreeField({scene,light,library,cells:{data:new Uint8Array(256*256*4),layers:1},far:null,season:()=>say.season,bloom:()=>false});field.shown=true;field.blocks=false;
 const choose=()=>{scene.setTransformMatrix(camera.getViewMatrix(true),camera.getProjectionMatrix(true));for(let i=0;i<3;i++){field.update(null,1);field.dirty=true;field.choose(camera);}},from=list=>Array.from({length:list.n},(_,i)=>list.data[i*16+7]);
 return {engine,scene,field,say,choose,from,now,before};
}
// Can a dot of this patch lie deeper than it is, as the program reckons it? Between its points everything runs evenly, so: is there one above two metres, and one thicker than three centimetres?
function mayLieDeeper(first,t){
 let high=0,thick=0;const knee=t.bark===3?.9:1.4;for(let o=first*PATCH,end=o+WOOD_BLOCK*PATCH;o<end;o+=PATCH/PATCH_POINTS){const x=fromHalf(wood[o]),y=fromHalf(wood[o+1]),z=fromHalf(wood[o+2]),r=fromHalf(wood[o+11]),broad=t.girth+(t.wide-t.girth)*smooth(.55,2.2,Math.hypot(x,z));high=Math.max(high,y*t.size+t.lift*Math.max(0,Math.min(1,y/knee)));thick=Math.max(thick,r*t.size*broad);}
 return high>2&&thick>.030;
}
test('every block near the lens is in one of the two lists, once; none that may lie deeper is in the one without a depth of its own; bare trees have none at all',()=>{
 const Y=yard(),{field}=Y;let seed=7;const luck=()=>(seed=(seed*16807)%2147483647)/2147483647;
 try{
  let own=0,all=0,bareAll=0;
  for(const season of ['summer','winter','autumn'])for(const [i,s] of shapes.entries())for(let q=0;q<2;q++){
   const t={shape:i,kind:s.kind,x:0,y:0,z:0,yaw:luck()*6,size:.6+luck()*1.1,lift:luck()<.5?0:luck()*2,wide:.7+luck()*.7,girth:.7+luck()*.9,tint:[1,1,1],phase:luck()*6,dress:s.dress,bark:s.bark};
   Y.say.season=season;field.setTrees([t]);Y.choose();const near=Y.from(field.fine),free=Y.from(field.close),[from,n]=s.wood[0],every=Array.from({length:n/WOOD_BLOCK},(_,k)=>from+k*WOOD_BLOCK);assert.equal(field.wood.n+field.slim.n,0);
   assert.deepEqual([...near,...free].sort((a,b)=>a-b),every,s.name+' '+season);const d=s.dress,bare=season==='winter'?d<5||d===6||d===7||d===9:season==='autumn'&&d===6;   // (trBare in trees-glsl.js: by the dress alone; a dead tree has no winter list)
   if(bare){assert.equal(near.length,0,s.name);bareAll+=every.length;continue;}
   for(const k of free)assert.ok(!mayLieDeeper(k,t),`${s.name}, block ${k}`);own+=near.length;all+=every.length;
  }
  console.log(`  ${own} of ${all} blocks say their own depth, ${bareAll} stand bare`);assert.ok(own<all*.75&&own>all*.3,own+' of '+all);assert.ok(bareAll>500);
 }finally{field.dispose();Y.scene.dispose();Y.engine.dispose();}
});
test('both can be turned while the page runs: all in one list again, the other two programs in the same places; everything is given back',()=>{
 const Y=yard(),{field}=Y,i=shapes.findIndex(s=>s.kind==='oak'),s=shapes[i],n=s.wood[0][1]/WOOD_BLOCK,mats=()=>[field.fine,field.close,field.wood,field.slim,field.leaf].map(r=>r.mesh.material);
 try{
  field.setTrees([{shape:i,kind:s.kind,x:0,y:0,z:0,yaw:0,size:1,lift:0,wide:1,girth:1,tint:[1,1,1],phase:1,dress:s.dress,bark:s.bark}]);Y.choose();const had=mats(),ids=had.map(m=>m.uniqueId);assert.equal(field.fine.n+field.close.n,n);assert.ok(field.close.n>0&&field.fine.n>0);assert.equal(had[1],had[2]);
  setFast('wooddepth',false);Y.choose();assert.equal(field.fine.n,n);assert.equal(field.close.n,0);setFast('wooddepth',true);Y.choose();assert.ok(field.close.n>0);
  for(let round=0;round<2;round++){setFast('wood',false);Y.choose();const other=mats();for(const k of [0,1,2,3])assert.notEqual(other[k],had[k]);assert.equal(other[4],had[4]);assert.deepEqual(other.map(m=>m.uniqueId),ids,'drawn in the same places');setFast('wood',true);Y.choose();assert.deepEqual(mats(),had);assert.deepEqual(mats().map(m=>m.uniqueId),ids);}
  field.dispose();assert.deepEqual(Y.now(),Y.before);
 }finally{setFast('wood',true);setFast('wooddepth',true);Y.scene.dispose();Y.engine.dispose();}
});
test('a driver that does not take the lean text gets the full one, and the wood is there',async()=>{
 const Y=yard(),{field}=Y,had=field.fine.mesh.material,said=[],warn=console.warn;console.warn=(...a)=>said.push(a.join(' '));
 try{
  for(const m of field.materials)m.forceCompilationAsync=async()=>{};for(const m of [had,field.wood.mesh.material])m.forceCompilationAsync=async()=>{throw new Error("'depth_greater' : not supported");};const build=field.turnWood;field.turnWood=()=>{build();for(const r of [field.fine,field.wood])r.mesh.material.forceCompilationAsync=async()=>{};};
  await field.prepare();assert.notEqual(field.fine.mesh.material,had);assert.equal(field.close.mesh.material,field.wood.mesh.material);assert.equal(said.length,1);assert.match(said[0],/full program/);
  // another fault is told on, as ever
  field.leaf.mesh.material.forceCompilationAsync=async()=>{throw new Error('leaves');};await assert.rejects(field.prepare(),/leaves/);
 }finally{console.warn=warn;setFast('wood',true);field.dispose();Y.scene.dispose();Y.engine.dispose();}
});
test('the text: one for every device; the word about the depth stands first and is left to the driver; a read inside a question brings its own slopes',()=>{
 const near=woodFragment('',true),far=woodFragment('');assert.ok(near.startsWith('#extension GL_EXT_conservative_depth : enable\n'));assert.match(near,/\n# ifdef GL_EXT_conservative_depth\nlayout\(depth_greater\) out highp float gl_FragDepth;\n# endif\n/);assert.ok(!/conservative|FragDepth/.test(far));
 // only ever deeper: what it writes is its own place or one that is farther off
 assert.match(near,/gl_FragDepth=back>\.004\?\.5\+\.5\*\(vDeep\.x\+vDeep\.y\*gl_FragCoord\.w\/\(1\.\+back\*gl_FragCoord\.w\)\):gl_FragCoord\.z;/);assert.ok(DEEP.high<=2&&DEEP.high>1.99&&DEEP.thick<=.030&&DEEP.thick>.0297);assert.match(near,/smoothstep\(2\.0,2\.9,tall\)/);assert.match(near,/smoothstep\(\.030,\.060,vAt\.z\)/);
 for(const text of [near,far])for(const line of text.replace(/\/\/[^\n]*/g,'').split('\n'))if(/^\s*(if\(|vec2 way)/.test(line)&&/texture/.test(line)&&/cloud=|tuft=|wool=|q2=|q3=|back\*=/.test(line))
  // (an ordinary read only where the question is what kind of bark it is, or whether snow lies: the same for all neighbours of a dot)
  for(const part of line.split(/(?=else if\()|;/))if(/texture(2D)?\(/.test(part))assert.match(part,/^\s*if\((!aged|smooth_\|\|white_|smooth_)\)\w+=texture2D\(/,line);
 assert.ok(!woodFragment('',true,false).includes('textureGrad')&&!woodFragment('',true,false).includes('#extension'));
});
