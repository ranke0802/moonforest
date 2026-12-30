// Which of a tree's lists is drawn first (trees-draw.js arrange()): the leaves before the wood they hide, in winter the wood before the bare sprays. The picture is the same either way; what is worked out for nothing is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {RenderingGroup} from '@babylonjs/core/Rendering/renderingGroup.js';
import {setFast} from '../src/fast-switch.js';
import {TreeField} from '../src/v03/look/trees-draw.js';
import {readLibrary} from '../src/v03/look/trees-library.js';
import {farLayout} from '../src/v03/look/trees-far.js';
import {MORNING} from '../src/v03/look/trees-dress.js';
const library=await readLibrary(fs.readFileSync(new URL('../src/v03/look/files/trees.bin',import.meta.url)));
function yard(season){
 const engine=new NullEngine();engine.createRawTexture2DArray=()=>engine.createRawTexture(null,1,1,5,false,false,1);engine.updateTextureData=()=>{};const scene=new Scene(engine),camera=new FreeCamera('c',new Vector3(0,2,8),scene);camera.setTarget(new Vector3(0,2,0));
 const light={sun:{color:new Color3(...MORNING.sun),sky:new Color3(...MORNING.sky),wind:new Vector4(1,0,.3,0)},glsl:'',names:[],samplers:[],wear:m=>m},layout=farLayout(library.shapes),far={shade:new Uint8Array(layout.width*layout.height*2),way:new Uint8Array(layout.width*layout.height/2),width:layout.width,height:layout.height};
 const before=new StandardMaterial('a house',scene),field=new TreeField({scene,light,library,cells:{data:new Uint8Array(256*256*4),layers:1},far,season,bloom:()=>season()==='spring'}),after=new StandardMaterial('made later',scene);
 // as Babylon sorts one list: by the number of the material
 const row=()=>[field.leaf,field.wood,field.slim,field.fine,field.card].map(r=>r.mesh.subMeshes[0]).sort(RenderingGroup.PainterSortCompare).map(s=>s.getMesh().name.replace('look-trees-',''));
 return {field,row,ids:()=>[before,...new Set(field.meshes.map(m=>m.material)),after].map(m=>m.uniqueId),end(){field.dispose();scene.dispose();engine.dispose();}};
}
const LEAVES=['leaves','wood-near','wood','wood-far','far'],WOOD=['wood-near','wood','wood-far','leaves','far'];
test('leaves before wood while there are leaves, wood before the sprays in winter; it turns with the season, and the far pictures stay last',()=>{
 let season='spring';const Y=yard(()=>season);
 try{
  Y.field.update(null,.016);assert.deepEqual(Y.row(),LEAVES);season='winter';Y.field.update(null,.016);Y.field.update(null,.016);assert.deepEqual(Y.row(),WOOD);
  season='autumn';Y.field.update(null,.016);Y.field.update(null,.016);assert.deepEqual(Y.row(),LEAVES,'in autumn the cherries alone stand bare');season='summer';Y.field.update(null,.016);Y.field.update(null,.016);assert.deepEqual(Y.row(),LEAVES);
 }finally{Y.end();}
 season='winter';const Z=yard(()=>season);try{Z.field.update(null,.016);assert.deepEqual(Z.row(),WOOD,'a map one comes to in winter');}finally{Z.end();}
});
test('the numbers are only handed round among the three: each still belongs to one alone, and nothing else changes its place',()=>{
 const Y=yard(()=>'summer');
 try{
  const had=Y.ids(),sorted=ids=>[...ids].sort((a,b)=>a-b);assert.equal(new Set(had).size,had.length);for(let i=0;i<4;i++){setFast('order',i%2===1);Y.field.update(null,.016);assert.deepEqual(Y.row(),i%2?LEAVES:WOOD);const now=Y.ids();assert.deepEqual(sorted(now),sorted(had));assert.equal(now[0],had[0]);assert.equal(now.at(-1),had.at(-1));}
 }finally{setFast('order',true);Y.end();}
});
