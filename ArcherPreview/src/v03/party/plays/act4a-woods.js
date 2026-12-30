// The second half of c2-woods (act4.js): somebody has heard her. What comes first is a light over the leaves, from where the lens is; it stays with the one who came, and at the end it burns
// over the open hand that is held out to her, until hers lies in it.
//
// The head of somebody who lies has no look (party-poses.js): it is turned to the voice here. Her hand goes to Vivian's (reach).
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ease,frameOf,lyingHead,softLights} from './act4a-parts.js';

const VIOLET=Object.freeze([.40,.24,.84]),PALE=Object.freeze([.74,.58,1]);
// The turn of her head to the voice, in radians, and how long she takes for it; where the light lies: right, ahead (data/chapter2/stage-act4a.js bargain).
const HEARS=Object.freeze({turn:.82,wait:.9,takes:1.5}),LIGHT=Object.freeze({at:Object.freeze([-.62,.62]),comes:2.6});
// Her hand in Vivian's: from that wrist, metres along its fingers and up. The hand is taken, and after so many seconds she stands.
const TAKES=Object.freeze({along:.150,up:.030,stands:2.5});
export default function make(stage,set=globalThis.moonforestStageSets?.bargain){
 const at=frameOf(set,stage.height),head=lyingHead(),hand={left:new Vector3()},f=new Vector3(),palm=new Vector3();let light=null,time=0,lit=0,want=0,burns=0,flame=0,name='',up=false;
 // The hand she holds out: its wrist, and the way of its fingers.
 function held(){const rig=stage.people.get('v')?.rig,wrist=rig?.find('mixamorig:RightHand'),finger=rig?.find('mixamorig:RightHandMiddle1');if(!wrist||!finger)return null;wrist.computeWorldMatrix(true);finger.computeWorldMatrix(true);finger.absolutePosition.subtractToRef(wrist.absolutePosition,f);f.normalize();return wrist.absolutePosition;}
 return {
  async prepare(){light=softLights(stage.scene,'v04-woods-light',4);await light.settled;},
  open(){time=lit=want=burns=flame=0;up=false;light?.show(true);},
  shot(next){name=next;if(next==='voice')want=1;if(/^(high|high2)$/.test(next))want=lit=0;if(next==='hands')up=false;},
  // 'flame': over her open hand. 'take': it goes out in the other one's.
  act(what){if(what==='flame')burns=1;else if(what==='take')burns=0;},
  reach(one){if(one.role!=='e')return null;const wrist=held();if(!wrist)return null;hand.left.copyFrom(wrist);hand.left.x+=f.x*TAKES.along;hand.left.y+=f.y*TAKES.along+TAKES.up;hand.left.z+=f.z*TAKES.along;return hand;},
  update(dt){
   head.undo();time+=dt;lit+=(want-lit)*(1-Math.exp(-dt*3/LIGHT.comes));flame+=(burns-flame)*(1-Math.exp(-dt*(burns?2.2:5)));
   // The hand is taken; a moment, and she is on her feet.
   if(name==='hands'&&!up&&stage.people.get('e')?.pose==='takeHand'&&stage.age>TAKES.stands){up=true;stage.cue({cam:'stand',e:{at:set.stands.e,pose:'raised'},v:{at:set.stands.v,pose:'vRaise'}});}
  },
  draw(){
   const e=stage.people.get('e');
   if(e?.rig&&e.pose==='lyingHear')head.turn(e.rig.find('mixamorig:Neck'),e.rig.find('mixamorig:Head'),e.rig.left*HEARS.turn*(name==='voice'?ease((stage.age-HEARS.wait)/HEARS.takes):1));
   if(!light)return;const k=lit*(.88+.12*Math.sin(time*1.7)),p=at(LIGHT.at[0],LIGHT.at[1],.03),q=at(-.18,.36,.035);
   light.pool(0,p[0],p[1],p[2],set.yaw,1.25,1.05,VIOLET,.34*k);light.pool(1,q[0],q[1],q[2],set.yaw,.62,.55,PALE,.13*k);
   const wrist=flame>.01?held():null;if(wrist){palm.copyFrom(wrist);palm.addInPlace(f.scaleInPlace(.085));const h=.055+.006*Math.sin(time*9),b=flame*(.82+.12*Math.sin(time*11.3)+.06*Math.sin(time*23));light.spot(2,palm.x,palm.y+h+.012,palm.z,.028,.060,PALE,.85*b);light.spot(3,palm.x,palm.y+h,palm.z,.26,.26,VIOLET,.34*b);}
   else{light.spot(2,0,-99,0,0,0,PALE,0);light.spot(3,0,-99,0,0,0,PALE,0);}
   light.send();
  },
  close(){head.undo();light?.dispose();light=null;},
 };
}
