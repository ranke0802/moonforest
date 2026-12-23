import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createClothTrail,CLOTH} from '../src/v03/cloth-trail.js';
import {createPlates} from '../src/v03/plates.js';

function body(scale=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const root=new TransformNode('elena',scene),spine=new TransformNode('mixamorig:Spine2',scene),cape=new TransformNode('cloth_cape',scene);
 root.scaling.setAll(scale);spine.parent=root;spine.position.set(0,1.26,0);spine.rotationQuaternion=Quaternion.RotationYawPitchRoll(.2,.1,0);
 // upright in the bind pose, whatever its bone does
 cape.parent=spine;cape.position.set(0,.04,-.02);cape.rotationQuaternion=spine.rotationQuaternion.clone().invert();
 const trail=createClothTrail(scene,[spine,cape],root,{random:()=>0});return {engine,scene,root,spine,cape,trail};
}
const end=(cape,l=.24)=>{cape.computeWorldMatrix(true);return Vector3.Down().rotateByQuaternionToRef(cape.absoluteRotationQuaternion,new Vector3()).scale(l).add(cape.getAbsolutePosition());};

test('a body without cloth joints gets no trail',()=>{const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('r',scene);assert.equal(createClothTrail(scene,[root],root),null);engine.dispose();});

test('at rest the cloth hangs where the model has it',()=>{
 const b=body();for(let i=0;i<240;i++)b.trail.update(1/60);
 const e=end(b.cape),p=b.cape.getAbsolutePosition();assert.ok(Math.hypot(e.x-p.x,e.z-p.z)<.03,'only a breath of wind');b.engine.dispose();
});

test('running forward the cape trails behind and never further than its room; standing it comes back',()=>{
 for(const fps of [30,60,120]){
  const b=body();for(let i=0;i<fps*2;i++){b.root.position.z+=5/fps;b.trail.update(1/fps);}
  const e=end(b.cape),p=b.cape.getAbsolutePosition(),behind=p.z-e.z;assert.ok(behind>.05&&behind<=CLOTH.cloth_cape.back+.02,fps+' fps: '+behind);
  for(let i=0;i<fps*3;i++)b.trail.update(1/fps);const q=end(b.cape),r=b.cape.getAbsolutePosition();assert.ok(Math.hypot(q.x-r.x,q.z-r.z)<.03);b.engine.dispose();
 }
});

test('walking backward the cape does not go into the back',()=>{
 const b=body();for(let i=0;i<120;i++){b.root.position.z-=3/60;b.trail.update(1/60);}
 const e=end(b.cape),p=b.cape.getAbsolutePosition();assert.ok(e.z-p.z<CLOTH.cloth_cape.front+.01,String(e.z-p.z));b.engine.dispose();
});

test('a cut to another place starts the cloth at rest, and a long frame does not throw it',()=>{
 const b=body(1.1);for(let i=0;i<30;i++)b.trail.update(1/60);
 b.root.position.set(40,0,-12);b.trail.update(1/60);let e=end(b.cape,.264),p=b.cape.getAbsolutePosition();assert.ok(Math.hypot(e.x-p.x,e.z-p.z)<.04);
 b.root.position.x+=.6;b.trail.update(.5);for(const k of ['x','y','z','w'])assert.ok(Number.isFinite(b.cape.rotationQuaternion[k]));b.engine.dispose();
});

test('with somebody close behind, the scarf lies flat on the back, at a gallop too; alone it flies again',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const root=new TransformNode('joachim',scene),spine=new TransformNode('mixamorig:Spine2',scene),one=new TransformNode('cloth_scarf1',scene),two=new TransformNode('cloth_scarf2',scene);
 spine.parent=root;spine.position.set(0,1.26,0);one.parent=spine;one.position.set(0,.04,-.10);two.parent=one;two.position.set(0,-.17,-.05);
 const trail=createClothTrail(scene,[spine,one,two],root,{random:()=>0}),run=n=>{for(let i=0;i<n;i++){root.position.z+=6/60;trail.update(1/60);}const e=end(two,CLOTH.cloth_scarf2.length);return root.position.z-e.z;};
 const loose=run(120);trail.hold(true);const held=run(120);assert.ok(loose>.25&&held<.12,loose+' '+held);trail.hold(false);assert.ok(run(180)>.25);engine.dispose();
});

