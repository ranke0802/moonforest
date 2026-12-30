// Whoever stands in the shade of a crown or a house is darker there, as the grass at his feet is (v03/look/figure-shade.js, character-air.js; 2026-12-30).
import assert from 'node:assert/strict';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {Bone} from '@babylonjs/core/Bones/bone.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {CHARACTER_AIR,characterAir} from '../src/character-air.js';
import {createFigureShade,sunAt} from '../src/v03/look/figure-shade.js';
import * as wet from '../src/v03/look/wet-figures.js';

const crown=(x,z,reach=4,foot=2.5,top=9,thick=1)=>({type:0,x,y:(foot+top)/2,z,rx:reach,ry:(top-foot)/2,rz:reach,last:thick,ground:0});
const house=(x,z)=>({type:3,x,y:2,z,rx:2.5,ry:2,rz:3,last:0,ground:0}),trunk=(x,z)=>({type:2,x,y:2,z,rx:.3,ry:2,rz:.3,last:0,ground:0}),rock=(x,z)=>({type:1,x,y:.8,z,rx:2,ry:1.8,rz:2,last:0,ground:0});
const long=v=>{const l=Math.hypot(v.x,v.y,v.z);return {x:v.x/l,y:v.y/l,z:v.z/l};},toward=long({x:.5,y:1,z:0});   // the sun stands in the east: shade falls to the west

test('the same bodies that lay the shade on the land shade a figure: under a crown and beyond it away from the sun, not on its sunny side, not past a slim trunk',()=>{
 const shade={crowns:[crown(0,0)],solids:[]},at=(x,z,y=1)=>sunAt(shade,toward,x,y,z);
 assert.equal(at(30,0),1);assert.ok(at(-2.4,0)<.3,'in the middle of it: '+at(-2.4,0));assert.ok(at(-2.4,0)>=.05);assert.equal(at(5,0),1,'on the side of the sun');assert.equal(at(-12,0),1,'beyond its end');assert.ok(at(-5.8,0)>at(-3,0),'thinner towards the rim');
 const walls={crowns:[],solids:[house(0,0),trunk(20,0),rock(40,0)]},past=(x,z=0,y=1)=>sunAt(walls,toward,x,y,z);
 assert.equal(past(-3.2),0,'behind the wall');assert.equal(past(3.5),1,'before it');assert.equal(past(0),0,'under its roof');assert.equal(past(-6),1,'where its shade ends');assert.equal(past(19.2),1,'a trunk is too slim for a whole person');assert.equal(past(37.9,0,.5),0,'behind a rock');
 assert.equal(sunAt(shade,{x:1,y:0,z:0},-2,1,0),1,'no sun over the edge of the land: nothing to take');
 // a stall: beside its table she is within its box, but in the sun; in the shade of its roof she is where that falls. The well's little roof is not asked at all
 const well={crowns:[],solids:[{type:3,x:0,y:1,z:0,rx:1.5,ry:1,rz:1.2,last:0,ground:0,airy:1}]},by=(x,z=0,y=1.2)=>sunAt(well,toward,x,y,z);assert.equal(by(1.4),1,'on its sunny side');assert.equal(by(0,1.6),1,'before it');assert.equal(by(-1.2),0,'where the shade of its roof falls');assert.equal(by(-4),1);well.solids[0].airy=2;assert.equal(by(-1.2),1);
});

test('he goes over into the shade within a third of a second and out of it again, at a cut at once; the hour’s four numbers are only his while he stands in it',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{wet.forgetAll();scene.dispose();engine.dispose();});
 const state={active:true,mapId:'village',airTint:[1.06,1.03,.94],rainIntensity:0,fogIntensity:0,cloudIntensity:0,skyNight:0};scene.metadata={v03Remaster:state};
 const person=name=>{const mesh=CreateBox(name,{size:1.7},scene),skeleton=new Skeleton(name,name,scene);new Bone('Hips',skeleton,null,Matrix.Identity());mesh.skeleton=skeleton;mesh.metadata={characterStyleGroup:'npc'};return mesh;};
 const he=person('he'),cart=CreateBox('cart',{size:1},scene);cart.metadata={scenery:true};
 const options={amount:()=>1,on:()=>true},light={uniforms:{lkSun:{w:0}},sun:{toward}},shade={ready:true,crowns:[crown(0,0)],solids:[]},ctx={map:{mapId:'village'},scene,options,light,shade,sun:{night:0}};
 wet.enter({map:ctx.map,rain:()=>0,sun:()=>1,night:()=>0});const part=createFigureShade(ctx);t.after(()=>part.dispose());
 const put=x=>{he.position.x=x;he.computeWorldMatrix(true);},frame=(n=1,dt=1/60)=>{let a=null;for(let i=0;i<n;i++){wet.meet(he);wet.update(dt);part.update(dt);a=characterAir(scene,he);}return a;};
 put(30);const open=[...frame(3)];assert.equal(characterAir(scene,he),characterAir(scene,null),'in the sun he shares the numbers of everybody');
 // he runs into the shade, 6.6 m a second
 let x=6,least=1,step=0,last=open[0];const seen=[];put(x);frame(2);for(let i=0;i<78;i++){x-=.11;put(x);const a=frame();step=Math.max(step,Math.abs(a[0]-last));last=a[0];seen.push(a[0]/open[0]);least=Math.min(least,a[0]/open[0]);}
 const deep=CHARACTER_AIR.shade[0]**2.2;assert.ok(least<.75&&least>=deep-.001,`as dark as ${least.toFixed(2)}, the deepest is ${deep.toFixed(2)}`);assert.ok(step<.06,`no jump: ${step.toFixed(3)} a picture`);
 put(-2.4);frame(40);const under=[...characterAir(scene,he)];assert.ok(under[0]/open[0]<under[1]/open[1]&&under[1]/open[1]<under[2]/open[2],'cooler, not only darker');assert.equal(under[3],open[3]);
 assert.equal(characterAir(scene,he),characterAir(scene,he),'the same row every time: nothing is made for a picture');assert.equal(characterAir(scene,cart),characterAir(scene,cart));assert.notEqual(characterAir(scene,cart),characterAir(scene,he));
 he.metadata.scenery=true;const waits=characterAir(scene,he)[0];assert.ok(waits<characterAir(scene,cart)[0]*.8,'a horse that waits under a tree: the whole hour, and the shade');he.metadata.scenery=false;
 // a told scene keeps part of it from a face
 scene.metadata.toldScene=true;const near=characterAir(scene,he)[0];scene.metadata.toldScene=false;assert.ok(near>characterAir(scene,he)[0]*1.02);
 // a cut: he stands in the meadow in the very next picture
 put(30);frame(1);assert.equal(characterAir(scene,he),characterAir(scene,null));put(-2.4);assert.ok(Math.abs(frame(1)[0]-under[0])<.02,'and back: at once');
 // under a shut sky and with the switch off there is nothing to take
 light.uniforms.lkSun.w=1;frame(60);assert.ok(Math.abs(characterAir(scene,he)[0]-open[0])<.01);light.uniforms.lkSun.w=0;frame(60);options.on=()=>false;frame(60);assert.ok(Math.abs(characterAir(scene,he)[0]-open[0])<.01);
 options.on=()=>true;frame(60);part.dispose();assert.equal(characterAir(scene,he),characterAir(scene,null),'gone with the map');
});
