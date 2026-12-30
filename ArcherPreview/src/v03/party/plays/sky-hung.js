// Sun and moon where a told picture wants them. The sky hangs both where the light of the land comes from (look/sky-light.js), one side of the world for all the day and all the night; a picture that looks another way has
// none. A shot of a set says where: cams {moon:[…]} or {sun:[…]} = [the way to it in degrees from the set's heading, degrees over the edge of the land, how far it sinks in a second, how far in all].
// skyHung(stage) → {open, close}: for the play of that set. No draw, nothing made in a frame.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {skyWay} from '../../look/sky-way.js';
import {clamp} from './act4a-parts.js';
const D=Math.PI/180;
export function skyHung(stage){
 const to=new Vector3();let seen=null,scene=null;
 function put(sky,name,row,ball){
  if(!row)return;const yaw=stage.set.yaw+row[0]*D,high=(row[1]-clamp(stage.age*(row[2]??0),0,row[3]??0))*D,flat=Math.cos(high);
  skyWay(ball,Math.sin(yaw)*flat,Math.sin(high),Math.cos(yaw)*flat,to);sky.setVector3(name,to);
 }
 function hang(){const shot=stage.set?.cams?.[stage.cam],ball=stage.api.world?.sky?.mesh,sky=stage.api.world?.sky?.material;if(!shot||!sky?.setVector3)return;put(sky,'moonDirection',shot.moon,ball);if(shot.moon&&sky._vectors4?.skyNight)sky._vectors4.skyNight.w=0;/* a moon that is asked for is there, also in the evening (low-sun.js) */put(sky,'sunDirection',shot.sun,ball);}
 return {
  // Last of all that is done before a frame is drawn: the land's own light has put them back by then.
  open(){scene=stage.scene;seen=scene?.onBeforeRenderObservable?.add(hang)??null;},
  close(){if(seen)scene?.onBeforeRenderObservable?.remove(seen);seen=scene=null;},
 };
}
