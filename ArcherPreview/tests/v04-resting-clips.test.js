// The step of all clips with those at rest left out (src/resting-clips.js) against the engine's own: two scenes alike, the same things done to both, the same
// values, the same order of what is written and called, on every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {restingClips,setRestingClips} from '../src/resting-clips.js';

const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function place(){
 const engine=new NullEngine(),scene=new Scene(engine),nodes=[],groups=[],said=[];scene.useConstantAnimationDeltaTime=true;
 for(let k=0;k<24;k++){const node=new TransformNode('joint'+k,scene);node.rotationQuaternion=Quaternion.Identity();nodes.push(node);}
 const group=(name,loop,length)=>{
  const one=new AnimationGroup(name,scene);
  nodes.forEach((node,k)=>{
   const move=new Animation(name+'-move'+k,'position',30,Animation.ANIMATIONTYPE_VECTOR3,loop?1:0);move.setKeys([{frame:0,value:new Vector3(k,0,0)},{frame:length,value:new Vector3(k,length,name.length)}]);one.addTargetedAnimation(move,node);
   if(k%3===0){const turn=new Animation(name+'-turn'+k,'rotationQuaternion',30,Animation.ANIMATIONTYPE_QUATERNION,loop?1:0);turn.setKeys([{frame:0,value:Quaternion.Identity()},{frame:length,value:Quaternion.RotationAxis(Vector3.Up(),k*.1+1)}]);one.addTargetedAnimation(turn,node);}
  });
  one.onAnimationGroupEndObservable.add(()=>said.push(name+' over'));one.onAnimationGroupLoopObservable.add(()=>said.push(name+' again'));groups.push(one);return one;
 };
 for(let k=0;k<8;k++)group('clip'+k,k%2===0,20+k*7);
 return {engine,scene,nodes,groups,said,group,dispose(){scene.dispose();engine.dispose();}};
}
const look=({nodes,scene})=>[...nodes.map(node=>[node.position.x,node.position.y,node.position.z,node.rotationQuaternion.y,node.rotationQuaternion.w].join()),scene._activeAnimatables.length,
 ...scene._activeAnimatables.map(one=>[one._paused,one._pausedDelay,one._localDelayOffset,one.animationStarted,one.masterFrame,one._runtimeAnimations.length].join())];
test('all clips stand where the engine has them, and say the same, whatever is started, stopped, paused, woken or thrown away',t=>{
 const one=place(),two=place(),rnd=random(3);t.after(()=>{setRestingClips(true);one.dispose();two.dispose();});let short=0;
 // At the end of a clip another one is taken away and a new one begins: the list changes under the loop.
 for(const stage of [one,two]){stage.groups[1].onAnimationGroupEndObservable.add(()=>{stage.groups[3].stop();stage.groups[5].start(false,1.5);});stage.groups[5].onAnimationGroupEndObservable.add(()=>stage.groups[2].dispose());}
 for(let i=0;i<1400;i++){
  const k=Math.floor(rnd()*8),speed=.5+rnd()*2,part=rnd(),what=i%4===0?i/4%11:-1;
  const got=[one,two].map((stage,at)=>{
   setRestingClips(at===0);const group=stage.groups[k],{scene}=stage;
   switch(what){
    case 0:group.start(k%2===0,speed);break;
    case 1:group.pause();break;
    case 2:group.restart?.();group.play(k%2===0);break;
    case 3:group.stop();break;
    case 4:group.reset();break;
    case 5:group.goToFrame(part*20);break;
    case 6:group.setWeightForAllAnimatables(part<.3?0:part);break;
    case 7:group.animatables[0]?.restart();break;
    case 8:if(i%5===0){group.dispose();stage.groups[k]=stage.group('clip'+k,k%2===0,20+k*7);}break;
    case 9:if(stage.groups[0].animatables[0]&&k)group.syncAllAnimationsWith(stage.groups[0].animatables[0]);break;
    case 10:group.playOrder=Math.floor(part*4);break;
   }
   const before=restingClips.walks;scene._animate(16);if(at===0&&restingClips.walks===before)short++;return look(stage);
  });
  assert.deepEqual(got[0],got[1],`step ${i} ${what} ${k}`);assert.deepEqual(one.said,two.said,`what was said, step ${i}`);
 }
 assert.ok(short>700,`${short} short steps`);assert.ok(one.said.length>20,`${one.said.length} words`);
});
test('clips that are all paused cost nothing: nobody is visited, and one that is woken moves in the next step',t=>{
 const stage=place();t.after(()=>stage.dispose());const {scene,groups,nodes}=stage;setRestingClips(true);for(const group of groups){group.start(true);group.pause();}
 scene._animate(16);scene._animate(16);assert.equal(restingClips.awake,0);assert.ok(restingClips.all>250);
 const at=nodes[4].position.y;scene._animate(16);assert.equal(nodes[4].position.y,at);groups[0].restart();scene._animate(16);scene._animate(16);scene._animate(16);assert.notEqual(nodes[4].position.y,at);assert.equal(restingClips.awake,groups[0].animatables.length);
});