// User 2026-12-23: walking, the cross lay level for a moment (92 degrees from where it hangs; casting, 153). Its chain is 5 cm and its end was let up by 8.
// How her chest really goes in those clips, in millimetres every twentieth of a second.
const CHEST=Object.freeze({
 walk:Object.freeze({pace:1.4,loop:true,mm:[0,7,-1,-22,-41,-50,-52,-53,-48,-32,-16,-6,-6,-16,-30,-47,-56,-57,-48,-32,-12]}),
 run:Object.freeze({pace:5,loop:true,mm:[0,28,49,37,7,-16,-20,5,35,46,31,6]}),
 cast:Object.freeze({pace:0,loop:false,mm:[0,0,-4,-16,-34,-56,-79,-93,-93,-74,-35,19,61,82,94,100,101,98,94,90,89,86,81,76]}),
});
// degrees from rest, walking, running, casting, as it was before
const LONG=Object.freeze({cloth_cape:[20.45,38.33,2.21],cloth_lockL:[20.9,29.2,2.99],cloth_bag:[7.55,7.8,0],cloth_pouch:[7.79,8.65,0],cloth_tieL:[2.94,5.58,1.36],cloth_hood:[10.01,10.73,1.58],cloth_waist:[6.06,6.5,1.31],cloth_scarf1:[28.16,43.27,3.23]});
function mostSwing(name,{pace,loop,mm}){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const root=new TransformNode('elena',scene),spine=new TransformNode('mixamorig:Spine2',scene),node=new TransformNode(name,scene);
 spine.parent=root;spine.position.set(0,1.26,0);node.parent=spine;node.position.set(0,0,.1);const trail=createClothTrail(scene,[spine,node],root,{random:()=>0});
 const n=mm.length,height=t=>{const k=t*20,i=Math.floor(k),f=k-i,at=q=>mm[loop?q%n:Math.min(n-1,q)];return (at(i)+(at(i+1)-at(i))*f)/1000;};let most=0;
 for(let i=0;i<30;i++)trail.update(1/60);
 for(let i=0;i<(loop?240:80);i++){const t=i/60;root.position.z+=pace/60;spine.position.y=1.26+height(t);trail.update(1/60);node.computeWorldMatrix(true);
  const down=Vector3.Down().rotateByQuaternionToRef(node.absoluteRotationQuaternion,new Vector3());most=Math.max(most,Math.acos(Math.max(-1,Math.min(1,-down.y)))*180/Math.PI);}
 engine.dispose();return most;
}
test('a short cord never swings up to its own knot, walking, running or casting; longer ones go as they went',()=>{
 const short=Object.keys(CLOTH).filter(name=>CLOTH[name].length<.08);assert.deepEqual(short,['cloth_cross','cloth_band']);
 for(const name of short)for(const [way,path] of Object.entries(CHEST)){const most=mostSwing(name,path);assert.ok(most<35,`${name}, ${way}: ${most.toFixed(0)} degrees`);}
 // as they went before the short ones were held back
 for(const [name,was] of Object.entries(LONG)){const now=Object.values(CHEST).map(path=>mostSwing(name,path));now.forEach((v,i)=>assert.ok(Math.abs(v-was[i])<.05,`${name}: ${v.toFixed(2)}, was ${was[i]}`));}
});

