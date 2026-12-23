import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBraid,BRAID} from '../src/v03/braid.js';

const AT=[[-.079,.099,.089],[-.087,.025,.118],[-.093,-.051,.149],[-.095,-.125,.164]]; // from Spine2, upright (scripts/cast-rig/braidw.py)
function lady(scale=1,unit=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,v,q)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.copyFrom(v);n.rotationQuaternion=q??new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,Vector3.Zero());root.scaling.setAll(scale);const rig=add('Armature',root,Vector3.Zero());rig.scaling.setAll(unit);
 // the bone lies turned, as bones do; the cloth's joints were made upright
 const bone=Quaternion.RotationYawPitchRoll(.3,.15,-.2),un=Quaternion.Inverse(bone),spine=add('mixamorig:Spine2',rig,new Vector3(0,1.261,-.02).scale(1/unit),bone.clone());
 let parent=spine,was=null;AT.forEach((p,i)=>{const v=new Vector3(...p);parent=add('cloth_br'+i,parent,(was?v.subtract(was):v.rotateByQuaternionToRef(un,new Vector3())).scale(1/unit),was?null:un.clone());was=v;});
 const shoulder=add('mixamorig:RightArm',spine,new Vector3(-.13,.023,.006).rotateByQuaternionToRef(un,new Vector3()).scale(1/unit),un.clone()),elbow=add('mixamorig:RightForeArm',shoulder,new Vector3(-.03,-.22,0).scale(1/unit)),hand=add('mixamorig:RightHand',elbow,new Vector3(-.01,-.20,.01).scale(1/unit));
 const braid=createBraid(nodes,root,{random:()=>0});return {engine,root,spine,bone,shoulder,elbow,hand,braid,links:nodes.filter(n=>n.name.startsWith('cloth_br')),run(n,fps=60,f=null){let far=0,deep=9;for(let i=0;i<n;i++){f?.(i/fps,1/fps);braid.update(1/fps);for(const e of braid.ends()){far=Math.max(far,e.off);deep=Math.min(deep,e.depth);}}return {far,deep};}};
}
const stride=(l,pace,fps)=>(t,h)=>{l.root.position.z+=pace*h;l.root.position.y=.035*Math.abs(Math.sin(t*2*Math.PI*1.45));l.spine.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),.22*Math.sin(t*2*Math.PI*1.45)).multiply(l.bone);};

test('a body without a plait gets none',()=>{const engine=new NullEngine(),scene=new Scene(engine),r=new TransformNode('r',scene);assert.equal(createBraid([r],r),null);engine.dispose();});

test('standing, the plait hangs where it was painted, on a rig of any unit',()=>{
 for(const [scale,unit] of [[1,1],[1.1,.01]]){const l=lady(scale,unit),{far}=l.run(240);assert.ok(far<.012,scale+' '+unit+': '+far);l.engine.dispose();}
});

test('running, it swings more to its end, and never into the breast; standing again it comes home',()=>{
 for(const fps of [30,60,144]){const l=lady();l.run(30);const {deep}=l.run(fps*3,fps,stride(l,5,fps));assert.ok(deep>.93,fps+' fps, depth '+deep);
  let low=9,high=-9,first=0,tip=0;l.run(fps*2,fps,t=>{stride(l,5,fps)(t,1/fps);const e=l.braid.ends();low=Math.min(low,e[4].x);high=Math.max(high,e[4].x);first=Math.max(first,e[1].off);tip=Math.max(tip,e[4].off);});
  assert.ok(high-low>.02,'it swings: '+(high-low));assert.ok(tip>first*1.5,'the end more than the root');
  l.spine.rotationQuaternion=l.bone.clone();l.run(fps*3,fps);assert.ok(l.braid.ends()[4].off<.015,'home');l.engine.dispose();}
});

test('a cord does not stretch or fold',()=>{
 const l=lady(),len=AT.slice(1).map((p,i)=>Math.hypot(...p.map((v,k)=>v-AT[i][k])));l.run(2);l.run(120,60,t=>{stride(l,6,60)(t,1/60);const e=l.braid.ends();
  for(let i=0;i<3;i++)assert.ok(Math.abs(Math.hypot(e[i+1].x-e[i].x,e[i+1].y-e[i].y,e[i+1].z-e[i].z)-len[i])<1e-3);
  for(let i=1;i<4;i++){const a=new Vector3(e[i].x-e[i-1].x,e[i].y-e[i-1].y,e[i].z-e[i-1].z).normalize(),b=new Vector3(e[i+1].x-e[i].x,e[i+1].y-e[i].y,e[i+1].z-e[i].z).normalize();assert.ok(Vector3.Dot(a,b)>.80,'link '+i+' '+Vector3.Dot(a,b));}});l.engine.dispose();
});

test('an arm laid across pushes it aside',()=>{
 const l=lady();l.run(60);const before=l.braid.ends()[4];l.shoulder.rotationQuaternion=l.shoulder.rotationQuaternion.multiply(Quaternion.RotationAxis(Vector3.Right(),-1.1));l.elbow.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),.9);l.run(60);const after=l.braid.ends()[4];
 assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<BRAID.room[3]+.01);assert.ok(after.depth>.93);l.engine.dispose();
});

test('behind somebody in the saddle it lies close; a cut or a long frame does not throw it',()=>{
 const l=lady();l.braid.hold(true);l.run(60);const {far}=l.run(180,60,stride(l,8,60));assert.ok(far<.032,String(far));l.braid.hold(false);
 l.root.position.set(50,0,9);l.run(1);assert.ok(l.braid.ends()[4].off<.04);l.root.position.x+=.5;l.braid.update(.6);l.braid.update(0);for(const n of l.links)for(const k of ['x','y','z','w'])assert.ok(Number.isFinite(n.rotationQuaternion[k]));l.braid.rest();l.engine.dispose();
});
