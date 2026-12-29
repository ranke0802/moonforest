// A hand on each animal of the village, by each of the three who are played (src/v03/pet-touch.js, 2026-12-29): the palm lies on it (within 2 cm, not through it), or holds something out before its mouth;
// no joint of hers goes where a joint does not go, none leaps, her feet stay, and the animal does not stand in her. Measured on the shipped skins, over the whole of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createTouchBody,HANDS,HELD,STROKES,TOUCH,touchAt,touchAway,touchDeep,touchSeconds} from '../src/v03/pet-touch.js';
import {flips,over} from './helpers/joint-angles.js';
import {partyStage} from './helpers/party-stage.js';
import {contact,jointsOf,petModel,rikaStanding,skinsOf} from './helpers/pet-stage.js';

const ANIMALS=Object.keys(STROKES),STEP=1/30;
async function rika(t){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 const {rig,pose,rows,hinge}=await rikaStanding(scene),nodes=rig.container.transformNodes,body=createTouchBody({id:'rika',root:rig.root,nodes,bones:rows,hinge,height:1.47}),joints=body.joints(),base=joints.map(node=>node.rotationQuaternion.clone()),hips=body.hips.position.clone();let laid=false;
 return {scene,body,rows,hinge,skins:skinsOf(rig.container.meshes.filter(mesh=>!/Shield|Oathblade/i.test(mesh.name))),step(o){if(laid){joints.forEach((node,i)=>node.rotationQuaternion.copyFrom(base[i]));body.hips.position.copyFrom(hips);}pose(STEP);joints.forEach((node,i)=>base[i].copyFrom(node.rotationQuaternion));hips.copyFrom(body.hips.position);laid=!!o;for(const node of nodes)node.computeWorldMatrix(true);if(o)body.apply(STEP,o);}};
}
async function of2(t,id){
 const real=console.warn;console.warn=()=>{};t.after(()=>{console.warn=real;});const stage=await partyStage(t);stage.battle.encounters=[];stage.battle.combatCount=0;stage.party.set({members:[id],active:id});assert.equal(await stage.party.prepare(),true);
 const own=stage.party.body(id);for(let i=0;i<30;i++)stage.frame();const hinge=HINGES[own.spec.id],body=createTouchBody({id,root:own.root,nodes:own.rig.joints.map(joint=>joint.node),bones:own.rig.joints,hinge,height:own.height,eyes:own.record.living?.eyes??null,room:own.record.cloth?.room??null});
 let o=null,drawn=0;const act={who:id,at:0,draw(){drawn++;if(o)body.apply(STEP/2,o);},after(){}};
 return {scene:stage.scene,body,rows:bonesOf(own.record.encounter.asset),hinge,skins:skinsOf(own.record.encounter.asset.meshes),get drawn(){return drawn;},step(x){o=x;stage.party.act(x?act:null);stage.frame();stage.frame();}};
}
async function over1(who,id,mode){
 const {body,scene}=who,S=STROKES[id],knees=body.kneels,h=body.spec.aside,away=touchAway(body.id,id,mode),deep=touchDeep(id,mode),pet=await petModel(scene,id),at=new Vector3(),look=new Vector3(),way={},measure=jointsOf(who.rows,who.hinge),T=TOUCH[mode],down=T.down+(knees?TOUCH.knees:0),end=touchSeconds(mode,knees);
 Object.assign(pet.state,{visible:true,x:-Math.sin(h)*away,z:Math.cos(h)*away,yaw:Math.PI-h});/* Joints her own stance has beyond a limit already (Joachim's right wrist) are not this gesture's. */const measured=jointsOf(who.rows,who.hinge),own={};for(let i=0;i<40;i++){who.step(null);const {angles}=measured();for(const key in angles)if(typeof angles[key]==='number')own[key]=Math.max(own[key]??0,over(key,angles[key],angles));}body.begin();
 const feet=body.legs.map(leg=>leg.toe.computeWorldMatrix(true)&&leg.toe.absolutePosition.clone()),out={bad:[],near:[],deep:0,body:0,feet:0,jump:0,wrist:0,wristSide:0,twist:0,aside:0,knee:0,when:''};let before=null;
 for(let i=0,t=0;t<=end+.1;t=++i*STEP){
  touchAt(way,mode,t,knees);const u=t-down,on=way.holds?Math.min(1,u*4):0;pet.state.press=mode==='pet'?on:0;pet.state.lean=mode==='pet'?on*.8:0;pet.state.bow=mode==='feed'?on*S.bow:0;pet.state.wag=on;pet.act(pet.state,STEP);
  if(mode==='pet')pet.body.pointToRef(S.from[0]+(S.to[0]-S.from[0])*way.along,S.from[1]+(S.to[1]-S.from[1])*way.along,true,at);else pet.body.pointToRef(S.mouth[0],S.mouth[1],false,at);pet.body.pointToRef(S.from[0]-.06,S.from[1],true,look);
  Object.assign(way,{at,look,slope:mode==='pet'?S.slope:HELD[0]+(HELD[1]-HELD[0])*deep,roll:mode==='pet'?0:1,deep,yaw:0});who.step(t<=end?way:null);
  const {angles,turns}=measure();for(const key in angles)if(typeof angles[key]==='number'&&!/twistAt|fingerSide/.test(key)&&over(key,angles[key],angles)>Math.max(.6,own[key]+.6))out.bad.push(`${key} ${angles[key].toFixed(0)} at ${t.toFixed(2)}`);
  if(before){const by=flips(before,turns);for(const joint in by)if(by[joint]>out.jump){out.jump=by[joint];out.when=joint+' at '+t.toFixed(2);}}before=turns;
  body.legs.forEach((leg,k)=>{out.feet=Math.max(out.feet,Math.hypot(leg.toe.absolutePosition.x-feet[k].x,leg.toe.absolutePosition.z-feet[k].z));out.knee=Math.max(out.knee,angles[k?'R.knee':'L.knee']);});
  if(way.holds){out.wrist=Math.max(out.wrist,Math.abs(angles['R.wristFlex']));out.wristSide=Math.max(out.wristSide,Math.abs(angles['R.wristSide']));out.twist=Math.max(out.twist,Math.abs(angles['R.foreTwist']));out.aside=Math.max(out.aside,Math.abs(angles['R.elbowSide']));if(i%7===0){const c=contact(who.skins,pet.skins[0]);out.near.push(c.near);out.deep=Math.max(out.deep,c.deep);out.body=Math.max(out.body,c.body);}}
 }
 body.end();for(let i=0;i<12;i++)who.step(null);pet.dispose();return out;
}
for(const id of ['rika','elena','joachim'])test(`${id}: a hand on each of the four, and food held out to each`,async t=>{
 const who=id==='rika'?await rika(t):await of2(t,id),wrong=[];
 for(const animal of ANIMALS)for(const mode of ['pet','feed']){
  const o=await over1(who,animal,mode),name=`${id}, ${animal}, ${mode}: `;
  t.diagnostic(name+`hand ${(Math.max(...o.near)*100).toFixed(1)} cm off at most, ${(o.deep*100).toFixed(1)} deep; animal in the body ${(o.body*100).toFixed(1)}; wrist ${o.wrist.toFixed(0)}/${o.wristSide.toFixed(0)}, forearm ${o.twist.toFixed(0)}, knee ${o.knee.toFixed(0)}, fastest joint ${o.jump.toFixed(0)}, feet ${(o.feet*100).toFixed(1)} cm`);
  const check=(fine,what)=>{if(!fine)wrong.push(name+what);};check(!o.bad.length,[...new Set(o.bad)].slice(0,6).join('; '));check(Math.max(...o.near)<=(mode==='pet'?.02:/* what she holds is between them */.04),'near '+Math.max(...o.near));check(o.deep<=.02,'deep '+o.deep);check(o.body<=.01,'body '+o.body);
  /* CLAUDE.md, a gesture at ease */check(o.wrist<=35&&o.wristSide<=20,'wrist '+o.wrist+' '+o.wristSide);check(o.twist<=80&&o.aside<=5,'forearm '+o.twist+', elbow aside '+o.aside);check(o.knee<=145,'knee '+o.knee);check(o.jump<=25,'leap '+o.jump+' '+o.when);check(o.feet<=.035,'feet '+o.feet);
 }
 assert.deepEqual(wrong,[]);
});
test('about three seconds, and nobody has two hands of the same measure',()=>{for(const mode of ['pet','feed'])assert.ok(touchSeconds(mode)>3&&touchSeconds(mode)<4.4);assert.deepEqual(Object.keys(HANDS),['rika','joachim','elena']);});