// ----- the cape over the arms (cape-arms.js) -----
function shoulders(){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const add=(name,parent,x,y,z,q)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=q??new Quaternion();return n;};
 const root=add('elena',null,0,0,0),spine=add('mixamorig:Spine2',root,0,1.26,-.02),nodes=[spine,add('cloth_cape',spine,0,.04,0)],by={};
 for(const [side,letter,s] of [['Left','L',1],['Right','R',-1]]){
  // bones lie as bones do: turned, so that nothing rests on their being upright
  const bone=Quaternion.RotationYawPitchRoll(.7*s,.4,1.1*s),un=bone.clone().invert(),shoulder=add('mixamorig:'+side+'Shoulder',spine,s*.036,.045,.008,bone),arm=add('mixamorig:'+side+'Arm',shoulder,0,0,0,un.clone());
  arm.position=new Vector3(s*.100,-.025,-.008).rotateByQuaternionToRef(un,new Vector3());const elbow=add('mixamorig:'+side+'ForeArm',arm,s*.0265,-.201,-.001);
  for(const k of ['F','B']){const c=add('cloth_cape'+letter+k,shoulder,0,0,0,un.clone());c.position=arm.position.clone();by[letter+k]=c;nodes.push(c);}
  nodes.push(shoulder,arm,elbow);by[side]={arm,un};
 }
 const trail=createClothTrail(scene,nodes,root,{random:()=>0});
 // the arm as the skeleton turns it: about its shoulder, in the body's frame
 const pose=(side,q)=>{by[side].arm.rotationQuaternion=by[side].un.multiply(q);for(let i=0;i<60;i++)trail.update(1/60);};
 const hang=name=>{by[name].computeWorldMatrix(true);const v=Vector3.Down().rotateByQuaternionToRef(by[name].absoluteRotationQuaternion,new Vector3());return {ahead:Math.atan2(v.z,-v.y),out:Math.asin(v.x)};};
 return {engine,root,trail,pose,hang};
}
const near=(a,b,by=.05)=>assert.ok(Math.abs(a-b)<by,a+' ~ '+b),swung=a=>Quaternion.RotationAxis(new Vector3(1,0,0),-a);
test('hanging arms leave the cape as it was made',()=>{const b=shoulders();b.pose('Left',new Quaternion());for(const n of ['LF','LB','RF','RB']){near(b.hang(n).ahead,0,.02);near(b.hang(n).out,0,.02);}b.engine.dispose();});
test('an arm swung forward takes the cloth before it, one swung back the cloth behind it, the other half hangs',()=>{
 const b=shoulders();b.pose('Left',swung(.8));near(b.hang('LF').ahead,.76,.08);near(b.hang('LB').ahead,0);near(b.hang('RF').ahead,0);
 b.pose('Left',swung(-.8));near(b.hang('LF').ahead,0);near(b.hang('LB').ahead,-.76,.08);
 b.pose('Right',swung(-.8));near(b.hang('RB').ahead,-.76,.08);near(b.hang('RF').ahead,0);b.engine.dispose();
});
test('the arm’s twist about its own length moves no cloth; raised to the side it takes both halves out',()=>{
 const b=shoulders(),along=new Vector3(.0265,-.201,-.001).normalize();b.pose('Left',Quaternion.RotationAxis(along,1.2));for(const n of ['LF','LB']){near(b.hang(n).ahead,0,.02);near(b.hang(n).out,0,.02);}
 b.pose('Left',Quaternion.RotationAxis(new Vector3(0,0,1),.6));for(const n of ['LF','LB'])near(b.hang(n).out,.54,.08);
 b.pose('Right',Quaternion.RotationAxis(new Vector3(0,0,1),-.6));for(const n of ['RF','RB'])near(b.hang(n).out,-.54,.08);b.engine.dispose();
});
test('wherever she faces and however she leans, the cape keeps to her body',()=>{
 const b=shoulders();b.pose('Left',swung(.8));b.root.rotationQuaternion=Quaternion.RotationYawPitchRoll(2.2,0,0);for(let i=0;i<60;i++)b.trail.update(1/60);
 const f=b.root.getDirection(new Vector3(0,0,1)),c=b.root.getScene().transformNodes.find(n=>n.name==='cloth_capeLF');c.computeWorldMatrix(true);const v=Vector3.Down().rotateByQuaternionToRef(c.absoluteRotationQuaternion,new Vector3());near(Math.atan2(v.x*f.x+v.z*f.z,-v.y),.76,.08);b.engine.dispose();
});

