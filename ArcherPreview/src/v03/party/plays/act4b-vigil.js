// The nights by the stone, before the winter is over (c2-sleepless; stage-act4b.js vigil; until 2026-12-30 its second half was said over a painting). She on her heels at his head, on the stone he lies on, one lamp between
// them; Vivian at his feet, and then nobody. Later the oil is nearly gone, and she looks into her own two hands (picture `empty`, pose `emptyHands`): there was a light in them once.
// It is cold down there: she breathes, he does not. Made here: the lamp, its light, her breath, three draws; gone with the picture.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {clayLamp} from './act12-things.js';
import {ease,softLights} from './act4a-parts.js';
import {createBreath} from './breath-mist.js';

const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.56,.25]),GOLD=Object.freeze([1,.82,.52]);
// Seconds between two of her breaths; how much is left of the lamp late in the night.
export const NIGHT=Object.freeze({breath:3.4,first:.9,late:.52});
// Half of what lies between her two wrists, metres: nothing is held in them, and they do not touch.
const APART=.078;
const LATE=new Set(['sleeps','empty']);
export default function make(stage,set){
 const wrists={left:new Vector3(),right:new Vector3()},hold=new Vector3(),flame=new Vector3();let lamp=null,glow=null,breath=null,time=0,next=NIGHT.first,left=1;
 const her=()=>stage.people.get('e')??null;
 // The middle of her two hands, before her breast (act4b-hall.js holds the ball there).
 const cup=one=>{const chest=one.rig?.find?.(m('Spine2'));if(!chest)return false;chest.computeWorldMatrix(true);const c=chest.absolutePosition,s=Math.sin(one.yaw),q=Math.cos(one.yaw);hold.set(c.x+s*.235,c.y-.045,c.z+q*.235);return true;};
 return {
  async prepare(){const scene=stage.scene;if(!scene)return;lamp=clayLamp(scene,'v04-stone-lamp');glow=softLights(scene,'v04-stone-light',4);breath=createBreath(scene,'v04-stone-breath');await Promise.all([lamp.settled,glow.settled,breath?.ready]);},
  open(){time=0;next=NIGHT.first;const p=stage.spot(set.lamp);if(lamp){lamp.mesh.position.set(p.x,p.y,p.z);lamp.mesh.rotation.y=p.yaw;lamp.mesh.setEnabled(true);}flame.set(p.x,p.y+.075,p.z);glow?.show(true);},
  shot(name){next=time+NIGHT.first;left=LATE.has(name)?NIGHT.late:1;},
  update(dt){time+=dt;const e=her();if(e&&breath&&time>=next){next=time+NIGHT.breath*(1+.10*Math.sin(time*3.7));breath.puff(e.head,e.yaw,time);}breath?.update(time);},
  reach(one){
   if(one.role!=='e'||!cup(one))return null;const s=Math.sin(one.yaw),q=Math.cos(one.yaw),l=one.rig.left??1;for(let i=0;i<2;i++){const k=i?-1:1;wrists[i?'right':'left'].set(hold.x+q*l*k*APART-s*.072,hold.y-.080,hold.z-s*l*k*APART-q*.072);}return wrists;
  },
  // Her hands before her face: nearer than the director lets a lens come to somebody by itself.
  look(name,age,eye,aim){
   const own=name==='empty'?set.cams.empty:null;if(!own)return false;const k=.06*ease(age/8);for(const [out,row] of [[eye,own.eye],[aim,own.aim]]){const p=stage.spot([row[0],row[1],0,row[2]]);out.set(p.x,p.y,p.z);}
   eye.x+=(aim.x-eye.x)*k;eye.y+=(aim.y-eye.y)*k;eye.z+=(aim.z-eye.z)*k;stage.lens?.(own.fov);return true;
  },
  sees(one,out){if(one.role!=='e'||!cup(one))return false;out.copyFrom(hold);out.y-=.03;return true;},
  draw(){
   if(!glow)return;const f=(.94+.04*Math.sin(time*7.1)+.02*Math.sin(time*17.3))*left,low=.6+.4*left;
   glow.spot(0,flame.x,flame.y+.012*low,flame.z,.020*low,.036*low,GOLD,.95*f);glow.spot(1,flame.x,flame.y+.02,flame.z,.15,.15,LAMP,.50*f);glow.spot(2,flame.x,flame.y-.02,flame.z,.74,.60,WARM,.19*f);glow.pool(3,flame.x,flame.y-.070,flame.z,0,.90,.90,WARM,.22*f);glow.send();breath?.draw();
  },
  close(){lamp?.dispose();glow?.dispose();breath?.dispose();lamp=glow=breath=null;},
  inspect:()=>({lamp:!!lamp,left}),
 };
}
