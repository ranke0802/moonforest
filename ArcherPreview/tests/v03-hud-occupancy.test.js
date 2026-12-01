import assert from 'node:assert/strict';
import test from 'node:test';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createHudOccupancy} from '../src/v03/hud-occupancy.js';
import {keepOnScreen} from '../src/v03/guide-on-screen.js';

// Astra 0012 (2026-11-29): the guide light's centre sat behind the touch quest panel,
// the attack and guard buttons, and the PC guide card. Boxes are measured when the HUD
// changes (ResizeObserver), never per frame; the light slides toward the middle.
const W=844,H=390;
function fakeDoc(parts){
 const els=parts.map(([selector,left,top,width,height])=>({selector,isConnected:true,box:{left,top,width,height,right:left+width,bottom:top+height},getBoundingClientRect(){return this.box;}}));
 const doc={querySelectorAll:selector=>els.filter(el=>el.selector===selector)};
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width:W,height:H,right:W,bottom:H})};
 let callback=null;const observed=new Set();
 class Observer{constructor(fn){callback=fn;}observe(el){observed.add(el);}unobserve(el){observed.delete(el);}disconnect(){observed.clear();}}
 return {doc,canvas,els,Observer,fire:()=>callback?.(),observed};
}
const touchHud=()=>fakeDoc([['.v03-quest',18,74,301,75],['#attack-button',640,240,80,80],['#guard-button',600,190,70,70],['#dot-minimap',740,10,90,90]]);
const ndc=(px,py)=>({x:px/W*2-1,y:1-py/H*2});
const px=p=>[(p.x+1)/2*W,(1-p.y)/2*H];

test('points behind the touch quest panel and the attack/guard buttons slide out toward the middle',()=>{
 const f=touchHud(),hud=createHudOccupancy({doc:f.doc,canvas:f.canvas,Observer:f.Observer});
 assert.equal(hud.boxes.length,4);assert.equal(f.observed.size,5,'the parts and the canvas are watched');
 for(const [x,y] of [[292,137],[675,273],[634,221]]){
  const p=ndc(x,y),before={...p};
  assert.equal(hud.avoid(p),true,`(${x},${y}) is covered`);
  const [sx,sy]=px(p);
  for(const el of f.els){const b=el.box;assert.ok(!(sx>b.left-14&&sx<b.right+14&&sy>b.top-14&&sy<b.bottom+14),`(${sx.toFixed(0)},${sy.toFixed(0)}) clear of ${el.selector}`);}
  assert.equal(Math.sign(p.x),Math.sign(before.x),'same side of the screen');
 }
 const free=ndc(422,195);assert.equal(hud.avoid(free),false,'the middle is free');
 hud.dispose();
});

test('a part that hides is dropped when the observer reports it; one built later is found on rescan',()=>{
 const f=touchHud(),hud=createHudOccupancy({doc:f.doc,canvas:f.canvas,Observer:f.Observer});
 f.els[0].box={left:0,top:0,width:0,height:0,right:0,bottom:0};f.fire();
 assert.equal(hud.boxes.length,3);assert.equal(hud.avoid(ndc(292,137)),false,'the hidden quest panel no longer counts');
 const late={selector:'.v03-tip',isConnected:true,box:{left:200,top:100,width:200,height:80,right:400,bottom:180},getBoundingClientRect(){return this.box;}};
 f.els.push(late);hud.rescan();
 assert.equal(hud.boxes.length,4);assert.equal(hud.avoid(ndc(300,140)),true);
 late.isConnected=false;f.fire();assert.equal(hud.boxes.length,3,'a removed part is let go');
 hud.dispose();assert.equal(f.observed.size,0);
});

test('the guide light is drawn clear of the HUD at both camera radii',t=>{
 const engine=new NullEngine({renderWidth:W,renderHeight:H}),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>engine.dispose());
 const f=touchHud(),hud=createHudOccupancy({doc:f.doc,canvas:f.canvas,Observer:f.Observer});
 for(const radius of [2.5,8.5])for(let a=0;a<6.28;a+=.35){
  const camera=new ArcRotateCamera('c',a,1.1,radius,new Vector3(0,1.5,0),scene);camera.fov=.65;
  for(const target of [[40,1,0],[-40,1,0],[0,1,40],[0,1,-40],[25,6,25]]){
   const out=keepOnScreen(camera,...target,{},hud);
   const v=Vector3.TransformCoordinates(new Vector3(out.x,out.y,out.z),camera.getViewMatrix().multiply(camera.getProjectionMatrix()));
   const [sx,sy]=px(v);
   for(const el of f.els){const b=el.box;assert.ok(!(sx>b.left&&sx<b.right&&sy>b.top&&sy<b.bottom),`r ${radius} a ${a.toFixed(2)} (${sx.toFixed(0)},${sy.toFixed(0)}) behind ${el.selector}`);}
  }
  camera.dispose();
 }
});

// Astra 0013 (2026-11-29): at a 2.5 m radius the pulled point sat 0.2-0.55 m under the
// plains, so the ground hid the light. A moved point must be above the ground as well.
test('a pulled light stays above the ground and clear of the HUD, close and far',t=>{
 const engine=new NullEngine({renderWidth:W,renderHeight:H}),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>engine.dispose());
 const f=touchHud(),hud=createHudOccupancy({doc:f.doc,canvas:f.canvas,Observer:f.Observer});
 const hills=(x,z)=>.6*Math.sin(x*.3)+.4*Math.cos(z*.25);
 let checked=0;
 for(const [radius,beta] of [[2.5,1.3],[2.5,1.1],[8.5,1.1],[8.5,.9]])for(let a=0;a<6.28;a+=.2){
  const target=new Vector3(0,hills(0,0)+1.5,0),camera=new ArcRotateCamera('c',a,beta,radius,target,scene);camera.fov=.65;
  for(const goal of [[40,1,0],[-40,1,0],[0,1,40],[0,1,-40],[25,1,-25],[-30,1,10]]){
   const out=keepOnScreen(camera,goal[0],hills(goal[0],goal[2])+1.2,goal[2],{},hud,hills);
   if(!out.moved)continue;checked++;
   assert.ok(out.y>=hills(out.x,out.z)+.45-1e-6,`r ${radius} b ${beta} a ${a.toFixed(1)}: ${(out.y-hills(out.x,out.z)).toFixed(2)} m above the ground`);
   const v=Vector3.TransformCoordinates(new Vector3(out.x,out.y,out.z),camera.getViewMatrix().multiply(camera.getProjectionMatrix()));
   assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1,'on screen');
   const [sx,sy]=px(v);
   for(const el of f.els){const b=el.box;assert.ok(!(sx>b.left&&sx<b.right&&sy>b.top&&sy<b.bottom),`r ${radius} a ${a.toFixed(1)} behind ${el.selector}`);}
  }
  camera.dispose();
 }
 assert.ok(checked>100,`enough pulled points (${checked})`);
});

test('a wide quest panel does not pin a sideward route cue to the rider',()=>{
 const f=fakeDoc([['.v03-quest',10,83,398,120]]);
 const hud=createHudOccupancy({doc:f.doc,canvas:f.canvas,Observer:f.Observer});
 try{const p=ndc(220,154),x=p.x;assert.ok(hud.avoid(p));assert.equal(p.x,x);assert.equal(hud.covers(p.x,p.y),false);}finally{hud.dispose();}
});
