import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createSkirtLegs,SKIRT} from '../src/v03/skirt-legs.js';
import {createArmRoom,ROOM} from '../src/v03/arm-room.js';

const N=8;
function lady(scale=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,0,0,0);root.scaling.setAll(scale);const hips=add('mixamorig:Hips',root,.003,SKIRT.hips,.016),arms={};
 for(const [s,o] of [['Left',1],['Right',-1]]){const hip=add('mixamorig:'+s+'UpLeg',hips,.074*o,-.083,-.016),knee=add('mixamorig:'+s+'Leg',hip,.021*o,-.369,-.007);add('mixamorig:'+s+'Foot',knee,.013*o,-.388,-.023);
  const arm=add('mixamorig:'+s+'Arm',hips,.13*o,.327,-.03),fore=add('mixamorig:'+s+'ForeArm',arm,.026*o,-.201,0),hand=add('mixamorig:'+s+'Hand',fore,.058*o,-.209,.016);arms[s]={arm,fore,hand};}
 const [y0,y1,y2]=SKIRT.heights;for(let i=0;i<N;i++){const f=i*2*Math.PI/N,dx=Math.sin(f),dz=Math.cos(f),a=SKIRT.at[i],k=SKIRT.knee[i]-a,h=SKIRT.hem[i]-SKIRT.knee[i],A=add('cloth_sk'+i+'A',hips,SKIRT.middle[0]+dx*a,y0-SKIRT.hips,SKIRT.middle[1]+dz*a),B=add('cloth_sk'+i+'B',A,dx*k,y1-y0,dz*k);add('hem'+i,B,dx*h,y2-y1,dz*h);}
 const skirt=createSkirtLegs(nodes,root),room=createArmRoom(nodes,root,skirt),at=n=>{n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 return {engine,root,arms,skirt,room,at,run(n,fps=60,each=null){for(let i=0;i<n;i++){each?.(i);skirt.update(1/fps);room.update(1/fps);}},swing(s,x,z=0){arms[s].arm.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),-x).multiply(Quaternion.RotationAxis(Vector3.Forward(),z));}};
}
test('the skirt knows what stands in it',()=>{
 const l=lady(),away=new Vector3();l.run(30);assert.ok(l.skirt.inside(new Vector3(-.10,.75,0),away)>.04);assert.ok(away.x<-.9);assert.ok(l.skirt.inside(new Vector3(-.30,.75,0),away)<-.05);assert.ok(l.skirt.inside(new Vector3(-.1,1.2,0),away)<0,'above the waist');assert.ok(l.skirt.inside(new Vector3(-.1,.05,0),away)<0,'below the hem');
 // the bag at her left front is thicker than the skirt at her right front
 const left=l.skirt.inside(new Vector3(.12,.85,.16),away),right=l.skirt.inside(new Vector3(-.12,.85,.16),away);assert.ok(left>right+.06,left+' '+right);l.engine.dispose();
});
test('hanging arms are left as they are, or nearly',()=>{const l=lady();l.swing('Right',0,-.10);const before=l.at(l.arms.Right.hand);l.run(30,60,()=>l.swing('Right',0,-.10));assert.ok(Vector3.Distance(before,l.at(l.arms.Right.hand))<.03);l.engine.dispose();});
test('a hand that would go into the skirt goes round it, at any size',()=>{
 for(const scale of [1,1.1])for(const s of ['Left','Right']){const l=lady(scale),away=new Vector3();for(const x of [-.4,-.2,0,.2,.4,.6]){const z=s==='Left'?-.22:.22;l.run(20,60,()=>l.swing(s,x,z));const h=l.at(l.arms[s].hand);assert.ok(l.skirt.inside(h,away)<.006*scale,s+' '+x+': '+l.skirt.inside(h,away));}l.engine.dispose();}
});
test('a pose that stays is not turned twice, and it comes back softly',()=>{
 const l=lady();l.swing('Right',.1,.22);l.run(30);const first=l.at(l.arms.Right.hand);l.run(120);assert.ok(Vector3.Distance(first,l.at(l.arms.Right.hand))<.004);
 const own=Quaternion.RotationAxis(Vector3.Right(),-1.6);l.arms.Right.arm.rotationQuaternion=own.clone();l.run(1,60);const soon=1-Math.abs(Quaternion.Dot(l.arms.Right.arm.rotationQuaternion,own));l.run(90,60,()=>l.arms.Right.arm.rotationQuaternion=own.clone());assert.ok(soon>1e-5,'not at once');assert.ok(1-Math.abs(Quaternion.Dot(l.arms.Right.arm.rotationQuaternion,own))<1e-6,'then its own again');
 l.swing('Right',.1,.22);const kept=l.arms.Right.arm.rotationQuaternion.clone();l.run(5);l.room.rest();assert.ok(Math.abs(Quaternion.Dot(kept,l.arms.Right.arm.rotationQuaternion))>1-1e-9);assert.ok(ROOM.most<1);l.engine.dispose();
});
test('without a skirt there is nothing to keep clear of',()=>{const engine=new NullEngine(),scene=new Scene(engine),r=new TransformNode('r',scene);assert.equal(createArmRoom([r],r,null),null);engine.dispose();});
