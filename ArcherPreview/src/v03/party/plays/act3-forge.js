// The smithy on the day of the walk (stage-act3.js `forge`, c2-day-smith): the smith has turned to his anvil and works, while Joachim tells her what the smith is not to hear (2026-12-30: until then he stood
// a step beside them, looked at them and listened to "가릭 씨한테도 그냥 쓸 데가 있다고만 했고요").
//
// His blows are the overhead cut the village has him fight with (militia/militia-body.js, his own two hands on his own hammer): forward from the top to the iron, a small spring back, and up again the same way. An
// iron bar glows on the anvil. Two things made here and a hammer of the game's, five draws; all of it goes with the picture.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {createMilitiaBody,loadDrill} from '../../militia/militia-body.js';
import {WEAPONS} from '../../militia/militia-arms.js';
import {MILITIA_GRIPS} from '../../data/militia-grips.js';
import {loadPropModel} from '../../prop-models.js';
import {createGlowCards} from './glow-cards.js';
import {solids} from './act4a-parts.js';

// Seconds of the cut 'oberhau-right': the hammer behind his shoulder, and on the iron. roll: the hammer turned in his fists so that its face comes down flat.
export const BLOW=Object.freeze({cut:'oberhau-right',top:.30,hit:.388,back:.368,roll:.49});
// Seconds of one blow: down, the spring back and down again, a rest on the iron, up, a breath at the top.
export const BEAT=Object.freeze({down:.20,spring:.17,rest:.16,up:.86,hold:.20});
export const ROUND=BEAT.down+BEAT.spring+BEAT.rest+BEAT.up+BEAT.hold;
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
/** Where in the cut he is, `t` seconds after a blow has begun. */
export function blowAt(t){
 const {top,hit,back}=BLOW,{down,spring,rest,up}=BEAT;t=((t%ROUND)+ROUND)%ROUND;
 if(t<down)return top+(hit-top)*(t/down)**1.7;t-=down;
 if(t<spring)return hit+(back-hit)*Math.sin(Math.PI*t/spring);t-=spring;if(t<rest)return hit;t-=rest;
 return t<up?hit+(top-hit)*ease(t/up):top;
}
// Loudness of a blow: words are said over it (main, 2026-12-30: not louder under the lines than the village was before). Farther and nearer, never two alike.
export const LOUD=Object.freeze([.20,.15,.18,.13]);
const NOD=Object.freeze([['Neck',.16],['Head',.22]].map(Object.freeze));
const HAMMER=WEAPONS.hammer,HEAT=Object.freeze([1,.40,.10]),SPARK=Object.freeze([1,.62,.22]),SPARKS=9;

