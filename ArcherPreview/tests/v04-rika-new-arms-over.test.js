// What has come out of the black cape is drawn before it (src/v03/rika-new/arm-over.js; author 2026-12-30: "망토를 모델이 다 뚫잖아"): hands, forearms, hilt and sword are nearer to the eye in depth by as much as the
// cape's own outer face is, in the programs of her body, of the sword and of their lines. Here: whose corners those are, that nobody else's line changes, and that without a cape nothing is nearer than it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {outlineMaterial} from '../src/character-outlines.js';
import {SLIT,createArmOver,thingIn} from '../src/v03/rika-new/arm-over.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('along each arm from the shoulder to the finger tips, and nothing of trunk, head or legs',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rika}=p.played,body=rika.meshes.find(m=>m.isVerticesDataPresent?.('armAt')&&!m.metadata?.moonforestOutline);assert.ok(body,'a mesh with arms');
 const at=body.getVerticesData('armAt'),P=body.getVerticesData('position'),W=body.getVerticesData('matricesWeights'),J=body.getVerticesData('matricesIndices'),names=body.skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,'')),reach={Right:0,Left:0};let none=0;
 for(let i=0;i<at.length;i++){const share={};for(let k=0;k<4;k++){const n=names[J[i*4+k]],s=/^(Right|Left)(ForeArm|Hand)/.exec(n)?.[1]??(/UpLeg|Leg|Foot|Hips|Spine1?$|Head/.test(n)?'else':'near');share[s]=(share[s]??0)+W[i*4+k];}
  for(const [s,ten] of [['Right',0],['Left',10]])if(share[s]>.9){const v=at[i]-ten;assert.ok(v>=.6&&v<=3.61,`${s} ${v.toFixed(2)}`);reach[s]=Math.max(reach[s],v);}
  if(share.else>.9){assert.equal(at[i],-1);none++;}}
 assert.ok(reach.Right>3.3&&reach.Left>3.3&&none>5000,JSON.stringify([reach,none]));assert.equal(P.length/3,at.length);
 // the cape says how much; without one, or with another, nothing is nearer
 const {over}=rika;over.from({over:Float32Array.of(.09,.3,.12,0,4,.12,.09,0),nape:Float32Array.of(0,1.4,0)});assert.ok(Math.abs(over.hers.over[0]-.09)<1e-6&&over.hers.over[3]===0&&Math.abs(over.hers.nape[1]-1.4)<1e-6);over.from(null);assert.deepEqual([...over.hers.over],[0,0,0,0,0,0,0,0]);
 newRikaStep(st,[p],1/60);p.dispose();
});
// (photo 2026-12-30: "the blade comes through the slim scabbard as a bright steel wedge": the blade of the game's sword is 27 mm thick at its root, her sheath 20)
test('a blade in its sheath ends at the mouth, comes out of it and goes back into it; and the character window has sword, hand and sheath where they belong',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rika}=p.played,{slit}=rika.over.hers,world={scene:st.scene,warriorScabbard:p.scabbard};attachScenes({world,actor:p.actor,container:p.container,played:p.played});
 const sword=rika.puppet.body.sword,P=sword.getVerticesData('position'),tip=sword.geometry.extend.minimum.y,step=n=>{for(let i=0;i<n;i++)newRikaStep(st,[p],1/60);};step(60);
 assert.ok(Math.abs(slit[1]-.5)<.02,'the mouth is at the guard: '+slit[1].toFixed(3));let deep=0,hilt=0;
 // every corner of the blade lies in the slit, which is smaller than the sheath all round (18.1 mm by 10.2 at the mouth, 7.7 farther down: sheath/make/sheath.py), and the hilt is untouched
 {const W=sword.computeWorldMatrix(true).m,own=Math.hypot(W[4],W[5],W[6]);for(let i=0;i<P.length;i+=3){const [x,y,z]=thingIn(slit,P[i],P[i+1],P[i+2]);if(P[i+1]<SLIT.root){deep++;assert.ok(y>=slit[1]-SLIT.dip-1e-6&&y<=slit[1]+1e-3,'below the mouth '+y);assert.ok(Math.abs(x-slit[0])*own<.0151&&Math.abs(z-slit[2])*own<.0066,'in the slit');}else{hilt++;assert.deepEqual([x,y,z],[P[i],P[i+1],P[i+2]]);}}}
 assert.ok(deep>1000&&hilt>1000,deep+' '+hilt);
 // the window: no frame begins for its picture, so every matrix has to be there already
 for(const round of [1,2]){const figure=p.played.figure(null);let worst=0,name='';assert.ok(figure.meshes.includes(sword));figure.stand(()=>{for(const m of figure.meshes)if(m.getTotalVertices?.()>0&&m.isEnabled()){const a=m.getWorldMatrix().m.slice(),b=m.computeWorldMatrix(true).m;for(let i=0;i<16;i++)if(Math.abs(a[i]-b[i])>worst){worst=Math.abs(a[i]-b[i]);name=m.name;}}});assert.ok(worst<1e-4,`picture ${round}: ${name} ${(worst*100).toFixed(1)} cm off`);step(1);}
 // and whoever opens it while she has the sword out sees her at ease, sword in its sheath, hand on the hilt, though she does something else; nothing of the game's is moved by it, and the next picture has her where she is
 {const {rig,root}=rika,place=n=>{n.computeWorldMatrix(true);return n.getWorldMatrix().multiply(root.computeWorldMatrix(true).clone().invert()).m.slice();},names=['Hips','Head','LeftHand','RightHand','LeftFoot'],all=()=>names.map(n=>place(rig.joint(n).node)),far=(a,b)=>Math.max(...a.map((m,k)=>Math.hypot(m[12]-b[k][12],m[13]-b[k][13],m[14]-b[k][14])));
  const palm=()=>{const h=rig.joint('LeftHand').node,k=rig.joint('LeftHandMiddle1').node;for(const n of [h,k])n.computeWorldMatrix(true);const c=h.getAbsolutePosition().add(k.getAbsolutePosition()).scale(.5),W=sword.computeWorldMatrix(true),a=Vector3.TransformCoordinates(new Vector3(0,.52,0),W),d=Vector3.TransformCoordinates(new Vector3(0,.86,0),W).subtract(a),u=Math.max(0,Math.min(1,Vector3.Dot(c.subtract(a),d)/d.lengthSquared()));return Vector3.Distance(c,a.add(d.scale(u)));};
  step(100);let calm=null;const seen=st.scene.onBeforeRenderObservable.add(()=>{calm=[all(),palm()];});step(1);st.scene.onBeforeRenderObservable.remove(seen);p.guard('ochs_left');step(50);assert.ok(slit[7]<-900);
  const game=[sword,p.scabbard.scabbardAnchor],before=game.map(n=>[n.parent,...n.position.asArray(),...n.rotationQuaternion?.asArray()??[]]);
  for(const round of [1,2]){let was=null;p.played.figure(null).stand(()=>{was=[all(),palm(),slit[1]];});assert.ok(far(was[0],calm[0])<.05,`picture ${round}: she stands otherwise than at ease, ${(far(was[0],calm[0])*100).toFixed(1)} cm`);/* (her weight goes from one leg to the other as she stands) */assert.ok(Math.abs(was[1]-calm[1])<.006,'the hand on the hilt');assert.ok(Math.abs(was[2]-.5)<.02,'the blade in the sheath');}
  assert.deepEqual(game.map(n=>[n.parent,...n.position.asArray(),...n.rotationQuaternion?.asArray()??[]]),before,'sword and sheath are where the game has them');
  let after=null;const next=st.scene.onBeforeRenderObservable.add(()=>{after=all();});step(1);st.scene.onBeforeRenderObservable.remove(next);assert.ok(root.isEnabled()&&after.every(m=>[...m].every(Number.isFinite)));assert.ok(far(after,calm[0])>.1,'she is in her guard again');assert.ok(slit[7]<-900,'and the whole blade is drawn');p.loose?.();step(500);assert.ok(Math.abs(slit[1]-.5)<.02,'put away');}
 // on her horse too she is seen as she last stood, with sword and sheath (nothing of the saddle's is asked for here)
 {const figure=p.played.figure({idle:null,gear:[]});assert.ok(figure.meshes.includes(sword)&&rika.sheath.meshes.every(m=>figure.meshes.includes(m)));let mouth=0;figure.stand(()=>{mouth=slit[1];});assert.ok(Math.abs(mouth-.5)<.02);step(1);}
 // Put somewhere else between two frames of the game (photo 2026-12-30: one picture with a sword in the air and nobody at it): whoever draws a picture then sees her there, her cape with her
 {const {root,cloak}=rika,{actor}=p,seen=st.scene.onBeforeRenderObservable,end=st.scene.onAfterRenderObservable;for(let i=0;i<400&&!cloak.ready;i++)await new Promise(done=>setTimeout(done,10));step(5);actor.position.x+=30;actor.position.z-=12;actor.computeWorldMatrix(true);st.scene._renderId++;seen.notifyObservers(st.scene);
  const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),cape=cloak.meshes[0],at=cape.getVerticesData('position'),n=cape.parent;n.computeWorldMatrix(true);const {indexStart,indexCount}=cape.subMeshes[0],used=new Set(Array.from(cape.getIndices()).slice(indexStart,indexStart+indexCount));let off=0;for(const c of used)off=Math.max(off,Math.hypot(at[c*3]+n.getAbsolutePosition().x-actor.position.x,at[c*3+2]+n.getAbsolutePosition().z-actor.position.z));
  assert.ok(root.isEnabled()&&far(root.position,actor.position)<.3,`she stands ${far(root.position,actor.position).toFixed(1)} m beside it`);assert.ok(off<1.2,`her cape hangs ${off.toFixed(1)} m beside her`);end.notifyObservers(st.scene);step(2);}
 // drawn: the mouth goes along the blade from the guard to the tip, never back by much, and then there is none; put away: the same from the tip
 const out=()=>slit[7]<-900;p.attack();let last=.5,back=0,seen=0;for(let i=0;i<60&&!out();i++){step(1);if(out())break;back=Math.max(back,slit[1]-last);last=slit[1];seen++;}
 assert.ok(out(),'out of its sheath');assert.ok(last<tip+.45,`the last of it in the sheath: ${last.toFixed(2)}, the tip is at ${tip.toFixed(2)}`);assert.ok(back<.06,'back '+back.toFixed(3));t.diagnostic(`drawn in ${seen} pictures, last seen in it at ${last.toFixed(2)} (tip ${tip.toFixed(2)})`);
 step(30);assert.ok(out(),'in her hand the whole blade is drawn');let first=null;for(let i=0;i<700&&!(slit[1]>.48);i++){step(1);if(!out())first??=slit[1];}assert.ok(Math.abs(slit[1]-.5)<.02,'put away');assert.ok(first<tip+.45,'it goes in with the tip first: '+first?.toFixed(2));
 rika.wear(false);assert.ok(out(),'another’s sword is a whole one');p.dispose();
});
test('a line of its own for whoever has something of his own in it; everybody else’s is the very one it was',t=>{
 const st=newRikaStage();t.after(()=>st.release());const {scene}=st,plain=outlineMaterial(scene,'painted-hero'),text=plain.shaderPath.vertexSource,more={key:'x',attributes:['armAt'],uniforms:['u'],head:'uniform vec4 u;\n',main:'gl_Position.z+=u.x;',bind(){}},own=outlineMaterial(scene,'painted-hero',more);
 assert.notEqual(own,plain);assert.equal(outlineMaterial(scene,'painted-hero',more),own);assert.equal(outlineMaterial(scene,'painted-hero'),plain);assert.equal(own.name,plain.name);assert.ok(!text.includes('uniform vec4 u;'));
 const v=own.shaderPath.vertexSource;assert.ok(v.indexOf('uniform vec4 u;')<v.indexOf('void main')&&v.endsWith('gl_Position.z+=u.x;}'));assert.equal(v.replace('uniform vec4 u;\n','').replace('gl_Position.z+=u.x;',''),text);assert.ok(own.options.attributes.includes('armAt')&&own.options.uniforms.includes('u')&&!plain.options.uniforms.includes('u'));
 assert.doesNotThrow(()=>createArmOver().from(undefined));
});
