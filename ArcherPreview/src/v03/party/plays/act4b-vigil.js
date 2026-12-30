// The nights by the stone, before the winter is over (c2-sleepless; stage-act4b.js vigil; until 2026-12-30 its second half was said over a painting). She on her heels at his head, on the stone he lies on, one lamp between
// them; Vivian at his feet, and then nobody. Later the oil is nearly gone, and she looks into her own two hands (picture `empty`, pose `emptyHands`): there was a light in them once.
// It is cold down there: she breathes, he does not. It is winter (user 2026-12-30, 17:48): through the open roof it snows in, slowly, and lies thinly round the stone (act4b-snow.js; picture `above` first, without a
// word). Made here: the lamp, its light, her breath, the snow, five draws; gone with the picture.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {clayLamp} from './act12-things.js';
import {ease,softLights} from './act4a-parts.js';
import {createBreath} from './breath-mist.js';
import {createStoneSnow} from './act4b-snow.js';
import {newer} from '../../cave-new/switch.js';

const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.56,.25]),GOLD=Object.freeze([1,.82,.52]);
// Seconds between two of her breaths; how much is left of the lamp late in the night.
export const NIGHT=Object.freeze({breath:3.4,first:.9,late:.52});
// Half of what lies between her two wrists, metres: nothing is held in them, and they do not touch.
const APART=.078;
const LATE=new Set(['sleeps','empty']);
// Where the roof is open to the sky, as it comes down to the floor: the whole hall (witch-cave-atmosphere.js); in the new cave the round hole beside the stone, whose fall a draught carries over to it (cave-new/plan.js HOLES oculus).
const SKY=newer(Object.freeze({x:29,z:-30,r:15}),Object.freeze({x:30.3,z:-37.6,r:6.6}));
// How far round somebody no flake falls through him, metres: her on her heels, Vivian, him at his breast and at his knees; and how high over his joints he ends.
const ROUND=Object.freeze({sits:.42,stands:.34,lies:.50,over:.16});
export default function make(stage,set){
 const wrists={left:new Vector3(),right:new Vector3()},hold=new Vector3(),flame=new Vector3();let lamp=null,glow=null,breath=null,snow=null,time=0,next=NIGHT.first,left=1;
 const her=()=>stage.people.get('e')??null;
 // The middle of her two hands, before her breast (act4b-hall.js holds the ball there).
 const cup=one=>{const chest=one.rig?.find?.(m('Spine2'));if(!chest)return false;chest.computeWorldMatrix(true);const c=chest.absolutePosition,s=Math.sin(one.yaw),q=Math.cos(one.yaw);hold.set(c.x+s*.235,c.y-.045,c.z+q*.235);return true;};
 return {
  async prepare(){const scene=stage.scene;if(!scene)return;lamp=clayLamp(scene,'v04-stone-lamp');glow=softLights(scene,'v04-stone-light',4);breath=createBreath(scene,'v04-stone-breath');
   snow=createStoneSnow(scene,{mid:{x:set.at.x,y:set.y,z:set.at.z},sky:SKY,floor:(x,z)=>stage.height(x,z),few:stage.api.world?.touchDevice===true});await Promise.all([lamp.settled,glow.settled,breath?.ready,snow?.ready]);},
  open(){time=0;next=NIGHT.first;const p=stage.spot(set.lamp);if(lamp){lamp.mesh.position.set(p.x,p.y,p.z);lamp.mesh.rotation.y=p.yaw;lamp.mesh.setEnabled(true);}flame.set(p.x,p.y+.075,p.z);glow?.show(true);snow?.show(true);},
  shot(name){next=time+NIGHT.first;left=LATE.has(name)?NIGHT.late:1;},
  update(dt){time+=dt;const e=her();if(e&&breath&&time>=next){next=time+NIGHT.breath*(1+.10*Math.sin(time*3.7));breath.puff(e.head,e.yaw,time);}breath?.update(time);snow?.update(time);},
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
   if(snow){
    const e=her(),v=stage.people.get('v'),j=stage.people.get('j'),here=!!v&&Math.hypot(v.x-set.at.x,v.z-set.at.z)<6,chest=j?.rig?.find?.(m('Spine2')),knee=j?.rig?.find?.(m('LeftLeg'));
    if(e){snow.over(0,e.x,e.z,ROUND.sits,e.head.y+.15);snow.spare(0,e.head);}snow.over(1,here?v.x:0,here?v.z:0,here?ROUND.stands:0,here?v.y+v.height+.12:0);snow.spare(1,here?v.head:null);
    if(chest)snow.over(2,chest.absolutePosition.x,chest.absolutePosition.z,ROUND.lies,chest.absolutePosition.y+ROUND.over);if(knee)snow.over(3,knee.absolutePosition.x,knee.absolutePosition.z,ROUND.lies,knee.absolutePosition.y+ROUND.over);snow.spare(2,j?.head??null);
    snow.light(flame.x,flame.y+.10,flame.z,1.05*left);snow.draw();
   }
   if(!glow)return;const f=(.94+.04*Math.sin(time*7.1)+.02*Math.sin(time*17.3))*left,low=.6+.4*left;
   glow.spot(0,flame.x,flame.y+.012*low,flame.z,.020*low,.036*low,GOLD,.95*f);glow.spot(1,flame.x,flame.y+.02,flame.z,.15,.15,LAMP,.50*f);glow.spot(2,flame.x,flame.y-.02,flame.z,.74,.60,WARM,.19*f);glow.pool(3,flame.x,flame.y-.070,flame.z,0,.90,.90,WARM,.22*f);glow.send();breath?.draw();
  },
  close(){lamp?.dispose();glow?.dispose();breath?.dispose();snow?.dispose();lamp=glow=breath=snow=null;},
  inspect:()=>({lamp:!!lamp,left,snow:!!snow}),
 };
}