test('each thing swings as its stuff would: a bag slowly and far, a cross quickly and little, a hood hardly',()=>{
 const run=name=>{const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const root=new TransformNode('r',scene),body=new TransformNode('mixamorig:Spine2',scene),j=new TransformNode(name,scene);body.parent=root;body.position.y=1.2;j.parent=body;
  const trail=createClothTrail(scene,[body,j],root,{random:()=>0}),l=CLOTH[name].length,x=()=>{const e=end(j,l),p=j.getAbsolutePosition();return e.x-p.x;};for(let i=0;i<30;i++)trail.update(1/60);
  // a step to the side, then stillness: how far it goes, and how often it passes the middle in the first second and a half
  root.position.x+=.12;let far=0,cross=0,was=0;for(let i=0;i<90;i++){trail.update(1/60);const v=x();far=Math.max(far,Math.abs(v));if(v*was<0&&Math.abs(v-was)>2e-4)cross++;was=v;}engine.dispose();return {far,cross};};
 const bag=run('cloth_bag'),chain=run('cloth_cross'),hood=run('cloth_hood');assert.ok(bag.far>.02&&bag.far<=CLOTH.cloth_bag.side+.004,'bag '+bag.far);assert.ok(chain.far<=CLOTH.cloth_cross.side+.002&&hood.far<=CLOTH.cloth_hood.side+.002);assert.ok(chain.cross>bag.cross,'cross '+chain.cross+' bag '+bag.cross);
});

test('what hangs on a skirt goes after the skirt',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const root=new TransformNode('r',scene),strip=new TransformNode('cloth_sk1A',scene),bag=new TransformNode('cloth_bag',scene);strip.parent=root;strip.position.y=1;bag.parent=strip;
 const trail=createClothTrail(scene,[strip,bag],root,{random:()=>0});assert.equal(trail.joints.find(j=>j.node===bag).late,true);for(let i=0;i<120;i++)trail.update(1/60);
 strip.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),-.6);for(let i=0;i<120;i++)trail.update(1/60);const d=end(bag,1).subtract(bag.getAbsolutePosition());assert.ok(Math.abs(Math.atan2(d.z,-d.y)-.6)<.08,'it leans with the cloth it lies on');engine.dispose();
});

test('a shoulder plate stays one piece and turns half as far as the arm',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const add=(name,parent,q)=>{const n=new TransformNode(name,scene);n.parent=parent;n.rotationQuaternion=q??new Quaternion();return n;};
 const a=Quaternion.RotationYawPitchRoll(.5,.2,-.4),b=Quaternion.RotationYawPitchRoll(-.3,.6,.1),shoulder=add('mixamorig:LeftShoulder',null,a.clone()),arm=add('mixamorig:LeftArm',shoulder,Quaternion.Inverse(a).multiply(b)),plate=add('cloth_plL',shoulder,Quaternion.Inverse(a)),ghost=add('cloth_pgL',arm,Quaternion.Inverse(b));
 const plates=createPlates([shoulder,arm,plate,ghost]);plates.update();plate.computeWorldMatrix(true);assert.ok(Math.abs(Quaternion.Dot(plate.absoluteRotationQuaternion,new Quaternion()))>1-1e-6,'at rest as it was made');
 arm.rotationQuaternion=Quaternion.Inverse(a).multiply(Quaternion.RotationAxis(Vector3.Forward(),1.4)).multiply(b);plates.update();plate.computeWorldMatrix(true);const turned=2*Math.acos(Math.min(1,Math.abs(plate.absoluteRotationQuaternion.w)));assert.ok(Math.abs(turned-.7)<1e-3,String(turned));plates.rest();assert.equal(createPlates([shoulder,arm]),null);engine.dispose();
});
