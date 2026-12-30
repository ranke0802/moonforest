// What is in the air (look/trees-motes.js): petals drift through the picture near trees in bloom, nothing drifts with the switch off (the author, 2026-12-30: "끄면 꽃잎이 날아다니고 켜면 꽃잎이 안날아다님"), rain is weather and stays,
// what the wind carries never jumps however long one plays, snow comes down from laden boughs, and everything is given back. How it looks is judged in the game.
import test from 'node:test';import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';import {Scene} from '@babylonjs/core/scene.js';import {Mesh} from '@babylonjs/core/Meshes/mesh.js';import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {KIND,MOST,ROOFED,createMotes} from '../src/v03/look/trees-motes.js';import {createShelter,roofsNear} from '../src/v03/look/wet-shelter.js';import {settlementPlacements} from '../src/v03/settlement-scenery.js';import layout from '../src/generated/village-placements.js';import * as options from '../src/v03/look/options.js';
const kept={};options.setupLook({store:{getItem:k=>kept[k]??null,setItem(k,v){kept[k]=v;}},search:''});
function stage(tree={kind:'cherry',x:3,z:5},season='spring'){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,2.4,-6),scene);camera.setTarget(new Vector3(0,1,10));scene.activeCamera=camera;
 const old=['v04-cherry-petals','v04-cherry-fallen','v03-weather-glow','plains-drifting-leaves','v03-weather-rain'].map(name=>{const m=new Mesh(name,scene);m.layerMask=0x0fffffff;return m;}),
  light={glsl:'',names:[],samplers:[],wear:m=>m,sun:{night:0,wind:new Vector4(.7,.5,.2,0)}},row={y:0,size:1,wide:1,lift:0,shape:0,...tree},ctx={scene,light,map:{mapId:'nowhere',terrain:{heightAt:()=>0}},touch:true,weather:{rain:0,snow:0,wet:0},season,snow:0,winter:0,focus:()=>({x:0,y:0,z:0})},
  part=createMotes(ctx,{trees:()=>({rows:[row],field:{library:{shapes:[{reach:4,low:2.4,top:7}]}},bloom:()=>ctx.season==='spring'})}),run=(seconds,dt=.05)=>{for(let t=0;t<seconds;t+=dt){light.sun.wind.w+=dt;part.update(dt);}},
  rows=kind=>{const R=part.mesh._thinInstanceDataStorage.matrixData,out=[];for(let i=0;i<part.count;i++)if(Math.round(R[i*16+4])===kind)out.push(R.slice(i*16,i*16+16));return out;},airy=()=>part.mesh.material._vectors4Arrays.moTone[3];
 return {engine,scene,camera,old,light,ctx,part,row,run,rows,airy,end(){part.dispose();scene.dispose();engine.dispose();}};
}
test('petals drift through the picture near a tree in bloom, none far from one, red leaves in autumn, nothing of the kind in summer and winter',()=>{
 const near=stage();near.run(6);assert.equal(near.rows(KIND.drift).length,MOST.drift[0]);assert.ok(near.airy()>.35,'how many are to be seen: '+near.airy());assert.ok(near.rows(KIND.drift).every(r=>r[7]===0&&r[11]===0),'petals');
 near.ctx.season='summer';near.run(6);assert.equal(near.rows(KIND.drift).length,0);assert.ok(near.airy()<.01);near.ctx.season='winter';near.run(2);assert.equal(near.rows(KIND.drift).length,0);near.end();
 const far=stage({kind:'cherry',x:60,z:0});far.run(6);assert.equal(far.airy(),0);far.end();
 const oak=stage({kind:'oak',x:3,z:5},'autumn');oak.run(6);assert.ok(oak.airy()>.35);assert.ok(oak.rows(KIND.drift).every(r=>r[11]===1&&r[7]>=1),'leaves');oak.end();
});
test('with the switch off nothing drifts: the old petals, lights and leaves stay away, the old rain comes back; without the new look all of it is as it was',()=>{
 const s=stage(),mask=()=>s.old.map(m=>m.layerMask!==0);s.run(1);assert.deepEqual(mask(),[false,false,false,false,false]);assert.ok(s.part.mesh.isEnabled(false));
 options.change('motes',false);s.run(1);assert.deepEqual(mask(),[false,false,false,false,true]);assert.equal(s.part.mesh.isEnabled(false),false);
 options.change('motes',true);s.run(1);assert.deepEqual(mask(),[false,false,false,false,false]);assert.ok(s.part.mesh.isEnabled(false));
 s.part.show(false);assert.deepEqual(mask(),[true,true,true,true,true]);s.part.show(true);s.run(1);assert.deepEqual(mask(),[false,false,false,false,false]);s.part.dispose();assert.deepEqual(mask(),[true,true,true,true,true]);s.end();
});
test('the way of the wind is added up picture by picture: after an hour a change of its strength moves nothing by a jump',()=>{
 const s=stage();s.run(3600,.5);const path=s.part.mesh.material._vectors4.moPath,x=path.x;s.light.sun.wind.x=1.4;s.run(.05);assert.ok(Math.abs(path.x-x)<.2,'moved '+(path.x-x));assert.ok(x>2000);s.end();
});
test('snow sifts down from a laden fir before the lens now and then, and not where none lies',()=>{
 const s=stage({kind:'fir',x:0,z:8},'winter'),falls=()=>s.rows(KIND.dust).filter(r=>r[11]>0).length;s.ctx.winter=1;s.run(20);assert.equal(falls(),0);s.ctx.snow=.6;s.run(12);assert.ok(falls()>=8,'puffs: '+falls());
 for(const r of s.rows(KIND.dust).filter(r=>r[11]>0)){assert.ok(r[1]>1&&r[1]<6&&Math.hypot(r[0],r[2]-8)<4.2,'from its boughs');assert.ok(r[7]<3.5);}s.end();
});
// The program as it is sent, and one number of it worked out here: how much of a firefly is left at x,z.
const program=s=>s.part.mesh.material._shaderPath.vertexSource,left=(R,x,z)=>{let fade=1;for(let i=0;i<ROOFED;i++){const o=i*8,dx=x-R[o],dz=z-R[o+1],a=Math.max(Math.abs(dx*R[o+4]-dz*R[o+5])-R[o+2],Math.abs(dx*R[o+5]+dz*R[o+4])-R[o+3]),t=Math.min(1,Math.max(0,(a+.05)/.4));fade*=t*t*(3-2*t);}return fade;};
test('fireflies: over the grass at night, none under a roof of the village, none in the rain, none like a lamp before the lens',()=>{
 const placements=settlementPlacements('village',layout.placements??layout),s=stage({kind:'oak',x:3,z:5},'summer');s.ctx.map.placements=placements;s.light.sun.night=1;s.run(1);assert.equal(s.rows(KIND.firefly).length,MOST.firefly[0]);
 const R=s.part.mesh.material._vectors4Arrays.moRoofs,dry=createShelter({map:{placements}});assert.equal(R.length,ROOFED*8);
 // wherever she stands in the village: where a roof keeps the rain off there is none, a metre and more from all of them every one is there
 let under=0,open=0;for(let x=-56;x<=56;x+=7)for(let z=-56;z<=56;z+=7){roofsNear(placements,x,z,R);for(let i=0;i<40;i++){const a=i*2.4,d=Math.sqrt(i/40)*11.5,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(dry(px,pz)>.99){under++;assert.ok(left(R,px,pz)<.02,'in a house at '+[px,pz].map(v=>v.toFixed(1)));}else if(left(R,px,pz)>.999)open++;}}
 assert.ok(under>120&&open>under*4,under+' under roofs, '+open+' in the open');roofsNear(placements,900,900,R);assert.equal(left(R,900,900),1,'no roof, no shade');
 s.ctx.weather.rain=.6;s.run(1);assert.equal(s.rows(KIND.firefly).length,0,'it rains');s.ctx.weather.rain=0;s.run(1);assert.equal(s.rows(KIND.firefly).length,MOST.firefly[0]);assert.match(program(s),/fade\*=smoothstep\(-\.05,\.35,max\(a\.x,a\.y\)\)/);assert.match(program(s),/size\*=min\(1\.,d\*\.2\)/);s.end();
});
test('no remark swallows a line of the program: the dust under a foot grows as it goes (from 15:49 to 23:00 on 2026-12-30 it did not)',()=>{
 const s=stage(),text=program(s);assert.doesNotMatch(text,/\/\//);assert.match(text,/if\(world2\.w<=0\.\)size\*=\.45\+1\.35\*sqrt\(age\);/);assert.equal((text.match(/{/g)??[]).length,(text.match(/}/g)??[]).length);s.end();
});
