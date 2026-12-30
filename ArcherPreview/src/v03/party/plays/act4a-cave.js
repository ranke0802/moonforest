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
  const s=solids(),[bx,ba]=set.things.book,[cx,ca]=set.things.cup,u=set.things.up,B='#ded3bd',P='#c9bb97',G='#b88e41',M='#8d8a92';
  const bt=set.things.turn,o=(r,a,h2)=>{const c=Math.cos(bt),n=Math.sin(bt);return at(bx+r*c-a*n,ba+r*n+a*c,u+h2);},slab=(w,l,lo,hi,hex,kk)=>{const p=(r,a,y)=>o(r*w/2,a*l/2,y);s.quad([p(-1,-1,hi),p(1,-1,hi),p(1,1,hi),p(-1,1,hi)],hex,kk*1.05);for(const [a,b] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])s.quad([p(...a,lo),p(...b,lo),p(...b,hi),p(...a,hi)],hex,kk*.8);};
  // Her prayer book as it is found in chapter 1 (art/clue-prayer-book.webp): white, grown old, a gold cross on it, gold at its corners, a violet ribbon between its leaves. Its back is to the left of whoever reads the cross upright.
  slab(.150,.205,.0,.006,B,.92);slab(.139,.193,.006,.037,P,1);slab(.150,.205,.037,.043,B,1);
  const flat=(pts,h2,hex,kk=1)=>s.quad(pts.map(([r,a])=>o(r,a,h2)),hex,kk),bar=(r,a,w,l,h2,hex,kk)=>flat([[r-w/2,a-l/2],[r+w/2,a-l/2],[r+w/2,a+l/2],[r-w/2,a+l/2]],h2,hex,kk);
  // (the leaves: lines along the two sides one sees; the round back)
  for(const [h2,kk] of [[.012,.80],[.018,.88],[.024,.78],[.030,.86]]){s.quad([o(-.068,.0968,h2),o(.068,.0968,h2),o(.068,.0968,h2+.0012),o(-.068,.0968,h2+.0012)],P,kk);s.quad([o(.0698,-.095,h2),o(.0698,.095,h2),o(.0698,.095,h2+.0012),o(.0698,-.095,h2+.0012)],P,kk);}
  for(let i=0;i<6;i++){const g=i/6*Math.PI,e=(i+1)/6*Math.PI,q=(v,a)=>o(-.074-.011*Math.sin(v),a,.0215-.0215*Math.cos(v));s.quad([q(g,-.1025),q(g,.1025),q(e,.1025),q(e,-.1025)],B,.72+.05*i);}
  // spots of age, a line of gold round it, the corners
  for(const [r,a,w,l,kk] of [[-.046,.070,.040,.034,.93],[.050,-.072,.034,.040,.94],[.044,.052,.030,.050,.96],[-.050,-.050,.028,.044,.95]])flat([[r-w/2,a-l/5],[r-w/5,a-l/2],[r+w/3,a-l/2.4],[r+w/2,a+l/6],[r+w/6,a+l/2],[r-w/3,a+l/2.6]],.0432,B,kk);
  for(const v of [-1,1]){bar(v*.0645,0,.0016,.176,.0434,G,.9);bar(0,v*.0915,.1290,.0016,.0434,G,.9);for(const w of [-1,1]){flat([[v*.0752,w*.1027],[v*.0752,w*.0760],[v*.0640,w*.0860],[v*.0560,w*.0915],[v*.0490,w*.1027]],.0436,G,1);s.quad([o(v*.0753,w*.1028,.0362),o(v*.0753,w*.0770,.0362),o(v*.0753,w*.0770,.0436),o(v*.0753,w*.1028,.0436)],G,.8);s.quad([o(v*.0753,w*.1028,.0362),o(v*.0500,w*.1028,.0362),o(v*.0500,w*.1028,.0436),o(v*.0753,w*.1028,.0436)],G,.86);}}
  // the cross: four arms that open toward their ends in three points, and a light where they meet
  for(const [r,a,l] of [[0,-1,.040],[0,1,.066],[1,0,.034],[-1,0,.034]]){const q=(far,side)=>[r*far+a*side,-.016+a*far-r*side];flat([q(0,-.0042),q(l-.012,-.0036),q(l-.012,.0036),q(0,.0042)],.0438,G,1.04);flat([q(l-.014,-.0050),q(l-.007,-.0105),q(l-.006,-.0040),q(l,0),q(l-.006,.0040),q(l-.007,.0105),q(l-.014,.0050)],.0439,G,1.04);}
  for(const v of [.785,2.356,3.927,5.498])flat([[0,-.016],[Math.cos(v-.22)*.007,-.016+Math.sin(v-.22)*.007],[Math.cos(v)*.0185,-.016+Math.sin(v)*.0185],[Math.cos(v+.22)*.007,-.016+Math.sin(v+.22)*.007]],.0438,G,1.12);
  // the clasp, and the ribbon that marks the page
  s.box(...o(.0755,.0,.0215),.0045,.034,.024,G,{yaw:-bt,k:.95});
  {const way=[[.018,.092,.0235],[.021,.108,.0215],[.024,.121,.0100],[.027,.135,.0022],[.032,.158,.0018],[.039,.180,.0020]],w=.0065;for(let i=0;i+1<way.length;i++){const [r,a,h2]=way[i],[r2,a2,h3]=way[i+1];s.quad([o(r-w,a,h2),o(r+w,a,h2),o(r2+w,a2,h3),o(r2-w,a2,h3)],'#6d4a9c',.92+.09*(i%2));}for(let i=0;i<5;i++)s.quad([o(.0335+i*.0028,.180,.0021),o(.0352+i*.0028,.180,.0021),o(.0368+i*.0030,.1915+.002*(i%2),.0014),o(.0352+i*.0030,.1915+.002*(i%2),.0014)],G,.95);}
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
