// What is by the stone in the heart of the cave that winter (c2-lab, c2-halian; act4.js): the prayer book and the cup on its edge, a wolf that gets up and is no wolf any more, people from the
// graves who stand there and are nobody, and he who was Halian. And the light of her hands, of another colour than it used to be.
//
// The beasts and the risen are those of the cave, made as those are made who live in it (chapter-wildlife.js figure): from the same models, never in the fight. Which of them a set needs is said
// in its row (`figures`, data/chapter2/stage-act4a.js); they stand at a distance and with their backs to the lens, still.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBonePose} from '../../bone-pose.js';
import {ease,frameOf,lyingHead,softLights,solids} from './act4a-parts.js';

const VIOLET=Object.freeze([.42,.24,.86]),PALE=Object.freeze([.78,.62,1]);
// Seconds: her light on it, then it gets up, then it knows nobody. rate: how fast its clip goes.
export const WOLF=Object.freeze({light:1.2,rises:1.5,rate:.62,fear:1.5,snarl:.9,clip:'Wolf_Supported_Get_Up_V02'});
// Her hand on his brow: he opens his eyes, and then he shakes his head.
export const WAKES=Object.freeze({eyes:.5,shakes:1.5,lasts:2.3,wide:.30,turns:2.1});
// The hand of him who was Halian, at the hip where the sword was: up and down along it, metres and seconds. In his own frame, joint by joint (bone-pose.js).
const FEELS=Object.freeze({beat:2.3,rows:Object.freeze([['Arm.R','Forearm.R',[-1,-.16,-.42],[-1,-.10,-.36]],['Forearm.R','Hand.R',[-.62,.66,.34],[-.78,.52,.40]],['Neck','Head',[1,.42,.10]]])});
const name=node=>node.name.split(/[ .](?=[^ .]+$)/).pop();
export default function make(stage,set=null){
 const at=frameOf(set,stage.height),yaw=set.yaw,own=[],bodies=[],face=lyingHead(),hand={left:new Vector3(),right:new Vector3()},f=new Vector3(),q=new Vector3(),turn=new Quaternion();
 let light=null,things=null,wolf=null,ghoul=null,risen=[],shot='',time=0,since=-1,wakes=-1,k=0,closed=false,h=null;
 const head=()=>h?.rig?.find('mixamorig:Head')??null;
 // The book and the cup, where she can see them from below.
 function table(){
  const s=solids(),[bx,ba]=set.things.book,[cx,ca]=set.things.cup,u=set.things.up,B='#4c3a63',P='#e6dcc2',M='#8d8a92';
  const bt=set.things.turn,o=(r,a,h2)=>{const c=Math.cos(bt),n=Math.sin(bt);return at(bx+r*c-a*n,ba+r*n+a*c,u+h2);},slab=(w,l,lo,hi,hex,kk)=>{const p=(r,a,y)=>o(r*w/2,a*l/2,y);s.quad([p(-1,-1,hi),p(1,-1,hi),p(1,1,hi),p(-1,1,hi)],hex,kk*1.05);for(const [a,b] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])s.quad([p(...a,lo),p(...b,lo),p(...b,hi),p(...a,hi)],hex,kk*.8);};
  slab(.150,.205,.0,.007,B,1);slab(.140,.194,.007,.036,P,1);slab(.150,.205,.036,.043,B,1);
  // a small gold flower on its cover, the clasp
  for(let i=0;i<4;i++){const a=i*Math.PI/2,c=Math.cos(a),n=Math.sin(a);s.quad([o(0,0,.0436),o(c*.018-n*.010,n*.018+c*.010,.0436),o(c*.034,n*.034,.0436),o(c*.018+n*.010,n*.018-c*.010,.0436)],'#c9a45c',.95);}
  s.box(...o(.075,.0,.022),.006,.030,.026,'#b08d4c',{yaw:-bt});
  const c=(h2)=>at(cx,ca,u+h2);s.rod(c(.0),c(.006),.030,.030,M,{sides:12});s.rod(c(.006),c(.018),.012,.012,M,{sides:9});s.rod(c(.018),c(.082),.026,.040,M,{sides:12});s.rod(c(.0825),c(.083),.034,.034,'#1b1722',{sides:12});
  return s.mesh(stage.scene,'v04-cave-things',{pixels:.35});
 }
 // A figure on its mark: {root, nodes, groups, stand(), dispose()}.
 async function figure(kind,mark){
  const made=await stage.api.world?.chapterResidents?.figure?.(kind,{isCurrent:()=>!closed}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] '+kind+' in the picture',error);return null;});if(!made)return null;if(closed){made.dispose();return null;}
  const {actor,asset}=made.encounter,nodes=new Map(asset.transformNodes.map(node=>[name(node),node])),[r,a,t,size=1]=mark,[x,y,z]=at(r,a,0),groups=new Map(asset.animationGroups.map(group=>[group.name.replace(/^.*[ :]/,''),group]));
  for(const group of asset.animationGroups)group.stop();actor.setEnabled(false);actor.position.set(x,y,z);actor.rotationQuaternion=null;actor.rotation.set(0,yaw+t*Math.PI/180,0);if(size!==1)actor.scaling.scaleInPlace(size);
  const one={kind,actor,asset,nodes,groups,playing:null,
   play(clip,{loop=true,rate=1,from=0}={}){const group=groups.get(clip);if(!group)return null;if(one.playing!==group)one.playing?.stop();one.playing=group;group.start(loop,rate||1);if(from||!rate)group.goToFrame(group.from+(group.to-group.from)*from);if(!rate)group.pause();return group;},
   show(on){actor.setEnabled(on);},dispose(){one.playing?.stop();made.dispose();}};
  bodies.push(one);return one;
 }
 // Nothing in his hands: the words say that he feels for a sword that is no longer there, and he came with the cleaver of those who fight in the cave (foe-weapons.js), held before his belly (2026-12-30).
 const disarm=one=>{for(const hand of one.asset.transformNodes)if(/^Hand\.[RL]$/.test(hand.name))for(const held of hand.getDescendants(false,node=>/-weapon-grip$/.test(node.name)))held.setEnabled(false);};
 const showing=()=>{things?.mesh.setEnabled(!!set.things);wolf?.show(shot==='wolf');for(const one of risen)one.show(shot==='risen');ghoul?.show(/^(gone|hip)$/.test(shot));};
 return {
  async prepare(){
   light=softLights(stage.scene,'v04-cave-light',4,{over:false});own.push(light);if(set.things){things=table();own.push(things);}
   const rows=set.figures??{};await Promise.all([light.settled,things?.settled,...(rows.wolf?[figure('corrupted-wolf',rows.wolf).then(one=>{wolf=one;})]:[]),...(rows.ghoul?[figure('ghoul-warrior',rows.ghoul).then(one=>{ghoul=one;if(one)disarm(one);if(one)one.arm=createBonePose(one.actor,FEELS.rows,{nodes:one.asset.transformNodes,left:1});})]:[]),
    ...(rows.risen??[]).map((mark,i)=>figure('zombie',mark).then(one=>{if(one){one.i=i;risen.push(one);}}))]);
  },
  open(){time=0;since=wakes=-1;k=0;light?.show(true);h=stage.people.get('h')??null;
   for(const one of risen)one.play('Idle',{rate:.32+.06*(one.i%3),from:(one.i*.37)%1});ghoul?.play('Idle',{rate:.5});wolf?.play(WOLF.clip,{loop:false,rate:0});showing();},
  shot(next){shot=next;showing();h=stage.people.get('h')??null;if(next==='wolf'&&since<0)wolf?.play(WOLF.clip,{loop:false,rate:0});},
  // 'rises': the wolf under her hands. 'wakes': Halian under her hand.
  act(what){if(what==='rises')since=0;else if(what==='wakes')wakes=0;},
  // Where her hands go: on the wolf's shoulder, on his brow, on the hair of the one who sleeps.
  reach(one){
   if(one.role!=='e')return null;
   if(one.pose==='onBeast'){const node=wolf?.nodes.get('head');if(!node)return null;node.computeWorldMatrix(true);const p=node.absolutePosition,s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig.left;for(const [side,r] of [['left',.085],['right',-.085]])hand[side].set(p.x-s*set.beast.back+c*l*r,p.y+set.beast.up,p.z-c*set.beast.back-s*l*r);return hand;}
   const lies=one.pose==='onHair'?stage.people.get('j'):h,node=lies?.rig?.find('mixamorig:Head'),crown=lies?.rig?.find('mixamorig:HeadTop_End');if(!node||!crown)return null;
   // The palm on the brow, from behind his head: the wrist over the crown and a little to her right, the fingers across to her left, clear of his eyes.
   node.computeWorldMatrix(true);crown.computeWorldMatrix(true);crown.absolutePosition.subtractToRef(node.absolutePosition,f);f.y=0;f.normalize();const {back,up,side}=set.brow,rx=-Math.cos(one.yaw)*one.rig.left*side,rz=Math.sin(one.yaw)*one.rig.left*side;hand.right.copyFrom(node.absolutePosition);hand.right.x+=f.x*back+rx;hand.right.z+=f.z*back+rz;hand.right.y+=up;return RIGHT(hand);
  },
  // Whom she looks at (look:'play'): the wolf that gets up, the back of him who does not hear his name.
  sees(one,out){const body=ghoul?.actor.isEnabled()?ghoul:wolf,node=body?.nodes.get('Head')??body?.nodes.get('head');if(!node||one.role!=='e')return false;node.computeWorldMatrix(true);out.copyFrom(node.absolutePosition);return true;},
  update(dt){
   time+=dt;if(since>=0)since+=dt;if(wakes>=0)wakes+=dt;
   if(wolf&&since>=WOLF.rises&&!wolf.up){wolf.up=true;wolf.play(WOLF.clip,{loop:false,rate:WOLF.rate});}
   if(wolf?.up&&!wolf.feared&&since>WOLF.rises+WOLF.fear){wolf.feared=true;stage.cue({e:{pose:'shrinks',look:'play',face:'worried'}});}
   if(wakes>=0&&h){h.npc.visual.lids?.(1-ease((wakes-.1)/WAKES.eyes));if(h.figure&&!h.shaking){h.shaking=true;h.figure.over=rig=>{face.undo();const t=(wakes-WAKES.shakes)/WAKES.lasts;if(t>0&&t<1)face.turn(rig.find('mixamorig:Neck'),rig.find('mixamorig:Head'),WAKES.wide*Math.sin(t*Math.PI*2*WAKES.turns)*Math.sin(Math.PI*t)**.6);};}}
  },
  draw(dt){
   if(wolf?.up&&wolf.actor.isEnabled()){
    // Up, and what looks at her knows nobody: the head goes down between the shoulders, the jaw opens.
    const t=ease((since-WOLF.rises-2.2/WOLF.rate*.86)/WOLF.snarl);if(t>0){const shake=.02*Math.sin(time*31)*t;bend(wolf.nodes.get('neck'),.34*t);bend(wolf.nodes.get('head'),-.10*t+shake);bend(wolf.nodes.get('jaw'),.46*t+shake);}
   }
   if(ghoul?.actor.isEnabled()&&ghoul.arm){const u=.5+.5*Math.sin(time/FEELS.beat*Math.PI*2);ghoul.arm.apply(1,ease(u));}
   if(!light)return;const e=stage.people.get('e');let want=0,x=0,y=-99,z=0,wide=.3;
   if(e?.rig&&/^on(Beast|Brow)$/.test(e.pose)){const node=e.rig.find('mixamorig:RightHand'),n=node?.absolutePosition;if(n){x=n.x;y=n.y-.02;z=n.z;want=e.pose==='onBeast'?since<0?.75:1-ease((since-WOLF.rises-.4)/1.2):wakes<0?.8:.62;wide=e.pose==='onBeast'?.42:.30;}}
   k+=(want-k)*(1-Math.exp(-dt*2.4));const b=k*(.88+.09*Math.sin(time*2.1)+.03*Math.sin(time*9.7));light.spot(0,x,y,z,wide*.42,wide*.42,PALE,.46*b);light.spot(1,x,y,z,wide,wide,VIOLET,.42*b);light.spot(2,x,y,z,wide*2.6,wide*2.1,VIOLET,.13*b);light.spot(3,0,-99,0,0,0,PALE,0);light.send();
  },
  close(){closed=true;face.undo();if(h){if(h.figure)h.figure.over=null;h.shaking=false;}h=null;for(const one of bodies.splice(0))one.dispose();for(const one of own.splice(0))one.dispose();light=things=wolf=ghoul=null;risen=[];},
 };
 // A joint of the beast nodded about its own side, after its clip (which writes it anew in the next frame).
 function bend(node,angle){if(!node?.rotationQuaternion)return;Quaternion.RotationAxisToRef(q.set(1,0,0),angle,turn);node.rotationQuaternion.multiplyToRef(turn,node.rotationQuaternion);node.markAsDirty();}
}
const one={left:null,right:null};
// Only the right hand is at something.
function RIGHT(hand){one.right=hand.right;return one;}
