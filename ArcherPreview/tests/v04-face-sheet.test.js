// The faces of the two: every expression has its drawings, one covers the other without the plain face between, nothing is drawn while neutral, nothing is made while it runs.
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync,statSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';import {Scene} from '@babylonjs/core/scene.js';import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {FACES,LAYERS,createFaceSheet,faceData,lidCell,newPart,stepPart,turnPart} from '../src/v03/face-sheet.js';
import {DIRECT_CAST,newHeads} from '../src/v03/cast-direct.js';
const read=who=>JSON.parse(readFileSync(new URL(`../src/v03/data/faces-${who}.json`,import.meta.url),'utf8')),both={elena:read('elena'),joachim:read('joachim')};
test('the new heads are on, the old ones with a switch',()=>{
 assert.equal(newHeads(),true);globalThis.moonforestNewHeads=false;assert.equal(newHeads(),false);delete globalThis.moonforestNewHeads;
 for(const [actor,who] of [['apprentice-elena','elena'],['joachim','joachim']]){const spec=DIRECT_CAST[actor];assert.ok(!/head2/.test(spec.url.href)&&spec.lids.url);assert.equal(spec.head2.faces.id,who);assert.ok(existsSync(spec.head2.url)&&statSync(spec.head2.url).size<9e6);assert.ok(existsSync(new URL(spec.head2.faces.url))&&statSync(new URL(spec.head2.faces.url)).size<2.6e6);}
});
test('every expression and every vowel has its drawing for both',()=>{for(const [who,d] of Object.entries(both)){
 for(const [name,f] of Object.entries(FACES))for(const [part,cell] of Object.entries(f))assert.ok(d.cells[part][cell]||part==='cheek'&&name==='smile'||part==='mouth'&&cell==='tired',who+' '+name+' '+part);
 for(const v of 'AIUEO')assert.ok(d.cells.mouth[v],who+' '+v);for(const s of [.3,.6,1])assert.ok(d.cells.eyes[lidCell(s)]);
 for(const part of Object.values(d.cells))for(const c of Object.values(part))assert.ok(c[0]>=0&&c[1]>=0&&c[0]+c[2]<=1&&c[1]+c[3]<=1);
 const {data}=faceData(d);assert.ok(data.indices.length/3<8500,'triangles '+data.indices.length/3);assert.ok(Math.max(...data.indices)<data.positions.length/3);
}});
test('one drawing comes in over the other: the plain face never shows between',()=>{
 const p=newPart();turnPart(p,'sad',.2);let last=0;while(p.t<1){stepPart(p,.02);assert.ok(p.b>=last);last=p.b;assert.equal(p.a,0);}
 turnPart(p,'angry',.2);do{stepPart(p,.02);assert.equal(Math.max(p.a,p.b),1);}while(p.t<1);
 turnPart(p,null,.2);last=1;do{stepPart(p,.02);assert.ok(p.a<=last);last=p.a;assert.equal(p.b,0);}while(p.t<1);assert.equal(p.a,0);
});
function body(){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const head=new TransformNode('mixamorig:Head',scene);head.position.y=1.5;const camera=new FreeCamera('c',new Vector3(1,1.5,1),scene);scene.activeCamera=camera;return {engine,scene,head,camera,sheet:createFaceSheet({scene,nodes:[head],skin:null,id:'elena',url:'data:faces',data:both.elena})};}
test('nothing is drawn while the face is as painted; an expression, speech and a blink each show and go',()=>{
 const b=body(),s=b.sheet;s.step(.016);assert.equal(s.mesh.isVisible,false);
 s.set('worried');for(let i=0;i<30;i++)s.step(.016);assert.equal(s.mesh.isVisible,true);s.say('A');for(let i=0;i<10;i++)s.step(.016);assert.equal(s.mesh.isVisible,true);
 s.say(null);s.set('neutral');for(let i=0;i<40;i++)s.step(.016);assert.equal(s.mesh.isVisible,false);
 s.show(1);assert.equal(s.stage,2);assert.equal(s.mesh.isVisible,true);s.show(0);assert.equal(s.mesh.isVisible,false);s.set('no such face');assert.equal(s.face,'neutral');
 const count=[b.scene.meshes.length,b.scene.materials.length];s.dispose();assert.ok(b.scene.meshes.length<count[0]&&b.scene.materials.length<count[1]);assert.equal(b.scene.meshes.length,0);b.engine.dispose();
});
test('closed eyes do not blink, and the buffers are written only when something changes',()=>{
 const b=body(),s=b.sheet;s.set('closed');for(let i=0;i<30;i++)s.step(.016);s.show(1);assert.equal(s.stage,-1);
 let writes=0;const chip=s.mesh.getEngine(),lists=['color','uv'].map(kind=>s.mesh.getVertexBuffer(kind)?.getBuffer()),own=chip.updateDynamicVertexBuffer;chip.updateDynamicVertexBuffer=function(list,...a){if(lists.includes(list))writes++;return own.call(this,list,...a);};for(let i=0;i<120;i++)s.step(.016);assert.equal(writes,0);b.engine.dispose();
});
test('parts lie in the order they are drawn: eyes, tears and blush, lids, mouth; and all of it before the ink of the hair',()=>{
 assert.deepEqual(LAYERS.map(l=>l[0]),['base','eyes','eyes','cheek','cheek','lid','mouth','mouth']);const b=body();assert.equal(b.sheet.mesh.alphaIndex,0);assert.equal(b.sheet.paint.disableDepthWrite,true);b.engine.dispose();
});
test('lowered eyes: an expression keeps its own lids, a blink goes over them, and the approved face is back when all is over',()=>{
 const b=body(),s=b.sheet;s.show(.3);assert.equal(s.stage,0);s.set('sad');for(let i=0;i<30;i++)s.step(.016);s.show(.3);assert.equal(s.stage,-1);s.show(1);assert.equal(s.stage,2);s.show(0);s.rest();assert.equal(s.mesh.isVisible,false);assert.equal(s.face,'neutral');b.engine.dispose();
});
// The people of the village have a sheet of four (cast-life.js CAST_FACES): smile, worried, angry, surprised.
test('chapter 2 asks only for faces that exist: the two have them all, the villagers those of their own sheet',async()=>{
 const {CAST_FACES}=await import('../src/v03/cast-life.js'),SHEET={h:'chief-son',c:'chief',n:'herbalist',v:'vivian',g:'trainee-boy',m:'trainee-boy',a:'guard',b:'guard',i:'innkeeper'},sheets={};
 const drawn=async(role,face)=>{const m=sheets[role]??=await CAST_FACES[SHEET[role]]?.data(),cells=(m?.default??Object.values(m??{})[0])?.cells;return face==='neutral'||!!(cells?.eyes[face]&&cells.mouth[face]);};
 const acts=await Promise.all([1,2,3,4].map(n=>import(`../src/v03/data/chapter2/act${n}.js`)));let asked=0;
 for(const act of acts)for(const [id,rows] of Object.entries(Object.values(act)[0]))for(const cue of rows)if(!Array.isArray(cue))for(const [role,of] of Object.entries(cue))if(of?.face!==undefined){asked++;assert.ok(FACES[of.face],id+' '+of.face);if(role!=='e'&&role!=='j')assert.ok(await drawn(role,of.face),`${id}: ${role} has no face for ${of.face}`);}
 assert.ok(asked>60);
});
// 2026-12-24: the last act had not one face in it (E30: "맡겼잖아!" was said with none).
test('nobody goes through the last act with a blank face: the promise, the water, the dart, her anger',async()=>{
 const {elenaJournal}=await import('../src/v03/data/chapter2.js'),told=elenaJournal('ko').DIALOGUES,faces=(id,role)=>told[id].map(line=>line.cue?.[role]?.face).filter(Boolean);
 for(const id of ['c2-promise','c2-water'])for(const role of ['e','j'])assert.ok(faces(id,role).length>=2,id+' '+role);
 assert.deepEqual(faces('c2-rage','e'),['cry','angry','cry']);assert.ok(faces('c2-dart','j').includes('pain'));
});
