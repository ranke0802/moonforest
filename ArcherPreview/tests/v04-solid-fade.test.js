// A body that fades is seen as it stands there, only thinner: its nearest surface, not its inside (user 2026-12-29, over the wolf of the title and over
// dying foes: "골격 구조가 다 노출되면서 마지막에 모델 겉모습이 나오는데").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,MeshBuilder,NullEngine,Scene,Skeleton,StandardMaterial,Vector3} from '@babylonjs/core';
import {fadeAsBody,fadesSolid,installSolidFade} from '../src/solid-fade.js';

function stage(t){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('c',new Vector3(0,0,-6),scene);const fade=installSolidFade(scene);t.after(()=>{scene.dispose();engine.dispose();});
 const box=(name,options={})=>{const mesh=MeshBuilder.CreateBox(name,{},scene);mesh.material=new StandardMaterial(name,scene);Object.assign(mesh.material,options.material);if(options.metadata)mesh.metadata=options.metadata;return mesh;};
 // What is drawn after another, and whether colour was written.
 const log=[];let colour=true;const write=engine.setColorWrite.bind(engine);engine.setColorWrite=on=>{colour=on;write(on);};
 const watch=mesh=>{for(const part of mesh.subMeshes){const draw=part.render.bind(part);part.render=blend=>{assert.equal(engine.getColorWrite(),true,'a material that hears there is no colour turns black, and stays so: '+mesh.name);log.push([mesh.name,colour?'paint':'depth']);return draw(blend);};}};
 return {engine,scene,box,watch,log,fade,frame:()=>{log.length=0;scene.render();return log.map(row=>row.join(' '));},colour:()=>colour};
}
test('the depth of every part is laid down before the first coat of paint, and colour is written again after it',t=>{
 const s=stage(t),body=s.box('body'),club=s.box('club'),leaf=s.box('leaf',{material:{alpha:.6}});body.skeleton=new Skeleton('s','s',s.scene);fadeAsBody([club]);for(const mesh of [body,club,leaf])s.watch(mesh);
 let order=s.frame();assert.ok(!order.some(row=>/depth/.test(row)),'nothing more is drawn while it stands there: '+order);
 body.visibility=club.visibility=.5;order=s.frame();const depth=order.filter(row=>/depth/.test(row)).sort();assert.deepEqual(depth,['body depth','club depth']);
 assert.ok(Math.max(...depth.map(row=>order.indexOf(row)))<order.findIndex(row=>/^(body|club) paint/.test(row)),order.join());assert.equal(s.colour(),true);assert.ok(order.includes('leaf paint')&&!order.includes('leaf depth'));
 assert.equal(s.engine.getColorWrite(),true);assert.equal(Object.hasOwn(s.engine,'getColorWrite'),false);
 body.visibility=club.visibility=0;assert.ok(!s.frame().some(row=>/body|club/.test(row)),'gone');
});
test('only bodies that would be solid: no leaves, no light, no outline',t=>{
 const s=stage(t),body=s.box('body');body.visibility=.5;assert.equal(fadesSolid(body,body.material),false,'a thing of the map fades as ever');fadeAsBody([body]);assert.equal(fadesSolid(body,body.material),true);
 for(const [key,value] of [['alpha',.9],['disableDepthWrite',true],['needDepthPrePass',true]]){const was=body.material[key];body.material[key]=value;assert.equal(fadesSolid(body,body.material),false,key);body.material[key]=was;}
 body.metadata={moonforestOutline:true};assert.equal(fadesSolid(body,body.material),false);body.metadata=null;body.visibility=1;assert.equal(fadesSolid(body,body.material),false);
 s.fade.dispose();body.visibility=.5;s.watch(body);assert.ok(!s.frame().some(row=>/depth/.test(row)));
});
test('the game has it, and every dying foe takes part with what it carries',()=>{
 assert.match(readFileSync(new URL('../src/world.js',import.meta.url),'utf8'),/installSolidFade\(scene\)/);assert.match(readFileSync(new URL('../src/enemy-death.js',import.meta.url),'utf8'),/fadeAsBody\(asset\.meshes\)/);
});
