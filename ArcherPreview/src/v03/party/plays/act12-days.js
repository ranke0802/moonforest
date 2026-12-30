// The days between the ward and his splinter (stage-act12.js `days`): evening after evening he rings the bell once, the road of blossoms behind him; down in the clinic she stops what she is doing
// and looks at the open front, and nobody stands there. The hours run between two evenings and the trees turn from bloom to green while one looks (stage.season(): v03/look trees-draw.js).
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
const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.58,.26]);
export default function make(stage){
 const scene=stage.scene,hand={right:new Vector3()},axis=new Vector3(),at=new Vector3(),lap=new Vector3();
 let stool=null,linen=null,lamp=null,glow=null,node=null,toll=-1,struck=false,pulled=0,ran=-1,turned=false,wind=1,time=0,here=true;
 const his=()=>stage.people.get('j')??null,her=()=>stage.people.get('e')??null;
 const things=()=>[stool,linen,lamp].filter(Boolean);
 function build(){
  stool=makeStool(scene,'v04-days-stool');lamp=clayLamp(scene,'v04-days-lamp');
  // A bandage half rolled up: the roll across her hands, the rest of it down over her knees.
  const l=solids(),C='#e9e1cf';l.rod([-.045,0,0],[.045,0,0],.026,.026,C,{sides:9});l.rod([-.0455,0,0],[.0455,0,0],.012,.012,'#cfc5af',{sides:7});
  for(const [y0,z0,y1,z1,k] of [[-.022,.012,-.062,.030,1],[-.062,.030,-.085,.080,.97],[-.085,.080,-.105,.145,1],[-.105,.145,-.190,.175,.95]])l.quad([[-.040,y0,z0],[.040,y0,z0],[.040,y1,z1],[-.040,y1,z1]],C,k);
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
   if(name==='door'){wind=1;stage.sound('bellsoft');}else if(name==='empty'){wind=0;}
  },
  update(dt){
   time+=dt;const cam=stage.cam,t=stage.age,she=her();
   if(cam==='tower'){if(!pulled&&t>=DAYS.first){pulled=1;ring();}}
   else if(cam==='tower2'){hours(t);if(!turned&&t>=DAYS.turn){turned=true;stage.season('green');}while(pulled<DAYS.pulls.length&&t>=DAYS.pulls[pulled]){pulled++;ring();}present(t);}
   if(toll>=0){toll+=dt;if(!struck&&toll>=PULL.strike){struck=true;stage.sound('bell');}if(toll>PULL.over)toll=-1;hang(swung(toll));}
   if(she&&cam==='door'){const up=t>.45&&t<3.6;she.look=up?'out':'down';wind+=((up?0:1)-wind)*Math.min(1,dt*6);}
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
   if(L&&R){lap.copyFrom(L.absolutePosition).addInPlace(R.absolutePosition).scaleInPlace(.5);const s=Math.sin(she.yaw),c=Math.cos(she.yaw);linen.mesh.position.set(lap.x+s*.075,lap.y-.012,lap.z+c*.075);linen.mesh.rotation.set(-time*2.4*wind*0,she.yaw,0);}
   const flick=1+.045*Math.sin(time*11)+.03*Math.sin(time*17.3+1),night=.75;
   glow.spot(0,at.x,at.y+.012,at.z,.016,.030,[1,.90,.62],1.0*flick);glow.spot(1,at.x,at.y+.02,at.z,.16,.16,LAMP,.42*flick);glow.spot(2,at.x,at.y+.05,at.z,.95,.80,WARM,.17*flick*night);glow.pool(3,at.x+.5,stage.height(at.x,at.z)+.06,at.z+.4,0,1.5,1.5,WARM,.16*flick*night);glow.sheet(4,at.x-1.28,at.y+.55,at.z,Math.PI/2,1.5,1.0,WARM,.15*flick*night);glow.send();
  },
  close(){hang(0);for(const one of things())one.dispose();glow?.dispose();stool=linen=lamp=glow=node=null;},
 };
}
