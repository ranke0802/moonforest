import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createSleeves,SLEEVE} from '../src/v03/sleeves.js';

// One arm as the model has it (scripts/cast-rig/sleevew.py): bones turned as bones are, the cloth's joints made upright.
function arm(scale=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,v,q)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.copyFrom(v);n.rotationQuaternion=q??new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,Vector3.Zero());root.scaling.setAll(scale);
 const A=new Vector3(.13,1.284,-.014),E=new Vector3(.156,1.083,-.015),H=new Vector3(.214,.874,.001),qa=Quaternion.RotationYawPitchRoll(.4,.2,-.3),qf=Quaternion.RotationYawPitchRoll(.9,-.3,.2),ua=Quaternion.Inverse(qa),uf=Quaternion.Inverse(qf);
 const upper=add('mixamorig:LeftArm',root,A,qa.clone()),fore=add('mixamorig:LeftForeArm',upper,E.subtract(A).rotateByQuaternionToRef(ua,new Vector3()),ua.multiply(qf)),hand=add('mixamorig:LeftHand',fore,H.subtract(E).rotateByQuaternionToRef(uf,new Vector3()));
 const el=add('cloth_elL',upper,E.subtract(A).rotateByQuaternionToRef(ua,new Vector3()),ua.clone()),a=add('cloth_svLA',fore,Vector3.Zero(),uf.clone()),b=add('cloth_svLB',fore,Vector3.Zero(),uf.clone()),along=H.subtract(E).normalize(),c=add('cloth_svLC',b,along.scale(.17));
 // the lowest point of the hem, behind the arm
 const hang=new Vector3(0,0,-1);hang.subtractInPlace(along.scale(Vector3.Dot(hang,along))).normalize();const hem=add('hem',c,hang.scale(.10));
 const sleeves=createSleeves(nodes,root),foreRest=fore.rotationQuaternion.clone(),at=n=>{n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 // bend the elbow: the forearm turned about the body's own left-right line
 const bend=(x,twist=0)=>{upper.computeWorldMatrix(true);const w=Quaternion.RotationAxis(Vector3.Right(),-x).multiply(Quaternion.RotationAxis(along,twist)).multiply(qf);fore.rotationQuaternion=Quaternion.Inverse(upper.absoluteRotationQuaternion).multiply(w);};
 return {engine,root,upper,fore,hand,el,a,b,c,hem,sleeves,foreRest,bend,at,run(n,fps=60,f=null){for(let i=0;i<n;i++){f?.(i/fps);sleeves.update(1/fps);}},spot(){return at(hem).subtract(at(c)).scale(1/scale);}};
}
test('no sleeves, no work',()=>{const engine=new NullEngine(),scene=new Scene(engine),r=new TransformNode('r',scene);assert.equal(createSleeves([r],r),null);engine.dispose();});

test('with the arm hanging the sleeve is as it was painted',()=>{for(const scale of [1,1.1]){const l=arm(scale),was=l.spot();l.run(120);assert.ok(Vector3.Distance(was,l.spot())<.022,String(Vector3.Distance(was,l.spot())));l.engine.dispose();}});

test('under a level forearm it hangs straight down, whichever way the hand is turned',()=>{
 for(const twist of [-.9,0,.9]){const l=arm();l.bend(1.45,twist);l.run(150);const d=l.spot().normalize();assert.ok(d.y<-.86,twist+': '+d);l.engine.dispose();}
});

test('a raised hand lets it fall back toward the elbow',()=>{const l=arm();l.bend(2.4);l.run(150);const d=l.spot(),up=l.at(l.hand).subtract(l.at(l.fore)).normalize();assert.ok(Vector3.Dot(d,up)<-.03,String(Vector3.Dot(d,up)));assert.ok(d.y<-.05);l.engine.dispose();});

test('the elbow of the cloth turns half as far as the arm’s',()=>{
 const l=arm(),turn=n=>{n.computeWorldMatrix(true);return n.absoluteRotationQuaternion.clone();};const e0=turn(l.el),f0=turn(l.a);l.bend(1.2);l.run(2);const by=(p,q)=>2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(p,q))));assert.ok(Math.abs(by(turn(l.el),e0)-.6)<.03,String(by(turn(l.el),e0)));assert.ok(by(turn(l.fore).multiply(Quaternion.Inverse(turn(l.fore))),new Quaternion())<1e-6&&f0);l.engine.dispose();
});

test('it follows a swinging arm late, comes to rest, and a jump does not throw it',()=>{
 for(const fps of [30,144]){const l=arm();l.bend(1.45);l.run(fps*2,fps);const rest=l.spot();let far=0;l.run(fps*2,fps,t=>{l.bend(1.45+.5*Math.sin(t*9));far=Math.max(far,Vector3.Distance(rest,l.spot()));});assert.ok(far>.02&&far<.14,fps+': '+far);l.bend(1.45);l.run(fps*2,fps);assert.ok(Vector3.Distance(rest,l.spot())<.01);
  l.root.position.set(40,0,7);l.run(1);assert.ok(Vector3.Distance(rest,l.spot())<.03);l.sleeves.update(.7);l.sleeves.update(0);for(const n of [l.el,l.a,l.b,l.c])for(const k of ['x','y','z','w'])assert.ok(Number.isFinite(n.rotationQuaternion[k]));l.sleeves.rest();l.engine.dispose();}
 assert.ok(SLEEVE.long>0);
});
