// The days between the ward and his splinter (stage-act12.js `days`): evening after evening he rings the bell once, the road of blossoms behind him; down in the clinic she stops what she is doing
// and looks at the open front, and nobody stands there. The hours run between two evenings and the trees turn from bloom to green while one looks (stage.season(): v03/look trees-draw.js).
//
// The set `firstBell` is the evening before all of these, in the same place: the first time she hears it.
//
// Made here: her stool, the linen in her hands, the lamp on the little table with its light. Four draws, gone with the picture.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ease,softLights,solids} from './act4a-parts.js';
import {clayLamp,stool as makeStool} from './act12-things.js';

const BELL='v03-scenery-watch-bell';
// Of a pull: seconds until the hand is down, until it strikes, until it hangs still; radians; how it swings out (stage-director.js TOLL).
const PULL=Object.freeze({down:.50,strike:.66,over:5.2,far:.125,beat:1.55,die:.95,drop:.15});
// The evenings. first: seconds of the first picture in which he begins to pull; then in the second one: pulls, sweeps ([from, to]: a whole day goes by), turn: the trees begin to, away: from here on
// she is seen, still without a word (the last stroke is in the air), as in the shot `empty` that follows.
export const EVENING=19.2,DAYS=Object.freeze({first:2.0,turn:1.0,sweeps:Object.freeze([Object.freeze([1.15,3.05])]),pulls:Object.freeze([.10,3.35]),away:4.75,step:.10});
// Where his hand has the rope: metres over the boards; and his wrist from it, toward him and to the outside: the rope goes through the hollow between thumb and fingers (his glove is one piece, it
// does not close; measured on it: tests/v04-stage-act12.test.js).
export const ROPE=Object.freeze({hand:1.42,before:.103,aside:.040});
// The bandage. LAP: where the middle of its roll lies from the middle of her two wrists [up, ahead]: on her fingers, before her thumbs. DOWN: the rest of it from there [up, ahead]: it hangs before
// her fingertips, lies on her skirt and falls over her knee (all of it measured on her as she sits: tests/v04-stage-act12.test.js).
export const LAP=Object.freeze([.034,.092]),DOWN=Object.freeze([[-.003,.0262],[-.060,.0275],[-.120,.029],[-.180,.033],[-.215,.042],[-.234,.058],[-.246,.082],[-.256,.108],[-.260,.138],[-.271,.165],[-.297,.188],[-.342,.199],[-.400,.201],[-.470,.198]]);
// Her work: the hands go down by turns, so many radians, so many times a second; when the bell sounds in the shot `door`, when she stops and looks up, until when.
const WORK=Object.freeze({dip:.13,beat:.9,bell:.8,stop:1.15,until:4.6}),FIRST=.55;
const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.58,.26]);
export default function make(stage){
 const scene=stage.scene,hand={right:new Vector3()},axis=new Vector3(),at=new Vector3(),lap=new Vector3(),over=new Quaternion();
 let stool=null,linen=null,lamp=null,glow=null,node=null,toll=-1,struck=false,pulled=0,ran=-1,turned=false,wind=1,wound=0,rung=false,time=0,here=true;
 const his=()=>stage.people.get('j')??null,her=()=>stage.people.get('e')??null;
 const things=()=>[stool,linen,lamp].filter(Boolean);
 function build(){
  stool=makeStool(scene,'v04-days-stool');lamp=clayLamp(scene,'v04-days-lamp');
  // A bandage half rolled up: the roll across her fingertips, the rest of it down before it, over her lap and her knees.
  const l=solids(),C='#eddccd';l.rod([-.045,0,0],[.045,0,0],.026,.026,C,{sides:10});l.rod([-.0455,0,0],[.0455,0,0],.012,.012,'#cdbbaa',{sides:7});
  for(let i=1;i<DOWN.length;i++){const [y0,z0]=DOWN[i-1],[y1,z1]=DOWN[i];l.quad([[-.040,y0,z0],[.040,y0,z0],[.040,y1,z1],[-.040,y1,z1]],C,i%3?.97:1);}
  linen=l.mesh(scene,'v04-days-linen',{outline:null,pixels:0});
  glow=softLights(scene,'v04-days-light',5);
 }
 // The bell as the rope has it, toward him who pulls; it is still scenery, its matrices stand unless it swings (stage-director.js hang).
 const swung=t=>t<0||t>PULL.over?0:t<PULL.down?PULL.far*ease(t/PULL.down):PULL.far*Math.cos((t-PULL.down)/PULL.beat*Math.PI*2)*Math.exp(-(t-PULL.down)*PULL.die);
 function hang(angle){
  if(!node||node.isDisposed?.())return;if(!angle)node.rotationQuaternion=null;
  else{const one=his();axis.set(node.position.z-(one?.z??node.position.z+1),0,(one?.x??node.position.x)-node.position.x);if(axis.lengthSquared()<1e-6)axis.set(1,0,0);axis.normalize();Quaternion.RotationAxisToRef(axis,angle,node.rotationQuaternion??=new Quaternion());}
  node.computeWorldMatrix(true);for(const mesh of node.getChildMeshes?.()??[])mesh.freezeWorldMatrix?.();
 }
 function ring(){toll=0;struck=false;}
 // One of her hands a little down about its wrist: fresh each frame, over the pose of this frame.
 function dip(hand,s,c,phase){
  const by=WORK.dip*wind*(.5-.5*Math.cos(wound+phase)),up=hand.parent?.absoluteRotationQuaternion;if(!(by>.003)||!up||!hand.rotationQuaternion)return;
  Quaternion.InverseToRef(up,over);axis.set(c,0,-s);axis.rotateByQuaternionToRef(over,axis);Quaternion.RotationAxisToRef(axis,by,over);over.multiplyToRef(hand.rotationQuaternion,hand.rotationQuaternion);
 }
 // A day goes by: from one evening to the next, a few steps a second.
 function hours(t){
  let hour=EVENING;for(const [from,to] of DAYS.sweeps)if(t>=from&&t<to){const k=(t-from)/(to-from);hour=EVENING+24*(k+.06*Math.sin(k*Math.PI*2)*-1);break;}
  const step=Math.floor(t/DAYS.step);if(step===ran)return;ran=step;stage.api.world?.v03Remaster?.setHour?.(((hour%24)+24)%24);
 }
 // He is up there in the evening; what he does by day is not told here.
 function present(t){let on=true;for(const [from,to] of DAYS.sweeps)if(t>from+.12&&t<to-.10)on=false;if(on!==here){here=on;}return on;}
 return {
  async prepare(){build();await Promise.all([...things().map(one=>one.settled),glow.settled]);},
  open(){
   node=scene.getTransformNodeByName?.(BELL)??null;const p=stage.spot(stage.set.stool),q=stage.spot(stage.set.lamp);stool.mesh.position.set(p.x,p.y,p.z);stool.mesh.rotation.y=p.yaw;lamp.mesh.position.set(q.x,q.y,q.z);lamp.mesh.rotation.y=q.yaw;at.set(q.x,q.y+.075,q.z);
   for(const one of things())one.mesh.setEnabled(true);glow.show(true);
  },
  shot(name){
   time=0;pulled=0;ran=-1;turned=false;
   if(name==='door'){wind=1;wound=0;rung=false;}else if(name==='empty')wind=0;
  },
  update(dt){
   time+=dt;const cam=stage.cam,t=stage.age,she=her();
   // The first of all these evenings (`firstBell`, act1.js c2-bell-first): she looks up from her linen as it sounds. Whatever else she does there her cues say.
   if(stage.set.first){if(she&&cam==='wide'&&!rung&&t>=FIRST){rung=true;she.look='out';}wind+=((she?.look==='down'?1:0)-wind)*Math.min(1,dt*6);wound+=dt*WORK.beat*Math.PI*2*wind;return;}
   if(cam==='tower'){if(!pulled&&t>=DAYS.first){pulled=1;ring();}}
   else if(cam==='tower2'){hours(t);if(!turned&&t>=DAYS.turn){turned=true;stage.season('green');}while(pulled<DAYS.pulls.length&&t>=DAYS.pulls[pulled]){pulled++;ring();}present(t);}
   if(toll>=0){toll+=dt;if(!struck&&toll>=PULL.strike){struck=true;stage.sound('bell');}if(toll>PULL.over)toll=-1;hang(swung(toll));}
   if(cam==='door'&&!rung&&t>=WORK.bell){rung=true;stage.sound('bellsoft');}
   if(she&&cam==='door'){const up=t>WORK.stop&&t<WORK.until;she.look=up?'out':'down';wind+=((up?0:1)-wind)*Math.min(1,dt*6);wound+=dt*WORK.beat*Math.PI*2*(up?0:1);}
   // The other evenings she has looked up before the sound has died away.
   else if(she&&cam!=='tower')she.look='out';
  },
  // The second picture ends on her: the lens of the shot that comes with the words.
  look(name,age,eye,aim){
   if(name!=='tower2'||age<DAYS.away)return false;const c=stage.set.cams.empty,p=stage.spot([c.eye[0],c.eye[1],0,c.eye[2]]);eye.set(p.x,p.y,p.z);const q=stage.spot([c.aim[0],c.aim[1],0,c.aim[2]]);aim.set(q.x,q.y,q.z);return true;
  },
  // Where his hand has the rope: it goes down with the pull, and lets go of it when the bell has struck.
  reach(one){
   if(one.role!=='j')return null;const p=stage.spot(stage.set.rope),down=toll<0?0:PULL.drop*(toll<PULL.down?ease(toll/PULL.down):1-ease((toll-PULL.down)/.7)),s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig.left;
   hand.right.set(p.x-s*ROPE.before-c*l*ROPE.aside,one.y+ROPE.hand-down,p.z-c*ROPE.before+s*l*ROPE.aside);return hand;
  },
  draw(){
   const she=her(),one=his();
   if(one?.body?.ready&&stage.cam==='tower2'&&!here)one.body.show(false);
   const L=she?.rig?.find('mixamorig:LeftHand'),R=she?.rig?.find('mixamorig:RightHand');
   /* on her feet she has laid it aside */if(linen.mesh.isEnabled(false)!==(she?.pose==='windLinen'))linen.mesh.setEnabled(she?.pose==='windLinen');
   if(L&&R&&she.pose==='windLinen'){lap.copyFrom(L.absolutePosition).addInPlace(R.absolutePosition).scaleInPlace(.5);const s=Math.sin(she.yaw),c=Math.cos(she.yaw);linen.mesh.position.set(lap.x+s*LAP[1],lap.y+LAP[0],lap.z+c*LAP[1]);linen.mesh.rotation.set(0,she.yaw,0);dip(L,s,c,0);dip(R,s,c,Math.PI);}
   const flick=1+.045*Math.sin(time*11)+.03*Math.sin(time*17.3+1),night=.75;
   glow.spot(0,at.x,at.y+.012,at.z,.016,.030,[1,.90,.62],1.0*flick);glow.spot(1,at.x,at.y+.02,at.z,.16,.16,LAMP,.42*flick);glow.spot(2,at.x,at.y+.05,at.z,.95,.80,WARM,.17*flick*night);glow.pool(3,at.x+.5,stage.height(at.x,at.z)+.06,at.z+.4,0,1.5,1.5,WARM,.16*flick*night);glow.sheet(4,at.x-1.28,at.y+.55,at.z,Math.PI/2,1.5,1.0,WARM,.15*flick*night);glow.send();
  },
  close(){hang(0);for(const one of things())one.dispose();glow?.dispose();stool=linen=lamp=glow=node=null;},
 };
}