export default function make(stage,set){
 let iron=null,hammer=null,node=null,cards=null,drill=null,body=null,of=null,visual=null,seat=null,working=false,time=0,struck=-1,blows=0,gone=false;const loading=new AbortController();
 const W=new Matrix(),L=new Matrix(),size=new Vector3(),roll=new Quaternion(),mean=new Vector3(),feet=[],stood=[],at={x:0,y:0,z:0},mark={x:0,y:0,z:0,yaw:0,speed:0},sparks=Array.from({length:SPARKS},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,left:0,life:1}));
 const what={stroke:null,at:0,arms:true,speed:0,yaw:0};let chance=7;const luck=()=>{chance=(chance*16807)%2147483647;return chance/2147483647;};
 const side=new Vector3(),turn=new Quaternion(),whole=new Quaternion(),up=new Quaternion();
 function bow(node,by){if(!node?.parent||!node.rotationQuaternion)return;node.parent.computeWorldMatrix(true);node.computeWorldMatrix(true);Quaternion.RotationAxisToRef(side,by,turn);turn.multiplyToRef(node.absoluteRotationQuaternion,whole);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(whole,node.rotationQuaternion);node.computeWorldMatrix(true);}
 // His whole body, drawn over the clip he stands with.
 function layer(root,asset,dt){
  if(!drill)return false;if(of!==root){of=root;body=createMilitiaBody({drill,root,asset,height:visual?.height??1.75,grip:MILITIA_GRIPS.smith});seat=body.seats.hand(HAMMER);seat.turn=seat.turn.multiply(Quaternion.RotationAxis(Vector3.FromArray(HAMMER.axis),-BLOW.roll));feet.length=stood.length=0;for(const name of ['LeftFoot','RightFoot'])feet.push(body.rig.joint(name)?.node??null);}
  what.stroke=drill.strokes.clips[BLOW.cut];what.at=blowAt(time);what.yaw=mark.yaw;body.draw(what,dt);root.computeWorldMatrix(true);
  // Both feet stay where they are: what the recorded cut moves them by (a finger's breadth) his whole body gives back.
  mean.setAll(0);let n=0;for(let i=0;i<2;i++){const foot=feet[i];if(!foot)continue;let up=foot;const line=[];while(up&&up!==root){line.push(up);up=up.parent;}for(let k=line.length-1;k>=0;k--)line[k].computeWorldMatrix(true);const p=foot.absolutePosition;stood[i]??=new Vector3(p.x-root.position.x,0,p.z-root.position.z);mean.x+=p.x-root.position.x-stood[i].x;mean.z+=p.z-root.position.z-stood[i].z;n++;}
  if(n){root.position.x-=mean.x/n;root.position.z-=mean.z/n;root.computeWorldMatrix(true);}
  // (a swordsman looks at whom he strikes, a smith at his iron)
  side.set(Math.cos(mark.yaw),0,-Math.sin(mark.yaw));for(const [name,by] of NOD)bow(body.rig.joint(name)?.node,by);
  if(node&&hammer){size.setAll(seat.size);Matrix.ComposeToRef(size,seat.turn,seat.place,L);let up=seat.node;const line=[];while(up&&up!==root){line.push(up);up=up.parent;}for(let k=line.length-1;k>=0;k--)line[k].computeWorldMatrix(true);L.multiplyToRef(seat.node.getWorldMatrix(),W);W.decompose(node.scaling,node.rotationQuaternion,node.position);if(!node.isEnabled(false))node.setEnabled(true);}
  return true;
 }
 function work(){
  if(working||!drill||!hammer)return;const one=stage.people.get('s');visual=one?.npc?.visual??null;if(!visual?.layer)return;working=true;time=BEAT.down+BEAT.spring+BEAT.rest+BEAT.up*.35;struck=Math.floor((time-BEAT.down)/ROUND);
  place(one);visual.drive?.(mark);visual.layer(layer);
 }
 function place(one){mark.x=one.x;mark.y=one.y;mark.z=one.z;mark.yaw=one.yaw;}
 function rest(){if(!working)return;working=false;visual?.layer?.(null);visual?.drive?.(null);node?.setEnabled(false);of=body=seat=null;}
 function strike(){
  stage.sound('v03_forge_hit_good',{volume:LOUD[blows%LOUD.length],rate:.94+.10*luck(),position:at});blows++;
  for(let i=0;i<SPARKS;i++){const s=sparks[i],a=luck()*Math.PI*2,out=.7+1.5*luck();s.x=at.x;s.y=at.y+.02;s.z=at.z;s.vx=Math.cos(a)*out;s.vz=Math.sin(a)*out;s.vy=.5+1.5*luck();s.left=s.life=.22+.26*luck();}
 }
 return {
  async prepare(){
   const scene=stage.scene;if(!scene)return;
   cards=createGlowCards(scene,SPARKS+2,{name:'v04-told-forge'});
   // The bar lies along the anvil, its hot end under the hammer; nought is where he strikes.
   {const s=solids();for(const [from,to,hex] of [[-.33,-.13,'#4b413b'],[-.13,-.08,'#8e4527'],[-.08,-.03,'#d8692a'],[-.03,.15,'#ffb04a']])s.box((from+to)/2,.011,0,to-from,.022,.036,hex);iron=s.mesh(scene,'v04-told-iron',{pixels:.3});}
   // Each as it comes: what is late (or does not come) leaves the others whole. Without the hammer he only stands at his anvil.
   const swing=loadDrill().then(numbers=>{if(!gone)drill=numbers;}).catch(error=>{console.warn('[MoonForest 0.4] the smith’s blows',error);});
   const tool=loadPropModel(scene,HAMMER.model,{signal:loading.signal,...(stage.load?{load:stage.load}:{})/* (tests have no browser to load with) */}).then(model=>{if(gone){model.dispose();return;}hammer=model;node=new TransformNode('v04-told-hammer',scene);node.rotationQuaternion=new Quaternion();for(const one of model.rootNodes)one.parent=node;node.setEnabled(false);}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] the smith’s hammer',error);});
   await Promise.all([swing,tool,iron.settled,cards.ready]);
  },
  open(){
   const [x,z,up,along]=set.iron,p=stage.spot([x,z,along]);const y=stage.height(set.at.x,set.at.z)+up;at.x=p.x;at.y=y;at.z=p.z;
   if(iron){iron.mesh.position.set(p.x,y,p.z);iron.mesh.rotationQuaternion=null;iron.mesh.rotation.y=p.yaw;iron.mesh.setEnabled(true);}cards?.show(true);
  },
  act(name){if(name==='work')work();else if(name==='rest')rest();},
  update(dt){
   if(!working)return;const one=stage.people.get('s');if(one)place(one);time+=dt;
   const n=Math.floor((time-BEAT.down)/ROUND);if(n>struck){struck=n;strike();}
  },
  draw(dt){
   if(!cards)return;cards.look();const beat=working?Math.max(0,1-((time-BEAT.down)%ROUND+ROUND)%ROUND/.22):0,s=Math.sin(iron?.mesh.rotation.y??0),c=Math.cos(iron?.mesh.rotation.y??0);
   // The hot end shines by itself, more so for a moment under the blow.
   cards.face(0,at.x+c*.05,at.y+.02,at.z-s*.05,.22,.095,HEAT,.34+.40*beat);cards.face(1,at.x+c*.06,at.y+.02,at.z-s*.06,.10,.045,SPARK,.36+.35*beat);
   for(let i=0;i<SPARKS;i++){const q=sparks[i];if(q.left<=0){cards.none(i+2);continue;}q.left-=dt;q.vy-=6.5*dt;q.x+=q.vx*dt;q.y=Math.max(at.y-.95,q.y+q.vy*dt);q.z+=q.vz*dt;const k=Math.max(0,q.left/q.life);cards.face(i+2,q.x,q.y,q.z,.010+.008*k,.010+.008*k,SPARK,1.3*k);}
   cards.send();
  },
  get beat(){return working?time:null;},
  close(){gone=true;rest();loading.abort();iron?.dispose();iron=null;hammer?.dispose();hammer=null;node?.dispose();node=null;cards?.dispose();cards=null;drill=null;},
 };
}
